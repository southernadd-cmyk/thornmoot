// node tools/shoot.cjs page.html out.png [width height]: a silent picture of one local page.
'use strict';
const path = require('path'), { spawn } = require('child_process'), from = require('module').createRequire(path.resolve(__dirname, '../../switch/x.js'));
(async () => {
  const [page, out, w = 1500, h = 900] = process.argv.slice(2), port = 8171, srv = spawn(process.execPath, [path.join(__dirname, 'serve.cjs'), port]), { chromium } = from('playwright');
  await new Promise(r => srv.stdout.once('data', r));
  const b = await chromium.launch({ channel: 'msedge', args: ['--mute-audio', '--use-angle=d3d11'] });
  try { const p = await b.newPage({ viewport: { width: +w, height: +h } }); p.on('pageerror', e => console.log('error', e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'log') console.log(m.text()); }); await p.goto(`http://localhost:${port}/${page}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 25000 }); await p.screenshot({ path: out }); }
  finally { await b.close(); srv.kill(); }
})().catch(e => { console.log(e.message); process.exit(1); });
