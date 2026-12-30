import { test } from 'node:test'; import assert from 'node:assert/strict';
import { VOICE } from '../js/voice.mjs'; import { FOLK } from '../js/folk.mjs'; import { Session } from '../js/session.mjs'; import { Moot } from '../js/moot.mjs'; import { makeRng } from '../js/rules.mjs'; import { questions, answer, reply, fill } from '../js/talk.mjs';
const BITS = ['x', 'they', 'them', 'their', 'why', 'n', 's', 'c', 'vote'];
test('every goblin has every kind of line, with only known blanks', () => { const kinds = Object.keys(VOICE.quill).sort(); for (const f of FOLK.slice(1)) { assert.deepEqual(Object.keys(VOICE[f.id]).sort(), kinds); for (const l of Object.values(VOICE[f.id]).flat()) for (const [, b] of l.matchAll(/\{(\w+)\}/g)) assert.ok(BITS.includes(b.toLowerCase()), l); } });
test('lines about the player read properly', () => { assert.equal(fill('{X} was the driest seat. {why}.', 3, { x: 0, why: 'you voted yes' }), 'You were the driest seat. You voted yes.'); assert.equal(fill('{X}\'s all right.', 2, { x: 0 }), 'You\'re all right.'); });
const seen = { q: new Set(), ch: new Set(), how: new Set(), text: new Map() };
test('across many games every question is asked both ways, in clean words', () => {
  for (let seed = 0; seed < 45; seed++) {
    const s = new Session({ seed, role: seed % 4 ? 0 : 1 + seed % 2 }), rng = makeRng(seed + 7); let n = 0;
    while (!s.over && n++ < 900) {
      const x = s.screen(), all = `${x.title} ${x.text} ${x.choices.map(c => c.label + ' ' + (c.note || '')).join(' ')}`; assert.doesNotMatch(all, /undefined|null|NaN|\{|\}|\bYou (was|has|is|says)\b|\b[Yy]ou's\b|\bme (voted|sat|chose)\b|[.!?]\.(?!\.)(?<!\.\.\.)|\s,/, all); assert.ok(x.choices.length <= 8 && x.text.length < 620, x.title + x.text.length);
      const ask = x.choices.find(c => c.id === 'ask'), c = ask && rng() < .8 ? ask : x.choices[Math.floor(rng() * x.choices.length)]; if (c.move) { if (c.move.k === 'ask') seen.q.add(c.move.q); if (c.move.k === 'reply') seen.ch.add(s.query.kind); s.move(c.move); if (c.move.k === 'reply') seen.how.add(s.took.how); } else s.sub = c.sub;
    }
  }
  for (const k of ['again', 'vote', 'least', 'most', 'about', 'me', 'king', 'blame', 'picked', 'toBanish', 'banished', 'clash', 'pile', 'contra', 'changed', 'broke']) assert.ok(seen.q.has(k), 'never asked: ' + k);
  for (const k of ['clash', 'vote', 'least', 'again', 'contra', 'king']) assert.ok(seen.ch.has(k), 'player never asked: ' + k); assert.deepEqual([...seen.how].sort(), ['dodge', 'good', 'odd', 'slip']);
});
test('changing your number or refusing to answer costs trust; a straight answer earns some', () => {
  const after = id => { const m = new Moot({ seed: 3 }), before = m.table.pub.suspicion().thorn[0], ch = { kind: 'again', seat: 2, n: 1, options: [{ id: 'n1', label: 'One', n: 1 }, { id: 'n2', label: 'Two', n: 2 }, { id: 'none', label: 'Say nothing' }] }; const r = reply(m, ch, id); m.tell(r.events, m.view); return m.table.pub.suspicion().thorn[0] - before; };
  assert.ok(after('n1') < 0); assert.ok(after('none') > 0); assert.ok(after('n2') > after('none'));
});
test('a goblin does not repeat a line until it has used the others', () => { const m = new Moot({ seed: 8 }), got = Array.from({ length: 2 }, () => answer(m, 1, { id: 'king' }).text); assert.notEqual(got[0], got[1]); });
