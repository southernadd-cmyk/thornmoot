// node tools/pack-goblins.cjs: builds assets/goblins from tools/goblin-source (the CC0 originals).
'use strict';
const path = require('path'), fs = require('fs'), { spawn } = require('child_process'), from = require('module').createRequire(path.resolve(__dirname, '../../switch/x.js'));
(async () => {
  const port = 8172, srv = spawn(process.execPath, [path.join(__dirname, 'serve.cjs'), port]); await new Promise(r => srv.stdout.once('data', r));
  const b = await from('playwright').chromium.launch({ channel: 'msedge', args: ['--mute-audio'] });
  try { const p = await b.newPage(); await p.goto(`http://localhost:${port}/tools/pack.html`); await p.waitForFunction(() => document.title === 'ready');
    // name, height of the cut, and how far out the hands start: they hang below it and are kept whole
    for (const [n, cut, arm] of [['Pip', .5, .36], ['Skarn', .58, .42], ['Hexa', .58, .42], ['Gorx', .7, .5], ['Snag', .56, .46]]) { const f = Buffer.from(await p.evaluate(a => pack(...a), [n, cut, arm]), 'base64'); fs.writeFileSync(path.join(__dirname, '../assets/goblins', n.toLowerCase() + '.glb'), f); console.log(n, (f.length / 1e6).toFixed(2) + ' MB'); }
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.log(e); process.exit(1); });
