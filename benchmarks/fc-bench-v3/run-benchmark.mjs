#!/usr/bin/env node
// fc-bench-v3 Matched-Quality (SSIM/PSNR) & Complex PDF Benchmark Runner.
// Compares live FileCompressor.dev (Balanced & Strong via Playwright Chromium + 0-byte upload audit + JS heap tracking),
// Ghostscript (/ebook & /screen), and qpdf (lossless) across all 35 PDFs in 8 categories + mobile 4x-CPU stress tests.
//
// Usage:
//   node benchmarks/fc-bench-v3/run-benchmark.mjs [--url https://filecompressor.dev] [--mode full|quick]
//     [--skip-mobile] [--only <filter>] [--dpi 120]
//     [--out-json benchmarks/fc-bench-v3/results/latest-results.json]
//     [--out-md benchmarks/fc-bench-v3/results/latest-report.md]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import {
  evaluateCompressedPdf,
  inspectPdfStructure,
  renderPagesToPng,
  runPdfInfo,
  runPdfToText,
  selectSamplePages,
} from './lib/pdf-inspect.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CORPUS_DIR = path.join(__dirname, 'corpus');
const MANIFEST_PATH = path.join(__dirname, 'manifest.json');
const RESULTS_DIR = path.join(__dirname, 'results');

function getArg(flag, fallback = null) {
  const idx = process.argv.indexOf(flag);
  return idx > -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const BASE_URL = (getArg('--url', 'https://filecompressor.dev')).replace(/\/$/, '');
const MODE = getArg('--mode', 'full');
const ONLY_FILTER = getArg('--only', null);
const SKIP_MOBILE = process.argv.includes('--skip-mobile');
const DPI = Number(getArg('--dpi', '120')) || 120;
const OUT_JSON = path.resolve(getArg('--out-json', path.join(RESULTS_DIR, 'latest-results.json')));
const OUT_MD = path.resolve(getArg('--out-md', path.join(RESULTS_DIR, 'latest-report.md')));

const QUICK_SUBSET_IDS = new Set(['01', '05', '06', '11', '16', '19', '21', '23', '27', '32', '34']);
const MOBILE_SAMPLE_IDS = ['01', '14', '16', '21', '27', '34'];

const ENGINES = [
  { id: 'fc_balanced', label: 'FileCompressor.dev (Balanced)', kind: 'browser', preset: 'balanced' },
  { id: 'fc_strong', label: 'FileCompressor.dev (Strong)', kind: 'browser', preset: 'strong' },
  { id: 'gs_ebook', label: 'Ghostscript /ebook (150 DPI)', kind: 'gs', preset: '/ebook' },
  { id: 'gs_screen', label: 'Ghostscript /screen (72 DPI)', kind: 'gs', preset: '/screen' },
  { id: 'qpdf_lossless', label: 'qpdf Lossless (ObjStreams+Flate9)', kind: 'qpdf', preset: 'lossless' },
];

function detectChromiumExecutable() {
  if (process.env.CHROMIUM_PATH && fs.existsSync(process.env.CHROMIUM_PATH)) {
    return process.env.CHROMIUM_PATH;
  }
  const armPath = path.join(os.homedir(), '.cache/ms-playwright/chromium-1254/chrome-linux-arm64/chrome');
  if (fs.existsSync(armPath)) return armPath;
  return undefined; // Let Playwright use its installed Chromium in CI
}

function getToolVersion(cmd, args) {
  const res = spawnSync(cmd, args, { encoding: 'utf8' });
  const combined = `${res.stdout || ''}\n${res.stderr || ''}`.trim();
  return combined.split('\n')[0] || 'unknown';
}

function classifyAnalyticsHost(urlStr) {
  try {
    const u = new URL(urlStr);
    const h = u.hostname;
    return (
      u.pathname.startsWith('/cdn-cgi/rum') ||
      h === 'static.cloudflareinsights.com' ||
      h === 'pvuv.ai' ||
      h.endsWith('.pvuv.ai') ||
      h === 'yohoyes.site' ||
      h.endsWith('.yohoyes.site') ||
      h.includes('google-analytics.com') ||
      h.includes('googletagmanager.com')
    );
  } catch {
    return false;
  }
}

async function gotoSafe(page, url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await page.goto(url, { waitUntil: 'load', timeout: 45000 });
      await page.waitForSelector('[data-fc-input]', { state: 'attached', timeout: 20000 });
      return;
    } catch (err) {
      if (attempt === 2) throw err;
      await page.waitForTimeout(1500);
    }
  }
}

function runGhostscript(inputPath, outputPath, pdfSettings) {
  const t0 = Date.now();
  execFileSync(
    'gs',
    [
      '-sDEVICE=pdfwrite',
      '-dCompatibilityLevel=1.6',
      `-dPDFSETTINGS=${pdfSettings}`,
      '-dNOPAUSE',
      '-dQUIET',
      '-dBATCH',
      `-sOutputFile=${outputPath}`,
      inputPath,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000 }
  );
  return { durationMs: Date.now() - t0 };
}

function runQpdfLossless(inputPath, outputPath) {
  const t0 = Date.now();
  let exitCode = 0;
  try {
    execFileSync(
      'qpdf',
      ['--object-streams=generate', '--recompress-flate', '--compression-level=9', inputPath, outputPath],
      { stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000 }
    );
  } catch (err) {
    exitCode = typeof err.status === 'number' ? err.status : 2;
    if (exitCode !== 3 || !fs.existsSync(outputPath)) throw err;
  }
  return { durationMs: Date.now() - t0, qpdfRunExit: exitCode };
}

class FileCompressorBrowserRunner {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.browser = null;
    this.context = null;
    this.page = null;
    this.browserVersion = '';
    this.filesSinceRecycle = 0;
    this.uploadAudit = {
      totalBrowserRuns: 0,
      nonAnalyticsPostPutCount: 0,
      largePostBodiesCount: 0,
      binaryPdfLeakCount: 0,
      filenameLeakCount: 0,
      analyticsPostCount: 0,
      maxAnalyticsPostBytes: 0,
      leaks: [],
    };
  }

  async init() {
    const executablePath = detectChromiumExecutable();
    this.browser = await chromium.launch({
      headless: true,
      ...(executablePath ? { executablePath } : {}),
      args: ['--enable-precise-memory-info', '--no-sandbox', '--disable-dev-shm-usage'],
    });
    this.browserVersion = this.browser.version();
    await this.createFreshPage();
  }

  async createFreshPage() {
    if (this.context) {
      await this.context.close().catch(() => {});
    }
    this.context = await this.browser.newContext({ acceptDownloads: true });
    this.page = await this.context.newPage();
    this.pageErrors = [];
    this.activeFilename = '';
    this.activeWindow = false;

    this.page.on('pageerror', (err) => this.pageErrors.push(String(err)));
    this.context.on('request', (req) => {
      if (!this.activeWindow) return;
      const url = req.url();
      if (url.startsWith('blob:') || url.startsWith('data:')) return;
      const method = req.method();
      const postBuf = req.postDataBuffer();
      const postBytes = postBuf ? postBuf.length : 0;
      const isAnalytics = classifyAnalyticsHost(url);

      if (['POST', 'PUT', 'PATCH'].includes(method)) {
        if (isAnalytics) {
          this.uploadAudit.analyticsPostCount++;
          if (postBytes > this.uploadAudit.maxAnalyticsPostBytes) {
            this.uploadAudit.maxAnalyticsPostBytes = postBytes;
          }
          // Even for analytics beacons, forbid PDF binary headers or oversized (>16 KB) payloads
          if (postBuf && postBuf.includes(Buffer.from('%PDF-'))) {
            this.uploadAudit.binaryPdfLeakCount++;
            this.uploadAudit.leaks.push({ type: 'pdf_magic_in_analytics', method, url, postBytes });
          }
          if (postBytes > 16384) {
            this.uploadAudit.largePostBodiesCount++;
            this.uploadAudit.leaks.push({ type: 'oversized_analytics_body', method, url, postBytes });
          }
        } else {
          this.uploadAudit.nonAnalyticsPostPutCount++;
          this.uploadAudit.leaks.push({ type: 'post_put', method, url, postBytes });
          if (postBytes > 2048) {
            this.uploadAudit.largePostBodiesCount++;
            this.uploadAudit.leaks.push({ type: 'large_body', method, url, postBytes });
          }
        }
      }
      if (this.activeFilename) {
        const needle = this.activeFilename.toLowerCase();
        const postStr = (req.postData() || '').toLowerCase();
        const hdrStr = JSON.stringify(req.headers()).toLowerCase();
        if (url.toLowerCase().includes(needle) || postStr.includes(needle) || hdrStr.includes(needle)) {
          this.uploadAudit.filenameLeakCount++;
          this.uploadAudit.leaks.push({ type: 'filename_leak', filename: this.activeFilename, url });
        }
      }
    });

    await gotoSafe(this.page, `${this.baseUrl}/pdf`);
    this.filesSinceRecycle = 0;
  }

  async compressFile(inputPath, outputPath, preset, timeoutMs = 120000) {
    // Recycle browser context periodically or before large files to measure clean JS heap peaks
    const inputSize = fs.statSync(inputPath).size;
    if (this.filesSinceRecycle >= 10 || inputSize > 12 * 1024 * 1024) {
      await this.createFreshPage();
    }

    this.uploadAudit.totalBrowserRuns++;
    this.pageErrors = [];
    this.activeFilename = path.basename(inputPath);
    const page = this.page;

    // Ensure clean queue, empty file input, and target preset selected before upload (instant DOM check, no 30s hidden-button timeout)
    await page.evaluate((targetPreset) => {
      const clearBtn = document.querySelector('[data-fc-clear]');
      if (clearBtn && !clearBtn.closest('[hidden]') && document.querySelectorAll('.fc-item').length > 0) {
        clearBtn.click();
      }
      const inp = document.querySelector('[data-fc-input]');
      if (inp) inp.value = '';
      const modeBtn = document.querySelector('[data-fc-pdfmode="preset"]');
      if (modeBtn && modeBtn.getAttribute('aria-pressed') !== 'true') modeBtn.click();
      const presetBtn = document.querySelector(`[data-fc-pdfpreset="${targetPreset}"]`);
      if (presetBtn && presetBtn.getAttribute('aria-pressed') !== 'true') presetBtn.click();
    }, preset);
    await page.waitForTimeout(80);

    const readHeapMb = async () => {
      try {
        return await page.evaluate(() => {
          const m = performance && performance.memory;
          return m ? Number((m.usedJSHeapSize / (1024 * 1024)).toFixed(2)) : null;
        });
      } catch {
        return null;
      }
    };

    const heapBefore = await readHeapMb();
    let peakHeapMb = heapBefore ?? 0;
    let polling = true;
    const pollPromise = (async () => {
      while (polling) {
        const h = await readHeapMb();
        if (h !== null && h > peakHeapMb) peakHeapMb = h;
        await new Promise((r) => setTimeout(r, 250));
      }
    })();

    this.activeWindow = true;
    const t0 = Date.now();
    try {
      await page.setInputFiles('[data-fc-input]', [inputPath]);

      // Wait until item either finishes (download button visible) or errors (.fc-sub-err) or notice rejection
      const stateHandle = await page.waitForFunction(
        () => {
          const row = document.querySelector('.fc-item');
          const notice = document.querySelector('[data-fc-notice]');
          const noticeVisible = notice && !notice.hidden && (document.querySelector('[data-fc-notice-text]')?.textContent || '').trim();
          if (!row && noticeVisible) return { status: 'rejected', error: noticeVisible };
          if (!row) return null;
          const dlBtn = row.querySelector('.fc-row-acts .btn-primary');
          if (dlBtn) {
            return {
              status: 'done',
              details: (row.querySelector('.fc-sub')?.textContent || '').trim(),
            };
          }
          const errEl = row.querySelector('.fc-sub.fc-sub-err');
          if (errEl) {
            return {
              status: 'error',
              error: (errEl.textContent || '').trim(),
            };
          }
          return null;
        },
        undefined,
        { timeout: timeoutMs }
      );
      const durationMs = Date.now() - t0;
      const resultState = await stateHandle.jsonValue();

      if (resultState.status !== 'done') {
        return {
          ok: false,
          durationMs,
          peakHeapMb: Number(peakHeapMb.toFixed(2)),
          engineDetails: '',
          error: resultState.error || `Compression ${resultState.status}`,
          pageErrors: this.pageErrors.slice(),
        };
      }

      const [dl] = await Promise.all([
        page.waitForEvent('download', { timeout: 30000 }),
        page.click('.fc-item .fc-row-acts .btn-primary >> nth=0', { timeout: 15000, noWaitAfter: true }),
      ]);
      const dlPath = await dl.path();
      fs.copyFileSync(dlPath, outputPath);

      this.filesSinceRecycle++;
      return {
        ok: true,
        durationMs,
        peakHeapMb: Number(peakHeapMb.toFixed(2)),
        engineDetails: resultState.details,
        error: null,
        pageErrors: this.pageErrors.slice(),
      };
    } catch (err) {
      // Recover page if timeout or crash occurred
      await this.createFreshPage().catch(() => {});
      return {
        ok: false,
        durationMs: Date.now() - t0,
        peakHeapMb: Number(peakHeapMb.toFixed(2)),
        engineDetails: '',
        error: String(err?.message || err).slice(0, 260),
        pageErrors: this.pageErrors.slice(),
      };
    } finally {
      polling = false;
      this.activeWindow = false;
      await pollPromise.catch(() => {});
    }
  }

  async close() {
    if (this.context) await this.context.close().catch(() => {});
    if (this.browser) await this.browser.close().catch(() => {});
  }
}

// Mobile constrained-device stress emulation (iPhone-class viewport + 4x CPU slowdown + heap/crash + 0-byte upload audit)
async function runMobileStressSuite(baseUrl, manifestFiles) {
  const executablePath = detectChromiumExecutable();
  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
    args: ['--enable-precise-memory-info', '--no-sandbox', '--disable-dev-shm-usage'],
  });
  const selected = MOBILE_SAMPLE_IDS
    .map((id) => manifestFiles.find((f) => f.id === id))
    .filter(Boolean);

  const mobileUploadAudit = {
    totalBrowserRuns: 0,
    nonAnalyticsPostPutCount: 0,
    largePostBodiesCount: 0,
    binaryPdfLeakCount: 0,
    filenameLeakCount: 0,
    analyticsPostCount: 0,
    maxAnalyticsPostBytes: 0,
    leaks: [],
  };

  const results = [];
  for (const fileMeta of selected) {
    const filePath = path.join(CORPUS_DIR, fileMeta.filename);
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
      acceptDownloads: true,
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

    let activeWindow = false;
    context.on('request', (req) => {
      if (!activeWindow) return;
      const url = req.url();
      if (url.startsWith('blob:') || url.startsWith('data:')) return;
      const method = req.method();
      const postBuf = req.postDataBuffer();
      const postBytes = postBuf ? postBuf.length : 0;
      const isAnalytics = classifyAnalyticsHost(url);
      if (['POST', 'PUT', 'PATCH'].includes(method)) {
        if (isAnalytics) {
          mobileUploadAudit.analyticsPostCount++;
          if (postBytes > mobileUploadAudit.maxAnalyticsPostBytes) mobileUploadAudit.maxAnalyticsPostBytes = postBytes;
          if (postBuf && postBuf.includes(Buffer.from('%PDF-'))) {
            mobileUploadAudit.binaryPdfLeakCount++;
            mobileUploadAudit.leaks.push({ type: 'mobile_pdf_magic_in_analytics', method, url, postBytes });
          }
          if (postBytes > 16384) {
            mobileUploadAudit.largePostBodiesCount++;
            mobileUploadAudit.leaks.push({ type: 'mobile_oversized_analytics_body', method, url, postBytes });
          }
        } else {
          mobileUploadAudit.nonAnalyticsPostPutCount++;
          mobileUploadAudit.leaks.push({ type: 'mobile_post_put', method, url, postBytes });
          if (postBytes > 2048) {
            mobileUploadAudit.largePostBodiesCount++;
            mobileUploadAudit.leaks.push({ type: 'mobile_large_body', method, url, postBytes });
          }
        }
      }
      const needle = fileMeta.filename.toLowerCase();
      const postStr = (req.postData() || '').toLowerCase();
      const hdrStr = JSON.stringify(req.headers()).toLowerCase();
      if (url.toLowerCase().includes(needle) || postStr.includes(needle) || hdrStr.includes(needle)) {
        mobileUploadAudit.filenameLeakCount++;
        mobileUploadAudit.leaks.push({ type: 'mobile_filename_leak', filename: fileMeta.filename, url });
      }
    });

    let crashed = false;
    const pageErrors = [];
    page.on('crash', () => { crashed = true; });
    page.on('pageerror', (e) => pageErrors.push(String(e)));

    const t0 = Date.now();
    let peakHeapMb = 0;
    let polling = true;
    const pollHeap = (async () => {
      while (polling) {
        try {
          const h = await page.evaluate(() => {
            const m = performance && performance.memory;
            return m ? m.usedJSHeapSize / (1024 * 1024) : 0;
          });
          if (h > peakHeapMb) peakHeapMb = h;
        } catch {}
        await new Promise((r) => setTimeout(r, 300));
      }
    })();

    try {
      await gotoSafe(page, `${baseUrl}/pdf`);
      await page.click('[data-fc-pdfpreset="balanced"]');
      mobileUploadAudit.totalBrowserRuns++;
      activeWindow = true;
      await page.setInputFiles('[data-fc-input]', [filePath]);
      const st = await page.waitForFunction(
        () => {
          const row = document.querySelector('.fc-item');
          const notice = document.querySelector('[data-fc-notice]');
          const noticeText = notice && !notice.hidden ? (document.querySelector('[data-fc-notice-text]')?.textContent || '').trim() : '';
          if (!row && noticeText) return { status: 'rejected', error: noticeText };
          if (!row) return null;
          if (row.querySelector('.fc-row-acts .btn-primary')) {
            return {
              status: 'done',
              details: (row.querySelector('.fc-sub')?.textContent || '').trim(),
              sizeAfterText: (row.querySelector('.fc-sz-new')?.textContent || '').trim(),
              pillText: (row.querySelector('.fc-pill')?.textContent || '').trim(),
            };
          }
          const err = row.querySelector('.fc-sub.fc-sub-err');
          if (err) return { status: 'error', error: (err.textContent || '').trim() };
          return null;
        },
        undefined,
        { timeout: 150000 }
      );
      const val = await st.jsonValue();
      const durationMs = Date.now() - t0;
      let outBytes = null;
      if (val.status === 'done') {
        const [dl] = await Promise.all([
          page.waitForEvent('download', { timeout: 30000 }),
          page.click('.fc-item .fc-row-acts .btn-primary >> nth=0', { timeout: 15000, noWaitAfter: true }),
        ]);
        const dlp = await dl.path();
        outBytes = fs.statSync(dlp).size;
      }
      results.push({
        id: fileMeta.id,
        filename: fileMeta.filename,
        category: fileMeta.category,
        origBytes: fileMeta.bytes,
        compBytes: outBytes,
        savingsPct: outBytes !== null ? Number((((fileMeta.bytes - outBytes) / fileMeta.bytes) * 100).toFixed(2)) : null,
        status: val.status,
        crashed,
        durationMs,
        peakHeapMb: Number(peakHeapMb.toFixed(2)),
        engineDetails: val.details || '',
        error: val.error || null,
        pageErrors,
      });
      console.error(
        `  [Mobile 4xCPU] [${fileMeta.id}] ${fileMeta.filename}: ${val.status.toUpperCase()} (${durationMs}ms, peakHeap=${peakHeapMb.toFixed(1)} MB)`
      );
    } catch (err) {
      results.push({
        id: fileMeta.id,
        filename: fileMeta.filename,
        category: fileMeta.category,
        origBytes: fileMeta.bytes,
        compBytes: null,
        savingsPct: null,
        status: crashed ? 'crashed' : 'timeout_or_error',
        crashed,
        durationMs: Date.now() - t0,
        peakHeapMb: Number(peakHeapMb.toFixed(2)),
        engineDetails: '',
        error: String(err?.message || err).slice(0, 260),
        pageErrors,
      });
      console.error(`  [Mobile 4xCPU] [${fileMeta.id}] ${fileMeta.filename}: FAILED (${String(err?.message || err).slice(0, 120)})`);
    } finally {
      activeWindow = false;
      polling = false;
      await pollHeap.catch(() => {});
      await context.close().catch(() => {});
    }
  }
  await browser.close();
  mobileUploadAudit.pass =
    mobileUploadAudit.nonAnalyticsPostPutCount === 0 &&
    mobileUploadAudit.largePostBodiesCount === 0 &&
    mobileUploadAudit.binaryPdfLeakCount === 0 &&
    mobileUploadAudit.filenameLeakCount === 0;
  return {
    profile: 'iPhone 14 viewport (390x844 @3x, isMobile, touch) + CDP 4x CPU throttling',
    testedFiles: results.length,
    completedCount: results.filter((r) => r.status === 'done').length,
    crashedCount: results.filter((r) => r.crashed).length,
    maxPeakHeapMb: Math.max(0, ...results.map((r) => r.peakHeapMb || 0)),
    uploadAudit: mobileUploadAudit,
    results,
  };
}

// Detect concrete defects on a single (file, engine) evaluation record
export function detectDefects(fileMeta, engineId, run) {
  const defects = [];
  if (!run.ok) {
    defects.push({ code: 'engine_failure', severity: 'P0', detail: run.error || 'Engine failed or timed out' });
    return defects;
  }
  const ev = run.eval;
  if (ev.qpdf.exitCode === 2) {
    defects.push({ code: 'qpdf_structural_error', severity: 'P0', detail: `qpdf --check exit=2: ${ev.qpdf.output.slice(0, 180)}` });
  } else if (ev.qpdf.exitCode === 3) {
    defects.push({ code: 'qpdf_warning', severity: 'P2', detail: `qpdf --check exit=3: ${ev.qpdf.output.slice(0, 180)}` });
  }
  if (!ev.pagesMatch) {
    defects.push({ code: 'page_count_mismatch', severity: 'P0', detail: `Pages ${ev.pagesBefore} -> ${ev.pagesAfter}` });
  }
  if (!ev.pageSizeMatch) {
    defects.push({ code: 'page_size_mismatch', severity: 'P1', detail: `Page size "${ev.pageSizeBefore}" -> "${ev.pageSizeAfter}"` });
  }
  if (ev.bloated) {
    defects.push({ code: 'size_bloated', severity: 'P1', detail: `Output grew ${ev.origBytes} -> ${ev.compBytes} (+${(-ev.savingsPct).toFixed(2)}%)` });
  }
  // Text preservation check for text-bearing documents (including invisible OCR layer!)
  if (ev.textFidelity.origChars >= 30 && ev.textFidelity.charRecall < 0.95) {
    defects.push({
      code: 'text_loss_or_mojibake',
      severity: 'P0',
      detail: `charRecall=${ev.textFidelity.charRecall} (chars ${ev.textFidelity.origChars} -> ${ev.textFidelity.compChars})`,
    });
  }
  if (ev.textFidelity.missingTokens.length > 0) {
    defects.push({
      code: 'unicode_tokens_missing',
      severity: 'P0',
      detail: `Missing Unicode tokens: ${ev.textFidelity.missingTokens.join(', ')}`,
    });
  }
  if (ev.formCheck.applicable && ev.formCheck.preservedRatio < 1) {
    defects.push({
      code: 'acroform_loss',
      severity: 'P0',
      detail: `AcroForm fields ${ev.formCheck.totalBefore} -> ${ev.formCheck.totalAfter}, valueMatches=${ev.formCheck.valueMatches}/${ev.formCheck.totalBefore} (missing: ${ev.formCheck.missingFields.slice(0, 5).join(',')})`,
    });
  }
  if (ev.outlinesBefore > 0 && ev.outlinesAfter < ev.outlinesBefore) {
    defects.push({
      code: 'outlines_loss',
      severity: 'P1',
      detail: `PDF Outlines (bookmarks) ${ev.outlinesBefore} -> ${ev.outlinesAfter}`,
    });
  }
  if (ev.linksBefore > 0 && ev.linksAfter < ev.linksBefore) {
    defects.push({
      code: 'links_loss',
      severity: 'P1',
      detail: `Link annotations ${ev.linksBefore} -> ${ev.linksAfter}`,
    });
  }
  if (ev.smaskDimMismatches > 0) {
    defects.push({
      code: 'smask_dimension_mismatch',
      severity: 'P0',
      detail: `${ev.smaskDimMismatches} SMask image(s) have mismatched Width/Height vs base image`,
    });
  }
  if (ev.visual.maxBlackPixelDelta !== null && ev.visual.maxBlackPixelDelta > 0.025) {
    defects.push({
      code: 'alpha_black_box_artifact',
      severity: 'P0',
      detail: `Unexpected dark/black pixel surge: maxBlackPixelDelta=+${(ev.visual.maxBlackPixelDelta * 100).toFixed(2)}%`,
    });
  }
  if (ev.visual.meanSsim !== null && ev.visual.meanSsim < 0.85) {
    const psnrLbl = ev.visual.pooledPsnr !== null ? `${ev.visual.pooledPsnr} dB` : '∞ dB';
    defects.push({
      code: 'severe_visual_degradation',
      severity: 'P1',
      detail: `Low visual SSIM=${ev.visual.meanSsim}, pooledPSNR=${psnrLbl}, maxMeanRgbDiff=${ev.visual.maxMeanRgbDiff}`,
    });
  }
  // Performance / compression capability gap: CMYK raster streams skipped uncompressed
  if (fileMeta.category === 'design-transparency-cmyk' && ev.cmykImagesBefore > 0 && engineId.startsWith('fc_')) {
    if (ev.savingsPct < 5) {
      defects.push({
        code: 'cmyk_raster_uncompressed',
        severity: 'P1',
        detail: `DeviceCMYK raster skipped (${ev.origBytes} -> ${ev.compBytes}, savings ${ev.savingsPct}%, CMYK streams ${ev.cmykImagesBefore}->${ev.cmykImagesAfter})`,
      });
    } else if (ev.cmykImagesAfter >= ev.cmykImagesBefore && ev.savingsPct < 25) {
      defects.push({
        code: 'cmyk_raster_partial_skip',
        severity: 'P1',
        detail: `Mixed CMYK+RGB PDF compressed RGB only; ${ev.cmykImagesAfter} DeviceCMYK image stream(s) left uncompressed (savings ${ev.savingsPct}%)`,
      });
    }
  }
  return defects;
}

function mean(arr) {
  const valid = arr.filter((v) => v !== null && v !== undefined && !Number.isNaN(v));
  if (!valid.length) return null;
  return Number((valid.reduce((s, v) => s + v, 0) / valid.length).toFixed(4));
}

function median(arr) {
  const valid = arr.filter((v) => v !== null && v !== undefined && !Number.isNaN(v)).sort((a, b) => a - b);
  if (!valid.length) return null;
  const m = Math.floor(valid.length / 2);
  return Number((valid.length % 2 ? valid[m] : (valid[m - 1] + valid[m]) / 2).toFixed(4));
}

function fmtBytes(b) {
  if (b === null || b === undefined) return '—';
  if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  if (b >= 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${b} B`;
}

function buildAggregates(records, manifestFiles) {
  const byEngine = {};
  const byCategoryAndEngine = {};
  const buckets = ['high_fidelity_ssim_ge_098', 'balanced_ssim_095_098', 'strong_ssim_lt_095'];
  const matchedQuality = {};

  for (const eng of ENGINES) {
    const rows = records.filter((r) => r.engine === eng.id);
    const okRows = rows.filter((r) => r.ok);
    const totalOrig = okRows.reduce((s, r) => s + r.eval.origBytes, 0);
    const totalComp = okRows.reduce((s, r) => s + r.eval.compBytes, 0);
    const weightedSavings = totalOrig > 0 ? Number((((totalOrig - totalComp) / totalOrig) * 100).toFixed(2)) : 0;

    const pixelIdenticalRows = okRows.filter((r) => r.eval.visual.pixelIdentical);
    const lossyRows = okRows.filter((r) => !r.eval.visual.pixelIdentical && r.eval.visual.pooledPsnr !== null);

    byEngine[eng.id] = {
      label: eng.label,
      tested: rows.length,
      succeeded: okRows.length,
      failed: rows.length - okRows.length,
      totalOrigBytes: totalOrig,
      totalCompBytes: totalComp,
      weightedSavingsPct: weightedSavings,
      meanSavingsPct: mean(okRows.map((r) => r.eval.savingsPct)),
      medianSavingsPct: median(okRows.map((r) => r.eval.savingsPct)),
      meanSsim: mean(okRows.map((r) => r.eval.visual.meanSsim)),
      medianSsim: median(okRows.map((r) => r.eval.visual.meanSsim)),
      pixelIdenticalCount: pixelIdenticalRows.length,
      lossyFilesCount: lossyRows.length,
      meanLossyPsnrDb: lossyRows.length > 0 ? Number(mean(lossyRows.map((r) => r.eval.visual.pooledPsnr)).toFixed(2)) : null,
      meanDurationMs: Math.round(mean(okRows.map((r) => r.durationMs)) || 0),
      maxPeakHeapMb: Math.max(0, ...rows.map((r) => r.peakHeapMb || 0)),
      qpdfCleanCount: okRows.filter((r) => r.eval.qpdf.exitCode === 0).length,
      bloatedCount: okRows.filter((r) => r.eval.bloated).length,
      textIntactCount: okRows.filter((r) => r.eval.textFidelity.origChars < 30 || r.eval.textFidelity.charRecall >= 0.95).length,
      formsTested: okRows.filter((r) => r.eval.formCheck.applicable).length,
      formsFullyIntact: okRows.filter((r) => r.eval.formCheck.applicable && r.eval.formCheck.preservedRatio === 1).length,
      outlinesTested: okRows.filter((r) => r.eval.outlinesBefore > 0).length,
      outlinesFullyIntact: okRows.filter((r) => r.eval.outlinesBefore > 0 && r.eval.outlinesPreservedRatio === 1).length,
      linksTested: okRows.filter((r) => r.eval.linksBefore > 0).length,
      linksFullyIntact: okRows.filter((r) => r.eval.linksBefore > 0 && r.eval.linksPreservedRatio === 1).length,
      defectCounts: {},
    };

    for (const r of rows) {
      for (const d of r.defects) {
        byEngine[eng.id].defectCounts[d.code] = (byEngine[eng.id].defectCounts[d.code] || 0) + 1;
      }
    }

    matchedQuality[eng.id] = {};
    for (const b of buckets) {
      const bRows = okRows.filter((r) => r.eval.visual.bucket === b);
      const bOrig = bRows.reduce((s, r) => s + r.eval.origBytes, 0);
      const bComp = bRows.reduce((s, r) => s + r.eval.compBytes, 0);
      const bExact = bRows.filter((r) => r.eval.visual.pixelIdentical);
      const bLossy = bRows.filter((r) => !r.eval.visual.pixelIdentical && r.eval.visual.pooledPsnr !== null);
      matchedQuality[eng.id][b] = {
        count: bRows.length,
        pixelIdenticalCount: bExact.length,
        lossyFilesCount: bLossy.length,
        weightedSavingsPct: bOrig > 0 ? Number((((bOrig - bComp) / bOrig) * 100).toFixed(2)) : null,
        meanSavingsPct: mean(bRows.map((r) => r.eval.savingsPct)),
        meanSsim: mean(bRows.map((r) => r.eval.visual.meanSsim)),
        meanLossyPsnrDb: bLossy.length > 0 ? Number(mean(bLossy.map((r) => r.eval.visual.pooledPsnr)).toFixed(2)) : null,
        meanDurationMs: bRows.length ? Math.round(mean(bRows.map((r) => r.durationMs)) || 0) : null,
      };
    }
  }

  const categories = Array.from(new Set(manifestFiles.map((f) => f.category)));
  for (const cat of categories) {
    byCategoryAndEngine[cat] = {};
    for (const eng of ENGINES) {
      const rows = records.filter((r) => r.category === cat && r.engine === eng.id && r.ok);
      const totO = rows.reduce((s, r) => s + r.eval.origBytes, 0);
      const totC = rows.reduce((s, r) => s + r.eval.compBytes, 0);
      const cExact = rows.filter((r) => r.eval.visual.pixelIdentical).length;
      const cLossy = rows.filter((r) => !r.eval.visual.pixelIdentical && r.eval.visual.pooledPsnr !== null);
      byCategoryAndEngine[cat][eng.id] = {
        count: rows.length,
        pixelIdenticalCount: cExact,
        weightedSavingsPct: totO > 0 ? Number((((totO - totC) / totO) * 100).toFixed(2)) : null,
        meanSavingsPct: mean(rows.map((r) => r.eval.savingsPct)),
        meanSsim: mean(rows.map((r) => r.eval.visual.meanSsim)),
        meanLossyPsnrDb: cLossy.length > 0 ? Number(mean(cLossy.map((r) => r.eval.visual.pooledPsnr)).toFixed(2)) : null,
        meanTextRecall: mean(rows.filter((r) => r.eval.textFidelity.origChars >= 30).map((r) => r.eval.textFidelity.charRecall)),
        meanDurationMs: rows.length ? Math.round(mean(rows.map((r) => r.durationMs)) || 0) : null,
      };
    }
  }

  return { byEngine, matchedQuality, byCategoryAndEngine };
}

function generateMarkdownReport(report) {
  const lines = [];
  const { meta, uploadAudit, aggregates, mobileStress, records, files } = report;
  lines.push('# `fc-bench-v3` Matched-Quality & Complex PDF Benchmark Report');
  lines.push('');
  lines.push(`- **Target Site:** \`${meta.baseUrl}\``);
  lines.push(`- **Run Timestamp (UTC):** \`${meta.generatedAt}\``);
  lines.push(`- **Mode:** \`${meta.mode}\` (${meta.testedFiles} PDFs across ${meta.testedCategories} categories, total ${fmtBytes(meta.totalCorpusBytes)})`);
  lines.push(`- **Render Metric DPI:** \`${meta.dpi} DPI\` (\`pdftoppm -png -r ${meta.dpi}\` + 11×11 Gaussian SSIM + RGB PSNR)`);
  lines.push(`- **Environment:** Node \`${meta.versions.node}\` · Chromium \`${meta.versions.chromium}\` · Ghostscript \`${meta.versions.ghostscript}\` · \`${meta.versions.qpdf}\` · \`${meta.versions.pdftoppm}\``);
  lines.push(`- **Zero-Upload Network Audit (Browser Runs):** **${uploadAudit.pass ? 'PASS (0 B uploaded)' : 'FAIL'}** — \`${uploadAudit.totalBrowserRuns}\` real browser compressions, \`${uploadAudit.nonAnalyticsPostPutCount}\` non-analytics POST/PUT, \`${uploadAudit.binaryPdfLeakCount}\` binary PDF leaks, \`${uploadAudit.filenameLeakCount}\` filename leaks (anonymous JSON telemetry beacons observed: \`${uploadAudit.analyticsPostCount}\`, max batched payload \`${uploadAudit.maxAnalyticsPostBytes} B\`).`);
  lines.push('');

  lines.push('## 1. Overall Engine Summary (All Tested PDFs)');
  lines.push('');
  lines.push('*Methodology note: `Pixel-Identical (∞ dB)` counts files with zero sampled pixel error (`pooledMSE = 0`). `Finite Lossy PSNR` averages whole-sample pooled PSNR strictly across files with actual lossy pixel changes (`pooledMSE > 0`) — never mixing sentinel infinity placeholders into arithmetic means. `Main-Thread Heap` measures Chromium `performance.memory.usedJSHeapSize` on the page thread; WebAssembly codecs execute inside an isolated Web Worker.*');
  lines.push('');
  lines.push('| Engine | Succeeded | Total Bytes (Before → After) | Weighted Savings | Mean SSIM | Pixel-Identical (∞ dB) | Finite Lossy PSNR | Avg Time | Main-Thread Heap | qpdf Clean | Forms Kept | Outlines Kept | Links Kept |');
  lines.push('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const eng of ENGINES) {
    const s = aggregates.byEngine[eng.id];
    const psnrCol = s.meanLossyPsnrDb !== null ? `${s.meanLossyPsnrDb.toFixed(2)} dB (${s.lossyFilesCount})` : 'N/A (all exact)';
    lines.push(
      `| **${s.label}** | ${s.succeeded}/${s.tested} | ${fmtBytes(s.totalOrigBytes)} → ${fmtBytes(s.totalCompBytes)} | **${s.weightedSavingsPct.toFixed(2)}%** | ${s.meanSsim !== null ? s.meanSsim.toFixed(4) : '—'} | ${s.pixelIdenticalCount}/${s.succeeded} | ${psnrCol} | ${s.meanDurationMs} ms | ${s.maxPeakHeapMb > 0 ? s.maxPeakHeapMb.toFixed(1) + ' MB' : 'CLI'} | ${s.qpdfCleanCount}/${s.succeeded} | ${s.formsFullyIntact}/${s.formsTested} | ${s.outlinesFullyIntact}/${s.outlinesTested} | ${s.linksFullyIntact}/${s.linksTested} |`
    );
  }
  lines.push('');

  lines.push('## 2. Matched-Quality Bucketing (SSIM Tiers)');
  lines.push('');
  lines.push('Files grouped objectively by measured post-compression SSIM into **High Fidelity (SSIM ≥ 0.98)**, **Balanced (0.95 ≤ SSIM < 0.98)**, and **Strong (SSIM < 0.95)**:');
  lines.push('');
  const bucketLabels = [
    ['high_fidelity_ssim_ge_098', 'High Fidelity / Lossless (SSIM ≥ 0.98)'],
    ['balanced_ssim_095_098', 'Balanced Practical (0.95 ≤ SSIM < 0.98)'],
    ['strong_ssim_lt_095', 'Strong Compression (SSIM < 0.95)'],
  ];
  for (const [bKey, bTitle] of bucketLabels) {
    lines.push(`### ${bTitle}`);
    lines.push('');
    lines.push('| Engine | Files in Bucket | Pixel-Identical | Weighted Savings | Mean Savings | Mean SSIM | Finite Lossy PSNR | Avg Time |');
    lines.push('|---|---:|---:|---:|---:|---:|---:|---:|');
    for (const eng of ENGINES) {
      const b = aggregates.matchedQuality[eng.id][bKey];
      const bPsnr = b.count === 0 ? '—' : (b.meanLossyPsnrDb !== null ? `${b.meanLossyPsnrDb.toFixed(2)} dB (${b.lossyFilesCount})` : '∞ (all exact)');
      lines.push(
        `| ${eng.label} | ${b.count} | ${b.pixelIdenticalCount} | ${b.weightedSavingsPct !== null ? b.weightedSavingsPct + '%' : '—'} | ${b.meanSavingsPct !== null ? b.meanSavingsPct.toFixed(2) + '%' : '—'} | ${b.meanSsim !== null ? b.meanSsim.toFixed(4) : '—'} | ${bPsnr} | ${b.meanDurationMs !== null ? b.meanDurationMs + ' ms' : '—'} |`
      );
    }
    lines.push('');
  }

  lines.push('## 3. Category-by-Category Comparison (8 Categories × 5 Engines)');
  lines.push('');
  lines.push('| Category | FC Balanced (Save / SSIM) | FC Strong (Save / SSIM) | GS /ebook (Save / SSIM) | GS /screen (Save / SSIM) | qpdf Lossless (Save / SSIM) |');
  lines.push('|---|---|---|---|---|---|');
  for (const [cat, engMap] of Object.entries(aggregates.byCategoryAndEngine)) {
    const cell = (id) => {
      const x = engMap[id];
      if (!x || x.count === 0) return '—';
      return `${x.weightedSavingsPct}% / ${x.meanSsim}`;
    };
    lines.push(`| \`${cat}\` | ${cell('fc_balanced')} | ${cell('fc_strong')} | ${cell('gs_ebook')} | ${cell('gs_screen')} | ${cell('qpdf_lossless')} |`);
  }
  lines.push('');

  if (mobileStress) {
    lines.push('## 4. Mobile Constrained-Device Emulation (iPhone Viewport + 4× CPU Throttle)');
    lines.push('');
    lines.push(`Profile: ${mobileStress.profile} · Completed: **${mobileStress.completedCount}/${mobileStress.testedFiles}** · Crashes: **${mobileStress.crashedCount}** · Zero-Upload Audit: **${mobileStress.uploadAudit?.pass ? 'PASS (0 B)' : 'FAIL'}** · Max Main-Thread Heap: **${mobileStress.maxPeakHeapMb.toFixed(1)} MB**`);
    lines.push('');
    lines.push('| File | Category | Original | Compressed | Savings | Duration (4× CPU) | Peak JS Heap | Status |');
    lines.push('|---|---|---:|---:|---:|---:|---:|---|');
    for (const r of mobileStress.results) {
      lines.push(
        `| \`${r.filename}\` | \`${r.category}\` | ${fmtBytes(r.origBytes)} | ${fmtBytes(r.compBytes)} | ${r.savingsPct !== null ? r.savingsPct + '%' : '—'} | ${(r.durationMs / 1000).toFixed(2)} s | ${r.peakHeapMb.toFixed(1)} MB | ${r.status}${r.error ? ' (' + r.error.slice(0, 60) + ')' : ''} |`
      );
    }
    lines.push('');
  }

  lines.push('## 5. Honestly Measured Engine Defects & Known Limitations (`FileCompressor.dev`)');
  lines.push('');
  const fcDefects = records.filter((r) => r.engine.startsWith('fc_') && r.defects.length > 0);
  if (fcDefects.length === 0) {
    lines.push('No defects detected across tested files.');
  } else {
    lines.push('| File | Engine | Severity | Defect Code | Observed Evidence |');
    lines.push('|---|---|---|---|---|');
    for (const r of fcDefects) {
      for (const d of r.defects) {
        lines.push(`| \`${r.filename}\` | \`${r.engine}\` | **${d.severity}** | \`${d.code}\` | ${d.detail.replace(/\|/g, '\\|')} |`);
      }
    }
  }
  lines.push('');

  lines.push('## 6. Per-File Detailed Comparison (FileCompressor Balanced vs Strong vs Ghostscript /ebook vs qpdf)');
  lines.push('');
  lines.push('| # | File | Category | Orig | FC Balanced (Size / Save / SSIM) | FC Strong (Size / Save / SSIM) | GS /ebook (Size / Save / SSIM) | qpdf (Size / Save) |');
  lines.push('|---|---|---|---:|---|---|---|---|');
  for (const f of files) {
    const get = (engId) => records.find((r) => r.id === f.id && r.engine === engId);
    const fmtRun = (r, includeSsim = true) => {
      if (!r) return '—';
      if (!r.ok) return `FAIL (${(r.error || '').slice(0, 32)})`;
      return includeSsim
        ? `${fmtBytes(r.eval.compBytes)} (${r.eval.savingsPct}%, ${r.eval.visual.meanSsim})`
        : `${fmtBytes(r.eval.compBytes)} (${r.eval.savingsPct}%)`;
    };
    lines.push(
      `| ${f.id} | \`${f.filename}\` | \`${f.category}\` | ${fmtBytes(f.bytes)} | ${fmtRun(get('fc_balanced'))} | ${fmtRun(get('fc_strong'))} | ${fmtRun(get('gs_ebook'))} | ${fmtRun(get('qpdf_lossless'), false)} |`
    );
  }
  lines.push('');
  return lines.join('\n');
}

async function main() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error('manifest.json missing. Run: npm run bench:v3:generate');
  }
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  let files = manifest.files.filter((f) => !f.optional);
  if (MODE === 'quick') {
    files = files.filter((f) => QUICK_SUBSET_IDS.has(f.id));
  }
  if (ONLY_FILTER) {
    files = files.filter((f) => f.id === ONLY_FILTER || f.category === ONLY_FILTER || f.filename.includes(ONLY_FILTER));
  }
  for (const f of files) {
    const fp = path.join(CORPUS_DIR, f.filename);
    if (!fs.existsSync(fp)) {
      throw new Error(`Missing corpus file ${fp}. Run: npm run bench:v3:generate`);
    }
  }

  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fc-v3-bench-'));
  const browserRunner = new FileCompressorBrowserRunner(BASE_URL);
  await browserRunner.init();

  const records = [];
  const tSuiteStart = Date.now();
  console.error(`Starting fc-bench-v3 (${MODE}) on ${files.length} PDFs x ${ENGINES.length} engines against ${BASE_URL}...`);

  try {
    for (const fileMeta of files) {
      const origPath = path.join(CORPUS_DIR, fileMeta.filename);
      const origInfo = runPdfInfo(origPath);
      const origText = runPdfToText(origPath);
      const origStruct = await inspectPdfStructure(origPath);
      const samplePages = selectSamplePages(origInfo.pages, origStruct.imagePageNumbers || []);
      const origPngDir = path.join(workDir, `orig-png-${fileMeta.id}`);
      const origPngCache = renderPagesToPng(origPath, samplePages, origPngDir, 'orig', DPI);

      console.error(`\n[${fileMeta.id}/${files.length}] ${fileMeta.filename} (${fmtBytes(fileMeta.bytes)}, ${origInfo.pages}p, imgPages=${origStruct.imagePageNumbers.length}, sampled=[${samplePages.join(',')}], ${fileMeta.category})`);

      for (const eng of ENGINES) {
        const outPath = path.join(workDir, `${fileMeta.id}-${eng.id}.pdf`);
        let runMeta = { ok: false, durationMs: 0, peakHeapMb: null, engineDetails: '', error: null, pageErrors: [] };

        try {
          if (eng.kind === 'browser') {
            runMeta = await browserRunner.compressFile(origPath, outPath, eng.preset, fileMeta.bytes > 10 * 1024 * 1024 ? 180000 : 120000);
          } else if (eng.kind === 'gs') {
            const g = runGhostscript(origPath, outPath, eng.preset);
            runMeta = { ok: true, durationMs: g.durationMs, peakHeapMb: null, engineDetails: `gs ${eng.preset}`, error: null, pageErrors: [] };
          } else if (eng.kind === 'qpdf') {
            const q = runQpdfLossless(origPath, outPath);
            runMeta = { ok: true, durationMs: q.durationMs, peakHeapMb: null, engineDetails: 'qpdf lossless', error: null, pageErrors: [] };
          }
        } catch (err) {
          runMeta = { ok: false, durationMs: runMeta.durationMs, peakHeapMb: null, engineDetails: '', error: String(err?.message || err).slice(0, 240), pageErrors: [] };
        }

        let evaluation = null;
        if (runMeta.ok && fs.existsSync(outPath)) {
          evaluation = await evaluateCompressedPdf(origPath, outPath, {
            dpi: DPI,
            mustContainTokens: fileMeta.mustContainTokens || [],
            origInfo,
            origText,
            origStruct,
            origPngCache,
          });
          fs.rmSync(outPath, { force: true });
        }

        const record = {
          id: fileMeta.id,
          filename: fileMeta.filename,
          category: fileMeta.category,
          engine: eng.id,
          ok: runMeta.ok,
          durationMs: runMeta.durationMs,
          peakHeapMb: runMeta.peakHeapMb,
          engineDetails: runMeta.engineDetails,
          error: runMeta.error,
          pageErrors: runMeta.pageErrors,
          eval: evaluation,
          defects: [],
        };
        record.defects = detectDefects(fileMeta, eng.id, record);
        records.push(record);

        const psnrTag = record.ok ? (evaluation.visual.pixelIdentical ? 'exact(∞dB)' : `${evaluation.visual.pooledPsnr}dB`) : '';
        const summaryStr = record.ok
          ? `${fmtBytes(evaluation.compBytes)} (${evaluation.savingsPct >= 0 ? '-' : '+'}${Math.abs(evaluation.savingsPct)}%) SSIM=${evaluation.visual.meanSsim} PSNR=${psnrTag} qpdf=${evaluation.qpdf.exitCode} ${record.durationMs}ms${record.defects.length ? ' DEFECTS=[' + record.defects.map((d) => d.code).join(',') + ']' : ''}`
          : `FAIL: ${record.error}`;
        console.error(`    ${eng.id.padEnd(14)} -> ${summaryStr}`);
      }
      fs.rmSync(origPngDir, { recursive: true, force: true });
    }
  } finally {
    await browserRunner.close();
    fs.rmSync(workDir, { recursive: true, force: true });
  }

  let mobileStress = null;
  if (!SKIP_MOBILE && !ONLY_FILTER) {
    console.error('\nRunning Mobile Constrained-Device Emulation (iPhone viewport + 4x CPU throttle)...');
    mobileStress = await runMobileStressSuite(BASE_URL, manifest.files);
  }

  const uploadAudit = {
    ...browserRunner.uploadAudit,
    mobilePass: mobileStress?.uploadAudit ? mobileStress.uploadAudit.pass : true,
    pass:
      browserRunner.uploadAudit.nonAnalyticsPostPutCount === 0 &&
      browserRunner.uploadAudit.largePostBodiesCount === 0 &&
      browserRunner.uploadAudit.binaryPdfLeakCount === 0 &&
      browserRunner.uploadAudit.filenameLeakCount === 0 &&
      (!mobileStress?.uploadAudit || mobileStress.uploadAudit.pass),
  };

  const aggregates = buildAggregates(records, files);
  const report = {
    suite: 'fc-bench-v3',
    version: '3.0.0',
    meta: {
      baseUrl: BASE_URL,
      mode: MODE,
      dpi: DPI,
      generatedAt: new Date().toISOString(),
      totalWallSeconds: Number(((Date.now() - tSuiteStart) / 1000).toFixed(1)),
      testedFiles: files.length,
      testedCategories: new Set(files.map((f) => f.category)).size,
      totalCorpusBytes: files.reduce((s, f) => s + f.bytes, 0),
      versions: {
        node: process.version,
        chromium: browserRunner.browserVersion,
        ghostscript: getToolVersion('gs', ['--version']),
        qpdf: getToolVersion('qpdf', ['--version']),
        pdftoppm: getToolVersion('pdftoppm', ['-v']),
      },
    },
    uploadAudit,
    aggregates,
    mobileStress,
    files: files.map((f) => ({ id: f.id, filename: f.filename, category: f.category, bytes: f.bytes, pages: f.pages, sha256: f.sha256 })),
    records,
  };

  fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
  fs.mkdirSync(path.dirname(OUT_MD), { recursive: true });
  fs.writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n');
  fs.writeFileSync(OUT_MD, generateMarkdownReport(report));

  console.error(`\nSaved JSON report: ${OUT_JSON}`);
  console.error(`Saved Markdown report: ${OUT_MD}`);
  console.error(`Total wall time: ${report.meta.totalWallSeconds}s | Upload Audit: ${uploadAudit.pass ? 'PASS (0 B)' : 'FAIL'}`);

  if (!uploadAudit.pass) {
    console.error('CRITICAL: Zero-upload network audit FAILED!', JSON.stringify(uploadAudit.leaks));
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
