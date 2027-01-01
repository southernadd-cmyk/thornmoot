import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { Session } from '../js/session.mjs';
import { Lesson } from '../js/lesson.mjs';
import { career, recordCompletion, standings } from '../js/career.mjs';

const context = { module: { exports: {} } };
runInNewContext(readFileSync(new URL('../js/store.js', import.meta.url), 'utf8'), context);
const { createStore } = context.module.exports;
function stores() {
  const storage = new Map(), browser = {
    getItem: k => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, v),
    removeItem: k => storage.delete(k),
  };
  return { a: createStore({ mode: 'profile', id:'a'.repeat(32) }, browser),
    b: createStore({ mode: 'profile', id:'b'.repeat(32) }, browser),
    standalone: createStore({ mode:'standalone' }, browser), invalid: createStore({ mode:'invalid' }, browser), storage };
}
function finish(s) {
  for (let i = 0; !s.over && i < 400; i++) s.move(s.screen().choices.find(c => c.move).move);
  assert.ok(s.over);
  return s;
}
test('only completed real games count, including the actual random-deal role, exactly once after resume', () => {
  const { a } = stores(), s = new Session({ seed: 2, role: null, runId: '9'.repeat(32) });
  assert.equal(recordCompletion(a, s), false);
  assert.equal(recordCompletion(a, new Lesson()), false);
  assert.equal(a.read('career'), null);
  for (let i = 0; i < 4; i++) s.move(s.screen().choices.find(c => c.move).move);
  const saved = JSON.parse(JSON.stringify(s.save())), resumed = finish(new Session(saved));
  assert.equal(resumed.runId, s.runId);
  assert.equal(recordCompletion(a, resumed), true);
  assert.equal(recordCompletion(a, new Session(resumed.save())), true);
  const g = resumed.moot.g, r = g.roles[0], won = (r > 0) === (g.winner === 'thorn');
  assert.deepEqual(career(a.read('career')).games, [{ id: s.runId, role: r, won }]);
  const row = standings(a.read('career'))[r];
  assert.equal(row.wins, Number(won));
  assert.equal(row.losses, Number(!won));
  assert.equal(row.best, Number(won));
  // The same random seed in a genuinely new full game is a different career entry.
  assert.equal(recordCompletion(a, finish(new Session({ seed: 2, role: null, runId: '8'.repeat(32) }))), true);
  assert.equal(career(a.read('career')).games.length, 2);
});
test('per-role streaks, wins, losses and best streaks ignore other roles and reject bad or duplicate records', () => {
  const games = [[0,true],[1,false],[0,true],[2,true],[0,false],[2,true],[0,true],[1,true],[0,true],[0,true],[1,false]].map(([role,won],i) => ({ id: String(i), role, won }));
  const raw = { v: 1, games: [...games, games[0], null, { id:'wrong', role:3, won:true }, { id:'wrong2',role:0,won:'true' }] };
  assert.deepEqual(standings(raw), [
    { name:'Hearthfolk', wins:5, losses:1, streak:3, best:3 },
    { name:'Thornsworn', wins:1, losses:2, streak:0, best:1 },
    { name:'Briar King', wins:2, losses:0, streak:2, best:2 },
  ]);
});
test('older saves remain readable, profile/standalone records are isolated and invalid launches cannot write', () => {
  const { a,b,standalone,invalid,storage } = stores();
  const s = finish(new Session({ seed: 7, role: 2 }));
  assert.equal(s.save().runId, undefined);
  const saved = new Session(JSON.parse(JSON.stringify(s.save())));
  assert.equal(recordCompletion(a, saved), true);
  assert.equal(recordCompletion(a, saved), true);
  assert.equal(career(a.read('career')).games.length, 1);
  assert.equal(b.read('career'), null);
  assert.equal(standalone.read('career'), null);
  assert.equal(recordCompletion(invalid, saved), false);
  assert.equal(invalid.read('career'), null);
  assert.equal(recordCompletion(b, saved), true);
  assert.equal(recordCompletion(standalone, saved), true);
  assert.deepEqual([...storage.keys()].sort(), [
    'switch-hub-save-v1:' + 'a'.repeat(32) + ':thornmoot:career',
    'switch-hub-save-v1:' + 'b'.repeat(32) + ':thornmoot:career',
    'thornmoot-career',
  ]);
});
