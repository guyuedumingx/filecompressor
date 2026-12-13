# FileCompressor

**Zero-upload, browser-local file compression powered by WebAssembly — with reproducible Playwright privacy audits, matched-PSNR benchmarks, and LibreOffice-verified native Office compression.**

[![CI Verification](https://github.com/guyuedumingx/filecompressor/actions/workflows/verify.yml/badge.svg)](https://github.com/guyuedumingx/filecompressor/actions/workflows/verify.yml)
[![fc-bench-v3 PDF Suite](https://github.com/guyuedumingx/filecompressor/actions/workflows/fc-bench-v3.yml/badge.svg)](https://github.com/guyuedumingx/filecompressor/actions/workflows/fc-bench-v3.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Uploads: 0 Bytes](https://img.shields.io/badge/Uploads-0%20Bytes%20(Playwright%20Verified)-10b981)](https://filecompressor.dev/privacy-verification)
[![Codecs: WebAssembly](https://img.shields.io/badge/Codecs-MozJPEG%20%7C%20OxiPNG%20%7C%20WebP%20%7C%20AVIF%20%7C%20HEIC-6366f1)](https://filecompressor.dev/compression-benchmark)
[![Offline Capable](https://img.shields.io/badge/PWA-100%25%20Offline%20Capable-0ea5e9)](https://filecompressor.dev/offline-file-compressor)
[![Desktop Cap](https://img.shields.io/badge/Desktop%20Cap-200%20MB%20PDF%20%26%20Office-f59e0b)](https://filecompressor.dev/)

**Live Web App:** [filecompressor.dev](https://filecompressor.dev/) · **Live Benchmarks:** [filecompressor.dev/compression-benchmark](https://filecompressor.dev/compression-benchmark) · **Privacy Audit:** [filecompressor.dev/privacy-verification](https://filecompressor.dev/privacy-verification) · **Browser Matrix:** [filecompressor.dev/browser-compatibility](https://filecompressor.dev/browser-compatibility)

---

## Why FileCompressor?

Most "free" online compressors upload your contracts, tax returns, iPhone photos, and slide decks to remote servers, throttle you behind paywalls, or quietly convert editable Office files into flat PDFs.

**FileCompressor** runs compiled WebAssembly codecs inside a dedicated browser **Web Worker** so every byte stays on your device:

- **Zero uploads, verifiable in CI & DevTools:** `0 B` of user file data, `0` filenames, and `0` thumbnails leave the browser (`npm run verify:privacy`).
- **0 initial WASM bytes on page load:** Codecs are lazy-loaded inside the Web Worker strictly on user interaction with automatic `jsDelivr` → `unpkg` failover.
- **No sign-up, no watermarks, no daily limits:** Compress **PDF, JPG, PNG, WebP, AVIF, Apple HEIC/HEIF, Word (`.docx`), PowerPoint (`.pptx`), Excel (`.xlsx`), and ZIP** locally for free.
- **No-bloat safety guard:** If an already-optimized file cannot be shrunk cleanly, FileCompressor retains the original bytes instead of shipping a larger file.

---

## What's New in Production (`v30` / `v31`)

- **200 MB Desktop File Cap (100 MB Mobile):** Expanded PDF and Office document limits to **200 MB** on desktop browsers (`100 MB` on mobile to respect mobile RAM budgets), plus a **450 MB uncompressed OOXML RAM guard** (alongside 5,000-entry and 80 MB single-entry ZIP-bomb guards).
- **Local Apple HEIC / HEIF WASM Decoding:** Native client-side decoding of iPhone `.heic`/`.heif` photos via `libheif-js` (`1.19.8`) with ISO BMFF `ftyp` brand sniffing (`heic`, `heix`, `hevc`, `mif1`, etc.) — works in Chrome, Firefox, Edge, and Safari without uploading photos or relying on OS codecs.
- **100% Offline-Capable PWA:** Installable via Service Worker caching on [`/offline-file-compressor`](https://filecompressor.dev/offline-file-compressor); verified end-to-end in CI with Playwright `context.setOffline(true)`.
- **Exact Target-Size PDF Binary Search:** Hit strict upload portals (`100 KB`, `200 KB`, `300 KB`, `500 KB`, `1 MB`, `2 MB`) via a 9-profile binary search over embedded PDF XObjects (`pdf-lib` + MozJPEG) while keeping vector text selectable.

---

## WebAssembly & Local Processing Stack

| Format / Task | Engine (Loaded Lazily in Web Worker) | Key Engineering Details |
|---|---|---|
| **JPEG** | **MozJPEG WASM** (`@jsquash/jpeg@1.6.0`) | Progressive scan, trellis multipass quantization, `quant_table: 3`, Huffman optimization |
| **PNG (Lossy & Lossless)** | **ImageQuant** (`@squoosh-kit/imagequant@0.2.10`) + **OxiPNG WASM** (`@jsquash/oxipng@2.3.0`) | Perceptual palette quantization with alpha intact, or 100% pixel-lossless OxiPNG optimization |
| **WebP** | **libwebp WASM** (`@jsquash/webp@1.5.0`) | Method 6 effort, Sharp YUV, lossless & lossy alpha modes |
| **AVIF** | **libaom AVIF WASM** (`@jsquash/avif@2.1.1`) | Browser-local AVIF encoding with target-size calibration |
| **Apple HEIC / HEIF** | **libheif-js WASM** (`libheif-js@1.19.8`) | Magic-byte `ftyp` detection → RGBA `OffscreenCanvas` → MozJPEG / WebP / PNG locally |
| **PDF (Vector & Target-Size)** | **`pdf-lib@1.17.1`** + **`fflate@0.8.2`** + **`pdfjs-dist@4.10.38`** | Duplicate XObject merging, DEFLATE L9 stream recompression, object streams, 9-profile binary search keeping vector text selectable (+ optional scan fallback) |
| **Word / PowerPoint / Excel** | **Native OOXML (`fflate@0.8.2` + MozJPEG / OxiPNG)** | Rewrites only `word/media/`, `ppt/media/`, `xl/media/` raster assets in-place; preserves all XML, styles, formulas, speaker notes, macros (`vbaProject.bin`), and skips signed docs (`_xmlsignatures/`) untouched |

---

## Latest Versioned CI Verification Record (`v2.1.0`)

| Field | Verified Value |
|---|---|
| **Verification Suite Release** | **`v2.1.0`** (`package.json` `2.1.0`) |
| **Verification Date (UTC)** | **`2026-11-30T07:03:12Z`** |
| **Verified Commit SHA** | [`382907b0533b43351056740d757d1cb6ca800a18`](https://github.com/guyuedumingx/filecompressor/commit/382907b0533b43351056740d757d1cb6ca800a18) |
| **Public GitHub Actions Run** | [**Run `#46370568518` — 4/4 Jobs PASS**](https://github.com/guyuedumingx/filecompressor/actions/runs/46370568518) |
| **Jobs Passed** | `Native OOXML Office Unit Tests` (5/5) · `Privacy Audit & Multi-Browser Compatibility` (6/6 Privacy + 18/18 Chromium/Firefox/WebKit) · `Windows Microsoft Edge Compatibility (windows-latest)` (6/6) · `Real Office Suite Open Verification (LibreOffice 26.2.7.3)` (3/3) |

> **Transparency note:** All automated audits below are authored and executed by FileCompressor's maintainers against live production (`https://filecompressor.dev`) in public GitHub Actions CI. They are reproducible first-party proofs (anyone can clone this repo and re-run them locally), not third-party certifications.

---

## 1. Reproducible Zero-Upload Privacy Audit (`npm run verify:privacy` — 6/6 PASS)

Full JSON artifact: [`benchmarks/privacy-verification-report.json`](./benchmarks/privacy-verification-report.json) · Live in-tab checker: [filecompressor.dev/privacy-verification](https://filecompressor.dev/privacy-verification)

The Playwright audit injects a unique canary filename (`fc-canary-9a4e7c2b`) and binary canary payload (`FC_CANARY_SECRET_9A4E7C2B`), runs real compression jobs, and inspects every outbound HTTP request, beacon, WebSocket frame, and browser storage API:

| Verification Check | Observed Result | Detail |
|---|---|---|
| User file bytes uploaded (`GET`/`POST`/`PUT`/`sendBeacon`/`WebSocket`) | **0 B (PASS)** | Canary payload (`FC_CANARY_SECRET_9A4E7C2B`) absent from every outbound request |
| User filenames transmitted | **0 occurrences (PASS)** | Canary filename (`fc-canary-9a4e7c2b`) absent from all URLs, headers, query params, and bodies |
| Thumbnails transmitted | **0 B (PASS)** | Local previews rendered exclusively via ephemeral `blob:` URLs |
| Third-party file data | **0 B (PASS)** | External requests strictly read-only CDN assets (`cdn.jsdelivr.net`, `fonts.googleapis.com`) & anonymous aggregate pageview telemetry |
| Persistent browser file storage | **0 file blobs (PASS)** | `sessionStorage: 0`, `IndexedDB: 0`; zero user files or filenames persisted anywhere |
| Disconnected offline compression | **PASS** | Offline PNG compression succeeded under Playwright `context.setOffline(true)` after pre-caching on `/offline-file-compressor` |

---

## 2. Matched-PSNR Competitor Benchmark (`2026-11-30`)

Full JSON artifact: [`benchmarks/competitor-matched-quality-2026-11-30.json`](./benchmarks/competitor-matched-quality-2026-11-30.json) · Live runner & corpus `.zip`: [filecompressor.dev/compression-benchmark](https://filecompressor.dev/compression-benchmark)

Identical downloaded `fc-bench-v2` corpus files tested via public free web interfaces with full-frame RGB PSNR (dB), alpha verification, and poppler `pdfinfo`/`pdftotext`/`pdfimages`:

| Corpus File | Tool & Mode | Upload? | Output Size | Savings | Measured Fidelity / Integrity |
|---|---|---|---:|---:|---|
| `bench-photo-1600x1066.jpg` (`635.8 KB`) | **FileCompressor · MozJPEG Q76** | **No** | **69.7 KB** | **−89.0%** | **35.86 dB** PSNR |
| `bench-photo-1600x1066.jpg` (`635.8 KB`) | Squoosh · MozJPEG Q76 | No | 76.2 KB | −88.0% | 35.96 dB PSNR |
| `bench-photo-1600x1066.jpg` (`635.8 KB`) | **FileCompressor · MozJPEG Q90** *(TinyPNG PSNR match)* | **No** | **259.2 KB** | **−59.2%** | **37.75 dB** PSNR |
| `bench-photo-1600x1066.jpg` (`635.8 KB`) | TinyPNG (auto preset) | Yes | 268.2 KB | −57.8% | 37.82 dB PSNR |
| `bench-photo-1600x1066.jpg` (`635.8 KB`) | **FileCompressor · libwebp Q76 (method 6)** | **No** | **52.1 KB** | **−91.8%** | **35.73 dB** PSNR |
| `bench-photo-1600x1066.jpg` (`635.8 KB`) | Squoosh · WebP Q76 (effort 4) | No | 87.2 KB | −86.3% | 36.02 dB PSNR |
| `bench-ui-1600x1066.png` (`159.1 KB`) | **FileCompressor · ImageQuant + OxiPNG Q76** | **No** | **42.3 KB** | **−73.4%** | **62.68 dB** PSNR · Alpha intact |
| `bench-ui-1600x1066.png` (`159.1 KB`) | Squoosh · OxiPNG + Palette (256 colors) | No | 43.4 KB | −72.7% | 65.51 dB PSNR · Alpha intact |
| `bench-ui-1600x1066.png` (`159.1 KB`) | TinyPNG (auto preset) | Yes | 37.0 KB | −76.7% | 57.13 dB PSNR · Alpha intact |
| `bench-ui-1600x1066.png` (`159.1 KB`) | **FileCompressor · OxiPNG Lossless (Q100)** | **No** | **87.5 KB** | **−45.0%** | **100% pixel-lossless** · Alpha intact |
| `bench-ui-1600x1066.png` (`159.1 KB`) | Squoosh · OxiPNG Lossless (effort 2) | No | 87.9 KB | −44.8% | Near-lossless · Alpha intact |
| `bench-report-4pages.pdf` (`1.17 MB`) | **FileCompressor · PDF Balanced** | **No** | **174.7 KB** | **−85.4%** | **211–218 PPI** kept · Text selectable |
| `bench-report-4pages.pdf` (`1.17 MB`) | PDF24 web (144 DPI / Q75) | Yes | 187.6 KB | −84.3% | 144 PPI · Text selectable |
| `bench-report-4pages.pdf` (`1.17 MB`) | iLovePDF web (Recommended) | Yes | 123.1 KB | −89.7% | 150 PPI · Text selectable |
| `bench-report-4pages.pdf` (`1.17 MB`) | **FileCompressor · PDF Strong** | **No** | **105.0 KB** | **−91.2%** | **150 PPI** photos / **218 PPI** UI · Text selectable |

---

## 3. LibreOffice-Verified Native OOXML Office Compression (`.docx` / `.pptx` / `.xlsx` — 3/3 PASS)

Full JSON artifact: [`benchmarks/office-open-verification-report.json`](./benchmarks/office-open-verification-report.json) · Script: [`scripts/verify-office-open.mjs`](./scripts/verify-office-open.mjs) · Pure unit tests: [`test/ooxml-compressor.test.mjs`](./test/ooxml-compressor.test.mjs)

Spec-compliant ECMA-376 fixtures with high-resolution embedded JPEG/PNG media, tables, speaker notes, and live Excel formulas (`=SUM(B2:B4)`) are compressed in-browser on `https://filecompressor.dev`, validated with `python-docx` / `python-pptx` / `openpyxl`, and opened/exported cleanly in **LibreOffice `26.2.7.3`** in CI:

| Format | Live Tool | Original → Compressed | Savings | OOXML Parser Reload | Real Office Opening (`LibreOffice 26.2.7.3`) |
|---|---|---:|---:|---|---|
| **Word (`.docx`)** | [`/compress-docx`](https://filecompressor.dev/compress-docx) | `1.48 MB → 88.7 KB` | **−94.2%** | PASS (`6 paragraphs, 1 table`) | **PASS** — Writer rendered 2 pages, all tokens intact |
| **PowerPoint (`.pptx`)** | [`/compress-pptx`](https://filecompressor.dev/compress-pptx) | `1.48 MB → 82.6 KB` | **−94.6%** | PASS (`3 slides, speaker notes intact`) | **PASS** — Impress rendered 3 slides, all titles intact |
| **Excel (`.xlsx`)** | [`/compress-xlsx`](https://filecompressor.dev/compress-xlsx) | `1.45 MB → 51.3 KB` | **−96.6%** | PASS (`=SUM(B2:B4)`, `2 images`) | **PASS** — Calc evaluated `=SUM(B2:B4)` → `720`, rendered 2 pages |

**Safety guarantees built into the OOXML compressor:**
- Never modifies `[Content_Types].xml`, `_rels/`, slide/sheet XML, charts, fonts, EMF/WMF/SVG vectors, or VBA macros (`vbaProject.bin`).
- Detects digitally signed documents (`_xmlsignatures/`) and returns the original file untouched so cryptographic signatures never break.
- Rejects OLE2 legacy/encrypted containers cleanly and enforces ZIP-bomb bounds (5,000 entries, 80 MB per entry, 450 MB uncompressed in production).
- Re-parses the repacked archive after `zipSync` to assert exact entry count and required root XML presence before returning bytes.

*Honest note: LibreOffice `26.2.7.3` (Writer, Calc, Impress) and strict ECMA-376 parsers verify all 3 formats in public CI; community reports from proprietary Microsoft 365 desktop Word/Excel/PowerPoint are always welcome via GitHub Issues.*

---

## 4. Multi-Engine Browser Compatibility (24/24 Automated Checks PASS)

Full JSON artifacts: [`benchmarks/browser-compatibility-report.json`](./benchmarks/browser-compatibility-report.json) & [`benchmarks/windows-edge-report.json`](./benchmarks/windows-edge-report.json) · Live self-test: [filecompressor.dev/browser-compatibility](https://filecompressor.dev/browser-compatibility)

| Browser Engine / Platform | PDF (2 pages & text kept) | JPEG (MozJPEG) | PNG (Alpha intact) | WebP (`libwebp`) | Batch ZIP (`fflate`) | Native Office (`.pptx/.docx/.xlsx`) |
|---|---|---|---|---|---|---|
| **Chromium `159.0.8154.6`** (`ubuntu-latest` CI) | PASS | PASS | PASS | PASS | PASS | PASS |
| **Firefox `159.0`** (`ubuntu-latest` CI) | PASS | PASS | PASS | PASS* | PASS | PASS |
| **WebKit `27.2`** (Safari engine, `ubuntu-latest` CI) | PASS | PASS | PASS | PASS | PASS | PASS |
| **Microsoft Edge `158.0.4370.33`** (`windows-latest` CI, real `msedge`) | PASS (`493 KB → 81 KB`) | PASS (`491 KB → 97 KB`) | PASS (`22 KB → 4.3 KB`) | PASS (`491 KB → 180 KB`) | PASS (3 entries) | PASS (PPTX/DOCX/XLSX all verified) |
| *iPhone Safari / Android Chrome (physical handsets)* | *Pending physical hardware CI* | *Pending* | *Pending* | *Pending* | *Pending* | *Pending* |

*\*Headless Playwright Firefox suppresses synthetic `download` events for `.webp` blob anchor clicks; the Firefox WebP check fetches the exact output `blob:` URL directly to verify `RIFF/WEBP` headers and byte reduction.*

---

## 5. `fc-bench-v3` — 35-PDF 8-Category Matched-Quality (SSIM / PSNR) & Complex PDF Compatibility Suite

Full JSON artifact: [`benchmarks/fc-bench-v3/results/latest-results.json`](./benchmarks/fc-bench-v3/results/latest-results.json) · Full Markdown report: [`benchmarks/fc-bench-v3/results/latest-report.md`](./benchmarks/fc-bench-v3/results/latest-report.md) · SHA-256 Corpus Manifest: [`benchmarks/fc-bench-v3/manifest.json`](./benchmarks/fc-bench-v3/manifest.json)

`fc-bench-v3` upgrades our open benchmark suite from 6 general assets (`fc-bench-v2`) to **35 deterministic, zero-copyright-risk, spec-valid (`qpdf --check` exit 0) PDFs across 8 real-world document categories** (`111.02 MB` total; reproducible byte-for-byte on Linux arm64/x86_64, macOS, and Windows via `npm run bench:v3:verify`, plus optional `62 MB` / `125 MB` local stress fixtures via `--include-large`).

Every PDF is executed in real life against live [`https://filecompressor.dev/pdf`](https://filecompressor.dev/pdf) (**Balanced** & **Strong** presets in Playwright Chromium with `0 B` upload network auditing) alongside local **Ghostscript `10.02.1`** (`/ebook` 150 DPI & `/screen` 72 DPI) and **`qpdf 11.9.0`** (lossless object streams + DEFLATE L9), then scored automatically with 120 DPI `pdftoppm` rendering, Wang et al. 11×11 Gaussian **SSIM**, full-frame RGB **PSNR (dB)**, `pdftotext` Unicode recall, and `pdf-lib` AcroForm / Outlines / Link Annotation / `/SMask` / `DeviceCMYK` structural checks.

### Overall 35-PDF Comparison (`2026-12-13`, 111.02 MB Corpus)

| Engine | Succeeded | Total Size (Before → After) | Weighted Savings | Mean SSIM | Mean PSNR | Avg Time | `qpdf` Clean | AcroForms Kept | Outlines Kept | Links Kept |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **FileCompressor.dev (Balanced)** | 35/35 | `111.02 MB → 20.28 MB` | **−81.74%** | **0.9660** | **75.33 dB** | 1,101 ms | **35/35** | **5/5** *(70/70 fields)* | **7/7** | **10/10** |
| **FileCompressor.dev (Strong)** | 35/35 | `111.02 MB → 16.95 MB` | **−84.73%** | **0.9551** | **74.45 dB** | 747 ms | **35/35** | **5/5** *(70/70 fields)* | **7/7** | **10/10** |
| Ghostscript `/ebook` (150 DPI) | 35/35 | `111.02 MB → 45.91 MB` | −58.65% | 0.9661 | 37.24 dB | 657 ms | 35/35 | **0/5** *(flattened/lost)* | 7/7 | 10/10 |
| Ghostscript `/screen` (72 DPI) | 35/35 | `111.02 MB → 7.25 MB` | −93.47% | 0.9383 | 29.75 dB | 620 ms | 35/35 | **0/5** *(flattened/lost)* | 7/7 | 10/10 |
| `qpdf` Lossless (ObjStreams + Flate 9) | 35/35 | `111.02 MB → 110.30 MB` | −0.65% | 1.0000 | 99.99 dB | 114 ms | 35/35 | 5/5 | 7/7 | 10/10 |

### Matched-Quality Bucketing (Grouped by Measured Post-Compression SSIM)

| Quality Tier | FileCompressor Balanced | FileCompressor Strong | Ghostscript `/ebook` | Ghostscript `/screen` | `qpdf` Lossless |
|---|---|---|---|---|---|
| **High Fidelity (`SSIM ≥ 0.98`)** | **24 files** · −76.73% weighted · SSIM 0.9989 · 93.23 dB | 23 files · −34.75% weighted · SSIM 0.9995 · 95.37 dB | 21 files · −26.48% weighted · SSIM 0.9928 · 43.22 dB | 14 files · −82.47% weighted · SSIM 0.9894 · 32.25 dB | 35 files · −0.65% weighted · SSIM 1.0000 |
| **Balanced (`0.95 ≤ SSIM < 0.98`)** | 4 files · −76.44% weighted · SSIM 0.9631 · 45.53 dB | 2 files · −98.80% weighted · SSIM 0.9725 · 37.08 dB | 9 files · −96.74% weighted · SSIM 0.9732 · 27.38 dB | 9 files · −85.51% weighted · SSIM 0.9723 · 26.86 dB | 0 files |
| **Strong (`SSIM < 0.95`)** | 7 files · −90.34% weighted · SSIM 0.8550 · 31.01 dB | 10 files · −85.23% weighted · SSIM 0.8493 · 33.80 dB | 5 files · −63.54% weighted · SSIM 0.8413 · 29.88 dB | 12 files · −94.71% weighted · SSIM 0.8531 · 29.01 dB | 0 files |

### 8-Category Complex PDF Compatibility & Compression Matrix

| Category (Files) | FC Balanced (Save / SSIM) | FC Strong (Save / SSIM) | GS `/ebook` (Save / SSIM) | Complex Feature Verification (`FileCompressor.dev`) |
|---|---:|---:|---:|---|
| **`text-legal`** (5) | **−48.40%** / `1.0000` | **−48.40%** / `1.0000` | −54.97% / `0.9887` | **PASS** — 100% vector text intact, XMP/PieceInfo stripped, 0 bloat on already-compact PDF (`GS` bloated +0.58%) |
| **`academic-vector`** (5) | **−51.59%** / `0.9999` | **−55.01%** / `0.9998` | −65.15% / `0.9782` | **PASS** — Two-column math/Greek Unicode, dense vector plots & URI/internal links 100% intact *(lower pure-font reduction than GS)* |
| **`ebook-manual`** (5, 52–120p) | **−73.24%** / `1.0000` | **−78.54%** / `1.0000` | −79.64% / `0.9865` | **PASS** — 120-page manual processed in <0.5s; 100% nested `/Outlines` bookmarks & clickable TOC `/GoTo` links preserved |
| **`scanned-photo`** (5) | **−90.28%** / `0.8195` | **−95.83%** / `0.7650` | −25.52% / `0.8949` | **KNOWN LIMITATION** — Invisible `3 Tr` OCR layer 100% intact, high savings, but scan SSIM drops to `0.79–0.86` (Balanced) / `0.73–0.79` (Strong) vs GS `/ebook` `0.9267` on grayscale archive (`18`) |
| **`design-transparency-cmyk`** (5) | **−35.12%** / `0.9685` | **−37.19%** / `0.9604` | −37.56% / `0.9725` | **MIXED / KNOWN LIMITATION** — RGBA `/SMask` & `ExtGState` **PASS** (`0` black boxes, `0` SMask dim mismatches, −85.8% to −93.8%); **`DeviceCMYK` rasters skipped untouched** (`23`: −0.12% vs GS −54.27%; `24`: −18.92% vs GS −43.02%) |
| **`interactive-forms`** (4) | **−85.79%** / `0.9899` | **−92.35%** / `0.9798` | −4.47% / `0.9833` | **PASS** — 100% `AcroForm` fields, names, pre-filled text, checkboxes, radio groups & dropdowns kept (`GS` lost `0/5` forms!) |
| **`multilingual-fonts`** (4) | **−74.92%** / `0.9880` | **−80.46%** / `0.9840` | −7.51% / `0.9709` | **PASS** — 100% `pdftotext` recall across diacritics, `ﬁ`/`ﬂ`/`ﬃ` ligatures, Greek, Cyrillic, Math, SC/TC Chinese & Japanese (`GS` broke Greek/Cyrillic & CJK `ToUnicode` CMaps on `31`–`32`!) |
| **`large-stress`** (2, 18–27 MB) | **−97.90%** / `0.9804` | **−98.80%** / `0.9725` | −97.60% / `0.9463` | **PASS** — 18.25 MB → 532.6 KB (`3.96s`) & 27.06 MB → 443.9 KB (`3.69s`), duplicate XObjects merged, Outlines + AcroForm intact |

### Mobile Constrained-Device Emulation (`iPhone 14` Viewport + 4× CPU Throttle) & Honest Capability Boundaries

- **Emulated Mobile Stress (`6/6` Completed, `0` Crashes, Max Main-Thread Heap `8.5 MB`):** `01` Legal (2.73s), `14` 120-page E-Book (3.15s), `16` 5.67 MB Color Scan (5.30s, −88.75%), `21` 2.52 MB SMask Alpha Design (5.16s, −85.79%), `27` Interactive AcroForm (3.37s, −80.72%), and `34` 18.25 MB High-Res Portfolio (6.88s, −97.15%).
- **Extra-Large Local Boundary Verification:** On desktop Chromium, a `125.23 MB` multi-page photo stress PDF completed in `4.19s` (`−99.7%`, `0` crashes), while `250.45 MB` cleanly triggered the `200 MB` desktop guard and `125.23 MB` cleanly triggered the `100 MB` mobile guard.
- **Honest Known Limitations (Tracked in [`test/pdf-compatibility.spec.mjs`](./test/pdf-compatibility.spec.mjs)):**
  1. **`DeviceCMYK` prepress rasters (`23`, `24`)** are currently left uncompressed (zero color corruption, SSIM `1.0000` / `0.9551`, but only `0.12%` savings on CMYK-only print proofs vs Ghostscript `-54.27%`).
  2. **High-contrast full-page document scans (`16`–`20`)** experience sharper SSIM degradation (`0.79–0.86` Balanced, `0.73–0.79` Strong) than Ghostscript `/ebook` on grayscale text scans (`0.9267`) due to fixed `maxDim` downsampling + 4:2:0 chroma subsampling.
  3. **Pure-font academic PDFs (`06`–`09`)** preserve pixel-perfect `SSIM 1.0000` but save less (`11–23%`) than Ghostscript (`26–38%`) because `FontFile2` stream deduplication is not yet implemented.
  4. **Physical mobile hardware** (real iOS Safari Jetsam limits on 60–100 MB non-deduplicated PDFs) remains beyond headless Chromium emulation and requires physical device verification.

---

## 6. Legacy Reproducible Corpus Benchmark (`fc-bench-v2`, 6 Files / 15 Passes)

Full JSON artifact: [`benchmarks/fc-bench-v2-chrome-results.json`](./benchmarks/fc-bench-v2-chrome-results.json)

| Test File | Engine / Mode | Original → Compressed | Savings | Fidelity / Notes |
|---|---|---:|---:|---|
| `bench-photo-1600x1066.jpg` | Native Canvas JPEG (Q76 baseline) | 637.0 KB → 133.7 KB | −79.0% | 36.5 dB PSNR |
| `bench-photo-1600x1066.jpg` | **FileCompressor · MozJPEG WASM (Q76)** | 637.0 KB → **70.9 KB** | **−88.9%** | 35.9 dB PSNR |
| `bench-photo-1600x1066.jpg` | **FileCompressor · libwebp WASM (Q76 Sharp YUV)** | 637.0 KB → **52.6 KB** | **−91.7%** | 35.7 dB PSNR |
| `bench-already-compressed.jpg` | **FileCompressor · MozJPEG (Q82 safety guard)** | 60.0 KB → **60.0 KB** | **0.0%** | **Kept original (no-bloat guard)** |
| `bench-ui-1600x1066.png` | Native Canvas PNG (baseline) | 143.4 KB → 143.4 KB | 0.0% | Lossless (no gain) |
| `bench-ui-1600x1066.png` | **FileCompressor · ImageQuant + OxiPNG (Q76)** | 143.4 KB → **39.0 KB** | **−72.8%** | 66.0 dB PSNR |
| `bench-ui-1600x1066.png` | **FileCompressor · OxiPNG Lossless (Q100)** | 143.4 KB → **74.8 KB** | **−47.8%** | **100% pixel-lossless** |
| `bench-ui-1600x1066.png` | **FileCompressor · libwebp WASM (Q76)** | 143.4 KB → **41.7 KB** | **−70.9%** | 43.2 dB PSNR |
| `bench-report-4pages.pdf` | PDF Lossless Structure | 1.16 MB → 1.14 MB | −1.4% | Vector text selectable |
| `bench-report-4pages.pdf` | **PDF Balanced (150 DPI, MozJPEG Q72)** | 1.16 MB → **175.5 KB** | **−85.2%** | Vector text selectable |
| `bench-report-4pages.pdf` | **PDF Strong (105 DPI, MozJPEG Q56)** | 1.16 MB → **105.0 KB** | **−91.1%** | Vector text selectable |
| `bench-report-4pages.pdf` | **PDF Target Size (≤ 250 KB binary search)** | 1.16 MB → **235.0 KB** | **−80.2%** | Vector text selectable |
| `bench-text-only-3pages.pdf` | PDF Lossless (honest text floor) | 5.77 KB → 3.31 KB | −42.6% | Vector text selectable |
| `bench-deck-3slides.pptx` | **Native OOXML Balanced (editable `.pptx`)** | 1.19 MB → **151.6 KB** | **−87.5%** | Native `.pptx`, XML intact |
| `bench-deck-3slides.pptx` | **Native OOXML Strong (editable `.pptx`)** | 1.19 MB → **103.5 KB** | **−91.5%** | Native `.pptx`, XML intact |

---

## Repository Structure

```text
├── src/
│   ├── compressor-worker.js   # Core Web Worker compression engine (WASM codecs, PDF binary search, OOXML)
│   ├── ooxml-helpers.mjs      # Pure OOXML inspection, safety guards & in-place media optimizer
│   └── benchmark-harness.js   # Browser-runnable fc-bench-v2 benchmark harness
├── scripts/
│   ├── verify-privacy.mjs     # Playwright canary zero-upload + offline privacy audit
│   ├── verify-compatibility.mjs # 4-engine compatibility matrix (Chromium, Firefox, WebKit, Edge)
│   ├── verify-office-open.mjs # Live DOCX/PPTX/XLSX compression + LibreOffice open check
│   ├── generate-real-office-fixtures.py # ECMA-376 fixture generator
│   └── run-chrome-benchmark.mjs # Headless Chrome benchmark runner
├── test/
│   ├── ooxml-compressor.test.mjs # Pure Node unit tests for OOXML safety & integrity
│   ├── ssim-metrics.test.mjs     # Unit tests for 11x11 Gaussian SSIM, PSNR & Unicode text recall
│   └── pdf-compatibility.spec.mjs # 8-category complex PDF compatibility & non-regression assertions
└── benchmarks/
    ├── fc-bench-v3/
    │   ├── generate-corpus.mjs   # Deterministic 35-PDF (8-category) generator + SHA-256 verifier
    │   ├── run-benchmark.mjs     # Matched-quality 5-engine benchmark + Mobile 4x CPU stress runner
    │   ├── manifest.json         # Exact byte sizes, page counts & SHA-256 hashes for all 35 PDFs
    │   ├── lib/                  # Pure-JS builders, 11x11 Gaussian SSIM/PSNR, qpdf/poppler/pdf-lib inspector
    │   ├── fonts/                # Minimal Apache-2.0 CJK subset font (52 KB) for cross-OS determinism
    │   └── results/              # Latest real JSON & Markdown benchmark reports
    └── *.json                    # Versioned JSON artifacts from public GitHub Actions runs
```

---

## Run & Verify Locally

Requires **Node.js 22+**, plus `ghostscript`, `qpdf`, and `poppler-utils` (`pdftoppm`, `pdftotext`, `pdfinfo`) for `fc-bench-v3` (and Python 3.10+ + LibreOffice for `verify:office-open`):

```bash
git clone https://github.com/guyuedumingx/filecompressor.git
cd filecompressor
npm install
npx playwright install chromium firefox webkit

# fc-bench-v3 (35-PDF 8-Category Matched-Quality Benchmark & Complex Compatibility)
npm run test:metrics       # Pure-Node SSIM / PSNR / text recall unit tests
npm run bench:v3:verify    # Generate all 35 PDFs + assert 100% SHA-256 & qpdf --check=0
npm run bench:v3:quick     # Fast 11-PDF (all 8 categories) 5-engine benchmark + mobile stress
npm run bench:v3           # Full 35-PDF 5-engine benchmark + mobile 4x-CPU stress suite
npm run test:pdf-compat    # Complex PDF compatibility & non-regression assertions
node benchmarks/fc-bench-v3/generate-corpus.mjs --include-large # Also build 62MB/125MB stress PDFs

# Existing verification & fc-bench-v2 suites
npm run test:ooxml         # Pure OOXML Office unit tests
npm run verify:privacy     # Automated Playwright Zero-Upload Privacy Audit (canary + offline)
npm run verify:compat      # Multi-Browser Compatibility (Chromium, Firefox, WebKit)
npm run verify:edge        # Microsoft Edge Compatibility (requires Edge installed)
npm run verify:office-open # Live DOCX/PPTX/XLSX compression + LibreOffice open check
npm run benchmark          # Local Headless Chrome fc-bench-v2 benchmark harness
```

---

## License

MIT — see [LICENSE](./LICENSE).
