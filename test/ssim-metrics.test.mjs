import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeImageMetrics,
  computeTextFidelity,
  qualityBucket,
} from '../benchmarks/fc-bench-v3/lib/metrics.mjs';

function makeGradientRgba(w, h) {
  const buf = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      buf[i] = Math.round((x / w) * 220 + 20);
      buf[i + 1] = Math.round((y / h) * 200 + 30);
      buf[i + 2] = Math.round(((x + y) / (w + h)) * 180 + 40);
      buf[i + 3] = 255;
    }
  }
  return buf;
}

test('computeImageMetrics returns SSIM=1.0000 and PSNR=99.99 for identical images', () => {
  const w = 96, h = 96;
  const img = makeGradientRgba(w, h);
  const m = computeImageMetrics(img, w, h, new Uint8Array(img), w, h);
  assert.equal(m.ssim, 1.0);
  assert.equal(m.psnr, 99.99);
  assert.equal(m.mse, 0);
  assert.equal(m.blackPixelDelta, 0);
  assert.equal(m.dimensionsMatched, true);
});

test('computeImageMetrics returns SSIM < 0.90 for heavily noisy images', () => {
  const w = 96, h = 96;
  const orig = makeGradientRgba(w, h);
  const noisy = new Uint8Array(orig);
  let s = 12345;
  for (let i = 0; i < noisy.length; i += 4) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const delta = ((s >>> 23) % 121) - 60;
    noisy[i] = Math.max(0, Math.min(255, noisy[i] + delta));
    noisy[i + 1] = Math.max(0, Math.min(255, noisy[i + 1] + delta));
    noisy[i + 2] = Math.max(0, Math.min(255, noisy[i + 2] + delta));
  }
  const m = computeImageMetrics(orig, w, h, noisy, w, h);
  assert.ok(m.ssim < 0.9, `Expected SSIM < 0.90 for noisy image, got ${m.ssim}`);
  assert.ok(m.psnr > 10 && m.psnr < 30, `Expected moderate-low PSNR, got ${m.psnr}`);
});

test('computeImageMetrics flags transparency-turned-black anomaly via blackPixelDelta', () => {
  const w = 96, h = 96;
  const orig = makeGradientRgba(w, h);
  const broken = new Uint8Array(orig);
  // Turn a 40x40 central region pure black (simulating dropped alpha/SMask)
  for (let y = 28; y < 68; y++) {
    for (let x = 28; x < 68; x++) {
      const i = (y * w + x) * 4;
      broken[i] = 0;
      broken[i + 1] = 0;
      broken[i + 2] = 0;
    }
  }
  const m = computeImageMetrics(orig, w, h, broken, w, h);
  assert.ok(m.blackPixelDelta > 0.15, `Expected blackPixelDelta > 0.15, got ${m.blackPixelDelta}`);
  assert.ok(m.ssim < 0.88, `Expected SSIM drop on black box artifact, got ${m.ssim}`);
});

test('computeTextFidelity validates multilingual Unicode tokens and catches rasterized text loss', () => {
  const src = 'Café naïve ﬁle ﬂow · Αλγόριθμος · Локальное · 文件压缩引擎 · 日本語テスト';
  const intact = computeTextFidelity(src, src, ['Café', 'ﬁle', 'Αλγόριθμος', '文件压缩引擎', '日本語テスト']);
  assert.equal(intact.similarity, 1);
  assert.deepEqual(intact.missingTokens, []);

  const rasterized = computeTextFidelity(src, '', ['Café', '文件压缩引擎']);
  assert.equal(rasterized.similarity, 0);
  assert.deepEqual(rasterized.missingTokens, ['Café', '文件压缩引擎']);

  assert.equal(qualityBucket(0.991), 'high_fidelity_ssim_ge_098');
  assert.equal(qualityBucket(0.965), 'balanced_ssim_095_098');
  assert.equal(qualityBucket(0.912), 'strong_ssim_lt_095');
});
