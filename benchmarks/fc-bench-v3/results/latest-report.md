# `fc-bench-v3` Matched-Quality & Complex PDF Benchmark Report

- **Target Site:** `https://filecompressor.dev`
- **Run Timestamp (UTC):** `2026-12-13T10:30:51.441Z`
- **Mode:** `full` (35 PDFs across 8 categories, total 110.89 MB)
- **Render Metric DPI:** `120 DPI` (`pdftoppm -png -r 120` + 11×11 Gaussian SSIM + RGB PSNR)
- **Environment:** Node `v22.23.5` · Chromium `158.0.8127.18` · Ghostscript `10.02.1` · `qpdf version 11.9.0` · `pdftoppm version 24.02.0`
- **Zero-Upload Network Audit (Browser Runs):** **PASS (0 B uploaded)** — `70` real browser compressions, `0` non-analytics POST/PUT, `0` binary PDF leaks, `0` filename leaks (anonymous JSON telemetry beacons observed: `44`, max batched payload `3615 B`).

## 1. Overall Engine Summary (All Tested PDFs)

*Methodology note: `Pixel-Identical (∞ dB)` counts files with zero sampled pixel error (`pooledMSE = 0`). `Finite Lossy PSNR` averages whole-sample pooled PSNR strictly across files with actual lossy pixel changes (`pooledMSE > 0`) — never mixing sentinel infinity placeholders into arithmetic means. `Main-Thread Heap` measures Chromium `performance.memory.usedJSHeapSize` on the page thread; WebAssembly codecs execute inside an isolated Web Worker.*

| Engine | Succeeded | Total Bytes (Before → After) | Weighted Savings | Mean SSIM | Pixel-Identical (∞ dB) | Finite Lossy PSNR | Avg Time | Main-Thread Heap | qpdf Clean | Forms Kept | Outlines Kept | Links Kept |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **FileCompressor.dev (Balanced)** | 35/35 | 110.89 MB → 20.14 MB | **81.84%** | 0.9650 | 17/35 | 40.02 dB (18) | 1639 ms | 14.8 MB | 35/35 | 5/5 | 7/7 | 10/10 |
| **FileCompressor.dev (Strong)** | 35/35 | 110.89 MB → 16.81 MB | **84.84%** | 0.9528 | 17/35 | 37.45 dB (18) | 1031 ms | 14.5 MB | 35/35 | 5/5 | 7/7 | 10/10 |
| **Ghostscript /ebook (150 DPI)** | 35/35 | 110.89 MB → 45.89 MB | **58.62%** | 0.9636 | 3/35 | 30.32 dB (32) | 838 ms | CLI | 35/35 | 0/5 | 7/7 | 10/10 |
| **Ghostscript /screen (72 DPI)** | 35/35 | 110.89 MB → 7.23 MB | **93.48%** | 0.9358 | 0/35 | 28.87 dB (35) | 812 ms | CLI | 35/35 | 0/5 | 7/7 | 10/10 |
| **qpdf Lossless (ObjStreams+Flate9)** | 35/35 | 110.89 MB → 110.16 MB | **0.65%** | 1.0000 | 35/35 | N/A (all exact) | 155 ms | CLI | 35/35 | 5/5 | 7/7 | 10/10 |

## 2. Matched-Quality Bucketing (SSIM Tiers)

Files grouped objectively by measured post-compression SSIM into **High Fidelity (SSIM ≥ 0.98)**, **Balanced (0.95 ≤ SSIM < 0.98)**, and **Strong (SSIM < 0.95)**:

### High Fidelity / Lossless (SSIM ≥ 0.98)

| Engine | Files in Bucket | Pixel-Identical | Weighted Savings | Mean Savings | Mean SSIM | Finite Lossy PSNR | Avg Time |
|---|---:|---:|---:|---:|---:|---:|---:|
| FileCompressor.dev (Balanced) | 24 | 17 | 76.99% | 44.26% | 0.9987 | 51.35 dB (7) | 741 ms |
| FileCompressor.dev (Strong) | 23 | 17 | 35.12% | 43.43% | 0.9991 | 52.14 dB (6) | 308 ms |
| Ghostscript /ebook (150 DPI) | 21 | 3 | 26.43% | 38.04% | 0.9923 | 33.21 dB (18) | 841 ms |
| Ghostscript /screen (72 DPI) | 13 | 0 | 75.36% | 59.84% | 0.9893 | 31.79 dB (13) | 394 ms |
| qpdf Lossless (ObjStreams+Flate9) | 35 | 35 | 0.65% | 13.25% | 1.0000 | ∞ (all exact) | 155 ms |

### Balanced Practical (0.95 ≤ SSIM < 0.98)

| Engine | Files in Bucket | Pixel-Identical | Weighted Savings | Mean Savings | Mean SSIM | Finite Lossy PSNR | Avg Time |
|---|---:|---:|---:|---:|---:|---:|---:|
| FileCompressor.dev (Balanced) | 3 | 0 | 75.15% | 66.54% | 0.9609 | 37.66 dB (3) | 3616 ms |
| FileCompressor.dev (Strong) | 2 | 0 | 98.8% | 98.78% | 0.9693 | 28.07 dB (2) | 3917 ms |
| Ghostscript /ebook (150 DPI) | 9 | 0 | 96.79% | 38.90% | 0.9728 | 26.69 dB (9) | 542 ms |
| Ghostscript /screen (72 DPI) | 10 | 0 | 87.04% | 43.62% | 0.9727 | 26.96 dB (10) | 549 ms |
| qpdf Lossless (ObjStreams+Flate9) | 0 | 0 | — | — | — | — | — |

### Strong Compression (SSIM < 0.95)

| Engine | Files in Bucket | Pixel-Identical | Weighted Savings | Mean Savings | Mean SSIM | Finite Lossy PSNR | Avg Time |
|---|---:|---:|---:|---:|---:|---:|---:|
| FileCompressor.dev (Balanced) | 8 | 0 | 90.14% | 89.89% | 0.8652 | 31.00 dB (8) | 3593 ms |
| FileCompressor.dev (Strong) | 10 | 0 | 85.23% | 87.56% | 0.8428 | 30.50 dB (10) | 2117 ms |
| Ghostscript /ebook (150 DPI) | 5 | 0 | 63.54% | 39.30% | 0.8263 | 26.46 dB (5) | 1358 ms |
| Ghostscript /screen (72 DPI) | 12 | 0 | 94.71% | 93.84% | 0.8469 | 27.29 dB (12) | 1484 ms |
| qpdf Lossless (ObjStreams+Flate9) | 0 | 0 | — | — | — | — | — |

## 3. Category-by-Category Comparison (8 Categories × 5 Engines)

| Category | FC Balanced (Save / SSIM) | FC Strong (Save / SSIM) | GS /ebook (Save / SSIM) | GS /screen (Save / SSIM) | qpdf Lossless (Save / SSIM) |
|---|---|---|---|---|---|
| `text-legal` | 48.4% / 1 | 48.4% / 1 | 54.97% / 0.9887 | 54.8% / 0.9887 | 34.67% / 1 |
| `academic-vector` | 56.24% / 0.9998 | 59.98% / 0.9995 | 63.5% / 0.9776 | 64.51% / 0.9776 | 7.93% / 1 |
| `ebook-manual` | 73.9% / 0.9991 | 79.25% / 0.9985 | 79.58% / 0.9845 | 81.14% / 0.9845 | 9.66% / 1 |
| `scanned-photo` | 90.28% / 0.8194 | 95.83% / 0.765 | 25.52% / 0.895 | 89.83% / 0.751 | 0.28% / 1 |
| `design-transparency-cmyk` | 35.12% / 0.9686 | 37.19% / 0.9608 | 37.56% / 0.9729 | 91.73% / 0.943 | -1.34% / 1 |
| `interactive-forms` | 85.79% / 0.9823 | 92.35% / 0.9632 | 4.47% / 0.9708 | 94.41% / 0.9596 | 1.9% / 1 |
| `multilingual-fonts` | 74.87% / 0.988 | 80.41% / 0.984 | 7.51% / 0.9707 | 83.26% / 0.9528 | 4.71% / 1 |
| `large-stress` | 97.9% / 0.9789 | 98.8% / 0.9693 | 97.6% / 0.9325 | 99.17% / 0.9387 | 0.57% / 1 |

## 4. Mobile Constrained-Device Emulation (iPhone Viewport + 4× CPU Throttle)

Profile: iPhone 14 viewport (390x844 @3x, isMobile, touch) + CDP 4x CPU throttling · Completed: **6/6** · Crashes: **0** · Zero-Upload Audit: **PASS (0 B)** · Max Main-Thread Heap: **8.4 MB**

| File | Category | Original | Compressed | Savings | Duration (4× CPU) | Peak JS Heap | Status |
|---|---|---:|---:|---:|---:|---:|---|
| `01-legal-msa-contract-12p.pdf` | `text-legal` | 49.3 KB | 28.8 KB | 41.69% | 4.41 s | 8.2 MB | done |
| `14-ebook-long-novel-120p.pdf` | `ebook-manual` | 309.7 KB | 199.6 KB | 35.55% | 4.43 s | 8.3 MB | done |
| `16-scan-color-brochure-4p.pdf` | `scanned-photo` | 5.67 MB | 653.0 KB | 88.75% | 9.55 s | 8.4 MB | done |
| `21-design-alpha-png-overlay-4p.pdf` | `design-transparency-cmyk` | 2.52 MB | 366.0 KB | 85.79% | 8.47 s | 8.2 MB | done |
| `27-form-hr-onboarding-4p.pdf` | `interactive-forms` | 423.7 KB | 81.7 KB | 80.72% | 4.94 s | 8.3 MB | done |
| `34-stress-highres-portfolio-18mb.pdf` | `large-stress` | 18.25 MB | 532.6 KB | 97.15% | 11.06 s | 8.4 MB | done |

## 5. Honestly Measured Engine Defects & Known Limitations (`FileCompressor.dev`)

| File | Engine | Severity | Defect Code | Observed Evidence |
|---|---|---|---|---|
| `16-scan-color-brochure-4p.pdf` | `fc_balanced` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.7918, pooledPSNR=24.61 dB, maxMeanRgbDiff=7.001 |
| `16-scan-color-brochure-4p.pdf` | `fc_strong` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.7283, pooledPSNR=22.15 dB, maxMeanRgbDiff=9.977 |
| `17-scan-mobile-receipts-6p.pdf` | `fc_balanced` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.8184, pooledPSNR=25.51 dB, maxMeanRgbDiff=6.095 |
| `17-scan-mobile-receipts-6p.pdf` | `fc_strong` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.7575, pooledPSNR=21.98 dB, maxMeanRgbDiff=9.841 |
| `18-scan-grayscale-archive-8p.pdf` | `fc_strong` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.7939, pooledPSNR=21.06 dB, maxMeanRgbDiff=9.85 |
| `19-scan-mixed-ocr-layer-4p.pdf` | `fc_balanced` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.8221, pooledPSNR=25.05 dB, maxMeanRgbDiff=6.799 |
| `19-scan-mixed-ocr-layer-4p.pdf` | `fc_strong` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.7613, pooledPSNR=22.23 dB, maxMeanRgbDiff=10.169 |
| `20-scan-id-application-pack-5p.pdf` | `fc_balanced` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.8016, pooledPSNR=35.5 dB, maxMeanRgbDiff=3.267 |
| `20-scan-id-application-pack-5p.pdf` | `fc_strong` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.7842, pooledPSNR=34.92 dB, maxMeanRgbDiff=3.53 |
| `23-design-cmyk-print-proof-4p.pdf` | `fc_balanced` | **P1** | `cmyk_raster_uncompressed` | DeviceCMYK raster skipped (7229305 -> 7220965, savings 0.12%, CMYK streams 4->4) |
| `23-design-cmyk-print-proof-4p.pdf` | `fc_strong` | **P1** | `cmyk_raster_uncompressed` | DeviceCMYK raster skipped (7229305 -> 7220965, savings 0.12%, CMYK streams 4->4) |
| `24-design-cmyk-decode-brochure-4p.pdf` | `fc_balanced` | **P1** | `cmyk_raster_partial_skip` | Mixed CMYK+RGB PDF compressed RGB only; 4 DeviceCMYK image stream(s) left uncompressed (savings 18.92%) |
| `24-design-cmyk-decode-brochure-4p.pdf` | `fc_strong` | **P1** | `cmyk_raster_partial_skip` | Mixed CMYK+RGB PDF compressed RGB only; 4 DeviceCMYK image stream(s) left uncompressed (savings 20.39%) |

## 6. Per-File Detailed Comparison (FileCompressor Balanced vs Strong vs Ghostscript /ebook vs qpdf)

| # | File | Category | Orig | FC Balanced (Size / Save / SSIM) | FC Strong (Size / Save / SSIM) | GS /ebook (Size / Save / SSIM) | qpdf (Size / Save) |
|---|---|---|---:|---|---|---|---|
| 01 | `01-legal-msa-contract-12p.pdf` | `text-legal` | 49.3 KB | 28.8 KB (41.69%, 1) | 28.8 KB (41.69%, 1) | 25.2 KB (48.84%, 0.9889) | 33.0 KB (33.2%) |
| 02 | `02-legal-nda-dense-text-8p.pdf` | `text-legal` | 68.5 KB | 20.0 KB (70.74%, 1) | 20.0 KB (70.74%, 1) | 18.6 KB (72.92%, 0.9857) | 40.3 KB (41.18%) |
| 03 | `03-legal-privacy-policy-16p.pdf` | `text-legal` | 70.8 KB | 38.2 KB (46.14%, 1) | 38.2 KB (46.14%, 1) | 32.7 KB (53.81%, 0.9866) | 46.3 KB (34.7%) |
| 04 | `04-legal-court-brief-10p.pdf` | `text-legal` | 46.6 KB | 28.1 KB (39.74%, 1) | 28.1 KB (39.74%, 1) | 21.7 KB (53.36%, 0.9905) | 30.2 KB (35.18%) |
| 05 | `05-legal-already-compact-6p.pdf` | `text-legal` | 13.9 KB | 13.5 KB (2.45%, 1) | 13.5 KB (2.45%, 1) | 13.9 KB (-0.58%, 0.992) | 13.1 KB (5.78%) |
| 06 | `06-academic-ml-paper-8p.pdf` | `academic-vector` | 133.3 KB | 114.3 KB (14.21%, 1) | 114.3 KB (14.21%, 1) | 102.4 KB (23.15%, 0.9791) | 116.2 KB (12.81%) |
| 07 | `07-academic-dsp-charts-10p.pdf` | `academic-vector` | 89.4 KB | 67.4 KB (24.61%, 1) | 67.4 KB (24.61%, 1) | 66.8 KB (25.33%, 0.9789) | 69.1 KB (22.69%) |
| 08 | `08-academic-geometry-diagrams-6p.pdf` | `academic-vector` | 75.5 KB | 60.8 KB (19.54%, 1) | 60.8 KB (19.54%, 1) | 61.4 KB (18.79%, 0.9792) | 62.9 KB (16.8%) |
| 09 | `09-academic-biostats-tables-12p.pdf` | `academic-vector` | 174.4 KB | 149.6 KB (14.24%, 1) | 149.6 KB (14.24%, 1) | 131.8 KB (24.42%, 0.9783) | 151.2 KB (13.31%) |
| 10 | `10-academic-mixed-vector-raster-8p.pdf` | `academic-vector` | 721.9 KB | 130.6 KB (81.91%, 0.9989) | 86.0 KB (88.09%, 0.9976) | 73.6 KB (89.8%, 0.9723) | 700.4 KB (2.97%) |
| 11 | `11-ebook-systems-manual-56p.pdf` | `ebook-manual` | 170.5 KB | 112.4 KB (34.07%, 1) | 112.4 KB (34.07%, 1) | 104.7 KB (38.56%, 0.9881) | 109.3 KB (35.87%) |
| 12 | `12-ebook-api-reference-80p.pdf` | `ebook-manual` | 218.1 KB | 140.4 KB (35.63%, 1) | 140.4 KB (35.63%, 1) | 149.9 KB (31.28%, 0.9867) | 143.4 KB (34.24%) |
| 13 | `13-ebook-illustrated-guide-64p.pdf` | `ebook-manual` | 1.95 MB | 311.9 KB (84.39%, 0.9971) | 177.7 KB (91.1%, 0.9951) | 171.3 KB (91.42%, 0.9801) | 1.89 MB (3.03%) |
| 14 | `14-ebook-long-novel-120p.pdf` | `ebook-manual` | 309.7 KB | 199.6 KB (35.55%, 1) | 199.6 KB (35.55%, 1) | 211.1 KB (31.83%, 0.9858) | 201.8 KB (34.84%) |
| 15 | `15-ebook-handbook-mixed-media-52p.pdf` | `ebook-manual` | 1.05 MB | 220.6 KB (79.53%, 0.9986) | 152.9 KB (85.81%, 0.9975) | 133.5 KB (87.61%, 0.982) | 1017.5 KB (5.59%) |
| 16 | `16-scan-color-brochure-4p.pdf` | `scanned-photo` | 5.67 MB | 653.0 KB (88.75%, 0.7918) | 246.1 KB (95.76%, 0.7283) | 5.67 MB (0.05%, 1) | 5.67 MB (0.06%) |
| 17 | `17-scan-mobile-receipts-6p.pdf` | `scanned-photo` | 7.79 MB | 925.4 KB (88.4%, 0.8184) | 401.8 KB (94.96%, 0.7575) | 7.79 MB (0.04%, 0.5481) | 7.79 MB (0.05%) |
| 18 | `18-scan-grayscale-archive-8p.pdf` | `scanned-photo` | 10.82 MB | 952.8 KB (91.4%, 0.8633) | 496.7 KB (95.52%, 0.7939) | 1.88 MB (82.66%, 0.9268) | 10.74 MB (0.76%) |
| 19 | `19-scan-mixed-ocr-layer-4p.pdf` | `scanned-photo` | 6.57 MB | 685.1 KB (89.81%, 0.8221) | 268.9 KB (96%, 0.7613) | 6.56 MB (0.05%, 1) | 6.56 MB (0.05%) |
| 20 | `20-scan-id-application-pack-5p.pdf` | `scanned-photo` | 4.26 MB | 278.3 KB (93.62%, 0.8016) | 85.9 KB (98.03%, 0.7842) | 4.26 MB (0.07%, 1) | 4.26 MB (0.09%) |
| 21 | `21-design-alpha-png-overlay-4p.pdf` | `design-transparency-cmyk` | 2.52 MB | 366.0 KB (85.79%, 0.9458) | 167.6 KB (93.5%, 0.9283) | 2.11 MB (16.05%, 0.8708) | 2.49 MB (0.86%) |
| 22 | `22-design-extgstate-blend-4p.pdf` | `design-transparency-cmyk` | 175.5 KB | 71.3 KB (59.37%, 0.9999) | 62.3 KB (64.5%, 0.9999) | 49.0 KB (72.11%, 0.9987) | 156.8 KB (10.68%) |
| 23 | `23-design-cmyk-print-proof-4p.pdf` | `design-transparency-cmyk` | 6.89 MB | 6.89 MB (0.12%, 1) | 6.89 MB (0.12%, 1) | 3.15 MB (54.27%, 0.9975) | 7.14 MB (-3.56%) |
| 24 | `24-design-cmyk-decode-brochure-4p.pdf` | `design-transparency-cmyk` | 7.24 MB | 5.87 MB (18.92%, 0.9552) | 5.76 MB (20.39%, 0.9428) | 4.12 MB (43.02%, 0.998) | 7.32 MB (-1.07%) |
| 25 | `25-design-layered-poster-smask-3p.pdf` | `design-transparency-cmyk` | 3.87 MB | 246.0 KB (93.79%, 0.9423) | 123.7 KB (96.88%, 0.9328) | 3.48 MB (10.03%, 0.9997) | 3.86 MB (0.16%) |
| 26 | `26-form-tax-application-3p.pdf` | `interactive-forms` | 42.2 KB | 25.4 KB (39.72%, 1) | 25.4 KB (39.72%, 1) | 7.4 KB (82.54%, 0.9973) | 24.0 KB (43.08%) |
| 27 | `27-form-hr-onboarding-4p.pdf` | `interactive-forms` | 423.7 KB | 81.7 KB (80.72%, 0.997) | 58.4 KB (86.2%, 0.9958) | 370.2 KB (12.62%, 0.9956) | 401.5 KB (5.24%) |
| 28 | `28-form-medical-intake-2p.pdf` | `interactive-forms` | 410.5 KB | 71.4 KB (82.6%, 0.9956) | 49.4 KB (87.97%, 0.994) | 368.2 KB (10.31%, 0.9941) | 394.5 KB (3.9%) |
| 29 | `29-form-insurance-claim-5p.pdf` | `interactive-forms` | 3.05 MB | 389.1 KB (87.52%, 0.9366) | 172.3 KB (94.47%, 0.8629) | 3.00 MB (1.54%, 0.8963) | 3.03 MB (0.63%) |
| 30 | `30-i18n-european-ligatures-4p.pdf` | `multilingual-fonts` | 35.1 KB | 26.0 KB (26.14%, 1) | 26.0 KB (26.14%, 1) | 28.8 KB (17.99%, 0.959) | 28.4 KB (19.3%) |
| 31 | `31-i18n-greek-cyrillic-math-4p.pdf` | `multilingual-fonts` | 34.9 KB | 25.2 KB (27.92%, 1) | 25.2 KB (27.92%, 1) | 25.3 KB (27.49%, 0.966) | 25.6 KB (26.68%) |
| 32 | `32-i18n-cjk-chinese-japanese-5p.pdf` | `multilingual-fonts` | 48.2 KB | 37.2 KB (22.79%, 1) | 37.2 KB (22.79%, 1) | 36.4 KB (24.56%, 0.9665) | 37.7 KB (21.93%) |
| 33 | `33-i18n-mixed-scripts-raster-4p.pdf` | `multilingual-fonts` | 677.0 KB | 111.5 KB (83.54%, 0.9519) | 67.5 KB (90.04%, 0.9362) | 645.1 KB (4.72%, 0.9914) | 666.2 KB (1.6%) |
| 34 | `34-stress-highres-portfolio-18mb.pdf` | `large-stress` | 18.25 MB | 532.6 KB (97.15%, 0.9755) | 245.2 KB (98.69%, 0.9654) | 707.4 KB (96.21%, 0.8894) | 18.14 MB (0.63%) |
| 35 | `35-stress-mixed-enterprise-25mb.pdf` | `large-stress` | 27.06 MB | 443.9 KB (98.4%, 0.9823) | 312.2 KB (98.87%, 0.9732) | 405.8 KB (98.54%, 0.9755) | 26.92 MB (0.53%) |
