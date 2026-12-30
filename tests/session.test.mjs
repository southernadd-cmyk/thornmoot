import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Session, QUESTIONS } from '../js/session.mjs'; import { makeRng } from '../js/rules.mjs';
// Presses choices at random, including every submenu, until the game ends.
function wander(seed, role) {
  const s = new Session({ seed, role }), rng = makeRng(seed + 99); let n = 0; const titles = new Set();
  while (!s.over) { const x = s.screen(); assert.ok(x, 'a screen for ' + s.moot.g.phase); titles.add(x.title.replace(/^\w+ (answers|is)/, '$1'));
    assert.ok(x.choices.length >= 1 && x.choices.length <= 8, `${x.title}: ${x.choices.length} choices`); assert.equal(new Set(x.choices.map(c => c.id)).size, x.choices.length, x.title);
    for (const t of [x.text, ...x.choices.map(c => c.label)]) assert.doesNotMatch(t, /undefined|null|NaN|\{|\}|(?<!\.)\.\.(?!\.)|  /, `${x.title}: ${t}`);
    assert.ok(s.asked <= QUESTIONS); const c = x.choices[Math.floor(rng() * x.choices.length)]; if (c.move) s.move(c.move); else s.sub = c.sub; if (++n > 5000) assert.fail('endless'); }
  assert.match(s.screen().text, /The Briar King: .+ The Thornsworn: /); return { s, titles };
}
test('random play in every role always reaches an ending with sound words', () => { const seen = new Set(); for (let i = 0; i < 36; i++) wander(i, i % 3).titles.forEach(t => seen.add(t)); for (const t of ['Three laws', 'Two laws', 'What did you draw?', 'What were you handed?', 'Banish someone', 'The next three laws', 'The record']) assert.ok(seen.has(t), t); });
test('a saved game replays to exactly the same place', () => { const { s } = wander(5, 0), half = s.moves.slice(0, s.moves.length >> 1), a = new Session({ seed: 5, role: 0, moves: half }), b = new Session(JSON.parse(JSON.stringify(a.save()))); assert.deepEqual(b.screen().text, a.screen().text); assert.deepEqual(b.moot.log, a.moot.log); });

test('sounds are queued as things happen, and a carried-on game does not repeat them', () => {
  const s = new Session({ seed: 11, role: 0 }), heard = new Set();
  for (let i = 0; !s.over && i < 400; i++) { const c = s.screen().choices.find(c => c.move); if (c) s.move(c.move); else { s.sub = null; } for (const x of s.cues.splice(0)) heard.add(x.k); }
  assert.ok(s.over); for (const k of ['gavel', 'votes', 'nail']) assert.ok(heard.has(k), k); assert.ok(heard.has('won') !== heard.has('lost'));
  assert.equal(new Session(s.save()).cues.length, 0);
});
