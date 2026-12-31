import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../js/session.mjs';
import { debrief } from '../js/debrief.mjs';

test('a live game cannot expose a debrief, even with a review subpage requested', () => {
  const s = new Session({ seed: 12 });
  assert.deepEqual(debrief({ g: { phase: 'vote' }, get log() { throw Error('private log read'); } }, {}), []);
  s.sub = { k: 'review', index: 0 };
  assert.equal(s.screen().title, 'You are ' + ['Hearthfolk', 'the Thornsworn', 'the Briar King'][s.moot.g.roles[0]]);
  assert.equal(s.tableau().hand, null);
});

test('review is optional and read-only across roles, with the matching round on the table', () => {
  for (let seed = 0; seed < 12; seed++) {
    const s = new Session({ seed, role: seed % 3 });
    s.move({ k: 'mark', t: 2, m: 'king' });
    s.sub = null;
    while (!s.over) {
      const screen = s.screen();
      assert.ok(!screen.choices.some(c => c.id === 'review'));
      s.move(screen.choices.find(c => c.move).move);
    }
    const result = s.screen(), pages = debrief(s.moot, s.marks);
    assert.equal(result.choices[0].id, 'again');
    assert.equal(new Set(pages.map(p => p.r.round)).size, 3);
    const snapshot = () => JSON.stringify([s.save(), s.moot.log, s.moot.g, s.marks, s.cues]);
    const before = snapshot();
    const choose = id => { s.sub = s.screen().choices.find(c => c.id === id).sub; };
    choose('review');
    for (const [i, p] of pages.entries()) {
      if (i) choose('next');
      const screen = s.screen();
      assert.equal(screen.text, p.text);
      assert.doesNotMatch(screen.text, /undefined|null|NaN/);
      assert.deepEqual(s.tableau().votes, s.moot.log.find(e => e.type === 'vote' && e.round === p.r.round).votes);
      assert.deepEqual(s.tableau().hand, screen.hand);
      const laws = s.moot.log.filter(e => ['enact','chaos'].includes(e.type) && e.round <= p.r.round);
      assert.equal(screen.review.H, laws.filter(e => e.card === 1).length);
      assert.equal(screen.review.T, laws.filter(e => e.card === 0).length);
      assert.deepEqual(screen.review.alive, p.r.votes.map(v => v !== null));
      if (!i) assert.equal(screen.review.unrest, s.moot.g.unrest);
    }
    assert.match(s.screen().text, /Maybe the King/);
    choose('previous'); choose('back');
    assert.deepEqual(s.screen(), result);
    assert.equal(snapshot(), before);
  }
});

const vote = round => ({ type:'vote', round, s:1, c:2, passed:true, votes:[true,true,true,true,false,false] });
function review(events, why = 'laws') {
  return debrief({ g:{ phase:'over', why, roles:[0,0,0,1,2,0], T:4, winner:'hearth' },
    log:[vote(1), vote(2), ...events, vote(3), {type:'chaos',card:1}] }, {});
}
test('refusal, false reports and true but conflicting counts remain distinct', () => {
  const deal = [{type:'drew',d:1,to:1},{type:'got',p:0,to:2},{type:'enact',card:0}];
  const reports = (d, r) => review([...deal,{type:'claimS',d},{type:'claimR',r}])[1];
  assert.match(reports(1,0).text,/Both counts were true/);
  assert.match(reports(0,0).text,/claimed 0 Hearth but drew 1/);
  assert.deepEqual(reports(0,0).hand,[1,0,0]);
  assert.match(reports(null,1).text,/reported 1 Hearth but received 0/);
  assert.deepEqual(reports(null,1).hand,[0,0]);
  assert.doesNotMatch(reports(null,null).text,/claimed|reported/);
  assert.match(review(deal)[0].text,/crowd/);
  assert.match(review(deal)[2].text,/blocked the pair/);
});
