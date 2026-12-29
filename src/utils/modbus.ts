/**
 * Shared pure Modbus RTU helpers used by BOTH browser (Excel preview/UI)
 * and Node.js backend (`server.ts`) so scaling and address parsing never drift.
 *
 * Scaling convention (IIoT spec):
 *   - Read:  engineeringValue = signedOrUnsigned(rawRegister) * scaleFactor
 *   - Write: rawRegister      = toUnsigned16(Math.round(targetValue / scaleFactor))
 *
 * No register addresses are hardcoded or invented here.
 */

export type ModbusFunctionCode = '03' | '06';
export type ModbusDataType = 'UINT16' | 'INT16';

export interface NormalizedModbusParam {
  parameterName: string;
  registerAddress: number;
  registerHex: string;
  functionCode: ModbusFunctionCode;
  dataType: ModbusDataType;
  scaleFactor: number;
  unit: string;
  writable: boolean;
  verified: boolean;
  minValue: number | null;
  maxValue: number | null;
  allowedValues: string[];
}

export function isTruthyArabicOrEn(value: unknown): boolean {
  const v = String(value ?? '').trim().toLowerCase();
  return v === 'نعم' || v === 'yes' || v === 'true' || v === '1';
}

export function parseModbusRegisterAddress(raw: unknown): number | null {
  if (typeof raw === 'number') {
    if (Number.isInteger(raw) && raw >= 0 && raw <= 65535) return raw;
    return null;
  }
  const s = String(raw ?? '').trim();
  if (!s) return null;

  let value: number;
  if (/^0x[0-9a-f]+$/i.test(s)) {
    value = parseInt(s.slice(2), 16);
  } else if (/^[0-9a-f]+h$/i.test(s)) {
    value = parseInt(s.slice(0, -1), 16);
  } else if (/^\d+$/.test(s)) {
    value = parseInt(s, 10);
  } else {
    return null;
  }

  if (!Number.isInteger(value) || value < 0 || value > 65535) return null;
  return value;
}

export function formatRegisterHex(addr: number): string {
  return '0x' + Math.max(0, Math.min(65535, Math.trunc(addr))).toString(16).toUpperCase().padStart(4, '0');
}

export function normalizeFunctionCode(raw: unknown): ModbusFunctionCode | null {
  const s = String(raw ?? '').trim().toUpperCase().replace(/^0X/, '').replace(/^FC\s*/i, '');
  if (s === '3' || s === '03') return '03';
  if (s === '6' || s === '06') return '06';
  return null;
}

export function normalizeDataType(raw: unknown): ModbusDataType | null {
  const s = String(raw ?? '').trim().toUpperCase();
  if (s === 'UINT16' || s === 'U16' || s === 'UNSIGNED16') return 'UINT16';
  if (s === 'INT16' || s === 'S16' || s === 'SIGNED16') return 'INT16';
  return null;
}

export function parseScaleFactor(raw: unknown): number | null {
  const s = String(raw ?? '').trim();
  if (!s) return 1;
  const n = Number(s);
  if (!Number.isFinite(n) || n <= 0 || n > 100000) return null;
  return n;
}

export function parseAccessToWritable(raw: unknown): boolean | null {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return null;
  if (s === 'write' || s === 'rw' || s === 'r/w' || s === 'read/write' || s === 'read / write' || s === 'كتابة' || s === 'قراءة/كتابة') {
    return true;
  }
  if (s === 'read' || s === 'r' || s === 'ro' || s === 'read only' || s === 'قراءة' || s === 'قراءة فقط') {
    return false;
  }
  return null;
}

/**
 * Converts raw 16-bit Modbus register value into scaled engineering value.
 * Handles signed two's-complement conversion for INT16.
 */
export function decodeModbusRawValue(
  raw: number,
  dataType: string,
  scaleFactor: number,
): number {
  const u16 = raw & 0xffff;
  const dt = normalizeDataType(dataType) ?? 'UINT16';
  const signed = dt === 'INT16' && u16 > 32767 ? u16 - 65536 : u16;
  const safeScale = Number.isFinite(scaleFactor) && scaleFactor > 0 ? scaleFactor : 1;
  const scaled = signed * safeScale;
  return Number(scaled.toFixed(6));
}

/**
 * Inverse scaling for Modbus FC 06 writes.
 * Returns unsigned 16-bit integer (0..65535) ready for the wire.
 */
export function encodeModbusWriteValue(
  targetValue: number,
  dataType: string,
  scaleFactor: number,
): number {
  if (!Number.isFinite(targetValue)) {
    throw new Error('القيمة المستهدفة غير صالحة.');
  }
  const safeScale = Number.isFinite(scaleFactor) && scaleFactor > 0 ? scaleFactor : 1;
  const raw = Math.round(targetValue / safeScale);
  const dt = normalizeDataType(dataType) ?? 'UINT16';
  if (dt === 'INT16') {
    if (raw < -32768 || raw > 32767) {
      throw new Error('القيمة بعد التحويل خارج نطاق INT16 (-32768..32767).');
    }
    return raw < 0 ? raw + 65536 : raw;
  }
  if (raw < 0 || raw > 65535) {
    throw new Error('القيمة بعد التحويل خارج نطاق UINT16 (0..65535).');
  }
  return raw;
}

export function isValidSlaveId(slaveId: unknown): boolean {
  const n = Number(slaveId);
  return Number.isInteger(n) && n >= 1 && n <= 32;
}
