import {
  GeoBounds,
  HeatmapConfig,
  HeatmapMetric,
  ScenarioDeltaReport,
  buildIdwGrid,
  collectHeatmapSamples,
  extractContourSegments,
  renderIdwGridToRgba,
} from '../engine/pressureHeatmap';
import { HydraulicNetwork, TimestepResult } from '../engine/types';

export interface RenderedHeatmapOverlay {
  dataUrl: string;
  bounds: GeoBounds;
  domainMin: number;
  domainMax: number;
  contourInterval: number;
  sampleCount: number;
  cols: number;
  rows: number;
}

/**
 * Browser helper: computes the IDW raster, upscales smoothly onto a high-res
 * offscreen canvas, and strokes crisp anti-aliased Marching Squares contour
 * lines for publication-grade map display.
 */
export function buildHeatmapOverlayImage(
  network: HydraulicNetwork,
  timestep: TimestepResult | null | undefined,
  config: HeatmapConfig,
  deltaReport: ScenarioDeltaReport | null | undefined,
  darkMode: boolean
): RenderedHeatmapOverlay | null {
  if (!config.enabled) return null;
  if (config.metric === 'deltaPressure' && !deltaReport) return null;

  const samples = collectHeatmapSamples(network, timestep, config.metric, deltaReport);
  if (samples.length === 0) return null;

  const grid = buildIdwGrid(samples, {
    resolution: config.resolution,
    power: config.power,
    influenceRadiusFactor: config.influenceRadiusFactor,
  });
  if (!grid) return null;

  const isDiverging = config.metric === 'deltaPressure';
  // Disable blocky 1-px pixel-edge contours; we draw smooth Marching Squares below
  const rendered = renderIdwGridToRgba(grid, config.rampId, {
    divergingZeroCentered: isDiverging,
    domainMin: isDiverging && deltaReport ? -deltaReport.maxAbsDelta : grid.min,
    domainMax: isDiverging && deltaReport ? deltaReport.maxAbsDelta : grid.max,
    showContours: false,
    contourBands: config.contourBands,
    darkMode,
  });

  // 1. Write raw IDW pixels to source canvas
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = grid.cols;
  srcCanvas.height = grid.rows;
  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) return null;
  srcCtx.putImageData(
    new ImageData(new Uint8ClampedArray(rendered.rgba), grid.cols, grid.rows),
    0,
    0
  );

  // 2. Upscale smoothly onto crisp display canvas (target max ~680px)
  const scale = Math.max(1, Math.min(4.5, 680 / Math.max(grid.cols, grid.rows)));
  const outW = Math.round(grid.cols * scale);
  const outH = Math.round(grid.rows * scale);
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return null;

  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(srcCanvas, 0, 0, outW, outH);

  // 3. Stroke smooth anti-aliased Marching Squares contour isolines on top
  if (config.showContours) {
    const segments = extractContourSegments(
      grid,
      rendered.domainMin,
      rendered.domainMax,
      config.contourBands
    );
    if (segments.length > 0) {
      outCtx.save();
      outCtx.lineCap = 'round';
      outCtx.lineJoin = 'round';
      outCtx.lineWidth = 1.05;
      outCtx.strokeStyle = darkMode
        ? 'rgba(241, 245, 249, 0.52)'
        : 'rgba(15, 23, 42, 0.42)';
      outCtx.beginPath();
      for (let i = 0; i < segments.length; i++) {
        const s = segments[i];
        outCtx.moveTo(s.x1 * outW, s.y1 * outH);
        outCtx.lineTo(s.x2 * outW, s.y2 * outH);
      }
      outCtx.stroke();
      outCtx.restore();
    }
  }

  return {
    dataUrl: outCanvas.toDataURL('image/png'),
    bounds: grid.bounds,
    domainMin: rendered.domainMin,
    domainMax: rendered.domainMax,
    contourInterval: rendered.contourInterval,
    sampleCount: grid.sampleCount,
    cols: grid.cols,
    rows: grid.rows,
  };
}

export function getHeatmapMetricLabel(metric: HeatmapMetric, lang: 'id' | 'en'): string {
  switch (metric) {
    case 'pressure':
      return lang === 'en' ? 'Pressure' : 'Tekanan';
    case 'head':
      return lang === 'en' ? 'Hydraulic Head' : 'Head Hidrolik';
    case 'elevation':
      return lang === 'en' ? 'Elevation' : 'Elevasi';
    case 'waterAge':
      return lang === 'en' ? 'Water Age' : 'Umur Air';
    case 'deltaPressure':
      return lang === 'en' ? 'Δ Pressure (Scenario)' : 'Δ Tekanan (Skenario)';
  }
}
