// Real Office Software Open & Integrity Verification Suite for FileCompressor.dev
// 1. Generates spec-compliant ECMA-376 .docx, .pptx, and .xlsx files with embedded photos/charts & formulas.
// 2. Compresses each file on live https://filecompressor.dev (/compress-docx, /compress-pptx, /compress-xlsx).
// 3. Verifies native extension, real size reduction, OOXML XML/formula preservation, and real Office software opening
//    via LibreOffice headless (soffice --convert-to pdf + pdftotext/pdfinfo) when available.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import * as fflate from 'fflate';
import { chromium } from 'playwright';

const BASE_URL = (() => {
  const i = process.argv.indexOf('--url');
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1].replace(/\/$/, '') : 'https://filecompressor.dev';
})();
const PYTHON_BIN = (() => {
  const i = process.argv.indexOf('--python');
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : 'python3';
})();
const KEEP_DIR = (() => {
  const i = process.argv.indexOf('--keep-dir');
  return i > -1 && process.argv[i + 1] ? path.resolve(process.argv[i + 1]) : '';
})();
const OUT_PATH = (() => {
  const i = process.argv.indexOf('--out');
  return i > -1 && process.argv[i + 1]
    ? path.resolve(process.argv[i + 1])
    : path.resolve(import.meta.dirname, '../benchmarks/office-open-verification-report.json');
})();

function findSoffice() {
  for (const cand of ['soffice', 'libreoffice', '/Applications/LibreOffice.app/Contents/MacOS/soffice']) {
    const r = spawnSync(cand, ['--version'], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout) {
      return { bin: cand, version: r.stdout.trim() };
    }
  }
  return null;
}

async function compressOnLiveSite(page, route, inputPath, expectedExt, outPath) {
  await page.goto(`${BASE_URL}${route}`, { waitUntil: 'load', timeout: 45000 });
  await page.setInputFiles('input[type="file"]', [inputPath]);
  // Dedicated Office pages have a Download button once compression finishes
  await page.waitForFunction(
    () => {
      const btns = Array.from(document.querySelectorAll('button, a')).filter(
        (el) => el.offsetParent !== null && !el.disabled && /download/i.test(el.textContent || '')
      );
      return btns.some((b) => /download compressed|download\s+\.|download$/i.test((b.textContent || '').trim()));
    },
    undefined,
    { timeout: 60000 }
  );
  const [dl] = await Promise.all([
    page.waitForEvent('download', { timeout: 30000 }),
    page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('button, a')).find(
        (el) => el.offsetParent !== null && !el.disabled && /download compressed|download\s+\.|download$/i.test((el.textContent || '').trim())
      );
      if (!btn) throw new Error('Download button not found');
      btn.click();
    }),
  ]);
  const suggested = dl.suggestedFilename();
  if (!suggested.toLowerCase().endsWith(expectedExt)) {
    throw new Error(`Expected ${expectedExt} output, got ${suggested}`);
  }
  await dl.saveAs(outPath);
  return { suggestedFilename: suggested, bytes: fs.statSync(outPath).size };
}

async function main() {
  const workDir = KEEP_DIR || path.join(os.tmpdir(), `fc-office-open-${Date.now()}`);
  fs.mkdirSync(workDir, { recursive: true });
  const fixturesDir = path.join(workDir, 'fixtures');
  const compressedDir = path.join(workDir, 'compressed');
  const renderedDir = path.join(workDir, 'rendered');
  fs.mkdirSync(fixturesDir, { recursive: true });
  fs.mkdirSync(compressedDir, { recursive: true });
  fs.mkdirSync(renderedDir, { recursive: true });

  const genScript = path.resolve(import.meta.dirname, 'generate-real-office-fixtures.py');
  execFileSync(PYTHON_BIN, [genScript, '--out-dir', fixturesDir], { stdio: 'inherit' });

  const proxyServer = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
  const browser = await chromium.launch({ headless: true, ...(proxyServer ? { proxy: { server: proxyServer } } : {}) });
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));

  const jobs = [
    {
      format: 'DOCX',
      software: 'Word (.docx)',
      route: '/compress-docx',
      inFile: path.join(fixturesDir, 'real-report.docx'),
      outFile: path.join(compressedDir, 'compressed-report.docx'),
      ext: '.docx',
      requiredXml: ['[Content_Types].xml', '_rels/.rels', 'word/document.xml'],
      expectedTextTokens: ['FILECOMPRESSOR_DOCX_VERIFY_TOKEN_2026', 'Upload Bytes', 'Native Format'],
    },
    {
      format: 'PPTX',
      software: 'PowerPoint (.pptx)',
      route: '/compress-pptx',
      inFile: path.join(fixturesDir, 'real-deck.pptx'),
      outFile: path.join(compressedDir, 'compressed-deck.pptx'),
      ext: '.pptx',
      requiredXml: ['[Content_Types].xml', '_rels/.rels', 'ppt/presentation.xml', 'ppt/slides/slide1.xml', 'ppt/slides/slide3.xml'],
      expectedTextTokens: ['Slide 1 Photo Audit', 'Slide 2 Chart Audit', 'Slide 3 Summary Audit'],
    },
    {
      format: 'XLSX',
      software: 'Excel (.xlsx)',
      route: '/compress-xlsx',
      inFile: path.join(fixturesDir, 'real-workbook.xlsx'),
      outFile: path.join(compressedDir, 'compressed-workbook.xlsx'),
      ext: '.xlsx',
      requiredXml: ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml'],
      expectedTextTokens: ['FILECOMPRESSOR_XLSX_FORMULA_2026', '720'],
      formulaXmlCheck: 'SUM(B2:B4)',
    },
  ];

  const soffice = findSoffice();
  const results = [];

  for (const job of jobs) {
    const origBytes = fs.statSync(job.inFile).size;
    const dl = await compressOnLiveSite(page, job.route, job.inFile, job.ext, job.outFile);
    const savingsPct = Number((((origBytes - dl.bytes) / origBytes) * 100).toFixed(1));
    if (dl.bytes >= origBytes) {
      throw new Error(`${job.format} did not shrink (${origBytes} -> ${dl.bytes})`);
    }

    // 1. OOXML ZIP & XML structure assertions
    const unzipped = fflate.unzipSync(new Uint8Array(fs.readFileSync(job.outFile)));
    const missingXml = job.requiredXml.filter((k) => !unzipped[k]);
    if (missingXml.length > 0) {
      throw new Error(`${job.format} missing XML parts: ${missingXml.join(', ')}`);
    }
    let formulaPreserved = null;
    if (job.formulaXmlCheck) {
      const sheetXml = new TextDecoder().decode(unzipped['xl/worksheets/sheet1.xml']);
      formulaPreserved = sheetXml.includes(job.formulaXmlCheck);
      if (!formulaPreserved) throw new Error('XLSX formula XML was not preserved');
    }

    // 2. Python OOXML library strict re-load verification (python-docx / python-pptx / openpyxl)
    const pyCheck = execFileSync(
      PYTHON_BIN,
      [
        '-c',
        `
import sys, json
fmt, fp = sys.argv[1], sys.argv[2]
if fmt == "DOCX":
    from docx import Document
    d = Document(fp)
    txt = "\\n".join([p.text for p in d.paragraphs] + [c.text for t in d.tables for r in t.rows for c in r.cells])
    print(json.dumps({"ok": "FILECOMPRESSOR_DOCX_VERIFY_TOKEN_2026" in txt, "paragraphs": len(d.paragraphs), "tables": len(d.tables)}))
elif fmt == "PPTX":
    from pptx import Presentation
    p = Presentation(fp)
    notes = p.slides[0].notes_slide.notes_text_frame.text
    print(json.dumps({"ok": len(p.slides) == 3 and "Speaker note" in notes, "slides": len(p.slides), "notesIntact": "Speaker note" in notes}))
elif fmt == "XLSX":
    from openpyxl import load_workbook
    wb = load_workbook(fp, data_only=False)
    ws = wb["Summary"]
    print(json.dumps({"ok": ws["B5"].value == "=SUM(B2:B4)" and ws["A5"].value == "FILECOMPRESSOR_XLSX_FORMULA_2026", "formula": ws["B5"].value, "images": len(ws._images)}))
`,
        job.format,
        job.outFile,
      ],
      { encoding: 'utf8' }
    ).trim();
    const ooxmlParserCheck = JSON.parse(pyCheck);
    if (!ooxmlParserCheck.ok) {
      throw new Error(`${job.format} strict OOXML parser reload failed: ${pyCheck}`);
    }

    // 3. Real Office Suite Opening & Rendering via LibreOffice (when installed, e.g. CI)
    let libreOfficeCheck = { tested: false, reason: 'soffice not installed in this environment' };
    if (soffice) {
      const loProfile = path.join(workDir, `lo-profile-${job.format.toLowerCase()}`);
      const conv = spawnSync(
        soffice.bin,
        [`-env:UserInstallation=file://${loProfile}`, '--headless', '--norestore', '--convert-to', 'pdf', '--outdir', renderedDir, job.outFile],
        { encoding: 'utf8', timeout: 90000 }
      );
      const pdfName = path.basename(job.outFile, job.ext) + '.pdf';
      const pdfPath = path.join(renderedDir, pdfName);
      if (conv.status !== 0 || !fs.existsSync(pdfPath)) {
        throw new Error(`LibreOffice failed to open/convert ${job.format}: ${conv.stderr || conv.stdout}`);
      }
      const pdfInfoOut = execFileSync('pdfinfo', [pdfPath], { encoding: 'utf8' });
      const pagesMatch = pdfInfoOut.match(/Pages:\s+(\d+)/);
      const renderedPages = pagesMatch ? Number(pagesMatch[1]) : 0;
      const extractedText = execFileSync('pdftotext', [pdfPath, '-'], { encoding: 'utf8' }).replace(/\s+/g, ' ');
      const missingTokens = job.expectedTextTokens.filter((t) => !extractedText.includes(t));
      if (renderedPages < 1 || missingTokens.length > 0) {
        throw new Error(`LibreOffice rendered PDF check failed for ${job.format}: pages=${renderedPages}, missing=${missingTokens.join(',')}, sampleText=${extractedText.slice(0, 200)}`);
      }
      libreOfficeCheck = {
        tested: true,
        pass: true,
        suiteVersion: soffice.version,
        renderedPages,
        verifiedTokens: job.expectedTextTokens,
        pdfBytes: fs.statSync(pdfPath).size,
      };
    }

    results.push({
      format: job.format,
      route: job.route,
      originalBytes: origBytes,
      compressedBytes: dl.bytes,
      savingsPct,
      outputFilename: dl.suggestedFilename,
      xmlIntact: true,
      formulaPreserved,
      ooxmlParserCheck,
      libreOfficeCheck,
      pass: pageErrors.length === 0 && ooxmlParserCheck.ok && (!soffice || libreOfficeCheck.pass),
    });
    console.error(`[OFFICE] ${job.format}: ${origBytes} B -> ${dl.bytes} B (-${savingsPct}%) | parser=${ooxmlParserCheck.ok} | libreoffice=${libreOfficeCheck.tested ? libreOfficeCheck.pass : 'skipped'}`);
  }

  await browser.close();
  if (!KEEP_DIR) fs.rmSync(workDir, { recursive: true, force: true });

  const report = {
    auditedUrl: BASE_URL,
    testedAt: new Date().toISOString(),
    testedDate: new Date().toISOString().slice(0, 10),
    platform: process.platform,
    officeSuiteDetected: soffice ? soffice.version : null,
    pageErrors,
    allPassed: pageErrors.length === 0 && results.every((r) => r.pass),
    results,
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (!report.allPassed) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
