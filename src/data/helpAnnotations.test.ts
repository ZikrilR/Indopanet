import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  HELP_SCREENSHOT_ANNOTATIONS,
  resolveSlideAnnotationSpec,
} from './helpAnnotations';
import { HELP_INDOPANET_MODULES } from './helpIndopanetDocs';
import { validateScreenshotSpec } from '../utils/helpAnnotationValidation';

function readPngIhdrDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(buf.length >= 24, `PNG file too small: ${filePath}`);
  assert.ok(buf.subarray(0, 8).equals(pngSig), `Invalid PNG signature: ${filePath}`);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

function listPngsRecursively(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listPngsRecursively(full));
    } else if (entry.name.endsWith('.png')) {
      out.push(full);
    }
  }
  return out;
}

test('HELP_SCREENSHOT_ANNOTATIONS contains 110 unique verified specs', () => {
  assert.equal(HELP_SCREENSHOT_ANNOTATIONS.length, 110);

  const ids = new Set<string>();
  const srcs = new Set<string>();
  for (const spec of HELP_SCREENSHOT_ANNOTATIONS) {
    assert.ok(!ids.has(spec.slideId), `Duplicate slideId: ${spec.slideId}`);
    assert.ok(!srcs.has(spec.src), `Duplicate src: ${spec.src}`);
    ids.add(spec.slideId);
    srcs.add(spec.src);
    assert.equal(spec.verified, true, `Spec not verified: ${spec.slideId}`);
    assert.ok(spec.naturalWidth > 0 && spec.naturalHeight > 0, `Invalid natural size: ${spec.slideId}`);
  }
});

test('all 110 annotation specs pass bounds validation with zero badge collisions or warnings', () => {
  for (const spec of HELP_SCREENSHOT_ANNOTATIONS) {
    const result = validateScreenshotSpec(spec);
    assert.equal(
      result.valid,
      true,
      `Spec invalid for ${spec.slideId}: ${JSON.stringify(result.issues)}`
    );
    assert.equal(
      result.boundsValid,
      true,
      `Out-of-bounds box for ${spec.slideId}: ${JSON.stringify(result.issues)}`
    );

    const collisions = result.issues.filter((i) => i.code === 'BADGE_COLLISION');
    assert.equal(
      collisions.length,
      0,
      `Badge collision in ${spec.slideId}: ${JSON.stringify(collisions)}`
    );

    const unverified = result.issues.filter((i) => i.code === 'UNVERIFIED_COORDINATES');
    assert.equal(
      unverified.length,
      0,
      `Unverified callout in ${spec.slideId}: ${JSON.stringify(unverified)}`
    );

    const calloutIds = new Set<number>();
    for (const callout of spec.callouts) {
      assert.ok(!calloutIds.has(callout.id), `Duplicate callout id ${callout.id} in ${spec.slideId}`);
      calloutIds.add(callout.id);
    }
  }
});

test('every annotation src exists in public/assets/help and matches real PNG IHDR dimensions', () => {
  const publicDir = path.resolve(process.cwd(), 'public');
  const expectedFiles = new Set(
    HELP_SCREENSHOT_ANNOTATIONS.map((s) => path.resolve(publicDir, s.src.replace(/^\.\//, '')))
  );

  for (const spec of HELP_SCREENSHOT_ANNOTATIONS) {
    const relPath = spec.src.replace(/^\.\//, '');
    const absPath = path.join(publicDir, relPath);
    assert.ok(fs.existsSync(absPath), `Missing PNG file: ${absPath}`);
    const ihdr = readPngIhdrDimensions(absPath);
    assert.equal(
      ihdr.width,
      spec.naturalWidth,
      `Width mismatch for ${spec.slideId} (${spec.src}): PNG=${ihdr.width}, spec=${spec.naturalWidth}`
    );
    assert.equal(
      ihdr.height,
      spec.naturalHeight,
      `Height mismatch for ${spec.slideId} (${spec.src}): PNG=${ihdr.height}, spec=${spec.naturalHeight}`
    );
  }

  const diskPngs = listPngsRecursively(path.join(publicDir, 'assets', 'help'));
  assert.equal(
    diskPngs.length,
    expectedFiles.size,
    `Disk PNG count (${diskPngs.length}) should match annotation catalog (${expectedFiles.size})`
  );
  for (const diskPath of diskPngs) {
    assert.ok(expectedFiles.has(diskPath), `Orphan PNG on disk: ${diskPath}`);
  }
});

test('every slide in all 11 HELP_INDOPANET_MODULES resolves to a verified spec matching its src', () => {
  assert.equal(HELP_INDOPANET_MODULES.length, 11);

  let totalSlides = 0;
  const uniqueSrcs = new Set<string>();
  for (const mod of HELP_INDOPANET_MODULES) {
    assert.equal(mod.carousel.slides.length, 10, `Module ${mod.id} must have exactly 10 slides`);
    for (const slide of mod.carousel.slides) {
      totalSlides += 1;
      assert.ok(!uniqueSrcs.has(slide.src), `Duplicate slide src across modules: ${slide.src}`);
      uniqueSrcs.add(slide.src);
      const resolved = resolveSlideAnnotationSpec(slide);
      assert.equal(
        resolved.src,
        slide.src,
        `Resolved src mismatch for ${slide.id}: ${resolved.src} !== ${slide.src}`
      );
      assert.equal(
        resolved.verified,
        true,
        `Slide ${slide.id} (${slide.src}) did not resolve to a verified spec`
      );
      assert.ok(resolved.callouts.length > 0, `Slide ${slide.id} has no callouts`);
    }
  }
  assert.equal(totalSlides, 110);
});
