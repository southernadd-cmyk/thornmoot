// The page: draws a session's screens, runs the switch scanner and speech, keeps the save.
import { Session, RULES } from './session.mjs';
import { recordCompletion, standings } from './career.mjs';
import { Lesson, PARTS } from './lesson.mjs';
import { FOLK } from './folk.mjs';
import { TALE } from './tale.mjs';
import { sign, svg, TOOLS } from './signs.mjs';
import { createSound, WORDS, mumbleTime } from './sound.mjs';

const $ = id => document.getElementById(id), store = GameStore.createStore(GameStore.profileFrom(location.search, window), localStorage), saved = store.read('prefs') || {};
const prefs = { ...ScanCore.defaultPrefs(), ...saved.scan }, voice = { enabled: false, voiceName: null, voiceIndex: 0, rate: 1, pitch: 1, volume: 1, ...saved.voice };
const loud = { on: true, music: 1, fx: 2, ...saved.sound }, sound = createSound(loud); let learnt = !!saved.learnt; // whether to offer the guided moot first
const setTimer = (f, ms) => setTimeout(f, ms), clearTimer = id => clearTimeout(id); let stage = null, session = null, ui = 'title', back = 'title', touch = false, now = null, world = null, display = {};
const speech = GameSpeech.createSpeech(voice, { synth: window.speechSynthesis, Utterance: window.SpeechSynthesisUtterance, setTimer, clearTimer, announce: t => { $('announcer').textContent = t; } });
const scan = ScanCore.createScanner({ prefs, now: () => performance.now(), setTimer, clearTimer, speak: talk, say: t => talk(t), render: highlight, isHidden: () => document.hidden });
// The music and the hall go quiet under the reading voice.
let lines = 0, offlineScreenBase = null;
function talk(t, done) { const line = ++lines; sound.duck(voice.enabled); speech.speak(t, () => { if (line === lines) sound.duck(false); refreshOfflineNotice(); if (done) done(); }); }
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const bridge = HubBridge.createBridge(window, prefs, voice, { onSettings() { scan.prefsChanged({ fromHub: true }); help(); }, onDisplay: show });
function show(d) { display = d || {}; document.body.classList.toggle('large', !!d.largeText); document.body.classList.toggle('contrast', !!d.highContrast); document.documentElement.style.setProperty('--hi', { yellow: '#ffd83d', cyan: '#5fe9ff', white: '#ffffff', pink: '#ff9ed2' }[d.highlight] || '#ffd83d'); stage?.still(calm.matches || !!d.reducedMotion); }
const keep = () => store.write('prefs', { scan: prefs, voice, sound: loud, learnt });

function highlight(st) {
  const on = st.items[st.index]; $('menu').querySelectorAll('button').forEach(b => b.classList.toggle('sel', !!on && b.dataset.id === on.id));
  const c = on && now.choices.find(c => c.id === on.id); $('sheet').querySelectorAll('tr').forEach(r => r.classList.toggle('sel', !!c?.seat && +r.dataset.seat === c.seat)); $('tags').querySelectorAll('b').forEach(b => b.classList.toggle('sel', !!c && c.seat !== undefined && +b.dataset.seat === c.seat));
  const deck = now.hand || [], voting = ui === 'play' && !session.sub && session.moot.g.phase === 'vote' && session.page === null;
  stage?.preview({ seat: c?.seat || 0, lift: c?.card === undefined ? null : deck.lastIndexOf(c.card), mine: voting && c && ['yes', 'no'].includes(c.id) ? c.id === 'yes' : undefined });
  help(st);
}
function help(st = scan.state) { refreshOfflineNotice(); $('help').textContent = touch ? 'Tap what you want.' : prefs.mode !== 'auto' ? 'Next switch moves. Select switch chooses. Hold Next switch to go back.' : st.parked ? 'Parked. Press your switch to start.' : st.braked ? 'Paused. Next switch: carry on. Select switch: choose.' : 'Wait for the highlight, then press your switch.'; }

const PAGES = [
  RULES.sides, RULES.laws,
  ['How it works', 'Each round one goblin is Speaker and picks a Steward. Everyone votes. If they get in, the Speaker draws three laws, throws one away, and the Steward puts up one of the other two.'],
  ['The pile', 'It holds 6 Hearth laws and 11 Thorn, so an honest pair can be forced to put up a Thorn law. Only those two see the hand, and either may lie about it.'],
  RULES.powers,
  ['Asking questions', 'You have two questions a round. Ask who a goblin suspects, then what would change their mind. Check their notebook page. If the test is met, ask them again. A changed vote alone is not proof of a lie.'],
  ['Credits', 'Adapted from Secret Hitler by Mike Boxleiter, Tommy Maranges and Mac Schubert (secrethitler.com), who did not make or endorse this version. Free under the Creative Commons BY-NC-SA 4.0 licence. Goblin models by Polyy.ai.'],
];
let after = 'title'; // where the story leads
function screens() {
  const go = (id, label, to, note) => ({ id, label, note, run: () => { ui = to; draw(); } }), start = role => () => { session = new Session({ seed: crypto.getRandomValues(new Uint32Array(1))[0], role, runId: Array.from(crypto.getRandomValues(new Uint32Array(4)), x => x.toString(16).padStart(8, '0')).join('') }); ui = 'play'; learnt = true; keep(); save(); draw(); }, lesson = { id: 'learn', label: 'Guided first moot', note: learnt ? 'Three rounds, with help' : 'The story, then three rounds with help', run() { if (!learnt && ui === 'title') { after = 'learn'; ui = 'tale0'; } else { session = new Lesson(); ui = 'play'; } draw(); } }, story = { id: 'story', label: 'The story', note: 'What happened here', run() { after = 'title'; ui = 'tale0'; draw(); } };
  if (ui === 'title') { const kept = store.read('run'), old = kept?.v === 2 ? kept : null; return { title: 'Thornmoot', text: 'Six goblins run the town. One of them is the tyrant it buried, wearing a borrowed face. There is never a hurry.', choices: [...(old ? [{ id: 'on', label: 'Carry on', run() { try { session = new Session(old); ui = 'play'; } catch { store.remove('run'); } draw(); } }] : []), ...(learnt || old ? [go('new', 'New moot', 'new'), lesson] : [lesson, go('new', 'New moot', 'new')]), story, go('how', 'How to play', 'how0'), go('set', 'Settings', 'set'), go('career', 'Career records', 'career'), ...(bridge.embedded ? [{ id: 'exit', label: 'Leave the game', run: () => bridge.exit() }] : [])] }; }
  if (ui === 'career') {
    const rows = standings(store.read('career')), total = rows.reduce((n, r) => n + r.wins + r.losses, 0);
    return { title: 'Career records', text: total ? `${total} completed ${total === 1 ? 'moot' : 'moots'}. Choose a role for its record.` : 'No completed moots recorded yet. Guided and unfinished games do not count.', choices: [...rows.map((r, i) => go('r' + i, r.name, 'career' + i, `${r.wins} ${r.wins === 1 ? 'win' : 'wins'}, ${r.losses} ${r.losses === 1 ? 'loss' : 'losses'}`)), go('back', 'Back', 'title')] };
  }
  if (/^career[0-2]$/.test(ui)) {
    const r = standings(store.read('career'))[Number(ui.at(-1))];
    return { title: r.name + ' record', text: `Wins: ${r.wins}. Losses: ${r.losses}. Current winning streak: ${r.streak}. Best winning streak: ${r.best}.`, choices: [go('back', 'Back to records', 'career')] };
  }
  if (ui === 'new') return { title: 'Which side?', text: 'Let the draw decide, or choose for yourself.', choices: [{ id: 'any', label: 'Deal me in', note: 'Any side, most often Hearthfolk', run: start(null) }, { id: 'r0', label: 'Hearthfolk', note: 'Find the King', run: start(0) }, { id: 'r1', label: 'The Thornsworn', note: 'Serve him quietly', run: start(1) }, { id: 'r2', label: 'The Briar King', note: 'Seem kind', run: start(2) }, go('back', 'Back', 'title')] };
  if (ui.startsWith('tale')) { const i = +ui.slice(4), [title, text, hall] = TALE[i], on = after === 'learn', out = { ...lesson, id: 'start', label: 'Take your seat', note: 'Three rounds, with help' }; return { title, text, hall, choices: [...(i < TALE.length - 1 ? [go('next' + i, 'Next', 'tale' + (i + 1)), on ? { ...out, id: 'skip', label: 'Skip the story', note: '' } : null] : [on ? out : null]).filter(Boolean), go('back', 'Back to title', 'title')] }; }
  if (ui.startsWith('how')) { const i = +ui.slice(3); return { title: PAGES[i][0], text: PAGES[i][1], choices: [...(i < PAGES.length - 1 ? [go('next' + i, 'Next', 'how' + (i + 1))] : []), go('back', 'Back to title', 'title')] }; }
  if (ui === 'set') { const flip = (id, label, note, f) => ({ id, label, note, run() { f(); keep(); scan.prefsChanged(); draw(true); } }), turn = (l, v) => l[(l.indexOf(v) + 1) % l.length]; return { title: 'Settings', text: '', choices: [flip('mode', prefs.mode === 'auto' ? 'One switch' : 'Two switches', prefs.mode === 'auto' ? 'The highlight moves by itself' : 'Next switch moves, Select switch chooses', () => { prefs.mode = prefs.mode === 'auto' ? 'manual' : 'auto'; }), flip('speed', `Scan speed: ${prefs.interval / 1000} seconds`, '', () => { prefs.interval = turn(ScanCore.INTERVALS, prefs.interval); }), flip('speech', `Speech: ${voice.enabled ? 'on' : 'off'}`, 'Reads everything aloud', () => { voice.enabled = !voice.enabled; }), flip('sound', `Sound: ${loud.on ? 'on' : 'off'}`, loud.on ? 'Choose to mute everything but speech' : 'Everything but speech is muted', () => { loud.on = !loud.on; sound.change(); }), flip('music', `Music: ${WORDS[loud.music]}`, 'Quiet old tunes', () => { loud.music = (loud.music + 1) % 4; sound.change(); }), flip('fx', `Voices and table: ${WORDS[loud.fx]}`, 'Mutters, votes and the fire', () => { loud.fx = (loud.fx + 1) % 4; sound.change(); if (loud.fx) sound.play('nail'); }), ...(session && back === 'play' ? [{ id: 'quit', label: 'Stop for now', note: 'Carry on later from the title', run() { ui = back = 'title'; draw(); } }] : []), session && back === 'play' ? { id: 'back', label: 'Back to the moot', run() { ui = 'play'; back = 'title'; draw(); } } : go('back', 'Back', 'title')] }; }
  const s = session.screen(); return { ...s, choices: s.choices.map(c => ({ ...c, run() { if (c.ui === 'set') { back = 'play'; ui = 'set'; } else if (c.ui) { if (session.lesson) { learnt = true; keep(); } else store.remove('run'); ui = c.ui; } else if (c.move) { session.move(c.move); save(); } else session.sub = c.sub; draw(); } })) };
}
// The notebook's paper, laid over the picture. Speech reads the same things from `say`.
function paper(d) {
  const box = $('sheet'), el = (tag, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; }; box.hidden = !d; box.replaceChildren(); if (!d) return;
  if (d.kind === 'grid') {
    const n = box.clientWidth < 640 ? 7 : 14, from = Math.max(0, d.rounds.length - n), t = el('table'), head = el('tr'); head.append(el('th', 'Round')); for (const r of d.rounds.slice(from)) { const h = el('th', r.n, r.law === null ? '' : r.law ? 'hl' : 'tl'); h.append(el('small', r.law === null ? 'none' : r.law ? 'Hearth' : 'Thorn')); head.append(h); } t.append(head);
    for (const r of d.rows) { const tr = el('tr', '', r.out ? 'out' : ''), name = el('th', r.name); tr.dataset.seat = r.seat; if (r.mark || r.out) name.append(el('small', [r.out ? 'Banished' : '', r.mark].filter(Boolean).join(', '))); tr.append(name); for (const c of r.cells.slice(from)) { const td = el('td', c.v === null ? '' : c.v ? 'Y' : 'N', c.v === false ? 'no' : ''); if (c.job) td.append(el('i', c.job)); if (c.bad) td.append(el('b', '!')); tr.append(td); } t.append(tr); } box.append(t);
  } else { const wrap = el('div', '', 'parts'); for (const [h, l] of d.parts) { const s = el('section'); s.append(el('h2', h), ...l.map(x => el('p', x))); wrap.append(s); } box.append(wrap); }
  let size = 24; do box.style.fontSize = size + 'px'; while ((box.scrollHeight > box.clientHeight || box.scrollWidth > box.clientWidth) && --size > 10);
}
function save() { if (session.lesson) return; if (session.over) { recordCompletion(store, session); store.remove('run'); } else store.write('run', session.save()); }

// Plays what has just happened in order: votes, then the law, then what came of it.
function hear() {
  let at = 0; for (const c of session.cues.splice(0)) { if (c.k === 'votes') { c.votes.forEach((v, i) => { if (v !== null) sound.play(v ? 'yes' : 'no', at + i * .09); }); at += .75; } else { sound.play(c.k, at); at += { gavel: .5, nail: .65, crowd: 1.2, uproar: 1.4, won: 0, lost: 0 }[c.k] ?? .9; } }
  const f = now.focus, a = now.aside; if (f?.talk) sound.mumble(FOLK[f.seat].id, f.mood, voice.enabled ? .3 : mumbleTime(now.said || now.text), at); else if (a) sound.mumble(FOLK[a.seat].id, a.mood, voice.enabled ? .3 : 1, at);
}
function displayedCouncil() {
  if (ui !== 'play') return null;
  const g = session.moot.g;
  return now.review ? { ...now.review, phase: g.phase, roles: g.roles } : g;
}
// Only title and Settings get the offline capability note; do not replace a
// goblin's words or add a scan stop. A failed/missing local voice releases
// the scanner and the original saved voice remains unchanged.
function offlineText() {
  const notice = speech.offlineNotice();
  return [offlineScreenBase, notice ? notice + '. Text remains available.' + (ui === 'set' ? ' Your saved voice is unchanged.' : '') : ''].filter(Boolean).join(' ');
}
function refreshOfflineNotice() {
  if (offlineScreenBase === null || !now) return;
  const text = offlineText();
  if (text !== now.text) {
    now.text = text; $('text').textContent = text;
    document.body.classList.toggle('plain', !text && !now.tip); fit();
  }
}
window.speechSynthesis?.addEventListener?.('voiceschanged', refreshOfflineNotice);
addEventListener('online', refreshOfflineNotice); addEventListener('offline', refreshOfflineNotice);
function draw(same = false) {
  now = screens(); offlineScreenBase = ui === 'title' || ui === 'set' ? now.text : null; if (offlineScreenBase !== null) now.text = offlineText(); const play = ui === 'play', g = displayedCouncil(); document.title = now.title === 'Thornmoot' ? 'Thornmoot' : `${now.title} - Thornmoot`;
  $('title').textContent = now.title; words(now); if (now.tip) { const t = document.createElement('span'); t.className = 'tip'; t.textContent = now.tip; $('text').append(t); } $('text').scrollTop = 0;
  const pips = (n, of, cls, word, dash = () => false) => `<span class="${cls}">${svg({ h: 'fire', t: 'crown', u: 'torch' }[cls])}<b>${word} ${n} of ${of}</b> <em>${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}${dash(i) ? ' power' : ''}"></i>`).join('')}</em></span>`;
  $('board').innerHTML = (now.part ? `<span class="l">Lesson ${now.part} of ${PARTS}</span>` : '') + (g ? pips(g.H, 5, 'h', 'Hearth') + pips(g.T, 6, 't', 'Thorn', i => i >= 2) + pips(g.unrest, 3, 'u', 'Unrest') : '');
  const f = now.focus; stage?.set({ focus: f ? f.seat : null, mood: f?.mood, look: f?.look, talk: !!f?.talk, pair: now.pair || null, aside: now.aside, alive: g?.alive, world: world = g ? session.tableau() : { H: 0, T: 0, unrest: 0, alive: Array(6).fill(true), bare: ui === 'title', ...now.hall } });
  const menu = $('menu'); menu.replaceChildren(...now.choices.map(c => { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = c.id; b.className = TOOLS.has(c.id) ? 'tool' : ''; const l = document.createElement('span'); l.textContent = c.label; b.append(l); if (c.note) { const s = document.createElement('small'); s.textContent = c.note; b.append(' ', s); } const p = sign(c); if (p) { b.insertAdjacentHTML('beforeend', p); b.lastChild.classList.add('sign'); } b.onclick = e => { if (e.detail) { touch = true; sound.tap(); c.run(); } }; return b; }));
  const on = { reading: !!now.sheet, logo: ui === 'title', face: !!f && !now.sheet, talking: !!now.said, plain: !now.text && !now.tip }; for (const k in on) document.body.classList.toggle(k, on[k]); fit(); paper(now.sheet); tags(g, f); // once the choices have set the picture's height
  const items = now.choices.map(c => ({ id: c.id, label: c.label, speak: c.note ? `${c.label}. ${c.note}` : c.label, activate() { sound.tap(); c.run(); } }));
  window.thornmoot = { get sound() { return sound.state; } }; // for tools/check-browser.cjs
  if (same) scan.update(items); else scan.open(items, { say: [now.title + '.', now.text, now.say, now.tip].filter(Boolean).join(' ') });
  clearTimeout(draw.quiet); if (f?.talk) draw.quiet = setTimeout(() => stage?.hush(), voice.enabled ? 900 + (now.said || now.text).length * 55 : mumbleTime(now.said || now.text) * 1000);
  sound.mood(!play || g.T < 3 ? (play ? 'moot' : ui === 'set' && back === 'play' ? sound.state.mood : 'title') : 'danger', g ? g.H : 0); if (!same) sound.fresh(); if (play && !same) hear();
}
// What was asked, then the goblin's own words in the balloon.
function words(n) {
  const box = $('text'); box.textContent = ''; const i = n.said ? n.text.lastIndexOf(n.said) : -1; if (i < 0) { box.textContent = n.text; return; }
  const put = (c, t) => { const s = document.createElement('span'); s.className = c; s.textContent = t; box.append(s); }, asked = n.text.slice(0, i).replace(/(\s*\w+: )?"$/, '').trim(); if (asked) { put('asked', asked); box.append(' '); } put('said', n.said);
}
// How much of the window's edges the words and plaques cover, for the camera: top, right, bottom, left.
const tallNow = () => innerWidth / innerHeight < .72;
function edges() {
  const top = i => $(i).getBoundingClientRect().top, head = document.querySelector('header').getBoundingClientRect().bottom, side = !tallNow() && document.body.classList.contains('face');
  return [ui === 'title' ? head * .72 : tallNow() ? head : 0, side ? innerWidth * .46 : 0, innerHeight - (side || !now.text && !now.tip ? top('menu') : top('words')), 0];
}
function fit() { document.body.classList.toggle('tall', tallNow()); stage?.frame(edges(), tallNow()); }
function tags(g, f) {
  $('tags').replaceChildren(...(!stage || !g || f || now.hand || now.sheet ? [] : FOLK.flatMap((p, i) => { if (!g.alive[i] || (!i && typeof world.votes?.[0] !== 'boolean')) return []; const b = document.createElement('b'), job = g.phase === 'over' ? ['', 'Thornsworn', 'Briar King'][g.roles[i]] : world.speaker === i ? 'Speaker' : world.steward === i ? 'Steward' : ''; b.dataset.seat = i; const [x, y] = stage.at(i); b.style.left = x * 100 + '%'; b.style.top = y * 100 + '%'; b.textContent = p.name; if (job) { const s = document.createElement('small'); s.textContent = job; b.append(s); } return [b]; })));
  const end = innerHeight - edges()[2] - 6; for (const b of $('tags').children) { const over = b.getBoundingClientRect().bottom - end; if (over > 0) b.style.top = b.offsetTop - over + 'px'; } // a shallow picture still shows whole names
}
const again = new ResizeObserver(() => { if (now) { fit(); tags(displayedCouncil(), now.focus); } }); for (const i of ['view', 'words', 'menu']) again.observe($(i));
new ResizeObserver(() => now?.sheet && paper(now.sheet)).observe($('sheet'));
addEventListener('keydown', e => { if (e.ctrlKey || e.altKey || e.metaKey) return; sound.wake(); if (scan.keyDown(e.code, e.repeat)) { touch = false; e.preventDefault(); } });
addEventListener('keyup', e => { if (scan.keyUp(e.code)) e.preventDefault(); });
addEventListener('blur', () => scan.clearKeys()); document.addEventListener('visibilitychange', () => { scan.visibility(); sound.hidden(document.hidden); }); addEventListener('pointerup', () => sound.wake());
bridge.start(); show(bridge.display); draw();
const faces = FOLK.slice(1).map(f => { const i = new Image(); i.src = `assets/faces/${f.id}.webp`; return i; }); // fetched before a plaque needs them
(async () => { await Promise.all(['40px Flavors', '700 32px Reading'].map(f => document.fonts.load(f))).catch(() => {}); /* the boards are painted with it */ const { openStage } = await import('./stage.mjs'); /* the menu never waits for the picture */ stage = openStage($('view')); fit(); stage.ready(); show(display); draw(true); await stage.loaded; document.body.dataset.ready = '1'; })().catch(e => { console.error(e); document.body.dataset.ready = 'plain'; }); // the game plays on without a picture
