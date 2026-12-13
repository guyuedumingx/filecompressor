// Deterministic pure-JS raster & PDF structure builders for fc-bench-v3.
// Zero native SIMD/libjpeg/zlib variance: uses fflate + jpeg-js + pdf-lib exclusively
// so SHA-256 hashes match identically across arm64, x86_64, Linux, macOS, and Windows.
import * as fflate from 'fflate';
import jpeg from 'jpeg-js';
import {
  PDFName,
  PDFNumber,
  PDFString,
  PDFHexString,
  PDFArray,
  PDFDict,
  PDFRawStream,
  PDFOperator,
  PDFOperatorNames,
  pushGraphicsState,
  popGraphicsState,
  rgb,
  cmyk,
  grayscale,
} from 'pdf-lib';

export const FIXED_DATE = new Date('2026-01-01T00:00:00.000Z');

export function createRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Run an async builder with deterministic Math.random (pdf-lib fontkit subset tags use Math.random)
export async function withDeterministicRandom(seed, fn) {
  const orig = Math.random;
  Math.random = createRng(seed);
  try {
    return await fn();
  } finally {
    Math.random = orig;
  }
}

// CRC32 table for pure-JS PNG encoder
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(typeStr, data) {
  const type = Buffer.from(typeStr, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([type, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, type, data, crcBuf]);
}

// Pure-JS deterministic PNG encoder (colorType: 6=RGBA, 2=RGB, 0=Gray)
export function encodePngDeterministic(width, height, pixels, colorType = 6, zlibLevel = 6) {
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 1;
  const rowBytes = width * bpp;
  const raw = new Uint8Array((rowBytes + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (rowBytes + 1)] = 0; // Filter type 0 (None)
    raw.set(pixels.subarray(y * rowBytes, (y + 1) * rowBytes), y * (rowBytes + 1) + 1);
  }
  const compressed = Buffer.from(fflate.zlibSync(raw, { level: zlibLevel }));
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = colorType;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', compressed), pngChunk('IEND', Buffer.alloc(0))]);
}

// Generate deterministic photographic-like RGB JPEG with gradients, geometric scenes, and natural noise
export function makePhotoJpeg(width, height, seed, quality = 95, style = 'landscape') {
  const rng = createRng(seed);
  const data = Buffer.alloc(width * height * 4);
  const hueShift = (seed % 5) * 37;
  const circles = [];
  for (let i = 0; i < 18; i++) {
    circles.push({
      cx: Math.floor(rng() * width),
      cy: Math.floor(rng() * height),
      r: Math.floor((0.06 + rng() * 0.16) * Math.min(width, height)),
      cr: Math.floor(40 + rng() * 200),
      cg: Math.floor(40 + rng() * 200),
      cb: Math.floor(40 + rng() * 200),
    });
  }
  // Precompute deterministic 1D/2D wave tables for fast natural texture
  const sinX = new Float32Array(width);
  const cosX = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    sinX[x] = Math.sin((x / width) * Math.PI * 6 + seed * 0.3);
    cosX[x] = Math.cos((x / width) * Math.PI * 14 + seed * 0.7);
  }
  let s = (seed ^ 0x9e3779b9) >>> 0;
  for (let y = 0; y < height; y++) {
    const ny = y / height;
    const sinY = Math.sin(ny * Math.PI * 5 + seed * 0.5);
    const waveY = Math.cos(ny * Math.PI * 11);
    for (let x = 0; x < width; x++) {
      const nx = x / width;
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const grain = (((s >>> 24) & 31) - 15) * (style === 'scan' ? 0.85 : 0.7);
      let r, g, b;
      if (style === 'scan') {
        // Warm paper scan with slight edge shadow vignette and horizontal "text lines"
        const dx = nx - 0.5;
        const dy = ny - 0.5;
        const vignette = 1 - (dx * dx + dy * dy) * 0.55;
        const base = 242 * vignette;
        r = base + 4 + grain;
        g = base + 1 + grain;
        b = base - 7 + grain;
        // Simulated printed document paragraphs & header bars
        const marginX = nx > 0.08 && nx < 0.92;
        if (marginX && ny > 0.06 && ny < 0.12) {
          r = 32 + grain; g = 64 + grain; b = 128 + grain;
        } else if (marginX && ny > 0.16 && ny < 0.88) {
          const linePhase = (y % 28);
          const colGap = nx > 0.48 && nx < 0.52;
          const wordBreak = ((Math.floor(x / 18) * 31 + Math.floor(y / 28) * 17 + seed) % 7) === 0;
          if (!colGap && linePhase >= 5 && linePhase <= 15 && !wordBreak) {
            const ink = 38 + ((x + y) & 15);
            r = ink + grain * 0.5;
            g = ink + 2 + grain * 0.5;
            b = ink + 6 + grain * 0.5;
          }
        }
        // Colored stamp / photo box on scan
        if (nx > 0.58 && nx < 0.88 && ny > 0.58 && ny < 0.84) {
          const lx = (nx - 0.58) / 0.3;
          const ly = (ny - 0.58) / 0.26;
          r = 45 + lx * 175 + sinX[x] * 20 + grain;
          g = 80 + ly * 130 + sinY * 20 + grain;
          b = 170 - lx * 90 + cosX[x] * 18 + grain;
        }
      } else if (style === 'receipt') {
        // Smartphone camera receipt photo on dark desk border with lighting gradient
        const inPaper = nx > 0.11 + (ny - 0.5) * 0.03 && nx < 0.89 + (ny - 0.5) * 0.03 && ny > 0.06 && ny < 0.94;
        if (!inPaper) {
          r = 58 + ny * 22 + grain;
          g = 52 + ny * 18 + grain;
          b = 46 + ny * 15 + grain;
        } else {
          const light = 0.86 + 0.14 * (1 - Math.abs(nx - 0.45));
          r = 246 * light + grain;
          g = 241 * light + grain;
          b = 230 * light + grain;
          const row = Math.floor(y / 26);
          const inLine = (y % 26) >= 8 && (y % 26) <= 16;
          const inLeft = nx > 0.17 && nx < 0.58 && ((Math.floor(x / 14) + row * 5) % 6 !== 0);
          const inRight = nx > 0.72 && nx < 0.83 && ((Math.floor(x / 10) + row) % 4 !== 0);
          if (inLine && (inLeft || inRight) && row > 2 && row < Math.floor(height / 26) - 2) {
            r = 44 + grain; g = 46 + grain; b = 52 + grain;
          }
          if (row === 3 && inLine && nx > 0.26 && nx < 0.74) {
            r = 165 + grain; g = 34 + grain; b = 34 + grain;
          }
        }
      } else {
        // Rich high-frequency photographic scene
        r = 35 + nx * 165 + sinX[x] * 28 + sinY * 22 + ((hueShift) % 45) + grain;
        g = 45 + ny * 150 + cosX[x] * 24 + waveY * 26 + ((hueShift * 2) % 40) + grain;
        b = 90 + (1 - nx * 0.7) * 135 + sinX[x] * 18 - sinY * 20 + grain;
      }
      const off = (y * width + x) * 4;
      data[off] = r < 0 ? 0 : r > 255 ? 255 : r | 0;
      data[off + 1] = g < 0 ? 0 : g > 255 ? 255 : g | 0;
      data[off + 2] = b < 0 ? 0 : b > 255 ? 255 : b | 0;
      data[off + 3] = 255;
    }
  }
  if (style === 'landscape') {
    for (const c of circles) {
      const x0 = Math.max(0, c.cx - c.r);
      const x1 = Math.min(width - 1, c.cx + c.r);
      const y0 = Math.max(0, c.cy - c.r);
      const y1 = Math.min(height - 1, c.cy + c.r);
      const r2 = c.r * c.r;
      for (let y = y0; y <= y1; y++) {
        const dy = y - c.cy;
        for (let x = x0; x <= x1; x++) {
          const dx = x - c.cx;
          const d2 = dx * dx + dy * dy;
          if (d2 < r2) {
            const a = (1 - d2 / r2) * 0.55;
            const off = (y * width + x) * 4;
            data[off] = (data[off] * (1 - a) + c.cr * a) | 0;
            data[off + 1] = (data[off + 1] * (1 - a) + c.cg * a) | 0;
            data[off + 2] = (data[off + 2] * (1 - a) + c.cb * a) | 0;
          }
        }
      }
    }
  }
  return Buffer.from(jpeg.encode({ data, width, height }, quality).data);
}

// Generate deterministic RGBA PNG with true alpha transparency & smooth soft-mask gradients
export function makeAlphaOverlayPng(width, height, seed, variant = 'badge') {
  const rgba = new Uint8Array(width * height * 4);
  const cx = width * 0.5;
  const cy = height * 0.5;
  const maxR = Math.min(width, height) * 0.44;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const off = (y * width + x) * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (variant === 'badge') {
        // Fully transparent outer border + soft drop shadow + semi-transparent glass ring + vivid core
        if (dist > maxR) {
          rgba[off] = 0; rgba[off + 1] = 0; rgba[off + 2] = 0; rgba[off + 3] = 0;
        } else if (dist > maxR * 0.78) {
          const t = 1 - (dist - maxR * 0.78) / (maxR * 0.22);
          rgba[off] = 20; rgba[off + 1] = 45; rgba[off + 2] = 110;
          rgba[off + 3] = Math.round(t * t * 185);
        } else if (dist > maxR * 0.45) {
          const ang = (Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI);
          rgba[off] = Math.round(40 + ang * 200);
          rgba[off + 1] = Math.round(180 - ang * 110);
          rgba[off + 2] = 235;
          rgba[off + 3] = 190;
        } else {
          rgba[off] = 250;
          rgba[off + 1] = Math.round(120 + (y / height) * 110);
          rgba[off + 2] = Math.round(45 + ((seed * 37) % 120));
          rgba[off + 3] = 242;
        }
      } else {
        // Horizontal translucent ribbon + radial feather alpha
        const ny = y / height;
        const nx = x / width;
        const borderFade = Math.min(nx, 1 - nx, ny, 1 - ny) * 6;
        const alpha = Math.max(0, Math.min(1, borderFade)) * (0.25 + 0.65 * Math.sin(nx * Math.PI));
        rgba[off] = Math.round(25 + nx * 215);
        rgba[off + 1] = Math.round(195 - ny * 120);
        rgba[off + 2] = Math.round(220 - nx * 90);
        rgba[off + 3] = Math.round(alpha * 255);
      }
    }
  }
  return encodePngDeterministic(width, height, rgba, 6, 6);
}

// Generate deterministic RGB PNG (e.g. crisp UI diagram / logo XObject)
export function makeUiGraphicPng(width, height, seed) {
  const rgbBuf = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const off = (y * width + x) * 3;
      const inCard = x > 24 && x < width - 24 && y > 24 && y < height - 24;
      const inHeader = inCard && y < 84;
      if (!inCard) {
        rgbBuf[off] = 241; rgbBuf[off + 1] = 245; rgbBuf[off + 2] = 249;
      } else if (inHeader) {
        rgbBuf[off] = (30 + (seed * 19) % 70); rgbBuf[off + 1] = 64; rgbBuf[off + 2] = 175;
      } else {
        const barIdx = Math.floor((x - 48) / Math.max(12, Math.floor((width - 96) / 8)));
        const barH = ((barIdx * 47 + seed * 13) % Math.max(40, height - 150)) + 25;
        const inBar = x > 48 && x < width - 48 && y > height - 48 - barH && y < height - 48 && ((x - 48) % Math.max(12, Math.floor((width - 96) / 8))) < Math.max(8, Math.floor((width - 96) / 12));
        if (inBar) {
          rgbBuf[off] = (barIdx % 2 === 0) ? 14 : 99;
          rgbBuf[off + 1] = (barIdx % 2 === 0) ? 165 : 102;
          rgbBuf[off + 2] = (barIdx % 2 === 0) ? 233 : 241;
        } else {
          rgbBuf[off] = 255; rgbBuf[off + 1] = 255; rgbBuf[off + 2] = 255;
        }
      }
    }
  }
  return encodePngDeterministic(width, height, rgbBuf, 2, 6);
}

// Generate deterministic 8-bit DeviceGray Flate-compressed raster image XObject directly in PDF
export function embedGrayscaleFlateImage(doc, width, height, seed) {
  const raw = new Uint8Array(width * height);
  let s = (seed ^ 0x517cc1b7) >>> 0;
  for (let y = 0; y < height; y++) {
    const ny = y / height;
    const rowLine = (y % 26) >= 6 && (y % 26) <= 15;
    for (let x = 0; x < width; x++) {
      const nx = x / width;
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const noise = ((s >>> 25) & 15) - 7;
      const vig = 1 - ((nx - 0.5) ** 2 + (ny - 0.5) ** 2) * 0.4;
      let v = Math.round(238 * vig + noise);
      if (nx > 0.09 && nx < 0.91 && ny > 0.07 && ny < 0.13) {
        v = 48 + noise;
      } else if (nx > 0.09 && nx < 0.91 && ny > 0.17 && ny < 0.89 && rowLine) {
        const gap = ((Math.floor(x / 16) * 23 + Math.floor(y / 26) * 11 + seed) % 6) === 0;
        if (!gap) v = 35 + ((x ^ y) & 15);
      }
      raw[y * width + x] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
  }
  const compressed = fflate.zlibSync(raw, { level: 6 });
  const dict = doc.context.obj({
    Type: 'XObject',
    Subtype: 'Image',
    Width: width,
    Height: height,
    ColorSpace: 'DeviceGray',
    BitsPerComponent: 8,
    Filter: 'FlateDecode',
    Length: compressed.length,
  });
  return doc.context.register(PDFRawStream.of(dict, compressed));
}

// Generate deterministic 4-channel DeviceCMYK Flate-compressed raster image XObject directly in PDF
export function embedCmykFlateImage(doc, width, height, seed, invertDecode = false) {
  const raw = new Uint8Array(width * height * 4);
  let s = (seed ^ 0x2c1b3c6d) >>> 0;
  for (let y = 0; y < height; y++) {
    const ny = y / height;
    for (let x = 0; x < width; x++) {
      const nx = x / width;
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const n = ((s >>> 26) & 7) - 3;
      // Rich prepress CMYK color chart + smooth sweeps
      let c = Math.round((nx * 210 + Math.sin(ny * Math.PI * 3) * 35) + n);
      let m = Math.round((ny * 200 + Math.cos(nx * Math.PI * 4) * 35) + n);
      let yl = Math.round(((1 - nx) * 195 + Math.sin((nx + ny) * 6) * 30) + n);
      let k = Math.round((ny > 0.72 ? (ny - 0.72) * 320 : 12) + n);
      // Four crisp CMYK calibration patches at top
      if (ny < 0.22) {
        if (nx < 0.25) { c = 240; m = 10; yl = 10; k = 0; }
        else if (nx < 0.5) { c = 10; m = 240; yl = 10; k = 0; }
        else if (nx < 0.75) { c = 10; m = 10; yl = 240; k = 0; }
        else { c = 30; m = 20; yl = 20; k = 215; }
      }
      const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
      const off = (y * width + x) * 4;
      if (invertDecode) {
        raw[off] = 255 - clamp(c);
        raw[off + 1] = 255 - clamp(m);
        raw[off + 2] = 255 - clamp(yl);
        raw[off + 3] = 255 - clamp(k);
      } else {
        raw[off] = clamp(c);
        raw[off + 1] = clamp(m);
        raw[off + 2] = clamp(yl);
        raw[off + 3] = clamp(k);
      }
    }
  }
  const compressed = fflate.zlibSync(raw, { level: 6 });
  const dictObj = {
    Type: 'XObject',
    Subtype: 'Image',
    Width: width,
    Height: height,
    ColorSpace: 'DeviceCMYK',
    BitsPerComponent: 8,
    Filter: 'FlateDecode',
    Length: compressed.length,
  };
  if (invertDecode) {
    dictObj.Decode = [1, 0, 1, 0, 1, 0, 1, 0];
  }
  const dict = doc.context.obj(dictObj);
  return doc.context.register(PDFRawStream.of(dict, compressed));
}

// Draw a registered XObject ref onto a pdf-lib page
export function drawRawImageXObject(page, xObjName, imgRef, x, y, w, h) {
  page.node.setXObject(PDFName.of(xObjName), imgRef);
  page.pushOperators(
    pushGraphicsState(),
    PDFOperator.of(PDFOperatorNames.ConcatTransformationMatrix, [
      PDFNumber.of(w),
      PDFNumber.of(0),
      PDFNumber.of(0),
      PDFNumber.of(h),
      PDFNumber.of(x),
      PDFNumber.of(y),
    ]),
    PDFOperator.of(PDFOperatorNames.DrawObject, [PDFName.of(xObjName)]),
    popGraphicsState()
  );
}

// Attach standard PDF /Group transparency group to a page
export function addPageTransparencyGroup(doc, page) {
  const grp = doc.context.obj({
    Type: 'Group',
    S: 'Transparency',
    CS: 'DeviceRGB',
    I: false,
    K: false,
  });
  page.node.set(PDFName.of('Group'), grp);
}

// Attach XMP metadata stream & optional PieceInfo private app bloat to Catalog
export function attachVerboseMetadata(doc, title, subject, extraBytes = 0) {
  doc.setTitle(title);
  doc.setSubject(subject);
  doc.setAuthor('FileCompressor Benchmark Corpus Generator (fc-bench-v3)');
  doc.setKeywords(['fc-bench-v3', 'pdf-compression', 'reproducible-benchmark', 'open-corpus']);
  doc.setProducer('fc-bench-v3 deterministic generator 3.0');
  doc.setCreator('FileCompressor Public Test Suite');
  doc.setCreationDate(FIXED_DATE);
  doc.setModificationDate(FIXED_DATE);

  const padding = extraBytes > 0 ? ' '.repeat(extraBytes) : '';
  const xmp = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/">
      <dc:title><rdf:Alt><rdf:li xml:lang="x-default">${title}</rdf:li></rdf:Alt></dc:title>
      <dc:description><rdf:Alt><rdf:li xml:lang="x-default">${subject}</rdf:li></rdf:Alt></dc:description>
      <xmp:CreatorTool>fc-bench-v3-generator</xmp:CreatorTool>
      <xmp:CreateDate>2026-01-01T00:00:00Z</xmp:CreateDate>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
${padding}
<?xpacket end="w"?>`;
  const xmpBuf = Buffer.from(xmp, 'utf8');
  const dict = doc.context.obj({
    Type: 'Metadata',
    Subtype: 'XML',
    Length: xmpBuf.length,
  });
  const ref = doc.context.register(PDFRawStream.of(dict, xmpBuf));
  doc.catalog.set(PDFName.of('Metadata'), ref);

  if (extraBytes > 0) {
    const privateBlob = Buffer.from(('FC_BENCH_PRIVATE_APP_DATA_PADDING_' + title + '\n').repeat(Math.max(10, Math.ceil(extraBytes / 64))).slice(0, extraBytes), 'utf8');
    const pStream = doc.context.register(PDFRawStream.of(doc.context.obj({ Length: privateBlob.length }), privateBlob));
    const pieceInfo = doc.context.obj({
      FCBenchApp: doc.context.obj({
        LastModified: PDFString.of('D:20260101000000Z'),
        Private: pStream,
      }),
    });
    doc.catalog.set(PDFName.of('PieceInfo'), pieceInfo);
  }
}

// Add an external URI link annotation to a page
export function addUriLink(doc, page, rect, uri) {
  const annot = doc.context.obj({
    Type: 'Annot',
    Subtype: 'Link',
    Rect: rect,
    Border: [0, 0, 0],
    A: {
      Type: 'Action',
      S: 'URI',
      URI: PDFString.of(uri),
    },
  });
  const annotRef = doc.context.register(annot);
  let annots = page.node.lookup(PDFName.of('Annots'));
  if (!(annots instanceof PDFArray)) {
    annots = doc.context.obj([]);
    page.node.set(PDFName.of('Annots'), annots);
  }
  annots.push(annotRef);
}

// Add an internal page-jump GoTo link annotation to a page
export function addInternalLink(doc, page, rect, targetPage, topY = 760) {
  const dest = doc.context.obj([targetPage.ref, PDFName.of('XYZ'), null, PDFNumber.of(topY), null]);
  const annot = doc.context.obj({
    Type: 'Annot',
    Subtype: 'Link',
    Rect: rect,
    Border: [0, 0, 0],
    Dest: dest,
  });
  const annotRef = doc.context.register(annot);
  let annots = page.node.lookup(PDFName.of('Annots'));
  if (!(annots instanceof PDFArray)) {
    annots = doc.context.obj([]);
    page.node.set(PDFName.of('Annots'), annots);
  }
  annots.push(annotRef);
}

// Build hierarchical PDF /Outlines (bookmarks) tree (ISO 32000-1 §12.3.3)
// items: [{ title, pageIndex, topY?, children?: [{ title, pageIndex, topY? }] }]
export function addPdfOutlines(doc, items) {
  const pages = doc.getPages();
  const rootDict = PDFDict.withContext(doc.context);
  const rootRef = doc.context.register(rootDict);

  function buildLevel(list, parentRef) {
    const refs = [];
    const dicts = [];
    let totalVisible = 0;

    for (const item of list) {
      const d = PDFDict.withContext(doc.context);
      const r = doc.context.register(d);
      refs.push(r);
      dicts.push(d);
    }

    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const d = dicts[i];
      const targetPage = pages[Math.min(pages.length - 1, Math.max(0, item.pageIndex))];
      d.set(PDFName.of('Title'), PDFHexString.fromText(item.title));
      d.set(PDFName.of('Parent'), parentRef);
      if (i > 0) d.set(PDFName.of('Prev'), refs[i - 1]);
      if (i < list.length - 1) d.set(PDFName.of('Next'), refs[i + 1]);
      d.set(
        PDFName.of('Dest'),
        doc.context.obj([targetPage.ref, PDFName.of('XYZ'), null, PDFNumber.of(item.topY ?? 760), null])
      );
      totalVisible += 1;
      if (item.children && item.children.length > 0) {
        const sub = buildLevel(item.children, refs[i]);
        d.set(PDFName.of('First'), sub.first);
        d.set(PDFName.of('Last'), sub.last);
        d.set(PDFName.of('Count'), PDFNumber.of(sub.totalVisible));
        totalVisible += sub.totalVisible;
      }
    }

    return { first: refs[0], last: refs[refs.length - 1], totalVisible };
  }

  const built = buildLevel(items, rootRef);
  rootDict.set(PDFName.of('Type'), PDFName.of('Outlines'));
  rootDict.set(PDFName.of('First'), built.first);
  rootDict.set(PDFName.of('Last'), built.last);
  rootDict.set(PDFName.of('Count'), PDFNumber.of(built.totalVisible));
  doc.catalog.set(PDFName.of('Outlines'), rootRef);
  return built.totalVisible;
}

// Draw invisible selectable OCR text layer (PDF text rendering mode 3 Tr)
export function drawInvisibleOcrLine(page, font, text, x, y, size = 10) {
  page.pushOperators(
    pushGraphicsState(),
    PDFOperator.of(PDFOperatorNames.SetTextRenderingMode, [PDFNumber.of(3)])
  );
  page.drawText(text, { x, y, size, font, color: rgb(0, 0, 0) });
  page.pushOperators(
    PDFOperator.of(PDFOperatorNames.SetTextRenderingMode, [PDFNumber.of(0)]),
    popGraphicsState()
  );
}

// Draw vector coordinate chart (axes, gridlines, multi-series curves, legend)
// Rounds coordinates to 2 decimal places so transcendental floats (Math.sin/exp) never differ by 1 ULP across arm64/x86_64.
export function drawVectorChart(page, font, opts) {
  const r2 = (v) => Math.round(v * 100) / 100;
  const { x, y, w, h, title, seed = 1, kind = 'line' } = opts;
  const rng = createRng(seed);
  // Frame & background
  page.drawRectangle({ x, y, width: w, height: h, color: rgb(0.985, 0.99, 1), borderColor: rgb(0.75, 0.8, 0.88), borderWidth: 0.8 });
  page.drawText(title, { x: x + 10, y: y + h - 16, size: 9, font, color: rgb(0.1, 0.15, 0.28) });
  const px = x + 36, py = y + 26, pw = w - 50, ph = h - 50;
  // Gridlines
  for (let i = 0; i <= 4; i++) {
    const gy = r2(py + (ph * i) / 4);
    page.drawLine({ start: { x: px, y: gy }, end: { x: px + pw, y: gy }, thickness: 0.4, color: rgb(0.84, 0.87, 0.92) });
    page.drawText(`${i * 25}`, { x: x + 8, y: r2(gy - 3), size: 7, font, color: rgb(0.35, 0.4, 0.48) });
  }
  // Axes
  page.drawLine({ start: { x: px, y: py }, end: { x: px + pw, y: py }, thickness: 1, color: rgb(0.2, 0.25, 0.35) });
  page.drawLine({ start: { x: px, y: py }, end: { x: px, y: py + ph }, thickness: 1, color: rgb(0.2, 0.25, 0.35) });

  if (kind === 'bar') {
    const bars = 10;
    const bw = r2((pw / bars) * 0.62);
    for (let i = 0; i < bars; i++) {
      const val = 0.2 + rng() * 0.74;
      const bx = r2(px + (i + 0.19) * (pw / bars));
      page.drawRectangle({
        x: bx,
        y: py,
        width: bw,
        height: r2(val * ph),
        color: i % 2 === 0 ? rgb(0.15, 0.42, 0.88) : rgb(0.08, 0.68, 0.62),
      });
    }
  } else if (kind === 'scatter') {
    for (let i = 0; i < 95; i++) {
      const sx = r2(px + 6 + rng() * (pw - 12));
      const trend = (sx - px) / pw;
      const sy = r2(py + 8 + Math.max(0, Math.min(1, trend * 0.72 + (rng() - 0.5) * 0.35)) * (ph - 16));
      page.drawCircle({
        x: sx,
        y: sy,
        size: 2.1,
        color: i % 3 === 0 ? rgb(0.86, 0.24, 0.32) : rgb(0.15, 0.39, 0.89),
      });
    }
  } else {
    const colors = [rgb(0.14, 0.39, 0.92), rgb(0.06, 0.66, 0.55), rgb(0.88, 0.32, 0.22)];
    for (let s = 0; s < 3; s++) {
      let prev = null;
      const pts = 24;
      for (let i = 0; i <= pts; i++) {
        const t = i / pts;
        const val = Math.max(0.08, Math.min(0.95, 0.18 + s * 0.12 + 0.55 * (1 - Math.exp(-3 * t)) + Math.sin(t * 9 + s + seed) * 0.08));
        const cx = r2(px + t * pw);
        const cy = r2(py + val * ph);
        if (prev) {
          page.drawLine({ start: prev, end: { x: cx, y: cy }, thickness: 1.4, color: colors[s] });
        }
        prev = { x: cx, y: cy };
      }
    }
  }
}

// Wrap plain text into lines by approximate character count
export function wrapText(text, maxChars) {
  const words = text.split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= maxChars) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export { rgb, cmyk, grayscale };
