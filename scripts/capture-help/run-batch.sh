#!/usr/bin/env bash
set -euo pipefail

# Modular reproducible help.indopanet screenshot + DOM bounding-box capture runner.
# Uses the globally installed `playwright-cli` binary directly.
#
# Usage:
#   ./scripts/capture-help/run-batch.sh <batch-js-file> [BASE_URL] [META_OUT]
# Example:
#   ./scripts/capture-help/run-batch.sh scripts/capture-help/batch-m1.js http://localhost:3000 .playwright-cli/captured-m1.json

BATCH_FILE="${1:?Usage: run-batch.sh <batch-js-file> [BASE_URL] [META_OUT]}"
BASE_URL="${2:-http://localhost:3000}"
META_OUT="${3:-.playwright-cli/captured-$(basename "$BATCH_FILE" .js).json}"

if ! command -v playwright-cli >/dev/null 2>&1; then
  echo "Error: global 'playwright-cli' binary not found in PATH." >&2
  exit 1
fi

mkdir -p "$(dirname "$META_OUT")" .playwright-cli

TMP_RAW="$(mktemp)"
cleanup() {
  rm -f "$TMP_RAW"
  playwright-cli close >/dev/null 2>&1 || true
}
trap cleanup EXIT

playwright-cli open "$BASE_URL" --browser=chromium >/dev/null
playwright-cli resize 1280 720 >/dev/null
if ! playwright-cli run-code "$(cat "$BATCH_FILE")" >"$TMP_RAW" 2>&1; then
  echo "playwright-cli run-code failed:" >&2
  tail -n 30 "$TMP_RAW" >&2
  exit 1
fi

node -e '
const fs = require("fs");
const crypto = require("crypto");
const raw = fs.readFileSync(process.argv[1], "utf8");
const metaOut = process.argv[2];

const lines = raw.split(/\r?\n/);
const resultIdx = lines.findIndex((l) => l.trim() === "### Result");
if (resultIdx === -1 || !lines[resultIdx + 1]) {
  console.error("Failed to find ### Result in playwright-cli output.");
  console.error(raw.slice(-2000));
  process.exit(1);
}

const payload = JSON.parse(JSON.parse(lines[resultIdx + 1]));
const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const hashes = new Map();
let errors = 0;

for (const item of payload) {
  if (!fs.existsSync(item.diskPath)) {
    console.error(`MISSING PNG: ${item.diskPath}`);
    errors++;
    continue;
  }
  const buf = fs.readFileSync(item.diskPath);
  if (buf.length < 24 || !buf.subarray(0, 8).equals(pngSig)) {
    console.error(`INVALID PNG SIGNATURE: ${item.diskPath}`);
    errors++;
    continue;
  }
  const ihdrW = buf.readUInt32BE(16);
  const ihdrH = buf.readUInt32BE(20);
  item.naturalWidth = ihdrW;
  item.naturalHeight = ihdrH;
  item.byteSize = buf.length;

  const sha = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 16);
  item.sha256 = sha;
  if (hashes.has(sha)) {
    console.error(`DUPLICATE IMAGE: ${item.diskPath} === ${hashes.get(sha)}`);
    errors++;
  } else {
    hashes.set(sha, item.diskPath);
  }

  for (const c of item.callouts) {
    if (
      c.box.left < 0 || c.box.top < 0 ||
      c.box.width < 0.5 || c.box.height < 0.5 ||
      c.box.left + c.box.width > 100.01 ||
      c.box.top + c.box.height > 100.01
    ) {
      console.error(`OUT OF BOUNDS: ${item.slideId} #${c.id} ${JSON.stringify(c.box)}`);
      errors++;
    }
  }
  console.log(`OK ${item.slideId} -> ${item.diskPath} (${ihdrW}x${ihdrH}, ${Math.round(buf.length / 1024)}KB, ${item.callouts.length} callouts, sha:${sha})`);
}

fs.writeFileSync(metaOut, JSON.stringify(payload, null, 2) + "\n", "utf8");
console.log(`Saved ${payload.length} specs to ${metaOut}`);
if (errors > 0) {
  console.error(`Validation failed with ${errors} error(s).`);
  process.exit(1);
}
' "$TMP_RAW" "$META_OUT"
