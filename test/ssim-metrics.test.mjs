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

test('computeImageMetrics returns SSIM=1.0000 and pixelIdentical=true (psnr=null for +Infinity dB) on identical images', () => {
  const w = 96, h = 96;
  const img = makeGradientRgba(w, h);
  const m = computeImageMetrics(img, w, h, new Uint8Array(img), w, h);
  assert.equal(m.ssim, 1.0);
  assert.equal(m.pixelIdentical, true);
  assert.equal(m.psnr, null);
  assert.equal(m.mse, 0);
  assert.equal(m.blackPixelDelta, 0);
  assert.equal(m.dimensionsMatched, true);
});

test('computeImageMetrics matches analytical PSNR and SSIM for uniform luminance shift', () => {
  const w = 64, h = 64;
  const a = new Uint8Array(w * h * 4);
  const b = new Uint8Array(w * h * 4);
  for (let i = 0; i < a.length; i += 4) {
    a[i] = 120; a[i + 1] = 120; a[i + 2] = 120; a[i + 3] = 255;
    b[i] = 130; b[i + 1] = 130; b[i + 2] = 130; b[i + 3] = 255;
  }
  const m = computeImageMetrics(a, w, h, b, w, h);
  // Exact MSE = 10^2 = 100 -> PSNR = 10 * log10(255^2 / 100) = 28.1308... dB
  assert.equal(m.pixelIdentical, false);
  assert.equal(m.mse, 100);
  assert.equal(m.psnr, 28.13);
  // Analytical luminance-only SSIM for constant patches (var=0): (2*120*130 + C1) / (120^2 + 130^2 + C1)
  const C1 = (0.01 * 255) ** 2;
  const expectedSsim = Number(((2 * 120 * 130 + C1) / (120 * 120 + 130 * 130 + C1)).toFixed(4));
  assert.equal(m.ssim, expectedSsim);
});

test('computeImageMetrics preserves theoretical negative SSIM range [-1, 1] on anti-correlated contrast patches', () => {
  const w = 64, h = 64;
  const a = new Uint8Array(w * h * 4);
  const b = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const hi = (((x >> 2) + (y >> 2)) & 1) === 0;
      const va = hi ? 220 : 35;
      const vb = hi ? 35 : 220;
      a[i] = va; a[i + 1] = va; a[i + 2] = va; a[i + 3] = 255;
      b[i] = vb; b[i + 1] = vb; b[i + 2] = vb; b[i + 3] = 255;
    }
  }
  const m = computeImageMetrics(a, w, h, b, w, h);
  assert.ok(m.ssim < -0.5 && m.ssim >= -1, `Expected negative SSIM in [-1, -0.5) for inverted checkerboard, got ${m.ssim}`);
});

test('computeImageMetrics supports unequal-dimension bilinear resampling cleanly', () => {
  const a = makeGradientRgba(64, 64);
  const b = makeGradientRgba(66, 65);
  const m = computeImageMetrics(a, 64, 64, b, 66, 65);
  assert.equal(m.dimensionsMatched, false);
  assert.ok(m.ssim > 0.99, `Expected smooth gradient bilinear resample SSIM > 0.99, got ${m.ssim}`);
  assert.ok(m.psnr !== null && m.psnr > 35, `Expected high finite PSNR on smooth gradient resample, got ${m.psnr}`);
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
  assert.equal(m.pixelIdentical, false);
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
  const src = 'Café naïve ﬁle ﬂow · Αλγόριθμος · Локальное · 第一章 文件压缩引擎 技术规范 交互表单 · 日本語テスト';
  const intact = computeTextFidelity(src, src, ['Café', 'ﬁle', 'Αλγόριθμος', '第一章', '技术规范', '交互表单', '日本語テスト']);
  assert.equal(intact.similarity, 1);
  assert.deepEqual(intact.missingTokens, []);

  const rasterized = computeTextFidelity(src, '', ['Café', '文件压缩引擎']);
  assert.equal(rasterized.similarity, 0);
  assert.deepEqual(rasterized.missingTokens, ['Café', '文件压缩引擎']);

  assert.equal(qualityBucket(0.991), 'high_fidelity_ssim_ge_098');
  assert.equal(qualityBucket(0.965), 'balanced_ssim_095_098');
  assert.equal(qualityBucket(0.912), 'strong_ssim_lt_095');
});
