import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Moot } from '../js/moot.mjs';
import { Session, QUESTIONS } from '../js/session.mjs';
import { questions, answer, reason, challenge, reply } from '../js/talk.mjs';
import { statement, reversals, mismatches } from '../js/record.mjs';
import { conflicts } from '../js/notebook.mjs';
import { choices } from '../js/mind.mjs';

const ask = (m, t, id) => {
  const q = questions(m, t).find(x => x.id === id);
  assert.ok(q, 'missing ' + id);
  const a = answer(m, t, q);
  assert.doesNotMatch(a.text + a.note, /undefined|null|NaN|\{|\}/);
  assert.ok(a.note && a.note.length < 230);
  m.tell(a.events, m.view);
  return a;
};
const say = (m, who, about, against) => {
  statement(m, who, against ? 'least' : 'pick', about);
  m.tell([{ type: 'word', who, about, against }], m.view);
};
const poll = (m, s, c, yes) => {
  m.g.speaker = s;
  m.do({ type: 'nominate', seat: c });
  m.do({ type: 'vote', votes: Array(6).fill(yes) });
};

test('a direct follow-up takes the second question, survives replay and cannot be farmed', () => {
  const s = new Session({ seed: 72 });
  s.move({ k: 'go' });
  s.move({ k: 'ask', t: 1, q: 'least' });
  const press = s.screen().choices.find(c => c.id === 'press');
  assert.equal(press.move.q, 'test');
  s.move(press.move);
  assert.equal(s.asked, QUESTIONS);
  assert.deepEqual(s.screen().choices.map(c => c.id), ['back']);
  const copy = new Session(JSON.parse(JSON.stringify(s.save())));
  assert.deepEqual(copy.moot.said, s.moot.said);
  assert.deepEqual(copy.moot.log, s.moot.log);
  assert.equal(copy.asked, QUESTIONS);
  assert.equal(new Session({ v: 2, seed: 72 }).moot.inquiry, false);
});

test('a goblin can be held to a test only after the predicted event, once', () => {
  const m = new Moot({ seed: 5 });
  say(m, 1, 3, true);
  ask(m, 1, 'test');
  const review = () => questions(m, 1).find(x => x.id === 'revisit');
  assert.ok(!review());
  m.g.round++;
  m.log.push({ type: 'enact', round: 2, s: 2, c: 3, card: 1 });
  m.sittings.push({ round: 2, s: 2, c: 3, card: 1 });
  assert.match(review().text, /Round 2/);
  assert.match(ask(m, 1, 'revisit').note, /Round 1.*Round 2/);
  m.g.round++;
  assert.ok(!review());
});

test('an eligible nomination promise matters, expires when kept, and can be broken', () => {
  const m = new Moot({ seed: 4 });
  m.g.speaker = 1;
  ask(m, 1, 'most');
  const x = m.said.at(-1).about, mind = m.minds[1];
  assert.ok(choices(m.view, 1).includes(x));
  assert.ok(mind.consistency(x, m.view) > 0);
  assert.equal(mind.consistency(1, m.view), 0);
  const y = choices(m.view, 1).find(i => i !== x);
  m.do({ type: 'nominate', seat: y });
  assert.equal(mind.promised, null);
  assert.equal(reversals(m, 1)[0].act.c, y);
  assert.ok(m.log.some(e => e.type === 'doubt' && e.who === 1));
  assert.match(ask(m, 1, 'broke').note, /round 1/);
  const n = new Moot({ seed: 5 });
  statement(n, 1, 'pick', 2, { promise: true });
  n.picks = [{ s: 1, c: 2, could: [2, 3], at: 1, round: 1 }, { s: 1, c: 3, could: [2, 3], at: 2, round: 7 }];
  assert.deepEqual(reversals(n, 1), []);
});

test('no retrospective promises, forced choices or ineligible targets', () => {
  const m = new Moot({ seed: 2 });
  m.g.speaker = 1;
  m.do({ type: 'nominate', seat: 2 });
  statement(m, 1, 'pick', 3, { promise: true });
  statement(m, 1, 'pick', 4);
  m.picks.push({ round: 2, s: 1, c: 5, at: 5, could: [4, 5] });
  assert.deepEqual(reversals(m, 1), []);
  assert.deepEqual(conflicts(m, 1), []);
});

test('a repeated endorsement is not a second independent piece of evidence', () => {
  const m = new Moot({ seed: 9 }), risk = () => m.table.pub.suspicion().thorn[2];
  const first = risk();
  say(m, 0, 2, false);
  const once = risk();
  assert.ok(once < first);
  say(m, 0, 2, false);
  assert.ok(Math.abs(risk() - once) < 1e-10);
  say(m, 0, 2, true);
  assert.ok(risk() > first);
});

test('old votes remain open to challenge, but later events cannot explain them', () => {
  const m = new Moot({ seed: 1 });
  say(m, 1, 3, true);
  poll(m, 2, 3, true);
  const d = m.log.find(e => e.type === 'doubt' && e.who === 1);
  assert.equal(d.kind, 'contra');
  m.g.round++;
  m.minds[1].notes.push({ ev: { type: 'banish', s: 3, x: 4 }, round: 2, delta: [0, 0, 0, .9, 0, 0] });
  assert.doesNotMatch(reason(m, 1, 3, 1, 1) || '', /banished/);
  assert.match(reason(m, 1, 3, 1), /banished/);
  assert.match(ask(m, 1, 'contra').note, /round 1/);
});

test('AI asks about the actual earlier accusation, not one made after the vote', () => {
  const m = new Moot({ seed: 11 });
  say(m, 0, 3, true);
  poll(m, 1, 3, true);
  m.g.round++;
  const ch = challenge(m);
  assert.equal(ch.kind, 'contra');
  assert.equal(ch.x, 3);
  assert.equal(reply(m, ch, 'none').how, 'dodge');
  const n = new Moot({ seed: 11 });
  poll(n, 1, 3, true);
  say(n, 0, 3, true);
  n.g.round++;
  assert.notEqual(challenge(n)?.kind, 'contra');
});

test('a third-party opinion can be biased but cannot use the private draw', () => {
  const m = new Moot({ seed: 9 });
  m.sittings.push({ s: 1, c: 2, round: 1, claimS: 1, claimR: 0, card: 0 });
  m.g.round = 2;
  const menu = () => questions(m, 3).map(q => q.text);
  const before = menu();
  m.g.roles.reverse();
  m.log.push({ type: 'drew', to: 1, d: 3 });
  assert.deepEqual(menu(), before);
  assert.match(ask(m, 3, 'witness').note, /Round 1/);
  assert.equal(m.said.at(-1).kind, 'least');
  m.sittings.push({ s: 1, c: 4, round: 2, claimS: 0, claimR: 0, card: 0 });
  assert.match(ask(m, 1, 'pattern').text, /Round 1:.*Round 2:/);
});

test('a failed vote preserves a peek; crowd laws and accepted vetoes invalidate it', () => {
  const m = new Moot({ seed: 3 });
  m.peeks.push({ round: 1, s: 4, d: 2 });
  m.sittings.push({ round: 3, s: 1, c: 2, card: 0, claimS: 0, claimR: 0 });
  m.log.push({ round: 2, type: 'vote', votes: Array(6).fill(false), passed: false });
  m.g.round = 4;
  assert.equal(mismatches(m).length, 1);
  for (const i of [1, 4]) assert.match(ask(m, i, 'mismatch').note, /1 and 3/);
  for (const event of [{ type: 'veto', agreed: true }, { type: 'chaos' }]) {
    m.log.push({ ...event, round: 2 });
    assert.equal(mismatches(m).length, 0);
    m.log.pop();
  }
});

test('the late-game crown warning and a changed ballot cite only public rounds', () => {
  const m = new Moot({ seed: 5 });
  m.g.T = 3; m.g.round = 5; m.g.phase = 'vote'; m.g.speaker = 2; m.g.steward = 3;
  m.log.push({ type: 'notKing', seat: 3, round: 4 });
  assert.match(ask(m, 1, 'crown').text, /^No\./);
  m.log.push({ type: 'vote', round: 1, s: 5, c: 2, votes: Array(6).fill(false) });
  m.lastVote = { round: 4, s: 4, c: 2, votes: Array(6).fill(true) };
  assert.match(ask(m, 1, 'switch').text, /no in round 1 and yes in round 4/);
});

test('a newer prediction cannot hide an earlier one that came true', () => {
  const m = new Moot({ seed: 43 });
  say(m, 1, 3, true);
  ask(m, 1, 'test');
  m.g.round++;
  say(m, 1, 4, true);
  ask(m, 1, 'test');
  m.g.round++;
  m.log.push({ type: 'enact', round: 3, s: 2, c: 3, card: 1 });
  m.sittings.push({ round: 3, s: 2, c: 3, card: 1 });
  assert.equal(questions(m, 1).find(q => q.id === 'revisit').about, 3);
  ask(m, 1, 'revisit');
  assert.equal(m.said.filter(w => w.reviewed).length, 1);
});

test('rejecting a trusted nominee allows a specific objection to the other seat', () => {
  const m = new Moot({ seed: 12 });
  say(m, 0, 3, false);
  poll(m, 1, 3, false);
  const ch = challenge(m);
  assert.equal(ch.kind, 'defend');
  assert.equal(ch.x, 3);
  assert.equal(ch.options.find(o => o.id === 'pair').x, 1);
  reply(m, ch, 'pair');
  assert.equal(m.said.at(-1).about, 1);
  assert.equal(m.said.at(-1).kind, 'least');
});

test('a yes under crowd pressure has a smaller credibility cost and a real defence', () => {
  const effect = unrest => {
    const m = new Moot({ seed: 11 });
    m.g.unrest = unrest;
    say(m, 0, 3, true);
    poll(m, 1, 3, true);
    m.g.round++;
    const ch = challenge(m);
    assert.equal(ch.kind, 'contra');
    assert.equal(ch.options.some(o => o.id === 'pressure'), unrest === 2);
    if (unrest === 2) assert.equal(reply(m, ch, 'pressure').how, 'good');
    const doubt = m.log.find(e => e.type === 'doubt' && e.who === 0);
    assert.equal(doubt.pressure, unrest === 2);
    const observer = new Moot({ seed: 11 });
    const risk = () => observer.table.pub.suspicion().thorn[0], start = risk();
    observer.tell([doubt], observer.view);
    return risk() - start;
  };
  const normal = effect(0), underPressure = effect(2);
  assert.ok(underPressure > 0 && underPressure < normal);
});
