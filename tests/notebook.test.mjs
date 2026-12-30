import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Session } from '../js/session.mjs'; import { makeRng } from '../js/rules.mjs'; import { conflicts, grid, page, clashOf, MARKS } from '../js/notebook.mjs'; import { questions, answer } from '../js/talk.mjs'; import { Moot } from '../js/moot.mjs';
function* games(n) { for (let seed = 0; seed < n; seed++) { const s = new Session({ seed, role: seed % 3 }), rng = makeRng(seed + 5); for (let k = 0; !s.over && k < 700; k++) { const c = s.screen().choices, x = c[Math.floor(rng() * c.length)]; if (x.move) s.move(x.move); else s.sub = x.sub ?? null; if (k % 25 === 0) yield s; } yield s; } }
test('the notebook matches what happened, and reads cleanly', () => {
  let found = 0, kinds = new Set();
  for (const s of games(30)) { const m = s.moot, g = grid(m, s.marks), votes = m.log.filter(e => e.type === 'vote'); assert.equal(g.rounds.length, votes.length);
    g.rows.forEach((r, i) => r.cells.forEach((c, k) => { assert.equal(c.v, votes[k].votes[i]); const x = m.sittings.find(x => x.round === g.rounds[k].n); assert.equal(c.bad, !!x && clashOf(x) && [x.s, x.c].includes(i)); }));
    for (let t = 1; t < 6; t++) { const all = page(m, t, s.marks).parts.flat(2).join(' '); assert.doesNotMatch(all, /undefined|null|NaN|You (was|says|has)|you says/, all); for (const c of conflicts(m, t)) { found++; kinds.add(c.text.split(' ')[0]); } } }
  assert.ok(found > 50); for (const k of ['Changed', 'Suspected', 'Said', 'Saw']) assert.ok(kinds.has(k), 'never found: ' + k);
});
test('the notebook knows nothing secret: swapping hidden roles changes no page', () => {
  for (const s of games(6)) { const m = s.moot, read = () => JSON.stringify([grid(m, {}), [1, 2, 3, 4, 5].map(t => page(m, t, {}))]), a = read(), keep = m.g.roles; m.g.roles = [...keep].reverse(); assert.equal(read(), a); m.g.roles = keep; }
});
test('marks are kept with the game and shown where goblins are chosen', () => {
  const s = new Session({ seed: 4, role: 0 }); s.move({ k: 'mark', t: 2, m: 'king' }); assert.match(s.where(2), /Maybe the King/); assert.equal(new Session(s.save()).marks[2], 'king'); assert.equal(Object.keys(MARKS).length, 5);
});
test('every answer comes with a plain note', () => {
  let n = 0; for (const s of games(20)) { if (s.over) continue; const m = s.moot; for (let t = 1; t < 6; t++) if (m.g.alive[t]) for (const q of questions(m, t)) { if (q.id === 'about') q.x = q.who.find(i => m.g.alive[i]); const a = answer(m, t, q); assert.ok(a.note && a.note.length < 230, q.id + a.note); assert.doesNotMatch(a.note + a.text, /undefined|null|NaN/, a.note); n++; } } assert.ok(n > 300);
});
