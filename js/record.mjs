// Only spoken statements and public actions belong here. The log position matters:
// you can ask a question both before and after a nomination in the same round.
export function statement(moot, who, kind, about, extra = {}) {
  moot.said.push({ who, kind, about, round: moot.view.round, at: moot.log.length, ...extra });
}

export function reversals(moot, t) {
  const out = [], used = new Set(), mine = moot.said.filter(x => x.who === t && ['least', 'pick'].includes(x.kind));
  if (!mine.length) return out;
  const before = (w, event) => w.at == null ? w.round < event.round : w.at <= event.at;
  const add = (kind, word, act) => {
    if (!word || used.has(word)) return;
    used.add(word);
    out.push({ kind, word, act, round: act.round, about: word.about });
  };
  for (const pick of moot.picks) {
    if (pick.s === t) {
      // A general endorsement isn't a promise to nominate. Only the explicit answer counts.
      const pledge = mine.findLast(w => w.promise && before(w, pick));
      const withdrawn = pledge && mine.some(w => w.kind === 'least' && w.about === pledge.about && w.at > pledge.at && before(w, pick));
      if (pledge && !withdrawn && pick.could.includes(pledge.about)) {
        if (pick.c !== pledge.about) add('broke', pledge, pick);
        else used.add(pledge); // an honoured pledge is spent too
      }
    }
    const vote = moot.log.find(e => e.type === 'vote' && e.round === pick.round);
    if (!vote || !vote.votes[t] || [vote.s, vote.c].includes(t)) continue;
    for (const x of [vote.s, vote.c]) {
      const word = mine.findLast(w => w.about === x && before(w, { round: vote.round, at: moot.log.indexOf(vote) }));
      if (word?.kind === 'least') add('contra', word, vote);
    }
  }
  return out;
}

// Rejected pairs don't draw. A veto or a crowd law consumes the predicted hand.
export function mismatches(moot) {
  const out = [];
  for (const peek of moot.peeks) {
    if (peek.d == null) continue;
    const next = moot.sittings.find(x => x.round > peek.round);
    if (!next || next.claimS == null || next.claimS === peek.d) continue;
    if (moot.log.some(e => (e.type === 'chaos' || (e.type === 'veto' && e.agreed)) && e.round > peek.round && e.round <= next.round)) continue;
    out.push({ peek, next });
  }
  return out;
}
