// Interactive reproducible benchmark runner for /compression-benchmark
// Uses window.__fcCreateWorker() from theme script.js + native canvas.toBlob() baseline.
(function () {
  function fmtBytes(b) {
    if (!b || b <= 0) return '0 B';
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(b < 10240 ? 2 : 1) + ' KB';
    return (b / (1024 * 1024)).toFixed(2) + ' MB';
  }
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function drawPhotoCanvas(w, h) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var ctx = c.getContext('2d');
    var rand = mulberry32(20261126);
    var sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    sky.addColorStop(0, '#0f2547'); sky.addColorStop(0.55, '#2563eb'); sky.addColorStop(1, '#93c5fd');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h * 0.62);
    var sea = ctx.createLinearGradient(0, h * 0.62, 0, h);
    sea.addColorStop(0, '#0f766e'); sea.addColorStop(0.6, '#134e4a'); sea.addColorStop(1, '#091a1c');
    ctx.fillStyle = sea; ctx.fillRect(0, h * 0.62, w, h * 0.38);
    // Mountain ridges
    for (var layer = 0; layer < 4; layer++) {
      ctx.beginPath();
      var baseY = h * (0.44 + layer * 0.055);
      ctx.moveTo(0, h * 0.65);
      for (var x = 0; x <= w; x += 24) {
        var n = Math.sin(x * 0.0045 * (layer + 1) + layer * 1.9) * (64 - layer * 12)
              + Math.cos(x * 0.013 + layer * 2.7) * (24 - layer * 4)
              + (rand() - 0.5) * 14;
        ctx.lineTo(x, baseY + n);
      }
      ctx.lineTo(w, h * 0.65); ctx.closePath();
      var tones = ['#1e3a5f', '#1b4332', '#14532d', '#0f2d24'];
      ctx.fillStyle = tones[layer]; ctx.fill();
    }
    // Natural bokeh / foliage / water specular texture
    for (var i = 0; i < 650; i++) {
      var px = rand() * w, py = rand() * h;
      var r = 2 + rand() * 18;
      var hue = py < h * 0.6 ? (195 + rand() * 35) : (155 + rand() * 45);
      var lum = 24 + rand() * 58;
      ctx.fillStyle = 'hsla(' + hue.toFixed(0) + ',42%,' + lum.toFixed(0) + '%,' + (0.08 + rand() * 0.24).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    }
    // Fine photographic grain
    var img = ctx.getImageData(0, 0, w, h);
    var d = img.data;
    for (var k = 0; k < d.length; k += 4) {
      var g = ((rand() - 0.5) * 14) | 0;
      d[k] = Math.max(0, Math.min(255, d[k] + g));
      d[k + 1] = Math.max(0, Math.min(255, d[k + 1] + g));
      d[k + 2] = Math.max(0, Math.min(255, d[k + 2] + g));
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }
  function drawUiCanvas(w, h) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var ctx = c.getContext('2d');
    var rand = mulberry32(99110022);
    ctx.clearRect(0, 0, w, h);
    // Rounded window with real alpha corners
    function rrect(x, y, rw, rh, rad) {
      ctx.beginPath();
      ctx.moveTo(x + rad, y); ctx.arcTo(x + rw, y, x + rw, y + rh, rad);
      ctx.arcTo(x + rw, y + rh, x, y + rh, rad); ctx.arcTo(x, y + rh, x, y, rad);
      ctx.arcTo(x, y, x + rw, y, rad); ctx.closePath();
    }
    rrect(24, 24, w - 48, h - 48, 32); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.strokeStyle = 'rgba(10,10,10,0.08)'; ctx.lineWidth = 2; ctx.stroke();
    // Sidebar
    rrect(44, 44, 270, h - 88, 22); ctx.fillStyle = '#f5f5f7'; ctx.fill();
    ctx.fillStyle = '#0a0a0a'; ctx.font = '700 28px Inter, system-ui, sans-serif';
    ctx.fillText('Analytics Workbench', 72, 108);
    for (var s = 0; s < 6; s++) {
      rrect(68, 146 + s * 62, 222, 46, 12);
      ctx.fillStyle = s === 0 ? '#0a0a0a' : '#ffffff'; ctx.fill();
      ctx.fillStyle = s === 0 ? '#ffffff' : '#3f3f46';
      ctx.font = '600 18px Inter, system-ui, sans-serif';
      ctx.fillText(['Overview', 'Compression', 'Bandwidth', 'Codecs', 'Privacy', 'Exports'][s], 90, 175 + s * 62);
    }
    // Header + KPI cards
    ctx.fillStyle = '#0a0a0a'; ctx.font = '700 40px Inter, system-ui, sans-serif';
    ctx.fillText('Client-Side Payload Metrics', 356, 114);
    var kpis = [['12.4 MB', 'Original PDF'], ['3.1 MB', 'Compressed'], ['75.0%', 'Saved locally'], ['0 B', 'Uploaded']];
    for (var k = 0; k < 4; k++) {
      var kx = 356 + k * 292;
      rrect(kx, 152, 272, 134, 20); ctx.fillStyle = '#f5f5f7'; ctx.fill();
      ctx.fillStyle = k === 2 ? '#14b8a6' : (k === 1 ? '#2563eb' : '#0a0a0a');
      ctx.font = '700 42px Inter, system-ui, sans-serif'; ctx.fillText(kpis[k][0], kx + 24, 222);
      ctx.fillStyle = '#5c5c66'; ctx.font = '500 18px Inter, system-ui, sans-serif'; ctx.fillText(kpis[k][1], kx + 24, 258);
    }
    // Sparkline chart panel
    rrect(356, 316, 1148, 370, 22); ctx.fillStyle = '#f5f5f7'; ctx.fill();
    for (var gl = 0; gl < 5; gl++) {
      ctx.strokeStyle = 'rgba(10,10,10,0.06)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(396, 376 + gl * 62); ctx.lineTo(1464, 376 + gl * 62); ctx.stroke();
    }
    ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 5; ctx.beginPath();
    for (var p = 0; p < 28; p++) {
      var cx = 396 + p * 39.5;
      var cy = 620 - (60 + Math.sin(p * 0.42) * 85 + rand() * 68);
      if (p === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    }
    ctx.stroke();
    // Table rows
    rrect(356, 714, 1148, 296, 22); ctx.fillStyle = '#f5f5f7'; ctx.fill();
    for (var row = 0; row < 4; row++) {
      rrect(376, 736 + row * 64, 1108, 52, 12); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.fillStyle = '#0a0a0a'; ctx.font = '600 18px Inter, system-ui, sans-serif';
      ctx.fillText('asset-' + (row + 1) + '.png  ·  MozJPEG / ImageQuant + OxiPNG  ·  PSNR > 40 dB', 402, 769 + row * 64);
    }
    return c;
  }
  async function generateCorpus() {
    var photoC = drawPhotoCanvas(1600, 1066);
    var uiC = drawUiCanvas(1600, 1066);
    var photoJpgBlob = await new Promise(function (r) { photoC.toBlob(r, 'image/jpeg', 0.96); });
    var uiPngBlob = await new Promise(function (r) { uiC.toBlob(r, 'image/png'); });
    var photoBytes = new Uint8Array(await photoJpgBlob.arrayBuffer());
    var uiBytes = new Uint8Array(await uiPngBlob.arrayBuffer());
    // Build a realistic 4-page PDF with selectable text, 2 photos, 1 lossless PNG slide, and a duplicated logo repeated on all 4 pages
    var logoC = document.createElement('canvas'); logoC.width = 480; logoC.height = 120;
    var lctx = logoC.getContext('2d');
    lctx.fillStyle = '#0a0a0a'; lctx.fillRect(0, 0, 480, 120);
    lctx.fillStyle = '#ffffff'; lctx.font = '700 42px Inter, system-ui, sans-serif';
    lctx.fillText('FILECOMPRESSOR', 44, 74);
    var logoPng = new Uint8Array(await (await new Promise(function (r) { logoC.toBlob(r, 'image/png'); })).arrayBuffer());
    var photo2C = drawPhotoCanvas(1400, 933);
    var photo2Jpg = new Uint8Array(await (await new Promise(function (r) { photo2C.toBlob(r, 'image/jpeg', 0.95); })).arrayBuffer());
    var pdfLib = await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
    var PDFDocument = pdfLib.PDFDocument, StandardFonts = pdfLib.StandardFonts;
    var doc = await PDFDocument.create();
    var font = await doc.embedFont(StandardFonts.Helvetica);
    var fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
    var img1 = await doc.embedJpg(photoBytes);
    var img2 = await doc.embedJpg(photo2Jpg);
    var slidePng = await doc.embedPng(uiBytes);
    for (var pg = 0; pg < 4; pg++) {
      var page = doc.addPage([612, 792]);
      // Intentionally embed duplicate logo object on each page (common Canva/PowerPoint bloat)
      var dupLogo = await doc.embedPng(logoPng);
      page.drawImage(dupLogo, { x: 42, y: 726, width: 160, height: 40 });
      page.drawText('Benchmark Report Page ' + (pg + 1) + ' — Selectable Vector Text Verification', { x: 42, y: 696, size: 15, font: fontBold });
      page.drawText('Every line of vector text on this page must remain searchable and selectable after non-raster PDF compression.', { x: 42, y: 676, size: 10, font: font });
      if (pg === 0) page.drawImage(img1, { x: 42, y: 310, width: 528, height: 352 });
      else if (pg === 1) page.drawImage(slidePng, { x: 42, y: 310, width: 528, height: 352 });
      else if (pg === 2) page.drawImage(img2, { x: 42, y: 310, width: 528, height: 352 });
      else {
        page.drawImage(img1, { x: 42, y: 450, width: 255, height: 170 });
        page.drawImage(img2, { x: 315, y: 450, width: 255, height: 170 });
      }
      page.drawText('Corpus ID: fc-bench-v1 · Deterministic seeded test document · Zero copyrighted material.', { x: 42, y: 46, size: 9, font: font });
    }
    var pdfBytes = await doc.save({ useObjectStreams: false });
    return {
      photo: { name: 'bench-photo-1600x1066.jpg', mime: 'image/jpeg', bytes: photoBytes, canvas: photoC },
      ui: { name: 'bench-ui-1600x1066.png', mime: 'image/png', bytes: uiBytes, canvas: uiC },
      pdf: { name: 'bench-report-4pages.pdf', mime: 'application/pdf', bytes: new Uint8Array(pdfBytes) },
    };
  }
  async function runNativeCanvas(canvas, origBytes, mime, quality) {
    var t0 = performance.now();
    var blob = await new Promise(function (r) { canvas.toBlob(r, mime, quality); });
    var outBytes = new Uint8Array(await blob.arrayBuffer());
    var ms = Math.round(performance.now() - t0);
    // Compute PSNR quickly on 2d canvas
    var ctxA = canvas.getContext('2d', { willReadFrequently: true });
    var aData = ctxA.getImageData(0, 0, canvas.width, canvas.height).data;
    var bmp = await createImageBitmap(blob);
    var c2 = document.createElement('canvas'); c2.width = canvas.width; c2.height = canvas.height;
    var ctxB = c2.getContext('2d', { willReadFrequently: true }); ctxB.drawImage(bmp, 0, 0); bmp.close();
    var bData = ctxB.getImageData(0, 0, canvas.width, canvas.height).data;
    var total = canvas.width * canvas.height, stride = Math.max(1, Math.floor(total / 16000)), mse = 0, cnt = 0;
    for (var p = 0; p < total; p += stride) {
      var idx = p * 4, dr = aData[idx] - bData[idx], dg = aData[idx + 1] - bData[idx + 1], db = aData[idx + 2] - bData[idx + 2];
      mse += (dr * dr + dg * dg + db * db) / 3; cnt++;
    }
    mse /= Math.max(1, cnt);
    var psnr = mse < 0.0001 ? 99.9 : Math.round((10 * Math.log10((255 * 255) / mse)) * 10) / 10;
    return { originalSize: origBytes.length, compressedSize: outBytes.length, psnr: psnr, ms: ms };
  }
  function runWorkerJob(worker, job) {
    return new Promise(function (resolve, reject) {
      var t0 = performance.now();
      var onMsg = function (ev) {
        var d = ev.data;
        if (!d || d.id !== job.id) return;
        if (d.type === 'done') { worker.removeEventListener('message', onMsg); resolve({ res: d.result, ms: Math.round(performance.now() - t0) }); }
        else if (d.type === 'error') { worker.removeEventListener('message', onMsg); reject(new Error(d.message)); }
      };
      worker.addEventListener('message', onMsg);
      var copy = job.bytes.slice();
      worker.postMessage({ type: 'compress', id: job.id, buffer: copy.buffer, name: job.name, mime: job.mime, kind: job.kind, opts: job.opts }, [copy.buffer]);
    });
  }
  async function mountBenchmark(root) {
    var runBtn = root.querySelector('[data-bm-run]');
    var dlBtn = root.querySelector('[data-bm-dl]');
    var statusEl = root.querySelector('[data-bm-status]');
    var tbody = root.querySelector('[data-bm-tbody]');
    var summaryEl = root.querySelector('[data-bm-summary]');
    if (!runBtn || !tbody) return;
    var cachedCorpus = null;
    async function ensureCorpus() {
      if (!cachedCorpus) {
        statusEl.textContent = 'Generating deterministic 3-file test corpus in browser memory…';
        cachedCorpus = await generateCorpus();
      }
      return cachedCorpus;
    }
    dlBtn.addEventListener('click', async function () {
      dlBtn.disabled = true;
      var orig = dlBtn.textContent; dlBtn.textContent = 'Packaging corpus (.zip)…';
      try {
        var corp = await ensureCorpus();
        var fflate = await import('https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js');
        var readme = new TextEncoder().encode(
          'FileCompressor.dev Open Benchmark Corpus (v1)\n' +
          '==============================================\n' +
          'Files:\n' +
          '1. bench-photo-1600x1066.jpg (' + fmtBytes(corp.photo.bytes.length) + ') - Photographic gradient & fine noise test\n' +
          '2. bench-ui-1600x1066.png (' + fmtBytes(corp.ui.bytes.length) + ') - Crisp UI typography + alpha transparency test\n' +
          '3. bench-report-4pages.pdf (' + fmtBytes(corp.pdf.bytes.length) + ') - 4-page PDF with vector text, photos, PNG slide & duplicated logo\n\n' +
          'Reproduce independently by testing these exact files on https://filecompressor.dev/ or any third-party compressor.\n'
        );
        var zip = fflate.zipSync({
          'bench-photo-1600x1066.jpg': [corp.photo.bytes, { level: 0 }],
          'bench-ui-1600x1066.png': [corp.ui.bytes, { level: 0 }],
          'bench-report-4pages.pdf': [corp.pdf.bytes, { level: 0 }],
          'README.txt': [readme, { level: 9 }],
        });
        var url = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
        var a = document.createElement('a'); a.href = url; a.download = 'filecompressor-benchmark-corpus-v1.zip';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
        statusEl.textContent = 'Downloaded 3-file benchmark corpus (.zip) — zero bytes uploaded.';
      } catch (err) {
        statusEl.textContent = 'Could not package corpus: ' + (err && err.message ? err.message : 'unknown error');
      } finally {
        dlBtn.disabled = false; dlBtn.textContent = orig;
      }
    });
    runBtn.addEventListener('click', async function () {
      if (typeof window.__fcCreateWorker !== 'function') { statusEl.textContent = 'Compression engine still initializing…'; return; }
      runBtn.disabled = true; dlBtn.disabled = true;
      var origLabel = runBtn.textContent; runBtn.textContent = 'Running live benchmark…';
      tbody.innerHTML = '';
      var results = [];
      var worker = window.__fcCreateWorker();
      try {
        var corp = await ensureCorpus();
        var tasks = [
          { label: 'Photo JPEG (1600×1066)', mode: 'Native Canvas JPEG (Q76 baseline)', kind: 'native', canvas: corp.photo.canvas, bytes: corp.photo.bytes, mime: 'image/jpeg', q: 0.76 },
          { label: 'Photo JPEG (1600×1066)', mode: 'FileCompressor · MozJPEG WASM (Q76)', kind: 'image', name: corp.photo.name, mime: corp.photo.mime, bytes: corp.photo.bytes, opts: { quality: 76, outputFormat: 'image/jpeg' } },
          { label: 'Photo JPEG (1600×1066)', mode: 'FileCompressor · libwebp WASM (Q76 Sharp YUV)', kind: 'image', name: corp.photo.name, mime: corp.photo.mime, bytes: corp.photo.bytes, opts: { quality: 76, outputFormat: 'image/webp' } },
          { label: 'UI Screenshot PNG (1600×1066)', mode: 'Native Canvas PNG (baseline)', kind: 'native', canvas: corp.ui.canvas, bytes: corp.ui.bytes, mime: 'image/png', q: 1 },
          { label: 'UI Screenshot PNG (1600×1066)', mode: 'FileCompressor · ImageQuant + OxiPNG (Q76)', kind: 'image', name: corp.ui.name, mime: corp.ui.mime, bytes: corp.ui.bytes, opts: { quality: 76, outputFormat: 'image/png' } },
          { label: 'UI Screenshot PNG (1600×1066)', mode: 'FileCompressor · OxiPNG Lossless (Q100)', kind: 'image', name: corp.ui.name, mime: corp.ui.mime, bytes: corp.ui.bytes, opts: { quality: 100, outputFormat: 'image/png' } },
          { label: 'UI Screenshot PNG (1600×1066)', mode: 'FileCompressor · libwebp WASM (Q76)', kind: 'image', name: corp.ui.name, mime: corp.ui.mime, bytes: corp.ui.bytes, opts: { quality: 76, outputFormat: 'image/webp' } },
          { label: '4-Page Report PDF', mode: 'FileCompressor · PDF Lossless Structure', kind: 'pdf', name: corp.pdf.name, mime: corp.pdf.mime, bytes: corp.pdf.bytes, opts: { pdfMode: 'preset', pdfPreset: 'lossless' } },
          { label: '4-Page Report PDF', mode: 'FileCompressor · PDF Balanced (150 DPI, text kept)', kind: 'pdf', name: corp.pdf.name, mime: corp.pdf.mime, bytes: corp.pdf.bytes, opts: { pdfMode: 'preset', pdfPreset: 'balanced' } },
          { label: '4-Page Report PDF', mode: 'FileCompressor · PDF Strong (105 DPI, text kept)', kind: 'pdf', name: corp.pdf.name, mime: corp.pdf.mime, bytes: corp.pdf.bytes, opts: { pdfMode: 'preset', pdfPreset: 'strong' } },
          { label: '4-Page Report PDF', mode: 'FileCompressor · PDF Target Size (≤ 250 KB, text kept)', kind: 'pdf', name: corp.pdf.name, mime: corp.pdf.mime, bytes: corp.pdf.bytes, opts: { pdfMode: 'target', pdfTargetBytes: 250 * 1024, pdfAllowScanFallback: false } },
        ];
        for (var i = 0; i < tasks.length; i++) {
          var t = tasks[i];
          statusEl.textContent = 'Running (' + (i + 1) + '/' + tasks.length + '): ' + t.mode + '…';
          var rec;
          if (t.kind === 'native') {
            var nr = await runNativeCanvas(t.canvas, t.bytes, t.mime, t.q);
            rec = { asset: t.label, mode: t.mode, orig: nr.originalSize, out: nr.compressedSize, psnr: nr.psnr, ms: nr.ms, note: 'Browser built-in' };
          } else {
            var wr = await runWorkerJob(worker, { id: 100 + i, kind: t.kind, name: t.name, mime: t.mime, bytes: t.bytes, opts: t.opts });
            rec = { asset: t.label, mode: t.mode, orig: wr.res.originalSize, out: wr.res.compressedSize, psnr: wr.res.psnr, ms: wr.ms, note: wr.res.details || wr.res.engine };
          }
          results.push(rec);
          var pct = rec.orig > 0 ? ((rec.orig - rec.out) / rec.orig) * 100 : 0;
          var tr = document.createElement('tr');
          var td1 = document.createElement('td'); td1.textContent = rec.asset;
          var td2 = document.createElement('td'); td2.textContent = rec.mode;
          var td3 = document.createElement('td'); td3.className = 'num-cell'; td3.textContent = fmtBytes(rec.orig) + ' → ' + fmtBytes(rec.out);
          var td4 = document.createElement('td'); td4.className = 'num-cell'; td4.textContent = (pct >= 0 ? '−' : '+') + Math.abs(pct).toFixed(1) + '%';
          var td5 = document.createElement('td'); td5.className = 'num-cell'; td5.textContent = rec.psnr ? (rec.psnr >= 99 ? 'Lossless' : rec.psnr + ' dB') : 'Text kept';
          var td6 = document.createElement('td'); td6.className = 'num-cell'; td6.textContent = rec.ms + ' ms';
          tr.append(td1, td2, td3, td4, td5, td6);
          tbody.appendChild(tr);
        }
        window.__fcLastBenchmark = results;
        statusEl.textContent = 'Completed all ' + tasks.length + ' local runs on your device · 0 bytes uploaded.';
        if (summaryEl) {
          summaryEl.hidden = false;
          summaryEl.textContent = 'Live run complete (' + navigator.userAgent.slice(0, 48) + '…) — all ' + tasks.length + ' tests executed locally in WebAssembly with 0 file uploads.';
        }
      } catch (err) {
        statusEl.textContent = 'Benchmark error: ' + (err && err.message ? err.message : 'failed');
      } finally {
        worker.terminate();
        runBtn.disabled = false; dlBtn.disabled = false; runBtn.textContent = origLabel;
      }
    });
  }
  mountBenchmark(root);
})();
