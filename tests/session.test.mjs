import { powerAt } from '../js/rules.mjs';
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
test('random play in every role always reaches an ending with sound words', () => { const seen = new Set(); for (let i = 0; i < 64; i++) wander(i, i % 3).titles.forEach(t => seen.add(t)); for (const t of ['Three laws', 'Two laws', 'What did you draw?', 'What were you handed?', 'Banish someone', 'The next three laws', 'Your notebook', 'Round by round']) assert.ok(seen.has(t), t); });
test('a saved game replays to exactly the same place', () => { const { s } = wander(5, 0), half = s.moves.slice(0, s.moves.length >> 1), a = new Session({ seed: 5, role: 0, moves: half }), b = new Session(JSON.parse(JSON.stringify(a.save()))); assert.deepEqual(b.screen().text, a.screen().text); assert.deepEqual(b.moot.log, a.moot.log); });

test('sounds are queued as things happen, and a carried-on game does not repeat them', () => {
  const s = new Session({ seed: 11, role: 0 }), heard = new Set();
  for (let i = 0; !s.over && i < 400; i++) { const c = s.screen().choices.find(c => c.move); if (c) s.move(c.move); else { s.sub = null; } for (const x of s.cues.splice(0)) heard.add(x.k); }
  assert.ok(s.over); for (const k of ['gavel', 'votes', 'nail']) assert.ok(heard.has(k), k); assert.ok(heard.has('won') !== heard.has('lost'));
  assert.equal(new Session(s.save()).cues.length, 0);
});
test('each new law is explained, with the power it really brings', () => {
  const seen = new Set();
  for (let seed = 0; seed < 60; seed++) { const s = new Session({ seed, role: 0 }), g = s.moot.g, say = s.score.bind(s); s.score = (card, x) => { const t = say(card, x), power = !g.winner && !card && x !== undefined ? powerAt(g.T) : null; assert.equal(/look at the next three/.test(t), power === 'peek'); assert.equal(/banish someone/.test(t), power === 'banish'); assert.equal(/burn both/.test(t), !g.winner && !card && g.T === 5); seen.add(power); return t; };
    const rng = makeRng(seed); for (let n = 0; !s.over && n < 500; n++) { const c = s.screen().choices.filter(c => c.move && !['ask', 'say'].includes(c.move.k)); s.move(c[Math.floor(rng() * c.length)].move); } }
  assert.deepEqual([...seen].map(String).sort(), ['banish', 'null', 'peek']);
});

test('the vote names the player as yourself', () => {
  const asked = new Set();
  for (let seed = 1; seed < 40 && asked.size < 2; seed++) {
    const s = new Session({ seed, role: 0 });
    for (let n = 0; n < 200 && !s.over && asked.size < 2; n++) {
      const x = s.screen(), c = x.choices[0];
      if (/Do you vote/.test(x.text)) { const you = /chooses you as Steward/.test(x.text); asked.add(you); assert.match(x.text, you ? /vote yourself in\?/ : /vote them in\?/); }
      if (c.move) s.move(c.move); else s.sub = c.sub;
    }
  }
  assert.equal(asked.size, 2);
});
