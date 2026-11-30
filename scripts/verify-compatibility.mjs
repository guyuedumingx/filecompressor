// Automated Cross-Browser Compatibility Matrix Suite for FileCompressor.dev
// Tests Chromium, Firefox, and WebKit across PDF, JPEG, PNG (alpha), WebP, Batch ZIP, and optionally Office OOXML.
// Run: node test/verify-compatibility.mjs [--url https://filecompressor.dev] [--include-office] [--out docs/browser-compatibility-report.json]
import fs from 'node:fs';
import path from 'node:path';
import * as fflate from 'fflate';
import { chromium, firefox, webkit } from 'playwright';

const BASE_URL = (() => {
  const i = process.argv.indexOf('--url');
  return (i > -1 && process.argv[i + 1]) ? process.argv[i + 1].replace(/\/$/, '') : 'https://filecompressor.dev';
})();
const INCLUDE_OFFICE = process.argv.includes('--include-office');
const REQUESTED_BROWSERS = (() => {
  const i = process.argv.indexOf('--browsers');
  if (i > -1 && process.argv[i + 1]) {
    return process.argv[i + 1].split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  }
  return ['chromium', 'firefox', 'webkit'];
})();
const OUT_PATH = (() => {
  const i = process.argv.indexOf('--out');
  return (i > -1 && process.argv[i + 1])
    ? path.resolve(process.argv[i + 1])
    : path.resolve(import.meta.dirname, '../benchmarks/browser-compatibility-report.json');
})();

async function buildFixtures(tmpDir) {
  // Generate realistic deterministic JPEG, alpha PNG, multi-page PDF, and PPTX/DOCX/XLSX using headless Chromium once
  const proxyServer = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
  const browser = await chromium.launch({ headless: true, ...(proxyServer ? { proxy: { server: proxyServer } } : {}) });
  const page = await browser.newPage();
  await page.setContent('<html><body></body></html>');

  const data = await page.evaluate(async () => {
    function makeCanvas(w, h, fn) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      fn(c.getContext('2d'), w, h);
      return c;
    }
    const photoC = makeCanvas(1200, 800, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#1e3a8a');
      g.addColorStop(1, '#14b8a6');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      const img = ctx.getImageData(0, 0, w, h);
      let s = 424242;
      for (let i = 0; i < img.data.length; i += 4) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        const n = ((s >>> 24) & 31) - 15;
        img.data[i] = Math.max(0, Math.min(255, img.data[i] + n));
        img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + n));
        img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + n));
      }
      ctx.putImageData(img, 0, 0);
    });
    const pngC = makeCanvas(900, 600, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h); // transparent corners
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(40, 40, w - 80, h - 80);
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(70, 70, 300, 120);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('Compatibility Alpha PNG', 90, 260);
    });
    const jpgB64 = photoC.toDataURL('image/jpeg', 0.96).split(',')[1];
    const pngB64 = pngC.toDataURL('image/png').split(',')[1];
    const jpgBin = Uint8Array.from(atob(jpgB64), (ch) => ch.charCodeAt(0));
    const pdfLib = await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
    const { PDFDocument, StandardFonts } = pdfLib;
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const emb = await doc.embedJpg(jpgBin);
    const p1 = doc.addPage([612, 792]);
    p1.drawText('Compat Audit Page 1 Selectable Text', { x: 48, y: 740, size: 14, font });
    p1.drawImage(emb, { x: 48, y: 380, width: 480, height: 320 });
    const p2 = doc.addPage([612, 792]);
    p2.drawText('Compat Audit Page 2 Selectable Text', { x: 48, y: 740, size: 14, font });
    const pdfU8 = await doc.save({ useObjectStreams: false });
    let pdfBinStr = '';
    for (let i = 0; i < pdfU8.length; i += 8192) {
      pdfBinStr += String.fromCharCode(...pdfU8.subarray(i, i + 8192));
    }
    const pdfB64 = btoa(pdfBinStr);
    return { jpgB64, pngB64, pdfB64 };
  });

  await browser.close();

  const jpgBuf = Buffer.from(data.jpgB64, 'base64');
  const pngBuf = Buffer.from(data.pngB64, 'base64');
  const pdfBuf = Buffer.from(data.pdfB64, 'base64');
  const jpgPath = path.join(tmpDir, 'compat-photo.jpg');
  const pngPath = path.join(tmpDir, 'compat-alpha.png');
  const pdfPath = path.join(tmpDir, 'compat-2pages.pdf');
  fs.writeFileSync(jpgPath, jpgBuf);
  fs.writeFileSync(pngPath, pngBuf);
  fs.writeFileSync(pdfPath, pdfBuf);

  // Build synthetic OOXML .pptx, .docx, .xlsx with real embedded JPEG + PNG
  const enc = (s) => new TextEncoder().encode(s);
  const pptxPath = path.join(tmpDir, 'compat-deck.pptx');
  fs.writeFileSync(
    pptxPath,
    Buffer.from(
      fflate.zipSync({
        '[Content_Types].xml': [enc('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"></Types>'), { level: 6 }],
        '_rels/.rels': [enc('<?xml version="1.0"?><Relationships/>'), { level: 6 }],
        'ppt/presentation.xml': [enc('<?xml version="1.0"?><p:presentation/>'), { level: 6 }],
        'ppt/slides/slide1.xml': [enc('<?xml version="1.0"?><p:sld>Slide 1</p:sld>'), { level: 6 }],
        'ppt/media/image1.jpg': [new Uint8Array(jpgBuf), { level: 0 }],
        'ppt/media/image2.png': [new Uint8Array(pngBuf), { level: 0 }],
      })
    )
  );
  const docxPath = path.join(tmpDir, 'compat-report.docx');
  fs.writeFileSync(
    docxPath,
    Buffer.from(
      fflate.zipSync({
        '[Content_Types].xml': [enc('<?xml version="1.0"?><Types/>'), { level: 6 }],
        '_rels/.rels': [enc('<?xml version="1.0"?><Relationships/>'), { level: 6 }],
        'word/document.xml': [enc('<?xml version="1.0"?><w:document><w:body><w:p>Hello Word</w:p></w:body></w:document>'), { level: 6 }],
        'word/media/image1.jpg': [new Uint8Array(jpgBuf), { level: 0 }],
      })
    )
  );
  const xlsxPath = path.join(tmpDir, 'compat-sheet.xlsx');
  fs.writeFileSync(
    xlsxPath,
    Buffer.from(
      fflate.zipSync({
        '[Content_Types].xml': [enc('<?xml version="1.0"?><Types/>'), { level: 6 }],
        '_rels/.rels': [enc('<?xml version="1.0"?><Relationships/>'), { level: 6 }],
        'xl/workbook.xml': [enc('<?xml version="1.0"?><workbook/>'), { level: 6 }],
        'xl/worksheets/sheet1.xml': [enc('<?xml version="1.0"?><worksheet><sheetData/></worksheet>'), { level: 6 }],
        'xl/media/image1.png': [new Uint8Array(pngBuf), { level: 0 }],
      })
    )
  );

  return { jpgPath, pngPath, pdfPath, pptxPath, docxPath, xlsxPath, sizes: { jpg: jpgBuf.length, png: pngBuf.length, pdf: pdfBuf.length } };
}

async function gotoSafe(page, url) {
  for (let a = 0; a < 3; a++) {
    try { await page.goto(url, { waitUntil: 'load', timeout: 45000 }); return; }
    catch (err) { if (a === 2) throw err; await page.waitForTimeout(1200); }
  }
}

async function waitDoneAndDownload(page, expectedCount = 1, clickSelector = '.fc-item .fc-row-acts .btn-primary >> nth=0') {
  await page.waitForFunction(
    (cnt) => {
      const rows = Array.from(document.querySelectorAll('.fc-item'));
      return rows.length >= cnt && rows.every((r) => Boolean(r.querySelector('.fc-row-acts .btn-primary')));
    },
    expectedCount,
    { timeout: 60000 }
  );
  const [dl] = await Promise.all([
    page.waitForEvent('download', { timeout: 30000 }),
    page.click(clickSelector, { timeout: 15000, noWaitAfter: true }),
  ]);
  const p = await dl.path();
  const buf = fs.readFileSync(p);
  return { filename: dl.suggestedFilename(), bytes: buf };
}

async function verifyEngine(name, browserType, fixtures, launchExtra = {}) {
  const proxyServer = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
  const browser = await browserType.launch({ headless: true, ...launchExtra, ...(proxyServer ? { proxy: { server: proxyServer } } : {}) });
  const version = browser.version();
  const res = {
    browser: name,
    platform: process.platform,
    engineVersion: version,
    tested: true,
    checks: {},
  };

  const runCheck = async (key, fn) => {
    const t0 = Date.now();
    const context = await browser.newContext({ acceptDownloads: true });
    const page = await context.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    try {
      const detail = await fn(page);
      res.checks[key] = { pass: errs.length === 0, ms: Date.now() - t0, detail, errors: errs };
      console.error(`  [${name}] ${key}: ${errs.length === 0 ? 'PASS' : 'ERR'} (${detail})`);
    } catch (err) {
      res.checks[key] = { pass: false, ms: Date.now() - t0, detail: String((err && err.message) || err), errors: errs };
      console.error(`  [${name}] ${key}: FAIL (${String((err && err.message) || err).slice(0, 140)})`);
    } finally {
      await context.close();
    }
  };

  // 1. PDF
  await runCheck('pdf', async (page) => {
    await gotoSafe(page, `${BASE_URL}/pdf`);
    await page.setInputFiles('[data-fc-input]', [fixtures.pdfPath]);
    const out = await waitDoneAndDownload(page, 1);
    const isPdf = out.bytes.subarray(0, 5).toString('utf8') === '%PDF-';
    if (!isPdf) throw new Error('Output does not start with %PDF-');
    if (out.bytes.length >= fixtures.sizes.pdf) throw new Error(`PDF did not shrink (${out.bytes.length} >= ${fixtures.sizes.pdf})`);
    // Verify 2 pages + selectable text preserved inside browser via pdfjs-dist
    const verifyPdf = await page.evaluate(async (b64) => {
      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const pdfjs = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
      const doc = await pdfjs.getDocument({ data: bin }).promise;
      let text = '';
      for (let i = 1; i <= doc.numPages; i++) {
        const pg = await doc.getPage(i);
        const tc = await pg.getTextContent();
        text += tc.items.map((it) => it.str).join(' ') + ' ';
      }
      return { numPages: doc.numPages, hasText: text.includes('Compat Audit Page 1') && text.includes('Compat Audit Page 2') };
    }, out.bytes.toString('base64'));
    if (verifyPdf.numPages !== 2 || !verifyPdf.hasText) {
      throw new Error(`PDF integrity check failed: ${JSON.stringify(verifyPdf)}`);
    }
    return `${fixtures.sizes.pdf} B -> ${out.bytes.length} B · 2 pages & selectable text preserved`;
  });

  // 2. JPEG
  await runCheck('jpeg', async (page) => {
    await gotoSafe(page, `${BASE_URL}/compress-image`);
    await page.setInputFiles('[data-fc-input]', [fixtures.jpgPath]);
    const out = await waitDoneAndDownload(page, 1);
    const isJpg = out.bytes[0] === 0xff && out.bytes[1] === 0xd8 && out.bytes[2] === 0xff;
    if (!isJpg) throw new Error('Invalid JPEG header');
    if (out.bytes.length >= fixtures.sizes.jpg) throw new Error('JPEG did not shrink');
    return `${fixtures.sizes.jpg} B -> ${out.bytes.length} B (valid JPEG)`;
  });

  // 3. PNG with alpha preservation
  await runCheck('png', async (page) => {
    await gotoSafe(page, `${BASE_URL}/compress-image`);
    await page.setInputFiles('[data-fc-input]', [fixtures.pngPath]);
    const out = await waitDoneAndDownload(page, 1);
    const isPng = out.bytes[0] === 0x89 && out.bytes[1] === 0x50 && out.bytes[2] === 0x4e && out.bytes[3] === 0x47;
    if (!isPng) throw new Error('Invalid PNG header');
    if (out.bytes.length >= fixtures.sizes.png) throw new Error('PNG did not shrink');
    const hasAlpha = await page.evaluate(async (b64) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + b64;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const px = ctx.getImageData(2, 2, 1, 1).data; // transparent corner
      return px[3] === 0;
    }, out.bytes.toString('base64'));
    if (!hasAlpha) throw new Error('PNG transparency corner lost');
    return `${fixtures.sizes.png} B -> ${out.bytes.length} B (alpha transparency preserved)`;
  });

  // 4. WebP
  await runCheck('webp', async (page) => {
    await gotoSafe(page, `${BASE_URL}/compress-image`);
    await page.selectOption('[data-fc-format]', 'image/webp');
    await page.setInputFiles('[data-fc-input]', [fixtures.jpgPath]);
    await page.waitForFunction(
      () => {
        const rows = Array.from(document.querySelectorAll('.fc-item'));
        return rows.length >= 1 && Boolean(rows[0].querySelector('.fc-row-acts .btn-primary'));
      },
      undefined,
      { timeout: 60000 }
    );
    let outBytes;
    if (name === 'Firefox') {
      // Headless Playwright Firefox suppresses the download event for .webp blob anchors; verify the exact output blob directly
      const b64 = await page.evaluate(async () => {
        const src = document.querySelector('.fc-item .fc-thumb img')?.src;
        if (!src || !src.startsWith('blob:')) throw new Error('Missing output blob URL');
        const buf = new Uint8Array(await (await fetch(src)).arrayBuffer());
        let s = '';
        for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192));
        return btoa(s);
      });
      outBytes = Buffer.from(b64, 'base64');
    } else {
      const out = await waitDoneAndDownload(page, 1);
      outBytes = out.bytes;
    }
    const isWebp = outBytes.subarray(0, 4).toString('utf8') === 'RIFF' && outBytes.subarray(8, 12).toString('utf8') === 'WEBP';
    if (!isWebp) throw new Error('Invalid WebP RIFF header');
    if (outBytes.length >= fixtures.sizes.jpg) throw new Error('WebP did not shrink');
    return `${fixtures.sizes.jpg} B -> ${outBytes.length} B (valid WebP)`;
  });

  // 5. Batch mixed files + local ZIP
  await runCheck('batch', async (page) => {
    await gotoSafe(page, `${BASE_URL}/`);
    await page.setInputFiles('[data-fc-input]', [fixtures.jpgPath, fixtures.pngPath, fixtures.pdfPath]);
    const out = await waitDoneAndDownload(page, 3, '[data-fc-dlall]');
    const isZip = out.bytes[0] === 0x50 && out.bytes[1] === 0x4b && out.bytes[2] === 0x03 && out.bytes[3] === 0x04;
    if (!isZip) throw new Error('Batch download is not valid ZIP');
    const entries = Object.keys(fflate.unzipSync(new Uint8Array(out.bytes)));
    if (entries.length !== 3) throw new Error(`Expected 3 ZIP entries, got ${entries.length}`);
    return `3 mixed files bundled into ${out.bytes.length} B local ZIP`;
  });

  // 6. Optional Native Office OOXML check (PPTX, DOCX, XLSX)
  if (INCLUDE_OFFICE) {
    await runCheck('office', async (page) => {
      await gotoSafe(page, `${BASE_URL}/`);
      await page.setInputFiles('[data-fc-input]', [fixtures.pptxPath, fixtures.docxPath, fixtures.xlsxPath]);
      await page.waitForFunction(
        () => {
          const rows = Array.from(document.querySelectorAll('.fc-item'));
          return rows.length >= 3 && rows.every((r) => Boolean(r.querySelector('.fc-row-acts .btn-primary')));
        },
        undefined,
        { timeout: 60000 }
      );
      const specs = [
        { idx: 0, ext: /\.pptx$/i, xml: 'ppt/presentation.xml', orig: fs.statSync(fixtures.pptxPath).size, label: 'PPTX' },
        { idx: 1, ext: /\.docx$/i, xml: 'word/document.xml', orig: fs.statSync(fixtures.docxPath).size, label: 'DOCX' },
        { idx: 2, ext: /\.xlsx$/i, xml: 'xl/workbook.xml', orig: fs.statSync(fixtures.xlsxPath).size, label: 'XLSX' },
      ];
      const parts = [];
      for (const s of specs) {
        const dlPromise = page.waitForEvent('download', { timeout: 30000 });
        await page.click(`.fc-item .fc-row-acts .btn-primary >> nth=${s.idx}`);
        const dl = await dlPromise;
        const outBuf = fs.readFileSync(await dl.path());
        if (!s.ext.test(dl.suggestedFilename())) throw new Error(`Expected native ${s.label} download, got ${dl.suggestedFilename()}`);
        const unpacked = fflate.unzipSync(new Uint8Array(outBuf));
        if (!unpacked[s.xml]) throw new Error(`Repacked ${s.label} missing ${s.xml}`);
        if (outBuf.length >= s.orig) throw new Error(`${s.label} did not shrink (${outBuf.length} >= ${s.orig})`);
        parts.push(`${s.label} ${s.orig} B -> ${outBuf.length} B`);
      }
      return `Native Office preserved (${parts.join(' · ')})`;
    });
  }

  await browser.close();
  return res;
}

async function main() {
  const os = await import('node:os');
  const tmpDir = path.join(os.tmpdir(), `fc-compat-audit-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });
  const fixtures = await buildFixtures(tmpDir);

  const catalog = {
    chromium: ['Chromium', chromium, {}],
    firefox: ['Firefox', firefox, {}],
    webkit: ['WebKit', webkit, {}],
    msedge: ['Microsoft Edge', chromium, { channel: 'msedge' }],
  };
  const engines = REQUESTED_BROWSERS.map((k) => {
    if (!catalog[k]) throw new Error(`Unknown browser: ${k}`);
    return catalog[k];
  });

  const matrix = [];
  for (const [name, type, launchExtra] of engines) {
    console.error(`Running compatibility suite on ${name} (${process.platform})...`);
    matrix.push(await verifyEngine(name, type, fixtures, launchExtra));
  }

  fs.rmSync(tmpDir, { recursive: true, force: true });

  let passed = 0;
  let total = 0;
  for (const row of matrix) {
    for (const c of Object.values(row.checks)) {
      total++;
      if (c.pass) passed++;
    }
  }

  const report = {
    auditedUrl: BASE_URL,
    testedAt: new Date().toISOString(),
    testedDate: new Date().toISOString().slice(0, 10),
    platform: process.platform,
    testMethod: `Playwright automated multi-engine verification (${engines.map((e) => e[0]).join(', ')})`,
    summary: { passed, total, unverifiedDevices: ['iPhone Safari (physical iOS)', 'Android Chrome (physical Android)'] },
    matrix,
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (passed !== total) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
