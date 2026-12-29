import {
  BrandProfile,
  DeviceCommandAck,
  DeviceLiveParam,
  DeviceRecord,
  GatewayStatusInfo,
  ParameterSheetVersion,
} from '../types';

export interface IiotBrokerState {
  wsConnected: boolean;
  brokerConfigured: boolean;
  brokerConnected: boolean;
  brokerHost: string;
}

export type IiotWsEvent =
  | {
      type: 'snapshot';
      configured: boolean;
      connected: boolean;
      brokerHost: string;
      gateways: GatewayStatusInfo[];
      latestTelemetry: Array<{
        deviceId: string;
        gatewayId: string;
        slaveId: number;
        ok: boolean;
        error?: string;
        params: Record<string, DeviceLiveParam>;
        timestamp: string;
      }>;
    }
  | {
      type: 'broker_status';
      configured: boolean;
      connected: boolean;
      brokerHost: string;
    }
  | ({
      type: 'gateway_status';
    } & GatewayStatusInfo)
  | {
      type: 'telemetry';
      deviceId: string;
      gatewayId: string;
      slaveId: number;
      ok: boolean;
      error?: string;
      params: Record<string, DeviceLiveParam>;
      timestamp: string;
    }
  | ({
      type: 'ack';
      gatewayId: string;
      slaveId: number;
      deviceId: string;
    } & DeviceCommandAck);

export interface IiotApiResponse {
  ok: boolean;
  error?: string;
  errors?: string[];
  [key: string]: unknown;
}

async function postJson(url: string, body: unknown): Promise<IiotApiResponse> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as IiotApiResponse;
    return data;
  } catch {
    return { ok: false, error: 'تعذر الاتصال بخادم البوابات (Backend).' };
  }
}

export async function fetchIiotHealth(): Promise<{
  ok: boolean;
  brokerConfigured: boolean;
  brokerConnected: boolean;
  brokerHost: string;
}> {
  try {
    const res = await fetch('/api/iiot/health');
    if (!res.ok) throw new Error('health failed');
    const data = (await res.json()) as Record<string, unknown>;
    return {
      ok: true,
      brokerConfigured: data.brokerConfigured === true,
      brokerConnected: data.brokerConnected === true,
      brokerHost: String(data.brokerHost ?? ''),
    };
  } catch {
    return {
      ok: false,
      brokerConfigured: false,
      brokerConnected: false,
      brokerHost: '',
    };
  }
}

export async function syncProfileToBackend(
  profile: BrandProfile,
  version: ParameterSheetVersion,
): Promise<IiotApiResponse> {
  return postJson('/api/iiot/profiles', {
    profileId: profile.id,
    brand: profile.brand,
    model: profile.model,
    version: version.version,
    rows: version.rows,
  });
}

export async function syncDeviceToBackend(device: DeviceRecord): Promise<IiotApiResponse> {
  if (!device.gatewayId || !device.slaveId || !device.brandProfileId) {
    return { ok: false, error: 'gateway_id أو slave_id غير محدد لهذا الجهاز.' };
  }
  return postJson('/api/iiot/devices', {
    deviceId: device.id,
    siteName: device.siteName,
    gatewayId: device.gatewayId.trim(),
    slaveId: device.slaveId,
    brandProfileId: device.brandProfileId,
    commCardBlocked:
      device.commCard.status === 'separate' && !device.commCard.installed,
  });
}

export async function pushGatewayConfig(gatewayId?: string): Promise<IiotApiResponse> {
  return postJson('/api/iiot/config/push', gatewayId ? { gatewayId } : {});
}

export async function sendIiotWriteCommand(params: {
  deviceId: string;
  parameterName: string;
  value: number;
}): Promise<IiotApiResponse> {
  return postJson('/api/iiot/cmd', params);
}

/**
 * Connects to the real-time WebSocket stream (`/ws/iiot`) with automatic reconnect.
 * Returns a cleanup function.
 */
export function connectIiotWebSocket(
  onEvent: (event: IiotWsEvent) => void,
  onWsStatus: (connected: boolean) => void,
): () => void {
  if (typeof window === 'undefined') return () => undefined;

  let disposed = false;
  let socket: WebSocket | null = null;
  let retryTimer: number | null = null;

  const open = () => {
    if (disposed) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/iiot`;
    try {
      socket = new WebSocket(wsUrl);
    } catch {
      onWsStatus(false);
      retryTimer = window.setTimeout(open, 5000);
      return;
    }

    socket.onopen = () => {
      if (!disposed) onWsStatus(true);
    };

    socket.onmessage = (evt) => {
      if (disposed) return;
      try {
        const parsed = JSON.parse(String(evt.data)) as IiotWsEvent;
        if (parsed && typeof parsed.type === 'string') {
          onEvent(parsed);
        }
      } catch {
        // Ignore malformed payloads
      }
    };

    socket.onclose = () => {
      if (disposed) return;
      onWsStatus(false);
      retryTimer = window.setTimeout(open, 4000);
    };

    socket.onerror = () => {
      socket?.close();
    };
  };

  open();

  return () => {
    disposed = true;
    if (retryTimer !== null) window.clearTimeout(retryTimer);
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
      socket.close();
    }
  };
}
