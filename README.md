# FileCompressor — Zero-Upload Browser WebAssembly Compression Engine & Verification Suite

**Live web app:** [filecompressor.dev](https://filecompressor.dev/) · **Privacy Audit:** [filecompressor.dev/privacy-verification](https://filecompressor.dev/privacy-verification) · **Compatibility Matrix:** [filecompressor.dev/browser-compatibility](https://filecompressor.dev/browser-compatibility) · **Live Benchmarks:** [filecompressor.dev/compression-benchmark](https://filecompressor.dev/compression-benchmark)

FileCompressor is a **100% free, zero-upload, browser-local file compressor** for **PDF, JPG, PNG, WebP, AVIF, Word (DOCX), PowerPoint (PPTX), Excel (XLSX), and ZIP** powered by compiled WebAssembly codecs inside a dedicated Web Worker—with **no uploads, no sign-up, no watermarks, and no daily limits**.

---

## Latest Versioned CI Verification Record (`v2.1.0` · `2026-11-30`)

| Field | Verified Value |
|---|---|
| **Release Version** | **`v2.1.0`** (`package.json` `2.1.0`) |
| **Verification Date (UTC)** | **`2026-11-30T07:03:12Z`** |
| **Verified Commit SHA** | [`382907b0533b43351056740d757d1cb6ca800a18`](https://github.com/guyuedumingx/filecompressor/commit/382907b0533b43351056740d757d1cb6ca800a18) |
| **Public GitHub Actions Run** | [**Run `#46370568518` — 4/4 Jobs PASS**](https://github.com/guyuedumingx/filecompressor/actions/runs/46370568518) |
| **Jobs Passed** | `Native OOXML Office Unit Tests` (5/5) · `Privacy Audit & Multi-Browser Compatibility` (6/6 Privacy + 18/18 Chromium/Firefox/WebKit) · `Windows Microsoft Edge Compatibility (windows-latest)` (6/6) · `Real Office Suite Open Verification (LibreOffice 26.2.7.3)` (3/3) |

> **Scope note:** All automated audits below are authored and executed by FileCompressor.dev's maintainers against live production (`https://filecompressor.dev`) in public GitHub Actions CI and should be treated as reproducible first-party verification rather than independent third-party certification.

---

## 1. Zero-Upload Privacy Audit (`npm run verify:privacy` — 6/6 PASS)

Full JSON: [`benchmarks/privacy-verification-report.json`](./benchmarks/privacy-verification-report.json) · Live report & in-tab checker: [filecompressor.dev/privacy-verification](https://filecompressor.dev/privacy-verification)

| Verification Check | Observed Result | Detail |
|---|---|---|
| User file bytes uploaded (`GET`/`POST`/`PUT`/`sendBeacon`/`WebSocket`) | **0 B (PASS)** | Canary payload (`FC_CANARY_SECRET_9A4E7C2B`) absent from every request |
| User filenames transmitted | **0 occurrences (PASS)** | Canary filename (`fc-canary-9a4e7c2b`) absent from all URLs, headers, and payloads |
| Thumbnails transmitted | **0 B (PASS)** | Local previews rendered via ephemeral `blob:` URLs |
| Third-party file data | **0 B (PASS)** | External requests strictly read-only CDN assets (`cdn.jsdelivr.net`, `fonts.googleapis.com`) & anonymous aggregate telemetry (`in.pvuv.ai`, `google-analytics.com`, Cloudflare `/cdn-cgi/rum`) |
| Persistent browser file storage | **0 file blobs (PASS)** | `sessionStorage: 0`, `IndexedDB: 0`; `localStorage` contains only PVUV's 36-byte anonymous visitor ID (`_pv_id`) |
| Disconnected offline compression | **PASS** | Offline PNG compression succeeded via Playwright `context.setOffline(true)` after pre-caching on `/offline-file-compressor` |

---

## 2. Multi-Engine Browser Compatibility (24/24 Automated Checks PASS Across 4 Desktop Engines)

Full JSON: [`benchmarks/browser-compatibility-report.json`](./benchmarks/browser-compatibility-report.json) & [`benchmarks/windows-edge-report.json`](./benchmarks/windows-edge-report.json) · Live matrix & self-test: [filecompressor.dev/browser-compatibility](https://filecompressor.dev/browser-compatibility)

| Browser Engine / Platform | PDF (2 pages & text kept) | JPEG (MozJPEG) | PNG (Alpha intact) | WebP (`libwebp`) | Batch ZIP (`fflate`) | Native Office (`.pptx/.docx/.xlsx`) |
|---|---|---|---|---|---|---|
| **Chromium `159.0.8154.6`** (`ubuntu-latest` CI) | PASS | PASS | PASS | PASS | PASS | PASS |
| **Firefox `159.0`** (`ubuntu-latest` CI) | PASS | PASS | PASS | PASS* | PASS | PASS |
| **WebKit `27.2`** (Safari engine, `ubuntu-latest` CI) | PASS | PASS | PASS | PASS | PASS | PASS |
| **Microsoft Edge `158.0.4370.33`** (`windows-latest` CI, real `msedge` on `win32`) | PASS (`493 KB → 81 KB`) | PASS (`491 KB → 97 KB`) | PASS (`22 KB → 4.3 KB`) | PASS (`491 KB → 180 KB`) | PASS (3 entries) | PASS (PPTX/DOCX/XLSX all verified) |
| *iPhone Safari (physical iOS handset)* | *Pending physical hardware* | *Pending* | *Pending* | *Pending* | *Pending* | *Pending* |
| *Android Chrome (physical Android handset)* | *Pending physical hardware* | *Pending* | *Pending* | *Pending* | *Pending* | *Pending* |

*\*Headless Playwright Firefox suppresses synthetic `download` events specifically for `.webp` blob anchor clicks; the Firefox WebP check fetches the exact output `blob:` URL directly to verify `RIFF/WEBP` headers and size reduction.*

---

## 3. Real Office Software Opening Verification (`LibreOffice 26.2.7.3` — 3/3 PASS)

Full JSON: [`benchmarks/office-open-verification-report.json`](./benchmarks/office-open-verification-report.json) · Script: [`scripts/verify-office-open.mjs`](./scripts/verify-office-open.mjs)

Spec-compliant ECMA-376 `.docx`, `.pptx`, and `.xlsx` fixtures with embedded high-res JPEG/PNG media, tables, speaker notes, and Excel formulas (`=SUM(B2:B4)`) are compressed live on `https://filecompressor.dev`, validated via `python-docx` / `python-pptx` / `openpyxl`, and opened/converted cleanly in **LibreOffice `26.2.7.3`** in CI:

| Format | Route | Original → Compressed | Savings | OOXML Parser Reload | Real Office Opening (`LibreOffice 26.2.7.3`) |
|---|---|---:|---:|---|---|
| **Word (`.docx`)** | `/compress-docx` | `1.48 MB → 88.7 KB` | **−94.2%** | PASS (`6 paragraphs, 1 table`) | **PASS** — Writer rendered 2 pages, all tokens intact |
| **PowerPoint (`.pptx`)** | `/compress-pptx` | `1.48 MB → 82.6 KB` | **−94.6%** | PASS (`3 slides, speaker notes intact`) | **PASS** — Impress rendered 3 slides, all titles intact |
| **Excel (`.xlsx`)** | `/compress-xlsx` | `1.45 MB → 51.3 KB` | **−96.6%** | PASS (`=SUM(B2:B4)`, `2 images`) | **PASS** — Calc evaluated `=SUM(B2:B4)` → `720`, rendered 2 pages |

*Honest note: LibreOffice `26.2.7.3` (Writer, Calc, Impress) and strict ECMA-376 parsers verify all 3 formats in public CI; interactive verification in proprietary Microsoft 365 desktop Word/Excel/PowerPoint remains welcome from community reviewers.*

---

## 4. Reproducible Benchmark Suite (`fc-bench-v2`, 6 Files / 15 Passes)

Full JSON: [`benchmarks/fc-bench-v2-chrome-results.json`](./benchmarks/fc-bench-v2-chrome-results.json) · Live runner & corpus `.zip`: [filecompressor.dev/compression-benchmark](https://filecompressor.dev/compression-benchmark)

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

## 5. Matched-Quality Competitor Comparison (`2026-11-30`)

Full JSON: [`benchmarks/competitor-matched-quality-2026-11-30.json`](./benchmarks/competitor-matched-quality-2026-11-30.json) — exact same downloaded `fc-bench-v2` corpus files tested via public free web interfaces on `2026-11-30` with full-frame RGB PSNR (dB), alpha check, and poppler `pdfinfo`/`pdftotext`/`pdfimages`:

| Corpus File | Tool & Mode | Upload? | Output Size | Savings | Measured Fidelity / Integrity |
|---|---|---|---:|---:|---|
| `bench-photo-1600x1066.jpg` (`635.8 KB`) | **FileCompressor · MozJPEG Q76** | No | **69.7 KB** | **−89.0%** | **35.86 dB** PSNR |
| `bench-photo-1600x1066.jpg` (`635.8 KB`) | Squoosh · MozJPEG Q76 | No | 76.2 KB | −88.0% | 35.96 dB PSNR |
| `bench-photo-1600x1066.jpg` (`635.8 KB`) | **FileCompressor · MozJPEG Q90** *(TinyPNG PSNR match)* | No | **259.2 KB** | **−59.2%** | **37.75 dB** PSNR |
| `bench-photo-1600x1066.jpg` (`635.8 KB`) | TinyPNG (auto preset) | Yes | 268.2 KB | −57.8% | 37.82 dB PSNR |
| `bench-photo-1600x1066.jpg` (`635.8 KB`) | **FileCompressor · libwebp Q76 (method 6)** | No | **52.1 KB** | **−91.8%** | **35.73 dB** PSNR |
| `bench-photo-1600x1066.jpg` (`635.8 KB`) | Squoosh · WebP Q76 (effort 4) | No | 87.2 KB | −86.3% | 36.02 dB PSNR |
| `bench-ui-1600x1066.png` (`159.1 KB`) | **FileCompressor · ImageQuant + OxiPNG Q76** | No | **42.3 KB** | **−73.4%** | **62.68 dB** PSNR · Alpha intact |
| `bench-ui-1600x1066.png` (`159.1 KB`) | Squoosh · OxiPNG + Palette (256 colors) | No | 43.4 KB | −72.7% | 65.51 dB PSNR · Alpha intact |
| `bench-ui-1600x1066.png` (`159.1 KB`) | TinyPNG (auto preset) | Yes | 37.0 KB | −76.7% | 57.13 dB PSNR · Alpha intact |
| `bench-ui-1600x1066.png` (`159.1 KB`) | **FileCompressor · OxiPNG Lossless (Q100)** | No | **87.5 KB** | **−45.0%** | **100% pixel-lossless** · Alpha intact |
| `bench-ui-1600x1066.png` (`159.1 KB`) | Squoosh · OxiPNG Lossless (effort 2) | No | 87.9 KB | −44.8% | Near-lossless · Alpha intact |
| `bench-report-4pages.pdf` (`1.17 MB`) | **FileCompressor · PDF Balanced** | No | **174.7 KB** | **−85.4%** | **211–218 PPI** kept · Text selectable |
| `bench-report-4pages.pdf` (`1.17 MB`) | PDF24 web (144 DPI / Q75) | Yes | 187.6 KB | −84.3% | 144 PPI · Text selectable |
| `bench-report-4pages.pdf` (`1.17 MB`) | iLovePDF web (Recommended) | Yes | 123.1 KB | −89.7% | 150 PPI · Text selectable |
| `bench-report-4pages.pdf` (`1.17 MB`) | **FileCompressor · PDF Strong** | No | **105.0 KB** | **−91.2%** | **150 PPI** photos / **218 PPI** UI · Text selectable |

---

## Run Locally

Requires **Node.js 22+** (and Python 3.10+ + LibreOffice for `verify:office-open`):

```bash
git clone https://github.com/guyuedumingx/filecompressor.git
cd filecompressor
npm install
npx playwright install chromium firefox webkit

npm run test:ooxml        # Pure OOXML Office unit tests
npm run verify:privacy    # Automated Playwright Zero-Upload Privacy Audit
npm run verify:compat     # Multi-Browser Compatibility (Chromium, Firefox, WebKit)
npm run verify:edge       # Microsoft Edge Compatibility (requires Edge installed)
npm run verify:office-open # Live DOCX/PPTX/XLSX compression + LibreOffice open check
npm run benchmark         # Local Headless Chrome benchmark harness
```

## License

MIT — see [LICENSE](./LICENSE).
