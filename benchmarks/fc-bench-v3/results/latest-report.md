# `fc-bench-v3` Matched-Quality & Complex PDF Benchmark Report

- **Target Site:** `https://filecompressor.dev`
- **Run Timestamp (UTC):** `2026-12-13T09:34:08.035Z`
- **Mode:** `full` (35 PDFs across 8 categories, total 111.02 MB)
- **Render Metric DPI:** `120 DPI` (`pdftoppm -png -r 120` + 11×11 Gaussian SSIM + RGB PSNR)
- **Environment:** Node `v22.23.5` · Chromium `158.0.8127.18` · Ghostscript `10.02.1` · `qpdf version 11.9.0` · `pdftoppm version 24.02.0`
- **Zero-Upload Network Audit (Browser Runs):** **PASS (0 B uploaded)** — `70` real browser compressions, `0` non-analytics POST/PUT, `0` binary PDF leaks, `0` filename leaks (anonymous JSON telemetry beacons observed: `48`, max batched payload `3518 B`).

## 1. Overall Engine Summary (All Tested PDFs)

*Note: `Main-Thread Heap` measures Chromium `performance.memory.usedJSHeapSize` on the page thread; WebAssembly codecs execute inside an isolated Web Worker.*

| Engine | Succeeded | Total Bytes (Before → After) | Weighted Savings | Mean SSIM | Mean PSNR | Avg Time | Main-Thread Heap | qpdf Clean | Forms Kept | Outlines Kept | Links Kept |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **FileCompressor.dev (Balanced)** | 35/35 | 111.02 MB → 20.28 MB | **81.74%** | 0.9660 | 75.33 dB | 1101 ms | 14.4 MB | 35/35 | 5/5 | 7/7 | 10/10 |
| **FileCompressor.dev (Strong)** | 35/35 | 111.02 MB → 16.95 MB | **84.73%** | 0.9551 | 74.45 dB | 747 ms | 14.5 MB | 35/35 | 5/5 | 7/7 | 10/10 |
| **Ghostscript /ebook (150 DPI)** | 35/35 | 111.02 MB → 45.91 MB | **58.65%** | 0.9661 | 37.24 dB | 657 ms | CLI | 35/35 | 0/5 | 7/7 | 10/10 |
| **Ghostscript /screen (72 DPI)** | 35/35 | 111.02 MB → 7.25 MB | **93.47%** | 0.9383 | 29.75 dB | 620 ms | CLI | 35/35 | 0/5 | 7/7 | 10/10 |
| **qpdf Lossless (ObjStreams+Flate9)** | 35/35 | 111.02 MB → 110.30 MB | **0.65%** | 1.0000 | 99.99 dB | 114 ms | CLI | 35/35 | 5/5 | 7/7 | 10/10 |

## 2. Matched-Quality Bucketing (SSIM Tiers)

Files grouped objectively by measured post-compression SSIM into **High Fidelity (SSIM ≥ 0.98)**, **Balanced (0.95 ≤ SSIM < 0.98)**, and **Strong (SSIM < 0.95)**:

### High Fidelity / Lossless (SSIM ≥ 0.98)

| Engine | Files in Bucket | Weighted Savings | Mean Savings | Mean SSIM | Mean PSNR | Avg Time |
|---|---:|---:|---:|---:|---:|---:|
| FileCompressor.dev (Balanced) | 24 | 76.73% | 43.65% | 0.9989 | 93.23 dB | 500 ms |
| FileCompressor.dev (Strong) | 23 | 34.75% | 42.80% | 0.9995 | 95.37 dB | 268 ms |
| Ghostscript /ebook (150 DPI) | 21 | 26.48% | 38.32% | 0.9928 | 43.22 dB | 695 ms |
| Ghostscript /screen (72 DPI) | 14 | 82.47% | 62.66% | 0.9894 | 32.25 dB | 305 ms |
| qpdf Lossless (ObjStreams+Flate9) | 35 | 0.65% | 12.86% | 1 | 99.99 dB | 114 ms |

### Balanced Practical (0.95 ≤ SSIM < 0.98)

| Engine | Files in Bucket | Weighted Savings | Mean Savings | Mean SSIM | Mean PSNR | Avg Time |
|---|---:|---:|---:|---:|---:|---:|
| FileCompressor.dev (Balanced) | 4 | 76.44% | 71.78% | 0.9631 | 45.53 dB | 1779 ms |
| FileCompressor.dev (Strong) | 2 | 98.8% | 98.78% | 0.9725 | 37.08 dB | 2909 ms |
| Ghostscript /ebook (150 DPI) | 9 | 96.74% | 43.10% | 0.9732 | 27.38 dB | 384 ms |
| Ghostscript /screen (72 DPI) | 9 | 85.51% | 42.31% | 0.9723 | 26.86 dB | 437 ms |
| qpdf Lossless (ObjStreams+Flate9) | 0 | — | — | — | — | — |

### Strong Compression (SSIM < 0.95)

| Engine | Files in Bucket | Weighted Savings | Mean Savings | Mean SSIM | Mean PSNR | Avg Time |
|---|---:|---:|---:|---:|---:|---:|
| FileCompressor.dev (Balanced) | 7 | 90.34% | 90.22% | 0.855 | 31.01 dB | 2777 ms |
| FileCompressor.dev (Strong) | 10 | 85.23% | 87.56% | 0.8493 | 33.80 dB | 1417 ms |
| Ghostscript /ebook (150 DPI) | 5 | 63.54% | 39.30% | 0.8413 | 29.88 dB | 993 ms |
| Ghostscript /screen (72 DPI) | 12 | 94.71% | 93.84% | 0.8531 | 29.01 dB | 1125 ms |
| qpdf Lossless (ObjStreams+Flate9) | 0 | — | — | — | — | — |

## 3. Category-by-Category Comparison (8 Categories × 5 Engines)

| Category | FC Balanced (Save / SSIM) | FC Strong (Save / SSIM) | GS /ebook (Save / SSIM) | GS /screen (Save / SSIM) | qpdf Lossless (Save / SSIM) |
|---|---|---|---|---|---|
| `text-legal` | 48.4% / 1 | 48.4% / 1 | 54.97% / 0.9887 | 54.8% / 0.9887 | 34.67% / 1 |
| `academic-vector` | 51.59% / 0.9999 | 55.01% / 0.9998 | 65.15% / 0.9782 | 66.07% / 0.9783 | 7.22% / 1 |
| `ebook-manual` | 73.24% / 1 | 78.54% / 1 | 79.64% / 0.9865 | 81.19% / 0.9865 | 9.55% / 1 |
| `scanned-photo` | 90.28% / 0.8195 | 95.83% / 0.765 | 25.52% / 0.8949 | 89.83% / 0.751 | 0.28% / 1 |
| `design-transparency-cmyk` | 35.12% / 0.9685 | 37.19% / 0.9604 | 37.56% / 0.9725 | 91.73% / 0.9426 | -1.34% / 1 |
| `interactive-forms` | 85.79% / 0.9899 | 92.35% / 0.9798 | 4.47% / 0.9833 | 94.41% / 0.9758 | 1.9% / 1 |
| `multilingual-fonts` | 74.92% / 0.988 | 80.46% / 0.984 | 7.51% / 0.9709 | 83.31% / 0.953 | 4.71% / 1 |
| `large-stress` | 97.9% / 0.9804 | 98.8% / 0.9725 | 97.6% / 0.9463 | 99.17% / 0.9446 | 0.57% / 1 |

## 4. Mobile Constrained-Device Emulation (iPhone Viewport + 4× CPU Throttle)

Profile: iPhone 14 viewport (390x844 @3x, isMobile, touch) + CDP 4x CPU throttling · Completed: **6/6** · Crashes: **0** · Max Peak JS Heap: **8.5 MB**

| File | Category | Original | Compressed | Savings | Duration (4× CPU) | Peak JS Heap | Status |
|---|---|---:|---:|---:|---:|---:|---|
| `01-legal-msa-contract-12p.pdf` | `text-legal` | 49.3 KB | 28.8 KB | 41.69% | 2.73 s | 7.7 MB | done |
| `14-ebook-long-novel-120p.pdf` | `ebook-manual` | 322.7 KB | 212.6 KB | 34.11% | 3.15 s | 7.9 MB | done |
| `16-scan-color-brochure-4p.pdf` | `scanned-photo` | 5.67 MB | 653.0 KB | 88.75% | 5.30 s | 8.5 MB | done |
| `21-design-alpha-png-overlay-4p.pdf` | `design-transparency-cmyk` | 2.52 MB | 366.0 KB | 85.79% | 5.16 s | 8.2 MB | done |
| `27-form-hr-onboarding-4p.pdf` | `interactive-forms` | 423.7 KB | 81.7 KB | 80.72% | 3.37 s | 7.1 MB | done |
| `34-stress-highres-portfolio-18mb.pdf` | `large-stress` | 18.25 MB | 532.6 KB | 97.15% | 6.88 s | 8.2 MB | done |

## 5. Honestly Measured Engine Defects & Known Limitations (`FileCompressor.dev`)

| File | Engine | Severity | Defect Code | Observed Evidence |
|---|---|---|---|---|
| `16-scan-color-brochure-4p.pdf` | `fc_balanced` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.792, PSNR=24.61 dB, maxMeanRgbDiff=7.001 |
| `16-scan-color-brochure-4p.pdf` | `fc_strong` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.7285, PSNR=22.14 dB, maxMeanRgbDiff=9.977 |
| `17-scan-mobile-receipts-6p.pdf` | `fc_balanced` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.8184, PSNR=25.5 dB, maxMeanRgbDiff=6.095 |
| `17-scan-mobile-receipts-6p.pdf` | `fc_strong` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.7574, PSNR=21.98 dB, maxMeanRgbDiff=9.841 |
| `18-scan-grayscale-archive-8p.pdf` | `fc_strong` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.7938, PSNR=21.06 dB, maxMeanRgbDiff=9.849 |
| `19-scan-mixed-ocr-layer-4p.pdf` | `fc_balanced` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.8222, PSNR=25.05 dB, maxMeanRgbDiff=6.799 |
| `19-scan-mixed-ocr-layer-4p.pdf` | `fc_strong` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.7613, PSNR=22.23 dB, maxMeanRgbDiff=10.169 |
| `20-scan-id-application-pack-5p.pdf` | `fc_balanced` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.8016, PSNR=35.5 dB, maxMeanRgbDiff=3.267 |
| `20-scan-id-application-pack-5p.pdf` | `fc_strong` | **P1** | `severe_visual_degradation` | Low visual SSIM=0.7842, PSNR=34.92 dB, maxMeanRgbDiff=3.53 |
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
| 06 | `06-academic-ml-paper-8p.pdf` | `academic-vector` | 170.8 KB | 151.9 KB (11.09%, 1) | 151.9 KB (11.09%, 1) | 109.0 KB (36.21%, 0.9791) | 154.0 KB (9.83%) |
| 07 | `07-academic-dsp-charts-10p.pdf` | `academic-vector` | 96.4 KB | 74.3 KB (22.84%, 1) | 74.3 KB (22.84%, 1) | 67.6 KB (29.85%, 0.9789) | 76.2 KB (20.9%) |
| 08 | `08-academic-geometry-diagrams-6p.pdf` | `academic-vector` | 83.4 KB | 68.7 KB (17.69%, 1) | 68.7 KB (17.69%, 1) | 62.2 KB (25.5%, 0.9791) | 70.9 KB (15.09%) |
| 09 | `09-academic-biostats-tables-12p.pdf` | `academic-vector` | 227.1 KB | 202.2 KB (10.93%, 1) | 202.2 KB (10.93%, 1) | 141.2 KB (37.81%, 0.9783) | 203.9 KB (10.18%) |
| 10 | `10-academic-mixed-vector-raster-8p.pdf` | `academic-vector` | 724.6 KB | 133.4 KB (81.59%, 0.9995) | 88.8 KB (87.75%, 0.9989) | 73.9 KB (89.8%, 0.9757) | 703.2 KB (2.95%) |
| 11 | `11-ebook-systems-manual-56p.pdf` | `ebook-manual` | 176.4 KB | 118.4 KB (32.91%, 1) | 118.4 KB (32.91%, 1) | 105.5 KB (40.19%, 0.9867) | 115.4 KB (34.57%) |
| 12 | `12-ebook-api-reference-80p.pdf` | `ebook-manual` | 226.9 KB | 149.2 KB (34.25%, 1) | 149.2 KB (34.25%, 1) | 151.0 KB (33.43%, 0.9867) | 152.4 KB (32.83%) |
| 13 | `13-ebook-illustrated-guide-64p.pdf` | `ebook-manual` | 1.95 MB | 315.8 KB (84.22%, 1) | 181.7 KB (90.92%, 1) | 171.9 KB (91.41%, 0.9867) | 1.90 MB (3.02%) |
| 14 | `14-ebook-long-novel-120p.pdf` | `ebook-manual` | 322.7 KB | 212.6 KB (34.11%, 1) | 212.6 KB (34.11%, 1) | 212.9 KB (34.03%, 0.9858) | 215.1 KB (33.34%) |
| 15 | `15-ebook-handbook-mixed-media-52p.pdf` | `ebook-manual` | 1.05 MB | 223.0 KB (79.35%, 1) | 155.3 KB (85.62%, 1) | 133.8 KB (87.61%, 0.9864) | 1020.0 KB (5.58%) |
| 16 | `16-scan-color-brochure-4p.pdf` | `scanned-photo` | 5.67 MB | 653.0 KB (88.75%, 0.792) | 246.1 KB (95.76%, 0.7285) | 5.67 MB (0.05%, 1) | 5.67 MB (0.06%) |
| 17 | `17-scan-mobile-receipts-6p.pdf` | `scanned-photo` | 7.79 MB | 925.4 KB (88.4%, 0.8184) | 401.8 KB (94.96%, 0.7574) | 7.79 MB (0.04%, 0.548) | 7.79 MB (0.05%) |
| 18 | `18-scan-grayscale-archive-8p.pdf` | `scanned-photo` | 10.82 MB | 952.8 KB (91.4%, 0.8631) | 496.7 KB (95.52%, 0.7938) | 1.88 MB (82.66%, 0.9267) | 10.74 MB (0.76%) |
| 19 | `19-scan-mixed-ocr-layer-4p.pdf` | `scanned-photo` | 6.57 MB | 685.1 KB (89.81%, 0.8222) | 268.9 KB (96%, 0.7613) | 6.56 MB (0.05%, 1) | 6.56 MB (0.05%) |
| 20 | `20-scan-id-application-pack-5p.pdf` | `scanned-photo` | 4.26 MB | 278.3 KB (93.62%, 0.8016) | 85.9 KB (98.03%, 0.7842) | 4.26 MB (0.07%, 1) | 4.26 MB (0.09%) |
| 21 | `21-design-alpha-png-overlay-4p.pdf` | `design-transparency-cmyk` | 2.52 MB | 366.0 KB (85.79%, 0.9451) | 167.6 KB (93.5%, 0.9268) | 2.11 MB (16.05%, 0.8684) | 2.49 MB (0.86%) |
| 22 | `22-design-extgstate-blend-4p.pdf` | `design-transparency-cmyk` | 175.5 KB | 71.3 KB (59.37%, 0.9999) | 62.3 KB (64.5%, 0.9999) | 49.0 KB (72.11%, 0.9987) | 156.8 KB (10.68%) |
| 23 | `23-design-cmyk-print-proof-4p.pdf` | `design-transparency-cmyk` | 6.89 MB | 6.89 MB (0.12%, 1) | 6.89 MB (0.12%, 1) | 3.15 MB (54.27%, 0.9975) | 7.14 MB (-3.56%) |
| 24 | `24-design-cmyk-decode-brochure-4p.pdf` | `design-transparency-cmyk` | 7.24 MB | 5.87 MB (18.92%, 0.9551) | 5.76 MB (20.39%, 0.9427) | 4.12 MB (43.02%, 0.998) | 7.32 MB (-1.07%) |
| 25 | `25-design-layered-poster-smask-3p.pdf` | `design-transparency-cmyk` | 3.87 MB | 246.0 KB (93.79%, 0.9423) | 123.7 KB (96.88%, 0.9328) | 3.48 MB (10.03%, 0.9997) | 3.86 MB (0.16%) |
| 26 | `26-form-tax-application-3p.pdf` | `interactive-forms` | 42.2 KB | 25.4 KB (39.72%, 1) | 25.4 KB (39.72%, 1) | 7.4 KB (82.54%, 0.9973) | 24.0 KB (43.08%) |
| 27 | `27-form-hr-onboarding-4p.pdf` | `interactive-forms` | 423.7 KB | 81.7 KB (80.72%, 0.997) | 58.4 KB (86.2%, 0.9958) | 370.2 KB (12.62%, 0.9956) | 401.5 KB (5.24%) |
| 28 | `28-form-medical-intake-2p.pdf` | `interactive-forms` | 410.5 KB | 71.4 KB (82.6%, 0.9956) | 49.4 KB (87.97%, 0.994) | 368.2 KB (10.31%, 0.9941) | 394.5 KB (3.9%) |
| 29 | `29-form-insurance-claim-5p.pdf` | `interactive-forms` | 3.05 MB | 389.1 KB (87.52%, 0.9669) | 172.3 KB (94.47%, 0.9295) | 3.00 MB (1.54%, 0.9463) | 3.03 MB (0.63%) |
| 30 | `30-i18n-european-ligatures-4p.pdf` | `multilingual-fonts` | 35.1 KB | 26.0 KB (26.14%, 1) | 26.0 KB (26.14%, 1) | 28.8 KB (17.99%, 0.959) | 28.4 KB (19.3%) |
| 31 | `31-i18n-greek-cyrillic-math-4p.pdf` | `multilingual-fonts` | 34.9 KB | 25.2 KB (27.92%, 1) | 25.2 KB (27.92%, 1) | 25.3 KB (27.49%, 0.966) | 25.6 KB (26.68%) |
| 32 | `32-i18n-cjk-chinese-japanese-5p.pdf` | `multilingual-fonts` | 47.7 KB | 36.8 KB (22.96%, 1) | 36.8 KB (22.96%, 1) | 35.9 KB (24.75%, 0.9672) | 37.2 KB (22.06%) |
| 33 | `33-i18n-mixed-scripts-raster-4p.pdf` | `multilingual-fonts` | 677.0 KB | 111.5 KB (83.54%, 0.9519) | 67.5 KB (90.04%, 0.9362) | 645.1 KB (4.72%, 0.9914) | 666.2 KB (1.6%) |
| 34 | `34-stress-highres-portfolio-18mb.pdf` | `large-stress` | 18.25 MB | 532.6 KB (97.15%, 0.9785) | 245.2 KB (98.69%, 0.9718) | 707.4 KB (96.21%, 0.917) | 18.14 MB (0.63%) |
| 35 | `35-stress-mixed-enterprise-25mb.pdf` | `large-stress` | 27.06 MB | 443.9 KB (98.4%, 0.9823) | 312.2 KB (98.87%, 0.9732) | 405.8 KB (98.54%, 0.9755) | 26.92 MB (0.53%) |
