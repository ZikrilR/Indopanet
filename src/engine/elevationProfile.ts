import { HydraulicNetwork, LatLngPoint, NetworkNode, PipeLink } from './types';
import { calculatePolylineLengthMeters, getUnitConversion } from './units';

export interface ProfileSamplePoint {
  distM: number;
  latLng: LatLngPoint;
  elevM: number;
  slopePct: number;
  linkId: string;
}

export interface ProfileIntermediateNode {
  nodeId: string;
  distM: number;
  elevM: number;
  latLng: LatLngPoint;
  type: NetworkNode['type'];
}

export interface PipeElevationProfileData {
  linkIds: string[];
  nodeIds: string[];
  primaryLinkId: string;
  fromNode: string;
  toNode: string;
  startElevM: number;
  endElevM: number;
  demSynced: boolean;
  maxDemDiffM: number;
  totalDistM: number;
  minElevM: number;
  maxElevM: number;
  avgElevM: number;
  elevGainM: number;
  elevLossM: number;
  maxSlopePct: number;
  avgSlopePct: number;
  peakSampleIndex: number;
  peakPoint: ProfileSamplePoint;
  samples: ProfileSamplePoint[];
  intermediateNodes: ProfileIntermediateNode[];
}

/**
 * Replaces a split pipe ID inside an active profile chain with its two new child pipe IDs,
 * preserving the ordered direction along the pipeline.
 */
export function replaceSplitPipeInProfileIds(
  currentIds: string[],
  splitPipeId: string,
  newPipeIds: [string, string]
): string[] {
  const idx = currentIds.indexOf(splitPipeId);
  if (idx === -1) return currentIds;
  const next = [...currentIds];
  next.splice(idx, 1, newPipeIds[0], newPipeIds[1]);
  return next;
}

/**
 * Projects a lat/lng point onto the closest point along a polyline and returns the
 * distance along the polyline in meters.
 */
export function projectLatLngToPolyline(
  point: LatLngPoint,
  polyline: LatLngPoint[]
): { projLatLng: LatLngPoint; distAlongM: number; perpDistM: number } | null {
  if (polyline.length < 2) return null;
  let bestPerpM = Infinity;
  let bestProj: LatLngPoint = polyline[0];
  let bestAlongM = 0;
  let accM = 0;

  for (let i = 0; i < polyline.length - 1; i++) {
    const a = polyline[i];
    const b = polyline[i + 1];
    const segLenM = calculatePolylineLengthMeters([a, b]);
    const cosLat = Math.cos((((a.lat + b.lat) * 0.5) * Math.PI) / 180);
    const dx = (b.lng - a.lng) * cosLat;
    const dy = b.lat - a.lat;
    const len2 = dx * dx + dy * dy;
    let t = 0;
    if (len2 > 1e-16) {
      const px = (point.lng - a.lng) * cosLat;
      const py = point.lat - a.lat;
      t = Math.max(0, Math.min(1, (px * dx + py * dy) / len2));
    }
    const proj: LatLngPoint = {
      lat: a.lat + (b.lat - a.lat) * t,
      lng: a.lng + (b.lng - a.lng) * t,
    };
    const perpM = calculatePolylineLengthMeters([point, proj]);
    if (perpM < bestPerpM) {
      bestPerpM = perpM;
      bestProj = proj;
      bestAlongM = accM + segLenM * t;
    }
    accM += segLenM;
  }

  return {
    projLatLng: bestProj,
    distAlongM: bestAlongM,
    perpDistM: bestPerpM,
  };
}

/**
 * Builds a continuous Google Earth-style elevation profile across one or more connected pipe links.
 * Start, end, and intermediate node elevations always match the connected node elevations exactly;
 * DEM terrain relief between endpoints is anchored smoothly onto those node elevations via residual interpolation.
 */
export function buildPipeElevationProfile(
  network: HydraulicNetwork,
  rawLinkIds: string[],
  sampleElevMetersFn: (pt: LatLngPoint) => number | null
): PipeElevationProfileData | null {
  const validPipes: PipeLink[] = [];
  for (const lid of rawLinkIds) {
    const link = network.links[lid];
    if (link && link.type === 'pipe' && network.nodes[link.fromNode] && network.nodes[link.toNode]) {
      validPipes.push(link);
    }
  }
  if (validPipes.length === 0) return null;

  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const lengthToMeters = conv.isSI ? 1 : 0.3048;

  interface SegmentSlice {
    linkId: string;
    a: LatLngPoint;
    b: LatLngPoint;
    startDistM: number;
    endDistM: number;
    pipeStartDistM: number;
    pipeEndDistM: number;
    pipeFromElevM: number;
    pipeToElevM: number;
    pipeDemFromM: number | null;
    pipeDemToM: number | null;
    startElevFallbackM: number;
    endElevFallbackM: number;
  }

  const slices: SegmentSlice[] = [];
  const intermediateNodes: ProfileIntermediateNode[] = [];
  const nodeIds: string[] = [];
  const boundaryNodeDistances: Array<{ distM: number; elevM: number; latLng: LatLngPoint; linkId: string }> = [];
  let maxDemDiffM = 0;
  let allNodesHaveDem = true;
  let runningDistM = 0;

  for (let pIdx = 0; pIdx < validPipes.length; pIdx++) {
    const pipe = validPipes[pIdx];
    const nFrom = network.nodes[pipe.fromNode];
    const nTo = network.nodes[pipe.toNode];
    const eFromM = nFrom.elevation * lengthToMeters;
    const eToM = nTo.elevation * lengthToMeters;
    const demFromRaw = sampleElevMetersFn({ lat: nFrom.lat, lng: nFrom.lng });
    const demToRaw = sampleElevMetersFn({ lat: nTo.lat, lng: nTo.lng });
    const demFromM = demFromRaw !== null && Number.isFinite(demFromRaw) ? demFromRaw : null;
    const demToM = demToRaw !== null && Number.isFinite(demToRaw) ? demToRaw : null;

    if (pIdx === 0) {
      nodeIds.push(nFrom.id);
      if (demFromM === null) allNodesHaveDem = false;
      else maxDemDiffM = Math.max(maxDemDiffM, Math.abs(eFromM - demFromM));
      boundaryNodeDistances.push({
        distM: 0,
        elevM: eFromM,
        latLng: { lat: nFrom.lat, lng: nFrom.lng },
        linkId: pipe.id,
      });
    } else {
      if (!nodeIds.includes(nFrom.id)) nodeIds.push(nFrom.id);
      if (demFromM === null) allNodesHaveDem = false;
      else maxDemDiffM = Math.max(maxDemDiffM, Math.abs(eFromM - demFromM));
      intermediateNodes.push({
        nodeId: nFrom.id,
        distM: runningDistM,
        elevM: eFromM,
        latLng: { lat: nFrom.lat, lng: nFrom.lng },
        type: nFrom.type,
      });
      boundaryNodeDistances.push({
        distM: runningDistM,
        elevM: eFromM,
        latLng: { lat: nFrom.lat, lng: nFrom.lng },
        linkId: pipe.id,
      });
    }

    const pts: LatLngPoint[] = [
      { lat: nFrom.lat, lng: nFrom.lng },
      ...pipe.vertices,
      { lat: nTo.lat, lng: nTo.lng },
    ];
    const segLengths = [];
    let pipeGeoTotal = 0;
    for (let s = 0; s < pts.length - 1; s++) {
      const d = calculatePolylineLengthMeters([pts[s], pts[s + 1]]);
      segLengths.push(d);
      pipeGeoTotal += d;
    }

    const usePipeLenFallback = pipeGeoTotal < 0.05;
    const effectiveTotal = usePipeLenFallback ? Math.max(1, pipe.length * lengthToMeters) : pipeGeoTotal;
    const pipeStartDistM = runningDistM;
    const pipeEndDistM = runningDistM + effectiveTotal;

    let pipeAcc = 0;
    for (let s = 0; s < pts.length - 1; s++) {
      const segLen = usePipeLenFallback
        ? effectiveTotal / Math.max(1, pts.length - 1)
        : segLengths[s];
      const f0 = effectiveTotal > 0 ? pipeAcc / effectiveTotal : 0;
      const f1 = effectiveTotal > 0 ? (pipeAcc + segLen) / effectiveTotal : 1;
      slices.push({
        linkId: pipe.id,
        a: pts[s],
        b: pts[s + 1],
        startDistM: runningDistM + pipeAcc,
        endDistM: runningDistM + pipeAcc + segLen,
        pipeStartDistM,
        pipeEndDistM,
        pipeFromElevM: eFromM,
        pipeToElevM: eToM,
        pipeDemFromM: demFromM,
        pipeDemToM: demToM,
        startElevFallbackM: eFromM + (eToM - eFromM) * f0,
        endElevFallbackM: eFromM + (eToM - eFromM) * f1,
      });
      pipeAcc += segLen;
    }
    runningDistM += effectiveTotal;

    if (pIdx === validPipes.length - 1) {
      if (!nodeIds.includes(nTo.id)) nodeIds.push(nTo.id);
      if (demToM === null) allNodesHaveDem = false;
      else maxDemDiffM = Math.max(maxDemDiffM, Math.abs(eToM - demToM));
      boundaryNodeDistances.push({
        distM: runningDistM,
        elevM: eToM,
        latLng: { lat: nTo.lat, lng: nTo.lng },
        linkId: pipe.id,
      });
    }
  }

  const totalDistM = Math.max(0.1, runningDistM);
  const numSamples = Math.max(36, Math.min(160, Math.round(totalDistM / 3)));

  // Build sorted distance grid including exact intermediate node boundaries so endpoints/nodes match 100%
  const rawDistGrid: number[] = [];
  for (let i = 0; i <= numSamples; i++) {
    rawDistGrid.push((i / numSamples) * totalDistM);
  }
  for (const bnd of boundaryNodeDistances) {
    rawDistGrid.push(bnd.distM);
  }
  rawDistGrid.sort((a, b) => a - b);

  const distGrid: number[] = [];
  for (const d of rawDistGrid) {
    if (distGrid.length === 0 || Math.abs(d - distGrid[distGrid.length - 1]) > 1e-4) {
      distGrid.push(d);
    }
  }

  const rawSamples: Array<{ distM: number; latLng: LatLngPoint; elevM: number; linkId: string }> = [];

  for (const targetDist of distGrid) {
    const exactBoundary = boundaryNodeDistances.find((b) => Math.abs(b.distM - targetDist) <= 1e-4);
    if (exactBoundary) {
      rawSamples.push({
        distM: targetDist,
        latLng: exactBoundary.latLng,
        elevM: exactBoundary.elevM,
        linkId: exactBoundary.linkId,
      });
      continue;
    }

    let chosen = slices[slices.length - 1];
    for (let s = 0; s < slices.length; s++) {
      if (targetDist <= slices[s].endDistM + 1e-6 || s === slices.length - 1) {
        chosen = slices[s];
        break;
      }
    }
    const span = Math.max(1e-9, chosen.endDistM - chosen.startDistM);
    const t = Math.max(0, Math.min(1, (targetDist - chosen.startDistM) / span));
    const pt: LatLngPoint = {
      lat: chosen.a.lat + (chosen.b.lat - chosen.a.lat) * t,
      lng: chosen.a.lng + (chosen.b.lng - chosen.a.lng) * t,
    };
    const demVal = sampleElevMetersFn(pt);
    const fallbackElev =
      chosen.startElevFallbackM + (chosen.endElevFallbackM - chosen.startElevFallbackM) * t;

    let anchoredElevM = fallbackElev;
    if (
      demVal !== null &&
      Number.isFinite(demVal) &&
      chosen.pipeDemFromM !== null &&
      chosen.pipeDemToM !== null
    ) {
      const pipeSpan = Math.max(1e-6, chosen.pipeEndDistM - chosen.pipeStartDistM);
      const u = Math.max(0, Math.min(1, (targetDist - chosen.pipeStartDistM) / pipeSpan));
      const resFrom = chosen.pipeFromElevM - chosen.pipeDemFromM;
      const resTo = chosen.pipeToElevM - chosen.pipeDemToM;
      anchoredElevM = demVal + resFrom * (1 - u) + resTo * u;
    }

    rawSamples.push({
      distM: targetDist,
      latLng: pt,
      elevM: anchoredElevM,
      linkId: chosen.linkId,
    });
  }

  let minElevM = Infinity;
  let maxElevM = -Infinity;
  let sumElevM = 0;
  let peakSampleIndex = 0;
  let elevGainM = 0;
  let elevLossM = 0;
  let maxSlopePct = 0;
  let absSlopeDistWeighted = 0;

  const samples: ProfileSamplePoint[] = rawSamples.map((s, idx) => {
    if (s.elevM < minElevM) minElevM = s.elevM;
    if (s.elevM > maxElevM) {
      maxElevM = s.elevM;
      peakSampleIndex = idx;
    }
    sumElevM += s.elevM;

    if (idx > 0) {
      const prev = rawSamples[idx - 1];
      const dz = s.elevM - prev.elevM;
      if (dz > 0) elevGainM += dz;
      else if (dz < 0) elevLossM += -dz;
    }

    const iPrev = Math.max(0, idx - 1);
    const iNext = Math.min(rawSamples.length - 1, idx + 1);
    const dd = Math.max(1e-6, rawSamples[iNext].distM - rawSamples[iPrev].distM);
    const localSlopePct = ((rawSamples[iNext].elevM - rawSamples[iPrev].elevM) / dd) * 100;

    return {
      ...s,
      slopePct: localSlopePct,
    };
  });

  for (let i = 1; i < samples.length; i++) {
    const dd = Math.max(1e-6, samples[i].distM - samples[i - 1].distM);
    const dz = samples[i].elevM - samples[i - 1].elevM;
    const segSlopeAbs = (Math.abs(dz) / dd) * 100;
    if (segSlopeAbs > maxSlopePct) maxSlopePct = segSlopeAbs;
    absSlopeDistWeighted += Math.abs(dz);
  }

  const avgElevM = sumElevM / Math.max(1, samples.length);
  const avgSlopePct = totalDistM > 0 ? (absSlopeDistWeighted / totalDistM) * 100 : 0;
  const startElevM = samples[0]?.elevM ?? validPipes[0].length;
  const endElevM = samples[samples.length - 1]?.elevM ?? startElevM;

  return {
    linkIds: validPipes.map((p) => p.id),
    nodeIds,
    primaryLinkId: validPipes[0].id,
    fromNode: validPipes[0].fromNode,
    toNode: validPipes[validPipes.length - 1].toNode,
    startElevM,
    endElevM,
    demSynced: allNodesHaveDem && maxDemDiffM <= 0.15,
    maxDemDiffM: Number(maxDemDiffM.toFixed(2)),
    totalDistM,
    minElevM,
    maxElevM,
    avgElevM,
    elevGainM,
    elevLossM,
    maxSlopePct,
    avgSlopePct,
    peakSampleIndex,
    peakPoint: samples[peakSampleIndex],
    samples,
    intermediateNodes,
  };
}
