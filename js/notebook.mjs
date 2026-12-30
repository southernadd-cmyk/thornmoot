// The player's notebook: what everybody has seen and said, sorted by goblin, with the player's own marks.
// It is made only from the public record and what the player has been told, so it can never give a role away.
import { FOLK } from './folk.mjs';
import { implied } from './rules.mjs';

const NUM = ['no Hearth laws', 'one Hearth law', 'two Hearth laws', 'three Hearth laws'];
const who = i => i ? FOLK[i].name : 'you', Who = i => i ? FOLK[i].name : 'You', law = c => c ? 'Hearth' : 'Thorn';
export const MARKS = { trust: 'Trusted', unsure: 'Not sure', suspect: 'Suspect', helper: 'Maybe the helper', king: 'Maybe the King' };
export const clashOf = x => x.claimS != null && x.claimR != null && implied(x.claimS) !== x.claimR;

export function clashText(x, short = false) {
  const a = `${Who(x.s)} drew ${NUM[x.claimS]}, by ${x.s ? FOLK[x.s].their : 'your'} own account`, b = `${who(x.c)} ${x.c ? 'says' : 'say'} ${NUM[x.claimR]} came across`;
  return short ? `${Who(x.s)} claimed ${x.claimS} drawn, ${who(x.c)} claimed ${x.claimR} received.` : `${a}, so ${NUM[implied(x.claimS)]} should have been passed on. But ${b}. They can't both be playing straight.`;
}
// Every round that reached a vote: who sat, how each seat voted, and the law that followed, if any.
export function rounds(moot) {
  return moot.log.filter(e => e.type === 'vote').map(v => { const sat = moot.sittings.find(x => x.round === v.round), mob = moot.log.find(e => e.type === 'chaos' && e.round === v.round); return { n: v.round, s: v.s, c: v.c, votes: v.votes, passed: v.passed, law: sat ? sat.card : mob ? mob.card : null, mob: !!mob, sat }; });
}
// Things about seat t that don't fit together, oldest first: {round, text}.
export function conflicts(moot, t) {
  const out = [], all = rounds(moot), mine = moot.said.filter(x => x.who === t), add = (round, text) => out.push({ round, text });
  for (const x of moot.sittings) if ((x.s === t || x.c === t) && clashOf(x)) add(x.round, clashText(x, true));
  for (const x of mine) if (x.kind === 'changed') add(x.round, `Changed ${FOLK[t].their} story: first ${x.from}, then ${x.to}.`);
  const told = new Set();
  for (const r of all) if (r.votes[t] === true && r.s !== t && r.c !== t) for (const x of [r.s, r.c]) { const last = mine.findLast(m => m.round < r.n && m.about === x && ['least', 'pick'].includes(m.kind)); if (last?.kind === 'least' && !told.has(x + '.' + last.round)) { told.add(x + '.' + last.round); add(r.n, `Suspected ${who(x)} in round ${last.round}, then voted yes to ${x ? FOLK[x].them : 'you'}.`); } }
  for (const p of moot.picks) if (p.s === t) { const m = mine.findLast(m => m.kind === 'pick' && m.round <= p.round && p.could.includes(m.about)); if (m && m.about !== p.c) add(p.round, `Said ${FOLK[t].they}'d pick ${who(m.about)}, then picked ${who(p.c)}.`); }
  for (const p of moot.peeks) if (p.s === t && p.d !== null) { // the next hand drawn should be the three laws they saw
    const next = moot.sittings.find(x => x.round > p.round); if (!next || next.claimS == null || next.claimS === p.d) continue;
    if (moot.log.some(e => (e.type === 'chaos' || (e.type === 'veto' && e.agreed)) && e.round > p.round && e.round <= next.round)) continue;
    add(next.round, `Saw ${p.d} Hearth on top of the pile, but ${who(next.s)} then claimed ${next.claimS} drawn.`);
  }
  return out.sort((a, b) => a.round - b.round);
}
// Everybody and every round on one sheet.
export function grid(moot, marks) {
  const all = rounds(moot);
  return { kind: 'grid', rounds: all.map(r => ({ n: r.n, law: r.law, mob: r.mob })), rows: FOLK.map((_, i) => ({ seat: i, name: Who(i), out: !moot.g.alive[i], mark: marks[i] ? MARKS[marks[i]] : '', cells: all.map(r => ({ v: r.votes[i], job: r.s === i ? 'Sp' : r.c === i ? 'St' : '', bad: !!r.sat && clashOf(r.sat) && (r.s === i || r.c === i) })) })) };
}
// One goblin's page.
export function page(moot, t, marks) {
  const all = rounds(moot), yes = all.filter(r => r.votes[t] === true && r.sat), thorn = yes.filter(r => !r.law).length, bad = conflicts(moot, t), me = FOLK[t];
  const votes = all.filter(r => r.votes[t] !== null).slice(-4).reverse().map(r => `Round ${r.n}: ${r.votes[t] ? 'yes' : 'no'} to ${who(r.s)} and ${who(r.c)}. ${r.passed ? r.sat ? `${law(r.law)} law.` : 'No law.' : r.mob ? `Voted down, and the crowd put up a ${law(r.law)} law.` : 'Voted down.'}`);
  const words = [...moot.sittings.filter(x => x.s === t || x.c === t).map(x => { const n = x.s === t ? x.claimS : x.claimR; return { round: x.round, text: `${x.s === t ? 'Speaker, says drew' : 'Steward, says received'} ${n == null ? 'nothing: wouldn\'t say' : NUM[n]}. ${law(x.card)} law.` }; }),
    ...moot.said.filter(x => x.who === t && ['least', 'pick'].includes(x.kind)).map(x => ({ round: x.round, text: x.kind === 'least' ? `Suspects ${who(x.about)}.` : `Trusts ${who(x.about)}.` }))].sort((a, b) => a.round - b.round).filter((x, i, l) => !l.slice(0, i).some(y => y.round === x.round && y.text === x.text)).slice(-4).reverse().map(x => `Round ${x.round}: ${x.text}`);
  return { kind: 'page', parts: [
    ['Doesn\'t add up', bad.length ? bad.slice(-3).reverse().map(x => `Round ${x.round}: ${x.text}`) : ['Nothing so far.']],
    ['Votes', votes.length ? [`${yes.length ? `Said yes to ${yes.length} ${yes.length === 1 ? 'pair' : 'pairs'} who put up a law: ${yes.length - thorn} Hearth, ${thorn} Thorn.` : `No yes vote from ${me.them} has led to a law yet.`}`, ...votes] : ['None yet.']],
    ['Said and did', words.length ? words : ['Nothing yet.']],
  ] };
}
