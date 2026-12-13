// Automated structural, form, bookmark, hyperlink, text, and visual (SSIM/PSNR) PDF inspector for fc-bench-v3.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  PDFDocument,
  PDFName,
  PDFArray,
  PDFDict,
  PDFRef,
  PDFRawStream,
  PDFTextField,
  PDFCheckBox,
  PDFRadioGroup,
  PDFDropdown,
  PDFOptionList,
} from 'pdf-lib';
import { comparePngFiles, computeTextFidelity, qualityBucket } from './metrics.mjs';

function sanitizePathInOutput(output, pdfPath) {
  const base = path.basename(pdfPath);
  return String(output || '')
    .split(pdfPath)
    .join(base)
    .replace(/\/tmp\/[^\s:'"]+\/([^\s:'"/]+)/g, '$1')
    .trim();
}

export function runQpdfCheck(pdfPath) {
  try {
    const out = execFileSync('qpdf', ['--check', pdfPath], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 30000,
    });
    return { exitCode: 0, status: 'ok', output: sanitizePathInOutput(out, pdfPath) };
  } catch (err) {
    const exitCode = typeof err.status === 'number' ? err.status : 2;
    const output = sanitizePathInOutput(`${err.stdout || ''}\n${err.stderr || ''}`, pdfPath);
    return {
      exitCode,
      status: exitCode === 3 ? 'warnings' : 'error',
      output: output.slice(0, 1200),
    };
  }
}

export function runPdfInfo(pdfPath) {
  const out = execFileSync('pdfinfo', [pdfPath], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 20000,
  });
  const pages = Number((out.match(/^Pages:\s+(\d+)/m) || [])[1] || 0);
  const pageSize = ((out.match(/^Page size:\s+(.+)$/m) || [])[1] || '').trim();
  const pageRot = Number((out.match(/^Page rot:\s+(\d+)/m) || [])[1] || 0);
  const pdfVersion = ((out.match(/^PDF version:\s+(.+)$/m) || [])[1] || '').trim();
  return { pages, pageSize, pageRot, pdfVersion };
}

export function runPdfToText(pdfPath) {
  try {
    return execFileSync('pdftotext', [pdfPath, '-'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 30000,
      maxBuffer: 32 * 1024 * 1024,
    });
  } catch {
    return '';
  }
}

// Count PDF outline items by walking /Outlines -> /First -> /Next & children
function countOutlineItems(doc) {
  const outlines = doc.catalog.lookup(PDFName.of('Outlines'));
  if (!(outlines instanceof PDFDict)) return 0;
  const visited = new Set();
  function walk(nodeRefOrDict) {
    let total = 0;
    let cur = nodeRefOrDict;
    while (cur) {
      const key = cur instanceof PDFRef ? cur.toString() : null;
      if (key && visited.has(key)) break;
      if (key) visited.add(key);
      const dict = doc.context.lookup(cur);
      if (!(dict instanceof PDFDict)) break;
      total += 1;
      const firstChild = dict.get(PDFName.of('First'));
      if (firstChild) total += walk(firstChild);
      cur = dict.get(PDFName.of('Next'));
    }
    return total;
  }
  const first = outlines.get(PDFName.of('First'));
  return first ? walk(first) : 0;
}

// Inspect AcroForm fields, values, Link annotations, Outlines, SMask & CMYK structures via pdf-lib
export async function inspectPdfStructure(pdfPath) {
  const bytes = fs.readFileSync(pdfPath);
  let doc;
  try {
    doc = await PDFDocument.load(bytes, {
      ignoreEncryption: true,
      updateMetadata: false,
      throwOnInvalidObject: false,
    });
  } catch (err) {
    return {
      parseOk: false,
      parseError: String(err?.message || err),
      pages: 0,
      outlinesCount: 0,
      linkAnnotsCount: 0,
      uriLinksCount: 0,
      internalLinksCount: 0,
      acroFormPresent: false,
      formFields: [],
      imageCount: 0,
      imagePageNumbers: [],
      smaskCount: 0,
      smaskDimMismatches: 0,
      cmykImageCount: 0,
    };
  }

  const outlinesCount = countOutlineItems(doc);

  let linkAnnotsCount = 0;
  let uriLinksCount = 0;
  let internalLinksCount = 0;
  const imagePageNumbers = [];
  const docPages = doc.getPages();

  function resourcesContainImage(resDict, depth = 0) {
    if (!(resDict instanceof PDFDict) || depth > 4) return false;
    const xobjs = resDict.lookup(PDFName.of('XObject'));
    if (!(xobjs instanceof PDFDict)) return false;
    for (const [, val] of xobjs.entries()) {
      const obj = doc.context.lookup(val);
      if (!(obj instanceof PDFRawStream)) continue;
      const sub = obj.dict.lookup(PDFName.of('Subtype'));
      if (sub instanceof PDFName && sub.asString() === '/Image') return true;
      if (sub instanceof PDFName && sub.asString() === '/Form') {
        const subRes = obj.dict.lookup(PDFName.of('Resources'));
        if (resourcesContainImage(subRes, depth + 1)) return true;
      }
    }
    return false;
  }

  for (let pIdx = 0; pIdx < docPages.length; pIdx++) {
    const page = docPages[pIdx];
    const pageRes = page.node.lookup(PDFName.of('Resources'));
    if (resourcesContainImage(pageRes, 0)) {
      imagePageNumbers.push(pIdx + 1); // 1-based page number
    }
    const annots = page.node.lookup(PDFName.of('Annots'));
    if (!(annots instanceof PDFArray)) continue;
    for (let i = 0; i < annots.size(); i++) {
      const a = doc.context.lookup(annots.get(i));
      if (!(a instanceof PDFDict)) continue;
      const sub = a.lookup(PDFName.of('Subtype'));
      if (sub instanceof PDFName && sub.asString() === '/Link') {
        linkAnnotsCount++;
        const action = a.lookup(PDFName.of('A'));
        if (action instanceof PDFDict) {
          const s = action.lookup(PDFName.of('S'));
          if (s instanceof PDFName && s.asString() === '/URI') uriLinksCount++;
          else internalLinksCount++;
        } else if (a.has(PDFName.of('Dest'))) {
          internalLinksCount++;
        }
      }
    }
  }

  const acroFormPresent = doc.catalog.has(PDFName.of('AcroForm'));
  const formFields = [];
  if (acroFormPresent) {
    try {
      const form = doc.getForm();
      for (const f of form.getFields()) {
        const name = f.getName();
        let type = f.constructor?.name || 'UnknownField';
        let value = null;
        if (f instanceof PDFTextField) {
          type = 'PDFTextField';
          try { value = f.getText() ?? ''; } catch { value = ''; }
        } else if (f instanceof PDFCheckBox) {
          type = 'PDFCheckBox';
          try { value = f.isChecked(); } catch { value = null; }
        } else if (f instanceof PDFRadioGroup) {
          type = 'PDFRadioGroup';
          try { value = f.getSelected() ?? null; } catch { value = null; }
        } else if (f instanceof PDFDropdown) {
          type = 'PDFDropdown';
          try { value = f.getSelected(); } catch { value = []; }
        } else if (f instanceof PDFOptionList) {
          type = 'PDFOptionList';
          try { value = f.getSelected(); } catch { value = []; }
        }
        formFields.push({ name, type, value });
      }
    } catch {
      // Malformed AcroForm after compression
    }
  }

  let imageCount = 0;
  let smaskCount = 0;
  let smaskDimMismatches = 0;
  let cmykImageCount = 0;
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    const dict = obj.dict;
    const sub = dict.lookup(PDFName.of('Subtype'));
    if (!(sub instanceof PDFName) || sub.asString() !== '/Image') continue;
    imageCount++;
    const cs = dict.lookup(PDFName.of('ColorSpace'));
    if (cs instanceof PDFName && cs.asString() === '/DeviceCMYK') cmykImageCount++;
    const smRef = dict.get(PDFName.of('SMask'));
    if (smRef) {
      smaskCount++;
      const smObj = doc.context.lookup(smRef);
      if (smObj instanceof PDFRawStream) {
        const w1 = dict.lookup(PDFName.of('Width'))?.asNumber?.();
        const h1 = dict.lookup(PDFName.of('Height'))?.asNumber?.();
        const w2 = smObj.dict.lookup(PDFName.of('Width'))?.asNumber?.();
        const h2 = smObj.dict.lookup(PDFName.of('Height'))?.asNumber?.();
        if (w1 && h1 && w2 && h2 && (w1 !== w2 || h1 !== h2)) {
          smaskDimMismatches++;
        }
      }
    }
  }

  return {
    parseOk: true,
    pages: doc.getPageCount(),
    outlinesCount,
    linkAnnotsCount,
    uriLinksCount,
    internalLinksCount,
    acroFormPresent,
    formFields,
    imageCount,
    imagePageNumbers,
    smaskCount,
    smaskDimMismatches,
    cmykImageCount,
  };
}

// Render specific 1-based page numbers to PNG at given DPI via pdftoppm
export function renderPagesToPng(pdfPath, pageNumbers, outDir, prefix, dpi = 120) {
  fs.mkdirSync(outDir, { recursive: true });
  const results = [];
  for (const p of pageNumbers) {
    const outPrefix = path.join(outDir, `${prefix}-p${p}`);
    execFileSync('pdftoppm', ['-png', '-r', String(dpi), '-f', String(p), '-l', String(p), pdfPath, outPrefix], {
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 45000,
    });
    // pdftoppm outputs `<prefix>-p<N>-<paddedPage>.png`
    const candidates = fs.readdirSync(outDir)
      .filter((f) => f.startsWith(`${prefix}-p${p}-`) && f.endsWith('.png'))
      .sort();
    if (candidates.length > 0) {
      results.push({ page: p, pngPath: path.join(outDir, candidates[0]) });
    }
  }
  return results;
}

// Image-aware page sampling: always covers page 1, final page, and (when image XObjects exist)
// guarantees at least 2 distinct image-bearing pages so illustrated e-books & manuals never skip lossy raster pages.
export function selectSamplePages(totalPages, imagePageNumbers = []) {
  if (totalPages <= 1) return [1];
  if (totalPages === 2) return [1, 2];
  const mid = Math.ceil(totalPages / 2);
  const validImgPages = (imagePageNumbers || []).filter((p) => p >= 1 && p <= totalPages);

  if (validImgPages.length === 0) {
    return Array.from(new Set([1, mid, totalPages])).sort((a, b) => a - b);
  }

  const firstImg = validImgPages[0];
  const midImg = validImgPages[Math.floor(validImgPages.length / 2)];
  const lastImg = validImgPages[validImgPages.length - 1];
  const picked = new Set([1, firstImg, midImg]);
  if (picked.size < 3 && lastImg !== firstImg) picked.add(lastImg);
  picked.add(totalPages);
  // If all images were on pages 1/last, also include middle page for balance
  if (picked.size < 3) picked.add(mid);
  return Array.from(picked).sort((a, b) => a - b);
}

// Compare AcroForm field lists before vs after compression
export function compareFormFields(origFields, compFields) {
  const totalBefore = origFields.length;
  const totalAfter = compFields.length;
  if (totalBefore === 0) {
    return { applicable: false, totalBefore: 0, totalAfter, preservedRatio: 1, valueMatches: 0, missingFields: [], valueMismatches: [] };
  }
  const compMap = new Map(compFields.map((f) => [f.name, f]));
  const missingFields = [];
  const valueMismatches = [];
  let valueMatches = 0;

  for (const f of origFields) {
    const c = compMap.get(f.name);
    if (!c) {
      missingFields.push(f.name);
      continue;
    }
    const eq = JSON.stringify(f.value) === JSON.stringify(c.value);
    if (eq) valueMatches++;
    else valueMismatches.push({ name: f.name, before: f.value, after: c.value });
  }

  return {
    applicable: true,
    totalBefore,
    totalAfter,
    preservedRatio: Number((valueMatches / totalBefore).toFixed(4)),
    valueMatches,
    missingFields,
    valueMismatches,
  };
}

/**
 * Full before/after audit of a compressed PDF against its original source PDF.
 */
export async function evaluateCompressedPdf(origPath, compPath, opts = {}) {
  const dpi = opts.dpi ?? 120;
  const requiredTokens = opts.mustContainTokens || [];
  const origBytes = fs.statSync(origPath).size;
  const compBytes = fs.statSync(compPath).size;
  const savingsPct = Number((((origBytes - compBytes) / Math.max(1, origBytes)) * 100).toFixed(2));
  const bloated = compBytes > origBytes;

  const qpdf = runQpdfCheck(compPath);
  const infoOrig = opts.origInfo || runPdfInfo(origPath);
  let infoComp = null;
  try {
    infoComp = runPdfInfo(compPath);
  } catch {
    infoComp = { pages: 0, pageSize: '', pageRot: -1, pdfVersion: '' };
  }

  const textOrig = opts.origText !== undefined ? opts.origText : runPdfToText(origPath);
  const textComp = runPdfToText(compPath);
  const textFidelity = computeTextFidelity(textOrig, textComp, requiredTokens);

  const structOrig = opts.origStruct || await inspectPdfStructure(origPath);
  const structComp = await inspectPdfStructure(compPath);
  const formCheck = compareFormFields(structOrig.formFields, structComp.formFields);

  const outlinesPreservedRatio = structOrig.outlinesCount > 0
    ? Number((Math.min(structComp.outlinesCount, structOrig.outlinesCount) / structOrig.outlinesCount).toFixed(4))
    : 1;
  const linksPreservedRatio = structOrig.linkAnnotsCount > 0
    ? Number((Math.min(structComp.linkAnnotsCount, structOrig.linkAnnotsCount) / structOrig.linkAnnotsCount).toFixed(4))
    : 1;

  // Visual fidelity via pdftoppm + SSIM/PSNR (image-aware page sampling + exact vs finite lossy PSNR separation)
  const samplePages = selectSamplePages(infoOrig.pages, structOrig.imagePageNumbers || []);
  const imagePageSet = new Set(structOrig.imagePageNumbers || []);
  const sampledImagePages = samplePages.filter((p) => imagePageSet.has(p));
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fc-v3-render-'));
  let visual = {
    sampledPages: samplePages,
    imagePageCount: imagePageSet.size,
    sampledImagePages,
    pixelIdentical: false,
    pixelIdenticalPages: 0,
    lossyPages: 0,
    meanSsim: null,
    minSsim: null,
    pooledMse: null,
    pooledPsnr: null,
    meanLossyPsnr: null,
    minLossyPsnr: null,
    maxBlackPixelDelta: null,
    maxMeanRgbDiff: null,
    bucket: 'unmeasured',
    perPage: [],
    renderError: null,
  };

  try {
    const origPngs = opts.origPngCache && opts.origPngCache.length === samplePages.length
      ? opts.origPngCache
      : renderPagesToPng(origPath, samplePages, tmpDir, 'orig', dpi);
    const compPngs = renderPagesToPng(compPath, samplePages, tmpDir, 'comp', dpi);

    const perPage = [];
    for (let i = 0; i < origPngs.length; i++) {
      const o = origPngs[i];
      const c = compPngs.find((x) => x.page === o.page);
      if (!c) continue;
      const m = comparePngFiles(o.pngPath, c.pngPath);
      perPage.push({ page: o.page, hasImage: imagePageSet.has(o.page), ...m });
    }
    if (perPage.length > 0) {
      const meanSsim = Number((perPage.reduce((s, x) => s + x.ssim, 0) / perPage.length).toFixed(4));
      const minSsim = Number(Math.min(...perPage.map((x) => x.ssim)).toFixed(4));
      const pooledMseRaw = perPage.reduce((s, x) => s + x.mse, 0) / perPage.length;
      const pixelIdentical = pooledMseRaw <= 1e-10;
      const pixelIdenticalPages = perPage.filter((x) => x.pixelIdentical).length;
      const finitePsnrs = perPage.filter((x) => !x.pixelIdentical && x.psnr !== null).map((x) => x.psnr);
      const pooledPsnr = pixelIdentical ? null : Number((10 * Math.log10((255 * 255) / pooledMseRaw)).toFixed(2));
      const meanLossyPsnr = finitePsnrs.length > 0
        ? Number((finitePsnrs.reduce((s, v) => s + v, 0) / finitePsnrs.length).toFixed(2))
        : null;
      const minLossyPsnr = finitePsnrs.length > 0 ? Number(Math.min(...finitePsnrs).toFixed(2)) : null;
      const maxBlackPixelDelta = Number(Math.max(...perPage.map((x) => x.blackPixelDelta)).toFixed(5));
      const maxMeanRgbDiff = Number(Math.max(...perPage.map((x) => x.meanRgbDiff)).toFixed(3));
      visual = {
        sampledPages: samplePages,
        imagePageCount: imagePageSet.size,
        sampledImagePages,
        pixelIdentical,
        pixelIdenticalPages,
        lossyPages: finitePsnrs.length,
        meanSsim,
        minSsim,
        pooledMse: Number(pooledMseRaw.toFixed(4)),
        pooledPsnr,
        meanLossyPsnr,
        minLossyPsnr,
        maxBlackPixelDelta,
        maxMeanRgbDiff,
        bucket: qualityBucket(meanSsim),
        perPage,
        renderError: null,
      };
    }
  } catch (err) {
    visual.renderError = String(err?.message || err);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  return {
    origBytes,
    compBytes,
    savingsPct,
    bloated,
    qpdf,
    pagesMatch: infoOrig.pages === infoComp.pages && infoOrig.pages > 0,
    pageSizeMatch: infoOrig.pageSize === infoComp.pageSize,
    pageRotMatch: infoOrig.pageRot === infoComp.pageRot,
    pagesBefore: infoOrig.pages,
    pagesAfter: infoComp.pages,
    pageSizeBefore: infoOrig.pageSize,
    pageSizeAfter: infoComp.pageSize,
    textFidelity,
    outlinesBefore: structOrig.outlinesCount,
    outlinesAfter: structComp.outlinesCount,
    outlinesPreservedRatio,
    linksBefore: structOrig.linkAnnotsCount,
    linksAfter: structComp.linkAnnotsCount,
    linksPreservedRatio,
    formCheck,
    smaskBefore: structOrig.smaskCount,
    smaskAfter: structComp.smaskCount,
    smaskDimMismatches: structComp.smaskDimMismatches,
    cmykImagesBefore: structOrig.cmykImageCount,
    cmykImagesAfter: structComp.cmykImageCount,
    visual,
  };
}
