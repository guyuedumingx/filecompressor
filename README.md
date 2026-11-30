# FileCompressor — Zero-Upload Browser WebAssembly Compression Engine & Verification Suite

**Live web app:** [filecompressor.dev](https://filecompressor.dev/) · **Privacy Audit:** [filecompressor.dev/privacy-verification](https://filecompressor.dev/privacy-verification) · **Compatibility Matrix:** [filecompressor.dev/browser-compatibility](https://filecompressor.dev/browser-compatibility) · **Live Benchmarks:** [filecompressor.dev/compression-benchmark](https://filecompressor.dev/compression-benchmark)

FileCompressor is a **100% free, zero-upload, browser-local file compressor** specializing in **PDF, images (JPEG, PNG, WebP, AVIF), native Office OOXML documents (PPTX, DOCX, XLSX), and local ZIP archives** powered by compiled WebAssembly codecs inside a dedicated Web Worker—with **no software download, no sign-up, no watermarks, no ads, and no daily quota**.

This repository publishes:
1. The client-side Web Worker compression engine (`src/compressor-worker.js`) and pure OOXML Office helper module (`src/ooxml-helpers.mjs`) + unit tests (`test/ooxml-compressor.test.mjs`).
2. Automated Playwright verification suites for **Zero-Upload Privacy** (`scripts/verify-privacy.mjs`) and **Multi-Browser Compatibility** across Chromium, Firefox, and WebKit (`scripts/verify-compatibility.mjs`).
3. The deterministic 6-file / 15-pass benchmark harness (`fc-bench-v2`, `src/benchmark-harness.js`) and saved JSON reports in `benchmarks/`.

---

## Automated Verification Results (2026-11-30, First-Party Reproducible Audits)

> **Scope note:** All automated audits below are authored and executed by FileCompressor.dev's maintainers against live production (`https://filecompressor.dev`) and should be treated as reproducible first-party verification rather than independent third-party certification. Clone this repo and run the commands below to reproduce independently.

### 1. Zero-Upload Privacy Audit (`npm run verify:privacy` — 6/6 PASS)

Full report: [`benchmarks/privacy-verification-report.json`](./benchmarks/privacy-verification-report.json) · Live report & in-tab checker: [filecompressor.dev/privacy-verification](https://filecompressor.dev/privacy-verification)

| Verification Check | Observed Result | Detail |
|---|---|---|
| User file bytes uploaded (`GET`/`POST`/`PUT`/`sendBeacon`/`WebSocket`) | **0 B (PASS)** | Canary payload (`FC_CANARY_SECRET_9A4E7C2B`) absent from every request |
| User filenames transmitted | **0 occurrences (PASS)** | Canary filename (`fc-canary-9a4e7c2b`) absent from all URLs, headers, and payloads |
| Thumbnails transmitted | **0 B (PASS)** | Local previews rendered via ephemeral `blob:` URLs |
| Third-party file data | **0 B (PASS)** | External requests strictly read-only CDN assets (`cdn.jsdelivr.net`, `fonts.googleapis.com`) & anonymous aggregate telemetry (`in.pvuv.ai`, `google-analytics.com`, Cloudflare `/cdn-cgi/rum`) |
| Persistent browser file storage | **0 file blobs (PASS)** | `sessionStorage: 0`, `IndexedDB: 0`; `localStorage` contains only PVUV's 36-byte anonymous visitor ID (`_pv_id`) |
| Disconnected offline compression | **PASS** | Offline PNG compression succeeded via Playwright `context.setOffline(true)` after pre-caching on `/offline-file-compressor` |

### 2. Multi-Engine Browser Compatibility (`npm run verify:compat` — 18/18 PASS)

Full report: [`benchmarks/browser-compatibility-report.json`](./benchmarks/browser-compatibility-report.json) · Live matrix & self-test: [filecompressor.dev/browser-compatibility](https://filecompressor.dev/browser-compatibility)

| Browser Engine (Playwright Desktop) | PDF (2 pages & text kept) | JPEG (MozJPEG) | PNG (Alpha intact) | WebP (`libwebp`) | Batch ZIP (`fflate`) | Native Office (`.pptx` OOXML) |
|---|---|---|---|---|---|---|
| **Chromium `159.0.8154.6`** | PASS (`493 KB → 81 KB`) | PASS (`491 KB → 97 KB`) | PASS (`22 KB → 5.1 KB`) | PASS (`491 KB → 180 KB`) | PASS (3 entries) | PASS (`514 KB → 86 KB`) |
| **Firefox `159.0`** | PASS (`493 KB → 81 KB`) | PASS (`491 KB → 97 KB`) | PASS (`22 KB → 5.1 KB`) | PASS (`491 KB → 180 KB`)* | PASS (3 entries) | PASS (`514 KB → 86 KB`) |
| **WebKit `27.2` (Safari engine)** | PASS (`493 KB → 81 KB`) | PASS (`491 KB → 97 KB`) | PASS (`22 KB → 5.1 KB`) | PASS (`491 KB → 181 KB`) | PASS (3 entries) | PASS (`514 KB → 86 KB`) |
| *Edge (Windows) / iPhone Safari / Android Chrome* | *Pending physical device test* | *Pending* | *Pending* | *Pending* | *Pending* | *Pending* |

*\*Headless Playwright Firefox suppresses synthetic `download` events specifically for `.webp` blob anchor clicks; the Firefox WebP check fetches the exact output `blob:` URL directly to verify `RIFF/WEBP` headers and size reduction.*

### 3. Reproducible Benchmark Results (`fc-bench-v2`, 6 Files / 15 Passes)

Full JSON: [`benchmarks/fc-bench-v2-chrome-results.json`](./benchmarks/fc-bench-v2-chrome-results.json) · Live interactive runner & corpus download: [filecompressor.dev/compression-benchmark](https://filecompressor.dev/compression-benchmark)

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

## Native OOXML Office Compression Architecture

Instead of wrapping `.pptx`, `.docx`, or `.xlsx` inside an outer `.zip`, FileCompressor unpacks the OOXML archive locally in the browser using `fflate@0.8.2`, optimizes embedded JPEG and PNG images inside `ppt/media/`, `word/media/`, or `xl/media/` using MozJPEG WASM and ImageQuant + OxiPNG WASM while preserving filenames, dimensions, and formats, and repacks a directly editable `.pptx`, `.docx`, or `.xlsx` file.

Safety guards (unit-tested in `test/ooxml-compressor.test.mjs`):
- All XML, layouts, styles, animations, speaker notes, formulas, charts, VBA macros, and non-JPG/PNG assets are copied byte-for-byte untouched.
- Digitally signed (`_xmlsignatures/`) and OLE2 encrypted documents are skipped cleanly untouched.
- ZIP-bomb / oversized unpacked byte guards prevent browser tab OOM.
- No-bloat retention guard returns the original file untouched if total archive size does not decrease.

---

## Run Locally

Requires **Node.js 22+**:

```bash
git clone https://github.com/guyuedumingx/filecompressor.git
cd filecompressor
npm install
npx playwright install chromium firefox webkit

# 1. Run pure OOXML Office unit tests (no browser required)
npm run test:ooxml

# 2. Run automated Playwright Zero-Upload Privacy Verification against live site
npm run verify:privacy

# 3. Run automated Playwright Multi-Browser Compatibility Suite (Chromium, Firefox, WebKit)
npm run verify:compat

# 4. Run local Headless Chrome benchmark harness
npm run benchmark
```

---

## Honest Product Boundaries

- **Video & audio not currently supported:** FileCompressor currently specializes in PDF, image, native Office (PPTX/DOCX/XLSX), and ZIP compression. Video and audio recompression (MP4, MOV, MP3, WAV) are omitted to keep initial load fast and avoid heavy client-side media transcoding memory overhead.
- **Zero File Uploads vs. Zero Network Requests:** Loading the site makes read-only `GET` fetches for HTML/CSS/JS, the `Inter` font, lazy-loaded WASM codecs on `cdn.jsdelivr.net`, and lightweight anonymous aggregate telemetry (`in.pvuv.ai`, GA4, Cloudflare RUM) carrying zero file bytes or filenames.
- **PDF selectable text:** `Balanced`, `Strong`, `Lossless`, and default `Target size` modes keep vector text selectable. Only opt-in `Scan extreme` / scan fallback modes rasterize pages.
- **Encrypted & signed files:** Password-protected PDFs/Office files must be unlocked first; digitally signed Office packages are skipped automatically and digitally signed PDFs lose signature validity if rewritten.
- **Browser RAM limits:** Up to 100 MB per PDF/Office file, 50 MB per image, 40 files per batch (keep mobile PDFs ≤ 40 MB and batches to 5–15 files).

---

## Live Specialized Tools on FileCompressor.dev

- **Core & Verification:** [All-in-One Compressor](https://filecompressor.dev/) · [Privacy Verification](https://filecompressor.dev/privacy-verification) · [Browser Compatibility](https://filecompressor.dev/browser-compatibility) · [Compression Benchmarks](https://filecompressor.dev/compression-benchmark) · [2026 Comparison](https://filecompressor.dev/best-free-online-file-compressors)
- **Native Office OOXML:** [Compress PowerPoint (.pptx)](https://filecompressor.dev/compress-pptx) · [Compress Word (.docx)](https://filecompressor.dev/compress-docx) · [Compress Excel (.xlsx)](https://filecompressor.dev/compress-xlsx)
- **PDF Compression & Workflows:** [Reduce PDF Size](https://filecompressor.dev/pdf) · [PDF Size Analyzer](https://filecompressor.dev/pdf-size-analyzer) · [Compress Scanned PDF](https://filecompressor.dev/compress-scanned-pdf) · [ATS-Safe Resume PDF](https://filecompressor.dev/compress-resume-pdf) · [Split & Compress PDF](https://filecompressor.dev/split-and-compress-pdf) · [200 KB](https://filecompressor.dev/compress-pdf-to-200kb) · [300 KB](https://filecompressor.dev/compress-pdf-to-300kb) · [500 KB](https://filecompressor.dev/compress-pdf-to-500kb) · [1 MB](https://filecompressor.dev/compress-pdf-to-1mb) · [2 MB](https://filecompressor.dev/compress-pdf-to-2mb)
- **Image & Workflow Tools:** [Compress Image](https://filecompressor.dev/compress-image) · [100 KB](https://filecompressor.dev/compress-image-to-100kb) · [200 KB](https://filecompressor.dev/compress-image-to-200kb) · [500 KB](https://filecompressor.dev/compress-image-to-500kb) · [Lossless](https://filecompressor.dev/lossless-image-compressor) · [Batch ZIP](https://filecompressor.dev/batch-image-compressor) · [Email](https://filecompressor.dev/compress-files-for-email) · [Discord & WhatsApp](https://filecompressor.dev/compress-files-for-discord-whatsapp) · [Offline Mode](https://filecompressor.dev/offline-file-compressor) · [Private Mode](https://filecompressor.dev/private-file-compressor)

## License

MIT — see [LICENSE](./LICENSE).
