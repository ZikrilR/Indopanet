import { SensorObservation } from './types';
import { parseScadaPayloadToObservations } from './scadaPolling';
import { ScadaWsClientHandle, validateScadaWebSocketUrl } from './scadaStreamAdapter';

export const DEFAULT_MQTT_TOPIC = 'indopanet/scada/#';

export type DecodedMqttPacket =
  | { type: 'connack'; sessionPresent: boolean; returnCode: number }
  | { type: 'suback'; packetId: number; returnCodes: number[] }
  | { type: 'publish'; topic: string; payload: string; qos: 0 | 1 | 2; packetId?: number }
  | { type: 'pingresp' }
  | { type: 'unknown'; packetType: number };

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function encodeRemainingLength(length: number): Uint8Array<ArrayBuffer> {
  if (!Number.isFinite(length) || length < 0 || length > 268_435_455) {
    throw new RangeError(`Invalid MQTT remaining length: ${length}`);
  }
  const bytes: number[] = [];
  let x = Math.floor(length);
  do {
    let encoded = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) encoded |= 0x80;
    bytes.push(encoded);
  } while (x > 0);
  return new Uint8Array(bytes);
}

export function decodeRemainingLength(
  data: Uint8Array,
  offset = 1
): { value: number; bytesRead: number } | null {
  let multiplier = 1;
  let value = 0;
  let bytesRead = 0;
  for (let i = 0; i < 4; i += 1) {
    const idx = offset + i;
    if (idx >= data.length) return null; // Incomplete frame
    const encodedByte = data[idx];
    value += (encodedByte & 0x7f) * multiplier;
    bytesRead += 1;
    if ((encodedByte & 0x80) === 0) {
      return { value, bytesRead };
    }
    multiplier *= 128;
  }
  throw new Error('Malformed MQTT remaining length (exceeds 4 bytes)');
}

function encodeUtf8String(str: string): Uint8Array {
  const utf8 = textEncoder.encode(str);
  if (utf8.length > 65535) {
    throw new RangeError(`MQTT string exceeds 65535 bytes: ${utf8.length}`);
  }
  const out = new Uint8Array(2 + utf8.length);
  out[0] = (utf8.length >> 8) & 0xff;
  out[1] = utf8.length & 0xff;
  out.set(utf8, 2);
  return out;
}

function concatBytes(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(new ArrayBuffer(total));
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

/**
 * Encodes an MQTT 3.1.1 CONNECT packet with clean session enabled.
 */
export function encodeMqttConnect(opts: {
  clientId: string;
  username?: string;
  password?: string;
  keepAliveSec?: number;
}): Uint8Array<ArrayBuffer> {
  const keepAlive = Math.max(10, Math.min(65535, Math.round(opts.keepAliveSec ?? 30)));
  let connectFlags = 0x02; // Clean session
  const payloadParts: Uint8Array[] = [encodeUtf8String(opts.clientId.slice(0, 64))];
  if (opts.username && opts.username.length > 0) {
    connectFlags |= 0x80;
    payloadParts.push(encodeUtf8String(opts.username));
    if (opts.password && opts.password.length > 0) {
      connectFlags |= 0x40;
      payloadParts.push(encodeUtf8String(opts.password));
    }
  }
  const variableHeader = new Uint8Array([
    0x00, 0x04, // Protocol name length = 4
    0x4d, 0x51, 0x54, 0x54, // "MQTT"
    0x04, // Protocol level 4 (MQTT 3.1.1)
    connectFlags,
    (keepAlive >> 8) & 0xff,
    keepAlive & 0xff,
  ]);
  const body = concatBytes([variableHeader, ...payloadParts]);
  return concatBytes([new Uint8Array([0x10]), encodeRemainingLength(body.length), body]);
}

/**
 * Encodes an MQTT 3.1.1 SUBSCRIBE packet for a single topic filter.
 */
export function encodeMqttSubscribe(
  packetId: number,
  topicFilter: string,
  qos: 0 | 1 = 0
): Uint8Array<ArrayBuffer> {
  const id = packetId & 0xffff;
  const body = concatBytes([
    new Uint8Array([(id >> 8) & 0xff, id & 0xff]),
    encodeUtf8String(topicFilter),
    new Uint8Array([qos]),
  ]);
  return concatBytes([new Uint8Array([0x82]), encodeRemainingLength(body.length), body]);
}

export function encodeMqttPingReq(): Uint8Array<ArrayBuffer> {
  return new Uint8Array([0xc0, 0x00]);
}

export function encodeMqttDisconnect(): Uint8Array<ArrayBuffer> {
  return new Uint8Array([0xe0, 0x00]);
}

/**
 * Encodes an MQTT 3.1.1 PUBLISH packet (primarily for tests & diagnostics).
 */
export function encodeMqttPublish(
  topic: string,
  payload: string,
  qos: 0 | 1 = 0,
  packetId = 1
): Uint8Array<ArrayBuffer> {
  const firstByte = 0x30 | (qos << 1);
  const parts: Uint8Array[] = [encodeUtf8String(topic)];
  if (qos > 0) {
    parts.push(new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]));
  }
  parts.push(textEncoder.encode(payload));
  const body = concatBytes(parts);
  return concatBytes([new Uint8Array([firstByte]), encodeRemainingLength(body.length), body]);
}

/**
 * Decodes all complete MQTT 3.1.1 packets from a byte buffer and returns leftover unconsumed bytes.
 */
export function decodeMqttPackets(buffer: Uint8Array): {
  packets: DecodedMqttPacket[];
  remaining: Uint8Array<ArrayBuffer>;
} {
  const packets: DecodedMqttPacket[] = [];
  let offset = 0;

  while (offset < buffer.length) {
    const headerByte = buffer[offset];
    const packetType = (headerByte >> 4) & 0x0f;
    const rem = decodeRemainingLength(buffer, offset + 1);
    if (!rem) break;

    const frameStart = offset + 1 + rem.bytesRead;
    const frameEnd = frameStart + rem.value;
    if (frameEnd > buffer.length) break; // Wait for remaining fragmented bytes

    const body = buffer.subarray(frameStart, frameEnd);

    if (packetType === 2 && body.length >= 2) {
      packets.push({
        type: 'connack',
        sessionPresent: (body[0] & 0x01) === 1,
        returnCode: body[1],
      });
    } else if (packetType === 3 && body.length >= 2) {
      const qos = ((headerByte >> 1) & 0x03) as 0 | 1 | 2;
      const topicLen = (body[0] << 8) | body[1];
      let pos = 2;
      if (pos + topicLen <= body.length) {
        const topic = textDecoder.decode(body.subarray(pos, pos + topicLen));
        pos += topicLen;
        let packetId: number | undefined;
        if (qos > 0 && pos + 2 <= body.length) {
          packetId = (body[pos] << 8) | body[pos + 1];
          pos += 2;
        }
        const payload = textDecoder.decode(body.subarray(pos));
        packets.push({ type: 'publish', topic, payload, qos, packetId });
      }
    } else if (packetType === 9 && body.length >= 2) {
      const packetId = (body[0] << 8) | body[1];
      const returnCodes = Array.from(body.subarray(2));
      packets.push({ type: 'suback', packetId, returnCodes });
    } else if (packetType === 13) {
      packets.push({ type: 'pingresp' });
    } else {
      packets.push({ type: 'unknown', packetType });
    }

    offset = frameEnd;
  }

  return {
    packets,
    remaining: offset < buffer.length ? buffer.slice(offset) : new Uint8Array(new ArrayBuffer(0)),
  };
}

export function validateMqttTopicFilter(
  raw: string
): { ok: true; topic: string } | { ok: false; reasonId: string; reasonEn: string } {
  const topic = raw.trim();
  if (!topic) {
    return {
      ok: false,
      reasonId: 'Masukkan topic filter MQTT terlebih dahulu (mis. indopanet/scada/#).',
      reasonEn: 'Please enter an MQTT topic filter first (e.g. indopanet/scada/#).',
    };
  }
  if (topic.includes('\0') || topic.length > 256) {
    return {
      ok: false,
      reasonId: 'Topic filter MQTT tidak valid.',
      reasonEn: 'Invalid MQTT topic filter.',
    };
  }
  return { ok: true, topic };
}

/**
 * Parses MQTT SCADA payloads in either JSON batch/single format or numeric leaf topic format:
 *   e.g. `indopanet/scada/node/J-1/pressure` -> payload `"24.5"`
 *        `indopanet/scada/link/P-2/flow`     -> payload `"12.3"`
 */
export function parseMqttScadaMessage(topic: string, payloadText: string): SensorObservation[] {
  const trimmed = payloadText.trim();
  if (!trimmed) return [];

  // 1) JSON payload (object or array)
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const json = JSON.parse(trimmed);
      const batch = parseScadaPayloadToObservations(json);
      if (batch.length > 0) return batch;
    } catch {
      return [];
    }
  }

  // 2) Numeric payload with topic path convention: .../node|link/<assetId>/<metric>
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return [];
  const segs = topic.split('/').filter(Boolean);
  if (segs.length >= 3) {
    const metricRaw = segs[segs.length - 1].toLowerCase();
    const assetId = segs[segs.length - 2];
    const kindRaw = segs[segs.length - 3].toLowerCase();
    const assetKind: 'node' | 'link' =
      kindRaw === 'link' || kindRaw === 'pipe' || metricRaw.includes('flow') ? 'link' : 'node';
    const metric: SensorObservation['metric'] = metricRaw.includes('flow')
      ? 'flow'
      : metricRaw.includes('head')
        ? 'head'
        : metricRaw.includes('level')
          ? 'level'
          : 'pressure';
    return [
      {
        id: `${assetKind}_${assetId}_${metric}`,
        assetKind,
        assetId,
        metric,
        value: num,
        timestamp: new Date().toISOString(),
      },
    ];
  }

  return [];
}

/**
 * Native browser MQTT 3.1.1 over WebSockets client (0 external npm dependencies).
 */
export function createScadaMqttWsClient(opts: {
  url: string;
  topic: string;
  username?: string;
  password?: string;
  keepAliveSec?: number;
  maxReconnects?: number;
  onObservations: (obs: SensorObservation[]) => void;
  onStatus?: (
    state: 'connecting' | 'connected' | 'reconnecting' | 'closed' | 'error',
    detail?: string
  ) => void;
}): ScadaWsClientHandle {
  const urlCheck = validateScadaWebSocketUrl(opts.url);
  if (!urlCheck.ok) {
    opts.onStatus?.('error', urlCheck.reasonId);
    return { close: () => {} };
  }
  const topicCheck = validateMqttTopicFilter(opts.topic || DEFAULT_MQTT_TOPIC);
  if (!topicCheck.ok) {
    opts.onStatus?.('error', topicCheck.reasonId);
    return { close: () => {} };
  }

  let closedByUser = false;
  let attempts = 0;
  let socket: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let pingTimer: ReturnType<typeof setInterval> | null = null;
  let rxBuffer = new Uint8Array(0);
  const maxReconnects = opts.maxReconnects ?? 5;
  const keepAliveSec = Math.max(15, Math.min(120, Math.round(opts.keepAliveSec ?? 30)));
  const clientId = `indopanet_${Math.random().toString(36).slice(2, 10)}`;

  const stopPing = () => {
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
  };

  const MAX_MQTT_RX_BUFFER_BYTES = 4 * 1024 * 1024;

  const connect = () => {
    if (closedByUser) return;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    rxBuffer = new Uint8Array(0);
    opts.onStatus?.(attempts === 0 ? 'connecting' : 'reconnecting');

    try {
      socket = new WebSocket(urlCheck.url, ['mqtt']);
      socket.binaryType = 'arraybuffer';
    } catch (err) {
      opts.onStatus?.('error', err instanceof Error ? err.message : 'MQTT WebSocket open failed');
      return;
    }

    socket.onopen = () => {
      if (!socket || socket.readyState !== WebSocket.OPEN) return;
      const pkt = encodeMqttConnect({
        clientId,
        username: opts.username,
        password: opts.password,
        keepAliveSec,
      });
      socket.send(pkt);
    };

    socket.onmessage = (ev) => {
      if (!(ev.data instanceof ArrayBuffer)) return;
      const chunk = new Uint8Array(ev.data);
      if (rxBuffer.length + chunk.length > MAX_MQTT_RX_BUFFER_BYTES) {
        rxBuffer = new Uint8Array(0);
        opts.onStatus?.('error', 'MQTT frame exceeded 4 MB buffer limit');
        socket?.close();
        return;
      }
      rxBuffer = concatBytes([rxBuffer, chunk]);
      let decoded: ReturnType<typeof decodeMqttPackets>;
      try {
        decoded = decodeMqttPackets(rxBuffer);
      } catch (err) {
        opts.onStatus?.('error', err instanceof Error ? err.message : 'Malformed MQTT packet');
        rxBuffer = new Uint8Array(0);
        return;
      }
      rxBuffer = decoded.remaining;

      for (const pkt of decoded.packets) {
        if (pkt.type === 'connack') {
          if (pkt.returnCode === 0) {
            attempts = 0;
            opts.onStatus?.('connected');
            socket?.send(encodeMqttSubscribe(1, topicCheck.topic, 0));
            stopPing();
            pingTimer = setInterval(() => {
              if (socket?.readyState === WebSocket.OPEN) {
                socket.send(encodeMqttPingReq());
              }
            }, Math.floor(keepAliveSec * 0.75 * 1000));
          } else {
            const reason =
              pkt.returnCode === 4 || pkt.returnCode === 5
                ? 'MQTT auth ditolak (periksa username/password).'
                : `MQTT CONNACK ditolak (kode ${pkt.returnCode}).`;
            opts.onStatus?.('error', reason);
            closedByUser = true;
            socket?.close();
          }
        } else if (pkt.type === 'publish') {
          const obs = parseMqttScadaMessage(pkt.topic, pkt.payload);
          if (obs.length > 0) opts.onObservations(obs);
        }
      }
    };

    socket.onerror = () => {
      opts.onStatus?.('error', 'MQTT WebSocket connection error');
    };

    socket.onclose = () => {
      stopPing();
      socket = null;
      if (closedByUser) {
        opts.onStatus?.('closed');
        return;
      }
      if (attempts < maxReconnects) {
        attempts += 1;
        const delayMs = Math.min(15000, 1000 * Math.pow(2, attempts - 1));
        opts.onStatus?.('reconnecting', `Retry ${attempts}/${maxReconnects}`);
        reconnectTimer = setTimeout(connect, delayMs);
      } else {
        opts.onStatus?.('error', 'MQTT max reconnect attempts reached');
      }
    };
  };

  connect();

  return {
    close: () => {
      closedByUser = true;
      stopPing();
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (socket) {
        try {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(encodeMqttDisconnect());
          }
          socket.close();
        } catch {
          // Ignore close errors
        }
        socket = null;
      }
    },
  };
}
