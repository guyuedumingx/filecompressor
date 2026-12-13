#!/usr/bin/env node
// Deterministic generator & SHA-256 verifier for fc-bench-v3 (35 PDFs across 8 categories + optional 60MB/120MB stress files).
// Usage:
//   node benchmarks/fc-bench-v3/generate-corpus.mjs                  # Generate all 35 CI-standard PDFs
//   node benchmarks/fc-bench-v3/generate-corpus.mjs --verify         # Generate and assert 100% SHA-256 match vs manifest.json
//   node benchmarks/fc-bench-v3/generate-corpus.mjs --write-manifest # Generate, self-check with qpdf/pdfinfo/pdftotext, write manifest.json
//   node benchmarks/fc-bench-v3/generate-corpus.mjs --include-large  # Also generate 60 MB & 120 MB local stress PDFs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts, PDFName, PDFRawStream } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import * as fflate from 'fflate';
import {
  FIXED_DATE,
  createRng,
  withDeterministicRandom,
  makePhotoJpeg,
  makeAlphaOverlayPng,
  makeUiGraphicPng,
  embedGrayscaleFlateImage,
  embedCmykFlateImage,
  drawRawImageXObject,
  addPageTransparencyGroup,
  attachVerboseMetadata,
  addUriLink,
  addInternalLink,
  addPdfOutlines,
  drawInvisibleOcrLine,
  drawVectorChart,
  wrapText,
  rgb,
  cmyk,
} from './lib/pdf-builders.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const CORPUS_DIR = path.join(__dirname, 'corpus');
const MANIFEST_PATH = path.join(__dirname, 'manifest.json');

const FONT_PATHS = {
  dejavuSans: path.join(REPO_ROOT, 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf'),
  dejavuSansBold: path.join(REPO_ROOT, 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf'),
  dejavuSerif: path.join(REPO_ROOT, 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSerif.ttf'),
  dejavuMono: path.join(REPO_ROOT, 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSansMono.ttf'),
  dejavuMath: path.join(REPO_ROOT, 'node_modules/dejavu-fonts-ttf/ttf/DejaVuMathTeXGyre.ttf'),
  droidCjk: path.join(__dirname, 'fonts/droid-cjk-subset.ttf'),
};

const FONT_BYTES = {};
function loadFontBytes(key) {
  if (!FONT_BYTES[key]) {
    FONT_BYTES[key] = fs.readFileSync(FONT_PATHS[key]);
  }
  return FONT_BYTES[key];
}

function sha256Hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function initDoc(doc, title, subject, extraMetaBytes = 0) {
  doc.setTitle(title);
  doc.setSubject(subject);
  doc.setAuthor('FileCompressor fc-bench-v3 Corpus');
  doc.setProducer('fc-bench-v3');
  doc.setCreator('fc-bench-v3');
  doc.setCreationDate(FIXED_DATE);
  doc.setModificationDate(FIXED_DATE);
  if (extraMetaBytes >= 0) {
    attachVerboseMetadata(doc, title, subject, extraMetaBytes);
  }
}

// ---------- Category 1: Pure Text & Legal Contracts (5 files) ----------

async function buildLegalContract(id, opts) {
  return withDeterministicRandom(opts.seed, async () => {
    const doc = await PDFDocument.create();
    initDoc(doc, opts.title, opts.subject, opts.extraMetaBytes);
    const bodyFont = await doc.embedFont(opts.serif ? StandardFonts.TimesRoman : StandardFonts.Helvetica);
    const boldFont = await doc.embedFont(opts.serif ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold);
    const italicFont = await doc.embedFont(opts.serif ? StandardFonts.TimesRomanItalic : StandardFonts.HelveticaOblique);
    const monoFont = await doc.embedFont(StandardFonts.Courier);

    const clauses = [
      'DEFINITIONS AND INTERPRETATION. Capitalized terms used throughout this Agreement carry the meanings ascribed in Schedule A, regardless of whether referenced in singular or plural form, and apply uniformly to all executed Statements of Work.',
      'CONFIDENTIAL INFORMATION AND ZERO-UPLOAD OBLIGATIONS. Each Receiving Party shall protect all proprietary source code, financial ledgers, customer records, and cryptographic keys with no less than commercially reasonable care and shall execute local client-side processing whenever feasible.',
      'INTELLECTUAL PROPERTY OWNERSHIP AND LICENSE GRANT. Nothing in this instrument transfers ownership of pre-existing background algorithms, WebAssembly codec pipelines, or reproducible benchmark harnesses unless explicitly enumerated in a countersigned amendment.',
      'WARRANTIES, INDEMNIFICATION, AND LIMITATION OF LIABILITY. Except for willful misconduct or breach of confidentiality covenants, neither party shall be liable for indirect, incidental, consequential, or punitive damages exceeding aggregate fees paid during the preceding twelve calendar months.',
      'DATA PROTECTION, AUDIT RIGHTS, AND REGULATORY COMPLIANCE. Upon thirty days written notice, Customer may conduct a non-intrusive verification audit inspecting outbound network telemetry, retention schedules, and subprocessor certifications.',
      'TERM, TERMINATION, AND SURVIVAL OF OBLIGATIONS. Sections pertaining to confidentiality, governing law, dispute resolution, intellectual property ownership, and accrued payment obligations survive expiration or termination for five years.',
    ];

    for (let p = 0; p < opts.pages; p++) {
      const page = doc.addPage([612, 792]);
      // Header bar & running header
      page.drawText(`${opts.docCode} — ${opts.title}`, { x: 52, y: 760, size: 8.5, font: italicFont, color: rgb(0.35, 0.38, 0.44) });
      page.drawText(`Page ${p + 1} of ${opts.pages}`, { x: 505, y: 760, size: 8.5, font: bodyFont, color: rgb(0.35, 0.38, 0.44) });
      page.drawLine({ start: { x: 52, y: 752 }, end: { x: 560, y: 752 }, thickness: 0.6, color: rgb(0.72, 0.76, 0.82) });

      let y = 730;
      if (p === 0) {
        page.drawText(opts.title.toUpperCase(), { x: 52, y, size: 15, font: boldFont, color: rgb(0.08, 0.12, 0.2) });
        y -= 20;
        page.drawText(`Effective Date: January 1, 2026  |  Reference ID: ${opts.docCode}  |  Jurisdiction: Delaware, USA`, {
          x: 52, y, size: 9.5, font: italicFont, color: rgb(0.28, 0.32, 0.38),
        });
        y -= 22;
      }

      if (opts.marginLineNumbers) {
        for (let ln = 1; ln <= 28; ln++) {
          const ly = 720 - (ln - 1) * 23;
          page.drawText(String(ln).padStart(2, ' '), { x: 24, y: ly, size: 8, font: monoFont, color: rgb(0.45, 0.48, 0.52) });
        }
        page.drawLine({ start: { x: 44, y: 740 }, end: { x: 44, y: 72 }, thickness: 0.5, color: rgb(0.75, 0.78, 0.84) });
      }

      const blocksPerPage = opts.dense ? 5 : 4;
      for (let b = 0; b < blocksPerPage && y > 130; b++) {
        const secNum = `${p + 1}.${b + 1}`;
        page.drawText(`Section ${secNum} — Clause ${(p * blocksPerPage + b + 1)}`, {
          x: 52, y, size: opts.dense ? 9.5 : 10.5, font: boldFont, color: rgb(0.1, 0.16, 0.28),
        });
        y -= opts.dense ? 13 : 15;
        const text = `${clauses[(p + b) % clauses.length]} Addendum ref ${opts.docCode}-${secNum} confirms full enforceability across electronic execution platforms and archival PDF/A-compatible readers.`;
        const lines = wrapText(text, opts.dense ? 94 : 84);
        for (const line of lines) {
          if (y < 95) break;
          page.drawText(line, { x: 52, y, size: opts.dense ? 8.8 : 9.6, font: bodyFont, color: rgb(0.14, 0.16, 0.2) });
          y -= opts.dense ? 11.5 : 13.5;
        }
        y -= opts.dense ? 7 : 10;
      }

      // Structured vector table on even pages
      if (opts.withTables && p % 2 === 1 && y > 165) {
        const tx = 52, ty = y - 82, tw = 508, th = 82;
        page.drawRectangle({ x: tx, y: ty, width: tw, height: th, borderColor: rgb(0.4, 0.46, 0.54), borderWidth: 0.7 });
        page.drawRectangle({ x: tx, y: ty + th - 20, width: tw, height: 20, color: rgb(0.92, 0.94, 0.98) });
        const headers = ['Schedule Item', 'Obligation Tier', 'Retention Window', 'Verification Control'];
        headers.forEach((h, i) => {
          page.drawText(h, { x: tx + 8 + i * 127, y: ty + th - 14, size: 8.5, font: boldFont });
        });
        for (let r = 0; r < 3; r++) {
          const ry = ty + th - 36 - r * 18;
          page.drawLine({ start: { x: tx, y: ry + 13 }, end: { x: tx + tw, y: ry + 13 }, thickness: 0.4, color: rgb(0.75, 0.79, 0.85) });
          const vals = [`Control ${p + 1}-${r + 1}`, r === 0 ? 'Mandatory' : 'Standard', `${(r + 1) * 12} Months`, 'SHA-256 Audit Log'];
          vals.forEach((v, i) => page.drawText(v, { x: tx + 8 + i * 127, y: ry, size: 8, font: bodyFont }));
        }
      }

      // Signature block on final page
      if (p === opts.pages - 1) {
        page.drawLine({ start: { x: 52, y: 118 }, end: { x: 260, y: 118 }, thickness: 0.8, color: rgb(0.2, 0.24, 0.3) });
        page.drawLine({ start: { x: 330, y: 118 }, end: { x: 540, y: 118 }, thickness: 0.8, color: rgb(0.2, 0.24, 0.3) });
        page.drawText('Authorized Signatory — Party A (Provider)', { x: 52, y: 104, size: 8.5, font: boldFont });
        page.drawText('Authorized Signatory — Party B (Customer)', { x: 330, y: 104, size: 8.5, font: boldFont });
      }

      // Footer
      page.drawLine({ start: { x: 52, y: 56 }, end: { x: 560, y: 56 }, thickness: 0.5, color: rgb(0.78, 0.82, 0.87) });
      page.drawText(`Confidential Legal Specimen · ${opts.docCode} · Selectable Vector Text Integrity Token: LEGAL-${id}-P${p + 1}`, {
        x: 52, y: 42, size: 7.5, font: monoFont, color: rgb(0.4, 0.44, 0.5),
      });
    }

    if (opts.alreadyCompact) {
      // Pre-compress with object streams & clean metadata so no-bloat guard is exercised
      doc.catalog.delete(PDFName.of('Metadata'));
      doc.catalog.delete(PDFName.of('PieceInfo'));
      return doc.save({ useObjectStreams: true, addDefaultPage: false });
    }
    return doc.save({ useObjectStreams: false, addDefaultPage: false });
  });
}

// ---------- Category 2: Academic Papers & Vector Charts (5 files) ----------

async function buildAcademicPaper(id, opts) {
  return withDeterministicRandom(opts.seed, async () => {
    const doc = await PDFDocument.create();
    doc.registerFontkit(fontkit);
    initDoc(doc, opts.title, opts.subject, 2048);

    const bodyFont = await doc.embedFont(loadFontBytes(opts.useSerif ? 'dejavuSerif' : 'dejavuSans'), { subset: true });
    const boldFont = await doc.embedFont(loadFontBytes('dejavuSansBold'), { subset: true });
    const mathFont = await doc.embedFont(loadFontBytes('dejavuMath'), { subset: true });

    let embeddedFig = null;
    let embeddedPng = null;
    if (opts.withRasterFigures) {
      embeddedFig = await doc.embedJpg(makePhotoJpeg(1400, 920, opts.seed + 71, 96, 'landscape'));
      embeddedPng = await doc.embedPng(makeUiGraphicPng(1100, 700, opts.seed + 83));
    }

    const equations = [
      'L(θ) = (1/N) ∑ᵢ₌₁ᴺ [ −yᵢ log(σ(f_θ(xᵢ))) ] + λ‖θ‖₂²   (∀ λ ≥ 0)',
      'SSIM(x, y) = (2μₓμᵧ + C₁)(2σₓᵧ + C₂) / ((μₓ² + μᵧ² + C₁)(σₓ² + σᵧ² + C₂))',
      'PSNR = 10 · log₁₀(MAX² / MSE) ≈ 20 · log₁₀(255) − 10 · log₁₀(MSE) dB',
      '∫₀^∞ e^(−αt) cos(ωt) dt = α / (α² + ω²),   ∇·E = ρ/ε₀,   ∂u/∂t = κ∇²u',
    ];

    const paragraphs = [
      'Modern browser-native WebAssembly pipelines enable deterministic signal analysis and image quantization without transmitting sensitive documents to remote inference clusters. By evaluating rate-distortion frontiers across heterogeneous page structures, practitioners can separate lossless object-stream gains from perceptual raster savings.',
      'Empirical measurements across Greek, mathematical, and vector-heavy manuscripts show that naive full-page rasterization degrades stroke acuity while inflating byte counts on text-dominant pages. Selective XObject recompression preserves vector Bézier paths, subset TrueType outlines, and cross-reference annotations.',
      'To ensure reproducibility across ARM64 and x86_64 execution environments, all synthetic telemetry curves, scatter distributions, and error intervals are derived from seeded linear congruential generators with explicit bounding boxes and verified UTF-8 text extraction.',
    ];

    const pages = [];
    for (let p = 0; p < opts.pages; p++) {
      pages.push(doc.addPage([612, 792]));
    }

    for (let p = 0; p < opts.pages; p++) {
      const page = pages[p];
      page.drawText(`Journal of Reproducible Compression Systems · Vol. 14 (2026) · ${opts.paperCode}`, {
        x: 46, y: 764, size: 8, font: bodyFont, color: rgb(0.38, 0.42, 0.48),
      });
      page.drawText(`${p + 1}`, { x: 558, y: 764, size: 8.5, font: boldFont, color: rgb(0.25, 0.3, 0.36) });

      let topY = 740;
      if (p === 0) {
        page.drawText(opts.title, { x: 46, y: topY, size: 13.5, font: boldFont, color: rgb(0.06, 0.1, 0.18) });
        topY -= 18;
        page.drawText('A. Research, B. Verification, C. OpenBench Consortium — DOI: 10.5555/fcbench.v3.' + id, {
          x: 46, y: topY, size: 8.5, font: bodyFont, color: rgb(0.25, 0.33, 0.48),
        });
        addUriLink(doc, page, [46, topY - 2, 420, topY + 11], `https://filecompressor.dev/compression-benchmark#paper-${id}`);
        topY -= 20;
        // Abstract box
        page.drawRectangle({ x: 46, y: topY - 56, width: 520, height: 56, color: rgb(0.96, 0.97, 0.99), borderColor: rgb(0.8, 0.85, 0.92), borderWidth: 0.6 });
        page.drawText('Abstract — We evaluate matched-quality (SSIM/PSNR) compression across multi-column academic PDFs containing', { x: 54, y: topY - 16, size: 8.2, font: bodyFont });
        page.drawText('Unicode mathematical operators (α, β, γ, Δ, π, ∑, ∫, ≈, ≠, ≤, ≥), vector plots, and clickable bibliographic citations.', { x: 54, y: topY - 30, size: 8.2, font: bodyFont });
        page.drawText(`Keywords: WebAssembly, SSIM, PSNR, Vector Fidelity, Token ACADEMIC-${id}-ABSTRACT`, { x: 54, y: topY - 44, size: 8, font: boldFont, color: rgb(0.16, 0.28, 0.56) });
        topY -= 72;
      }

      // Two-column body text
      const colX = [46, 314];
      const colW = 252;
      for (let col = 0; col < 2; col++) {
        let cy = topY;
        const secLabel = `${p + 1}.${col + 1} ${col === 0 ? 'Analytical Formulation' : 'Experimental Observations'}`;
        page.drawText(secLabel, { x: colX[col], y: cy, size: 9.5, font: boldFont, color: rgb(0.1, 0.15, 0.26) });
        cy -= 14;
        const para = paragraphs[(p + col) % paragraphs.length] + ` Section ${p + 1}.${col + 1} confirms ΔSSIM < 0.002 across vector paths.`;
        const lines = wrapText(para, 42);
        for (const l of lines) {
          if (cy < 365) break;
          page.drawText(l, { x: colX[col], y: cy, size: 8.3, font: bodyFont, color: rgb(0.14, 0.16, 0.2) });
          cy -= 11.2;
        }
        cy -= 6;
        if (cy > 375) {
          const eq = equations[(p + col) % equations.length];
          page.drawRectangle({ x: colX[col], y: cy - 18, width: colW, height: 22, color: rgb(0.97, 0.98, 1), borderColor: rgb(0.84, 0.88, 0.94), borderWidth: 0.5 });
          page.drawText(eq.slice(0, 44), { x: colX[col] + 5, y: cy - 10, size: 7.6, font: mathFont, color: rgb(0.08, 0.14, 0.28) });
        }
      }

      // Lower half: Vector charts, geometric mesh, or raster figures
      if (opts.withRasterFigures && p % 2 === 0 && embeddedFig) {
        page.drawImage(embeddedFig, { x: 46, y: 120, width: 252, height: 165 });
        page.drawImage(embeddedPng, { x: 314, y: 120, width: 252, height: 165 });
        page.drawText(`Figure ${p + 1}a: Qualitative reconstruction (JPEG)`, { x: 46, y: 104, size: 8, font: bodyFont });
        page.drawText(`Figure ${p + 1}b: Latency breakdown (PNG)`, { x: 314, y: 104, size: 8, font: bodyFont });
      } else if (opts.geometryMesh) {
        // Dense vector geometric mesh & polygon triangulation
        const gx = 54, gy = 108, gw = 504, gh = 220;
        page.drawRectangle({ x: gx, y: gy, width: gw, height: gh, color: rgb(0.99, 0.995, 1), borderColor: rgb(0.72, 0.78, 0.86), borderWidth: 0.7 });
        const rng = createRng(opts.seed + p * 31);
        const pts = [];
        for (let i = 0; i < 28; i++) {
          pts.push({
            x: Math.round((gx + 18 + rng() * (gw - 36)) * 100) / 100,
            y: Math.round((gy + 18 + rng() * (gh - 36)) * 100) / 100,
          });
        }
        for (let i = 0; i < pts.length; i++) {
          for (let j = i + 1; j < Math.min(pts.length, i + 6); j++) {
            page.drawLine({
              start: pts[i],
              end: pts[j],
              thickness: 0.55,
              color: (i + j) % 2 === 0 ? rgb(0.16, 0.42, 0.86) : rgb(0.09, 0.64, 0.56),
            });
          }
          page.drawCircle({ x: pts[i].x, y: pts[i].y, size: 2.6, color: rgb(0.84, 0.22, 0.28) });
        }
        page.drawText(`Figure ${p + 1}: Delaunay-like synthetic vector triangulation mesh (${pts.length} vertices, 130+ vector edges)`, {
          x: 54, y: 92, size: 8, font: bodyFont, color: rgb(0.25, 0.3, 0.38),
        });
      } else {
        drawVectorChart(page, bodyFont, {
          x: 46,
          y: 112,
          w: 252,
          h: 215,
          title: `Fig ${p + 1}a: Rate-Distortion (${opts.chartKinds[0]})`,
          seed: opts.seed + p * 17,
          kind: opts.chartKinds[0],
        });
        drawVectorChart(page, bodyFont, {
          x: 314,
          y: 112,
          w: 252,
          h: 215,
          title: `Fig ${p + 1}b: Fidelity Distribution (${opts.chartKinds[1]})`,
          seed: opts.seed + p * 29 + 5,
          kind: opts.chartKinds[1],
        });
      }

      // References & clickable URI + internal links at bottom
      const refY = 64;
      page.drawLine({ start: { x: 46, y: refY + 14 }, end: { x: 566, y: refY + 14 }, thickness: 0.5, color: rgb(0.8, 0.84, 0.9) });
      page.drawText(`[Ref ${p + 1}] Wang et al. Image Quality Assessment: From Error Visibility to Structural Similarity (IEEE TIP).`, {
        x: 46, y: refY, size: 7.5, font: bodyFont, color: rgb(0.12, 0.3, 0.72),
      });
      addUriLink(doc, page, [46, refY - 2, 460, refY + 9], `https://filecompressor.dev/pdf?ref=${id}-${p + 1}`);
      if (p < opts.pages - 1) {
        page.drawText('Next Section ->', { x: 500, y: refY, size: 7.5, font: boldFont, color: rgb(0.1, 0.38, 0.82) });
        addInternalLink(doc, page, [498, refY - 2, 566, refY + 9], pages[p + 1], 760);
      }
    }

    return doc.save({ useObjectStreams: false, addDefaultPage: false });
  });
}

// ---------- Category 3: Long-Form E-Books & Technical Manuals (5 files, 52-120 pages) ----------

async function buildEbookManual(id, opts) {
  return withDeterministicRandom(opts.seed, async () => {
    const doc = await PDFDocument.create();
    initDoc(doc, opts.title, opts.subject, 4096);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const mono = await doc.embedFont(StandardFonts.Courier);

    // Pre-generate shared image assets
    const bannerPngBytes = opts.withRepeatedLogo ? makeUiGraphicPng(720, 180, opts.seed + 11) : null;
    const plateJpgs = [];
    if (opts.plateCount > 0) {
      for (let i = 0; i < opts.plateCount; i++) {
        plateJpgs.push(await doc.embedJpg(makePhotoJpeg(1280, 840, opts.seed + 100 + i * 19, 95, 'landscape')));
      }
    }
    const screenPng = opts.withScreenshots ? await doc.embedPng(makeUiGraphicPng(1080, 680, opts.seed + 221)) : null;

    const pages = [];
    for (let i = 0; i < opts.pages; i++) pages.push(doc.addPage([612, 792]));

    // Page 0: Cover
    const cover = pages[0];
    cover.drawRectangle({ x: 0, y: 0, width: 612, height: 792, color: rgb(0.08, 0.13, 0.24) });
    cover.drawRectangle({ x: 48, y: 520, width: 516, height: 6, color: rgb(0.12, 0.72, 0.65) });
    cover.drawText('FC-BENCH-V3 TECHNICAL EDITION', { x: 48, y: 650, size: 11, font: bold, color: rgb(0.55, 0.85, 0.92) });
    cover.drawText(opts.title, { x: 48, y: 590, size: 22, font: bold, color: rgb(1, 1, 1) });
    cover.drawText(opts.subject, { x: 48, y: 552, size: 11.5, font, color: rgb(0.82, 0.88, 0.95) });
    cover.drawText(`${opts.pages} Pages · ${opts.chapters} Chapters · Full PDF Outlines & Internal Link Annotations`, {
      x: 48, y: 120, size: 10, font: mono, color: rgb(0.72, 0.8, 0.9),
    });

    // Page 1: Clickable Table of Contents
    const tocPage = pages[1];
    tocPage.drawText('Table of Contents (Clickable Internal /GoTo Links)', { x: 48, y: 742, size: 15, font: bold, color: rgb(0.08, 0.14, 0.26) });
    tocPage.drawLine({ start: { x: 48, y: 732 }, end: { x: 564, y: 732 }, thickness: 1, color: rgb(0.15, 0.45, 0.85) });

    const bodyPages = opts.pages - 2;
    const pagesPerChapter = Math.floor(bodyPages / opts.chapters);
    const outlineTree = [{ title: 'Cover & Table of Contents', pageIndex: 0 }];

    for (let ch = 0; ch < opts.chapters; ch++) {
      const startPage = 2 + ch * pagesPerChapter;
      const chTitle = `Chapter ${ch + 1}: ${opts.chapterNames[ch % opts.chapterNames.length]}`;
      const tocY = 702 - ch * 24;
      if (tocY > 70) {
        tocPage.drawText(chTitle, { x: 54, y: tocY, size: 10.5, font: bold, color: rgb(0.1, 0.32, 0.72) });
        tocPage.drawText(`p. ${startPage + 1}`, { x: 520, y: tocY, size: 10, font: mono, color: rgb(0.3, 0.35, 0.42) });
        addInternalLink(doc, tocPage, [52, tocY - 3, 558, tocY + 12], pages[startPage], 760);
      }

      const sub1 = Math.min(opts.pages - 1, startPage + 1);
      const sub2 = Math.min(opts.pages - 1, startPage + Math.max(1, Math.floor(pagesPerChapter / 2)));
      outlineTree.push({
        title: chTitle,
        pageIndex: startPage,
        children: [
          { title: `${ch + 1}.1 Architecture & Core Invariants`, pageIndex: sub1 },
          { title: `${ch + 1}.2 Operational Benchmarks & Tuning`, pageIndex: sub2 },
        ],
      });
    }

    // Fill body pages
    const prose = [
      'Local browser-side processing eliminates upload bottlenecks while preserving deterministic document structures. Across long-form technical publications, maintaining accurate cross-reference tables, outline trees, and page-level annotation dictionaries is essential for reader navigation.',
      'When compressing multi-chapter manuals with embedded graphics, duplicate header logos and repeated vector icons should be deduplicated into shared XObjects rather than rasterized per page. Vector code snippets and prose remain crisp at any zoom factor.',
      'Operational telemetry indicates that streaming object-graph serialization keeps memory predictable even past one hundred pages, provided large raster illustrations are selectively downsampled according to effective display resolution.',
    ];

    for (let pIdx = 2; pIdx < opts.pages; pIdx++) {
      const page = pages[pIdx];
      const chIdx = Math.min(opts.chapters - 1, Math.floor((pIdx - 2) / pagesPerChapter));
      const isChOpener = (pIdx - 2) % pagesPerChapter === 0 && chIdx < opts.chapters;

      // Running header + back-to-TOC link
      page.drawText(`${opts.title} · Ch.${chIdx + 1}`, { x: 48, y: 762, size: 8, font, color: rgb(0.4, 0.45, 0.52) });
      page.drawText('Back to TOC', { x: 460, y: 762, size: 8, font: bold, color: rgb(0.12, 0.36, 0.78) });
      addInternalLink(doc, page, [458, 759, 518, 772], tocPage, 760);
      page.drawText(`${pIdx + 1}`, { x: 542, y: 762, size: 8.5, font: bold });
      page.drawLine({ start: { x: 48, y: 754 }, end: { x: 564, y: 754 }, thickness: 0.5, color: rgb(0.8, 0.84, 0.9) });

      let y = 732;
      if (isChOpener) {
        // Embed duplicate banner as independent XObject on each chapter opener to test dedup!
        if (bannerPngBytes) {
          const dupBanner = await doc.embedPng(bannerPngBytes);
          page.drawImage(dupBanner, { x: 48, y: 654, width: 516, height: 84 });
          y = 634;
        }
        page.drawText(`Chapter ${chIdx + 1}: ${opts.chapterNames[chIdx % opts.chapterNames.length]}`, {
          x: 48, y, size: 15, font: bold, color: rgb(0.08, 0.14, 0.28),
        });
        y -= 24;
      }

      const blocks = opts.codeBlocks ? 2 : 3;
      for (let b = 0; b < blocks && y > 290; b++) {
        page.drawText(`Section ${chIdx + 1}.${(pIdx % 5) + 1}.${b + 1} — Specification Note`, {
          x: 48, y, size: 10, font: bold, color: rgb(0.14, 0.2, 0.32),
        });
        y -= 14;
        const lines = wrapText(`${prose[(pIdx + b) % prose.length]} Page marker EBOOK-${id}-P${pIdx + 1}.`, 88);
        for (const l of lines) {
          page.drawText(l, { x: 48, y, size: 9.2, font, color: rgb(0.15, 0.18, 0.22) });
          y -= 12.5;
        }
        y -= 8;
      }

      if (opts.codeBlocks && y > 170) {
        page.drawRectangle({ x: 48, y: y - 92, width: 516, height: 92, color: rgb(0.95, 0.96, 0.98), borderColor: rgb(0.8, 0.84, 0.9), borderWidth: 0.6 });
        const codeLines = [
          `// Endpoint /v3/compress/pdf?preset=balanced&page=${pIdx + 1}`,
          `export async function compressChapter_${chIdx + 1}(bytes, opts) {`,
          `  const report = await pipeline.run(bytes, { maxDim: 1550, quality: 72 });`,
          `  assert(report.outlinesCount === ${opts.chapters * 3 + 1} && report.textFidelity >= 0.99);`,
          `  return report.outputBytes;`,
          `}`,
        ];
        codeLines.forEach((cl, i) => {
          page.drawText(cl, { x: 58, y: y - 16 - i * 13, size: 8.2, font: mono, color: rgb(0.12, 0.18, 0.3) });
        });
        y -= 106;
      }

      if (plateJpgs.length > 0 && pIdx % 4 === 0 && y > 120) {
        const img = plateJpgs[(pIdx / 4) % plateJpgs.length];
        page.drawImage(img, { x: 48, y: 78, width: 320, height: 210 });
        page.drawText(`Plate ${Math.floor(pIdx / 4)}: Illustrated reference sample`, { x: 380, y: 180, size: 8.5, font: bold });
      } else if (screenPng && pIdx % 5 === 1 && y > 120) {
        page.drawImage(screenPng, { x: 48, y: 80, width: 340, height: 214 });
        addUriLink(doc, page, [400, 170, 550, 186], `https://filecompressor.dev/docs/ch-${chIdx + 1}`);
        page.drawText('Online Docs Link ->', { x: 400, y: 174, size: 8.5, font: bold, color: rgb(0.12, 0.36, 0.78) });
      } else if (pIdx % 3 === 0 && y > 120) {
        drawVectorChart(page, font, { x: 48, y: 78, w: 516, h: 170, title: `Diagram ${pIdx}: Throughput & Memory Profile`, seed: opts.seed + pIdx, kind: pIdx % 2 === 0 ? 'line' : 'bar' });
      }
    }

    const outlinesCount = addPdfOutlines(doc, outlineTree);
    const saved = await doc.save({ useObjectStreams: false, addDefaultPage: false });
    return { bytes: saved, expectedOutlines: outlinesCount };
  });
}

// ---------- Category 4: Color Scans & Mobile Camera Documents (5 files) ----------

async function buildScannedPdf(id, opts) {
  return withDeterministicRandom(opts.seed, async () => {
    const doc = await PDFDocument.create();
    initDoc(doc, opts.title, opts.subject, 2048);
    const font = await doc.embedFont(StandardFonts.Helvetica);

    for (let p = 0; p < opts.pages; p++) {
      const page = doc.addPage(opts.landscape ? [792, 612] : [612, 792]);
      const { width: pw, height: ph } = page.getSize();

      if (opts.grayscaleFlate) {
        const ref = embedGrayscaleFlateImage(doc, opts.imgW, opts.imgH, opts.seed + p * 37);
        drawRawImageXObject(page, `ImGray${p}`, ref, 0, 0, pw, ph);
      } else {
        const jpgBytes = makePhotoJpeg(opts.imgW, opts.imgH, opts.seed + p * 41, opts.jpegQuality ?? 95, opts.style);
        const emb = await doc.embedJpg(jpgBytes);
        page.drawImage(emb, { x: 0, y: 0, width: pw, height: ph });
      }

      if (opts.withInvisibleOcr) {
        // Sandwich PDF: invisible selectable OCR text layer (rendering mode 3 Tr)
        drawInvisibleOcrLine(page, font, `OCR SANDWICH LAYER PAGE ${p + 1} — SCANNED ARCHIVE RECORD ${opts.docCode}`, 48, ph - 82, 12);
        drawInvisibleOcrLine(page, font, `Verification Token OCR-${id}-P${p + 1}: Client-side compression must preserve invisible selectable OCR text streams.`, 48, ph - 120, 10);
        drawInvisibleOcrLine(page, font, `Invoice Total: $4,820.50 USD · Approval Code: FC-BENCH-V3-OCR-${p + 1}`, 48, ph - 160, 10);
      }
    }

    return doc.save({ useObjectStreams: false, addDefaultPage: false });
  });
}

// ---------- Category 5: Design Proofs, Transparency & Complex Color Spaces (5 files) ----------

async function buildDesignPdf(id, opts) {
  return withDeterministicRandom(opts.seed, async () => {
    const doc = await PDFDocument.create();
    initDoc(doc, opts.title, opts.subject, 3072);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);

    for (let p = 0; p < opts.pages; p++) {
      const page = doc.addPage([612, 792]);

      if (opts.mode === 'alpha-png') {
        addPageTransparencyGroup(doc, page);
        // Bright colored backdrop so any alpha-turned-black bug creates huge dark-pixel anomaly!
        const bgJpg = await doc.embedJpg(makePhotoJpeg(1400, 950, opts.seed + p * 19, 94, 'landscape'));
        page.drawRectangle({ x: 0, y: 0, width: 612, height: 792, color: rgb(0.95, 0.97, 1) });
        page.drawImage(bgJpg, { x: 36, y: 360, width: 540, height: 360 });
        const badgePng = await doc.embedPng(makeAlphaOverlayPng(640, 640, opts.seed + p * 7, 'badge'));
        const ribbonPng = await doc.embedPng(makeAlphaOverlayPng(920, 320, opts.seed + p * 13, 'ribbon'));
        page.drawImage(badgePng, { x: 80, y: 410, width: 220, height: 220 });
        page.drawImage(ribbonPng, { x: 66, y: 120, width: 480, height: 170 });
        page.drawText(`Alpha /SMask Overlay Proof — Page ${p + 1} (Token DESIGN-${id}-P${p + 1})`, {
          x: 42, y: 742, size: 13, font: bold, color: rgb(0.08, 0.14, 0.28),
        });
        page.drawText('Outer corners of RGBA PNG overlays MUST remain transparent (never solid black).', {
          x: 42, y: 66, size: 10, font, color: rgb(0.15, 0.2, 0.3),
        });
      } else if (opts.mode === 'extgstate') {
        addPageTransparencyGroup(doc, page);
        page.drawRectangle({ x: 0, y: 0, width: 612, height: 792, color: rgb(0.97, 0.98, 0.99) });
        // Background vector grid
        for (let gx = 40; gx <= 572; gx += 24) {
          page.drawLine({ start: { x: gx, y: 80 }, end: { x: gx, y: 710 }, thickness: 0.5, color: rgb(0.8, 0.85, 0.92) });
        }
        // Overlapping semi-transparent ExtGState vector cards & circles
        page.drawRectangle({ x: 64, y: 440, width: 280, height: 190, color: rgb(0.12, 0.45, 0.95), opacity: 0.45 });
        page.drawRectangle({ x: 210, y: 390, width: 310, height: 200, color: rgb(0.94, 0.35, 0.18), opacity: 0.5 });
        page.drawCircle({ x: 300, y: 500, size: 105, color: rgb(0.08, 0.76, 0.58), opacity: 0.42 });
        page.drawRectangle({ x: 90, y: 170, width: 432, height: 145, color: rgb(1, 1, 1), opacity: 0.72, borderColor: rgb(0.15, 0.3, 0.6), borderWidth: 1.5, borderOpacity: 0.65 });
        const smaskPng = await doc.embedPng(makeAlphaOverlayPng(560, 560, opts.seed + p * 23, 'badge'));
        page.drawImage(smaskPng, { x: 350, y: 150, width: 165, height: 165, opacity: 0.85 });
        page.drawText(`ExtGState Transparency & Glass Overlay — Page ${p + 1}`, { x: 48, y: 742, size: 13, font: bold });
        page.drawText(`Vector opacity /ca=0.42..0.72, /CA=0.65 preserved · Token DESIGN-${id}-P${p + 1}`, { x: 108, y: 245, size: 10, font });
      } else if (opts.mode === 'cmyk-proof') {
        // Genuine DeviceCMYK vector swatches + DeviceCMYK 4-channel Flate raster image
        page.drawRectangle({ x: 36, y: 690, width: 120, height: 42, color: cmyk(1, 0, 0, 0) });
        page.drawRectangle({ x: 176, y: 690, width: 120, height: 42, color: cmyk(0, 1, 0, 0) });
        page.drawRectangle({ x: 316, y: 690, width: 120, height: 42, color: cmyk(0, 0, 1, 0) });
        page.drawRectangle({ x: 456, y: 690, width: 120, height: 42, color: cmyk(0, 0, 0, 0.85) });
        const cmykRef = embedCmykFlateImage(doc, 1100, 760, opts.seed + p * 29, false);
        drawRawImageXObject(page, `ImCmyk${p}`, cmykRef, 42, 230, 528, 380);
        // Crop marks
        for (const [cx, cy] of [[24, 768], [588, 768], [24, 24], [588, 24]]) {
          page.drawLine({ start: { x: cx - 10, y: cy }, end: { x: cx + 10, y: cy }, thickness: 0.7, color: cmyk(0, 0, 0, 1) });
          page.drawLine({ start: { x: cx, y: cy - 10 }, end: { x: cx, y: cy + 10 }, thickness: 0.7, color: cmyk(0, 0, 0, 1) });
        }
        page.drawText(`DeviceCMYK Prepress Proof — Page ${p + 1} (Token DESIGN-${id}-P${p + 1})`, { x: 42, y: 748, size: 13, font: bold, color: cmyk(0, 0, 0, 0.95) });
        page.drawText('Contains genuine 4-channel DeviceCMYK raster XObject + DeviceCMYK vector fills.', { x: 42, y: 185, size: 10, font, color: cmyk(0.8, 0.3, 0, 0.2) });
      } else if (opts.mode === 'cmyk-decode') {
        // DeviceCMYK image with inverted /Decode [1 0 1 0 1 0 1 0] + RGB photo
        const cmykInvRef = embedCmykFlateImage(doc, 1000, 680, opts.seed + p * 31, true);
        drawRawImageXObject(page, `ImCmykInv${p}`, cmykInvRef, 42, 410, 528, 310);
        const rgbPhoto = await doc.embedJpg(makePhotoJpeg(1200, 760, opts.seed + p * 53, 95, 'landscape'));
        page.drawImage(rgbPhoto, { x: 42, y: 110, width: 528, height: 270 });
        page.drawText(`DeviceCMYK Inverted /Decode + RGB Mixed Brochure — Page ${p + 1}`, { x: 42, y: 745, size: 13, font: bold });
        page.drawText(`Token DESIGN-${id}-P${p + 1}: Inverted /Decode [1 0 1 0 1 0 1 0] must render identical colors.`, { x: 42, y: 76, size: 9.5, font });
      } else {
        // Layered poster with HIGH-RES (>1600px) RGBA PNG /SMask over high-res JPEG backdrop!
        // Specifically tests SMask dimension alignment when an engine tries to downsample images!
        addPageTransparencyGroup(doc, page);
        const bg = await doc.embedJpg(makePhotoJpeg(1920, 1280, opts.seed + p * 43, 96, 'landscape'));
        page.drawImage(bg, { x: 24, y: 160, width: 564, height: 540 });
        const hiResAlpha = await doc.embedPng(makeAlphaOverlayPng(1680, 1120, opts.seed + p * 59, 'ribbon'));
        page.drawImage(hiResAlpha, { x: 48, y: 240, width: 516, height: 344 });
        page.drawRectangle({ x: 48, y: 76, width: 516, height: 64, color: rgb(0.08, 0.14, 0.28), opacity: 0.88 });
        page.drawText(`High-Res SMask Poster (1680x1120 RGBA over 1920x1280 JPEG) — Page ${p + 1}`, {
          x: 62, y: 114, size: 11, font: bold, color: rgb(1, 1, 1),
        });
        page.drawText(`Token DESIGN-${id}-P${p + 1} · SMask & base image dimensions must stay synchronized`, {
          x: 62, y: 92, size: 9, font, color: rgb(0.75, 0.9, 1),
        });
      }
    }

    return doc.save({ useObjectStreams: false, addDefaultPage: false });
  });
}

// ---------- Category 6: Interactive AcroForm PDFs (4 files) ----------

async function buildInteractiveFormPdf(id, opts) {
  return withDeterministicRandom(opts.seed, async () => {
    const doc = await PDFDocument.create();
    initDoc(doc, opts.title, opts.subject, 2048);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const form = doc.getForm();
    const expectedFields = [];

    const bannerImg = opts.withImages ? await doc.embedJpg(makePhotoJpeg(1600, 420, opts.seed + 17, 96, 'landscape')) : null;
    const logoPng = opts.withImages ? await doc.embedPng(makeAlphaOverlayPng(320, 320, opts.seed + 29, 'badge')) : null;

    for (let p = 0; p < opts.pages; p++) {
      const page = doc.addPage([612, 792]);
      let y = 746;

      if (p === 0 && bannerImg) {
        page.drawImage(bannerImg, { x: 36, y: 656, width: 540, height: 108 });
        if (logoPng) page.drawImage(logoPng, { x: 48, y: 670, width: 80, height: 80 });
        y = 632;
      }

      page.drawText(`${opts.title} — Page ${p + 1}/${opts.pages}`, { x: 44, y, size: 14, font: bold, color: rgb(0.08, 0.14, 0.28) });
      y -= 24;

      if (opts.scanAttachmentPages && p >= opts.pages - opts.scanAttachmentPages) {
        const scanImg = await doc.embedJpg(makePhotoJpeg(1900, 1400, opts.seed + p * 61, 95, 'scan'));
        page.drawText(`Supporting Evidence Scan Attachment (Page ${p + 1}) · Token FORM-${id}-SCAN-${p + 1}`, { x: 44, y, size: 10, font });
        page.drawImage(scanImg, { x: 44, y: 120, width: 524, height: 570 });
        continue;
      }

      // 2 Text fields per form page
      const tf1Name = `applicant_name_p${p + 1}`;
      const tf1Val = `Jordan Mercer (${opts.formCode}-P${p + 1})`;
      page.drawText(`Full Legal Name (Page ${p + 1}):`, { x: 44, y, size: 10, font: bold });
      const tf1 = form.createTextField(tf1Name);
      tf1.setText(tf1Val);
      tf1.addToPage(page, { x: 220, y: y - 5, width: 320, height: 22, borderColor: rgb(0.3, 0.4, 0.55), borderWidth: 1 });
      expectedFields.push({ name: tf1Name, type: 'PDFTextField', value: tf1Val });
      y -= 38;

      const tf2Name = `reference_id_p${p + 1}`;
      const tf2Val = `FC-V3-${id}-00${p + 1}`;
      page.drawText('Account / Reference ID:', { x: 44, y, size: 10, font: bold });
      const tf2 = form.createTextField(tf2Name);
      tf2.setText(tf2Val);
      tf2.addToPage(page, { x: 220, y: y - 5, width: 220, height: 22, borderColor: rgb(0.3, 0.4, 0.55), borderWidth: 1 });
      expectedFields.push({ name: tf2Name, type: 'PDFTextField', value: tf2Val });
      y -= 42;

      // 2 CheckBoxes (one checked, one unchecked)
      const cb1Name = `consent_local_p${p + 1}`;
      const cb1 = form.createCheckBox(cb1Name);
      cb1.addToPage(page, { x: 44, y: y - 2, width: 16, height: 16, borderColor: rgb(0.2, 0.3, 0.5), borderWidth: 1 });
      cb1.check();
      page.drawText('Confirm local zero-upload verification compliance (pre-checked)', { x: 70, y: y + 2, size: 9.5, font });
      expectedFields.push({ name: cb1Name, type: 'PDFCheckBox', checked: true });
      y -= 28;

      const cb2Name = `opt_expedited_p${p + 1}`;
      const cb2 = form.createCheckBox(cb2Name);
      cb2.addToPage(page, { x: 44, y: y - 2, width: 16, height: 16, borderColor: rgb(0.2, 0.3, 0.5), borderWidth: 1 });
      page.drawText('Request expedited manual review (pre-unchecked)', { x: 70, y: y + 2, size: 9.5, font });
      expectedFields.push({ name: cb2Name, type: 'PDFCheckBox', checked: false });
      y -= 38;

      // Radio group on page 0 or 1
      if (p < 2) {
        const rgName = `filing_tier_p${p + 1}`;
        const rg = form.createRadioGroup(rgName);
        page.drawText('Select Filing Priority:', { x: 44, y, size: 10, font: bold });
        y -= 24;
        const radioOpts = ['Standard', 'Priority', 'Enterprise'];
        radioOpts.forEach((optLbl, idx) => {
          rg.addOptionToPage(optLbl, page, { x: 44 + idx * 135, y: y - 2, width: 14, height: 14 });
          page.drawText(optLbl, { x: 66 + idx * 135, y: y + 1, size: 9.5, font });
        });
        rg.select('Priority');
        expectedFields.push({ name: rgName, type: 'PDFRadioGroup', selected: 'Priority' });
        y -= 38;
      }

      // Dropdown on page 0 or 1
      if (p < 2) {
        const ddName = `region_select_p${p + 1}`;
        const dd = form.createDropdown(ddName);
        dd.addOptions(['North America', 'European Union', 'Asia-Pacific', 'United Kingdom']);
        dd.select('European Union');
        page.drawText('Jurisdiction Region:', { x: 44, y, size: 10, font: bold });
        dd.addToPage(page, { x: 220, y: y - 5, width: 220, height: 22, borderColor: rgb(0.3, 0.4, 0.55), borderWidth: 1 });
        expectedFields.push({ name: ddName, type: 'PDFDropdown', selected: ['European Union'] });
        y -= 42;
      }

      // Multiline notes box on page 0
      if (p === 0) {
        const mlName = 'applicant_notes';
        const ml = form.createTextField(mlName);
        ml.enableMultiline();
        const mlVal = `Interactive AcroForm specimen ${opts.formCode}. Preserves field names, values, and appearance streams.`;
        ml.setText(mlVal);
        page.drawText('Additional Remarks (Multiline):', { x: 44, y, size: 10, font: bold });
        ml.addToPage(page, { x: 44, y: y - 78, width: 496, height: 68, borderColor: rgb(0.3, 0.4, 0.55), borderWidth: 1 });
        expectedFields.push({ name: mlName, type: 'PDFTextField', value: mlVal });
      }

      page.drawText(`AcroForm Integrity Token: FORM-${id}-P${p + 1}`, { x: 44, y: 42, size: 8, font, color: rgb(0.42, 0.46, 0.52) });
    }

    form.updateFieldAppearances(font);
    const saved = await doc.save({ useObjectStreams: false, addDefaultPage: false });
    return { bytes: saved, expectedFields };
  });
}

// ---------- Category 7: Multilingual & Special Encoding Fonts (4 files) ----------

async function buildMultilingualPdf(id, opts) {
  return withDeterministicRandom(opts.seed, async () => {
    const doc = await PDFDocument.create();
    doc.registerFontkit(fontkit);
    initDoc(doc, opts.title, opts.subject, 2048);

    const serifFont = await doc.embedFont(loadFontBytes('dejavuSerif'), { subset: true });
    const sansFont = await doc.embedFont(loadFontBytes('dejavuSans'), { subset: true });
    const mathFont = opts.useMath ? await doc.embedFont(loadFontBytes('dejavuMath'), { subset: true }) : null;
    const cjkFont = opts.useCjk ? await doc.embedFont(loadFontBytes('droidCjk'), { subset: true }) : null;

    const productJpg = opts.withImages ? await doc.embedJpg(makePhotoJpeg(1400, 900, opts.seed + 33, 96, 'landscape')) : null;
    const badgePng = opts.withImages ? await doc.embedPng(makeAlphaOverlayPng(480, 480, opts.seed + 44, 'badge')) : null;

    const mustContainTokens = [];

    for (let p = 0; p < opts.pages; p++) {
      const page = doc.addPage([612, 792]);
      let y = 744;
      page.drawText(`${opts.title} — Page ${p + 1}/${opts.pages}`, { x: 44, y, size: 13.5, font: sansFont, color: rgb(0.08, 0.14, 0.28) });
      y -= 28;

      if (opts.mode === 'euro-ligatures') {
        const lines = [
          'Français : Café, naïve, façade, élève, résumé, cœur, œuvre, déjà vu, château, Noël.',
          'Deutsch : Überprüfung, Straße, Größe, Qualitätsmaßstab, Äpfel, Ölquelle, Fußgänger.',
          'Español / Polski / Čeština : Diseño, año, niño, żółć, źródło, łąka, příliš žluťoučký kůň.',
          'Typographic Ligatures (ToUnicode CMap): ﬁle ﬂow oﬃce aﬄuent ﬁnancial ﬂight proﬁle.',
          `Verification Token EURO-${id}-P${p + 1}: All diacritics & ligatures must extract cleanly via pdftotext.`,
        ];
        if (p === 0) mustContainTokens.push('Café', 'Überprüfung', 'Straße', 'żółć', 'ﬁle', 'ﬂow', 'oﬃce');
        for (let rep = 0; rep < 3; rep++) {
          for (const ln of lines) {
            page.drawText(ln, { x: 44, y, size: 10.2, font: serifFont, color: rgb(0.12, 0.15, 0.2) });
            y -= 20;
          }
          y -= 14;
        }
      } else if (opts.mode === 'greek-cyrillic-math') {
        const lines = [
          'Ελληνικά (Greek): Αλγόριθμος συμπίεσης εγγράφων χωρίς μεταφόρτωση στον διακομιστή.',
          'Русский (Cyrillic): Локальное сжатие документов в браузере без передачи данных на сервер.',
          'Математика и символы: α β γ δ ε ζ η θ λ μ π σ τ φ ψ ω — Δ Σ Ω Π.',
          'Operators: ∑ ∏ ∫ ∂ ∇ √ ∞ ≈ ≠ ≤ ≥ ± × ÷ ∈ ∉ ⊂ ⊆ ∀ ∃ → ↔ ⇒ ⇔',
          `Verification Token SCRIPT-${id}-P${p + 1}: Greek, Cyrillic, and Math Unicode CMap test.`,
        ];
        if (p === 0) mustContainTokens.push('Αλγόριθμος', 'Локальное', 'сжатие', '∑', '∫', '≈', '≤');
        for (let rep = 0; rep < 3; rep++) {
          for (let i = 0; i < lines.length; i++) {
            const f = (i === 3 && mathFont) ? mathFont : sansFont;
            page.drawText(lines[i], { x: 44, y, size: 10.2, font: f, color: rgb(0.12, 0.15, 0.2) });
            y -= 20;
          }
          y -= 14;
        }
      } else if (opts.mode === 'cjk') {
        const cnNums = ['一', '二', '三', '四', '五'];
        const cjkLines = [
          `第${cnNums[p] || '五'}章：文件压缩引擎浏览器本地零上传技术规范`,
          '简体中文：本测试报告验证复杂文件压缩前后字体子集映射、矢量文字可选中与数据完整性。',
          '繁體中文：瀏覽器本地處理零上傳隱私保護，驗證字體編碼轉換與結構合法性報告。',
          '日本語（漢字・ひらがな・カタカナ）：日本語テスト圧縮エンジン完全ローカル処理プライバシー保護。',
          'ひらがな：あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん',
          'カタカナ：アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン',
          '术语校对：无损、均衡、强力、透明图层、色彩空间、交互表单、书签目录、超链接、分辨率、体积缩减。',
        ];
        // Assert 100% glyph coverage in droid-cjk-subset.ttf (prevents silent missing glyphs / .notdef)
        const fkCjk = fontkit.create(loadFontBytes('droidCjk'));
        for (const ln of cjkLines) {
          for (const ch of ln) {
            if (!fkCjk.hasGlyphForCodePoint(ch.codePointAt(0))) {
              throw new Error(`Missing CJK glyph "${ch}" (U+${ch.codePointAt(0).toString(16)}) in droid-cjk-subset.ttf`);
            }
          }
        }
        if (p === 0) mustContainTokens.push('第一章', '技术规范', '交互表单', '文件压缩引擎', '瀏覽器本地處理', '日本語テスト', 'あいうえお', 'カタカナ', '透明图层');
        for (let rep = 0; rep < 2; rep++) {
          for (const ln of cjkLines) {
            page.drawText(ln, { x: 44, y, size: 10.5, font: cjkFont, color: rgb(0.1, 0.14, 0.22) });
            y -= 22;
          }
          y -= 16;
        }
        page.drawText(`Verification Token CJK-${id}-P${p + 1} (ToUnicode CMap check)`, { x: 44, y: 66, size: 9, font: sansFont });
      } else {
        // Mixed scripts + high-res raster images
        page.drawText('简体中文：多语种产品手册零上传压缩测试', { x: 44, y, size: 11, font: cjkFont });
        y -= 20;
        page.drawText('日本語：完全ローカル処理と画像圧縮品質検証', { x: 44, y, size: 11, font: cjkFont });
        y -= 20;
        page.drawText('Ελληνικά & Русский & Français: Συμπίεση · Сжатие · Résumé ﬁle ﬂow', { x: 44, y, size: 10, font: sansFont });
        if (p === 0) mustContainTokens.push('多语种产品手册', '完全ローカル処理', 'Συμπίεση', 'Сжатие', 'Résumé');
        if (productJpg) page.drawImage(productJpg, { x: 44, y: 240, width: 524, height: 340 });
        if (badgePng) page.drawImage(badgePng, { x: 410, y: 420, width: 130, height: 130 });
        page.drawText(`Mixed I18N + Raster Token I18N-${id}-P${p + 1}`, { x: 44, y: 180, size: 9.5, font: sansFont });
      }
    }

    const saved = await doc.save({ useObjectStreams: false, addDefaultPage: false });
    return { bytes: saved, mustContainTokens };
  });
}

// ---------- Category 8: Large Files & High-Pixel Stress Tests (2 CI + 2 optional local) ----------

async function buildLargeStressPdf(id, opts) {
  return withDeterministicRandom(opts.seed, async () => {
    const doc = await PDFDocument.create();
    initDoc(doc, opts.title, opts.subject, opts.xmpBloatBytes);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);

    // Pre-generate logo bytes that will be embedded as DUPLICATE independent streams across pages!
    const dupLogoBytes = makeUiGraphicPng(1000, 320, opts.seed + 5);

    const pages = [];
    for (let p = 0; p < opts.pages; p++) pages.push(doc.addPage([612, 792]));

    // Cache unique high-res photos (generate opts.uniquePhotos and reuse across extra pages if large)
    const uniqueRawJpgs = [];
    for (let u = 0; u < opts.uniquePhotos; u++) {
      uniqueRawJpgs.push(makePhotoJpeg(opts.photoW, opts.photoH, opts.seed + 500 + u * 73, opts.jpegQuality, u % 2 === 0 ? 'landscape' : 'scan'));
    }

    const outlineItems = [];
    let formFieldsCount = 0;

    for (let p = 0; p < opts.pages; p++) {
      const page = pages[p];
      page.drawText(`${opts.title} — Page ${p + 1}/${opts.pages}`, { x: 36, y: 760, size: 12, font: bold, color: rgb(0.08, 0.14, 0.26) });
      page.drawText(`High-Megapixel Stress Asset (${opts.photoW}x${opts.photoH}) · Token STRESS-${id}-P${p + 1}`, {
        x: 36, y: 742, size: 8.5, font, color: rgb(0.32, 0.36, 0.44),
      });

      // Embed duplicate logo stream independently on every page (intentionally tests deduplication!)
      if (p < opts.dupLogoPages) {
        const dupLogo = await doc.embedPng(dupLogoBytes);
        page.drawImage(dupLogo, { x: 36, y: 672, width: 220, height: 64 });
      }

      // Embed high-res photo (note: for 60MB/120MB stress mode we embed fresh copies to hit target file size deterministically)
      const jpgRaw = uniqueRawJpgs[p % uniqueRawJpgs.length];
      const embPhoto = await doc.embedJpg(jpgRaw);
      page.drawImage(embPhoto, { x: 36, y: 270, width: 540, height: 380 });

      // Optional uncompressed Flate RGB high-res diagram on selected pages
      if (opts.flateDiagramPages && p < opts.flateDiagramPages) {
        const w = 1400, h = 900;
        const rawRgb = new Uint8Array(w * h * 3);
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const off = (y * w + x) * 3;
            rawRgb[off] = (x * 255 / w) | 0;
            rawRgb[off + 1] = ((x ^ y) + p * 29) & 255;
            rawRgb[off + 2] = (y * 255 / h) | 0;
          }
        }
        const z = fflate.zlibSync(rawRgb, { level: 1 }); // low-compression Flate RGB diagram
        const d = doc.context.obj({
          Type: 'XObject', Subtype: 'Image', Width: w, Height: h,
          ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'FlateDecode', Length: z.length,
        });
        const ref = doc.context.register(PDFRawStream.of(d, z));
        drawRawImageXObject(page, `ImDiag${p}`, ref, 36, 48, 320, 205);
      }

      if (opts.withOutlines && p % 2 === 0) {
        outlineItems.push({ title: `Section ${Math.floor(p / 2) + 1} (Page ${p + 1})`, pageIndex: p });
      }
    }

    if (opts.withOutlines && outlineItems.length > 0) {
      addPdfOutlines(doc, outlineItems);
    }
    if (opts.withSignoffForm) {
      const form = doc.getForm();
      const lastPage = pages[pages.length - 1];
      const tf = form.createTextField('executive_signoff');
      tf.setText('Approved — Enterprise Annual Review');
      tf.addToPage(lastPage, { x: 374, y: 120, width: 200, height: 24, borderWidth: 1 });
      const cb = form.createCheckBox('audit_complete');
      cb.check();
      cb.addToPage(lastPage, { x: 374, y: 84, width: 16, height: 16, borderWidth: 1 });
      lastPage.drawText('Audit Signed Off', { x: 398, y: 88, size: 9, font: bold });
      form.updateFieldAppearances(font);
      formFieldsCount = 2;
    }

    const saved = await doc.save({ useObjectStreams: false, addDefaultPage: false });
    return { bytes: saved, expectedOutlines: outlineItems.length, expectedFormFields: formFieldsCount };
  });
}

// ---------- Corpus Registry: 35 CI-standard PDFs across 8 categories + 2 optional large ----------

export const CORPUS_SPECS = [
  // Category 1: text-legal (5)
  {
    id: '01', filename: '01-legal-msa-contract-12p.pdf', category: 'text-legal',
    description: '12-page Master Services Agreement with headers/footers, signature blocks & XMP/Info metadata',
    features: ['vector-text', 'xmp-metadata', 'uncompressed-streams', 'tables'],
    build: () => buildLegalContract('01', { seed: 101, title: 'Master Services Agreement', subject: 'Commercial MSA Contract', docCode: 'MSA-2026-01', pages: 12, serif: false, dense: false, withTables: true, extraMetaBytes: 4096 }),
  },
  {
    id: '02', filename: '02-legal-nda-dense-text-8p.pdf', category: 'text-legal',
    description: '8-page Mutual NDA with dense 9pt text streams & 20KB PieceInfo private app bloat',
    features: ['vector-text', 'dense-text', 'pieceinfo-bloat', 'xmp-metadata'],
    build: () => buildLegalContract('02', { seed: 102, title: 'Mutual Non-Disclosure Agreement', subject: 'High-Density NDA', docCode: 'NDA-2026-02', pages: 8, serif: true, dense: true, withTables: false, extraMetaBytes: 20480 }),
  },
  {
    id: '03', filename: '03-legal-privacy-policy-16p.pdf', category: 'text-legal',
    description: '16-page GDPR/CCPA Privacy Notice & DPA with vector tables and XMP metadata',
    features: ['vector-text', 'tables', 'xmp-metadata'],
    build: () => buildLegalContract('03', { seed: 103, title: 'Global Privacy Notice and Data Processing Addendum', subject: 'GDPR/CCPA Compliance', docCode: 'DPA-2026-03', pages: 16, serif: false, dense: false, withTables: true, extraMetaBytes: 8192 }),
  },
  {
    id: '04', filename: '04-legal-court-brief-10p.pdf', category: 'text-legal',
    description: '10-page Appellate Legal Brief with numbered margin lines and mixed StandardFonts',
    features: ['vector-text', 'margin-line-numbers', 'mixed-standard-fonts'],
    build: () => buildLegalContract('04', { seed: 104, title: 'Appellate Brief of Amicus Curiae', subject: 'Court Filing Specimen', docCode: 'BRIEF-2026-04', pages: 10, serif: true, dense: false, marginLineNumbers: true, withTables: false, extraMetaBytes: 2048 }),
  },
  {
    id: '05', filename: '05-legal-already-compact-6p.pdf', category: 'text-legal',
    description: '6-page already-compact software license (pre-packed object streams) testing no-bloat guard',
    features: ['vector-text', 'already-compact', 'no-bloat-guard'],
    build: () => buildLegalContract('05', { seed: 105, title: 'Open Source Software License Schedule', subject: 'Compact Reference License', docCode: 'LIC-2026-05', pages: 6, serif: false, dense: false, withTables: false, alreadyCompact: true, extraMetaBytes: 0 }),
  },

  // Category 2: academic-vector (5)
  {
    id: '06', filename: '06-academic-ml-paper-8p.pdf', category: 'academic-vector',
    description: '8-page 2-column Machine Learning paper with math/Greek symbols, vector line/scatter charts & URI links',
    features: ['two-column', 'subset-truetype', 'math-unicode', 'vector-charts', 'uri-links', 'internal-links'],
    build: () => buildAcademicPaper('06', { seed: 201, title: 'Client-Side Rate-Distortion Optimization in WebAssembly Codecs', subject: 'ML Compression Paper', paperCode: 'ML-2026-06', pages: 8, useSerif: false, chartKinds: ['line', 'scatter'] }),
  },
  {
    id: '07', filename: '07-academic-dsp-charts-10p.pdf', category: 'academic-vector',
    description: '10-page Signal Processing monograph with DejaVuSerif/Math fonts, vector spectrum & bar charts',
    features: ['two-column', 'subset-truetype', 'math-unicode', 'vector-charts', 'uri-links'],
    build: () => buildAcademicPaper('07', { seed: 202, title: 'Perceptual SSIM and Quantization Error Bounds in PDF Streams', subject: 'DSP Monograph', paperCode: 'DSP-2026-07', pages: 10, useSerif: true, chartKinds: ['line', 'bar'] }),
  },
  {
    id: '08', filename: '08-academic-geometry-diagrams-6p.pdf', category: 'academic-vector',
    description: '6-page Computational Geometry paper with dense 130+ edge vector triangulation meshes',
    features: ['two-column', 'subset-truetype', 'vector-mesh', 'math-unicode', 'uri-links'],
    build: () => buildAcademicPaper('08', { seed: 203, title: 'Vector Path Preservation in Triangulated Planar Graphs', subject: 'Computational Geometry', paperCode: 'GEO-2026-08', pages: 6, useSerif: false, geometryMesh: true, chartKinds: ['line', 'line'] }),
  },
  {
    id: '09', filename: '09-academic-biostats-tables-12p.pdf', category: 'academic-vector',
    description: '12-page Biostatistics study with scatter plots, bar plots, equations & cross-references',
    features: ['two-column', 'subset-truetype', 'vector-charts', 'uri-links', 'internal-links'],
    build: () => buildAcademicPaper('09', { seed: 204, title: 'Multi-Cohort Fidelity Variance in Archival Medical PDFs', subject: 'Biostatistics Paper', paperCode: 'BIO-2026-09', pages: 12, useSerif: true, chartKinds: ['scatter', 'bar'] }),
  },
  {
    id: '10', filename: '10-academic-mixed-vector-raster-8p.pdf', category: 'academic-vector',
    description: '8-page Computer Vision paper combining vector equations/charts with high-res JPEG & PNG figures',
    features: ['two-column', 'subset-truetype', 'vector-charts', 'raster-figures', 'uri-links'],
    build: () => buildAcademicPaper('10', { seed: 205, title: 'Hybrid Vector-Raster Compression for Visual Document Benchmarks', subject: 'Computer Vision Paper', paperCode: 'CV-2026-10', pages: 8, useSerif: false, withRasterFigures: true, chartKinds: ['line', 'bar'] }),
  },

  // Category 3: ebook-manual (5)
  {
    id: '11', filename: '11-ebook-systems-manual-56p.pdf', category: 'ebook-manual',
    description: '56-page Distributed Systems Manual with 2-level Outlines, clickable TOC links & duplicate chapter banners',
    features: ['long-document', 'pdf-outlines', 'internal-goto-links', 'duplicate-xobjects', 'vector-diagrams'],
    build: () => buildEbookManual('11', { seed: 301, title: 'Distributed Local-First Systems Manual', subject: '56-Page Architecture Guide', pages: 56, chapters: 8, withRepeatedLogo: true, plateCount: 0, codeBlocks: false, chapterNames: ['Zero-Upload Foundations', 'Web Worker Isolation', 'Memory Budgets', 'Object Stream Packing', 'Codec Failover', 'Deterministic Testing', 'Offline Caching', 'Verification Audits'] }),
  },
  {
    id: '12', filename: '12-ebook-api-reference-80p.pdf', category: 'ebook-manual',
    description: '80-page WebAssembly API Reference with 10 chapters, nested Outlines, code listings & TOC links',
    features: ['long-document', 'pdf-outlines', 'internal-goto-links', 'code-blocks'],
    build: () => buildEbookManual('12', { seed: 302, title: 'WebAssembly Compression API Reference', subject: '80-Page Technical Specification', pages: 80, chapters: 10, withRepeatedLogo: false, plateCount: 0, codeBlocks: true, chapterNames: ['MozJPEG Pipeline', 'OxiPNG Lossless', 'ImageQuant Palettes', 'libwebp SharpYUV', 'AV1 AVIF Encoder', 'libheif Decoding', 'PDF Object Graph', 'Target Binary Search', 'Native OOXML Zip', 'Error Codes & Limits'] }),
  },
  {
    id: '13', filename: '13-ebook-illustrated-guide-64p.pdf', category: 'ebook-manual',
    description: '64-page Illustrated Field Guide with Outlines, clickable TOC & high-res JPEG photo plates',
    features: ['long-document', 'pdf-outlines', 'internal-goto-links', 'embedded-jpegs'],
    build: () => buildEbookManual('13', { seed: 303, title: 'Illustrated Digital Imaging Field Guide', subject: '64-Page Illustrated E-Book', pages: 64, chapters: 8, withRepeatedLogo: false, plateCount: 4, codeBlocks: false, chapterNames: ['Color Spaces', 'Chroma Subsampling', 'Trellis Quantization', 'Alpha Compositing', 'Soft Masks', 'Halftoning & Scans', 'Perceptual SSIM', 'Archival Standards'] }),
  },
  {
    id: '14', filename: '14-ebook-long-novel-120p.pdf', category: 'ebook-manual',
    description: '120-page Long-Form E-Book testing 120-page object graph speed, Outlines tree & TOC links',
    features: ['long-document-120p', 'pdf-outlines', 'internal-goto-links', 'vector-text'],
    build: () => buildEbookManual('14', { seed: 304, title: 'The Architecture of Open Verification (120p Edition)', subject: '120-Page Long-Form E-Book', pages: 120, chapters: 12, withRepeatedLogo: false, plateCount: 0, codeBlocks: false, chapterNames: ['Prologue', 'First Principles', 'Deterministic Bytes', 'Local Computation', 'Trust & Audits', 'Structural Integrity', 'Font Subsets', 'Transparency Graphs', 'Form Fields', 'Mobile Constraints', 'Empirical Benchmarks', 'Epilogue'] }),
  },
  {
    id: '15', filename: '15-ebook-handbook-mixed-media-52p.pdf', category: 'ebook-manual',
    description: '52-page Operations Handbook with Outlines, internal + URI links, PNG screenshots & duplicate banners',
    features: ['long-document', 'pdf-outlines', 'internal-goto-links', 'uri-links', 'duplicate-xobjects', 'embedded-pngs'],
    build: () => buildEbookManual('15', { seed: 305, title: 'Engineering Operations & QA Handbook', subject: '52-Page Mixed-Media Manual', pages: 52, chapters: 6, withRepeatedLogo: true, plateCount: 2, withScreenshots: true, codeBlocks: true, chapterNames: ['CI Pipelines', 'Regression Gates', 'Cross-Browser QA', 'Performance Telemetry', 'Incident Response', 'Release Checklists'] }),
  },

  // Category 4: scanned-photo (5)
  {
    id: '16', filename: '16-scan-color-brochure-4p.pdf', category: 'scanned-photo',
    description: '4-page 2200x1650 color glossy brochure scan (high-res Q92 JPEG raster)',
    features: ['raster-scan', 'high-dpi-color', 'jpeg-xobject'],
    build: () => buildScannedPdf('16', { seed: 401, title: 'Color Brochure Scan 300DPI', subject: 'High-Res Color Scan', docCode: 'SCAN-16', pages: 4, landscape: true, imgW: 2200, imgH: 1650, jpegQuality: 92, style: 'scan' }),
  },
  {
    id: '17', filename: '17-scan-mobile-receipts-6p.pdf', category: 'scanned-photo',
    description: '6-page 1600x2133 smartphone camera receipt captures with desk border & shadow gradient',
    features: ['raster-scan', 'mobile-camera-photo', 'jpeg-xobject'],
    build: () => buildScannedPdf('17', { seed: 402, title: 'Mobile Camera Receipts Packet', subject: 'Phone Photo Scan', docCode: 'SCAN-17', pages: 6, landscape: false, imgW: 1600, imgH: 2133, jpegQuality: 92, style: 'receipt' }),
  },
  {
    id: '18', filename: '18-scan-grayscale-archive-8p.pdf', category: 'scanned-photo',
    description: '8-page 1400x1860 8-bit DeviceGray Flate archival document scan',
    features: ['raster-scan', 'device-gray', 'flate-image'],
    build: () => buildScannedPdf('18', { seed: 403, title: 'Grayscale Archival Scan Pack', subject: 'DeviceGray Flate Scan', docCode: 'SCAN-18', pages: 8, landscape: false, imgW: 1400, imgH: 1860, grayscaleFlate: true }),
  },
  {
    id: '19', filename: '19-scan-mixed-ocr-layer-4p.pdf', category: 'scanned-photo',
    description: '4-page searchable sandwich scan PDF (1800x2340 JPEG + invisible 3 Tr selectable OCR layer)',
    features: ['raster-scan', 'ocr-invisible-text', 'jpeg-xobject'],
    build: () => buildScannedPdf('19', { seed: 404, title: 'Searchable OCR Sandwich Scan', subject: 'Scan with Invisible OCR Text', docCode: 'SCAN-19', pages: 4, landscape: false, imgW: 1800, imgH: 2340, jpegQuality: 92, style: 'scan', withInvisibleOcr: true }),
  },
  {
    id: '20', filename: '20-scan-id-application-pack-5p.pdf', category: 'scanned-photo',
    description: '5-page 2000x1450 color photo/application scan pack (classic portal 200KB/500KB upload case)',
    features: ['raster-scan', 'high-dpi-color', 'target-size-candidate'],
    build: () => buildScannedPdf('20', { seed: 405, title: 'Application Supporting Scans Pack', subject: 'Portal Upload Scan Pack', docCode: 'SCAN-20', pages: 5, landscape: true, imgW: 2000, imgH: 1450, jpegQuality: 92, style: 'landscape' }),
  },

  // Category 5: design-transparency-cmyk (5)
  {
    id: '21', filename: '21-design-alpha-png-overlay-4p.pdf', category: 'design-transparency-cmyk',
    description: '4-page layout with true RGBA PNG soft-masked (/SMask) foregrounds over bright backdrops',
    features: ['smask-alpha', 'transparency-group', 'rgba-png', 'jpeg-backdrop'],
    build: () => buildDesignPdf('21', { seed: 501, title: 'Alpha PNG Soft-Mask Overlay Proof', subject: 'RGBA SMask Test', pages: 4, mode: 'alpha-png' }),
  },
  {
    id: '22', filename: '22-design-extgstate-blend-4p.pdf', category: 'design-transparency-cmyk',
    description: '4-page ExtGState vector alpha (/ca /CA) glass cards + SMask insets over vector grids',
    features: ['extgstate-alpha', 'transparency-group', 'smask-alpha', 'vector-graphics'],
    build: () => buildDesignPdf('22', { seed: 502, title: 'ExtGState Vector Transparency Showcase', subject: 'ExtGState /ca /CA Test', pages: 4, mode: 'extgstate' }),
  },
  {
    id: '23', filename: '23-design-cmyk-print-proof-4p.pdf', category: 'design-transparency-cmyk',
    description: '4-page prepress proof with DeviceCMYK vector swatches & 4-channel DeviceCMYK Flate raster',
    features: ['device-cmyk-vector', 'device-cmyk-raster', 'crop-marks'],
    build: () => buildDesignPdf('23', { seed: 503, title: 'DeviceCMYK Prepress Print Proof', subject: 'CMYK Vector & Raster Test', pages: 4, mode: 'cmyk-proof' }),
  },
  {
    id: '24', filename: '24-design-cmyk-decode-brochure-4p.pdf', category: 'design-transparency-cmyk',
    description: '4-page brochure mixing DeviceCMYK inverted /Decode [1 0 1 0 1 0 1 0] raster + RGB photos',
    features: ['device-cmyk-raster', 'inverted-decode-array', 'mixed-rgb-cmyk'],
    build: () => buildDesignPdf('24', { seed: 504, title: 'CMYK Inverted Decode Brochure', subject: 'CMYK /Decode Array Test', pages: 4, mode: 'cmyk-decode' }),
  },
  {
    id: '25', filename: '25-design-layered-poster-smask-3p.pdf', category: 'design-transparency-cmyk',
    description: '3-page layered poster with 1680x1120 high-res RGBA SMask PNG over 1920x1280 JPEG',
    features: ['highres-smask-alpha', 'transparency-group', 'downscale-smask-guard'],
    build: () => buildDesignPdf('25', { seed: 505, title: 'Layered High-Res SMask Poster', subject: 'High-Res SMask Sync Test', pages: 3, mode: 'layered-poster' }),
  },

  // Category 6: interactive-forms (4)
  {
    id: '26', filename: '26-form-tax-application-3p.pdf', category: 'interactive-forms',
    description: '3-page AcroForm Tax/Grant Application (TextField, CheckBox, RadioGroup, Dropdown + /AP)',
    features: ['acroform', 'text-fields', 'checkboxes', 'radio-groups', 'dropdowns', 'appearance-streams'],
    build: () => buildInteractiveFormPdf('26', { seed: 601, title: 'Grant & Tax Filing Application Form', subject: 'Pure AcroForm Suite', formCode: 'TAX-26', pages: 3, withImages: false }),
  },
  {
    id: '27', filename: '27-form-hr-onboarding-4p.pdf', category: 'interactive-forms',
    description: '4-page HR Onboarding AcroForm with embedded JPEG banner + RGBA logo & 18+ interactive fields',
    features: ['acroform', 'embedded-images', 'appearance-streams', 'prefilled-values'],
    build: () => buildInteractiveFormPdf('27', { seed: 602, title: 'Employee Onboarding Interactive Packet', subject: 'AcroForm + Banner Images', formCode: 'HR-27', pages: 4, withImages: true }),
  },
  {
    id: '28', filename: '28-form-medical-intake-2p.pdf', category: 'interactive-forms',
    description: '2-page Medical Intake AcroForm with multiline field, checkboxes, radio groups, dropdowns & header photo',
    features: ['acroform', 'multiline-text', 'embedded-images', 'appearance-streams'],
    build: () => buildInteractiveFormPdf('28', { seed: 603, title: 'Patient Clinical Intake Form', subject: 'Medical AcroForm Specimen', formCode: 'MED-28', pages: 2, withImages: true }),
  },
  {
    id: '29', filename: '29-form-insurance-claim-5p.pdf', category: 'interactive-forms',
    description: '5-page Insurance Claim AcroForm combining 3 interactive pages + 2 high-res scanned evidence pages',
    features: ['acroform', 'raster-scan-attachments', 'mixed-form-and-scans'],
    build: () => buildInteractiveFormPdf('29', { seed: 604, title: 'Insurance Claim Packet with Photo Scans', subject: 'AcroForm + Heavy Scans', formCode: 'INS-29', pages: 5, withImages: true, scanAttachmentPages: 2 }),
  },

  // Category 7: multilingual-fonts (4)
  {
    id: '30', filename: '30-i18n-european-ligatures-4p.pdf', category: 'multilingual-fonts',
    description: '4-page French/German/Spanish/Polish/Czech diacritics & typographic ligatures (DejaVuSerif subset)',
    features: ['subset-truetype', 'tounicode-cmap', 'latin-extended', 'ligatures'],
    build: () => buildMultilingualPdf('30', { seed: 701, title: 'European Diacritics & Typographic Ligatures Test', subject: 'Latin Extended & Ligatures', pages: 4, mode: 'euro-ligatures' }),
  },
  {
    id: '31', filename: '31-i18n-greek-cyrillic-math-4p.pdf', category: 'multilingual-fonts',
    description: '4-page Greek, Cyrillic & Unicode mathematical operators (DejaVuSans + DejaVuMathTeXGyre)',
    features: ['subset-truetype', 'tounicode-cmap', 'greek', 'cyrillic', 'math-unicode'],
    build: () => buildMultilingualPdf('31', { seed: 702, title: 'Greek, Cyrillic & Mathematical Unicode Verification', subject: 'Multi-Script & Math CMap', pages: 4, mode: 'greek-cyrillic-math', useMath: true }),
  },
  {
    id: '32', filename: '32-i18n-cjk-chinese-japanese-5p.pdf', category: 'multilingual-fonts',
    description: '5-page Simplified Chinese, Traditional Chinese & Japanese (Hiragana/Katakana/Kanji) TrueType CMap',
    features: ['subset-truetype', 'tounicode-cmap', 'cjk-sc', 'cjk-tc', 'japanese'],
    build: () => buildMultilingualPdf('32', { seed: 703, title: 'CJK Multi-Script Encoding Specification', subject: 'Chinese & Japanese ToUnicode', pages: 5, mode: 'cjk', useCjk: true }),
  },
  {
    id: '33', filename: '33-i18n-mixed-scripts-raster-4p.pdf', category: 'multilingual-fonts',
    description: '4-page International Catalog combining CJK + Greek + Cyrillic + Latin text with high-res JPEG & alpha PNG',
    features: ['subset-truetype', 'tounicode-cmap', 'cjk', 'embedded-jpegs', 'smask-alpha'],
    build: () => buildMultilingualPdf('33', { seed: 704, title: 'Global Multilingual Catalog with Raster Media', subject: 'I18N + Raster Compression', pages: 4, mode: 'mixed-raster', useCjk: true, withImages: true }),
  },

  // Category 8: large-stress (2 CI standard)
  {
    id: '34', filename: '34-stress-highres-portfolio-18mb.pdf', category: 'large-stress',
    description: 'CI-standard ~18MB high-megapixel photo portfolio (3200x2133 Q95 photos + 6 duplicate logos + 100KB XMP)',
    features: ['large-file-ci', 'high-megapixel-3200x2133', 'duplicate-xobjects', 'xmp-bloat'],
    build: () => buildLargeStressPdf('34', { seed: 801, title: 'High-Resolution Photography Portfolio (3200x2133)', subject: 'CI Large Stress Benchmark', pages: 6, uniquePhotos: 6, photoW: 3200, photoH: 2133, jpegQuality: 95, dupLogoPages: 6, xmpBloatBytes: 102400, withOutlines: true }),
  },
  {
    id: '35', filename: '35-stress-mixed-enterprise-25mb.pdf', category: 'large-stress',
    description: 'CI-standard ~25MB enterprise annual report (3600x2400 photos + Flate RGB diagrams + Outlines + AcroForm)',
    features: ['large-file-ci', 'high-megapixel-3600x2400', 'flate-rgb-diagrams', 'duplicate-xobjects', 'pdf-outlines', 'acroform'],
    build: () => buildLargeStressPdf('35', { seed: 802, title: 'Enterprise Annual Report Mixed-Media Stress Pack', subject: 'CI Mixed 25MB Stress Test', pages: 7, uniquePhotos: 4, photoW: 3600, photoH: 2400, jpegQuality: 93, dupLogoPages: 6, flateDiagramPages: 2, xmpBloatBytes: 65536, withOutlines: true, withSignoffForm: true }),
  },
];

// Optional extra-large local stress files (--include-large)
export const EXTRA_LARGE_SPECS = [
  {
    id: '36', filename: '36-stress-large-60mb.pdf', category: 'large-stress', optional: true,
    description: 'Optional local ~62MB stress PDF (12 pages x 3600x2400 photos) for browser RAM ceiling testing',
    features: ['large-file-60mb', 'high-megapixel-3600x2400', 'duplicate-xobjects'],
    build: () => buildLargeStressPdf('36', { seed: 803, title: 'Local 60MB Memory Boundary Stress Document', subject: '60MB Local Stress Test', pages: 12, uniquePhotos: 4, photoW: 3600, photoH: 2400, jpegQuality: 98, dupLogoPages: 6, xmpBloatBytes: 32768, withOutlines: true }),
  },
  {
    id: '37', filename: '37-stress-xlarge-120mb.pdf', category: 'large-stress', optional: true,
    description: 'Optional local ~125MB stress PDF (24 pages x 3600x2400 photos) exceeding mobile 100MB cap',
    features: ['large-file-120mb', 'high-megapixel-3600x2400', 'mobile-cap-boundary'],
    build: () => buildLargeStressPdf('37', { seed: 804, title: 'Local 120MB Extreme Memory Boundary Document', subject: '120MB Local Stress Test', pages: 24, uniquePhotos: 4, photoW: 3600, photoH: 2400, jpegQuality: 98, dupLogoPages: 8, xmpBloatBytes: 32768, withOutlines: true }),
  },
];

function selfCheckPdf(filePath) {
  let qpdfExit = 0;
  let qpdfOut = '';
  try {
    qpdfOut = execFileSync('qpdf', ['--check', filePath], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (err) {
    qpdfExit = typeof err.status === 'number' ? err.status : 2;
    qpdfOut = String(err.stdout || '') + String(err.stderr || '');
  }
  const infoOut = execFileSync('pdfinfo', [filePath], { encoding: 'utf8' });
  const pagesMatch = infoOut.match(/^Pages:\s+(\d+)/m);
  const pages = pagesMatch ? Number(pagesMatch[1]) : 0;
  const text = execFileSync('pdftotext', [filePath, '-'], { encoding: 'utf8' });
  return { qpdfExit, qpdfOut: qpdfOut.trim(), pages, textChars: text.trim().length, text };
}

async function main() {
  const args = process.argv.slice(2);
  const doVerify = args.includes('--verify');
  const writeManifest = args.includes('--write-manifest');
  const includeLarge = args.includes('--include-large');
  const skipCheck = args.includes('--skip-check');
  const onlyIdx = args.indexOf('--only');
  const onlyFilter = onlyIdx > -1 ? args[onlyIdx + 1] : null;

  fs.mkdirSync(CORPUS_DIR, { recursive: true });
  const specs = includeLarge ? [...CORPUS_SPECS, ...EXTRA_LARGE_SPECS] : CORPUS_SPECS;
  const selected = onlyFilter
    ? specs.filter((s) => s.id === onlyFilter || s.category === onlyFilter || s.filename.includes(onlyFilter))
    : specs;

  const existingManifest = fs.existsSync(MANIFEST_PATH) ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) : null;
  const manifestMap = new Map((existingManifest?.files || []).map((f) => [f.filename, f]));

  const entries = [];
  let totalBytes = 0;
  let shaMismatches = 0;
  let checkErrors = 0;
  const tStart = Date.now();

  for (const spec of selected) {
    const t0 = Date.now();
    const res = await spec.build();
    const bytes = res instanceof Uint8Array || Buffer.isBuffer(res) ? res : res.bytes;
    const outPath = path.join(CORPUS_DIR, spec.filename);
    fs.writeFileSync(outPath, bytes);

    const sha256 = sha256Hex(bytes);
    const sizeBytes = bytes.length;
    totalBytes += sizeBytes;

    let check = { qpdfExit: null, pages: null, textChars: null };
    if (!skipCheck) {
      check = selfCheckPdf(outPath);
      if (check.qpdfExit !== 0) {
        checkErrors++;
        console.error(`[FAIL] qpdf --check exit=${check.qpdfExit} on ${spec.filename}:\n${check.qpdfOut}`);
      }
      if (res && Array.isArray(res.mustContainTokens)) {
        for (const tok of res.mustContainTokens) {
          if (!check.text.includes(tok)) {
            checkErrors++;
            console.error(`[FAIL] pdftotext missing expected Unicode token "${tok}" in ${spec.filename}`);
          }
        }
      }
    }

    if (doVerify && !spec.optional) {
      const expected = manifestMap.get(spec.filename);
      if (!expected) {
        shaMismatches++;
        console.error(`[FAIL] ${spec.filename} not found in manifest.json`);
      } else if (expected.sha256 !== sha256 || expected.bytes !== sizeBytes) {
        shaMismatches++;
        console.error(`[FAIL] SHA-256 mismatch for ${spec.filename}: got ${sha256} (${sizeBytes} B), expected ${expected.sha256} (${expected.bytes} B)`);
      }
    }

    const entry = {
      id: spec.id,
      filename: spec.filename,
      category: spec.category,
      optional: Boolean(spec.optional),
      description: spec.description,
      features: spec.features,
      bytes: sizeBytes,
      pages: check.pages,
      extractedTextChars: check.textChars,
      qpdfCheckExit: check.qpdfExit,
      sha256,
      ...(res && res.expectedOutlines ? { expectedOutlines: res.expectedOutlines } : {}),
      ...(res && res.expectedFields ? { expectedFields: res.expectedFields } : {}),
      ...(res && res.expectedFormFields ? { expectedFormFields: res.expectedFormFields } : {}),
      ...(res && res.mustContainTokens ? { mustContainTokens: res.mustContainTokens } : {}),
    };
    entries.push(entry);

    const mb = sizeBytes >= 1024 * 1024 ? `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB` : `${(sizeBytes / 1024).toFixed(1)} KB`;
    console.log(`[${spec.id}] ${spec.filename.padEnd(42)} ${mb.padStart(10)}  ${String(check.pages ?? '?').padStart(3)}p  qpdf=${check.qpdfExit}  ${sha256.slice(0, 12)}  (${Date.now() - t0}ms)`);
  }

  const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
  console.log(`\nGenerated ${entries.length} PDFs (${(totalBytes / (1024 * 1024)).toFixed(2)} MB total) in ${elapsed}s.`);

  if (checkErrors > 0) {
    console.error(`Self-check failed with ${checkErrors} error(s).`);
    process.exit(1);
  }
  if (doVerify) {
    if (shaMismatches > 0) {
      console.error(`Manifest SHA-256 verification FAILED (${shaMismatches} mismatch(es)).`);
      process.exit(1);
    }
    console.log(`Manifest SHA-256 verification PASSED (${entries.filter((e) => !e.optional).length}/35 exact matches).`);
  }

  if (writeManifest) {
    const standardEntries = entries.filter((e) => !e.optional);
    const categoryCounts = {};
    for (const e of standardEntries) {
      categoryCounts[e.category] = (categoryCounts[e.category] || 0) + 1;
    }
    const manifest = {
      suite: 'fc-bench-v3',
      version: '3.0.0',
      generatedWith: 'pure-js deterministic (pdf-lib@1.17.1 + @pdf-lib/fontkit@1.1.1 + jpeg-js@0.4.4 + fflate@0.8.3)',
      totalStandardFiles: standardEntries.length,
      totalCategories: Object.keys(categoryCounts).length,
      totalStandardBytes: standardEntries.reduce((s, e) => s + e.bytes, 0),
      categoryCounts,
      files: standardEntries,
    };
    fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n');
    console.log(`Wrote ${MANIFEST_PATH} (${standardEntries.length} files across ${Object.keys(categoryCounts).length} categories).`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
