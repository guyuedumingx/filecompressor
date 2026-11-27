(function () {
  var d = document;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var head = d.querySelector('.site-head');
  function onScroll() { if (head) head.classList.toggle('is-scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  if (!reduce) {
    var sel = '.band .sec-h, .band .sec-sub, .steps-list > li, .split-left, .split-right > *, .band .table-wrap, .link-card, .faq-list > details, .prose > *, .notfound-wrap > *';
    var pending = [].slice.call(d.querySelectorAll(sel)).filter(function (el) {
      return el.getBoundingClientRect().top > window.innerHeight * 0.92;
    });
    pending.forEach(function (el) {
      var p = el.parentElement;
      var i = p ? [].indexOf.call(p.children, el) : 0;
      el.classList.add('rv');
      el.style.transitionDelay = (Math.min(i, 5) * 70) + 'ms';
    });
    var ticking = false;
    function check() {
      ticking = false;
      var limit = window.innerHeight * 0.94;
      pending = pending.filter(function (el) {
        if (el.getBoundingClientRect().top < limit) { el.classList.add('in'); return false; }
        return true;
      });
      if (!pending.length) window.removeEventListener('scroll', onRv);
    }
    function onRv() { if (!ticking) { ticking = true; setTimeout(check, 16); } }
    window.addEventListener('scroll', onRv, { passive: true });
    window.addEventListener('resize', onRv);
    check();
  }
  function sp(t) {
    var m = /^(\D*?)(\d+(?:\.\d+)?)(\D*)$/.exec((t || '').trim());
    return m ? { p: m[1], n: parseFloat(m[2]), s: m[3], dec: (m[2].split('.')[1] || '').length } : null;
  }
  [].forEach.call(d.querySelectorAll('[data-fc-orig-total],[data-fc-new-total],[data-fc-delta-pct]'), function (el) {
    var last = el.textContent, wrote = null, raf = 0;
    new MutationObserver(function () {
      var now = el.textContent;
      if (now === wrote) return;
      var b = sp(now), a = sp(last);
      last = now;
      if (!b || reduce) return;
      var from = (a && a.s === b.s && a.p === b.p) ? a.n : 0;
      if (from === b.n) return;
      cancelAnimationFrame(raf);
      var t0 = performance.now(), dur = 700;
      (function step(ts) {
        var k = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        wrote = b.p + (from + (b.n - from) * e).toFixed(b.dec) + b.s;
        el.textContent = wrote;
        if (k < 1) raf = requestAnimationFrame(step); else last = wrote;
      })(t0);
      el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick');
    }).observe(el, { childList: true, characterData: true, subtree: true });
  });
})();

(function () {
  var btn = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      nav.classList.toggle('is-open', !open);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') {
        btn.setAttribute('aria-expanded', 'false');
        nav.classList.remove('is-open');
        btn.focus();
      }
    });
  }
})();

;(function () {
  function __fcWorkerEntry() {
    const CDN = {
      mozjpeg: 'https://cdn.jsdelivr.net/npm/@jsquash/jpeg@1.6.0/codec/enc/',
      webp: 'https://cdn.jsdelivr.net/npm/@jsquash/webp@1.5.0/codec/enc/',
      oxipng: 'https://cdn.jsdelivr.net/npm/@jsquash/oxipng@2.3.0/codec/pkg/',
      imagequant: 'https://cdn.jsdelivr.net/npm/@squoosh-kit/imagequant@0.2.10/dist/wasm/imagequant/',
      avif: 'https://cdn.jsdelivr.net/npm/@jsquash/avif@2.1.1/codec/enc/',
      fflate: 'https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js',
      pdfLib: 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm',
      pdfjs: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs',
      pdfjsWorker: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs',
    };
    const cache = {};
    async function loadMozjpeg() {
      if (!cache.mozjpeg) {
        cache.mozjpeg = (async () => {
          const { default: factory } = await import(CDN.mozjpeg + 'mozjpeg_enc.js');
          return factory({ noInitialRun: true, locateFile: (f) => CDN.mozjpeg + f });
        })();
      }
      return cache.mozjpeg;
    }
    async function loadWebp() {
      if (!cache.webp) {
        cache.webp = (async () => {
          const { default: factory } = await import(CDN.webp + 'webp_enc.js');
          return factory({ noInitialRun: true, locateFile: (f) => CDN.webp + f });
        })();
      }
      return cache.webp;
    }
    async function loadOxipng() {
      if (!cache.oxipng) {
        cache.oxipng = (async () => {
          const mod = await import(CDN.oxipng + 'squoosh_oxipng.js');
          await mod.default(CDN.oxipng + 'squoosh_oxipng_bg.wasm');
          return mod;
        })();
      }
      return cache.oxipng;
    }
    async function loadImagequant() {
      if (!cache.imagequant) {
        cache.imagequant = (async () => {
          const { default: factory } = await import(CDN.imagequant + 'imagequant.js');
          return factory({ noInitialRun: true, locateFile: (f) => CDN.imagequant + f });
        })();
      }
      return cache.imagequant;
    }
    async function loadAvif() {
      if (!cache.avif) {
        cache.avif = (async () => {
          const { default: factory } = await import(CDN.avif + 'avif_enc.js');
          return factory({ noInitialRun: true, locateFile: (f) => CDN.avif + f });
        })();
      }
      return cache.avif;
    }
    async function loadFflate() {
      if (!cache.fflate) cache.fflate = import(CDN.fflate);
      return cache.fflate;
    }
    async function loadPdfLib() {
      if (!cache.pdfLib) cache.pdfLib = import(CDN.pdfLib);
      return cache.pdfLib;
    }
    async function loadPdfJs() {
      if (!cache.pdfjs) {
        cache.pdfjs = (async () => {
          const mod = await import(CDN.pdfjs);
          if (mod.GlobalWorkerOptions) mod.GlobalWorkerOptions.workerSrc = CDN.pdfjsWorker;
          return mod;
        })();
      }
      return cache.pdfjs;
    }
    function progress(id, pct, stage) {
      self.postMessage({ type: 'progress', id, pct: Math.max(0, Math.min(100, Math.round(pct))), stage });
    }
    async function decodeBlobToBitmap(blob) {
      try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
      catch { return await createImageBitmap(blob); }
    }
    function drawScaledRgba(bitmap, targetW, targetH) {
      let curW = bitmap.width, curH = bitmap.height, source = bitmap;
      while (curW * 0.5 > targetW && curH * 0.5 > targetH) {
        const nextW = Math.max(targetW, Math.round(curW * 0.5));
        const nextH = Math.max(targetH, Math.round(curH * 0.5));
        const c = new OffscreenCanvas(nextW, nextH);
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(source, 0, 0, nextW, nextH);
        source = c; curW = nextW; curH = nextH;
      }
      const out = new OffscreenCanvas(targetW, targetH);
      const ctx = out.getContext('2d', { willReadFrequently: true });
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, 0, 0, targetW, targetH);
      return ctx.getImageData(0, 0, targetW, targetH);
    }
    function hasTransparency(rgba) {
      for (let i = 3; i < rgba.length; i += 4) { if (rgba[i] < 255) return true; }
      return false;
    }
    function flattenAlphaOnWhite(rgba) {
      const out = new Uint8ClampedArray(rgba.length);
      for (let i = 0; i < rgba.length; i += 4) {
        const a = rgba[i + 3] / 255, inv = 1 - a;
        out[i] = Math.round(rgba[i] * a + 255 * inv);
        out[i + 1] = Math.round(rgba[i + 1] * a + 255 * inv);
        out[i + 2] = Math.round(rgba[i + 2] * a + 255 * inv);
        out[i + 3] = 255;
      }
      return out;
    }
    async function encodeNativeCanvas(rgba, w, h, mime, quality) {
      const c = new OffscreenCanvas(w, h);
      c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba), w, h), 0, 0);
      const blob = await c.convertToBlob({ type: mime, quality: quality / 100 });
      return new Uint8Array(await blob.arrayBuffer());
    }
    async function encodeJpegMoz(rgba, w, h, quality, isGray = false) {
      try {
        const moz = await loadMozjpeg();
        const pixels = hasTransparency(rgba) ? flattenAlphaOnWhite(rgba) : rgba;
        const q = Math.max(5, Math.min(98, Math.round(quality)));
        const encoded = moz.encode(pixels, w, h, {
          quality: q, baseline: false, arithmetic: false, progressive: true, optimize_coding: true,
          smoothing: 0, color_space: isGray ? 1 : 3, quant_table: 3, trellis_multipass: true,
          trellis_opt_zero: true, trellis_opt_table: true, trellis_loops: 1,
          auto_subsample: q < 92, chroma_subsample: q >= 92 ? 1 : 2, separate_chroma_quality: false, chroma_quality: q,
        });
        if (encoded && encoded.length > 0) return { bytes: new Uint8Array(encoded), engine: 'MozJPEG WASM' };
      } catch {}
      return { bytes: await encodeNativeCanvas(rgba, w, h, 'image/jpeg', quality), engine: 'Canvas JPEG' };
    }
    async function encodeWebpLib(rgba, w, h, quality) {
      try {
        const webp = await loadWebp();
        const lossless = quality >= 100 ? 1 : 0;
        const q = Math.max(5, Math.min(100, Math.round(quality)));
        const encoded = webp.encode(rgba, w, h, {
          quality: q, target_size: 0, target_PSNR: 0, method: 6, sns_strength: 50, filter_strength: 60,
          filter_sharpness: 0, filter_type: 1, partitions: 0, segments: 4, pass: lossless ? 1 : 4,
          show_compressed: 0, preprocessing: 0, autofilter: 1, partition_limit: 0, alpha_compression: 1,
          alpha_filtering: 1, alpha_quality: Math.min(100, q + 15), lossless, exact: 0, image_hint: 0,
          emulate_jpeg_size: 0, thread_level: 0, low_memory: 0, near_lossless: 100, use_delta_palette: 0,
          use_sharp_yuv: lossless ? 0 : 1,
        });
        if (encoded && encoded.length > 0) return { bytes: new Uint8Array(encoded), engine: lossless ? 'libwebp Lossless' : 'libwebp WASM' };
      } catch {}
      return { bytes: await encodeNativeCanvas(rgba, w, h, 'image/webp', quality), engine: 'Canvas WebP' };
    }
    async function encodePngAdvanced(rgba, w, h, quality, originalPngBytes = null, resized = false) {
      const isLossless = quality >= 98;
      try {
        const oxipng = await loadOxipng();
        if (isLossless) {
          const opt = (originalPngBytes && !resized)
            ? oxipng.optimise(originalPngBytes, 3, false, true)
            : oxipng.optimise_raw(rgba, w, h, 3, false, true);
          return { bytes: new Uint8Array(opt), engine: 'OxiPNG Lossless' };
        }
        const iq = await loadImagequant();
        const norm = Math.max(0, Math.min(1, (quality - 10) / 87));
        const numColors = Math.max(16, Math.min(256, Math.round(16 + Math.pow(norm, 1.35) * 240)));
        const dither = Math.max(0.45, Math.min(0.95, 0.92 - norm * 0.25));
        const quantized = iq.quantize(rgba, w, h, numColors, dither);
        const opt = oxipng.optimise_raw(quantized, w, h, 3, false, true);
        return { bytes: new Uint8Array(opt), engine: `ImageQuant (${numColors}c) + OxiPNG` };
      } catch {
        try {
          const oxipng = await loadOxipng();
          return { bytes: new Uint8Array(oxipng.optimise_raw(rgba, w, h, 2, false, true)), engine: 'OxiPNG WASM' };
        } catch {
          return { bytes: await encodeNativeCanvas(rgba, w, h, 'image/png', 92), engine: 'Canvas PNG' };
        }
      }
    }
    async function encodeAvifLib(rgba, w, h, quality) {
      const avif = await loadAvif();
      const lossless = quality >= 100;
      const avifQ = lossless ? 100 : Math.max(15, Math.min(92, Math.round(quality * 0.85)));
      const encoded = avif.encode(rgba, w, h, {
        quality: avifQ, qualityAlpha: -1, denoiseLevel: 0, tileRowsLog2: 0, tileColsLog2: 0,
        speed: 6, subsample: 1, chromaDeltaQ: true, sharpness: 0, enableSharpYUV: true, tune: 2, bitDepth: 8, lossless,
      });
      if (!encoded || encoded.length === 0) throw new Error('AVIF encoding failed');
      return { bytes: new Uint8Array(encoded), engine: 'AV1 AVIF WASM' };
    }
    async function encodeByFormat(fmt, rgba, w, h, quality, originalPngBytes, resized) {
      if (fmt === 'image/jpeg') return encodeJpegMoz(rgba, w, h, quality, false);
      if (fmt === 'image/webp') return encodeWebpLib(rgba, w, h, quality);
      if (fmt === 'image/png') return encodePngAdvanced(rgba, w, h, quality, originalPngBytes, resized);
      if (fmt === 'image/avif') return encodeAvifLib(rgba, w, h, quality);
      return encodeJpegMoz(rgba, w, h, quality, false);
    }
    async function computeSampledPsnr(origRgba, w, h, compressedBytes, mime) {
      try {
        const bmp = await decodeBlobToBitmap(new Blob([compressedBytes], { type: mime }));
        const c = new OffscreenCanvas(w, h);
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(bmp, 0, 0, w, h); bmp.close();
        const cmp = ctx.getImageData(0, 0, w, h).data;
        const total = w * h, stride = Math.max(1, Math.floor(total / 16000));
        let mse = 0, count = 0;
        for (let p = 0; p < total; p += stride) {
          const idx = p * 4;
          const dr = origRgba[idx] - cmp[idx], dg = origRgba[idx + 1] - cmp[idx + 1], db = origRgba[idx + 2] - cmp[idx + 2];
          mse += (dr * dr + dg * dg + db * db) / 3; count++;
        }
        mse /= Math.max(1, count);
        return mse < 0.0001 ? 99.9 : Math.round((10 * Math.log10((255 * 255) / mse)) * 10) / 10;
      } catch { return null; }
    }
    function normalizeImageMime(type, name) {
      const t = (type || '').toLowerCase();
      if (t === 'image/jpg' || t === 'image/jpeg') return 'image/jpeg';
      if (t === 'image/png') return 'image/png';
      if (t === 'image/webp') return 'image/webp';
      if (t === 'image/avif') return 'image/avif';
      const ext = (name || '').split('.').pop().toLowerCase();
      if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
      if (ext === 'png') return 'image/png';
      if (ext === 'webp') return 'image/webp';
      if (ext === 'avif') return 'image/avif';
      return 'image/jpeg';
    }
    function mimeToExt(mime) {
      if (mime === 'image/jpeg') return 'jpg';
      if (mime === 'image/png') return 'png';
      if (mime === 'image/webp') return 'webp';
      if (mime === 'image/avif') return 'avif';
      if (mime === 'application/pdf') return 'pdf';
      return 'zip';
    }
    function replaceExt(name, newExt) {
      const dot = name.lastIndexOf('.');
      return `${dot > 0 ? name.slice(0, dot) : name}.${newExt}`;
    }
    async function compressImageJob(id, buffer, fileName, fileType, opts) {
      const origBytes = new Uint8Array(buffer);
      const origMime = normalizeImageMime(fileType, fileName);
      const targetFormat = (!opts.outputFormat || opts.outputFormat === 'keep') ? origMime : opts.outputFormat;
      progress(id, 10, 'Decoding image');
      const bitmap = await decodeBlobToBitmap(new Blob([origBytes], { type: origMime }));
      const origW = bitmap.width, origH = bitmap.height;
      let targetW = origW, targetH = origH;
      const maxDim = Number(opts.maxDimension) || 0;
      if (maxDim > 0 && Math.max(origW, origH) > maxDim) {
        const ratio = maxDim / Math.max(origW, origH);
        targetW = Math.max(1, Math.round(origW * ratio));
        targetH = Math.max(1, Math.round(origH * ratio));
      }
      const resized = targetW !== origW || targetH !== origH;
      progress(id, 24, resized ? `Resizing to ${targetW}×${targetH}` : 'Extracting pixel data');
      let imgData = drawScaledRgba(bitmap, targetW, targetH);
      let rgba = imgData.data;
      const origPngIfApplicable = (origMime === 'image/png' && targetFormat === 'image/png') ? origBytes : null;
      const targetBytes = Number(opts.targetBytes) || 0;
      let result, usedQuality = Number(opts.quality) || 76;
      if (targetBytes > 0) {
        progress(id, 35, `Optimizing for ≤ ${Math.round(targetBytes / 1024)} KB`);
        let lo = 12, hi = 95, bestUnder = null, smallestAny = null;
        const maxIter = targetFormat === 'image/avif' ? 4 : 6;
        for (let step = 0; step < maxIter; step++) {
          const mid = Math.round((lo + hi) / 2);
          progress(id, 35 + ((step + 1) / (maxIter + 2)) * 45, `Calibrating quality (${mid}%)`);
          const res = await encodeByFormat(targetFormat, rgba, targetW, targetH, mid, null, resized);
          if (!smallestAny || res.bytes.length < smallestAny.bytes.length) smallestAny = { ...res, quality: mid };
          if (res.bytes.length <= targetBytes) { bestUnder = { ...res, quality: mid }; lo = mid + 1; } else { hi = mid - 1; }
          if (lo > hi) break;
        }
        if (!bestUnder && smallestAny && smallestAny.bytes.length > targetBytes && Math.min(targetW, targetH) > 320) {
          const scale = Math.max(0.35, Math.min(0.88, Math.sqrt(targetBytes / smallestAny.bytes.length) * 0.92));
          targetW = Math.max(160, Math.round(targetW * scale));
          targetH = Math.max(160, Math.round(targetH * scale));
          progress(id, 82, `Smart downscale ${targetW}×${targetH}`);
          imgData = drawScaledRgba(bitmap, targetW, targetH); rgba = imgData.data;
          let dLo = 20, dHi = 82;
          for (let s = 0; s < 3; s++) {
            const mid = Math.round((dLo + dHi) / 2);
            const res = await encodeByFormat(targetFormat, rgba, targetW, targetH, mid, null, true);
            if (res.bytes.length <= targetBytes) { bestUnder = { ...res, quality: mid }; dLo = mid + 1; } else { dHi = mid - 1; }
            if (!smallestAny || res.bytes.length < smallestAny.bytes.length) smallestAny = { ...res, quality: mid };
          }
        }
        result = bestUnder || smallestAny; usedQuality = result.quality;
      } else {
        progress(id, 45, `Encoding (${targetFormat.replace('image/', '').toUpperCase()})`);
        result = await encodeByFormat(targetFormat, rgba, targetW, targetH, usedQuality, origPngIfApplicable, resized);
      }
      bitmap.close();
      let keptOriginal = false, finalBytes = result.bytes, engineLabel = result.engine;
      if (targetFormat === origMime && targetW === origW && targetH === origH && finalBytes.length >= origBytes.length) {
        finalBytes = new Uint8Array(origBytes); keptOriginal = true; engineLabel = 'Already optimal';
      }
      progress(id, 92, 'Measuring visual fidelity');
      const psnr = keptOriginal ? 99.9 : await computeSampledPsnr(rgba, targetW, targetH, finalBytes, targetFormat);
      progress(id, 100, 'Done');
      return {
        bytes: finalBytes, mime: targetFormat, outputName: replaceExt(fileName, mimeToExt(targetFormat)),
        originalSize: origBytes.length, compressedSize: finalBytes.length,
        width: targetW, height: targetH, origWidth: origW, origHeight: origH,
        engine: engineLabel, keptOriginal, qualityUsed: usedQuality, psnr,
        details: [`${targetW}×${targetH}`, engineLabel, psnr && psnr < 99 ? `PSNR ${psnr} dB` : (keptOriginal ? 'Original retained' : 'Lossless')].join(' · '),
      };
    }


    function paethPredictor(a, b, c) {
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      return pa <= pb && pa <= pc ? a : (pb <= pc ? b : c);
    }
    function unapplyPngPredictor(data, columns, colors, bpc) {
      const bpp = Math.max(1, Math.ceil((colors * bpc) / 8));
      const rowBytes = Math.ceil((columns * colors * bpc) / 8);
      const stride = rowBytes + 1, rows = Math.floor(data.length / stride);
      const out = new Uint8Array(rows * rowBytes);
      for (let y = 0; y < rows; y++) {
        const filter = data[y * stride], srcOff = y * stride + 1, dstOff = y * rowBytes, prevOff = (y - 1) * rowBytes;
        for (let x = 0; x < rowBytes; x++) {
          const raw = data[srcOff + x];
          const a = x >= bpp ? out[dstOff + x - bpp] : 0;
          const b = y > 0 ? out[prevOff + x] : 0;
          const c = (x >= bpp && y > 0) ? out[prevOff + x - bpp] : 0;
          let val = raw;
          if (filter === 1) val = (raw + a) & 0xff;
          else if (filter === 2) val = (raw + b) & 0xff;
          else if (filter === 3) val = (raw + ((a + b) >> 1)) & 0xff;
          else if (filter === 4) val = (raw + paethPredictor(a, b, c)) & 0xff;
          out[dstOff + x] = val;
        }
      }
      return out;
    }
    function unapplyTiffPredictor(data, columns, colors) {
      const rowBytes = columns * colors, rows = Math.floor(data.length / rowBytes), out = new Uint8Array(data);
      for (let y = 0; y < rows; y++) {
        const base = y * rowBytes;
        for (let x = colors; x < rowBytes; x++) out[base + x] = (out[base + x] + out[base + x - colors]) & 0xff;
      }
      return out;
    }
    function decodePdfColorSpace(context, csObj, PDFName, PDFArray) {
      const resolved = csObj ? context.lookup(csObj) : null;
      if (!resolved) return { kind: 'unknown', components: 0 };
      if (resolved instanceof PDFName) {
        const n = resolved.asString();
        if (n === '/DeviceRGB') return { kind: 'rgb', components: 3 };
        if (n === '/DeviceGray') return { kind: 'gray', components: 1 };
        if (n === '/DeviceCMYK') return { kind: 'cmyk', components: 4 };
        return { kind: 'unknown', components: 0 };
      }
      if (resolved instanceof PDFArray && resolved.size() > 0) {
        const first = context.lookup(resolved.get(0));
        const tag = first instanceof PDFName ? first.asString() : '';
        if (tag === '/CalRGB') return { kind: 'rgb', components: 3 };
        if (tag === '/CalGray') return { kind: 'gray', components: 1 };
        if (tag === '/ICCBased' && resolved.size() >= 2) {
          const profile = context.lookup(resolved.get(1));
          const nObj = profile && profile.dict ? profile.dict.lookup(PDFName.of('N')) : null;
          const n = nObj && typeof nObj.asNumber === 'function' ? nObj.asNumber() : 0;
          if (n === 3) return { kind: 'rgb', components: 3 };
          if (n === 1) return { kind: 'gray', components: 1 };
          if (n === 4) return { kind: 'cmyk', components: 4 };
        }
        if (tag === '/Indexed' && resolved.size() >= 4) {
          const baseCs = decodePdfColorSpace(context, resolved.get(1), PDFName, PDFArray);
          if (baseCs.kind !== 'rgb' && baseCs.kind !== 'gray') return { kind: 'unknown', components: 0 };
          const lookupObj = context.lookup(resolved.get(3));
          const table = lookupObj && typeof lookupObj.asBytes === 'function' ? lookupObj.asBytes() : (lookupObj && lookupObj.contents ? lookupObj.contents : null);
          if (table && table.length > 0) return { kind: 'indexed', components: 1, baseKind: baseCs.kind, baseComp: baseCs.components, palette: table };
        }
      }
      return { kind: 'unknown', components: 0 };
    }
    function getFilterName(context, dict, PDFName, PDFArray) {
      const f = dict.lookup(PDFName.of('Filter'));
      if (!f) return null;
      if (f instanceof PDFName) return f.asString();
      if (f instanceof PDFArray && f.size() === 1) {
        const item = context.lookup(f.get(0));
        if (item instanceof PDFName) return item.asString();
      }
      return 'MULTI';
    }
    function fastHashBytes(prefixStr, bytes) {
      let h1 = 0x811c9dc5, h2 = 0x01000193;
      for (let i = 0; i < prefixStr.length; i++) {
        const c = prefixStr.charCodeAt(i);
        h1 = Math.imul(h1 ^ c, 0x01000193);
        h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
      }
      const len = bytes.length, step = len > 1048576 ? 4 : 1;
      for (let i = 0; i < len; i += step) {
        const b = bytes[i];
        h1 = Math.imul(h1 ^ b, 0x01000193);
        h2 = Math.imul(h2 ^ ((b << 3) ^ (i & 255)), 0x27d4eb2d);
      }
      return `${prefixStr}|${len}|${(h1 >>> 0).toString(16)}|${(h2 >>> 0).toString(16)}`;
    }
    function arraysEqual(a, b) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
      return true;
    }
    function inflateSafe(fflate, bytes) {
      try { return fflate.unzlibSync(bytes); }
      catch { try { return fflate.inflateSync(bytes); } catch { return null; } }
    }
    async function compressPdfScanMode(id, origBytes, fileName, opts) {
      progress(id, 10, 'Loading PDF renderer (Scan mode)');
      const [pdfjs, pdfLib] = await Promise.all([loadPdfJs(), loadPdfLib()]);
      const { PDFDocument } = pdfLib;
      const srcPdf = await pdfjs.getDocument({ data: origBytes.slice(), useSystemFonts: true, isEvalSupported: false }).promise;
      const numPages = srcPdf.numPages, outPdf = await PDFDocument.create();
      const dpiScale = opts.scanScale || (opts.pdfPreset === 'strong' ? 1.45 : 1.85);
      const quality = opts.scanQuality || (opts.pdfPreset === 'strong' ? 56 : 68);
      for (let p = 1; p <= numPages; p++) {
        progress(id, 15 + ((p - 1) / numPages) * 75, `Rendering & compressing page ${p}/${numPages}`);
        const page = await srcPdf.getPage(p);
        const vp1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: dpiScale });
        const canvas = new OffscreenCanvas(Math.max(1, Math.round(vp.width)), Math.max(1, Math.round(vp.height)));
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const { bytes: jpgBytes } = await encodeJpegMoz(imgData.data, canvas.width, canvas.height, quality, false);
        const jpgEmbed = await outPdf.embedJpg(jpgBytes);
        const outPage = outPdf.addPage([vp1.width, vp1.height]);
        outPage.drawImage(jpgEmbed, { x: 0, y: 0, width: vp1.width, height: vp1.height });
        page.cleanup();
      }
      progress(id, 94, 'Writing compact PDF');
      const saved = await outPdf.save({ useObjectStreams: true, addDefaultPage: false });
      await srcPdf.destroy();
      let finalBytes = saved, keptOriginal = false;
      if (finalBytes.length >= origBytes.length) { finalBytes = new Uint8Array(origBytes); keptOriginal = true; }
      progress(id, 100, 'Done');
      return {
        bytes: finalBytes, mime: 'application/pdf', outputName: fileName,
        originalSize: origBytes.length, compressedSize: finalBytes.length,
        engine: keptOriginal ? 'Already optimal' : 'PDF Scan Raster + MozJPEG', keptOriginal,
        details: keptOriginal ? `${numPages} pages · Original retained` : `${numPages} pages rasterized (${Math.round(dpiScale * 72)} DPI) · MozJPEG Q${quality} · Text non-selectable`,
      };
    }
    async function compressPdfTargetJob(id, origBytes, fileName, opts) {
      const targetBytes = Math.max(25 * 1024, Number(opts.pdfTargetBytes) || 1024 * 1024);
      const targetLbl = targetBytes >= 1024 * 1024 ? `${(targetBytes / (1024 * 1024)).toFixed(targetBytes % (1024 * 1024) === 0 ? 0 : 1)} MB` : `${Math.round(targetBytes / 1024)} KB`;
      progress(id, 8, `Loading PDF engine (target ≤ ${targetLbl})`);
      const [pdfLib, fflate] = await Promise.all([loadPdfLib(), loadFflate()]);
      const { PDFDocument, PDFName, PDFNumber, PDFDict, PDFArray, PDFRef, PDFRawStream } = pdfLib;
      progress(id, 14, 'Parsing PDF object graph');
      let pdfDoc;
      try {
        pdfDoc = await PDFDocument.load(origBytes, { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false });
      } catch {
        throw new Error('Could not parse this PDF (it may be password-protected or corrupted).');
      }
      const context = pdfDoc.context, pageCount = pdfDoc.getPageCount();
      let duplicatesMerged = 0, metaStripped = 0;
      for (const key of ['Metadata', 'PieceInfo']) {
        if (pdfDoc.catalog.has(PDFName.of(key))) { pdfDoc.catalog.delete(PDFName.of(key)); metaStripped++; }
      }
      for (const page of pdfDoc.getPages()) {
        for (const key of ['Thumb', 'PieceInfo', 'Metadata']) {
          if (page.node.has(PDFName.of(key))) { page.node.delete(PDFName.of(key)); metaStripped++; }
        }
      }
      try { pdfDoc.setProducer(''); pdfDoc.setCreator(''); } catch {}
      const seenStreams = new Map(), dupRemap = new Map();
      for (const [ref, obj] of context.enumerateIndirectObjects()) {
        if (!(obj instanceof PDFRawStream)) continue;
        const dict = obj.dict, subtype = dict.lookup(PDFName.of('Subtype'));
        if (!(subtype instanceof PDFName) || subtype.asString() !== '/Image') continue;
        if (obj.contents.length < 2048) continue;
        const wObj = dict.lookup(PDFName.of('Width')), hObj = dict.lookup(PDFName.of('Height'));
        const fName = getFilterName(context, dict, PDFName, PDFArray) || 'RAW';
        const smask = dict.get(PDFName.of('SMask')), smaskTag = smask instanceof PDFRef ? smask.toString() : '';
        const csRaw = dict.get(PDFName.of('ColorSpace')), csTag = csRaw ? csRaw.toString().slice(0, 64) : '';
        const hash = fastHashBytes(`${wObj ? wObj.asNumber() : 0}x${hObj ? hObj.asNumber() : 0}|${fName}|${smaskTag}|${csTag}`, obj.contents);
        const existing = seenStreams.get(hash);
        if (existing && arraysEqual(existing.bytes, obj.contents)) dupRemap.set(ref.toString(), existing.ref);
        else if (!existing) seenStreams.set(hash, { ref, bytes: obj.contents });
      }
      if (dupRemap.size > 0) {
        const remapValue = (val) => {
          if (val instanceof PDFRef) return dupRemap.get(val.toString()) || val;
          if (val instanceof PDFDict) { for (const [k, v] of val.entries()) { const nv = remapValue(v); if (nv !== v) val.set(k, nv); } }
          else if (val instanceof PDFArray) { for (let i = 0; i < val.size(); i++) { const v = val.get(i), nv = remapValue(v); if (nv !== v) val.set(i, nv); } }
          return val;
        };
        for (const [ref, obj] of context.enumerateIndirectObjects()) {
          if (dupRemap.has(ref.toString())) continue;
          if (obj instanceof PDFDict || obj instanceof PDFArray) remapValue(obj);
          else if (obj instanceof PDFRawStream && obj.dict) remapValue(obj.dict);
        }
        for (const oldTag of dupRemap.keys()) {
          const m = oldTag.match(/^(\d+)\s+(\d+)\s+R$/);
          if (m) { context.delete(PDFRef.of(Number(m[1]), Number(m[2]))); duplicatesMerged++; }
        }
      }
      for (const [ref, obj] of context.enumerateIndirectObjects()) {
        if (!(obj instanceof PDFRawStream) || obj.contents.length < 512) continue;
        const dict = obj.dict, subtype = dict.lookup(PDFName.of('Subtype'));
        if (subtype instanceof PDFName && subtype.asString() === '/Image') continue;
        const filterName = getFilterName(context, dict, PDFName, PDFArray);
        if (filterName === '/FlateDecode' && !dict.has(PDFName.of('DecodeParms'))) {
          const raw = inflateSafe(fflate, obj.contents);
          if (raw && raw.length > 0) {
            const rezip = fflate.zlibSync(raw, { level: 9 });
            if (rezip.length < obj.contents.length * 0.97) {
              const nd = dict.clone(context); nd.set(PDFName.of('Length'), PDFNumber.of(rezip.length));
              context.assign(ref, PDFRawStream.of(nd, rezip));
            }
          }
        } else if (filterName === null) {
          const rezip = fflate.zlibSync(obj.contents, { level: 9 });
          if (rezip.length < obj.contents.length * 0.95) {
            const nd = dict.clone(context);
            nd.set(PDFName.of('Filter'), PDFName.of('FlateDecode')); nd.set(PDFName.of('Length'), PDFNumber.of(rezip.length));
            context.assign(ref, PDFRawStream.of(nd, rezip));
          }
        }
      }
      progress(id, 26, 'Checking lossless baseline');
      const losslessBytes = await pdfDoc.save({ useObjectStreams: true, addDefaultPage: false });
      const baseBytes = losslessBytes.length < origBytes.length ? losslessBytes : new Uint8Array(origBytes);
      if (baseBytes.length <= targetBytes) {
        const keptOriginal = baseBytes.length >= origBytes.length;
        progress(id, 100, 'Done');
        return {
          bytes: baseBytes, mime: 'application/pdf', outputName: fileName,
          originalSize: origBytes.length, compressedSize: baseBytes.length,
          engine: keptOriginal ? 'Already under target' : 'PDF Lossless Target Pass', keptOriginal,
          details: `${pageCount} ${pageCount === 1 ? 'page' : 'pages'} · Under ${targetLbl} target losslessly · Vector text preserved`,
        };
      }
      const smaskRefs = new Set(), decodedImgs = [];
      for (const [, obj] of context.enumerateIndirectObjects()) {
        if (obj instanceof PDFRawStream) {
          const sm = obj.dict.get(PDFName.of('SMask'));
          if (sm instanceof PDFRef) smaskRefs.add(sm.toString());
        }
      }
      for (const [ref, obj] of context.enumerateIndirectObjects()) {
        if (!(obj instanceof PDFRawStream) || smaskRefs.has(ref.toString())) continue;
        const dict = obj.dict, subtype = dict.lookup(PDFName.of('Subtype'));
        if (!(subtype instanceof PDFName) || subtype.asString() !== '/Image') continue;
        if (obj.contents.length < 4096) continue;
        const imageMask = dict.lookup(PDFName.of('ImageMask'));
        if (imageMask && typeof imageMask.asBoolean === 'function' && imageMask.asBoolean()) continue;
        if (dict.lookup(PDFName.of('Mask')) instanceof PDFArray) continue;
        const wObj = dict.lookup(PDFName.of('Width')), hObj = dict.lookup(PDFName.of('Height'));
        if (!wObj || !hObj || typeof wObj.asNumber !== 'function' || typeof hObj.asNumber !== 'function') continue;
        const w = wObj.asNumber(), h = hObj.asNumber();
        if (w < 32 || h < 32 || w * h < 4096) continue;
        const filterName = getFilterName(context, dict, PDFName, PDFArray);
        if (filterName !== '/DCTDecode' && filterName !== '/FlateDecode' && filterName !== null) continue;
        const csInfo = decodePdfColorSpace(context, dict.get(PDFName.of('ColorSpace')), PDFName, PDFArray);
        if (csInfo.kind === 'cmyk' || csInfo.kind === 'unknown') continue;
        const hasSmask = dict.get(PDFName.of('SMask')) instanceof PDFRef;
        const isGray = csInfo.kind === 'gray' || (csInfo.kind === 'indexed' && csInfo.baseKind === 'gray');
        try {
          let bmp = null;
          if (filterName === '/DCTDecode') {
            bmp = await decodeBlobToBitmap(new Blob([obj.contents], { type: 'image/jpeg' }));
          } else {
            const bpcObj = dict.lookup(PDFName.of('BitsPerComponent'));
            const bpc = bpcObj && typeof bpcObj.asNumber === 'function' ? bpcObj.asNumber() : 8;
            if (bpc !== 8) continue;
            let raw = filterName === '/FlateDecode' ? inflateSafe(fflate, obj.contents) : obj.contents;
            if (!raw) continue;
            let dp = dict.lookup(PDFName.of('DecodeParms'));
            if (dp instanceof PDFArray && dp.size() > 0) dp = context.lookup(dp.get(0));
            if (dp instanceof PDFDict) {
              const predObj = dp.lookup(PDFName.of('Predictor')), pred = predObj && typeof predObj.asNumber === 'function' ? predObj.asNumber() : 1;
              const colsObj = dp.lookup(PDFName.of('Columns')), cols = colsObj && typeof colsObj.asNumber === 'function' ? colsObj.asNumber() : w;
              const clrObj = dp.lookup(PDFName.of('Colors')), clrs = clrObj && typeof clrObj.asNumber === 'function' ? clrObj.asNumber() : csInfo.components;
              if (pred >= 10) raw = unapplyPngPredictor(raw, cols, clrs, bpc);
              else if (pred === 2) raw = unapplyTiffPredictor(raw, cols, clrs);
            }
            const pc = w * h, fullRgba = new Uint8ClampedArray(pc * 4);
            if (csInfo.kind === 'rgb') {
              if (raw.length < pc * 3) continue;
              for (let p = 0, s = 0, d = 0; p < pc; p++, s += 3, d += 4) { fullRgba[d] = raw[s]; fullRgba[d + 1] = raw[s + 1]; fullRgba[d + 2] = raw[s + 2]; fullRgba[d + 3] = 255; }
            } else if (csInfo.kind === 'gray') {
              if (raw.length < pc) continue;
              for (let p = 0, d = 0; p < pc; p++, d += 4) { const g = raw[p]; fullRgba[d] = g; fullRgba[d + 1] = g; fullRgba[d + 2] = g; fullRgba[d + 3] = 255; }
            } else if (csInfo.kind === 'indexed') {
              if (raw.length < pc) continue;
              const pal = csInfo.palette;
              if (csInfo.baseKind === 'rgb') {
                for (let p = 0, d = 0; p < pc; p++, d += 4) { const ci = raw[p] * 3; fullRgba[d] = pal[ci] || 0; fullRgba[d + 1] = pal[ci + 1] || 0; fullRgba[d + 2] = pal[ci + 2] || 0; fullRgba[d + 3] = 255; }
              } else {
                for (let p = 0, d = 0; p < pc; p++, d += 4) { const g = pal[raw[p]] || 0; fullRgba[d] = g; fullRgba[d + 1] = g; fullRgba[d + 2] = g; fullRgba[d + 3] = 255; }
              }
            }
            const sc = new OffscreenCanvas(w, h);
            sc.getContext('2d').putImageData(new ImageData(fullRgba, w, h), 0, 0);
            bmp = await createImageBitmap(sc);
          }
          if (bmp) decodedImgs.push({ ref, origObj: obj, origDict: dict, origLen: obj.contents.length, w: bmp.width, h: bmp.height, isGray, hasSmask, bmp });
        } catch {}
      }
      const profiles = [
        { q: 16, maxDim: 440 }, { q: 24, maxDim: 580 }, { q: 32, maxDim: 720 },
        { q: 42, maxDim: 880 }, { q: 52, maxDim: 1050 }, { q: 62, maxDim: 1250 },
        { q: 70, maxDim: 1500 }, { q: 78, maxDim: 1800 }, { q: 88, maxDim: 2200 },
      ];
      let bestUnder = null, smallestAny = { bytes: baseBytes, q: 100, imagesCompressed: 0 };
      try {
        if (decodedImgs.length > 0) {
          let lo = 0, hi = profiles.length - 1, iter = 0;
          while (lo <= hi) {
            const mid = Math.floor((lo + hi) / 2), prof = profiles[mid];
            iter++;
            progress(id, 30 + Math.min(58, iter * 13), `Binary search Q${prof.q} for ≤ ${targetLbl}`);
            let count = 0;
            for (const item of decodedImgs) {
              let tw = item.w, th = item.h;
              if (!item.hasSmask && prof.maxDim > 0 && Math.max(tw, th) > prof.maxDim) {
                const r = prof.maxDim / Math.max(tw, th);
                tw = Math.max(16, Math.round(tw * r)); th = Math.max(16, Math.round(th * r));
              }
              const rgba = drawScaledRgba(item.bmp, tw, th).data;
              const { bytes: newJpg } = await encodeJpegMoz(rgba, tw, th, prof.q, item.isGray);
              if (newJpg && newJpg.length < item.origLen) {
                const nd = item.origDict.clone(context);
                nd.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
                nd.set(PDFName.of('Width'), PDFNumber.of(tw)); nd.set(PDFName.of('Height'), PDFNumber.of(th));
                nd.set(PDFName.of('ColorSpace'), PDFName.of(item.isGray ? 'DeviceGray' : 'DeviceRGB'));
                nd.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8)); nd.set(PDFName.of('Length'), PDFNumber.of(newJpg.length));
                nd.delete(PDFName.of('DecodeParms')); nd.delete(PDFName.of('Decode'));
                context.assign(item.ref, PDFRawStream.of(nd, newJpg));
                count++;
              } else {
                context.assign(item.ref, item.origObj);
              }
            }
            const candidate = await pdfDoc.save({ useObjectStreams: true, addDefaultPage: false });
            if (candidate.length < smallestAny.bytes.length) smallestAny = { bytes: candidate, q: prof.q, imagesCompressed: count };
            if (candidate.length <= targetBytes) { bestUnder = { bytes: candidate, q: prof.q, imagesCompressed: count }; lo = mid + 1; }
            else { hi = mid - 1; }
          }
        }
      } finally {
        for (const item of decodedImgs) { try { item.bmp.close(); } catch {} }
      }
      if (bestUnder) {
        progress(id, 100, 'Done');
        const notes = [`${pageCount} ${pageCount === 1 ? 'page' : 'pages'}`, `Target ≤ ${targetLbl} met (MozJPEG Q${bestUnder.q})`];
        if (bestUnder.imagesCompressed > 0) notes.push(`${bestUnder.imagesCompressed} images recompressed`);
        if (duplicatesMerged > 0) notes.push(`${duplicatesMerged} duplicates merged`);
        notes.push('Vector text preserved');
        return {
          bytes: bestUnder.bytes, mime: 'application/pdf', outputName: fileName,
          originalSize: origBytes.length, compressedSize: bestUnder.bytes.length,
          engine: `PDF Target Binary Search (Q${bestUnder.q})`, keptOriginal: false, details: notes.join(' · '),
        };
      }
      if (opts.pdfAllowScanFallback) {
        const scanLevels = [
          { scanScale: 0.72, scanQuality: 26 }, { scanScale: 0.92, scanQuality: 38 },
          { scanScale: 1.15, scanQuality: 50 }, { scanScale: 1.45, scanQuality: 62 },
        ];
        let sLo = 0, sHi = scanLevels.length - 1, sBest = null, sMin = null;
        while (sLo <= sHi) {
          const sMid = Math.floor((sLo + sHi) / 2);
          const sRes = await compressPdfScanMode(id, origBytes, fileName, scanLevels[sMid]);
          if (!sMin || sRes.bytes.length < sMin.bytes.length) sMin = sRes;
          if (sRes.bytes.length <= targetBytes) { sBest = sRes; sLo = sMid + 1; } else { sHi = sMid - 1; }
        }
        const chosen = sBest || sMin;
        if (chosen && chosen.bytes.length < smallestAny.bytes.length) {
          chosen.engine = sBest ? 'PDF Scan Fallback (Target Met)' : 'PDF Scan Fallback (Smallest)';
          chosen.details = `${pageCount} ${pageCount === 1 ? 'page' : 'pages'} · ${sBest ? `Target ≤ ${targetLbl} met via raster scan fallback` : `Smallest raster scan achieved for ${targetLbl} target`} · Text non-selectable`;
          return chosen;
        }
      }
      let finalBytes = smallestAny.bytes, keptOriginal = false;
      if (finalBytes.length >= origBytes.length) { finalBytes = new Uint8Array(origBytes); keptOriginal = true; }
      progress(id, 100, 'Done');
      const achievedKb = finalBytes.length >= 1024 * 1024 ? `${(finalBytes.length / (1024 * 1024)).toFixed(2)} MB` : `${(finalBytes.length / 1024).toFixed(1)} KB`;
      return {
        bytes: finalBytes, mime: 'application/pdf', outputName: fileName,
        originalSize: origBytes.length, compressedSize: finalBytes.length,
        engine: keptOriginal ? 'Already minimal' : 'PDF Target Pass (Closest Vector)', keptOriginal,
        details: `${pageCount} ${pageCount === 1 ? 'page' : 'pages'} · Closest text-preserving size ${achievedKb} (target ${targetLbl}; enable Scan fallback for scans) · Vector text preserved`,
      };
    }
    async function compressPdfJob(id, buffer, fileName, opts) {
      const origBytes = new Uint8Array(buffer);
      if (opts.pdfMode === 'target' && Number(opts.pdfTargetBytes) > 0) {
        return compressPdfTargetJob(id, origBytes, fileName, opts);
      }
      const preset = opts.pdfPreset || 'balanced';
      if (preset === 'scan') return compressPdfScanMode(id, origBytes, fileName, opts);
      const presetCfg = preset === 'strong'
        ? { maxDim: 1100, quality: 56, recompressImages: true, stripMeta: true }
        : preset === 'lossless'
          ? { maxDim: 0, quality: 100, recompressImages: false, stripMeta: true }
          : { maxDim: 1550, quality: 72, recompressImages: true, stripMeta: true };
      const imgQuality = opts.pdfQuality ? Number(opts.pdfQuality) : presetCfg.quality;
      progress(id, 8, 'Loading PDF engine');
      const [pdfLib, fflate] = await Promise.all([loadPdfLib(), loadFflate()]);
      const { PDFDocument, PDFName, PDFNumber, PDFDict, PDFArray, PDFRef, PDFRawStream } = pdfLib;
      progress(id, 16, 'Parsing PDF object graph');
      let pdfDoc;
      try {
        pdfDoc = await PDFDocument.load(origBytes, { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false });
      } catch {
        throw new Error('Could not parse this PDF (it may be password-protected or corrupted).');
      }
      const context = pdfDoc.context, pageCount = pdfDoc.getPageCount();
      let imagesCompressed = 0, duplicatesMerged = 0, streamsRedeflated = 0, metaStripped = 0;
      progress(id, 24, 'Scrubbing metadata & private app bloat');
      if (presetCfg.stripMeta) {
        for (const key of ['Metadata', 'PieceInfo']) {
          if (pdfDoc.catalog.has(PDFName.of(key))) { pdfDoc.catalog.delete(PDFName.of(key)); metaStripped++; }
        }
        for (const page of pdfDoc.getPages()) {
          for (const key of ['Thumb', 'PieceInfo', 'Metadata']) {
            if (page.node.has(PDFName.of(key))) { page.node.delete(PDFName.of(key)); metaStripped++; }
          }
        }
        try { pdfDoc.setProducer(''); pdfDoc.setCreator(''); } catch {}
      }
      progress(id, 32, 'Deduplicating identical streams');
      const seenStreams = new Map(), dupRemap = new Map();
      for (const [ref, obj] of context.enumerateIndirectObjects()) {
        if (!(obj instanceof PDFRawStream)) continue;
        const dict = obj.dict, subtype = dict.lookup(PDFName.of('Subtype'));
        if (!(subtype instanceof PDFName) || subtype.asString() !== '/Image') continue;
        if (obj.contents.length < 2048) continue;
        const wObj = dict.lookup(PDFName.of('Width')), hObj = dict.lookup(PDFName.of('Height'));
        const fName = getFilterName(context, dict, PDFName, PDFArray) || 'RAW';
        const smask = dict.get(PDFName.of('SMask')), smaskTag = smask instanceof PDFRef ? smask.toString() : '';
        const csRaw = dict.get(PDFName.of('ColorSpace')), csTag = csRaw ? csRaw.toString().slice(0, 64) : '';
        const hash = fastHashBytes(`${wObj ? wObj.asNumber() : 0}x${hObj ? hObj.asNumber() : 0}|${fName}|${smaskTag}|${csTag}`, obj.contents);
        const existing = seenStreams.get(hash);
        if (existing && arraysEqual(existing.bytes, obj.contents)) dupRemap.set(ref.toString(), existing.ref);
        else if (!existing) seenStreams.set(hash, { ref, bytes: obj.contents });
      }
      if (dupRemap.size > 0) {
        const remapValue = (val) => {
          if (val instanceof PDFRef) return dupRemap.get(val.toString()) || val;
          if (val instanceof PDFDict) { for (const [k, v] of val.entries()) { const nv = remapValue(v); if (nv !== v) val.set(k, nv); } }
          else if (val instanceof PDFArray) { for (let i = 0; i < val.size(); i++) { const v = val.get(i), nv = remapValue(v); if (nv !== v) val.set(i, nv); } }
          return val;
        };
        for (const [ref, obj] of context.enumerateIndirectObjects()) {
          if (dupRemap.has(ref.toString())) continue;
          if (obj instanceof PDFDict || obj instanceof PDFArray) remapValue(obj);
          else if (obj instanceof PDFRawStream && obj.dict) remapValue(obj.dict);
        }
        for (const oldTag of dupRemap.keys()) {
          const m = oldTag.match(/^(\d+)\s+(\d+)\s+R$/);
          if (m) { context.delete(PDFRef.of(Number(m[1]), Number(m[2]))); duplicatesMerged++; }
        }
      }
      const smaskRefs = new Set(), imageTargets = [];
      for (const [, obj] of context.enumerateIndirectObjects()) {
        if (obj instanceof PDFRawStream) {
          const sm = obj.dict.get(PDFName.of('SMask'));
          if (sm instanceof PDFRef) smaskRefs.add(sm.toString());
        }
      }
      for (const [ref, obj] of context.enumerateIndirectObjects()) {
        if (!(obj instanceof PDFRawStream) || smaskRefs.has(ref.toString())) continue;
        const dict = obj.dict, subtype = dict.lookup(PDFName.of('Subtype'));
        if (!(subtype instanceof PDFName) || subtype.asString() !== '/Image') continue;
        if (obj.contents.length < 5000) continue;
        const imageMask = dict.lookup(PDFName.of('ImageMask'));
        if (imageMask && typeof imageMask.asBoolean === 'function' && imageMask.asBoolean()) continue;
        if (dict.lookup(PDFName.of('Mask')) instanceof PDFArray) continue;
        const wObj = dict.lookup(PDFName.of('Width')), hObj = dict.lookup(PDFName.of('Height'));
        if (!wObj || !hObj || typeof wObj.asNumber !== 'function' || typeof hObj.asNumber !== 'function') continue;
        const w = wObj.asNumber(), h = hObj.asNumber();
        if (w < 32 || h < 32 || w * h < 4096) continue;
        const filterName = getFilterName(context, dict, PDFName, PDFArray);
        if (filterName !== '/DCTDecode' && filterName !== '/FlateDecode' && filterName !== null) continue;
        const csInfo = decodePdfColorSpace(context, dict.get(PDFName.of('ColorSpace')), PDFName, PDFArray);
        if (csInfo.kind === 'cmyk' || csInfo.kind === 'unknown') continue;
        imageTargets.push({ ref, obj, w, h, filterName, csInfo });
      }
      if (presetCfg.recompressImages && imageTargets.length > 0) {
        for (let idx = 0; idx < imageTargets.length; idx++) {
          const { ref, obj, w, h, filterName, csInfo } = imageTargets[idx];
          progress(id, 38 + ((idx + 1) / imageTargets.length) * 44, `Recompressing embedded image ${idx + 1}/${imageTargets.length}`);
          try {
            const dict = obj.dict, hasSmask = dict.get(PDFName.of('SMask')) instanceof PDFRef;
            let rgba = null, curW = w, curH = h;
            const isGray = csInfo.kind === 'gray' || (csInfo.kind === 'indexed' && csInfo.baseKind === 'gray');
            if (filterName === '/DCTDecode') {
              const bmp = await decodeBlobToBitmap(new Blob([obj.contents], { type: 'image/jpeg' }));
              let tw = bmp.width, th = bmp.height;
              if (!hasSmask && presetCfg.maxDim > 0 && Math.max(tw, th) > presetCfg.maxDim) {
                const r = presetCfg.maxDim / Math.max(tw, th);
                tw = Math.max(16, Math.round(tw * r)); th = Math.max(16, Math.round(th * r));
              }
              rgba = drawScaledRgba(bmp, tw, th).data; bmp.close(); curW = tw; curH = th;
            } else {
              const bpcObj = dict.lookup(PDFName.of('BitsPerComponent'));
              const bpc = bpcObj && typeof bpcObj.asNumber === 'function' ? bpcObj.asNumber() : 8;
              if (bpc !== 8) continue;
              let raw = filterName === '/FlateDecode' ? inflateSafe(fflate, obj.contents) : obj.contents;
              if (!raw) continue;
              let dp = dict.lookup(PDFName.of('DecodeParms'));
              if (dp instanceof PDFArray && dp.size() > 0) dp = context.lookup(dp.get(0));
              if (dp instanceof PDFDict) {
                const predObj = dp.lookup(PDFName.of('Predictor')), pred = predObj && typeof predObj.asNumber === 'function' ? predObj.asNumber() : 1;
                const colsObj = dp.lookup(PDFName.of('Columns')), cols = colsObj && typeof colsObj.asNumber === 'function' ? colsObj.asNumber() : w;
                const clrObj = dp.lookup(PDFName.of('Colors')), clrs = clrObj && typeof clrObj.asNumber === 'function' ? clrObj.asNumber() : csInfo.components;
                if (pred >= 10) raw = unapplyPngPredictor(raw, cols, clrs, bpc);
                else if (pred === 2) raw = unapplyTiffPredictor(raw, cols, clrs);
              }
              const pc = w * h, fullRgba = new Uint8ClampedArray(pc * 4);
              if (csInfo.kind === 'rgb') {
                if (raw.length < pc * 3) continue;
                for (let p = 0, s = 0, d = 0; p < pc; p++, s += 3, d += 4) { fullRgba[d] = raw[s]; fullRgba[d + 1] = raw[s + 1]; fullRgba[d + 2] = raw[s + 2]; fullRgba[d + 3] = 255; }
              } else if (csInfo.kind === 'gray') {
                if (raw.length < pc) continue;
                for (let p = 0, d = 0; p < pc; p++, d += 4) { const g = raw[p]; fullRgba[d] = g; fullRgba[d + 1] = g; fullRgba[d + 2] = g; fullRgba[d + 3] = 255; }
              } else if (csInfo.kind === 'indexed') {
                if (raw.length < pc) continue;
                const pal = csInfo.palette;
                if (csInfo.baseKind === 'rgb') {
                  for (let p = 0, d = 0; p < pc; p++, d += 4) { const ci = raw[p] * 3; fullRgba[d] = pal[ci] || 0; fullRgba[d + 1] = pal[ci + 1] || 0; fullRgba[d + 2] = pal[ci + 2] || 0; fullRgba[d + 3] = 255; }
                } else {
                  for (let p = 0, d = 0; p < pc; p++, d += 4) { const g = pal[raw[p]] || 0; fullRgba[d] = g; fullRgba[d + 1] = g; fullRgba[d + 2] = g; fullRgba[d + 3] = 255; }
                }
              }
              if (!hasSmask && presetCfg.maxDim > 0 && Math.max(w, h) > presetCfg.maxDim) {
                const r = presetCfg.maxDim / Math.max(w, h);
                curW = Math.max(16, Math.round(w * r)); curH = Math.max(16, Math.round(h * r));
                const sc = new OffscreenCanvas(w, h); sc.getContext('2d').putImageData(new ImageData(fullRgba, w, h), 0, 0);
                const bmp = await createImageBitmap(sc); rgba = drawScaledRgba(bmp, curW, curH).data; bmp.close();
              } else { rgba = fullRgba; curW = w; curH = h; }
            }
            if (!rgba) continue;
            const { bytes: newJpg } = await encodeJpegMoz(rgba, curW, curH, imgQuality, isGray);
            if (newJpg && newJpg.length < obj.contents.length * 0.96) {
              const nd = dict.clone(context);
              nd.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
              nd.set(PDFName.of('Width'), PDFNumber.of(curW));
              nd.set(PDFName.of('Height'), PDFNumber.of(curH));
              nd.set(PDFName.of('ColorSpace'), PDFName.of(isGray ? 'DeviceGray' : 'DeviceRGB'));
              nd.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
              nd.set(PDFName.of('Length'), PDFNumber.of(newJpg.length));
              nd.delete(PDFName.of('DecodeParms')); nd.delete(PDFName.of('Decode'));
              context.assign(ref, PDFRawStream.of(nd, newJpg));
              imagesCompressed++;
            }
          } catch {}
        }
      }
      progress(id, 85, 'Optimizing document streams (DEFLATE L9)');
      for (const [ref, obj] of context.enumerateIndirectObjects()) {
        if (!(obj instanceof PDFRawStream) || obj.contents.length < 512) continue;
        const dict = obj.dict, subtype = dict.lookup(PDFName.of('Subtype'));
        if (subtype instanceof PDFName && subtype.asString() === '/Image') continue;
        const filterName = getFilterName(context, dict, PDFName, PDFArray);
        if (filterName === '/FlateDecode' && !dict.has(PDFName.of('DecodeParms'))) {
          const raw = inflateSafe(fflate, obj.contents);
          if (raw && raw.length > 0) {
            const rezip = fflate.zlibSync(raw, { level: 9 });
            if (rezip.length < obj.contents.length * 0.97) {
              const nd = dict.clone(context); nd.set(PDFName.of('Length'), PDFNumber.of(rezip.length));
              context.assign(ref, PDFRawStream.of(nd, rezip)); streamsRedeflated++;
            }
          }
        } else if (filterName === null) {
          const rezip = fflate.zlibSync(obj.contents, { level: 9 });
          if (rezip.length < obj.contents.length * 0.95) {
            const nd = dict.clone(context);
            nd.set(PDFName.of('Filter'), PDFName.of('FlateDecode'));
            nd.set(PDFName.of('Length'), PDFNumber.of(rezip.length));
            context.assign(ref, PDFRawStream.of(nd, rezip)); streamsRedeflated++;
          }
        }
      }
      progress(id, 93, 'Packing compressed PDF object streams');
      const saved = await pdfDoc.save({ useObjectStreams: true, addDefaultPage: false });
      let finalBytes = saved, keptOriginal = false;
      if (finalBytes.length >= origBytes.length) { finalBytes = new Uint8Array(origBytes); keptOriginal = true; }
      const notes = [`${pageCount} ${pageCount === 1 ? 'page' : 'pages'}`];
      if (imagesCompressed > 0) notes.push(`${imagesCompressed} ${imagesCompressed === 1 ? 'image' : 'images'} recompressed`);
      if (duplicatesMerged > 0) notes.push(`${duplicatesMerged} duplicate${duplicatesMerged === 1 ? '' : 's'} merged`);
      if (streamsRedeflated > 0) notes.push(`${streamsRedeflated} streams re-packed`);
      if (metaStripped > 0) notes.push('Metadata stripped');
      notes.push('Vector text preserved');
      progress(id, 100, 'Done');
      return {
        bytes: finalBytes, mime: 'application/pdf', outputName: fileName,
        originalSize: origBytes.length, compressedSize: finalBytes.length,
        engine: keptOriginal ? 'Already optimal' : (imagesCompressed > 0 ? 'PDF XObject + MozJPEG' : 'PDF Object Streams + DEFLATE L9'),
        keptOriginal,
        details: keptOriginal ? `${pageCount} pages · Already minimal (try Scan extreme for scans)` : notes.join(' · '),
      };
    }
    async function compressGenericZipJob(id, buffer, fileName) {
      progress(id, 20, 'Loading DEFLATE L9 engine');
      const fflate = await loadFflate();
      const origBytes = new Uint8Array(buffer);
      progress(id, 55, 'Compressing archive (DEFLATE level 9)');
      const zipped = fflate.zipSync({ [fileName]: [origBytes, { level: 9 }] });
      progress(id, 100, 'Done');
      return {
        bytes: zipped, mime: 'application/zip', outputName: `${fileName}.zip`,
        originalSize: origBytes.length, compressedSize: zipped.length,
        engine: 'ZIP DEFLATE L9', keptOriginal: false,
        details: `Archived with DEFLATE Level 9 · ${fileName}.zip`,
      };
    }
    async function bundleZipJob(id, entries) {
      const fflate = await loadFflate();
      const files = {}, usedNames = new Map();
      for (const item of entries) {
        let name = item.name || 'file';
        const count = usedNames.get(name) || 0;
        if (count > 0) {
          const dot = name.lastIndexOf('.');
          name = dot > 0 ? `${name.slice(0, dot)}-${count + 1}${name.slice(dot)}` : `${name}-${count + 1}`;
        }
        usedNames.set(item.name || 'file', count + 1);
        files[name] = [new Uint8Array(item.buffer), { level: 0 }];
      }
      return { bytes: fflate.zipSync(files) };
    }
    async function warmupCodecs(id) {
      const list = [
        ['MozJPEG', loadMozjpeg], ['libwebp', loadWebp], ['OxiPNG', loadOxipng],
        ['ImageQuant', loadImagequant], ['fflate', loadFflate], ['pdf-lib', loadPdfLib],
      ];
      const loaded = [];
      for (let i = 0; i < list.length; i++) {
        const [label, fn] = list[i];
        try { await fn(); loaded.push(label); } catch {}
        self.postMessage({ type: 'warmupProgress', id, codec: label, done: i + 1, total: list.length });
      }
      self.postMessage({ type: 'warmupDone', id, loaded });
    }
    self.onmessage = async (ev) => {
      const msg = ev.data;
      if (!msg || !msg.type) return;
      try {
        if (msg.type === 'compress') {
          const { id, buffer, name, mime, kind, opts } = msg;
          const res = kind === 'pdf'
            ? await compressPdfJob(id, buffer, name, opts || {})
            : kind === 'image'
              ? await compressImageJob(id, buffer, name, mime, opts || {})
              : await compressGenericZipJob(id, buffer, name);
          self.postMessage({ type: 'done', id, result: res }, [res.bytes.buffer]);
        } else if (msg.type === 'bundleZip') {
          const res = await bundleZipJob(msg.id, msg.entries);
          self.postMessage({ type: 'zipDone', id: msg.id, bytes: res.bytes }, [res.bytes.buffer]);
        } else if (msg.type === 'warmup') {
          await warmupCodecs(msg.id || 0);
        }
      } catch (err) {
        self.postMessage({ type: 'error', id: msg.id, message: (err && err.message) ? err.message : 'Compression failed in browser worker.' });
      }
    };
  }
  const __FC_WORKER_SRC__ = '(' + __fcWorkerEntry.toString() + ')();';
  let __sharedWorkerUrl = null;
  window.__fcCreateWorker = function () {
    if (!__sharedWorkerUrl) __sharedWorkerUrl = URL.createObjectURL(new Blob([__FC_WORKER_SRC__], { type: 'application/javascript' }));
    return new Worker(__sharedWorkerUrl, { type: 'module' });
  };


  const MAX_IMAGE_BYTES = 50 * 1024 * 1024;
  const MAX_PDF_BYTES = 100 * 1024 * 1024;
  const MAX_FILES = 40;
  const PDF_NOTES = {
    balanced: 'Balanced: recompresses embedded images with MozJPEG (up to 150 DPI), deduplicates streams, strips metadata, and keeps all vector text selectable.',
    strong: 'Strong: downsamples embedded images to ~105 DPI with higher MozJPEG compression while keeping vector text and links intact.',
    lossless: 'Lossless: leaves embedded image pixels untouched; strips metadata, thumbnails, and duplicates, re-packs streams with DEFLATE L9 and PDF 1.5 Object Streams.',
    scan: 'Scan extreme: renders each page at ~133 DPI and re-encodes with MozJPEG. Ideal for stubborn scanned PDFs; text becomes non-selectable.',
  };
  function fmtBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(bytes < 10240 ? 2 : 1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }
  function qualityTierLabel(q) { return q >= 98 ? 'Lossless' : (q >= 84 ? 'High' : (q >= 66 ? 'Balanced' : 'Small')); }
  function detectFileKind(file) {
    const t = (file.type || '').toLowerCase(), ext = (file.name || '').split('.').pop().toLowerCase();
    if (t === 'application/pdf' || ext === 'pdf') return 'pdf';
    if (t.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'avif'].includes(ext)) return 'image';
    return 'other';
  }
  function trackEvent(name, props) {
    try { if (typeof window.pvuv === 'function') window.pvuv('event', name, props || {}); } catch {}
  }
  function sizeBucket(b) {
    if (!b || b < 102400) return '<100KB';
    if (b < 512000) return '100KB-500KB';
    if (b < 2097152) return '500KB-2MB';
    if (b < 10485760) return '2MB-10MB';
    if (b < 52428800) return '10MB-50MB';
    return '>50MB';
  }
  function ratioBucket(orig, out, kept) {
    if (kept || !orig || out >= orig) return '0%_kept';
    const pct = ((orig - out) / orig) * 100;
    return pct < 25 ? '1-25%' : pct < 50 ? '25-50%' : pct < 75 ? '50-75%' : '75%+';
  }
  function errorReason(msg) {
    const m = String(msg || '').toLowerCase();
    if (m.includes('password') || m.includes('parse') || m.includes('corrupt')) return 'pdf_parse_or_encrypted';
    if (m.includes('read')) return 'file_read_failed';
    if (m.includes('cancel')) return 'user_cancelled';
    if (m.includes('avif')) return 'avif_encode_failed';
    if (m.includes('decode') || m.includes('bitmap')) return 'image_decode_failed';
    if (m.includes('worker')) return 'worker_error';
    return 'compression_failed';
  }
  function plannedEngine(item, opts) {
    if (item.kind === 'pdf') return opts.pdfMode === 'target' ? 'pdf-target' : (opts.pdfPreset === 'scan' ? 'pdf-scan' : 'pdf-lib');
    if (item.kind === 'image') {
      const f = opts.outputFormat && opts.outputFormat !== 'keep' ? opts.outputFormat : ((item.file && item.file.type) || '');
      const ext = (item.name || '').split('.').pop().toLowerCase();
      if (f.includes('webp') || ext === 'webp') return 'libwebp';
      if (f.includes('png') || ext === 'png') return opts.quality >= 98 ? 'oxipng-lossless' : 'imagequant-oxipng';
      if (f.includes('avif') || ext === 'avif') return 'libaom-avif';
      return 'mozjpeg';
    }
    return 'fflate-zip';
  }
  function qualityModeLabel(item, opts) {
    if (item.kind === 'pdf') return opts.pdfMode === 'target' ? `target_${Math.round((opts.pdfTargetBytes || 0) / 1024)}kb` : `preset_${opts.pdfPreset || 'balanced'}`;
    if (item.kind === 'image') return opts.targetBytes > 0 ? `target_${Math.round(opts.targetBytes / 1024)}kb` : (opts.quality >= 98 ? 'lossless' : `quality_${qualityTierLabel(opts.quality).toLowerCase()}`);
    return 'zip_deflate9';
  }
  function initFileCompressor(root, workerSource) {
    const bench = root.querySelector('.fc-bench');
    if (!bench) return;
    const pageMode = bench.getAttribute('data-fc-mode') || 'all';
    const q = (s) => root.querySelector(s);
    const qa = (s) => root.querySelectorAll(s);
    const els = {
      drop: q('[data-fc-drop]'), input: q('[data-fc-input]'), pick: q('[data-fc-pick]'), sample: q('[data-fc-sample]'),
      imgModeBtns: qa('[data-fc-imgmode]'), qualityWrap: q('[data-fc-quality-wrap]'), targetWrap: q('[data-fc-target-wrap]'),
      qualityRange: q('[data-fc-quality]'), qualityVal: q('[data-fc-qval]'), targetInput: q('[data-fc-target]'),
      targetChips: qa('[data-fc-tchip]'), formatSelect: q('[data-fc-format]'), maxDimSelect: q('[data-fc-maxdim]'),
      pdfModeBtns: qa('[data-fc-pdfmode]'), pdfPresetWrap: q('[data-fc-pdfpreset-wrap]'), pdfTargetWrap: q('[data-fc-pdftarget-wrap]'),
      pdfTargetInput: q('[data-fc-pdftarget]'), pdfTargetChips: qa('[data-fc-pdftchip]'), pdfScanFb: q('[data-fc-pdfscanfb]'),
      pdfPresetBtns: qa('[data-fc-pdfpreset]'), pdfNote: q('[data-fc-pdfnote]'),
      offlineBar: document.querySelector('[data-fc-offline-bar]'), offlineState: document.querySelector('[data-fc-offline-state]'),
      offlineBtn: document.querySelector('[data-fc-offline-btn]'), offlineNote: document.querySelector('[data-fc-offline-note]'),
      privacyLocal: document.querySelector('[data-fc-priv-local]'), privacyFiles: document.querySelector('[data-fc-priv-files]'),
      reapplyWrap: q('[data-fc-reapply-wrap]'), reapplyBtn: q('[data-fc-reapply]'),
      notice: q('[data-fc-notice]'), noticeText: q('[data-fc-notice-text]'), noticeClose: q('[data-fc-notice-close]'),
      caliper: q('[data-fc-caliper]'), lblBefore: q('[data-fc-lbl-before]'), lblAfter: q('[data-fc-lbl-after]'),
      origTotal: q('[data-fc-orig-total]'), newTotal: q('[data-fc-new-total]'),
      deltaPct: q('[data-fc-delta-pct]'), savedText: q('[data-fc-saved-text]'), calFill: q('[data-fc-cal-fill]'),
      calActions: q('[data-fc-cal-actions]'), status: q('[data-fc-status]'), cancelBtn: q('[data-fc-cancel]'), clearBtn: q('[data-fc-clear]'),
      dlAllBtn: q('[data-fc-dlall]'), list: q('[data-fc-list]'),
      modal: q('[data-fc-modal]'), mTitle: q('[data-fc-m-title]'), mStats: q('[data-fc-m-stats]'),
      mClose: q('[data-fc-m-close]'), mStage: q('[data-fc-stage]'), mBefore: q('[data-fc-m-before]'),
      mAfter: q('[data-fc-m-after]'), mBeforeWrap: q('[data-fc-m-before-wrap]'), mBar: q('[data-fc-m-bar]'),
      mTagL: q('[data-fc-m-tagl]'), mTagR: q('[data-fc-m-tagr]'), mDl: q('[data-fc-m-dl]'),
    };
    const state = {
      items: [], imgMode: 'quality', quality: 76, targetKb: 250, outputFormat: 'keep', maxDimension: 0,
      pdfMode: 'preset', pdfPreset: 'balanced', pdfTargetKb: 1024, pdfAllowScanFallback: false,
      dirtySettings: false, worker: null, workerBlobUrl: null,
      activeJobId: null, zipResolve: null, modalItemId: null, splitPct: 50,
    };
    let nextId = 1, autoRecompressTimer = null;
    function showNotice(msg) { if (!els.notice) return; els.noticeText.textContent = msg; els.notice.hidden = false; }
    function hideNotice() { if (els.notice) els.notice.hidden = true; }
    function createWorker() {
      if (state.worker) { state.worker.terminate(); state.worker = null; }
      if (!state.workerBlobUrl) state.workerBlobUrl = URL.createObjectURL(new Blob([workerSource], { type: 'application/javascript' }));
      const w = new Worker(state.workerBlobUrl, { type: 'module' });
      w.onmessage = (ev) => handleWorkerMessage(ev.data);
      w.onerror = (ev) => {
        const running = state.items.find((it) => it.id === state.activeJobId);
        if (running) {
          running.status = 'error'; running.error = ev.message || 'Browser worker encountered an error.';
          trackEvent('compress_error', { kind: running.kind, engine: running.startEngine || running.kind, reason: errorReason(running.error) });
          state.activeJobId = null; renderAll(); pumpQueue();
        }
      };
      state.worker = w;
      return w;
    }
    function handleWorkerMessage(msg) {
      if (!msg) return;
      if (msg.type === 'zipDone') {
        if (state.zipResolve) { const fn = state.zipResolve; state.zipResolve = null; fn(msg.bytes); }
        return;
      }
      if (msg.type === 'warmupProgress') {
        if (els.offlineNote) els.offlineNote.textContent = `Cached ${msg.codec} (${msg.done}/${msg.total})…`;
        return;
      }
      if (msg.type === 'warmupDone') {
        if (els.offlineBtn) { els.offlineBtn.disabled = false; els.offlineBtn.textContent = 'Codecs cached for offline'; }
        if (els.offlineNote) els.offlineNote.textContent = `Ready offline (${msg.loaded.length}/6 codecs cached in this tab: ${msg.loaded.join(', ')}). You can disconnect Wi-Fi and keep compressing.`;
        return;
      }
      const item = state.items.find((it) => it.id === msg.id);
      if (!item) return;
      if (msg.type === 'progress') { item.pct = msg.pct; item.stage = msg.stage; updateItemRow(item); return; }
      if (msg.type === 'done') {
        const r = msg.result;
        if (item.outUrl) URL.revokeObjectURL(item.outUrl);
        item.outBytes = r.bytes; item.outMime = r.mime; item.outName = r.outputName; item.outSize = r.compressedSize;
        item.origWidth = r.origWidth || 0; item.origHeight = r.origHeight || 0; item.outWidth = r.width || 0; item.outHeight = r.height || 0;
        item.engine = r.engine; item.details = r.details; item.psnr = r.psnr; item.keptOriginal = !!r.keptOriginal;
        item.outUrl = URL.createObjectURL(new Blob([r.bytes], { type: r.mime }));
        item.status = 'done'; item.pct = 100; item.stage = 'Done';
        state.activeJobId = null;
        if (els.privacyLocal) {
          const doneBytes = state.items.filter((x) => x.status === 'done').reduce((s, x) => s + x.origSize, 0);
          els.privacyLocal.textContent = fmtBytes(doneBytes);
        }
        if (els.privacyFiles) {
          const cnt = state.items.filter((x) => x.status === 'done').length;
          els.privacyFiles.textContent = `${cnt} ${cnt === 1 ? 'file' : 'files'}`;
        }
        const elapsed = Math.max(1, Math.round(performance.now() - (item.startedAt || performance.now())));
        trackEvent('compress_done', { kind: item.kind, engine: item.engine, ratio_bucket: ratioBucket(item.origSize, item.outSize, item.keptOriginal), ms: elapsed });
        renderAll(); pumpQueue(); return;
      }
      if (msg.type === 'error') {
        item.status = 'error'; item.error = msg.message || 'Could not compress this file.';
        trackEvent('compress_error', { kind: item.kind, engine: item.startEngine || item.kind, reason: errorReason(item.error) });
        state.activeJobId = null; renderAll(); pumpQueue();
      }
    }
    function currentOpts() {
      return {
        quality: state.quality,
        targetBytes: state.imgMode === 'target' ? Math.max(10, state.targetKb) * 1024 : 0,
        outputFormat: state.outputFormat, maxDimension: state.maxDimension,
        pdfMode: state.pdfMode, pdfPreset: state.pdfPreset,
        pdfTargetBytes: state.pdfMode === 'target' ? Math.max(25, state.pdfTargetKb) * 1024 : 0,
        pdfAllowScanFallback: state.pdfAllowScanFallback,
      };
    }
    async function pumpQueue() {
      if (state.activeJobId !== null) return;
      const next = state.items.find((it) => it.status === 'queued');
      if (!next) { updateCaliper(); return; }
      const opts = currentOpts();
      state.activeJobId = next.id; next.status = 'running'; next.pct = 5; next.stage = 'Reading file into local memory'; next.error = '';
      next.startedAt = performance.now(); next.startEngine = plannedEngine(next, opts);
      trackEvent('compress_start', { kind: next.kind, engine: next.startEngine, quality_mode: qualityModeLabel(next, opts) });
      renderAll();
      try {
        const buf = await next.file.arrayBuffer();
        if (state.activeJobId !== next.id) return;
        const w = state.worker || createWorker();
        w.postMessage({ type: 'compress', id: next.id, buffer: buf, name: next.name, mime: next.file.type || '', kind: next.kind, opts }, [buf]);
      } catch {
        next.status = 'error'; next.error = 'Failed to read file from disk.';
        trackEvent('compress_error', { kind: next.kind, engine: next.startEngine || next.kind, reason: 'file_read_failed' });
        state.activeJobId = null; renderAll(); pumpQueue();
      }
    }
    function addFiles(fileList) {
      hideNotice();
      const incoming = Array.from(fileList || []);
      if (!incoming.length) return;
      const warnings = [], added = [];
      for (const file of incoming) {
        if (state.items.length >= MAX_FILES) { warnings.push(`Maximum ${MAX_FILES} files per batch reached.`); break; }
        const kind = detectFileKind(file);
        if (pageMode === 'pdf' && kind !== 'pdf') { warnings.push(`${file.name} skipped — this page compresses PDF files only.`); continue; }
        if (pageMode === 'image' && kind !== 'image') { warnings.push(`${file.name} skipped — this page compresses JPG, PNG, WebP, and AVIF images only.`); continue; }
        const limit = kind === 'image' ? MAX_IMAGE_BYTES : MAX_PDF_BYTES;
        if (file.size > limit) { warnings.push(`${file.name} (${fmtBytes(file.size)}) exceeds the ${kind === 'image' ? '50 MB' : '100 MB'} local browser limit.`); continue; }
        if (file.size === 0) { warnings.push(`${file.name} is empty (0 bytes).`); continue; }
        const rec = {
          id: nextId++, file, kind, name: file.name, origSize: file.size,
          origUrl: kind === 'image' ? URL.createObjectURL(file) : null,
          status: 'queued', pct: 0, stage: 'Queued', outBytes: null, outUrl: null,
          outMime: '', outName: file.name, outSize: 0, engine: '', details: '', psnr: null, keptOriginal: false, error: '',
        };
        state.items.push(rec); added.push(rec);
      }
      if (added.length) {
        const kinds = [...new Set(added.map((x) => x.kind))];
        const totalBytes = added.reduce((s, x) => s + x.origSize, 0);
        trackEvent('file_selected', { kind: kinds.length === 1 ? kinds[0] : 'mixed', size_bucket: sizeBucket(totalBytes), count: added.length, page: (window.location && window.location.pathname) || '/' });
      } else if (warnings.length) {
        trackEvent('compress_error', { kind: pageMode === 'all' ? 'other' : pageMode, engine: 'client-validator', reason: 'validation_rejected' });
      }
      if (warnings.length) showNotice(warnings.join(' '));
      state.dirtySettings = false; if (els.reapplyWrap) els.reapplyWrap.hidden = true;
      renderAll(); pumpQueue();
    }
    function recompressAll() {
      if (!state.items.length) return;
      if (state.activeJobId !== null) { createWorker(); state.activeJobId = null; }
      for (const it of state.items) {
        if (it.outUrl) { URL.revokeObjectURL(it.outUrl); it.outUrl = null; }
        it.outBytes = null; it.outSize = 0; it.status = 'queued'; it.pct = 0; it.stage = 'Queued'; it.error = '';
      }
      state.dirtySettings = false; if (els.reapplyWrap) els.reapplyWrap.hidden = true;
      renderAll(); pumpQueue();
    }
    function cancelRunning() {
      if (state.activeJobId !== null) {
        const running = state.items.find((it) => it.id === state.activeJobId);
        createWorker();
        for (const it of state.items) { if (it.status === 'running' || it.status === 'queued') { it.status = 'error'; it.error = 'Cancelled'; } }
        if (running) trackEvent('compress_error', { kind: running.kind, engine: running.startEngine || running.kind, reason: 'user_cancelled' });
        state.activeJobId = null; renderAll();
      }
    }
    function removeItem(id) {
      const idx = state.items.findIndex((it) => it.id === id);
      if (idx === -1) return;
      const it = state.items[idx];
      if (state.activeJobId === id) { createWorker(); state.activeJobId = null; }
      if (it.origUrl) URL.revokeObjectURL(it.origUrl);
      if (it.outUrl) URL.revokeObjectURL(it.outUrl);
      state.items.splice(idx, 1); renderAll(); pumpQueue();
    }
    function clearAll() {
      if (state.activeJobId !== null) { createWorker(); state.activeJobId = null; }
      for (const it of state.items) { if (it.origUrl) URL.revokeObjectURL(it.origUrl); if (it.outUrl) URL.revokeObjectURL(it.outUrl); }
      state.items = []; state.dirtySettings = false; if (els.reapplyWrap) els.reapplyWrap.hidden = true;
      hideNotice(); renderAll();
    }
    function triggerDownload(url, filename, kind, engine, isBatch) {
      const a = document.createElement('a'); a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      trackEvent('download_clicked', { kind: kind || 'batch', engine: engine || (isBatch ? 'fflate-zip' : 'local-blob'), is_batch: Boolean(isBatch) });
    }
    async function downloadAll() {
      const done = state.items.filter((it) => it.status === 'done' && it.outBytes);
      if (!done.length) return;
      if (done.length === 1) { triggerDownload(done[0].outUrl, done[0].outName, done[0].kind, done[0].engine, false); return; }
      els.dlAllBtn.disabled = true; els.dlAllBtn.textContent = 'Building ZIP…';
      try {
        const w = state.worker || createWorker();
        const entries = done.map((it) => ({ name: it.outName, buffer: it.outBytes.slice().buffer }));
        const zipBytes = await new Promise((resolve) => {
          state.zipResolve = resolve;
          w.postMessage({ type: 'bundleZip', id: 0, entries }, entries.map((e) => e.buffer));
        });
        const url = URL.createObjectURL(new Blob([zipBytes], { type: 'application/zip' }));
        const bKind = done.every((x) => x.kind === done[0].kind) ? done[0].kind : 'mixed';
        triggerDownload(url, 'filecompressor-batch.zip', bKind, 'fflate-zip', true);
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      } finally { updateCaliper(); }
    }
    async function generateSampleFile() {
      els.sample.disabled = true;
      const origText = els.sample.textContent;
      els.sample.textContent = 'Generating…';
      try {
        const c = document.createElement('canvas'); c.width = 1600; c.height = 1066;
        const ctx = c.getContext('2d');
        const g = ctx.createLinearGradient(0, 0, 1600, 1066);
        g.addColorStop(0, '#0f172a'); g.addColorStop(0.55, '#1d4ed8'); g.addColorStop(1, '#14b8a6');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 1600, 1066);
        for (let i = 0; i < 95; i++) {
          ctx.fillStyle = `hsla(${(i * 31) % 360}, 62%, ${38 + (i % 40)}%, 0.65)`;
          ctx.beginPath(); ctx.arc((i * 211) % 1600, (i * 139) % 1066, 22 + (i % 86), 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.94)'; ctx.fillRect(110, 150, 740, 320);
        ctx.fillStyle = '#0f172a'; ctx.font = '700 46px Inter, system-ui, sans-serif';
        ctx.fillText('FileCompressor Local Sample', 150, 240);
        ctx.fillStyle = '#475569'; ctx.font = '400 26px Inter, system-ui, sans-serif';
        ctx.fillText('1600 × 1066 test asset generated in memory', 150, 298);
        ctx.fillText('Inspect edges & gradients with the split slider', 150, 344);
        if (pageMode === 'pdf') {
          const jpgBlob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.96));
          const pngBlob = await new Promise((r) => c.toBlob(r, 'image/png'));
          const pdfLib = await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
          const { PDFDocument, StandardFonts } = pdfLib;
          const doc = await PDFDocument.create();
          const font = await doc.embedFont(StandardFonts.Helvetica);
          const j1 = await doc.embedJpg(await jpgBlob.arrayBuffer());
          const pImg = await doc.embedPng(await pngBlob.arrayBuffer());
          const p1 = doc.addPage([612, 792]);
          p1.drawText('FileCompressor Sample Report — Selectable Vector Text', { x: 42, y: 740, size: 15, font });
          p1.drawImage(j1, { x: 42, y: 390, width: 528, height: 330 });
          p1.drawImage(pImg, { x: 42, y: 46, width: 460, height: 306 });
          const pdfBytes = await doc.save({ useObjectStreams: false });
          addFiles([new File([pdfBytes], 'sample-report.pdf', { type: 'application/pdf' })]);
        } else {
          const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
          addFiles([new File([blob], 'sample-studio-card.png', { type: 'image/png' })]);
        }
      } catch { showNotice('Could not generate the sample file in this browser.'); }
      finally { els.sample.disabled = false; els.sample.textContent = origText; }
    }
    function updateCaliper() {
      const hasItems = state.items.length > 0;
      bench.classList.toggle('has-items', hasItems);
      els.drop.classList.toggle('is-compact', hasItems);
      els.caliper.classList.toggle('is-example', !hasItems);
      if (els.calActions) els.calActions.hidden = !hasItems;
      if (!hasItems) {
        if (els.lblBefore) els.lblBefore.textContent = 'Before';
        if (els.lblAfter) els.lblAfter.textContent = 'After';
        els.origTotal.textContent = els.caliper.getAttribute('data-fc-ex-orig') || '12.4 MB';
        els.newTotal.textContent = els.caliper.getAttribute('data-fc-ex-new') || '3.1 MB';
        els.deltaPct.textContent = els.caliper.getAttribute('data-fc-ex-delta') || 'Saved 75%';
        els.savedText.textContent = els.caliper.getAttribute('data-fc-ex-note') || 'Example: a 12-page PDF';
        els.calFill.style.width = `${els.caliper.getAttribute('data-fc-ex-fill') || '25'}%`;
        return;
      }
      if (els.lblBefore) els.lblBefore.textContent = 'Original total';
      if (els.lblAfter) els.lblAfter.textContent = 'Compressed total';
      const totalOrig = state.items.reduce((s, it) => s + it.origSize, 0);
      const doneItems = state.items.filter((it) => it.status === 'done');
      const runningOrQueued = state.items.filter((it) => it.status === 'running' || it.status === 'queued');
      const totalNew = state.items.reduce((s, it) => s + (it.status === 'done' ? it.outSize : it.origSize), 0);
      els.origTotal.textContent = fmtBytes(totalOrig);
      els.newTotal.textContent = doneItems.length ? fmtBytes(totalNew) : '—';
      const saved = Math.max(0, totalOrig - totalNew);
      const pct = totalOrig > 0 && doneItems.length ? (saved / totalOrig) * 100 : 0;
      const ratioRemain = totalOrig > 0 && doneItems.length ? Math.max(4, Math.min(100, (totalNew / totalOrig) * 100)) : 100;
      els.deltaPct.textContent = doneItems.length ? `−${pct.toFixed(1)}%` : 'Working…';
      els.calFill.style.width = `${ratioRemain.toFixed(1)}%`;
      els.savedText.textContent = runningOrQueued.length
        ? `Compressing locally (${doneItems.length}/${state.items.length})…`
        : (saved > 0 ? `Saved ${fmtBytes(saved)} on your device` : 'Already at minimal size');
      els.status.textContent = `${state.items.length} ${state.items.length === 1 ? 'file' : 'files'} · ${doneItems.length} ready`;
      els.cancelBtn.hidden = runningOrQueued.length === 0;
      els.dlAllBtn.disabled = doneItems.length === 0 || runningOrQueued.length > 0;
      els.dlAllBtn.textContent = doneItems.length > 1 ? `Download all (${doneItems.length} .zip)` : 'Download file';
    }
    function updateItemRow(it) {
      const li = els.list.querySelector(`[data-item-id="${it.id}"]`);
      if (!li) return;
      const sub = li.querySelector('.fc-sub'), bar = li.querySelector('.fc-prog-bar');
      if (sub && it.status === 'running') sub.textContent = `${it.stage} (${it.pct}%)`;
      if (bar) bar.style.width = `${it.pct}%`;
    }
    function renderAll() {
      updateCaliper();
      els.list.innerHTML = '';
      for (const it of state.items) {
        const li = document.createElement('li'); li.className = 'fc-item'; li.setAttribute('data-item-id', String(it.id));
        const thumb = document.createElement('div');
        thumb.className = 'fc-thumb' + (it.kind === 'pdf' ? ' fc-thumb-pdf' : it.kind === 'other' ? ' fc-thumb-zip' : '');
        if (it.kind === 'image' && (it.outUrl || it.origUrl)) {
          const img = document.createElement('img'); img.src = it.outUrl || it.origUrl; img.alt = ''; img.width = 52; img.height = 52; thumb.appendChild(img);
        } else { thumb.textContent = it.kind === 'pdf' ? 'PDF' : 'ZIP'; }
        const meta = document.createElement('div'); meta.className = 'fc-meta';
        const nameEl = document.createElement('div'); nameEl.className = 'fc-name';
        nameEl.textContent = it.status === 'done' ? it.outName : it.name; nameEl.title = nameEl.textContent;
        const subEl = document.createElement('div'); subEl.className = 'fc-sub' + (it.status === 'error' ? ' fc-sub-err' : '');
        subEl.textContent = it.status === 'done' ? (it.details || it.engine) : (it.status === 'error' ? it.error : (it.status === 'running' ? `${it.stage} (${it.pct}%)` : 'Queued'));
        meta.append(nameEl, subEl);
        if (it.status === 'running' || it.status === 'queued') {
          const prog = document.createElement('div'); prog.className = 'fc-prog';
          const bar = document.createElement('div'); bar.className = 'fc-prog-bar'; bar.style.width = `${it.pct}%`;
          prog.appendChild(bar); meta.appendChild(prog);
        }
        const sizes = document.createElement('div'); sizes.className = 'fc-sizes';
        const oldSpan = document.createElement('span'); oldSpan.className = 'fc-sz-old'; oldSpan.textContent = fmtBytes(it.origSize);
        sizes.appendChild(oldSpan);
        if (it.status === 'done') {
          const arrow = document.createElement('span'); arrow.className = 'fc-sz-arrow'; arrow.textContent = '→';
          const newSpan = document.createElement('span'); newSpan.className = 'fc-sz-new'; newSpan.textContent = fmtBytes(it.outSize);
          const pct = it.origSize > 0 ? ((it.origSize - it.outSize) / it.origSize) * 100 : 0;
          const pill = document.createElement('span'); pill.className = 'fc-pill' + (pct <= 0.5 ? ' fc-pill-neutral' : '');
          pill.textContent = pct > 0.05 ? `−${pct.toFixed(1)}%` : '0%';
          sizes.append(arrow, newSpan, pill);
        }
        const acts = document.createElement('div'); acts.className = 'fc-row-acts';
        if (it.status === 'done' && it.kind === 'image' && it.origUrl && it.outUrl && els.modal) {
          const insp = document.createElement('button'); insp.type = 'button'; insp.className = 'btn btn-ghost btn-sm'; insp.textContent = 'Inspect';
          insp.addEventListener('click', () => openInspector(it.id)); acts.appendChild(insp);
        }
        if (it.status === 'done' && it.outUrl) {
          const dl = document.createElement('button'); dl.type = 'button'; dl.className = 'btn btn-primary btn-sm'; dl.textContent = 'Download';
          dl.addEventListener('click', () => triggerDownload(it.outUrl, it.outName, it.kind, it.engine, false)); acts.appendChild(dl);
        }
        const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'fc-icon-btn'; rm.setAttribute('aria-label', `Remove ${it.name}`); rm.textContent = '×';
        rm.addEventListener('click', () => removeItem(it.id)); acts.appendChild(rm);
        li.append(thumb, meta, sizes, acts); els.list.appendChild(li);
      }
    }
    function setSplit(pct) {
      state.splitPct = Math.max(0, Math.min(100, pct));
      els.mBeforeWrap.style.clipPath = `inset(0 ${100 - state.splitPct}% 0 0)`;
      els.mBar.style.left = `${state.splitPct}%`;
    }
    function openInspector(id) {
      const it = state.items.find((x) => x.id === id);
      if (!it || !it.origUrl || !it.outUrl || !els.modal) return;
      state.modalItemId = id; els.mTitle.textContent = it.outName;
      const pct = it.origSize > 0 ? ((it.origSize - it.outSize) / it.origSize) * 100 : 0;
      els.mStats.textContent = `${fmtBytes(it.origSize)} → ${fmtBytes(it.outSize)} (−${pct.toFixed(1)}%) · ${it.details}`;
      els.mBefore.src = it.origUrl; els.mAfter.src = it.outUrl;
      if (it.origWidth && it.origHeight) { els.mBefore.width = it.origWidth; els.mBefore.height = it.origHeight; }
      if (it.outWidth && it.outHeight) { els.mAfter.width = it.outWidth; els.mAfter.height = it.outHeight; }
      els.mTagL.textContent = `Original · ${fmtBytes(it.origSize)}`;
      els.mTagR.textContent = `Compressed · ${fmtBytes(it.outSize)}`;
      setSplit(50); els.modal.hidden = false; els.mStage.focus();
    }
    function closeInspector() { if (els.modal) els.modal.hidden = true; state.modalItemId = null; }
    if (els.mStage) {
      let dragging = false;
      const moveX = (cx) => { const r = els.mStage.getBoundingClientRect(); if (r.width > 0) setSplit(((cx - r.left) / r.width) * 100); };
      els.mStage.addEventListener('pointerdown', (e) => { dragging = true; els.mStage.setPointerCapture(e.pointerId); moveX(e.clientX); });
      els.mStage.addEventListener('pointermove', (e) => { if (dragging) moveX(e.clientX); });
      els.mStage.addEventListener('pointerup', () => { dragging = false; });
      els.mStage.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') { e.preventDefault(); setSplit(state.splitPct - 4); }
        if (e.key === 'ArrowRight') { e.preventDefault(); setSplit(state.splitPct + 4); }
        if (e.key === 'Escape') closeInspector();
      });
      els.mClose.addEventListener('click', closeInspector);
      els.modal.addEventListener('click', (e) => { if (e.target === els.modal) closeInspector(); });
      els.mDl.addEventListener('click', () => {
        const it = state.items.find((x) => x.id === state.modalItemId);
        if (it && it.outUrl) triggerDownload(it.outUrl, it.outName, it.kind, it.engine, false);
      });
    }
    function markSettingsChanged(autoSingle) {
      if (!state.items.length) return;
      if (autoSingle && state.items.length === 1 && state.items[0].kind === 'image') {
        clearTimeout(autoRecompressTimer); autoRecompressTimer = setTimeout(() => recompressAll(), 240);
      } else { state.dirtySettings = true; if (els.reapplyWrap) els.reapplyWrap.hidden = false; }
    }
    els.pick.addEventListener('click', (e) => { e.stopPropagation(); els.input.value = ''; els.input.click(); });
    els.sample.addEventListener('click', (e) => { e.stopPropagation(); generateSampleFile(); });
    els.drop.addEventListener('click', (e) => { if (!e.target.closest('button')) { els.input.value = ''; els.input.click(); } });
    els.drop.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === els.drop) { e.preventDefault(); els.input.value = ''; els.input.click(); } });
    els.input.addEventListener('change', (e) => addFiles(e.target.files));
    ['dragenter', 'dragover'].forEach((n) => els.drop.addEventListener(n, (e) => { e.preventDefault(); els.drop.classList.add('is-over'); }));
    ['dragleave', 'drop'].forEach((n) => els.drop.addEventListener(n, (e) => { e.preventDefault(); els.drop.classList.remove('is-over'); }));
    els.drop.addEventListener('drop', (e) => { if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files); });
    if (pageMode !== 'pdf') {
      document.addEventListener('paste', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        const files = e.clipboardData && e.clipboardData.files;
        if (files && files.length) addFiles(files);
      });
    }
    els.imgModeBtns.forEach((btn) => btn.addEventListener('click', () => {
      const m = btn.getAttribute('data-fc-imgmode'); state.imgMode = m;
      els.imgModeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      if (els.qualityWrap) els.qualityWrap.hidden = m !== 'quality';
      if (els.targetWrap) els.targetWrap.hidden = m !== 'target';
      markSettingsChanged(false);
    }));
    if (els.qualityRange) els.qualityRange.addEventListener('input', () => {
      state.quality = Number(els.qualityRange.value);
      els.qualityVal.textContent = `${state.quality}% · ${qualityTierLabel(state.quality)}`;
      markSettingsChanged(true);
    });
    if (els.targetInput) els.targetInput.addEventListener('input', () => {
      state.targetKb = Math.max(15, Number(els.targetInput.value) || 250);
      els.targetChips.forEach((c) => c.classList.toggle('is-active', Number(c.getAttribute('data-fc-tchip')) === state.targetKb));
      markSettingsChanged(false);
    });
    els.targetChips.forEach((chip) => chip.addEventListener('click', () => {
      const kb = Number(chip.getAttribute('data-fc-tchip')); state.targetKb = kb;
      if (els.targetInput) els.targetInput.value = String(kb);
      els.targetChips.forEach((c) => c.classList.toggle('is-active', c === chip));
      markSettingsChanged(true);
    }));
    if (els.formatSelect) els.formatSelect.addEventListener('change', () => { state.outputFormat = els.formatSelect.value; markSettingsChanged(true); });
    if (els.maxDimSelect) els.maxDimSelect.addEventListener('change', () => { state.maxDimension = Number(els.maxDimSelect.value) || 0; markSettingsChanged(true); });
    els.pdfModeBtns.forEach((btn) => btn.addEventListener('click', () => {
      const m = btn.getAttribute('data-fc-pdfmode'); state.pdfMode = m;
      els.pdfModeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      if (els.pdfPresetWrap) els.pdfPresetWrap.hidden = m !== 'preset';
      if (els.pdfTargetWrap) els.pdfTargetWrap.hidden = m !== 'target';
      if (els.pdfNote) els.pdfNote.hidden = m !== 'preset';
      markSettingsChanged(false);
    }));
    if (els.pdfTargetInput) els.pdfTargetInput.addEventListener('input', () => {
      state.pdfTargetKb = Math.max(25, Number(els.pdfTargetInput.value) || 1024);
      els.pdfTargetChips.forEach((c) => c.classList.toggle('is-active', Number(c.getAttribute('data-fc-pdftchip')) === state.pdfTargetKb));
      markSettingsChanged(false);
    });
    els.pdfTargetChips.forEach((chip) => chip.addEventListener('click', () => {
      const kb = Number(chip.getAttribute('data-fc-pdftchip')); state.pdfTargetKb = kb;
      if (els.pdfTargetInput) els.pdfTargetInput.value = String(kb);
      els.pdfTargetChips.forEach((c) => c.classList.toggle('is-active', c === chip));
      markSettingsChanged(false);
    }));
    if (els.pdfScanFb) els.pdfScanFb.addEventListener('change', () => {
      state.pdfAllowScanFallback = !!els.pdfScanFb.checked;
      markSettingsChanged(false);
    });
    els.pdfPresetBtns.forEach((btn) => btn.addEventListener('click', () => {
      const preset = btn.getAttribute('data-fc-pdfpreset'); state.pdfPreset = preset;
      els.pdfPresetBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      if (els.pdfNote) els.pdfNote.textContent = PDF_NOTES[preset] || '';
      markSettingsChanged(false);
    }));
    if (els.offlineBar) {
      const syncNet = () => {
        if (!els.offlineState) return;
        const on = navigator.onLine !== false;
        els.offlineState.textContent = on ? 'Online · Ready to pre-cache' : 'Offline · Running 100% locally';
        els.offlineState.classList.toggle('is-offline', !on);
      };
      syncNet();
      window.addEventListener('online', syncNet);
      window.addEventListener('offline', syncNet);
      if (els.offlineBtn) {
        els.offlineBtn.addEventListener('click', () => {
          els.offlineBtn.disabled = true;
          els.offlineBtn.textContent = 'Caching WASM codecs…';
          if (els.offlineNote) els.offlineNote.textContent = 'Downloading open-source WebAssembly codecs into local browser cache…';
          const w = state.worker || createWorker();
          w.postMessage({ type: 'warmup', id: 0 });
        });
      }
    }
    // Apply page-level preset attributes from .tool-mount (enables dedicated task landing pages)
    (function applyInitPreset() {
      const im = root.getAttribute('data-fc-init-imgmode');
      const iq = Number(root.getAttribute('data-fc-init-quality')) || 0;
      const it = Number(root.getAttribute('data-fc-init-target')) || 0;
      const pm = root.getAttribute('data-fc-init-pdfmode');
      const pt = Number(root.getAttribute('data-fc-init-pdftarget')) || 0;
      const pp = root.getAttribute('data-fc-init-pdfpreset');
      if (iq >= 15 && iq <= 100 && els.qualityRange) {
        state.quality = iq; els.qualityRange.value = String(iq);
        if (els.qualityVal) els.qualityVal.textContent = `${iq}% · ${qualityTierLabel(iq)}`;
      }
      if (it >= 15 && els.targetInput) {
        state.targetKb = it; els.targetInput.value = String(it);
        els.targetChips.forEach((c) => c.classList.toggle('is-active', Number(c.getAttribute('data-fc-tchip')) === it));
      }
      if (im === 'target' || im === 'quality') {
        state.imgMode = im;
        els.imgModeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-fc-imgmode') === im)));
        if (els.qualityWrap) els.qualityWrap.hidden = im !== 'quality';
        if (els.targetWrap) els.targetWrap.hidden = im !== 'target';
      }
      if (pt >= 25 && els.pdfTargetInput) {
        state.pdfTargetKb = pt; els.pdfTargetInput.value = String(pt);
        els.pdfTargetChips.forEach((c) => c.classList.toggle('is-active', Number(c.getAttribute('data-fc-pdftchip')) === pt));
      }
      if (pp && PDF_NOTES[pp]) {
        state.pdfPreset = pp;
        els.pdfPresetBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-fc-pdfpreset') === pp)));
        if (els.pdfNote) els.pdfNote.textContent = PDF_NOTES[pp];
      }
      if (pm === 'target' || pm === 'preset') {
        state.pdfMode = pm;
        els.pdfModeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-fc-pdfmode') === pm)));
        if (els.pdfPresetWrap) els.pdfPresetWrap.hidden = pm !== 'preset';
        if (els.pdfTargetWrap) els.pdfTargetWrap.hidden = pm !== 'target';
        if (els.pdfNote) els.pdfNote.hidden = pm !== 'preset';
      }
      const exOrig = root.getAttribute('data-fc-ex-orig');
      if (exOrig && els.caliper) {
        const exNew = root.getAttribute('data-fc-ex-new') || '';
        const exDelta = root.getAttribute('data-fc-ex-delta') || '';
        const exNote = root.getAttribute('data-fc-ex-note') || '';
        const exFill = root.getAttribute('data-fc-ex-fill') || '25';
        els.caliper.setAttribute('data-fc-ex-orig', exOrig);
        els.caliper.setAttribute('data-fc-ex-new', exNew);
        els.caliper.setAttribute('data-fc-ex-delta', exDelta);
        els.caliper.setAttribute('data-fc-ex-note', exNote);
        els.caliper.setAttribute('data-fc-ex-fill', exFill);
        if (els.origTotal) els.origTotal.textContent = exOrig;
        if (els.newTotal) els.newTotal.textContent = exNew;
        if (els.deltaPct) els.deltaPct.textContent = exDelta;
        if (els.savedText) els.savedText.textContent = exNote;
        if (els.calFill) els.calFill.style.width = `${exFill}%`;
      }
    })();
    if (els.reapplyBtn) els.reapplyBtn.addEventListener('click', recompressAll);
    if (els.cancelBtn) els.cancelBtn.addEventListener('click', cancelRunning);
    if (els.clearBtn) els.clearBtn.addEventListener('click', clearAll);
    if (els.dlAllBtn) els.dlAllBtn.addEventListener('click', downloadAll);
    if (els.noticeClose) els.noticeClose.addEventListener('click', hideNotice);
    window.addEventListener('pagehide', () => {
      if (state.worker) state.worker.terminate();
      if (state.workerBlobUrl) URL.revokeObjectURL(state.workerBlobUrl);
      for (const it of state.items) { if (it.origUrl) URL.revokeObjectURL(it.origUrl); if (it.outUrl) URL.revokeObjectURL(it.outUrl); }
    });
  }
  window.__fcMount = function (root) {
    if (!root || root.dataset.fcMounted === '1') return;
    root.dataset.fcMounted = '1';
    initFileCompressor(root, __FC_WORKER_SRC__);
  };
  if (Array.isArray(window.__fcQueue)) window.__fcQueue.splice(0).forEach(window.__fcMount);
})();
