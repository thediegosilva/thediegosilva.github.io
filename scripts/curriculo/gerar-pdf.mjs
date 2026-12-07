// Gera public/curriculo-diego-oliveira-da-silva.pdf a partir de scripts/curriculo/curriculo.html
// usando o Chrome/Chromium instalado (sem dependências do npm).
//   node scripts/curriculo/gerar-pdf.mjs
// Se o Chrome não for encontrado: CHROME=/caminho/do/chrome node scripts/curriculo/gerar-pdf.mjs
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const html = join(here, 'curriculo.html');
const out = resolve(here, '../../public/curriculo-diego-oliveira-da-silva.pdf');

const candidates = [
  process.env.CHROME,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  ...(() => {
    const base = join(homedir(), '.cache/ms-playwright');
    if (!existsSync(base)) return [];
    return readdirSync(base)
      .filter((d) => d.startsWith('chromium-'))
      .sort()
      .reverse()
      .map((d) => join(base, d, 'chrome-linux64/chrome'));
  })(),
].filter(Boolean);
const chrome = candidates.find((c) => existsSync(c));
if (!chrome) throw new Error('Chrome/Chromium não encontrado. Defina a variável CHROME.');

const port = 9500 + Math.floor(Math.random() * 400);
const proc = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'cv-'))}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  let targets;
  for (let i = 0; i < 60 && !targets; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(200); }
  }
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pending.get(d.id)?.(d); };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });

  await send('Page.enable');
  await send('Page.navigate', { url: pathToFileURL(html).href });
  await sleep(1500);
  await send('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => 1)', awaitPromise: true });
  const res = await send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 });
  writeFileSync(out, Buffer.from(res.result.data, 'base64'));
  console.log('PDF gerado:', out);
  ws.close();
} finally {
  proc.kill();
}
