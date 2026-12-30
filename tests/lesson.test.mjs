import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Lesson, SEED, PARTS } from '../js/lesson.mjs'; import { makeRng } from '../js/rules.mjs'; import { wrong, branches, act } from '../tools/find-lesson.mjs';
const KINDS = /undefined|null|NaN|\{|\}|  /;
function look(s) { const x = s.screen(); assert.ok(x.tip || s.page === 'deal', `a tip on ${x.title}`); assert.ok(x.part >= 1 && x.part <= PARTS); assert.ok(x.choices.length >= 2 && x.choices.length <= 6, x.title); assert.equal(new Set(x.choices.map(c => c.id)).size, x.choices.length); for (const t of [x.text, x.tip || '', ...x.choices.map(c => c.label)]) assert.doesNotMatch(t, KINDS); return x; }
test('the lesson deal still has one Thorn liar and a kind second hand', () => { assert.equal(wrong(SEED, true), null); assert.equal(wrong(SEED, false), null); });
test('whatever is asked, chosen and voted, the lesson reaches its last page with the liar back', () => {
  let n = 0; assert.ok(branches(SEED, s => {
    if (s.moot.g.phase !== 'discard') return false; n++; look(s); s.move(act({ type: 'discard', card: n % 4 ? 0 : 1 })); const c = look(s).choices.filter(c => c.move); s.move(c[n % c.length].move); look(s); s.sub = { k: 'book' }; look(s); s.sub = null; assert.ok(look(s).choices.some(c => c.id === 'go')); s.move({ k: 'go' });
    look(s); assert.ok([s.moot.g.speaker, s.moot.g.steward].includes(s.truth().liars[0])); s.move({ k: 'vote', v: n % 2 > 0 }); look(s); assert.equal(s.moot.g.round, 4); s.move({ k: 'go' }); assert.match(look(s).text, /is the Briar King, and .+ was helping .+ lied about it\.$/);
  }) !== false); assert.ok(n > 300);
});
test('pressing choices at random through every lesson screen never gets stuck', () => {
  for (let i = 0; i < 40; i++) { const s = new Lesson(), rng = makeRng(i); let n = 0; while (s.page !== 'final') { const c = look(s).choices.filter(c => c.id !== 'leave'), x = c[Math.floor(rng() * c.length)]; if (x.move) s.move(x.move); else s.sub = x.sub; assert.ok(++n < 200, 'stuck at ' + s.screen().title); } }
});
