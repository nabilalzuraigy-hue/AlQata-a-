import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import mqtt from 'mqtt';
import type { MqttClient } from 'mqtt';
import { WebSocket, WebSocketServer } from 'ws';
import * as XLSX from 'xlsx';
import {
  decodeModbusRawValue,
  encodeModbusWriteValue,
  formatRegisterHex,
  isTruthyArabicOrEn,
  isValidSlaveId,
  normalizeDataType,
  normalizeFunctionCode,
  parseAccessToWritable,
  parseModbusRegisterAddress,
  parseScaleFactor,
} from './src/utils/modbus.ts';
import type { NormalizedModbusParam } from './src/utils/modbus.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MQTT_BROKER_URL = (process.env.MQTT_BROKER_URL || '').trim();
const MQTT_USERNAME = (process.env.MQTT_USERNAME || '').trim();
const MQTT_PASSWORD = process.env.MQTT_PASSWORD || '';
const MQTT_CLIENT_ID_PREFIX = (process.env.MQTT_CLIENT_ID_PREFIX || 'alqatta-iiot-server').trim();
const IIOT_API_TOKEN = (process.env.IIOT_API_TOKEN || '').trim();

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;
const POLL_INTERVAL_MS = 500;
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_EXCEL_ROWS = 500;

interface StoredProfile {
  profileId: string;
  brand: string;
  model: string;
  version: number;
  updatedAt: string;
  params: NormalizedModbusParam[];
}

interface StoredDevice {
  deviceId: string;
  siteName: string;
  gatewayId: string;
  slaveId: number;
  brandProfileId: string;
  commCardBlocked: boolean;
  updatedAt: string;
}

interface GatewayStatusRecord {
  gatewayId: string;
  online: boolean;
  lastSeenAt: string;
  source: 'lwt' | 'online' | 'data' | 'ack';
}

interface PendingCommandRecord {
  cmdId: string;
  gatewayId: string;
  slaveId: number;
  deviceId: string;
  param: string;
  addr: number;
  rawValue: number;
  engValue: number;
  unit: string;
  createdAt: string;
}

interface LatestTelemetryRecord {
  deviceId: string;
  gatewayId: string;
  slaveId: number;
  ok: boolean;
  error?: string;
  params: Record<
    string,
    {
      value: number;
      raw: number;
      unit: string;
      registerHex: string;
      updatedAt: string;
    }
  >;
  timestamp: string;
}

// In-memory runtime registries (hydrated by client/Firestore sync and Excel uploads)
const profiles = new Map<string, StoredProfile>();
const devices = new Map<string, StoredDevice>();
const gateways = new Map<string, GatewayStatusRecord>();
const pendingCommands = new Map<string, PendingCommandRecord>();
const latestTelemetry = new Map<string, LatestTelemetryRecord>();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

// Optional Bearer token guard for mutation endpoints when IIOT_API_TOKEN is configured
function requireApiToken(req: Request, res: Response, next: NextFunction): void {
  if (!IIOT_API_TOKEN) {
    next();
    return;
  }
  const authHeader = req.headers.authorization || '';
  const expected = `Bearer ${IIOT_API_TOKEN}`;
  const actualBuf = Buffer.from(authHeader);
  const expectedBuf = Buffer.from(expected);
  if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
    res.status(401).json({ ok: false, error: 'رمز الوصول غير صالح.' });
    return;
  }
  next();
}

function isSafeId(id: unknown): id is string {
  return typeof id === 'string' && SAFE_ID_RE.test(id);
}

function parseOptionalNumber(raw: unknown): number | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function parseAllowedList(raw: unknown): string[] {
  const s = String(raw ?? '').trim();
  if (!s) return [];
  return s
    .split(/[,،;|]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeIncomingRow(row: Record<string, unknown>, rowIndex: number): {
  param?: NormalizedModbusParam;
  error?: string;
} {
  const parameterName = String(row.parameter_name ?? row.Parameter_Name ?? '').trim();
  if (!parameterName) {
    return { error: `صف ${rowIndex}: اسم البارامتر فارغ.` };
  }
  const regRaw = row.modbus_register ?? row.Register_Address;
  const registerAddress = parseModbusRegisterAddress(regRaw);
  if (registerAddress === null) {
    return { error: `صف ${rowIndex} (${parameterName}): عنوان الريجستر غير صالح.` };
  }

  const writableInput = row.writable ?? row.Access;
  let writable = false;
  if (writableInput !== undefined && String(writableInput).trim() !== '') {
    const accessBool = parseAccessToWritable(writableInput);
    writable = accessBool !== null ? accessBool : isTruthyArabicOrEn(writableInput);
  }

  const fcRaw = row.function_code ?? row.Function_Code ?? (writable ? '06' : '03');
  const functionCode = normalizeFunctionCode(fcRaw);
  if (!functionCode) {
    return { error: `صف ${rowIndex} (${parameterName}): Function_Code يجب أن يكون 03 أو 06.` };
  }
  if (writable && functionCode === '03') {
    return { error: `صف ${rowIndex} (${parameterName}): لا يمكن أن يكون بارامتر الكتابة بكود 03.` };
  }

  const dtRaw = row.data_type ?? row.Data_Type ?? 'UINT16';
  const dataType = normalizeDataType(String(dtRaw));
  if (!dataType) {
    return { error: `صف ${rowIndex} (${parameterName}): Data_Type يجب أن يكون Uint16 أو Int16.` };
  }

  const scaleRaw = row.scaling ?? row.Scale_Factor ?? '1';
  const scaleFactor = parseScaleFactor(scaleRaw);
  if (scaleFactor === null) {
    return { error: `صف ${rowIndex} (${parameterName}): Scale_Factor غير صالح.` };
  }

  const verifiedRaw = row.verified_on_real_device ?? row.verified;
  const verified = isTruthyArabicOrEn(verifiedRaw);
  if (writable && !verified) {
    return { error: `صف ${rowIndex} (${parameterName}): ممنوع تفعيل الكتابة قبل التحقق على جهاز حقيقي.` };
  }

  return {
    param: {
      parameterName: parameterName.slice(0, 120),
      registerAddress,
      registerHex: formatRegisterHex(registerAddress),
      functionCode,
      dataType,
      scaleFactor,
      unit: String(row.unit ?? row.Unit ?? '').trim().slice(0, 24),
      writable,
      verified,
      minValue: parseOptionalNumber(row.min_value),
      maxValue: parseOptionalNumber(row.max_value),
      allowedValues: parseAllowedList(row.allowed_values),
    },
  };
}

function parseProfileRowsFromMatrix(
  matrix: unknown[][],
  confirmVerified: boolean,
): { params: NormalizedModbusParam[]; errors: string[] } {
  if (matrix.length < 2) {
    return { params: [], errors: ['الملف لا يحتوي على بيانات.'] };
  }
  if (matrix.length - 1 > MAX_EXCEL_ROWS) {
    return { params: [], errors: [`تجاوز الحد الأقصى للصفوف (${MAX_EXCEL_ROWS}).`] };
  }

  const headers = matrix[0].map((h) => String(h ?? '').trim().toLowerCase());
  const idx = (name: string) => headers.indexOf(name.toLowerCase());

  const isCompact =
    idx('brand') >= 0 &&
    idx('model') >= 0 &&
    idx('parameter_name') >= 0 &&
    idx('register_address') >= 0 &&
    idx('function_code') >= 0 &&
    idx('data_type') >= 0 &&
    idx('scale_factor') >= 0 &&
    idx('unit') >= 0 &&
    idx('access') >= 0;

  const isFull16 =
    idx('brand') >= 0 &&
    idx('model') >= 0 &&
    idx('parameter_name') >= 0 &&
    idx('modbus_register') >= 0;

  if (!isCompact && !isFull16) {
    return {
      params: [],
      errors: [
        'الأعمدة غير مطابقة لأي من القالبين المعتمدين (9 أعمدة أو 16 عموداً).',
      ],
    };
  }

  const params: NormalizedModbusParam[] = [];
  const errors: string[] = [];
  const seenAddresses = new Set<number>();

  for (let i = 1; i < matrix.length; i++) {
    const line = matrix[i];
    if (!Array.isArray(line) || line.every((c) => String(c ?? '').trim() === '')) continue;

    const getCol = (name: string) => {
      const colIdx = idx(name);
      return colIdx >= 0 ? String(line[colIdx] ?? '').trim() : '';
    };

    const rawRow: Record<string, unknown> = isCompact
      ? {
          brand: getCol('brand'),
          model: getCol('model'),
          parameter_name: getCol('parameter_name'),
          Register_Address: getCol('register_address'),
          Function_Code: getCol('function_code'),
          Data_Type: getCol('data_type'),
          Scale_Factor: getCol('scale_factor'),
          Unit: getCol('unit'),
          Access: getCol('access'),
          verified_on_real_device: confirmVerified ? 'نعم' : 'لا',
        }
      : {
          brand: getCol('brand'),
          model: getCol('model'),
          parameter_name: getCol('parameter_name'),
          unit: getCol('unit'),
          min_value: getCol('min_value'),
          max_value: getCol('max_value'),
          allowed_values: getCol('allowed_values'),
          modbus_register: getCol('modbus_register'),
          function_code: getCol('function_code'),
          data_type: getCol('data_type'),
          scaling: getCol('scaling'),
          writable: getCol('writable'),
          verified_on_real_device: getCol('verified_on_real_device'),
        };

    const normalized = normalizeIncomingRow(rawRow, i + 1);
    if (normalized.error) {
      errors.push(normalized.error);
      continue;
    }
    if (normalized.param) {
      if (seenAddresses.has(normalized.param.registerAddress)) {
        errors.push(`صف ${i + 1}: عنوان الريجستر ${normalized.param.registerHex} مكرر.`);
        continue;
      }
      seenAddresses.add(normalized.param.registerAddress);
      params.push(normalized.param);
    }
  }

  return { params, errors };
}

function buildGatewayConfigPayload(gatewayId: string) {
  const inverters = Array.from(devices.values())
    .filter((d) => d.gatewayId === gatewayId && !d.commCardBlocked)
    .sort((a, b) => a.slaveId - b.slaveId)
    .map((d) => {
      const profile = profiles.get(d.brandProfileId);
      const registers = profile
        ? profile.params
            .filter((p) => p.verified || !p.writable)
            .map((p) => ({
              name: p.parameterName,
              addr: p.registerAddress,
              fc: p.functionCode,
              dt: p.dataType,
              scale: p.scaleFactor,
              unit: p.unit,
              writable: p.writable,
            }))
        : [];
      return {
        device_id: d.deviceId,
        slave_id: d.slaveId,
        brand: profile?.brand ?? '',
        model: profile?.model ?? '',
        registers,
      };
    })
    .filter((entry) => entry.registers.length > 0);

  return {
    gateway_id: gatewayId,
    poll_interval_ms: POLL_INTERVAL_MS,
    updated_at: new Date().toISOString(),
    inverters,
  };
}

// =========================================================================
// HTTP + WebSocket Server
// =========================================================================
const httpServer = http.createServer(app);
const wss = new WebSocketServer({ server: httpServer, path: '/ws/iiot' });

function broadcastWs(payload: Record<string, unknown>): void {
  const msg = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(msg);
    }
  }
}

// =========================================================================
// Real MQTT Broker Client (NO fake simulation when broker URL is unset)
// =========================================================================
let mqttClient: MqttClient | null = null;
let brokerConnected = false;
const brokerConfigured = Boolean(MQTT_BROKER_URL);

function brokerHostLabel(): string {
  if (!MQTT_BROKER_URL) return '';
  try {
    const parsed = new URL(MQTT_BROKER_URL);
    return `${parsed.protocol}//${parsed.hostname}${parsed.port ? `:${parsed.port}` : ''}`;
  } catch {
    return 'configured';
  }
}

function publishMqttJson(
  topic: string,
  payload: unknown,
  options?: { retain?: boolean; qos?: 0 | 1 | 2 },
): boolean {
  if (!mqttClient || !brokerConnected) return false;
  mqttClient.publish(
    topic,
    JSON.stringify(payload),
    { retain: Boolean(options?.retain), qos: options?.qos ?? 1 },
  );
  return true;
}

function pushGatewayConfig(gatewayId: string): {
  published: boolean;
  topic: string;
  inverterCount: number;
} {
  const topic = `pumps/${gatewayId}/config`;
  const payload = buildGatewayConfigPayload(gatewayId);
  const published = publishMqttJson(topic, payload, { retain: true, qos: 1 });
  return { published, topic, inverterCount: payload.inverters.length };
}

function updateGatewayOnline(
  gatewayId: string,
  online: boolean,
  source: GatewayStatusRecord['source'],
): void {
  const rec: GatewayStatusRecord = {
    gatewayId,
    online,
    lastSeenAt: new Date().toISOString(),
    source,
  };
  gateways.set(gatewayId, rec);
  broadcastWs({ type: 'gateway_status', ...rec });
}

function findDeviceByGatewaySlave(gatewayId: string, slaveId: number): StoredDevice | undefined {
  for (const dev of devices.values()) {
    if (dev.gatewayId === gatewayId && dev.slaveId === slaveId) {
      return dev;
    }
  }
  return undefined;
}

if (brokerConfigured) {
  const clientId = `${MQTT_CLIENT_ID_PREFIX}-${crypto.randomBytes(4).toString('hex')}`;
  mqttClient = mqtt.connect(MQTT_BROKER_URL, {
    clientId,
    username: MQTT_USERNAME || undefined,
    password: MQTT_PASSWORD || undefined,
    reconnectPeriod: 5000,
    clean: true,
  });

  mqttClient.on('connect', () => {
    brokerConnected = true;
    mqttClient?.subscribe(['pumps/+/data', 'pumps/+/ack', 'pumps/+/status'], { qos: 1 });
    broadcastWs({
      type: 'broker_status',
      configured: true,
      connected: true,
      brokerHost: brokerHostLabel(),
    });
  });

  const handleDisconnect = () => {
    brokerConnected = false;
    broadcastWs({
      type: 'broker_status',
      configured: true,
      connected: false,
      brokerHost: brokerHostLabel(),
    });
  };

  mqttClient.on('close', handleDisconnect);
  mqttClient.on('offline', handleDisconnect);
  mqttClient.on('error', () => {
    // Do not log sensitive URLs or credentials
    handleDisconnect();
  });

  mqttClient.on('message', (topic, messageBuf) => {
    const match = /^pumps\/([a-zA-Z0-9_-]{1,80})\/(data|ack|status)$/.exec(topic);
    if (!match) return;
    const gatewayId = match[1];
    const channel = match[2];
    const rawText = messageBuf.toString('utf8').trim();
    const nowIso = new Date().toISOString();

    if (channel === 'status') {
      let online = false;
      if (rawText.toLowerCase() === 'online') {
        online = true;
      } else if (rawText.toLowerCase() === 'offline') {
        online = false;
      } else {
        try {
          const parsed = JSON.parse(rawText) as Record<string, unknown>;
          online =
            parsed.online === true ||
            String(parsed.status ?? '').toLowerCase() === 'online';
        } catch {
          return;
        }
      }
      updateGatewayOnline(gatewayId, online, online ? 'online' : 'lwt');
      return;
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      return;
    }

    if (channel === 'data') {
      updateGatewayOnline(gatewayId, true, 'data');
      const invList = Array.isArray(parsed.inverters) ? parsed.inverters : [];
      for (const item of invList) {
        if (!item || typeof item !== 'object') continue;
        const entry = item as Record<string, unknown>;
        const slaveId = Number(entry.slave_id);
        if (!isValidSlaveId(slaveId)) continue;

        const dev = findDeviceByGatewaySlave(gatewayId, slaveId);
        if (!dev) continue;

        const profile = profiles.get(dev.brandProfileId);
        const rawRegs =
          entry.regs && typeof entry.regs === 'object'
            ? (entry.regs as Record<string, unknown>)
            : {};
        const paramsOut: LatestTelemetryRecord['params'] = {};

        if (profile) {
          for (const p of profile.params) {
            const decKey = String(p.registerAddress);
            const hexKey = p.registerHex;
            const rawValCandidate =
              rawRegs[decKey] ?? rawRegs[hexKey] ?? rawRegs[hexKey.toLowerCase()];
            if (rawValCandidate === undefined || rawValCandidate === null) continue;
            const rawNum = Number(rawValCandidate);
            if (!Number.isFinite(rawNum)) continue;
            const engVal = decodeModbusRawValue(rawNum, p.dataType, p.scaleFactor);
            paramsOut[p.parameterName] = {
              value: engVal,
              raw: rawNum & 0xffff,
              unit: p.unit,
              registerHex: p.registerHex,
              updatedAt: nowIso,
            };
          }
        }

        const record: LatestTelemetryRecord = {
          deviceId: dev.deviceId,
          gatewayId,
          slaveId,
          ok: entry.ok !== false,
          error: typeof entry.error === 'string' ? entry.error.slice(0, 200) : undefined,
          params: paramsOut,
          timestamp: nowIso,
        };
        latestTelemetry.set(dev.deviceId, record);
        broadcastWs({ type: 'telemetry', ...record });
      }
      return;
    }

    if (channel === 'ack') {
      updateGatewayOnline(gatewayId, true, 'ack');
      const cmdId = String(parsed.cmd_id ?? '').slice(0, 80);
      const pending = cmdId ? pendingCommands.get(cmdId) : undefined;
      if (pending) pendingCommands.delete(cmdId);
      const ok = parsed.ok === true;
      const slaveId = Number(parsed.slave_id ?? pending?.slaveId ?? 0);
      const dev =
        pending?.deviceId
          ? devices.get(pending.deviceId)
          : isValidSlaveId(slaveId)
            ? findDeviceByGatewaySlave(gatewayId, slaveId)
            : undefined;

      const message = ok
        ? `تم تنفيذ الأمر (${pending?.param ?? 'كتابة'}) بنجاح على الانفرتر #${slaveId}.`
        : String(parsed.error ?? 'رفض الانفرتر تنفيذ الأمر أو حدث خطأ اتصال RS485.').slice(0, 200);

      broadcastWs({
        type: 'ack',
        cmdId,
        gatewayId,
        slaveId,
        deviceId: dev?.deviceId ?? pending?.deviceId ?? '',
        param: pending?.param,
        ok,
        message,
        timestamp: nowIso,
      });
    }
  });
}

wss.on('connection', (socket) => {
  socket.send(
    JSON.stringify({
      type: 'snapshot',
      configured: brokerConfigured,
      connected: brokerConnected,
      brokerHost: brokerHostLabel(),
      gateways: Array.from(gateways.values()),
      latestTelemetry: Array.from(latestTelemetry.values()),
      registeredDevices: devices.size,
      registeredProfiles: profiles.size,
    }),
  );
});

// =========================================================================
// REST API Endpoints
// =========================================================================
app.get('/api/iiot/health', (_req, res) => {
  res.json({
    ok: true,
    brokerConfigured,
    brokerConnected,
    brokerHost: brokerHostLabel(),
    gatewayCount: gateways.size,
    deviceCount: devices.size,
    profileCount: profiles.size,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/iiot/state', (_req, res) => {
  res.json({
    ok: true,
    brokerConfigured,
    brokerConnected,
    brokerHost: brokerHostLabel(),
    gateways: Array.from(gateways.values()),
    profiles: Array.from(profiles.values()).map((p) => ({
      profileId: p.profileId,
      brand: p.brand,
      model: p.model,
      version: p.version,
      paramCount: p.params.length,
      updatedAt: p.updatedAt,
    })),
    devices: Array.from(devices.values()),
    latestTelemetry: Array.from(latestTelemetry.values()),
  });
});

app.post('/api/iiot/profiles', requireApiToken, (req, res) => {
  const body = req.body as Record<string, unknown>;
  const profileId = body.profileId;
  if (!isSafeId(profileId)) {
    res.status(400).json({ ok: false, error: 'معرّف ملف التعريف (profileId) غير صالح.' });
    return;
  }
  const brand = String(body.brand ?? '').trim().slice(0, 100);
  const model = String(body.model ?? '').trim().slice(0, 120);
  const version = Number(body.version) || 1;
  const rows = Array.isArray(body.rows) ? body.rows : [];
  if (!brand || !model || rows.length === 0) {
    res.status(400).json({ ok: false, error: 'بيانات الماركة/الموديل أو الصفوف ناقصة.' });
    return;
  }
  if (rows.length > MAX_EXCEL_ROWS) {
    res.status(400).json({ ok: false, error: `الحد الأقصى للباراميترز هو ${MAX_EXCEL_ROWS}.` });
    return;
  }

  const params: NormalizedModbusParam[] = [];
  const errors: string[] = [];
  const seenAddresses = new Set<number>();

  rows.forEach((rawRow, i) => {
    if (!rawRow || typeof rawRow !== 'object') return;
    const normalized = normalizeIncomingRow(rawRow as Record<string, unknown>, i + 1);
    if (normalized.error) {
      errors.push(normalized.error);
      return;
    }
    if (normalized.param) {
      if (seenAddresses.has(normalized.param.registerAddress)) {
        errors.push(`عنوان الريجستر ${normalized.param.registerHex} مكرر.`);
        return;
      }
      seenAddresses.add(normalized.param.registerAddress);
      params.push(normalized.param);
    }
  });

  if (errors.length > 0) {
    res.status(400).json({ ok: false, errors });
    return;
  }

  const stored: StoredProfile = {
    profileId,
    brand,
    model,
    version,
    updatedAt: new Date().toISOString(),
    params,
  };
  profiles.set(profileId, stored);

  // Auto-push updated config JSON to all affected gateways
  const affectedGateways = new Set<string>();
  for (const d of devices.values()) {
    if (d.brandProfileId === profileId) affectedGateways.add(d.gatewayId);
  }
  const pushed = Array.from(affectedGateways).map((gwId) => pushGatewayConfig(gwId));

  res.json({ ok: true, profileId, paramCount: params.length, pushed });
});

app.post('/api/iiot/profiles/upload', requireApiToken, (req, res) => {
  const body = req.body as Record<string, unknown>;
  const profileId = body.profileId;
  if (!isSafeId(profileId)) {
    res.status(400).json({ ok: false, error: 'معرّف ملف التعريف غير صالح.' });
    return;
  }
  const brand = String(body.brand ?? '').trim().slice(0, 100);
  const model = String(body.model ?? '').trim().slice(0, 120);
  const fileBase64 = typeof body.fileBase64 === 'string' ? body.fileBase64 : '';
  const confirmVerified = body.confirmVerified === true;

  if (!fileBase64) {
    res.status(400).json({ ok: false, error: 'لم يتم إرسال محتوى الملف.' });
    return;
  }

  const buf = Buffer.from(fileBase64, 'base64');
  if (buf.length === 0 || buf.length > MAX_UPLOAD_BYTES) {
    res.status(400).json({ ok: false, error: 'حجم الملف يتجاوز الحد المسموح (2MB).' });
    return;
  }

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buf, { type: 'buffer' });
  } catch {
    res.status(400).json({ ok: false, error: 'ملف Excel/CSV غير صالح.' });
    return;
  }

  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!firstSheet) {
    res.status(400).json({ ok: false, error: 'الملف لا يحتوي على أوراق عمل.' });
    return;
  }

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, {
    header: 1,
    defval: '',
    raw: false,
  });

  const { params, errors } = parseProfileRowsFromMatrix(matrix, confirmVerified);
  if (errors.length > 0 || params.length === 0) {
    res.status(400).json({ ok: false, errors: errors.length ? errors : ['لا توجد صفوف صالحة.'] });
    return;
  }

  const prev = profiles.get(profileId);
  const nextVersion = (prev?.version ?? 0) + 1;
  profiles.set(profileId, {
    profileId,
    brand: brand || String(matrix[1]?.[0] ?? 'Unknown').slice(0, 100),
    model: model || String(matrix[1]?.[1] ?? 'Unknown').slice(0, 120),
    version: nextVersion,
    updatedAt: new Date().toISOString(),
    params,
  });

  const affectedGateways = new Set<string>();
  for (const d of devices.values()) {
    if (d.brandProfileId === profileId) affectedGateways.add(d.gatewayId);
  }
  const pushed = Array.from(affectedGateways).map((gwId) => pushGatewayConfig(gwId));

  res.json({ ok: true, profileId, version: nextVersion, paramCount: params.length, pushed });
});

app.post('/api/iiot/devices', requireApiToken, (req, res) => {
  const body = req.body as Record<string, unknown>;
  const deviceId = body.deviceId;
  const gatewayId = body.gatewayId;
  const brandProfileId = body.brandProfileId;
  const slaveId = Number(body.slaveId);

  if (!isSafeId(deviceId) || !isSafeId(gatewayId) || !isSafeId(brandProfileId)) {
    res.status(400).json({
      ok: false,
      error: 'تحقق من صحة معرّفات الجهاز والبوابة وملف الماركة (حروف/أرقام/-/_ فقط).',
    });
    return;
  }
  if (!isValidSlaveId(slaveId)) {
    res.status(400).json({ ok: false, error: 'عنوان Modbus Slave ID يجب أن يكون رقماً صحيحاً بين 1 و 32.' });
    return;
  }

  const collision = findDeviceByGatewaySlave(gatewayId, slaveId);
  if (collision && collision.deviceId !== deviceId) {
    res.status(409).json({
      ok: false,
      error: `العنوان slave_id=${slaveId} مستخدم بالفعل للجهاز (${collision.siteName}) على نفس البوابة (${gatewayId}).`,
    });
    return;
  }

  const record: StoredDevice = {
    deviceId,
    siteName: String(body.siteName ?? deviceId).trim().slice(0, 160),
    gatewayId,
    slaveId,
    brandProfileId,
    commCardBlocked: body.commCardBlocked === true,
    updatedAt: new Date().toISOString(),
  };
  devices.set(deviceId, record);

  const pushResult = pushGatewayConfig(gatewayId);
  res.json({ ok: true, device: record, configPush: pushResult });
});

app.post('/api/iiot/config/push', requireApiToken, (req, res) => {
  const body = req.body as Record<string, unknown>;
  const gatewayId = body.gatewayId;
  if (gatewayId !== undefined && gatewayId !== '') {
    if (!isSafeId(gatewayId)) {
      res.status(400).json({ ok: false, error: 'معرّف البوابة غير صالح.' });
      return;
    }
    res.json({ ok: true, pushed: [pushGatewayConfig(gatewayId)] });
    return;
  }
  const allGateways = new Set<string>(Array.from(devices.values()).map((d) => d.gatewayId));
  const pushed = Array.from(allGateways).map((gwId) => pushGatewayConfig(gwId));
  res.json({ ok: true, pushed });
});

app.post('/api/iiot/cmd', requireApiToken, (req, res) => {
  const body = req.body as Record<string, unknown>;
  const deviceId = body.deviceId;
  const parameterName = String(body.parameterName ?? '').trim();
  const rawTargetVal = body.value;

  if (!isSafeId(deviceId) || !parameterName) {
    res.status(400).json({ ok: false, error: 'بيانات الأمر ناقصة.' });
    return;
  }

  const dev = devices.get(deviceId);
  if (!dev) {
    res.status(404).json({ ok: false, error: 'الجهاز غير مسجل في خادم البوابات — أضف gateway_id و slave_id أولاً.' });
    return;
  }
  if (dev.commCardBlocked) {
    res.status(400).json({ ok: false, error: 'كرت الاتصال RS485 غير مركّب لهذا الجهاز.' });
    return;
  }

  const profile = profiles.get(dev.brandProfileId);
  if (!profile || profile.params.length === 0) {
    res.status(400).json({ ok: false, error: 'لا يوجد كشف إكسل معتمد مرفوع لهذه الماركة.' });
    return;
  }

  // Strictly match against server-side verified writable register (never trust client register address!)
  const param = profile.params.find(
    (p) =>
      p.parameterName.toLowerCase() === parameterName.toLowerCase() &&
      p.writable &&
      p.verified,
  );
  if (!param) {
    res.status(403).json({
      ok: false,
      error: `البارامتر (${parameterName}) غير موجود أو غير مفعّل للكتابة والتحقق في ملف الماركة.`,
    });
    return;
  }

  const numericVal = Number(rawTargetVal);
  if (!Number.isFinite(numericVal)) {
    res.status(400).json({ ok: false, error: 'قيمة الأمر يجب أن تكون رقماً صالحاً.' });
    return;
  }
  if (param.minValue !== null && numericVal < param.minValue) {
    res.status(400).json({ ok: false, error: `القيمة أقل من الحد الأدنى المسموح (${param.minValue}).` });
    return;
  }
  if (param.maxValue !== null && numericVal > param.maxValue) {
    res.status(400).json({ ok: false, error: `القيمة أعلى من الحد الأقصى المسموح (${param.maxValue}).` });
    return;
  }
  if (
    param.allowedValues.length > 0 &&
    !param.allowedValues.some((v) => Number(v) === numericVal || v === String(rawTargetVal))
  ) {
    res.status(400).json({
      ok: false,
      error: `القيمة غير ضمن القائمة المسموحة (${param.allowedValues.join(', ')}).`,
    });
    return;
  }

  let wireRawValue: number;
  try {
    wireRawValue = encodeModbusWriteValue(numericVal, param.dataType, param.scaleFactor);
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر تحويل القيمة وفق Scale_Factor.',
    });
    return;
  }

  if (!brokerConfigured || !brokerConnected) {
    res.status(503).json({
      ok: false,
      error: brokerConfigured
        ? 'وسيط MQTT غير متصل حالياً.'
        : 'لم يتم تهيئة وسيط MQTT (MQTT_BROKER_URL) بعد — الأمر لم يُرسل للبوابة.',
      brokerConfigured,
      brokerConnected,
    });
    return;
  }

  const cmdId = `cmd_${crypto.randomBytes(6).toString('hex')}`;
  const ts = new Date().toISOString();
  const cmdPayload = {
    cmd_id: cmdId,
    gateway_id: dev.gatewayId,
    slave_id: dev.slaveId,
    device_id: dev.deviceId,
    param: param.parameterName,
    fc: '06' as const,
    addr: param.registerAddress,
    raw_value: wireRawValue,
    eng_value: numericVal,
    unit: param.unit,
    ts,
  };

  const published = publishMqttJson(`pumps/${dev.gatewayId}/cmd`, cmdPayload, {
    retain: false,
    qos: 1,
  });

  if (!published) {
    res.status(503).json({ ok: false, error: 'تعذر نشر الأمر إلى وسيط MQTT.' });
    return;
  }

  pendingCommands.set(cmdId, {
    cmdId,
    gatewayId: dev.gatewayId,
    slaveId: dev.slaveId,
    deviceId: dev.deviceId,
    param: param.parameterName,
    addr: param.registerAddress,
    rawValue: wireRawValue,
    engValue: numericVal,
    unit: param.unit,
    createdAt: ts,
  });

  res.json({ ok: true, command: cmdPayload });
});

// Downloadable firmware & protocol documentation (strict fixed paths — no traversal)
const BASE_EXAMPLE_DIR = path.resolve(__dirname, 'gateway_example');

app.get('/api/iiot/firmware/esp32', (_req, res) => {
  const target = path.resolve(BASE_EXAMPLE_DIR, 'esp32_mqtt_modbus_gateway.ino');
  if (!target.startsWith(BASE_EXAMPLE_DIR + path.sep) || !fs.existsSync(target)) {
    res.status(404).json({ ok: false, error: 'ملف كود ESP32 غير موجود.' });
    return;
  }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="esp32_mqtt_modbus_gateway.ino"');
  res.sendFile(target);
});

app.get('/api/iiot/docs/schema', (_req, res) => {
  const target = path.resolve(BASE_EXAMPLE_DIR, 'IIOT_ARCHITECTURE_AND_SCHEMA.md');
  if (!target.startsWith(BASE_EXAMPLE_DIR + path.sep) || !fs.existsSync(target)) {
    res.status(404).json({ ok: false, error: 'ملف التوثيق غير موجود.' });
    return;
  }
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="IIOT_ARCHITECTURE_AND_SCHEMA.md"');
  res.sendFile(target);
});

// =========================================================================
// Vite Middleware (dev) / Static Dist (production)
// =========================================================================
async function start() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/ws/')) {
        next();
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Al-Qatta server listening on http://0.0.0.0:${PORT}`);
    console.log(
      brokerConfigured
        ? `MQTT worker enabled (${brokerHostLabel()})`
        : 'MQTT worker idle (set MQTT_BROKER_URL in .env to enable live broker)',
    );
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
