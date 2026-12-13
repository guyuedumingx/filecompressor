// Complex PDF Compatibility & Regression Test Suite for fc-bench-v3 (8 categories, 35 PDFs).
// Validates structural legality (qpdf), page geometry, selectable Unicode/CJK/OCR text fidelity,
// interactive AcroForm preservation, PDF Outlines & Link annotations, Alpha/SMask visual integrity,
// zero-upload network guarantees, mobile stability, and non-regression ceilings on known engine limitations.
//
// Run:
//   npm run test:pdf-compat
//   FC_BENCH_RESULTS_PATH=path/to/results.json node --test test/pdf-compatibility.spec.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const RESULTS_PATH = path.resolve(
  process.env.FC_BENCH_RESULTS_PATH || path.join(REPO_ROOT, 'benchmarks/fc-bench-v3/results/latest-results.json')
);
const MANIFEST_PATH = path.join(REPO_ROOT, 'benchmarks/fc-bench-v3/manifest.json');

// Transparent registry of empirically observed production engine limitations (v34).
// These are NEVER hidden or papered over: they are documented in latest-report.md and README.md,
// guarded by strict non-regression floors below, and any defect OUTSIDE this registry fails CI immediately.
const KNOWN_LIMITATION_ALLOWLIST = new Map([
  // Issue 1: DeviceCMYK raster streams are skipped untouched (safe visually, 0 color shift, but 0% CMYK compression)
  ['23:fc_balanced:cmyk_raster_uncompressed', 'Production worker skips DeviceCMYK rasters (line: csInfo.kind === cmyk)'],
  ['23:fc_strong:cmyk_raster_uncompressed', 'Production worker skips DeviceCMYK rasters (line: csInfo.kind === cmyk)'],
  ['24:fc_balanced:cmyk_raster_partial_skip', 'Mixed CMYK+RGB PDF skips DeviceCMYK image stream while compressing RGB'],
  ['24:fc_strong:cmyk_raster_partial_skip', 'Mixed CMYK+RGB PDF skips DeviceCMYK image stream while compressing RGB'],
  // Issue 2: High-contrast document scans drop below 0.85 SSIM due to fixed maxDim + 4:2:0 chroma subsampling
  ['16:fc_balanced:severe_visual_degradation', 'Color scan SSIM ~0.79 at Balanced (maxDim=1550, Q72 4:2:0)'],
  ['16:fc_strong:severe_visual_degradation', 'Color scan SSIM ~0.73 at Strong (maxDim=1100, Q56 4:2:0)'],
  ['17:fc_balanced:severe_visual_degradation', 'Mobile receipt scan SSIM ~0.82 at Balanced'],
  ['17:fc_strong:severe_visual_degradation', 'Mobile receipt scan SSIM ~0.76 at Strong'],
  ['18:fc_strong:severe_visual_degradation', 'Grayscale scan SSIM ~0.79 at Strong (vs GS /ebook 0.93)'],
  ['19:fc_balanced:severe_visual_degradation', 'OCR sandwich scan background SSIM ~0.82 at Balanced (OCR text 100% intact)'],
  ['19:fc_strong:severe_visual_degradation', 'OCR sandwich scan background SSIM ~0.76 at Strong (OCR text 100% intact)'],
  ['20:fc_balanced:severe_visual_degradation', 'ID scan pack SSIM ~0.80 at Balanced (PSNR ~35.5 dB)'],
  ['20:fc_strong:severe_visual_degradation', 'ID scan pack SSIM ~0.78 at Strong (PSNR ~34.9 dB)'],
]);

function loadReport() {
  assert.ok(fs.existsSync(RESULTS_PATH), `Missing benchmark results at ${RESULTS_PATH}. Run npm run bench:v3 first.`);
  return JSON.parse(fs.readFileSync(RESULTS_PATH, 'utf8'));
}

const REPORT = loadReport();
const MANIFEST = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
const FC_RECORDS = REPORT.records.filter((r) => r.engine === 'fc_balanced' || r.engine === 'fc_strong');

test('fc-bench-v3 manifest defines 35 standard PDFs across 8 categories and aligns 100% (SHA-256, bytes, pages) with benchmark report', () => {
  assert.equal(MANIFEST.totalStandardFiles, 35);
  assert.equal(MANIFEST.totalCategories, 8);
  const expectedCats = [
    'text-legal',
    'academic-vector',
    'ebook-manual',
    'scanned-photo',
    'design-transparency-cmyk',
    'interactive-forms',
    'multilingual-fonts',
    'large-stress',
  ];
  for (const c of expectedCats) {
    assert.ok((MANIFEST.categoryCounts[c] || 0) >= 2, `Category ${c} missing or under-populated`);
  }
  const manifestByFilename = new Map();
  for (const f of MANIFEST.files) {
    assert.match(f.sha256, /^[0-9a-f]{64}$/, `Invalid SHA-256 for ${f.filename}`);
    assert.equal(f.qpdfCheckExit, 0, `Source fixture ${f.filename} must pass qpdf --check with exit 0`);
    manifestByFilename.set(f.filename, f);
  }
  // Strict SHA-256, byte size, and page count alignment between REPORT.files and manifest.json
  assert.ok(Array.isArray(REPORT.files) && REPORT.files.length > 0, 'REPORT.files missing');
  for (const rf of REPORT.files) {
    const mf = manifestByFilename.get(rf.filename);
    assert.ok(mf, `Report file ${rf.filename} not found in manifest.json`);
    assert.equal(rf.sha256, mf.sha256, `Stale report SHA-256 for ${rf.filename}: report=${rf.sha256} vs manifest=${mf.sha256}`);
    assert.equal(rf.bytes, mf.bytes, `Stale report byte size for ${rf.filename}: report=${rf.bytes} vs manifest=${mf.bytes}`);
    assert.equal(rf.pages, mf.pages, `Stale report page count for ${rf.filename}: report=${rf.pages} vs manifest=${mf.pages}`);
  }
  if (REPORT.meta.mode === 'full') {
    assert.equal(REPORT.files.length, MANIFEST.totalStandardFiles, 'Full report must cover all 35 manifest PDFs');
    assert.equal(REPORT.meta.totalCorpusBytes, MANIFEST.totalStandardBytes, 'Full report totalCorpusBytes must equal manifest totalStandardBytes');
  }
});

test('Zero-upload privacy invariant holds across all browser compression runs', () => {
  assert.equal(REPORT.uploadAudit.pass, true, `Upload audit failed: ${JSON.stringify(REPORT.uploadAudit.leaks)}`);
  assert.equal(REPORT.uploadAudit.nonAnalyticsPostPutCount, 0);
  assert.equal(REPORT.uploadAudit.binaryPdfLeakCount, 0);
  assert.equal(REPORT.uploadAudit.filenameLeakCount, 0);
  assert.ok(REPORT.uploadAudit.totalBrowserRuns >= 20, `Expected >=20 real browser runs, got ${REPORT.uploadAudit.totalBrowserRuns}`);
});

test('All FileCompressor.dev outputs pass qpdf --check (0 errors), preserve page count/size/rotation, and never bloat', () => {
  assert.ok(FC_RECORDS.length > 0, 'No FileCompressor browser records found');
  for (const rec of FC_RECORDS) {
    assert.equal(rec.ok, true, `${rec.filename} (${rec.engine}) failed: ${rec.error}`);
    assert.equal(rec.pageErrors.length, 0, `${rec.filename} (${rec.engine}) threw pageerror: ${rec.pageErrors.join('; ')}`);
    assert.equal(rec.eval.qpdf.exitCode, 0, `${rec.filename} (${rec.engine}) qpdf --check exit=${rec.eval.qpdf.exitCode}: ${rec.eval.qpdf.output}`);
    assert.ok(!/\/tmp\//.test(rec.eval.qpdf.output), `${rec.filename} (${rec.engine}) qpdf output leaked /tmp host path: ${rec.eval.qpdf.output}`);
    assert.equal(rec.eval.pagesMatch, true, `${rec.filename} (${rec.engine}) page count changed ${rec.eval.pagesBefore}->${rec.eval.pagesAfter}`);
    assert.equal(rec.eval.pageSizeMatch, true, `${rec.filename} (${rec.engine}) page size changed ${rec.eval.pageSizeBefore}->${rec.eval.pageSizeAfter}`);
    assert.equal(rec.eval.pageRotMatch, true, `${rec.filename} (${rec.engine}) page rotation changed`);
    assert.equal(rec.eval.bloated, false, `${rec.filename} (${rec.engine}) bloated ${rec.eval.origBytes}->${rec.eval.compBytes}`);
    if (rec.eval.visual.imagePageCount > 0) {
      assert.ok(
        Array.isArray(rec.eval.visual.sampledImagePages) && rec.eval.visual.sampledImagePages.length >= 1,
        `${rec.filename} (${rec.engine}) contains ${rec.eval.visual.imagePageCount} image pages but sampled 0 image pages`
      );
    }
    if (rec.eval.visual.pixelIdentical) {
      assert.equal(rec.eval.visual.pooledPsnr, null, `${rec.filename} (${rec.engine}) pixel-identical output must use null (∞ dB) instead of finite sentinel`);
    } else if (rec.eval.visual.pooledPsnr !== null) {
      assert.ok(rec.eval.visual.pooledPsnr < 99.9, `${rec.filename} (${rec.engine}) lossy output should have finite pooledPsnr`);
    }
  }
});

test('Selectable text, multilingual TrueType ToUnicode CMaps (Latin/Greek/Cyrillic/CJK), and invisible OCR layers stay >=99% intact', () => {
  const textBearing = FC_RECORDS.filter((r) => r.eval.textFidelity.origChars >= 30);
  assert.ok(textBearing.length > 0, 'Expected text-bearing PDF records');
  for (const rec of textBearing) {
    assert.ok(
      rec.eval.textFidelity.charRecall >= 0.99,
      `${rec.filename} (${rec.engine}) lost selectable text: charRecall=${rec.eval.textFidelity.charRecall} (${rec.eval.textFidelity.origChars}->${rec.eval.textFidelity.compChars})`
    );
    assert.deepEqual(
      rec.eval.textFidelity.missingTokens,
      [],
      `${rec.filename} (${rec.engine}) dropped required Unicode tokens: ${rec.eval.textFidelity.missingTokens.join(', ')}`
    );
  }
});

test('Interactive AcroForm fields, names, pre-filled values, checkboxes, radio groups, and dropdowns are 100% preserved', () => {
  const formRuns = FC_RECORDS.filter((r) => r.eval.formCheck.applicable);
  assert.ok(formRuns.length >= 2, 'Expected AcroForm test records');
  for (const rec of formRuns) {
    const fc = rec.eval.formCheck;
    assert.equal(fc.totalAfter, fc.totalBefore, `${rec.filename} (${rec.engine}) lost AcroForm fields (${fc.totalBefore}->${fc.totalAfter})`);
    assert.equal(fc.preservedRatio, 1, `${rec.filename} (${rec.engine}) AcroForm value mismatch: ${JSON.stringify(fc.valueMismatches)}`);
    assert.deepEqual(fc.missingFields, []);
    assert.deepEqual(fc.valueMismatches, []);
  }
});

test('PDF Outlines (bookmark trees) and internal/external Link Annotations are 100% preserved', () => {
  const outlineRuns = FC_RECORDS.filter((r) => r.eval.outlinesBefore > 0);
  const linkRuns = FC_RECORDS.filter((r) => r.eval.linksBefore > 0);
  assert.ok(outlineRuns.length >= 2, 'Expected PDFs with Outlines');
  assert.ok(linkRuns.length >= 2, 'Expected PDFs with Link Annotations');
  for (const rec of outlineRuns) {
    assert.equal(
      rec.eval.outlinesAfter,
      rec.eval.outlinesBefore,
      `${rec.filename} (${rec.engine}) lost PDF Outlines (${rec.eval.outlinesBefore}->${rec.eval.outlinesAfter})`
    );
  }
  for (const rec of linkRuns) {
    assert.equal(
      rec.eval.linksAfter,
      rec.eval.linksBefore,
      `${rec.filename} (${rec.engine}) lost Link annotations (${rec.eval.linksBefore}->${rec.eval.linksAfter})`
    );
  }
});

test('Alpha /SMask transparency, ExtGState blending, and DeviceCMYK render with zero black-box artifacts or SMask dimension mismatches', () => {
  const designRuns = FC_RECORDS.filter((r) => r.category === 'design-transparency-cmyk' || r.eval.smaskBefore > 0);
  assert.ok(designRuns.length >= 4, 'Expected transparency/CMYK design test records');
  for (const rec of designRuns) {
    assert.equal(rec.eval.smaskAfter, rec.eval.smaskBefore, `${rec.filename} (${rec.engine}) altered /SMask count`);
    assert.equal(rec.eval.smaskDimMismatches, 0, `${rec.filename} (${rec.engine}) has SMask width/height mismatch`);
    assert.ok(
      rec.eval.visual.maxBlackPixelDelta <= 0.015,
      `${rec.filename} (${rec.engine}) black-box transparency artifact detected: +${(rec.eval.visual.maxBlackPixelDelta * 100).toFixed(2)}%`
    );
    if (rec.category === 'design-transparency-cmyk') {
      assert.ok(
        rec.eval.visual.meanSsim >= 0.92,
        `${rec.filename} (${rec.engine}) design visual SSIM too low: ${rec.eval.visual.meanSsim}`
      );
    } else {
      // Non-design docs with SMask logos (e.g., interactive form with scanned attachment pages) must keep >=0.92 SSIM on the SMask logo page (page 1)
      const p1 = rec.eval.visual.perPage.find((p) => p.page === 1);
      assert.ok(p1 && p1.ssim >= 0.92, `${rec.filename} (${rec.engine}) SMask page 1 SSIM too low: ${p1?.ssim}`);
    }
  }
});

test('No untracked defects exist and all documented known limitations stay within strict non-regression ceilings', () => {
  const untracked = [];
  const observedKnown = [];

  for (const rec of FC_RECORDS) {
    for (const d of rec.defects) {
      const key = `${rec.id}:${rec.engine}:${d.code}`;
      if (KNOWN_LIMITATION_ALLOWLIST.has(key)) {
        observedKnown.push({ key, detail: d.detail });
      } else {
        untracked.push({ file: rec.filename, engine: rec.engine, code: d.code, severity: d.severity, detail: d.detail });
      }
    }
    // Non-regression floors for known scan quality limitation
    if (rec.category === 'scanned-photo') {
      const minSsim = rec.engine === 'fc_balanced' ? 0.75 : 0.70;
      assert.ok(
        rec.eval.visual.meanSsim >= minSsim,
        `${rec.filename} (${rec.engine}) scan SSIM regressed below floor ${minSsim}: got ${rec.eval.visual.meanSsim}`
      );
      assert.ok(
        rec.eval.savingsPct >= 80,
        `${rec.filename} (${rec.engine}) scan savings regressed below 80%: got ${rec.eval.savingsPct}%`
      );
    }
  }

  console.log(`  [compat] Documented known limitations observed: ${observedKnown.length}/${KNOWN_LIMITATION_ALLOWLIST.size}`);
  assert.deepEqual(
    untracked,
    [],
    `Unexpected new engine defects detected:\n${JSON.stringify(untracked, null, 2)}`
  );
});

test('Mobile constrained-device emulation (4x CPU throttle) completes all representative samples with zero crashes and zero uploads', (t) => {
  if (!REPORT.mobileStress) {
    t.skip('mobileStress not included in this report');
    return;
  }
  assert.equal(REPORT.mobileStress.crashedCount, 0, 'Browser crashed under 4x CPU mobile emulation');
  if (REPORT.mobileStress.uploadAudit) {
    assert.equal(
      REPORT.mobileStress.uploadAudit.pass,
      true,
      `Mobile zero-upload audit failed: ${JSON.stringify(REPORT.mobileStress.uploadAudit.leaks)}`
    );
  }
  assert.equal(
    REPORT.mobileStress.completedCount,
    REPORT.mobileStress.testedFiles,
    `Mobile completion mismatch: ${REPORT.mobileStress.completedCount}/${REPORT.mobileStress.testedFiles}`
  );
  for (const row of REPORT.mobileStress.results) {
    assert.equal(row.status, 'done', `Mobile run failed for ${row.filename}: ${row.error}`);
    assert.equal(row.pageErrors.length, 0, `Mobile pageerror for ${row.filename}: ${row.pageErrors.join('; ')}`);
  }
});
