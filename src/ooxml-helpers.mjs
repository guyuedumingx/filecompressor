// Pure OOXML (.pptx, .docx, .xlsx) inspection, safety guards, and in-place media optimization helpers.
// Used by unit tests and mirrored inside the browser Web Worker & dedicated Office tool pages.

export const OOXML_TYPES = {
  pptx: {
    ext: 'pptx',
    label: 'PowerPoint',
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    mediaPrefix: 'ppt/media/',
    rootXml: 'ppt/presentation.xml',
    itemUnit: 'slides',
  },
  docx: {
    ext: 'docx',
    label: 'Word',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    mediaPrefix: 'word/media/',
    rootXml: 'word/document.xml',
    itemUnit: 'sections',
  },
  xlsx: {
    ext: 'xlsx',
    label: 'Excel',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    mediaPrefix: 'xl/media/',
    rootXml: 'xl/workbook.xml',
    itemUnit: 'worksheets',
  },
};

export const OOXML_LIMITS = {
  maxEntries: 5000,
  maxTotalUncompressedBytes: 250 * 1024 * 1024,
  maxSingleEntryBytes: 80 * 1024 * 1024,
};

export function detectOoxmlType(fileName, mime = '') {
  const ext = String(fileName || '').split('.').pop().toLowerCase();
  if (ext === 'pptx' || mime.includes('presentationml')) return OOXML_TYPES.pptx;
  if (ext === 'docx' || mime.includes('wordprocessingml')) return OOXML_TYPES.docx;
  if (ext === 'xlsx' || mime.includes('spreadsheetml')) return OOXML_TYPES.xlsx;
  return null;
}

export function inspectContainerHeader(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 8) {
    return { validZip: false, isOle2: false, reason: 'File is too small or unreadable.' };
  }
  const isOle2 =
    bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0 &&
    bytes[4] === 0xa1 && bytes[5] === 0xb1 && bytes[6] === 0x1a && bytes[7] === 0xe1;
  if (isOle2) {
    return {
      validZip: false,
      isOle2: true,
      reason: 'Encrypted Office document or legacy binary format (.doc/.ppt/.xls) detected. Remove password protection or save as .docx/.pptx/.xlsx first.',
    };
  }
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05);
  if (!isZip) {
    return { validZip: false, isOle2: false, reason: 'File is not a valid OOXML (.pptx/.docx/.xlsx) ZIP archive.' };
  }
  return { validZip: true, isOle2: false, reason: '' };
}

export function isOptimizableMediaPath(entryPath, docType) {
  if (!entryPath || !docType) return false;
  const p = String(entryPath);
  if (!p.startsWith(docType.mediaPrefix)) return false;
  // Direct children inside media/ only, raster JPG/JPEG/PNG only (leave EMF/WMF/SVG/GIF/TIFF/video/audio untouched)
  const rest = p.slice(docType.mediaPrefix.length);
  if (!rest || rest.includes('/')) return false;
  return /\.(jpe?g|png)$/i.test(rest);
}

export function isStoredEntry(entryPath) {
  return /\.(jpe?g|png|gif|webp|avif|mp4|m4v|mov|mp3|m4a|wav|wma|zip|gz)$/i.test(String(entryPath || ''));
}

export function isSignatureEntry(entryPath) {
  const p = String(entryPath || '');
  return /^_xmlsignatures\//i.test(p) || /\/origin\.sigs$/i.test(p) || /^META-INF\/.*\.(rsa|dsa|ec)$/i.test(p);
}

/**
 * Unpacks, validates safety limits, optimizes only media/*.{jpg,jpeg,png} via caller-provided
 * `optimizeImage({ path, ext, bytes, mode })`, repacks in-place preserving all XML/rels/formulas/macros,
 * and verifies output archive integrity before returning.
 */
export async function compressOoxmlArchive({
  bytes,
  fileName,
  mode = 'balanced',
  fflate,
  optimizeImage,
  limits = OOXML_LIMITS,
  onProgress,
}) {
  const docType = detectOoxmlType(fileName);
  if (!docType) {
    throw new Error('Unsupported Office file type. Choose a .pptx, .docx, or .xlsx document.');
  }
  const hdr = inspectContainerHeader(bytes);
  if (!hdr.validZip) {
    throw new Error(hdr.reason);
  }

  let entryCount = 0;
  let totalUncompressed = 0;
  let hasSignature = false;
  let hasMacros = false;
  let isEncrypted = false;
  let bombReason = '';
  const slidePaths = new Set();
  const sheetPaths = new Set();

  let entries;
  try {
    entries = fflate.unzipSync(bytes, {
      filter(file) {
        entryCount++;
        const name = file.name || '';
        if (/^EncryptionInfo$/i.test(name) || /^EncryptedPackage$/i.test(name)) {
          isEncrypted = true;
          return false;
        }
        if (isSignatureEntry(name)) {
          hasSignature = true;
          return false;
        }
        if (/vbaProject\.bin$/i.test(name)) hasMacros = true;
        if (/^ppt\/slides\/slide\d+\.xml$/i.test(name)) slidePaths.add(name);
        if (/^xl\/worksheets\/sheet\d+\.xml$/i.test(name)) sheetPaths.add(name);

        if (entryCount > limits.maxEntries) {
          bombReason = `Office archive exceeds ${limits.maxEntries.toLocaleString('en-US')} entries safety limit.`;
          return false;
        }
        const origSize = Number(file.originalSize) || 0;
        if (origSize > limits.maxSingleEntryBytes) {
          bombReason = 'An embedded entry exceeds the 80 MB single-entry browser RAM safety limit.';
          return false;
        }
        totalUncompressed += origSize;
        if (totalUncompressed > limits.maxTotalUncompressedBytes) {
          bombReason = 'Decompressed archive size exceeds the 250 MB browser RAM safety limit.';
          return false;
        }
        return true;
      },
    });
  } catch (err) {
    throw new Error('Could not unpack this Office document (corrupted or unsupported ZIP compression).');
  }

  if (isEncrypted) {
    throw new Error('This Office document is password-encrypted. Remove the password in Office before compressing.');
  }
  if (hasSignature) {
    return {
      bytes,
      mime: docType.mime,
      outputName: fileName,
      originalSize: bytes.length,
      compressedSize: bytes.length,
      keptOriginal: true,
      skippedReason: 'digitally_signed',
      engine: 'Kept original (digitally signed)',
      details: 'Digitally signed Office document detected — kept untouched so cryptographic signatures stay valid',
      report: {
        docType: docType.ext,
        label: docType.label,
        mediaTotal: 0,
        mediaOptimized: 0,
        mediaSkipped: 0,
        mediaBytesBefore: 0,
        mediaBytesAfter: 0,
        xmlEntriesPreserved: 0,
        hasMacros,
        hasSignature: true,
        slideCount: slidePaths.size,
        sheetCount: sheetPaths.size,
        items: [],
      },
    };
  }
  if (bombReason) {
    throw new Error(bombReason);
  }
  if (!entries['[Content_Types].xml'] || !entries[docType.rootXml]) {
    throw new Error(`Archive is missing required ${docType.label} XML structure (${docType.rootXml}).`);
  }

  const allPaths = Object.keys(entries);
  const mediaPaths = allPaths.filter((p) => isOptimizableMediaPath(p, docType));
  const nonMediaCount = allPaths.length - mediaPaths.length;

  let mediaOptimized = 0;
  let mediaSkipped = 0;
  let mediaBytesBefore = 0;
  let mediaBytesAfter = 0;
  const items = [];
  const outEntries = {};

  for (const p of allPaths) {
    if (!mediaPaths.includes(p)) {
      const level = isStoredEntry(p) ? 0 : (mode === 'lossless' ? 9 : 6);
      outEntries[p] = [entries[p], { level }];
    }
  }

  for (let i = 0; i < mediaPaths.length; i++) {
    const p = mediaPaths[i];
    const orig = entries[p];
    const ext = p.split('.').pop().toLowerCase();
    mediaBytesBefore += orig.length;

    if (onProgress) {
      onProgress(20 + ((i + 1) / Math.max(1, mediaPaths.length)) * 62, `Optimizing ${p.split('/').pop()} (${i + 1}/${mediaPaths.length})`);
    }

    // In strict lossless mode, keep JPEGs untouched (re-encoding JPEG is lossy) and optimize PNGs losslessly
    if (mode === 'lossless' && (ext === 'jpg' || ext === 'jpeg')) {
      outEntries[p] = [orig, { level: 0 }];
      mediaBytesAfter += orig.length;
      mediaSkipped++;
      items.push({ path: p, ext, before: orig.length, after: orig.length, saved: 0, status: 'kept_lossless_jpg' });
      continue;
    }

    if (orig.length < 4096) {
      outEntries[p] = [orig, { level: 0 }];
      mediaBytesAfter += orig.length;
      mediaSkipped++;
      items.push({ path: p, ext, before: orig.length, after: orig.length, saved: 0, status: 'too_small' });
      continue;
    }

    try {
      const res = await optimizeImage({ path: p, ext, bytes: orig, mode });
      if (res && res.bytes instanceof Uint8Array && res.bytes.length > 0 && res.bytes.length < orig.length) {
        outEntries[p] = [res.bytes, { level: 0 }];
        mediaBytesAfter += res.bytes.length;
        mediaOptimized++;
        items.push({
          path: p,
          ext,
          before: orig.length,
          after: res.bytes.length,
          saved: orig.length - res.bytes.length,
          status: 'optimized',
          codec: res.engine || '',
        });
      } else {
        outEntries[p] = [orig, { level: 0 }];
        mediaBytesAfter += orig.length;
        mediaSkipped++;
        items.push({ path: p, ext, before: orig.length, after: orig.length, saved: 0, status: 'kept_minimal' });
      }
    } catch {
      outEntries[p] = [orig, { level: 0 }];
      mediaBytesAfter += orig.length;
      mediaSkipped++;
      items.push({ path: p, ext, before: orig.length, after: orig.length, saved: 0, status: 'kept_error' });
    }
  }

  if (onProgress) onProgress(88, `Repacking native .${docType.ext} container`);
  const packed = fflate.zipSync(outEntries);

  // Post-pack structural integrity verification
  let verifyCount = 0;
  let verifyHasTypes = false;
  let verifyHasRoot = false;
  fflate.unzipSync(packed, {
    filter(file) {
      verifyCount++;
      if (file.name === '[Content_Types].xml') verifyHasTypes = true;
      if (file.name === docType.rootXml) verifyHasRoot = true;
      return false;
    },
  });
  if (!verifyHasTypes || !verifyHasRoot || verifyCount !== allPaths.length) {
    throw new Error(`Integrity verification failed after repacking .${docType.ext}; original file retained.`);
  }

  const keptOriginal = packed.length >= bytes.length;
  const finalBytes = keptOriginal ? bytes : packed;

  const noteParts = [];
  if (mediaOptimized > 0) {
    noteParts.push(`${mediaOptimized}/${mediaPaths.length} embedded ${mediaOptimized === 1 ? 'image' : 'images'} optimized`);
  } else if (mediaPaths.length === 0) {
    noteParts.push(`0 embedded JPEG/PNG images found in ${docType.mediaPrefix}`);
  } else {
    noteParts.push('Embedded images already minimal');
  }
  noteParts.push(`Native .${docType.ext} preserved (${nonMediaCount} XML/layout entries intact)`);
  if (hasMacros) noteParts.push('Macros preserved untouched');

  return {
    bytes: finalBytes,
    mime: docType.mime,
    outputName: fileName,
    originalSize: bytes.length,
    compressedSize: finalBytes.length,
    keptOriginal,
    engine: keptOriginal ? 'Already minimal' : `Native OOXML (${mode})`,
    details: noteParts.join(' · '),
    report: {
      docType: docType.ext,
      label: docType.label,
      mediaTotal: mediaPaths.length,
      mediaOptimized,
      mediaSkipped,
      mediaBytesBefore,
      mediaBytesAfter,
      xmlEntriesPreserved: nonMediaCount,
      hasMacros,
      hasSignature: false,
      slideCount: slidePaths.size,
      sheetCount: sheetPaths.size,
      items,
    },
  };
}
