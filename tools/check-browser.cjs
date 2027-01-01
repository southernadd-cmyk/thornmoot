// node tools/check-browser.cjs [picture folder]: plays in a hidden, silent browser with switch presses only.
// PART=wide, phone, short, one, sound or lesson plays just that part. URL=https://... plays a published copy.
'use strict';
const path = require('path'), { spawn } = require('child_process'), from = require('module').createRequire(path.resolve(__dirname, '../../switch/x.js'));
const shots = process.argv[2], bad = new Set(), only = process.env.PART, port = 8180 + ['wide', 'phone', 'short', 'one', 'sound', 'lesson'].indexOf(only) + 1;
const look = p => p.evaluate(() => { const bad = [], q = s => [...document.querySelectorAll(s)], t = document.getElementById('title').textContent; if (document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1) bad.push(t + ': page overflows'); for (const e of q('#menu button')) { const r = e.getBoundingClientRect(); if (e.scrollWidth > e.clientWidth + 2 || r.bottom > innerHeight + 1) bad.push(`${t}: clipped ${e.textContent}`); } const sheet = document.getElementById('sheet'); if (!sheet.hidden && (sheet.scrollHeight > sheet.clientHeight || sheet.scrollWidth > sheet.clientWidth)) bad.push(t + ': notebook does not fit'); const x = document.getElementById('text'); if (x.scrollHeight > x.clientHeight + 3) bad.push(t + ': text needs scrolling'); if (document.getElementById('stage').clientHeight < 88) bad.push(t + ': small picture'); return { t, bad, text: x.textContent, ids: q('#menu button').map(b => b.dataset.id), sel: q('#menu button').findIndex(b => b.classList.contains('sel')) }; });
async function open(b, size, prefs) {
  const c = await b.newContext({ viewport: { width: size[0], height: size[1] }, reducedMotion: 'reduce' }), p = await c.newPage();
  await p.addInitScript(x => { window.spoken = []; if (window.speechSynthesis) speechSynthesis.speak = u => { spoken.push(u.text); setTimeout(() => u.onend?.(), window.sayFor || 20); }; if (!localStorage.getItem('thornmoot-prefs')) localStorage.setItem('thornmoot-prefs', JSON.stringify(x)); }, prefs || {});
  p.on('pageerror', e => bad.add(e.message)); p.on('console', m => { if (m.type() === 'error') bad.add(m.text()); });
  await p.goto(process.env.URL || `http://localhost:${port}/`); await p.waitForSelector('body[data-ready="1"]', { timeout: 40000 }); return p;
}
async function choose(p, id) { let s = await look(p); s.bad.forEach(x => bad.add(x)); const i = s.ids.indexOf(id); if (i < 0) throw new Error(`${s.t}: no ${id} in ${s.ids}`); for (let n = 0; (s = await look(p)).sel !== i; n++) { if (n > 12) throw new Error('cannot reach ' + id); await p.keyboard.press('Space', { delay: 4 }); await p.waitForTimeout(55); } await p.keyboard.press('Enter', { delay: 4 }); await p.waitForTimeout(25); return look(p); }
async function play(b, name, size, role) { // a whole game, asking something every other round
  const p = await open(b, size), seen = {}; const shot = async n => { if (shots && !seen[n]) { seen[n] = 1; await p.waitForTimeout(120); await p.screenshot({ path: path.join(shots, `${name}-${n}.png`) }); } };
  await shot('title'); await choose(p, 'story'); for (let i = 0; i < 5; i++) { await shot('story' + i); if (i < 4) await choose(p, 'next' + i); } await choose(p, 'back'); await choose(p, 'how'); await shot('how'); for (let i = 0; i < 6; i++) { await choose(p, 'next' + i); await shot('how' + i); } if (!/Secret Hitler/.test((await look(p)).text)) bad.add('no credit'); await choose(p, 'back'); await choose(p, 'new'); await shot('sides'); let s = await choose(p, role), n = 0, asked = 0, replies = 0; await shot('deal'); s = await choose(p, 'go');
  for (; !s.ids.includes('again'); n++) { if (n > 260) throw new Error('game did not end'); const kind = s.t.replace(/^\w+ is/, 'someone is').replace(/^(You are|Ask) \w+$/, '$1').replace(/^\w+ (asks you|listens)$/, 'someone $1').replace(/\W+/g, '-'); await shot(kind);
    if (s.ids.includes('ask') && s.t === 'The moot so far' && asked < 5) { asked++; s = await choose(p, 'ask'); await shot('ask'); s = await choose(p, s.ids[asked % (s.ids.length - 1)]); await shot('what'); { const l = s.ids.filter(i => !/^more|^back/.test(i)); s = await choose(p, l[(asked + 1) % l.length]); if (/^What do you make/.test(s.t)) { await shot('about'); s = await choose(p, s.ids[1]); } } await shot('answer' + asked); s = await choose(p, 'back'); if (asked === 3) { s = await choose(p, 'book'); await shot('book'); await choose(p, 'p2'); await shot('page'); await choose(p, 'mark'); await shot('mark'); await choose(p, 'msuspect'); await shot('marked'); await choose(p, 'back'); await choose(p, 'rounds'); await shot('rounds'); await choose(p, 'back'); await choose(p, 'more'); await shot('more'); await choose(p, 'rules'); await shot('rules'); await choose(p, 'next'); await choose(p, 'next'); await choose(p, 'back'); s = await choose(p, 'back'); if (s.ids.includes('p2')) s = await choose(p, 'back'); } if (asked === 4) { await p.reload(); await p.waitForSelector('body[data-ready="1"]'); s = await choose(p, 'on'); } s = await choose(p, 'go'); }
    else { if (/asks you/.test(s.t)) replies++; s = await choose(p, s.ids[/asks you/.test(s.t) ? replies % 2 : 0]); } }
  const heard = await p.evaluate(() => thornmoot.sound.played); if (!heard.includes('won') && !heard.includes('lost')) bad.add(name + ': no ending sound'); s.bad.forEach(x => bad.add(x)); await shot('end');
  const result = s.t;
  for (const id of ['review', 'next', 'next', 'previous', 'back']) {
    s = await choose(p, id);
    s.bad.forEach(x => bad.add(x));
    if (id !== 'back') await shot('review-' + s.t.split(' ')[1]);
  }
  if (s.t !== result || !s.ids.includes('again')) bad.add(name + ': could not return to result');
  const recorded = await p.evaluate(() => JSON.parse(localStorage.getItem('thornmoot-career')));
  if (recorded?.games?.length !== 1 || recorded.games[0].role !== +role.slice(1) || recorded.games[0].won !== (s.t === 'Your side wins')) bad.add(name + ': incorrect career entry');
  s = await choose(p, 'title'); s = await choose(p, 'career');
  if (!/1 completed moot/.test(s.text)) bad.add(name + ': career does not show one result');
  s = await choose(p, role);
  if (!s.text.includes('Best winning streak: ' + Number(result === 'Your side wins'))) bad.add(name + ': career streak is wrong');
  s = await choose(p, 'back'); s = await choose(p, 'back');
  await p.reload(); await p.waitForSelector('body[data-ready="1"]');
  s = await choose(p, 'career');
  if (!/1 completed moot/.test(s.text)) bad.add(name + ': career not retained on reload');
  console.log(`${name}: finished in ${n} choices, asked ${asked}, was asked ${replies}: ${result}; career retained`); await p.context().close();
}
async function one(b) { // Enter alone, automatic highlight, speech on (silenced)
  const p = await open(b, [1024, 700], { scan: { mode: 'auto', interval: 1000, brake: true, parking: 'off', parkLoops: 2, filter: 50, wait: false }, voice: { enabled: true } });
  const tap = async id => { await p.waitForFunction(i => document.querySelector('#menu button.sel')?.dataset.id === i, id, { timeout: 15000, polling: 20 }); await p.keyboard.press('Enter', { delay: 4 }); await p.waitForTimeout(60); };
  await tap('new'); await tap('r0'); await tap('go'); const s = await look(p); await tap(s.ids[0]); const said = await p.evaluate(() => spoken.length); if (said < 5) bad.add('too little spoken'); console.log(`one switch: played, ${said} lines spoken (silenced)`); await p.context().close();
}
async function silent(b) { // a computer that cannot make sound still takes every press
  const p = await open(b, [390, 844]); await p.evaluate(() => { AudioContext.prototype.createGain = () => { throw new Error('no memory'); }; }); await choose(p, 'new'); await choose(p, 'r0'); const s = await choose(p, 'go'); if (!s.ids.length) bad.add('silent: stuck'); console.log('no sound: still plays'); await p.context().close();
}
async function sound(b) { // what plays where, the mute and volume settings, and quiet under speech
  const p = await open(b, [390, 844]), now = () => p.evaluate(() => thornmoot.sound), want = (ok, what, s) => { if (!ok) bad.add(`sound: ${what} ${JSON.stringify(s || '')}`); }, label = id => p.evaluate(i => document.querySelector(`#menu [data-id="${i}"]`).firstChild.textContent, id), rest = () => p.waitForTimeout(900);
  let s = await now(); want(s.on === 'none', 'started before a press', s); await choose(p, 'set'); await rest(); s = await now(); want(s.on === 'running' && s.mood === 'title' && s.music > .1 && s.fx > .4, 'title', s); if (shots) await p.screenshot({ path: path.join(shots, 'phone-settings.png') });
  await choose(p, 'sound'); want(await label('sound') === 'Sound: off', 'mute label'); await rest(); s = await now(); want(s.music < .01 && s.fx < .01, 'mute', s); await p.reload(); await p.waitForSelector('body[data-ready="1"]'); await choose(p, 'set'); want(await label('sound') === 'Sound: off', 'mute not kept'); await rest(); s = await now(); want(s.music < .01 && s.fx < .01, 'mute after reload', s); await choose(p, 'sound'); await rest(); s = await now(); want(s.fx > .4, 'unmute', s);
  const apart = () => p.waitForTimeout(150); /* clear of the accidental-press filter */ await apart(); for (const w of ['medium', 'loud', 'off', 'quiet']) { await apart(); await choose(p, 'music'); want(await label('music') === 'Music: ' + w, 'music ' + w); } for (const w of ['loud', 'off', 'quiet', 'medium']) { await apart(); await choose(p, 'fx'); want(await label('fx') === 'Voices and table: ' + w, 'voices ' + w); }
  await p.evaluate(() => { window.sayFor = 1500; }); await choose(p, 'speech'); await apart(); await p.keyboard.press('Space', { delay: 4 }); await rest(); s = await now(); want(s.ducked && s.music < .1, 'not quiet under speech', s); await p.waitForTimeout(1500); s = await now(); want(!s.ducked && s.music > .1, 'stays quiet after speech', s); await choose(p, 'speech');
  await choose(p, 'back'); await choose(p, 'new'); await choose(p, 'r0'); let q = await choose(p, 'go'); s = await now(); want(s.mood === 'moot', 'moot tune', s); for (let i = 0; q.t !== 'The moot so far' && i < 12; i++) q = await choose(p, q.ids[0]); s = await now(); want(s.played.includes('yes') || s.played.includes('no'), 'no votes heard', s);
  await choose(p, 'ask'); q = await look(p); await choose(p, q.ids[0]); q = await look(p); q = await choose(p, q.ids[0]); if (/^What do you make/.test(q.t)) q = await choose(p, q.ids[0]); s = await now(); want(/^mumble/.test(s.played.at(-1)), 'no answer heard', s); await choose(p, 'back');
  await choose(p, 'book'); await choose(p, 'more'); await choose(p, 'set'); s = await now(); want(s.mood === 'moot', 'tune in settings', s); q = await choose(p, 'back'); want(q.ids.includes('who'), 'settings did not return to the record', q); console.log('sound: heard ' + [...new Set(s.played)].join(', ')); await p.context().close();
}
async function lesson(b) { // the guided moot at three sizes, with a real game waiting underneath
  for (const [name, size] of [['wide', [1280, 720]], ['phone', [390, 844]], ['small', [360, 640]]]) {
    const p = await open(b, size), run = () => p.evaluate(() => Object.entries(localStorage).filter(([k]) => k.endsWith('run')).map(x => x[1]).join()); let s = await look(p), n = 0; const shot = async () => { if (shots) { await p.waitForTimeout(120); await p.screenshot({ path: path.join(shots, `${name}-lesson${String(++n).padStart(2, '0')}.png`) }); } };
    if (s.ids[0] !== 'learn') bad.add('lesson: not offered first'); await choose(p, 'learn'); for (let i = 0; i < 4; i++) { await shot(); await choose(p, 'next' + i); } await shot(); s = await choose(p, 'start'); if (s.t !== 'Your first moot') bad.add('the story did not lead to the lesson'); await choose(p, 'leave'); await choose(p, 'new'); await choose(p, 'r0'); await choose(p, 'go'); const kept = await run(); if (!kept) bad.add('lesson: no saved game'); s = await choose(p, 'book'); await choose(p, 'more'); await choose(p, 'set'); await choose(p, 'quit'); s = await choose(p, 'learn'); await shot();
    for (const id of ['go', 'yes', 'ask', 'f1', 'clash', 'other', 'again', 'back', 'go', 'f3', 'yes', 'd0', 'c2', 'book', 'back', 'go', 'no', 'go']) { s = await choose(p, id); await shot(); if (!s.ids.includes('leave') && id !== 'go') bad.add('lesson: no way out of ' + s.t); }
    s.bad.forEach(x => bad.add(x)); if (s.t !== 'The borrowed face') bad.add('lesson ended at ' + s.t); s = await choose(p, 'title'); if (await p.evaluate(() => localStorage.getItem('thornmoot-career'))) bad.add('lesson: counted a practice game'); if (await run() !== kept) bad.add('lesson: touched the saved game'); s = await choose(p, 'on'); if (/Lesson/.test(await p.textContent('#board'))) bad.add('lesson: did not carry on the real game'); await choose(p, 'book'); await choose(p, 'more'); await choose(p, 'set'); await choose(p, 'quit'); await choose(p, 'learn'); s = await choose(p, 'leave'); if (!s.ids.includes('on')) bad.add('lesson: leaving'); console.log(`lesson ${name}: finished`); await p.context().close();
  }
}
(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, 'serve.cjs'), port]); await new Promise(r => srv.stdout.once('data', r)); const executablePath = process.env.PLAYWRIGHT_EXECUTABLE;
  const args = executablePath ? ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--no-sandbox'] : ['--mute-audio', '--use-angle=d3d11'];
  const { chromium } = process.env.PLAYWRIGHT_MODULE ? require(process.env.PLAYWRIGHT_MODULE) : from('playwright');
  const b = await chromium.launch({ ...(executablePath ? { executablePath } : { channel: 'msedge' }), args });
  try { const parts = { wide: () => play(b, 'wide', [1280, 720], 'r0'), phone: () => play(b, 'phone', [390, 844], 'r2'), short: () => play(b, 'short', [853, 426], 'r1'), one: () => one(b), sound: async () => { await sound(b); await silent(b); }, lesson: () => lesson(b) }; for (const k in parts) if (!only || only === k) await parts[k](); } catch (e) { bad.add(e.message); } finally { await b.close(); srv.kill(); }
  if (bad.size) { console.log([...bad].join('\n')); process.exitCode = 1; } else console.log('No problems found.');
})();
