import test from 'node:test';
import assert from 'node:assert/strict';
import * as fflate from 'fflate';
import {
  OOXML_TYPES,
  detectOoxmlType,
  inspectContainerHeader,
  isOptimizableMediaPath,
  compressOoxmlArchive,
} from '../src/ooxml-helpers.mjs';

const enc = (s) => new TextEncoder().encode(s);

function makeSyntheticOoxml(ext, extraEntries = {}) {
  const doc = OOXML_TYPES[ext];
  const entries = {
    '[Content_Types].xml': [enc('<?xml version="1.0"?><Types></Types>'), { level: 6 }],
    '_rels/.rels': [enc('<?xml version="1.0"?><Relationships></Relationships>'), { level: 6 }],
    [doc.rootXml]: [enc(`<?xml version="1.0"?><root type="${ext}">Keep formulas & animations 100% intact</root>`), { level: 6 }],
    ...extraEntries,
  };
  return fflate.zipSync(entries);
}

test('detectOoxmlType and inspectContainerHeader identify valid OOXML vs OLE2 encrypted/legacy files', () => {
  assert.equal(detectOoxmlType('deck.pptx').ext, 'pptx');
  assert.equal(detectOoxmlType('report.DOCX').ext, 'docx');
  assert.equal(detectOoxmlType('budget.xlsx').ext, 'xlsx');
  assert.equal(detectOoxmlType('legacy.ppt'), null);

  const ole2 = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]);
  const oleRes = inspectContainerHeader(ole2);
  assert.equal(oleRes.validZip, false);
  assert.equal(oleRes.isOle2, true);
  assert.match(oleRes.reason, /Encrypted Office document or legacy binary format/i);

  assert.equal(isOptimizableMediaPath('ppt/media/image1.jpg', OOXML_TYPES.pptx), true);
  assert.equal(isOptimizableMediaPath('ppt/media/slide-bg.PNG', OOXML_TYPES.pptx), true);
  assert.equal(isOptimizableMediaPath('ppt/media/vector.emf', OOXML_TYPES.pptx), false);
  assert.equal(isOptimizableMediaPath('ppt/media/audio1.m4a', OOXML_TYPES.pptx), false);
  assert.equal(isOptimizableMediaPath('word/media/nested/img.jpg', OOXML_TYPES.docx), false);
});

test('compressOoxmlArchive optimizes media/*.jpg and media/*.png while preserving XML & macros byte-for-byte', async () => {
  const fakeJpg = new Uint8Array(60000);
  fakeJpg.fill(0xab);
  const fakePng = new Uint8Array(48000);
  fakePng.fill(0xcd);
  const macroBytes = enc('VBA_MACRO_BINARY_UNTOUCHED_PAYLOAD');
  const slideXml = enc('<p:sld><p:cSld>Slide 1 Animation & Text</p:cSld></p:sld>');

  const pptx = makeSyntheticOoxml('pptx', {
    'ppt/slides/slide1.xml': [slideXml, { level: 6 }],
    'ppt/vbaProject.bin': [macroBytes, { level: 0 }],
    'ppt/media/image1.jpg': [fakeJpg, { level: 0 }],
    'ppt/media/chart2.png': [fakePng, { level: 0 }],
    'ppt/media/diagram.emf': [enc('EMF_VECTOR_UNTOUCHED'), { level: 0 }],
  });

  const res = await compressOoxmlArchive({
    bytes: pptx,
    fileName: 'Board-Deck.pptx',
    mode: 'balanced',
    fflate,
    optimizeImage: async ({ ext, bytes }) => ({
      bytes: bytes.slice(0, Math.floor(bytes.length * 0.25)),
      engine: ext === 'png' ? 'ImageQuant + OxiPNG' : 'MozJPEG WASM',
    }),
  });

  assert.equal(res.keptOriginal, false);
  assert.equal(res.outputName, 'Board-Deck.pptx');
  assert.equal(res.mime, OOXML_TYPES.pptx.mime);
  assert.ok(res.compressedSize < res.originalSize * 0.4);
  assert.equal(res.report.mediaTotal, 2);
  assert.equal(res.report.mediaOptimized, 2);
  assert.equal(res.report.hasMacros, true);
  assert.equal(res.report.slideCount, 1);

  // Verify unpacked XML, macros, and non-raster EMF are 100% byte-identical
  const unpacked = fflate.unzipSync(res.bytes);
  assert.deepEqual(unpacked['ppt/slides/slide1.xml'], slideXml);
  assert.deepEqual(unpacked['ppt/vbaProject.bin'], macroBytes);
  assert.deepEqual(unpacked['ppt/media/diagram.emf'], enc('EMF_VECTOR_UNTOUCHED'));
  assert.equal(unpacked['ppt/media/image1.jpg'].length, 15000);
  assert.equal(unpacked['ppt/media/chart2.png'].length, 12000);
});

test('compressOoxmlArchive skips digitally signed Office documents untouched', async () => {
  const signedDocx = makeSyntheticOoxml('docx', {
    '_xmlsignatures/sig1.xml': [enc('<Signature/>'), { level: 6 }],
    'word/media/photo.jpg': [new Uint8Array(40000).fill(7), { level: 0 }],
  });

  const res = await compressOoxmlArchive({
    bytes: signedDocx,
    fileName: 'Signed-Contract.docx',
    mode: 'balanced',
    fflate,
    optimizeImage: async () => {
      throw new Error('optimizeImage must not be called on signed Office docs');
    },
  });

  assert.equal(res.keptOriginal, true);
  assert.equal(res.skippedReason, 'digitally_signed');
  assert.deepEqual(res.bytes, signedDocx);
});

test('compressOoxmlArchive enforces ZIP bomb decompression limit and lossless JPEG guard', async () => {
  const bigXml = new Uint8Array(200_000).fill(65); // highly compressible repetitive bytes
  const bombXlsx = makeSyntheticOoxml('xlsx', {
    'xl/worksheets/sheet1.xml': [bigXml, { level: 9 }],
  });

  await assert.rejects(
    () =>
      compressOoxmlArchive({
        bytes: bombXlsx,
        fileName: 'Bomb.xlsx',
        mode: 'balanced',
        fflate,
        limits: { maxEntries: 5000, maxTotalUncompressedBytes: 50_000, maxSingleEntryBytes: 80_000_000 },
        optimizeImage: async () => null,
      }),
    /safety limit/i
  );

  // Lossless mode leaves JPEGs untouched and only optimizes PNGs
  const jpg = new Uint8Array(30000).fill(3);
  const png = new Uint8Array(30000).fill(4);
  const docx = makeSyntheticOoxml('docx', {
    'word/media/a.jpg': [jpg, { level: 0 }],
    'word/media/b.png': [png, { level: 0 }],
  });
  let calledPaths = [];
  const res = await compressOoxmlArchive({
    bytes: docx,
    fileName: 'Report.docx',
    mode: 'lossless',
    fflate,
    optimizeImage: async ({ path, bytes }) => {
      calledPaths.push(path);
      return { bytes: bytes.slice(0, 10000), engine: 'OxiPNG Lossless' };
    },
  });
  assert.deepEqual(calledPaths, ['word/media/b.png']);
  assert.equal(res.report.mediaOptimized, 1);
  assert.equal(res.report.mediaSkipped, 1);
});

test('compressOoxmlArchive retains original bytes when no media shrinks', async () => {
  const pureDataXlsx = makeSyntheticOoxml('xlsx', {
    'xl/worksheets/sheet1.xml': [enc('<worksheet><sheetData><row><c><f>SUM(A1:A10)</f></c></row></sheetData></worksheet>'), { level: 9 }],
  });

  const res = await compressOoxmlArchive({
    bytes: pureDataXlsx,
    fileName: 'Formulas.xlsx',
    mode: 'balanced',
    fflate,
    optimizeImage: async () => null,
  });

  assert.equal(res.keptOriginal, true);
  assert.deepEqual(res.bytes, pureDataXlsx);
  assert.equal(res.report.sheetCount, 1);
});
