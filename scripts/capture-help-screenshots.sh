#!/usr/bin/env bash
set -euo pipefail

# Reproducible help.indopanet screenshot & DOM bounding-box capture script.
# Uses the globally installed `playwright-cli` binary (CDP Page.captureScreenshot +
# getBoundingClientRect() normalized to 0-100% of the captured viewport pixels).
#
# Usage:
#   ./scripts/capture-help-screenshots.sh [BASE_URL] [OUTPUT_DIR]
# Example:
#   ./scripts/capture-help-screenshots.sh http://localhost:3000 public/assets/help

BASE_URL="${1:-http://localhost:3000}"
OUTPUT_DIR="${2:-public/assets/help}"
META_OUT="${3:-.playwright-cli/captured-annotations.json}"

if ! command -v playwright-cli >/dev/null 2>&1; then
  echo "Error: global 'playwright-cli' binary not found in PATH." >&2
  exit 1
fi

mkdir -p "$OUTPUT_DIR" "$(dirname "$META_OUT")"

TMP_RAW="$(mktemp)"
TMP_JS="$(mktemp)"
cleanup() {
  rm -f "$TMP_RAW" "$TMP_JS"
  playwright-cli close >/dev/null 2>&1 || true
}
trap cleanup EXIT

cat >"$TMP_JS" <<'EOF'
async (page) => {
  const padPct = 0.4;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const round2 = (v) => Math.round(v * 100) / 100;

  const rectToBox = (rect, vw, vh) => {
    const left = round2(clamp(((rect.x) / vw) * 100 - padPct, 0, 99.5));
    const top = round2(clamp(((rect.y) / vh) * 100 - padPct, 0, 99.5));
    const right = round2(clamp(((rect.x + rect.width) / vw) * 100 + padPct, left + 0.5, 100));
    const bottom = round2(clamp(((rect.y + rect.height) / vh) * 100 + padPct, top + 0.5, 100));
    return {
      top,
      left,
      width: round2(Math.max(0.5, Math.min(100 - left, right - left))),
      height: round2(Math.max(0.5, Math.min(100 - top, bottom - top))),
    };
  };

  const cdp = await page.context().newCDPSession(page);
  const captureShot = async (slideId, filename, selectors) => {
    const dims = await page.evaluate(() => ({
      vw: window.innerWidth,
      vh: window.innerHeight,
    }));
    const callouts = [];
    for (let i = 0; i < selectors.length; i++) {
      const item = selectors[i];
      const box = await page.evaluate(({ sel, vw, vh, pad }) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return null;
        const clampFn = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        const roundFn = (v) => Math.round(v * 100) / 100;
        const left = roundFn(clampFn((r.x / vw) * 100 - pad, 0, 99.5));
        const top = roundFn(clampFn((r.y / vh) * 100 - pad, 0, 99.5));
        const right = roundFn(clampFn(((r.x + r.width) / vw) * 100 + pad, left + 0.5, 100));
        const bottom = roundFn(clampFn(((r.y + r.height) / vh) * 100 + pad, top + 0.5, 100));
        return {
          top,
          left,
          width: roundFn(Math.max(0.5, Math.min(100 - left, right - left))),
          height: roundFn(Math.max(0.5, Math.min(100 - top, bottom - top))),
        };
      }, { sel: item.selector, vw: dims.vw, vh: dims.vh, pad: padPct });

      if (!box) {
        throw new Error(`Selector not found or hidden for ${slideId} #${i + 1}: ${item.selector}`);
      }
      callouts.push({
        id: i + 1,
        label: item.label,
        description: item.description,
        box,
        badgePosition: item.badgePosition || (box.top < 5 ? 'bottom-left' : 'top-left'),
        verified: true,
      });
    }

    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    return {
      slideId,
      src: `./assets/help/${filename}`,
      filename,
      naturalWidth: dims.vw,
      naturalHeight: dims.vh,
      verified: true,
      callouts,
      base64: shot.data,
    };
  };

  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(800);

  // Sample canonical welcome/workspace capture. Extend `targets` or run multi-pass
  // captures for modals, reports, bottom panel tabs, AI Agent, and touch viewport.
  const results = [
    await captureShot('m1-s1', 'help-welcome.png', [
      {
        selector: '[data-testid="welcome-create-new-btn"], button',
        label: 'Aksi Utama Beranda',
        description: 'Mulai proyek jaringan baru atau muat jaringan contoh siap pakai.',
        badgePosition: 'top-left',
      },
    ]),
  ];

  return JSON.stringify(results);
}
EOF

playwright-cli open "$BASE_URL" --browser=chromium >/dev/null
playwright-cli resize 1280 800 >/dev/null
playwright-cli run-code "$(cat "$TMP_JS")" >"$TMP_RAW"

node -e '
const fs = require("fs");
const path = require("path");
const raw = fs.readFileSync(process.argv[1], "utf8");
const outDir = process.argv[2];
const metaOut = process.argv[3];
const lines = raw.split(/\r?\n/);
const resultIdx = lines.findIndex((l) => l.trim() === "### Result");
if (resultIdx === -1 || !lines[resultIdx + 1]) {
  console.error("Could not find ### Result in playwright-cli output.");
  process.exit(1);
}
const payload = JSON.parse(JSON.parse(lines[resultIdx + 1]));
const meta = [];
for (const entry of payload) {
  const { base64, filename, ...spec } = entry;
  fs.writeFileSync(path.join(outDir, filename), Buffer.from(base64, "base64"));
  meta.push(spec);
  console.log(`Saved ${filename} (${spec.naturalWidth}x${spec.naturalHeight}, ${spec.callouts.length} callouts)`);
}
fs.writeFileSync(metaOut, JSON.stringify(meta, null, 2) + "\n", "utf8");
console.log(`Wrote metadata JSON to ${metaOut}`);
' "$TMP_RAW" "$OUTPUT_DIR" "$META_OUT"
