// node tools/pack-goblins.cjs: builds assets/goblins from tools/goblin-source (the CC0 originals).
'use strict';
const path = require('path'), fs = require('fs'), { spawn } = require('child_process'), from = require('module').createRequire(path.resolve(__dirname, '../../switch/x.js'));
(async () => {
  const port = 8172, srv = spawn(process.execPath, [path.join(__dirname, 'serve.cjs'), port]); await new Promise(r => srv.stdout.once('data', r));
  const b = await from('playwright').chromium.launch({ channel: 'msedge', args: ['--mute-audio'] });
  try { const p = await b.newPage(); await p.goto(`http://localhost:${port}/tools/pack.html`);
    for (const [n, cut] of [['Pip', .5], ['Skarn', .58], ['Hexa', .58], ['Gorx', .7], ['Snag', .56]]) { const f = Buffer.from(await p.evaluate(([n, c]) => pack(n, c), [n, cut]), 'base64'); fs.writeFileSync(path.join(__dirname, '../assets/goblins', n.toLowerCase() + '.glb'), f); console.log(n, (f.length / 1e6).toFixed(2) + ' MB'); }
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.log(e); process.exit(1); });
