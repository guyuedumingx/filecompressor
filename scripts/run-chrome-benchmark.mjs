// Reproducible Headless Chrome benchmark runner for FileCompressor.dev (fc-bench-v1)
// Executes all 11 deterministic image + PDF compression passes and PDF Target Size edge-case checks.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

function detectChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  throw new Error('Chrome/Chromium binary not found. Set CHROME_PATH=/path/to/chrome and re-run.');
}

const rootDir = path.resolve(import.meta.dirname, '..');
const scriptJs = fs.readFileSync(path.join(rootDir, 'src/compressor-worker.js'), 'utf8');
const benchJs = fs.readFileSync(path.join(rootDir, 'src/benchmark-harness.js'), 'utf8');

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>FileCompressor Benchmark Harness</title></head><body>
<div id="bm-root">
  <button type="button" data-bm-run>Run</button>
  <button type="button" data-bm-dl>Download</button>
  <p data-bm-status></p>
  <p data-bm-summary hidden></p>
  <table><tbody data-bm-tbody></tbody></table>
</div>
<script>${scriptJs}</script>
<script>(function(root){${benchJs}})(document.getElementById('bm-root'));</script>
</body></html>`;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
const profileDir = path.join(os.tmpdir(), `fc-bench-${Date.now()}`);
const chrome = spawn(detectChrome(), [
  '--headless=new', '--no-sandbox', '--disable-gpu', `--user-data-dir=${profileDir}`, '--remote-debugging-port=0', 'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });

let wsUrl = null;
chrome.stderr.on('data', (c) => { const m = c.toString().match(/DevTools listening on (ws:\/\/\S+)/); if (m) wsUrl = m[1]; });
const t0 = Date.now();
while (!wsUrl && Date.now() - t0 < 15000) await new Promise((r) => setTimeout(r, 150));
if (!wsUrl) throw new Error('Timed out waiting for Chrome DevTools endpoint');

const port = new URL(wsUrl).port;
const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 1;
const cdp = (method, params = {}) => new Promise((resolve, reject) => {
  const my = id++;
  const h = (ev) => { const d = JSON.parse(ev.data); if (d.id === my) { ws.removeEventListener('message', h); d.error ? reject(new Error(d.error.message)) : resolve(d.result); } };
  ws.addEventListener('message', h);
  ws.send(JSON.stringify({ id: my, method, params }));
});
const errors = [];
ws.addEventListener('message', (ev) => {
  const d = JSON.parse(ev.data);
  if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.text + ' ' + (d.params.exceptionDetails.exception?.description || ''));
});
await cdp('Page.enable'); await cdp('Runtime.enable');
const ev = async (e) => (await cdp('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result.value;

await cdp('Page.navigate', { url });
await new Promise((r) => setTimeout(r, 1000));

// 1. Warmup all 6 core codecs
const warmupRes = await ev(`new Promise((resolve) => {
  const w = window.__fcCreateWorker();
  const prog = [];
  w.onmessage = (e) => {
    if (e.data.type === 'warmupProgress') prog.push(e.data.codec);
    if (e.data.type === 'warmupDone') { w.terminate(); resolve({ loaded: e.data.loaded, prog }); }
  };
  w.postMessage({ type: 'warmup', id: 1 });
})`);
console.log('=== WARMUP CODECS ===', JSON.stringify(warmupRes));

// 2. Execute full deterministic 11-pass benchmark (fc-bench-v1)
await ev(`document.querySelector('[data-bm-run]').click()`);
for (let i = 0; i < 120; i++) {
  await new Promise((r) => setTimeout(r, 500));
  if (await ev(`Boolean(window.__fcLastBenchmark)`)) break;
}
const benchResults = await ev(`window.__fcLastBenchmark`);
console.log('=== REAL CHROME BENCHMARK RESULTS ===\n', JSON.stringify(benchResults, null, 2));
console.log('=== STATUS ===', await ev(`document.querySelector('[data-bm-status]').textContent`));
console.log('JS ERRORS:', errors.length ? errors : 'NONE');

ws.close(); chrome.kill(); server.close();
await new Promise((r) => setTimeout(r, 300));
try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch {}
