// Upgraded reproducible benchmark runner (fc-bench-v2, 6 real-world files, 15 passes) for /compression-benchmark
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
    for (var i = 0; i < 650; i++) {
      var px = rand() * w, py = rand() * h, r = 2 + rand() * 18;
      var hue = py < h * 0.6 ? (195 + rand() * 35) : (155 + rand() * 45);
      var lum = 24 + rand() * 58;
      ctx.fillStyle = 'hsla(' + hue.toFixed(0) + ',42%,' + lum.toFixed(0) + '%,' + (0.08 + rand() * 0.24).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    }
    var img = ctx.getImageData(0, 0, w, h), d = img.data;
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
    function rrect(x, y, rw, rh, rad) {
      ctx.beginPath();
      ctx.moveTo(x + rad, y); ctx.arcTo(x + rw, y, x + rw, y + rh, rad);
      ctx.arcTo(x + rw, y + rh, x, y + rh, rad); ctx.arcTo(x, y + rh, x, y, rad);
      ctx.arcTo(x, y, x + rw, y, rad); ctx.closePath();
    }
    rrect(24, 24, w - 48, h - 48, 32); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.strokeStyle = 'rgba(10,10,10,0.08)'; ctx.lineWidth = 2; ctx.stroke();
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
    rrect(356, 316, 1148, 370, 22); ctx.fillStyle = '#f5f5f7'; ctx.fill();
    for (var gl = 0; gl < 5; gl++) {
      ctx.strokeStyle = 'rgba(10,10,10,0.06)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(396, 376 + gl * 62); ctx.lineTo(1464, 376 + gl * 62); ctx.stroke();
    }
    ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 5; ctx.beginPath();
    for (var p = 0; p < 28; p++) {
      var cx = 396 + p * 39.5, cy = 620 - (60 + Math.sin(p * 0.42) * 85 + rand() * 68);
      if (p === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    }
    ctx.stroke();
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
    var alreadyCompBlob = await new Promise(function (r) { photoC.toBlob(r, 'image/jpeg', 0.52); });
    var uiPngBlob = await new Promise(function (r) { uiC.toBlob(r, 'image/png'); });
    var photoBytes = new Uint8Array(await photoJpgBlob.arrayBuffer());
    var alreadyCompBytes = new Uint8Array(await alreadyCompBlob.arrayBuffer());
    var uiBytes = new Uint8Array(await uiPngBlob.arrayBuffer());

    var logoC = document.createElement('canvas'); logoC.width = 480; logoC.height = 120;
    var lctx = logoC.getContext('2d');
    lctx.fillStyle = '#0a0a0a'; lctx.fillRect(0, 0, 480, 120);
    lctx.fillStyle = '#ffffff'; lctx.font = '700 42px Inter, system-ui, sans-serif';
    lctx.fillText('FILECOMPRESSOR', 44, 74);
    var logoPng = new Uint8Array(await (await new Promise(function (r) { logoC.toBlob(r, 'image/png'); })).arrayBuffer());
    var photo2C = drawPhotoCanvas(1400, 933);
    var photo2Jpg = new Uint8Array(await (await new Promise(function (r) { photo2C.toBlob(r, 'image/jpeg', 0.95); })).arrayBuffer());

    var pdfLib = await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
    var fflate = await import('https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js');
    var PDFDocument = pdfLib.PDFDocument, StandardFonts = pdfLib.StandardFonts;

    // 4-page multi-image PDF
    var doc = await PDFDocument.create();
    var font = await doc.embedFont(StandardFonts.Helvetica);
    var fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
    var img1 = await doc.embedJpg(photoBytes);
    var img2 = await doc.embedJpg(photo2Jpg);
    var slidePng = await doc.embedPng(uiBytes);
    for (var pg = 0; pg < 4; pg++) {
      var page = doc.addPage([612, 792]);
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
      page.drawText('Corpus ID: fc-bench-v2 · Deterministic seeded test document · Zero copyrighted material.', { x: 42, y: 46, size: 9, font: font });
    }
    var pdfBytes = new Uint8Array(await doc.save({ useObjectStreams: false }));

    // 3-page pure text PDF (honest text-only baseline)
    var textDoc = await PDFDocument.create();
    var tFont = await textDoc.embedFont(StandardFonts.Helvetica);
    var tBold = await textDoc.embedFont(StandardFonts.HelveticaBold);
    for (var tp = 0; tp < 3; tp++) {
      var tPage = textDoc.addPage([612, 792]);
      tPage.drawText('Pure Vector Contract Page ' + (tp + 1) + ' — Zero Raster Images', { x: 48, y: 740, size: 14, font: tBold });
      for (var ln = 0; ln < 24; ln++) {
        tPage.drawText('Clause ' + (tp * 24 + ln + 1) + ': Pure vector text streams inside PDF documents are already compact; lossless object streams yield modest savings.', { x: 48, y: 706 - ln * 24, size: 9.5, font: tFont });
      }
    }
    var textPdfBytes = new Uint8Array(await textDoc.save({ useObjectStreams: false }));

    // 3-slide native PowerPoint (.pptx) deck with embedded photo + UI screenshot
    var enc = function (s) { return new TextEncoder().encode(s); };
    var pptxBytes = fflate.zipSync({
      '[Content_Types].xml': [enc('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/></Types>'), { level: 6 }],
      '_rels/.rels': [enc('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>'), { level: 6 }],
      'ppt/presentation.xml': [enc('<?xml version="1.0" encoding="UTF-8"?><p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:sldIdLst><p:sldId id="256"/><p:sldId id="257"/><p:sldId id="258"/></p:sldIdLst></p:presentation>'), { level: 6 }],
      'ppt/slides/slide1.xml': [enc('<?xml version="1.0"?><p:sld><p:cSld>Slide 1 Photo</p:cSld></p:sld>'), { level: 6 }],
      'ppt/slides/slide2.xml': [enc('<?xml version="1.0"?><p:sld><p:cSld>Slide 2 UI Chart</p:cSld></p:sld>'), { level: 6 }],
      'ppt/slides/slide3.xml': [enc('<?xml version="1.0"?><p:sld><p:cSld>Slide 3 Summary</p:cSld></p:sld>'), { level: 6 }],
      'ppt/media/image1.jpg': [photoBytes, { level: 0 }],
      'ppt/media/image2.png': [uiBytes, { level: 0 }],
      'ppt/media/image3.jpg': [photo2Jpg, { level: 0 }],
    });

    return {
      photo: { name: 'bench-photo-1600x1066.jpg', mime: 'image/jpeg', bytes: photoBytes, canvas: photoC },
      alreadyComp: { name: 'bench-already-compressed.jpg', mime: 'image/jpeg', bytes: alreadyCompBytes },
      ui: { name: 'bench-ui-1600x1066.png', mime: 'image/png', bytes: uiBytes, canvas: uiC },
      pdf: { name: 'bench-report-4pages.pdf', mime: 'application/pdf', bytes: pdfBytes },
      textPdf: { name: 'bench-text-only-3pages.pdf', mime: 'application/pdf', bytes: textPdfBytes },
      pptx: { name: 'bench-deck-3slides.pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', bytes: pptxBytes },
    };
  }
  async function runNativeCanvas(canvas, origBytes, mime, quality) {
    var t0 = performance.now();
    var blob = await new Promise(function (r) { canvas.toBlob(r, mime, quality); });
    var outBytes = new Uint8Array(await blob.arrayBuffer());
    var ms = Math.round(performance.now() - t0);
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
  var runBtn = root.querySelector('[data-bm-run]');
  var dlBtn = root.querySelector('[data-bm-dl]');
  var statusEl = root.querySelector('[data-bm-status]');
  var tbody = root.querySelector('[data-bm-tbody]');
  var summaryEl = root.querySelector('[data-bm-summary]');
  if (!runBtn || !tbody) return;
  var cachedCorpus = null;
  async function ensureCorpus() {
    if (!cachedCorpus) {
      statusEl.textContent = 'Generating deterministic 6-file test corpus (fc-bench-v2) in browser memory…';
      cachedCorpus = await generateCorpus();
    }
    return cachedCorpus;
  }
  dlBtn.addEventListener('click', async function () {
    dlBtn.disabled = true;
    var orig = dlBtn.textContent; dlBtn.textContent = 'Packaging 6-file corpus (.zip)…';
    try {
      var corp = await ensureCorpus();
      var fflate = await import('https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js');
      var readme = new TextEncoder().encode(
        'FileCompressor.dev Open Benchmark Corpus (fc-bench-v2)\n' +
        '======================================================\n' +
        '1. bench-photo-1600x1066.jpg (' + fmtBytes(corp.photo.bytes.length) + ') - High-res photo JPEG (Q96)\n' +
        '2. bench-already-compressed.jpg (' + fmtBytes(corp.alreadyComp.bytes.length) + ') - Already-compressed JPEG (tests no-bloat guard)\n' +
        '3. bench-ui-1600x1066.png (' + fmtBytes(corp.ui.bytes.length) + ') - Crisp UI screenshot with alpha transparency\n' +
        '4. bench-report-4pages.pdf (' + fmtBytes(corp.pdf.bytes.length) + ') - 4-page PDF with vector text, photos, PNG slide & duplicated logo\n' +
        '5. bench-text-only-3pages.pdf (' + fmtBytes(corp.textPdf.bytes.length) + ') - Pure vector text PDF (honest modest savings test)\n' +
        '6. bench-deck-3slides.pptx (' + fmtBytes(corp.pptx.bytes.length) + ') - Native PowerPoint .pptx deck with embedded media\n\n' +
        'Reproduce independently on https://filecompressor.dev/compression-benchmark or compare at matched PSNR/SSIM on Squoosh, TinyPNG, iLovePDF, Smallpdf, PDF24, or Adobe.\n'
      );
      var zip = fflate.zipSync({
        'bench-photo-1600x1066.jpg': [corp.photo.bytes, { level: 0 }],
        'bench-already-compressed.jpg': [corp.alreadyComp.bytes, { level: 0 }],
        'bench-ui-1600x1066.png': [corp.ui.bytes, { level: 0 }],
        'bench-report-4pages.pdf': [corp.pdf.bytes, { level: 0 }],
        'bench-text-only-3pages.pdf': [corp.textPdf.bytes, { level: 0 }],
        'bench-deck-3slides.pptx': [corp.pptx.bytes, { level: 0 }],
        'README.txt': [readme, { level: 9 }],
      });
      var url = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
      var a = document.createElement('a'); a.href = url; a.download = 'filecompressor-benchmark-corpus-v2.zip';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
      statusEl.textContent = 'Downloaded 6-file benchmark corpus (.zip) — zero bytes uploaded.';
    } catch (err) {
      statusEl.textContent = 'Could not package corpus: ' + (err && err.message ? err.message : 'unknown error');
    } finally {
      dlBtn.disabled = false; dlBtn.textContent = orig;
    }
  });
  runBtn.addEventListener('click', async function () {
    if (typeof window.__fcCreateWorker !== 'function') { statusEl.textContent = 'Compression engine still initializing…'; return; }
    runBtn.disabled = true; dlBtn.disabled = true;
    var origLabel = runBtn.textContent; runBtn.textContent = 'Running 15-pass benchmark…';
    tbody.innerHTML = '';
    var worker = window.__fcCreateWorker();
    try {
      var corp = await ensureCorpus();
      var tasks = [
        { label: 'Photo JPEG (1600×1066)', mode: 'Native Canvas JPEG (Q76 baseline)', kind: 'native', canvas: corp.photo.canvas, bytes: corp.photo.bytes, mime: 'image/jpeg', q: 0.76 },
        { label: 'Photo JPEG (1600×1066)', mode: 'FileCompressor · MozJPEG WASM (Q76)', kind: 'image', name: corp.photo.name, mime: corp.photo.mime, bytes: corp.photo.bytes, opts: { quality: 76, outputFormat: 'image/jpeg' } },
        { label: 'Photo JPEG (1600×1066)', mode: 'FileCompressor · libwebp WASM (Q76 Sharp YUV)', kind: 'image', name: corp.photo.name, mime: corp.photo.mime, bytes: corp.photo.bytes, opts: { quality: 76, outputFormat: 'image/webp' } },
        { label: 'Already-Compressed JPEG', mode: 'FileCompressor · MozJPEG (Q82 safety guard)', kind: 'image', name: corp.alreadyComp.name, mime: corp.alreadyComp.mime, bytes: corp.alreadyComp.bytes, opts: { quality: 82, outputFormat: 'image/jpeg' } },
        { label: 'UI Screenshot PNG (1600×1066)', mode: 'Native Canvas PNG (baseline)', kind: 'native', canvas: corp.ui.canvas, bytes: corp.ui.bytes, mime: 'image/png', q: 1 },
        { label: 'UI Screenshot PNG (1600×1066)', mode: 'FileCompressor · ImageQuant + OxiPNG (Q76)', kind: 'image', name: corp.ui.name, mime: corp.ui.mime, bytes: corp.ui.bytes, opts: { quality: 76, outputFormat: 'image/png' } },
        { label: 'UI Screenshot PNG (1600×1066)', mode: 'FileCompressor · OxiPNG Lossless (Q100)', kind: 'image', name: corp.ui.name, mime: corp.ui.mime, bytes: corp.ui.bytes, opts: { quality: 100, outputFormat: 'image/png' } },
        { label: 'UI Screenshot PNG (1600×1066)', mode: 'FileCompressor · libwebp WASM (Q76)', kind: 'image', name: corp.ui.name, mime: corp.ui.mime, bytes: corp.ui.bytes, opts: { quality: 76, outputFormat: 'image/webp' } },
        { label: '4-Page Report PDF', mode: 'FileCompressor · PDF Lossless Structure', kind: 'pdf', name: corp.pdf.name, mime: corp.pdf.mime, bytes: corp.pdf.bytes, opts: { pdfMode: 'preset', pdfPreset: 'lossless' } },
        { label: '4-Page Report PDF', mode: 'FileCompressor · PDF Balanced (150 DPI, text kept)', kind: 'pdf', name: corp.pdf.name, mime: corp.pdf.mime, bytes: corp.pdf.bytes, opts: { pdfMode: 'preset', pdfPreset: 'balanced' } },
        { label: '4-Page Report PDF', mode: 'FileCompressor · PDF Strong (105 DPI, text kept)', kind: 'pdf', name: corp.pdf.name, mime: corp.pdf.mime, bytes: corp.pdf.bytes, opts: { pdfMode: 'preset', pdfPreset: 'strong' } },
        { label: '4-Page Report PDF', mode: 'FileCompressor · PDF Target Size (≤ 250 KB, text kept)', kind: 'pdf', name: corp.pdf.name, mime: corp.pdf.mime, bytes: corp.pdf.bytes, opts: { pdfMode: 'target', pdfTargetBytes: 250 * 1024, pdfAllowScanFallback: false } },
        { label: 'Text-Only 3-Page PDF', mode: 'FileCompressor · PDF Lossless (honest text floor)', kind: 'pdf', name: corp.textPdf.name, mime: corp.textPdf.mime, bytes: corp.textPdf.bytes, opts: { pdfMode: 'preset', pdfPreset: 'lossless' } },
        { label: '3-Slide PowerPoint (.pptx)', mode: 'FileCompressor · Native OOXML Balanced (editable .pptx)', kind: 'office', name: corp.pptx.name, mime: corp.pptx.mime, bytes: corp.pptx.bytes, opts: { officeMode: 'balanced' } },
        { label: '3-Slide PowerPoint (.pptx)', mode: 'FileCompressor · Native OOXML Strong (editable .pptx)', kind: 'office', name: corp.pptx.name, mime: corp.pptx.mime, bytes: corp.pptx.bytes, opts: { officeMode: 'strong' } },
      ];
      var results = [];
      for (var i = 0; i < tasks.length; i++) {
        var t = tasks[i];
        statusEl.textContent = 'Running (' + (i + 1) + '/' + tasks.length + '): ' + t.mode + '…';
        var rec;
        if (t.kind === 'native') {
          var nr = await runNativeCanvas(t.canvas, t.bytes, t.mime, t.q);
          rec = { asset: t.label, mode: t.mode, orig: nr.originalSize, out: nr.compressedSize, psnr: nr.psnr, ms: nr.ms, badge: nr.psnr >= 99 ? 'Lossless' : nr.psnr + ' dB' };
        } else {
          var wr = await runWorkerJob(worker, { id: 200 + i, kind: t.kind, name: t.name, mime: t.mime, bytes: t.bytes, opts: t.opts });
          var badge = t.kind === 'office' ? 'Native .pptx' : (wr.res.keptOriginal ? 'Kept orig' : (wr.res.psnr ? (wr.res.psnr >= 99 ? 'Lossless' : wr.res.psnr + ' dB') : 'Text kept'));
          rec = { asset: t.label, mode: t.mode, orig: wr.res.originalSize, out: wr.res.compressedSize, ms: wr.ms, badge: badge };
        }
        var pct = rec.orig > 0 ? ((rec.orig - rec.out) / rec.orig) * 100 : 0;
        var tr = document.createElement('tr');
        var td1 = document.createElement('td'); td1.textContent = rec.asset;
        var td2 = document.createElement('td'); td2.textContent = rec.mode;
        var td3 = document.createElement('td'); td3.className = 'num-cell'; td3.textContent = fmtBytes(rec.orig) + ' → ' + fmtBytes(rec.out);
        var td4 = document.createElement('td'); td4.className = 'num-cell'; td4.textContent = (pct > 0.05 ? '−' + pct.toFixed(1) : '0.0') + '%';
        var td5 = document.createElement('td'); td5.className = 'num-cell'; td5.textContent = rec.badge;
        var td6 = document.createElement('td'); td6.className = 'num-cell'; td6.textContent = rec.ms + ' ms';
        tr.append(td1, td2, td3, td4, td5, td6);
        results.push(rec);
        tbody.appendChild(tr);
      }
      window.__fcLastBenchmark = results;
      statusEl.textContent = 'Live run complete on your device (' + tasks.length + ' passes across 6 files) · 0 bytes uploaded.';
      if (summaryEl) summaryEl.textContent = 'Measured live in your browser just now (fc-bench-v2) — every pass ran locally in WebAssembly with 0 file bytes uploaded.';
    } catch (err) {
      statusEl.textContent = 'Benchmark error: ' + (err && err.message ? err.message : 'failed');
    } finally {
      worker.terminate();
      runBtn.disabled = false; dlBtn.disabled = false; runBtn.textContent = origLabel;
    }
  });
})();
