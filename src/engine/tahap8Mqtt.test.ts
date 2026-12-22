import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeMqttPackets,
  decodeRemainingLength,
  encodeMqttConnect,
  encodeMqttDisconnect,
  encodeMqttPingReq,
  encodeMqttPublish,
  encodeMqttSubscribe,
  encodeRemainingLength,
  parseMqttScadaMessage,
  validateMqttTopicFilter,
} from './mqttWsClient';
import { applyTagMappingsAndConvert } from './scadaStreamAdapter';

describe('Tahap 8 — Native MQTT 3.1.1 over WebSockets Codec', () => {
  it('encodes and decodes variable-length remaining lengths accurately', () => {
    for (const n of [0, 1, 127, 128, 16383, 16384, 2097151]) {
      const enc = encodeRemainingLength(n);
      const dec = decodeRemainingLength(enc, 0);
      assert.ok(dec);
      assert.equal(dec.value, n);
      assert.equal(dec.bytesRead, enc.length);
    }
  });

  it('encodes CONNECT with MQTT 3.1.1 header, clean session, and optional auth flags', () => {
    const pktAnon = encodeMqttConnect({ clientId: 'ipn-1', keepAliveSec: 30 });
    assert.equal(pktAnon[0], 0x10);
    // Protocol level 4 at header+2+rem(1)+2+4 = byte 8
    assert.equal(pktAnon[8], 0x04);
    assert.equal(pktAnon[9], 0x02); // Clean session only

    const pktAuth = encodeMqttConnect({
      clientId: 'ipn-2',
      username: 'scada',
      password: 'secret',
      keepAliveSec: 45,
    });
    assert.equal(pktAuth[0], 0x10);
    assert.equal(pktAuth[9], 0xc2); // Clean session + user + pass
  });

  it('encodes SUBSCRIBE, PINGREQ, and DISCONNECT packets properly', () => {
    const sub = encodeMqttSubscribe(7, 'indopanet/scada/#', 0);
    assert.equal(sub[0], 0x82);
    assert.equal(sub[2], 0x00);
    assert.equal(sub[3], 0x07);
    assert.deepEqual(Array.from(encodeMqttPingReq()), [0xc0, 0x00]);
    assert.deepEqual(Array.from(encodeMqttDisconnect()), [0xe0, 0x00]);
  });

  it('decodes fragmented multi-frame CONNACK + SUBACK + QoS 0/1 PUBLISH packets', () => {
    const connack = new Uint8Array([0x20, 0x02, 0x00, 0x00]);
    const suback = new Uint8Array([0x90, 0x03, 0x00, 0x01, 0x00]);
    const pub0 = encodeMqttPublish('indopanet/scada/node/J-1/pressure', '24.5', 0);
    const pub1 = encodeMqttPublish(
      'indopanet/scada/batch',
      JSON.stringify({ readings: [{ nodeId: 'J-2', metric: 'pressure', value: 2.1 }] }),
      1,
      42
    );
    const pingresp = new Uint8Array([0xd0, 0x00]);

    const stream = new Uint8Array(
      connack.length + suback.length + pub0.length + pub1.length + pingresp.length
    );
    let pos = 0;
    for (const part of [connack, suback, pub0, pub1, pingresp]) {
      stream.set(part, pos);
      pos += part.length;
    }

    // Feed half-buffer first to simulate WS chunk fragmentation
    const splitAt = Math.floor(stream.length / 2);
    const first = decodeMqttPackets(stream.subarray(0, splitAt));
    const combined = new Uint8Array(first.remaining.length + (stream.length - splitAt));
    combined.set(first.remaining, 0);
    combined.set(stream.subarray(splitAt), first.remaining.length);
    const second = decodeMqttPackets(combined);

    const all = [...first.packets, ...second.packets];
    assert.equal(second.remaining.length, 0);
    assert.equal(all.length, 5);
    assert.equal(all[0].type, 'connack');
    assert.equal(all[1].type, 'suback');
    assert.equal(all[2].type, 'publish');
    if (all[2].type === 'publish') {
      assert.equal(all[2].payload, '24.5');
    }
    assert.equal(all[3].type, 'publish');
    if (all[3].type === 'publish') {
      assert.equal(all[3].qos, 1);
      assert.equal(all[3].packetId, 42);
    }
    assert.equal(all[4].type, 'pingresp');
  });

  it('validates MQTT topics and parses both JSON and numeric leaf topic conventions', () => {
    assert.equal(validateMqttTopicFilter('indopanet/scada/#').ok, true);
    assert.equal(validateMqttTopicFilter('   ').ok, false);

    const leaf = parseMqttScadaMessage('indopanet/scada/node/J-1/pressure', '27.4');
    assert.equal(leaf.length, 1);
    assert.equal(leaf[0].assetKind, 'node');
    assert.equal(leaf[0].assetId, 'J-1');
    assert.equal(leaf[0].metric, 'pressure');
    assert.equal(leaf[0].value, 27.4);

    const linkLeaf = parseMqttScadaMessage('pdam/scada/link/P-3/flow', '14.8');
    assert.equal(linkLeaf.length, 1);
    assert.equal(linkLeaf[0].assetKind, 'link');
    assert.equal(linkLeaf[0].assetId, 'P-3');
    assert.equal(linkLeaf[0].metric, 'flow');

    const jsonObs = parseMqttScadaMessage(
      'indopanet/scada/raw',
      JSON.stringify({ readings: [{ tag: 'PT_J1', metric: 'pressure', value: 2.5 }] })
    );
    const mapped = applyTagMappingsAndConvert(jsonObs, [
      {
        id: 'm1',
        externalTag: 'PT_J1',
        assetKind: 'node',
        assetId: 'J-1',
        metric: 'pressure',
        unitScale: 10.197, // bar -> mH2O
        offset: 0,
        enabled: true,
      },
    ]);
    assert.equal(mapped.length, 1);
    assert.ok(Math.abs(mapped[0].value - 25.4925) < 0.01);
  });
});
