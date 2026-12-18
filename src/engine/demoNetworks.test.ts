import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_SIMULATION_SCENARIOS } from './demoNetworks';
import { runHydraulicSimulationAsync } from './solver';
import { exportToGeoJSON, exportToInp } from './inpExporter';
import { detectNaturalUtmZone, getUtmZoneInfo, latLngToUtm } from './utmProjection';

test('DEMO_SIMULATION_SCENARIOS provides exactly 15 unique road-aligned hydraulic demos with explicit Indonesian UTM zones', () => {
  assert.equal(DEMO_SIMULATION_SCENARIOS.length, 15);
  const ids = new Set(DEMO_SIMULATION_SCENARIOS.map((d) => d.id));
  assert.equal(ids.size, 15);

  const categories = new Set(DEMO_SIMULATION_SCENARIOS.map((d) => d.category));
  assert.ok(categories.has('gravity'), 'Must include gravity demos');
  assert.ok(categories.has('pump'), 'Must include pump demos');
  assert.ok(categories.has('valve'), 'Must include valve demos');
  assert.ok(categories.has('quality'), 'Must include water quality demos');
  assert.ok(categories.has('hybrid'), 'Must include hybrid/multi-zone demos');

  const utmZonesUsed = new Set<string>();
  for (let i = 0; i < DEMO_SIMULATION_SCENARIOS.length; i++) {
    const demo = DEMO_SIMULATION_SCENARIOS[i];
    assert.equal(demo.number, i + 1);
    assert.ok(demo.titleId.length > 5);
    assert.ok(demo.titleEn.length > 5);
    assert.ok(demo.learningPointsId.length >= 3);
    assert.ok(demo.learningPointsEn.length >= 3);
    const zInfo = getUtmZoneInfo(demo.utmZone);
    assert.ok(zInfo, `${demo.id} must use a valid Indonesian UTM zone (got ${demo.utmZone})`);
    assert.equal(demo.epsg, zInfo.epsg, `${demo.id} EPSG must match UTM zone ${demo.utmZone}`);
    utmZonesUsed.add(demo.utmZone);
  }
  assert.ok(utmZonesUsed.size >= 10, `Expected diverse UTM zones across Indonesia (got ${utmZonesUsed.size})`);
});

test('All 15 demos have valid UTM CRS metadata, road-aligned vertices, metric lengths, and clean EPANET 2.2 WASM solves', async () => {
  for (const demo of DEMO_SIMULATION_SCENARIOS) {
    const net = demo.buildNetwork();
    const nodes = Object.values(net.nodes);
    const links = Object.values(net.links);
    const pipes = links.filter((l) => l.type === 'pipe');
    assert.ok(nodes.length >= 6, `${demo.id} should have >= 6 nodes`);
    assert.ok(links.length >= 6, `${demo.id} should have >= 6 links`);

    // Check explicit UTM CRS metadata on built network
    assert.equal(net.coordinateBounds?.preferredUtmZone, demo.utmZone);
    assert.equal(net.coordinateBounds?.displayCrs, 'UTM');

    // No duplicate IDs and no NaN coordinates; verify Indonesia WGS84 bounds + UTM match
    const nodeIds = new Set<string>();
    let latSum = 0;
    let lngSum = 0;
    for (const n of nodes) {
      assert.ok(!nodeIds.has(n.id), `${demo.id} duplicate node id ${n.id}`);
      nodeIds.add(n.id);
      assert.ok(Number.isFinite(n.lat) && Number.isFinite(n.lng) && Number.isFinite(n.elevation), `${demo.id} node ${n.id} has NaN`);
      assert.ok(
        n.lat >= -11.5 && n.lat <= 6.5 && n.lng >= 94.5 && n.lng <= 141.5,
        `${demo.id} node ${n.id} must be in Indonesia bounds (got ${n.lat}, ${n.lng})`
      );
      latSum += n.lat;
      lngSum += n.lng;
    }
    const naturalZone = detectNaturalUtmZone(latSum / nodes.length, lngSum / nodes.length);
    assert.equal(demo.utmZone, naturalZone.id, `${demo.id} utmZone must match centroid natural UTM ${naturalZone.id}`);

    // Verify road-aligned vertices and UTM metric pipe lengths
    const linkIds = new Set<string>();
    let totalVertices = 0;
    for (const l of links) {
      assert.ok(!linkIds.has(l.id), `${demo.id} duplicate link id ${l.id}`);
      linkIds.add(l.id);
      assert.ok(net.nodes[l.fromNode] && net.nodes[l.toNode], `${demo.id} link ${l.id} invalid endpoints`);
      for (const v of l.vertices) {
        assert.ok(Number.isFinite(v.lat) && Number.isFinite(v.lng), `${demo.id} link ${l.id} has NaN vertex`);
      }
      totalVertices += l.vertices.length;
      if (l.type === 'pipe') {
        const pts = [
          { lat: net.nodes[l.fromNode].lat, lng: net.nodes[l.fromNode].lng },
          ...l.vertices,
          { lat: net.nodes[l.toNode].lat, lng: net.nodes[l.toNode].lng },
        ];
        let utmLen = 0;
        let prev = latLngToUtm(pts[0].lat, pts[0].lng, demo.utmZone);
        for (let i = 1; i < pts.length; i++) {
          const cur = latLngToUtm(pts[i].lat, pts[i].lng, demo.utmZone);
          utmLen += Math.hypot(cur.easting - prev.easting, cur.northing - prev.northing);
          prev = cur;
        }
        const expected = Math.max(20, Math.round(utmLen));
        assert.ok(Math.abs(l.length - expected) <= 2, `${demo.id} pipe ${l.id} length ${l.length}m != UTM polyline ${expected}m`);
      }
    }
    assert.ok(totalVertices >= 3, `${demo.id} must include road bend vertices (got ${totalVertices})`);

    // Verify INP & GeoJSON export CRS/UTM consistency & [VERTICES]
    const inpText = exportToInp(net);
    assert.ok(inpText.includes(`;CRS\tUTM ${demo.utmZone}\tEPSG:${demo.epsg}`), `${demo.id} INP missing CRS comment`);
    assert.ok(inpText.includes('[VERTICES]'), `${demo.id} INP missing [VERTICES] section`);
    const geo = JSON.parse(exportToGeoJSON(net));
    assert.equal(geo.utmZone, demo.utmZone);
    assert.equal(geo.utmEpsg, demo.epsg);

    if (demo.id === 'demo-13-chlorine-decay') {
      assert.equal(net.options.qualityType, 'CHEMICAL');
    } else if (demo.id === 'demo-14-water-age-tank') {
      assert.equal(net.options.qualityType, 'AGE');
    } else {
      assert.equal(net.options.qualityType, 'NONE', `${demo.id} should default to hydraulic pressure view`);
    }

    const res = await runHydraulicSimulationAsync(net);
    assert.ok(
      !res.hasErrors && res.summary.convergedAllSteps,
      `${demo.id} (${demo.titleId}) failed EPANET WASM solve: ${res.warnings.join('; ')}`
    );
    assert.equal(res.warnings.length, 0, `${demo.id} unexpected warnings: ${res.warnings.join('; ')}`);
    assert.equal(
      res.summary.negativePressureNodes.length,
      0,
      `${demo.id} had negative pressure nodes: ${res.summary.negativePressureNodes.join(', ')}`
    );
    assert.ok(res.timesteps.length >= 1, `${demo.id} must produce at least 1 timestep`);
    assert.ok((res.reportText?.length ?? 0) > 500, `${demo.id} must produce non-empty .rpt report`);

    if (net.options.durationHours >= 24) {
      assert.ok(
        res.timesteps.length >= 24,
        `${demo.id} EPS should produce >= 24 timesteps (got ${res.timesteps.length})`
      );
    }

    for (const ts of res.timesteps) {
      for (const n of nodes) {
        if (n.type !== 'junction') continue;
        const nr = ts.nodes[n.id];
        assert.ok(nr, `${demo.id} missing result for ${n.id} at ${ts.timeLabel}`);
        assert.ok(
          Number.isFinite(nr.pressure) && nr.pressure > 2,
          `${demo.id} node ${n.id} has low/negative pressure ${nr.pressure.toFixed(2)} m at ${ts.timeLabel}`
        );
      }
      for (const p of pipes) {
        const lr = ts.links[p.id];
        assert.ok(lr && Number.isFinite(lr.flow) && Number.isFinite(lr.velocity) && Number.isFinite(lr.headloss), `${demo.id} pipe ${p.id} invalid link result`);
      }
    }

    if (demo.id === 'demo-10-prv-pressure-zone') {
      const ts0 = res.timesteps[0];
      assert.ok(
        Math.abs(ts0.nodes['J-HILIR'].pressure - 28) < 0.5,
        `Demo 10 PRV downstream J-HILIR should regulate at ~28 m (got ${ts0.nodes['J-HILIR'].pressure})`
      );
    }

    if (demo.id === 'demo-11-fcv-check-valve') {
      const ts0 = res.timesteps[0];
      assert.ok(
        Math.abs(ts0.links['FCV-01'].flow - 5.0) < 0.05,
        `Demo 11 FCV-01 should cap at 5.00 LPS (got ${ts0.links['FCV-01'].flow})`
      );
    }

    if (demo.id === 'demo-13-chlorine-decay') {
      const lastTs = res.timesteps[res.timesteps.length - 1];
      const qStart = lastTs.nodes['R-IPA'].quality;
      const qEnd = lastTs.nodes['J-UJUNG'].quality;
      assert.ok(qStart > 0.7 && qEnd > 0 && qEnd < qStart, `Demo 13 chlorine should decay (${qStart} -> ${qEnd})`);
    }

    if (demo.id === 'demo-14-water-age-tank') {
      const lastTs = res.timesteps[res.timesteps.length - 1];
      const ageDeadEnd = lastTs.nodes['J-DEADEND'].waterAge;
      const ageNear = lastTs.nodes['J-DEKAT'].waterAge;
      assert.ok(ageDeadEnd > ageNear, `Demo 14 dead-end age (${ageDeadEnd}) should exceed near node (${ageNear})`);
    }

    if (demo.id === 'demo-15-complete-municipal-spam') {
      const ts0 = res.timesteps[0];
      assert.ok(
        Math.abs(ts0.nodes['J-PRV2'].pressure - 26) < 0.5,
        `Demo 15 PRV-01 downstream J-PRV2 should regulate at ~26 m (got ${ts0.nodes['J-PRV2'].pressure})`
      );
      assert.ok(Object.keys(net.customerPoints ?? {}).length >= 5, 'Demo 15 should include roadside SR customer points');
    }
  }
});
