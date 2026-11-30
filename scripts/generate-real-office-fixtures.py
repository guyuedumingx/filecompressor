#!/usr/bin/env python3
"""
Generate 100% ECMA-376 spec-compliant Word (.docx), PowerPoint (.pptx), and Excel (.xlsx)
test fixtures with real embedded JPEG/PNG images, text, tables, speaker notes, and formulas.
Zero copyrighted assets — images are deterministically generated with Pillow.
"""
import argparse
import math
import os
import random
from PIL import Image, ImageDraw
from docx import Document
from docx.shared import Inches
from pptx import Presentation
from pptx.util import Inches as PptInches
from openpyxl import Workbook
from openpyxl.drawing.image import Image as XLImage


def make_photo_jpg(path: str, w: int = 1600, h: int = 1066) -> None:
    img = Image.new("RGB", (w, h))
    px = img.load()
    rng = random.Random(20261130)
    for y in range(h):
        t = y / max(1, h - 1)
        for x in range(w):
            u = x / max(1, w - 1)
            r = int(22 + 120 * (1 - t) + 35 * math.sin(u * 11 + t * 5) + rng.randint(-10, 10))
            g = int(55 + 115 * math.sin(t * math.pi) + 25 * math.cos(u * 17) + rng.randint(-10, 10))
            b = int(95 + 135 * (1 - 0.6 * t) + 20 * math.sin((u + t) * 9) + rng.randint(-10, 10))
            px[x, y] = (max(0, min(255, r)), max(0, min(255, g)), max(0, min(255, b)))
    img.save(path, format="JPEG", quality=96, subsampling=0)


def make_chart_png(path: str, w: int = 1400, h: int = 900) -> None:
    img = Image.new("RGBA", (w, h), (255, 255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle([32, 32, w - 32, h - 32], radius=24, fill=(246, 248, 251, 255), outline=(203, 213, 225, 255), width=3)
    colors = [(37, 99, 235, 255), (20, 184, 166, 255), (15, 23, 42, 255), (59, 130, 246, 255)]
    for i in range(8):
        x0 = 100 + i * 150
        bar_h = 180 + ((i * 97) % 420)
        draw.rounded_rectangle([x0, h - 120 - bar_h, x0 + 96, h - 120], radius=12, fill=colors[i % len(colors)])
    for g in range(6):
        gy = 140 + g * 110
        draw.line([(80, gy), (w - 80, gy)], fill=(226, 232, 240, 255), width=2)
    img.save(path, format="PNG", compress_level=1)


def build_docx(out_path: str, jpg_path: str, png_path: str) -> None:
    doc = Document()
    doc.add_heading("FileCompressor Real Word Verification Report", level=1)
    doc.add_paragraph(
        "Verification token: FILECOMPRESSOR_DOCX_VERIFY_TOKEN_2026. "
        "This ECMA-376 Word document verifies that browser-local OOXML compression "
        "shrinks embedded word/media images while preserving paragraphs, styles, and tables."
    )
    tbl = doc.add_table(rows=3, cols=3)
    rows = [
        ("Quarter", "Metric", "Value"),
        ("Q3 2026", "Upload Bytes", "0 B"),
        ("Q4 2026", "Native Format", "DOCX"),
    ]
    for r_idx, row in enumerate(rows):
        for c_idx, val in enumerate(row):
            tbl.cell(r_idx, c_idx).text = val
    doc.add_paragraph("Embedded high-resolution photo figure:")
    doc.add_picture(jpg_path, width=Inches(5.5))
    doc.add_paragraph("Embedded dashboard chart figure:")
    doc.add_picture(png_path, width=Inches(5.5))
    doc.save(out_path)


def build_pptx(out_path: str, jpg_path: str, png_path: str) -> None:
    prs = Presentation()
    blank_layout = prs.slide_layouts[5]  # Title Only

    s1 = prs.slides.add_slide(blank_layout)
    s1.shapes.title.text = "Slide 1 Photo Audit"
    s1.shapes.add_picture(jpg_path, PptInches(0.8), PptInches(1.6), width=PptInches(8.2))
    s1.notes_slide.notes_text_frame.text = "Speaker note on slide 1 must remain intact."

    s2 = prs.slides.add_slide(blank_layout)
    s2.shapes.title.text = "Slide 2 Chart Audit"
    s2.shapes.add_picture(png_path, PptInches(0.8), PptInches(1.6), width=PptInches(8.2))

    s3 = prs.slides.add_slide(prs.slide_layouts[1])
    s3.shapes.title.text = "Slide 3 Summary Audit"
    s3.placeholders[1].text = "All slide XML, layouts, and speaker notes stay intact after local OOXML compression."
    prs.save(out_path)


def build_xlsx(out_path: str, jpg_path: str, png_path: str) -> None:
    wb = Workbook()
    ws = wb.active
    ws.title = "Summary"
    ws.column_dimensions["A"].width = 38
    ws.column_dimensions["B"].width = 14
    ws["A1"] = "Item"
    ws["B1"] = "Amount"
    ws["A2"] = "Batch Alpha"
    ws["B2"] = 120
    ws["A3"] = "Batch Beta"
    ws["B3"] = 240
    ws["A4"] = "Batch Gamma"
    ws["B4"] = 360
    ws["A5"] = "FILECOMPRESSOR_XLSX_FORMULA_2026"
    ws["B5"] = "=SUM(B2:B4)"
    img1 = XLImage(jpg_path)
    img1.width = 480
    img1.height = 320
    ws.add_image(img1, "D2")
    img2 = XLImage(png_path)
    img2.width = 420
    img2.height = 270
    ws.add_image(img2, "D20")
    wb.save(out_path)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out-dir", required=True)
    args = parser.parse_args()
    os.makedirs(args.out_dir, exist_ok=True)
    jpg_path = os.path.join(args.out_dir, "fixture-photo.jpg")
    png_path = os.path.join(args.out_dir, "fixture-chart.png")
    make_photo_jpg(jpg_path)
    make_chart_png(png_path)

    docx_path = os.path.join(args.out_dir, "real-report.docx")
    pptx_path = os.path.join(args.out_dir, "real-deck.pptx")
    xlsx_path = os.path.join(args.out_dir, "real-workbook.xlsx")
    build_docx(docx_path, jpg_path, png_path)
    build_pptx(pptx_path, jpg_path, png_path)
    build_xlsx(xlsx_path, jpg_path, png_path)

    for p in (docx_path, pptx_path, xlsx_path):
        print(f"Built {os.path.basename(p)}: {os.path.getsize(p)} bytes")


if __name__ == "__main__":
    main()
