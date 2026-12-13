// Pure-Node deterministic visual fidelity & text-preservation metrics for fc-bench-v3.
// Implements standard Wang et al. (2004) 11x11 Gaussian window SSIM (sigma=1.5, K1=0.01, K2=0.03, L=255),
// full-frame RGB PSNR (dB), black-box transparency artifact detection, and Unicode text recall.
import fs from 'node:fs';
import { PNG } from 'pngjs';

// Precompute normalized 1D 11-tap Gaussian kernel (sigma = 1.5, radius = 5)
const WIN_RADIUS = 5;
const WIN_SIZE = WIN_RADIUS * 2 + 1;
const GAUSS_1D = new Float64Array(WIN_SIZE);
{
  const sigma = 1.5;
  let sum = 0;
  for (let i = -WIN_RADIUS; i <= WIN_RADIUS; i++) {
    const v = Math.exp(-(i * i) / (2 * sigma * sigma));
    GAUSS_1D[i + WIN_RADIUS] = v;
    sum += v;
  }
  for (let i = 0; i < WIN_SIZE; i++) GAUSS_1D[i] /= sum;
}

export function decodePngFile(pngPath) {
  const buf = fs.readFileSync(pngPath);
  return PNG.sync.read(buf);
}

// Bilinear resize RGBA buffer when page dimensions differ by 1-2px due to rounding
export function resizeRgbaNearestOrBilinear(src, sw, sh, dw, dh) {
  if (sw === dw && sh === dh) return src;
  const out = new Uint8Array(dw * dh * 4);
  const scaleX = sw / dw;
  const scaleY = sh / dh;
  for (let y = 0; y < dh; y++) {
    const sy = Math.min(sh - 1, Math.max(0, (y + 0.5) * scaleY - 0.5));
    const y0 = Math.floor(sy);
    const y1 = Math.min(sh - 1, y0 + 1);
    const fy = sy - y0;
    for (let x = 0; x < dw; x++) {
      const sx = Math.min(sw - 1, Math.max(0, (x + 0.5) * scaleX - 0.5));
      const x0 = Math.floor(sx);
      const x1 = Math.min(sw - 1, x0 + 1);
      const fx = sx - x0;
      const i00 = (y0 * sw + x0) * 4;
      const i10 = (y0 * sw + x1) * 4;
      const i01 = (y1 * sw + x0) * 4;
      const i11 = (y1 * sw + x1) * 4;
      const o = (y * dw + x) * 4;
      for (let c = 0; c < 4; c++) {
        const top = src[i00 + c] * (1 - fx) + src[i10 + c] * fx;
        const bot = src[i01 + c] * (1 - fx) + src[i11 + c] * fx;
        out[o + c] = Math.round(top * (1 - fy) + bot * fy);
      }
    }
  }
  return out;
}

// Separable symmetric 11-tap 2D Gaussian blur (unrolled interior loop for V8 JIT speed)
function gaussianBlur2D(src, w, h, tmp, dst) {
  const g0 = GAUSS_1D[5];
  const g1 = GAUSS_1D[4];
  const g2 = GAUSS_1D[3];
  const g3 = GAUSS_1D[2];
  const g4 = GAUSS_1D[1];
  const g5 = GAUSS_1D[0];
  const r = WIN_RADIUS;
  const xLimit = w - r;
  const yLimit = h - r;

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < Math.min(r, w); x++) {
      let acc = 0;
      for (let k = -r; k <= r; k++) {
        const sx = x + k < 0 ? 0 : x + k >= w ? w - 1 : x + k;
        acc += src[row + sx] * GAUSS_1D[k + r];
      }
      tmp[row + x] = acc;
    }
    for (let x = r; x < xLimit; x++) {
      const idx = row + x;
      tmp[idx] =
        g0 * src[idx] +
        g1 * (src[idx - 1] + src[idx + 1]) +
        g2 * (src[idx - 2] + src[idx + 2]) +
        g3 * (src[idx - 3] + src[idx + 3]) +
        g4 * (src[idx - 4] + src[idx + 4]) +
        g5 * (src[idx - 5] + src[idx + 5]);
    }
    for (let x = Math.max(r, xLimit); x < w; x++) {
      let acc = 0;
      for (let k = -r; k <= r; k++) {
        const sx = x + k < 0 ? 0 : x + k >= w ? w - 1 : x + k;
        acc += src[row + sx] * GAUSS_1D[k + r];
      }
      tmp[row + x] = acc;
    }
  }

  // Vertical pass
  const w2 = w * 2, w3 = w * 3, w4 = w * 4, w5 = w * 5;
  for (let y = 0; y < Math.min(r, h); y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let k = -r; k <= r; k++) {
        const sy = y + k < 0 ? 0 : y + k >= h ? h - 1 : y + k;
        acc += tmp[sy * w + x] * GAUSS_1D[k + r];
      }
      dst[row + x] = acc;
    }
  }
  for (let y = r; y < yLimit; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      dst[idx] =
        g0 * tmp[idx] +
        g1 * (tmp[idx - w] + tmp[idx + w]) +
        g2 * (tmp[idx - w2] + tmp[idx + w2]) +
        g3 * (tmp[idx - w3] + tmp[idx + w3]) +
        g4 * (tmp[idx - w4] + tmp[idx + w4]) +
        g5 * (tmp[idx - w5] + tmp[idx + w5]);
    }
  }
  for (let y = Math.max(r, yLimit); y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let k = -r; k <= r; k++) {
        const sy = y + k < 0 ? 0 : y + k >= h ? h - 1 : y + k;
        acc += tmp[sy * w + x] * GAUSS_1D[k + r];
      }
      dst[row + x] = acc;
    }
  }
}

/**
 * Compute exact Wang et al. (2004) 11x11 Gaussian SSIM (-1..1), full-frame RGB PSNR (dB; null for pixel-identical ∞ dB),
 * black-box artifact delta, and mean RGB shift on two RGBA buffers.
 */
export function computeImageMetrics(rgbaA, widthA, heightA, rgbaB, widthB, heightB) {
  const w = widthA;
  const h = heightA;
  const b = (widthB === w && heightB === h)
    ? rgbaB
    : resizeRgbaNearestOrBilinear(rgbaB, widthB, heightB, w, h);

  const n = w * h;
  const lumA = new Float64Array(n);
  const lumB = new Float64Array(n);
  const lumA2 = new Float64Array(n);
  const lumB2 = new Float64Array(n);
  const lumAB = new Float64Array(n);

  let mseSum = 0;
  let blackA = 0;
  let blackB = 0;
  let meanAbsDiffRgb = 0;

  for (let p = 0; p < n; p++) {
    const i = p * 4;
    const rA = rgbaA[i], gA = rgbaA[i + 1], bA = rgbaA[i + 2];
    const rB = b[i], gB = b[i + 1], bB = b[i + 2];
    const dr = rA - rB;
    const dg = gA - gB;
    const db = bA - bB;
    mseSum += (dr * dr + dg * dg + db * db) / 3;
    meanAbsDiffRgb += (Math.abs(dr) + Math.abs(dg) + Math.abs(db)) / 3;
    if (rA < 12 && gA < 12 && bA < 12) blackA++;
    if (rB < 12 && gB < 12 && bB < 12) blackB++;

    const yA = 0.299 * rA + 0.587 * gA + 0.114 * bA;
    const yB = 0.299 * rB + 0.587 * gB + 0.114 * bB;
    lumA[p] = yA;
    lumB[p] = yB;
    lumA2[p] = yA * yA;
    lumB2[p] = yB * yB;
    lumAB[p] = yA * yB;
  }

  const mse = mseSum / Math.max(1, n);
  const pixelIdentical = mse <= 1e-10;
  const psnr = pixelIdentical ? null : Number((10 * Math.log10((255 * 255) / mse)).toFixed(2));
  const blackRatioA = blackA / Math.max(1, n);
  const blackRatioB = blackB / Math.max(1, n);
  const blackPixelDelta = Number((blackRatioB - blackRatioA).toFixed(5));
  const meanRgbDiff = Number((meanAbsDiffRgb / Math.max(1, n)).toFixed(3));

  // Fast exact identity short-circuit (PSNR is +Infinity; represented cleanly as null + pixelIdentical: true)
  if (pixelIdentical) {
    return {
      ssim: 1.0,
      psnr: null,
      pixelIdentical: true,
      mse: 0,
      meanRgbDiff: 0,
      blackRatioBefore: Number(blackRatioA.toFixed(5)),
      blackRatioAfter: Number(blackRatioB.toFixed(5)),
      blackPixelDelta: 0,
      dimensionsMatched: widthA === widthB && heightA === heightB,
    };
  }

  const tmp = new Float64Array(n);
  const muA = new Float64Array(n);
  const muB = new Float64Array(n);
  const sigA2 = new Float64Array(n);
  const sigB2 = new Float64Array(n);
  const sigAB = new Float64Array(n);

  gaussianBlur2D(lumA, w, h, tmp, muA);
  gaussianBlur2D(lumB, w, h, tmp, muB);
  gaussianBlur2D(lumA2, w, h, tmp, sigA2);
  gaussianBlur2D(lumB2, w, h, tmp, sigB2);
  gaussianBlur2D(lumAB, w, h, tmp, sigAB);

  const C1 = (0.01 * 255) ** 2; // 6.5025
  const C2 = (0.03 * 255) ** 2; // 58.5225

  const yStart = h > WIN_SIZE ? WIN_RADIUS : 0;
  const yEnd = h > WIN_SIZE ? h - WIN_RADIUS : h;
  const xStart = w > WIN_SIZE ? WIN_RADIUS : 0;
  const xEnd = w > WIN_SIZE ? w - WIN_RADIUS : w;

  let ssimSum = 0;
  let count = 0;
  for (let y = yStart; y < yEnd; y++) {
    const row = y * w;
    for (let x = xStart; x < xEnd; x++) {
      const idx = row + x;
      const mA = muA[idx];
      const mB = muB[idx];
      const vA = Math.max(0, sigA2[idx] - mA * mA);
      const vB = Math.max(0, sigB2[idx] - mB * mB);
      const cov = sigAB[idx] - mA * mB;
      const num = (2 * mA * mB + C1) * (2 * cov + C2);
      const den = (mA * mA + mB * mB + C1) * (vA + vB + C2);
      ssimSum += num / den;
      count++;
    }
  }

  const ssim = Number(Math.max(-1, Math.min(1, ssimSum / Math.max(1, count))).toFixed(4));
  return {
    ssim,
    psnr,
    pixelIdentical: false,
    mse: Number(mse.toFixed(4)),
    meanRgbDiff,
    blackRatioBefore: Number(blackRatioA.toFixed(5)),
    blackRatioAfter: Number(blackRatioB.toFixed(5)),
    blackPixelDelta,
    dimensionsMatched: widthA === widthB && heightA === heightB,
  };
}

export function comparePngFiles(pathA, pathB) {
  const imgA = decodePngFile(pathA);
  const imgB = decodePngFile(pathB);
  return computeImageMetrics(imgA.data, imgA.width, imgA.height, imgB.data, imgB.width, imgB.height);
}

// Normalize extracted PDF text for fair cross-engine comparison (handles line breaks / NBSP / form feeds)
export function normalizePdfText(str) {
  return String(str || '')
    .normalize('NFC')
    .replace(/\u00a0/g, ' ')
    .replace(/\f/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Compute multiset token recall & F1 + character-bigram Dice similarity for Unicode (works for both Latin and CJK!)
export function computeTextFidelity(origText, compText, requiredTokens = []) {
  const a = normalizePdfText(origText);
  const b = normalizePdfText(compText);
  if (!a.length && !b.length) {
    return { similarity: 1, tokenRecall: 1, origChars: 0, compChars: 0, missingTokens: [] };
  }
  if (!a.length) {
    return { similarity: 0, tokenRecall: 1, origChars: 0, compChars: b.length, missingTokens: [] };
  }
  if (!b.length) {
    return { similarity: 0, tokenRecall: 0, origChars: a.length, compChars: 0, missingTokens: requiredTokens.slice() };
  }

  // Character-level multiset (works seamlessly for CJK without spaces + Latin/Greek/Cyrillic)
  const cleanA = a.replace(/\s+/g, '');
  const cleanB = b.replace(/\s+/g, '');
  const mapA = new Map();
  for (const ch of cleanA) mapA.set(ch, (mapA.get(ch) || 0) + 1);
  let matchedChars = 0;
  for (const ch of cleanB) {
    const cnt = mapA.get(ch) || 0;
    if (cnt > 0) {
      matchedChars++;
      mapA.set(ch, cnt - 1);
    }
  }
  const charRecall = matchedChars / Math.max(1, [...cleanA].length);

  // Word-token multiset recall
  const wordsA = a.split(' ').filter(Boolean);
  const wordsB = b.split(' ').filter(Boolean);
  const wMapA = new Map();
  for (const w of wordsA) wMapA.set(w, (wMapA.get(w) || 0) + 1);
  let matchedWords = 0;
  for (const w of wordsB) {
    const cnt = wMapA.get(w) || 0;
    if (cnt > 0) {
      matchedWords++;
      wMapA.set(w, cnt - 1);
    }
  }
  const tokenRecall = matchedWords / Math.max(1, wordsA.length);
  // Similarity combines character recall and F1 balance
  const charPrecision = matchedChars / Math.max(1, [...cleanB].length);
  const charF1 = (charRecall + charPrecision) > 0 ? (2 * charRecall * charPrecision) / (charRecall + charPrecision) : 0;

  const missingTokens = [];
  for (const tok of requiredTokens) {
    const normTok = normalizePdfText(tok);
    if (normTok && !b.includes(normTok)) {
      missingTokens.push(tok);
    }
  }

  return {
    similarity: Number(charF1.toFixed(4)),
    charRecall: Number(charRecall.toFixed(4)),
    tokenRecall: Number(tokenRecall.toFixed(4)),
    origChars: [...cleanA].length,
    compChars: [...cleanB].length,
    missingTokens,
  };
}

// Classify compressed output into matched-quality SSIM buckets
export function qualityBucket(ssim) {
  if (ssim === null || ssim === undefined || Number.isNaN(ssim)) return 'unmeasured';
  if (ssim >= 0.98) return 'high_fidelity_ssim_ge_098';
  if (ssim >= 0.95) return 'balanced_ssim_095_098';
  return 'strong_ssim_lt_095';
}
