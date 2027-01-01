// Cross-examination: construct the menu entirely from public information. In
// particular, who gets a question must never depend on what was actually drawn.
import { FOLK } from './folk.mjs';
import { reversals, mismatches } from './record.mjs';
import { clashOf, clashText } from './notebook.mjs';

const who = i => i ? FOLK[i].name : 'you';
const askAbout = i => i ? who(i) : 'me';
const title = i => i ? who(i) : 'You';
const laws = n => n === 1 ? 'one Hearth law' : n + ' Hearth laws';
const voices = {
  quill: ['Put this in the other column.', 'I have no entry that settles it.', 'Count the hands, not the excuses.'],
  bram: ["I'll give you that much.", "I wouldn't stake a loaf on it.", "I've burnt good bread with a bad batch of flour."],
  vesper: ["Here's the snag.", "That's a long crossing on a hunch.", 'A bad haul twice? Check the net.'],
  finch: ['Between us, one thing bothers me.', "I'd keep my hat on for now.", 'Two stains on the same hat.'],
  nettie: ['Wait. There is one thing.', "Ask me tomorrow. No, ask me after the next vote.", "Twice! That's when I start counting."],
};

export function pointed(moot, t, base) {
  const q = base.slice(), v = moot.view;
  const mine = moot.said.filter(x => x.who === t), add = (id, text, bits) => q.unshift({ id, text, ...bits });
  const recent = moot.sittings.filter(s => (s.s === t || s.c === t) && !s.card).slice(-2);
  if (recent.length === 2) add('pattern', 'Two Thorn laws. Forced both times?', { recent });
  const vote = moot.lastVote;
  if (vote && vote.votes[t] != null && ![vote.s, vote.c].includes(t)) {
    const old = moot.log.findLast(e => e.type === 'vote' && e.round < vote.round && e.c === vote.c &&
      e.s !== t && e.votes[t] === !vote.votes[t]);
    if (old) add('switch', `You switched on ${askAbout(vote.c)}. Why?`, { old, vote, about: vote.c });
  }
  if (v.T >= 3 && v.phase === 'vote' && v.steward !== t) {
    add('crown', 'Could this Steward crown the King?', { about: v.steward });
  }
  const clash = moot.sittings.findLast(s => s.s !== t && s.c !== t && clashOf(s));
  if (clash) add('witness', `Round ${clash.round}: whose story fits?`, { sat: clash });
  const mismatch = mismatches(moot).findLast(({ peek, next }) => t === peek.s || t === next.s);
  if (mismatch) add('mismatch', 'Why didn’t the next draw match?', mismatch);

  const turns = reversals(moot, t);
  for (const kind of ['contra', 'broke']) {
    const r = turns.findLast(x => x.kind === kind);
    if (r) add(kind, kind === 'broke' ? `You promised ${askAbout(r.about)}. Why pick ${askAbout(r.act.c)}?` :
      `You suspected ${askAbout(r.about)}. Why back ${r.about ? FOLK[r.about].them : 'me'}?`, { ...r });
  }
  // A promise is stronger than a favourable opinion. Keep a new line of
  // questioning within the first scan, even if the original was on page two.
  const word = mine.findLast(x => ['least', 'pick'].includes(x.kind) && v.alive[x.about]);
  if (word && !mine.some(x => x.kind === 'test' && !x.reviewed && x.about === word.about && x.distrust === (word.kind === 'least'))) add('test', `What would change your mind about ${askAbout(word.about)}?`, { word, about: word.about });
  // Keep personal decisions and direct contradictions ahead of third-party speculation.
  const priority = ['changed', 'clash', 'broke', 'contra', 'mismatch', 'banished', 'pile', 'test', 'switch', 'crown'];
  const rank = x => priority.includes(x.id) ? priority.indexOf(x.id) : priority.length;
  q.sort((a, b) => rank(a) - rank(b));
  // A newer pledge about a different seat must not hide a met condition.
  for (const test of mine) {
    if (test.kind !== 'test' || test.reviewed || !v.alive[test.about]) continue;
    const sat = moot.sittings.find(s => s.round >= test.round && s.c === test.about &&
      (test.distrust ? s.card : clashOf(s)) && moot.log.findIndex(e => e.type === 'enact' && e.round === s.round) >= test.at);
    if (sat) {
      add('revisit', `Round ${sat.round}: still ${test.distrust ? 'suspect' : 'trust'} ${askAbout(test.about)}?`, { sat, test, about: test.about });
      break;
    }
  }
  const answered = new Set(moot.asked.filter(a => a.t === t && a.round === v.round).map(a => a.id));
  return q.filter(x => !answered.has(x.id) || x.id === 'about');
}

// Use the speaker's cover beliefs, not the true deal. A cover can defend a
// partner, but cannot invent a vote, a hand, or a new law to support the story.
export function examine(moot, t, q, sus, reason) {
  const voice = voices[FOLK[t].id], me = x => x === t ? 'I' : title(x);
  const answer = (text, note, mood = 'calm', events = []) => ({ text, note, mood, look: 0, events });
  switch (q.id) {
    case 'revisit': {
      const { test, sat, about: x } = q;
      const reconsider = sus[x] < .4;
      const why = reason(x, reconsider ? -1 : 1);
      const outcome = test.distrust ? 'a Hearth law' : 'two different accounts';
      const stance = reconsider ? 'I would back ' : 'I still have doubts about ';
      const start = test.distrust === reconsider ? 'Fair enough. I said that would matter.' : 'I said I would think again. I have.';
      return answer(`${start} ${stance}${who(x)}. ${why ? 'Remember, ' + why + '.' : voice[1]}`,
        `Round ${test.round}: ${who(t)} set a test. Round ${sat.round}: ${outcome}. Compare the answer with the original view.`,
        reconsider ? 'warm' : 'wary', [{ type: 'word', who: t, about: x, against: !reconsider }]);
    }
    case 'test': {
      const x = q.about, distrust = q.word.kind === 'least', counter = reason(x, distrust ? -1 : 1);
      const demand = !x ? (distrust ? `Give us a Hearth law as Steward and I'll think again.` : `If you and the Speaker disagree on a hand, I'll think twice.`) : distrust ? `I'd give ${who(x)} another chance after a Hearth law as Steward.` :
        `If ${who(x)} and the Speaker tell different stories, I'll think twice.`;
      const start = counter ? `${voice[0]} ${counter[0].toUpperCase() + counter.slice(1)}.` : voice[1];
      return answer(`${start} ${demand}`, `Round ${q.word.round}: ${who(t)} ${distrust ? 'suspected' : 'backed'} ${who(x)}. ${counter ? 'That cuts against the original opinion.' : 'That is a test, not evidence.'}`, 'wary');
    }
    case 'witness': {
      const { s, c, round } = q.sat;
      const x = sus[s] > sus[c] ? s : c, y = x === c ? s : c;
      const why = reason(x, 1, round);
      return answer(`I'd take ${who(y)} at ${y ? FOLK[y].their : 'your'} word over ${who(x)}. ${why ? 'Even before that hand, ' + why + '.' : voice[1]}`,
        `Round ${round}: ${clashText(q.sat, true)} Neither account is proved.`, 'wary',
        [{ type: 'word', who: t, about: x, against: true }]);
    }
    case 'mismatch': {
      const { peek: p, next: n } = q;
      const other = t === p.s ? n.s : p.s;
      const a = t === p.s ? 'I counted' : me(p.s) + ' reported', b = t === n.s ? 'I drew' : me(n.s) + ' reported';
      return answer(`${a} ${laws(p.d)} on top. ${b} ${laws(n.claimS)} in the draw. ${p.s === n.s ? 'I owe you a recount.' : other ? 'Ask ' + who(other) + ' to explain that.' : 'How do you explain that?'}`,
        `Rounds ${p.round} and ${n.round}: same pile, two different counts. No hand was used in between.`, 'worried');
    }
    case 'pattern': {
      const cases = q.recent.map(s => {
        const n = s.s === t ? s.claimS : s.claimR;
        return `Round ${s.round}: ${n == null ? "I didn't give a count" : 'I said I ' + (s.s === t ? 'drew ' : 'received ') + laws(n)}.`;
      });
      const disputed = q.recent.some(clashOf);
      const choice = q.recent.find(s => s.c === t && s.claimR > 0);
      return answer(`${voice[2]} ${cases.join(' ')}`, disputed ? 'At least one hand is disputed. Check both accounts.' :
        choice ? `In round ${choice.round}, ${who(t)} claimed a choice and put up Thorn.` : 'These are reported hands, not proof of what was drawn.', 'wary');
    }
    case 'switch': {
      const { old, vote } = q, yes = vote.votes[t], x = vote.c;
      const why = reason(x, yes ? -1 : 1, vote.round, old.round + 1);
      const defence = why ? `Between those votes, ${why}.` : old.s !== vote.s ?
        `Different Speakers. First ${who(old.s)}, then ${who(vote.s)}. I was voting on the pair.` :
        voice[1];
      return answer(`I voted ${yes ? 'no' : 'yes'} in round ${old.round} and ${yes ? 'yes' : 'no'} in round ${vote.round}. ${defence}`,
        `Same Steward, ${who(x)}. The votes changed. That alone doesn't prove a lie.`);
    }
    case 'crown': {
      const x = q.about, cleared = moot.log.find(e => e.type === 'notKing' && e.seat === x);
      const why = reason(x, 1);
      const risky = sus[x] > .35;
      return cleared ? answer(`No. ${me(x)} survived that test in round ${cleared.round}. That rules out the King, not the helper.`,
        'A Steward who survived the crown check cannot be the King. The helper can still pass that test.') :
        answer(`Yes. ${risky ? "I wouldn't risk it." : "I'd risk it, but it is a risk."} ${why ? 'Remember: ' + why + '.' : voice[1]}`,
          `${title(x)} could still be King. A yes vote could end the game.`, risky ? 'worried' : 'calm');
    }
  }
}

// A goblin with a personal stake or a strong opinion is more likely to speak.
// Vary the questioner, but keep the timing and every option replayable.
export function questioner(moot, candidates, subject, previous, rng) {
  return candidates.map(i => {
    const m = moot.minds[i], s = m.cover.suspicion().thorn;
    const stake = i === subject ? .55 : subject == null ? 0 : Math.abs(s[subject] - .4);
    return { i, score: s[0] * (m.who.credit ?? 1) + stake + (m.who.bold ?? 0) + rng() * .45 - (previous === i ? .38 : 0) };
  }).reduce((a, b) => a.score >= b.score ? a : b).i;
}

export function pressPlayer(moot, folk, make) {
  const round = moot.view.round - 1, vote = moot.lastVote;
  const turn = reversals(moot, 0).findLast(r => r.round === round && r.kind === 'contra' && moot.view.alive[r.about]);
  if (turn) {
    const x = turn.about;
    return make('contra', x, `You suspected ${who(x)} in round ${turn.word.round}. Why vote yes in round ${round}?`, [
      { id: 'changed', label: `I now trust ${who(x)}` }, { id: 'worse', label: 'I preferred this pair' },
      ...(moot.voteUnrest >= 2 ? [{ id: 'pressure', label: 'I wanted to stop a crowd law' }] : []),
      { id: 'mistake', label: 'It was a mistake' },
    ]);
  }
  const gap = mismatches(moot).findLast(({ peek, next }) => next.round === round && (!peek.s || !next.s));
  if (gap) {
    const { peek, next } = gap, x = peek.s || next.s;
    return make('counts', x, `Round ${peek.round}: ${title(peek.s)} reported ${peek.d} Hearth on top. Round ${round}: ${title(next.s)} reported ${next.claimS} drawn. Which count do you stand by?`, [
      { id: 'stand', label: 'My count stands' }, ...(x ? [{ id: 'lying', label: `${who(x)} is lying` }] : []),
      { id: 'wrong', label: 'I got my count wrong' },
    ]);
  }
  if (!vote || vote.round !== round || vote.votes[0] == null) return null;
  const at = moot.log.findLastIndex(e => e.type === 'vote' && e.round === round);
  const x = [vote.s, vote.c].find(i => i && folk.includes(i) && moot.said.findLast(w =>
    w.who === 0 && w.about === i && w.at <= at)?.kind === 'pick');
  if (!x || moot.challenges.some(c => c.kind === 'defend' && c.x === x)) return null;
  if (!vote.votes[0] && vote.s && vote.c) {
    const other = x === vote.s ? vote.c : vote.s;
    return make('defend', x, `You trusted ${who(x)}. Why vote no to ${who(x)} and ${who(other)}?`, [
      { id: 'pair', label: `I distrusted ${who(other)}`, x: other, trust: false },
      { id: 'rethink', label: `I no longer trust ${who(x)}`, x, trust: false },
      { id: 'guess', label: 'I was guessing' },
    ]);
  }
  const sat = moot.sittings.find(s => s.round === round);
  if (vote.votes[0] && sat && !sat.card && ![vote.s, vote.c].includes(0)) {
    return make('defend', x, `You backed ${who(x)} and we got Thorn. Still trust ${FOLK[x].them}?`, [
      { id: 'keep', label: 'Yes, one law proves little', x, trust: true },
      { id: 'rethink', label: 'No, I have doubts now', x, trust: false },
      { id: 'guess', label: 'I need another hand' },
    ]);
  }
  return null;
}
