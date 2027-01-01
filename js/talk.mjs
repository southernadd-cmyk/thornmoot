// Questions and answers. An answer is built from the speaker's own picture of the table: what an honest
// goblin believes, or what a thorn-side goblin would believe if its lies were true. So every reason given is
// a real event that can be checked, and a lie has to live with everything else that goblin has said.
import { pointed, examine, pressPlayer, questioner } from './inquiry.mjs';
import { statement, mismatches } from './record.mjs';
import { choices } from './mind.mjs';
import { FOLK } from './folk.mjs';
import { implied } from './rules.mjs';
import { VOICE } from './voice.mjs';
import { clashOf, clashText } from './notebook.mjs';

const NUM = ['no Hearth laws', 'one Hearth law', 'two Hearth laws', 'three Hearth laws'];
export const amount = n => NUM[n];
export const name = (seat, me) => seat === me ? 'I' : seat === 0 ? 'you' : FOLK[seat].name;
const obj = (seat, me) => seat === me ? 'me' : seat === 0 ? 'you' : FOLK[seat].name;
const cap = t => t[0].toUpperCase() + t.slice(1);

// Grammar for a line that turned out to be about the player.
const toYou = l => l.replace(/\b(Y|y)ou's\b/g, "$1ou're").replace(/\b(Y|y)ou (was|has|says|seems|gives)\b/g, (_, y, v) => `${y}ou ${{ was: 'were', has: 'have', says: 'say', seems: 'seem', gives: 'give' }[v]}`).replace(/\bAsk you\b/, 'Ask yourself');
const aboutYou = l => l.replace(/\bthey\b/g, 'you').replace(/\btheir\b/g, 'your').replace(/\bthem\b/g, 'you');
// Fills a line in. x, s and c are seats as `me` would name them.
export function fill(line, me, { x, why, n, s, c, vote } = {}) {
  const P = FOLK[x || 0], you = !x, map = { x: x === undefined ? '' : obj(x, me), they: you ? 'you' : P.they, them: you ? 'you' : P.them, their: you ? 'your' : P.their, why, n: n === undefined ? '' : amount(n), s: s === undefined ? '' : obj(s, me), c: c === undefined ? '' : obj(c, me), vote };
  const t = line.replace(/\{([A-Za-z]+)\}/g, (_, k) => { const w = String(map[k.toLowerCase()] ?? ''); return /^[A-Z]/.test(k) ? cap(w) : w; });
  return toYou(t).replace(/(?<!\.)([.!?])\.(?!\.)/g, '$1').replace(/\.!/g, '!').replace(/(^|(?<!\.\.)[.!?] )([a-z])/g, (_, a, b) => a + b.toUpperCase());
}
// Picks a line this goblin hasn't used yet; when all are used, they come round again.
function say(moot, t, kind) {
  const all = VOICE[FOLK[t].id][kind], key = t + kind, used = moot.heard[key] ||= []; if (used.length >= all.length) used.splice(0, used.length - (all.length > 1 ? 1 : 0));
  const left = all.filter((_, i) => !used.includes(i)), l = left[Math.floor(moot.chat() * left.length)]; used.push(all.indexOf(l)); return l;
}
export const canAsk = moot => moot.g.alive.flatMap((a, i) => a && i ? [i] : []);
const lastSat = (moot, t) => moot.sittings.findLast(x => (x.s === t && x.claimS != null) || (x.c === t && x.claimR != null));

// What the player could sensibly ask this goblin now, most pointed first.
export function questions(moot, t) {
  const q = [], v = moot.view, mine = moot.said.filter(x => x.who === t), sat = lastSat(moot, t), vote = moot.lastVote;
  const broke = !moot.inquiry && mine.findLast(x => x.kind === 'pick' && moot.picks.some(p => p.s === t && p.round >= x.round && p.c !== x.about && p.could.includes(x.about)));
  const clash = moot.sittings.findLast(x => (x.s === t || x.c === t) && clashOf(x));
  if (broke) q.push({ id: 'broke', text: `You said you'd pick ${obj(broke.about, t)}. You didn't.`, about: broke.about });
  if (clash) { const x = clash.s === t ? clash.c : clash.s; q.push({ id: 'clash', text: x === 0 ? 'Why should they believe you and not me?' : `Why should I believe you and not ${FOLK[x].name}?`, about: x }); }
  const changed = mine.findLast(x => x.kind === 'changed'), named = mine.findLast(x => x.kind === 'least'), out = moot.banished.findLast(b => b.s === t), chose = moot.picks.findLast(p => p.s === t), bad = moot.sittings.findLast(x => (x.s === t || x.c === t) && !x.card);
  if (changed) q.push({ id: 'changed', text: `You told me ${changed.from}, then ${changed.to}. Which is it?` });
  if (!moot.inquiry && named && vote && vote.votes[t] && vote.round > named.round && [vote.s, vote.c].includes(named.about) && ![vote.s, vote.c].includes(t)) q.push({ id: 'contra', text: `You suspected ${obj(named.about, t)}, then voted for ${named.about ? FOLK[named.about].them : 'me'}. Why?`, about: named.about });
  if (bad && bad.round >= v.round - 3) q.push({ id: 'blame', text: 'How did we get that Thorn law?', sat: bad });
  if (out) q.push({ id: 'banished', text: `Why did you banish ${obj(out.x, t)}?`, about: out.x });
  if (chose && chose.round >= v.round - 2) q.push({ id: 'picked', text: `Why did you choose ${obj(chose.c, t)}?`, about: chose.c });
  if (sat) q.push({ id: 'again', text: sat.s === t ? 'What did you draw? Tell me again.' : 'What were you handed? Tell me again.', sat });
  if (moot.peeks.some(p => p.s === t && p.round >= v.round - 1)) q.push({ id: 'pile', text: 'What did you see on top of the pile?' });
  if (vote && vote.votes[t] !== null && !(vote.votes[t] && [vote.s, vote.c].includes(t))) q.push({ id: 'vote', text: `Why did you vote ${vote.votes[t] ? 'yes' : 'no'}?` });
  q.push({ id: 'least', text: 'Who do you trust least?' });
  if (v.T >= 3) q.push({ id: 'toBanish', text: 'Who would you banish?' });
  q.push({ id: 'about', text: 'What do you make of...', who: canAsk(moot).filter(i => i !== t) }, { id: 'most', text: 'Who would you choose as Steward?' }, { id: 'me', text: 'What do you make of me?' }, { id: 'king', text: 'Are you the Briar King?' });
  return moot.inquiry ? pointed(moot, t, q) : q;
}

// A clause saying what most changed this goblin's mind about `x`. sign +1: towards suspicion.
export function reason(moot, t, x, sign, before = Infinity, from = 0) {
  return because(moot, t, x, sign, .012, before, from) || because(moot, t, x, sign, .001, before, from);
} // a strong reason, or failing that a slight one
function because(moot, t, x, sign, least, before, from) {
  const m = moot.minds[t]; let best = null, top = least;
  for (const n of m.notes) {
    if (n.round >= before || n.round < from) continue;
    // The peek itself cannot prove that the subsequent hand was different.
    if (moot.inquiry && n.ev.type === 'peekClaim' && !mismatches(moot).some(p => p.peek.round === n.round && p.next.round < before)) continue;
    const d = n.delta[x] * sign * Math.pow(.95, moot.g.round - n.round); if (d > top && explain(moot, t, x, n, sign)) { top = d; best = n; } }
  return best ? explain(moot, t, x, best, sign) : null;
}
function explain(moot, t, x, note, sign) {
  const e = note.ev, X = name(x, t), sat = moot.sittings.find(q => q.round === note.round);
  if (['enact', 'claimS', 'claimR'].includes(e.type) && sat) {
    const { s, c, card } = sat, other = x === s ? c : s;
    if (x !== s && x !== c) return null;
    if (sign > 0 && clashOf(sat)) return other === t ? (x === c ? `I handed over ${amount(implied(sat.claimS))}, and ${X} said it was ${amount(sat.claimR)}` : `${X} claimed to have handed me ${amount(implied(sat.claimS))}, and I was handed ${amount(sat.claimR)}`) : `${X} and ${name(other, t)} told different stories about one hand of laws`;
    if (sign > 0 && !card) return `${X} sat with ${obj(other, t)} and we got a Thorn law`;
    if (sign < 0 && card) return `${X} sat with ${obj(other, t)} and we got a Hearth law`;
    return null;
  }
  if (moot.inquiry && e.type === 'peekClaim') {
    const p = mismatches(moot).find(r => r.peek.round === note.round && r.peek.s === x);
    return p && sign > 0 ? `${X} reported ${p.peek.d} Hearth on top and the next Speaker reported ${p.next.claimS}` : null;
  }
  if (e.type === 'doubt' && e.who === x && sign > 0) return e.kind === 'broke' ?
    `${X} promised one Steward and chose another in round ${note.round}` :
    `${X} backed a pair after suspecting one of them in round ${note.round}`;
  if (e.type === 'vote' && e.votes[x] !== null) return `${X} voted ${e.votes[x] ? 'yes' : 'no'} to ${obj(e.s, t)} and ${obj(e.c, t)}`;
  if (e.type === 'nominate' && e.s === x) return `${X} chose ${obj(e.c, t)} as Steward`;
  if (e.type === 'banish' && e.s === x) return `${X} banished ${obj(e.x, t)}`;
  if (e.type === 'notKing' && e.seat === x && sign < 0) return `${X} took the Steward's chair when the King would have been crowned, and nobody was`;
  if (e.type === 'slip' && e.who === x && sign > 0) return `${X} told the same story two different ways`;
  if (e.type === 'reply' && e.who === x && e.how === 'dodge' && sign > 0) return `${X} wouldn't answer a straight question`;
  if (e.type === 'peekClaim' && e.s === x && sign > 0) return `${X} looked at the pile, and what came next didn't match`;
  return null;
}

// What the record says of x, for when a goblin has no reason of their own.
function tally(moot, t, x) {
  const sat = moot.sittings.filter(q => q.s === x || q.c === x), h = sat.filter(q => q.card).length, n = sat.length - h, X = name(x, t), have = x ? 'has' : 'have', part = (k, w) => k ? `${k} ${w} ${k === 1 ? 'law' : 'laws'}` : null;
  return sat.length ? `${X} ${have} put up ${[part(h, 'Hearth'), part(n, 'Thorn')].filter(Boolean).join(' and ')} so far` : `${X} ${have}n't put up a law yet`;
}
const toward = (t, x) => x ? (x < t ? -.8 : .8) : 0; // where to look: 0 is at the player
// What this goblin would say it believes. A friend on the Thorn side gets the benefit of the doubt, which can be noticed.
function claimed(moot, t) { const m = moot.minds[t], s = m.cover.suspicion(), thorn = s.thorn.slice(), king = s.king.map((k, i) => k + .45 * s.sworn[i]); if (m.role) { thorn[m.partner] *= .75; king[m.partner] *= .5; } return { thorn, king }; }
const others = (moot, t) => moot.g.alive.flatMap((a, i) => a && i !== t ? [i] : []);
const most = (list, f) => list.reduce((a, b) => f(b) > f(a) ? b : a);

// What the player can take from an answer, in plain words: what was said, and whether the record bears it out.
// Made only from what has been said aloud and the public record. `why`: the reason given, if it was a real event.
function worth(moot, t, q, { about, why, moved, k }) {
  const T = FOLK[t], X = about === undefined ? '' : obj(about, t), o = moot.lastVote, backed = why ? `The reason is true: it did happen.` : `${cap(T.they)} gave no evidence.`;
  switch (q.id) {
    case 'least': case 'toBanish': return `${T.name} suspects ${X}. ${backed}`;
    case 'most': case 'picked': return `${T.name} ${q.id === 'most' ? 'trusts' : 'chose'} ${X}. ${backed}`;
    case 'banished': return backed;
    case 'about': case 'me': return k === 'even' ? `${T.name} has no view of ${X} yet.` : `${T.name} ${k === 'bad' ? 'suspects' : 'trusts'} ${X}. ${backed}`;
    case 'vote': return why ? `${T.name} voted ${o.votes[t] ? 'yes' : 'no'}. ${backed}` : `${T.name} can't say why ${T.they} voted ${o.votes[t] ? 'yes' : 'no'}. Honest goblins do guess, but so do liars.`;
    case 'again': return moved ? `That is a different number: ${NUM[moved[0]]} before, ${NUM[moved[1]]} now.` : 'The same number as before.';
    case 'clash': { const x = moot.sittings.findLast(x => (x.s === t || x.c === t) && clashOf(x)); return clashText(x); }
    case 'blame': { const { s, c, claimS, claimR } = q.sat; if (clashOf(q.sat)) return clashText(q.sat); if (claimS === 0) return `If ${s ? FOLK[s].name : 'you'} drew no Hearth laws, nobody had a choice. That happens about one time in ${oneIn(moot, q.sat)}.`; if (claimS == null || claimR == null) return `${FOLK[claimS == null ? s : c].name} wouldn't say what the hand was.`; return `The two stories agree. If a Hearth law came across, the Steward chose Thorn.`; }
    case 'pile': return 'Compare this with what the next Speaker says they drew.';
    case 'contra': { if (q.word) return `Suspected ${X} in round ${q.word.round}, voted yes in round ${q.round}. A vote backs a pair, not just one seat.`; const l = moot.said.findLast(x => x.who === t && x.kind === 'least' && x.about === q.about); return `Suspected ${X} in round ${l.round}, voted yes to ${q.about ? FOLK[q.about].them : 'you'} in round ${o.round}.`; }
    case 'changed': { const l = moot.said.findLast(x => x.who === t && x.kind === 'changed'); return `${T.name} said ${l.from}, then ${l.to}. Only one can be true.`; }
    case 'broke': { const p = q.act || moot.picks.findLast(p => p.s === t); return `Said ${T.they}'d pick ${X}, then picked ${obj(p.c, t)} in round ${p.round}.`; }
    case 'king': return moot.log.some(e => e.type === 'notKing' && e.seat === t) ? `${T.name} can't be the King: ${T.they} sat as Steward after three Thorn laws. ${cap(T.they)} could still be the helper.` : 'Everybody says no to this one, including the King.';
  }
  return '';
}
// Roughly how often three laws drawn just then would all be Thorn, from the laws not yet up.
function oneIn(moot, sat) { const up = moot.sittings.filter(x => x.round < sat.round), h = up.filter(x => x.card).length, T = 11 - (up.length - h), N = 17 - up.length; return Math.max(2, Math.round(N * (N - 1) * (N - 2) / Math.max(1, T * (T - 1) * (T - 2)))); }

// Returns {text, mood, look, events, note}.
export function answer(moot, t, q) {
  const m = moot.minds[t], rng = moot.chat, v = moot.view, { thorn: sus, king } = claimed(moot, t), rest = others(moot, t), liar = m.role > 0, events = [];
  if (moot.inquiry) {
    moot.asked.push({ t, round: v.round, id: q.id });
    const response = examine(moot, t, q, sus, (x, sign, before, from) => reason(moot, t, x, sign, before, from));
    if (response) {
      if (q.id === 'revisit') q.test.reviewed = true;
      if (q.id === 'test') statement(moot, t, 'test', q.about, { distrust: q.word.kind === 'least' });
      for (const e of response.events) if (e.type === 'word') statement(moot, t, e.against ? 'least' : 'pick', e.about);
      return response;
    }
  }
  const said = (kind, about, extra) => statement(moot, t, kind, about, extra), against = (x, yes = true) => events.push({ type: 'word', who: t, about: x, against: yes });
  const line = (kind, bits) => fill(say(moot, t, kind), t, bits), heat = moot.table.pub.suspicion().thorn[t], nerves = liar ? .3 + 1.2 * heat : .25 + .5 * heat; // both kinds sweat
  const uneasy = () => rng() < nerves * (FOLK[t].slip * 2 + .15), away = () => (rng() < .5 ? -1 : 1) * (.6 + rng() * .4), doubt = kind => x => { const l = say(moot, t, kind); return x ? l : aboutYou(l); };
  // A real reason if there is one, otherwise an admitted hunch. `named` when the line has just said the name.
  const because = (x, sign, named = false) => { const w = reason(moot, t, x, sign) || doubt(sign > 0 ? 'hunch' : 'liking')(x); return named && x && w.startsWith(FOLK[x].name + ' ') && !w.startsWith(FOLK[x].name + ' and ') ? FOLK[x].they + w.slice(FOLK[x].name.length) : w; };
  let text, mood = 'calm', look = 0, about = q.about, why = null, moved = null, k = null; const real = (x, sign) => { about = x; why = reason(moot, t, x, sign); }, also = l => { text += ' ' + cap(l).replace(/([^.!?])$/, '$1.'); };
  switch (q.id) {
    case 'least': { const x = most(rest, i => sus[i]); real(x, 1); text = line('least', { x, why: because(x, 1, true) }); mood = 'cross'; look = toward(t, x); said('least', x); against(x); break; }
    case 'toBanish': { const x = most(rest, i => king[i]); real(x, 1); text = line('toBanish', { x, why: because(x, 1, true) }); mood = 'cross'; look = toward(t, x); said('least', x); against(x); break; }
    case 'most': {
      const x = most(moot.inquiry ? choices(v, t) : rest.filter(i => i !== v.lastC), i => -sus[i]);
      if (moot.inquiry) m.promised = { about: x, round: v.round, risk: m.cover.suspicion().thorn[x] };
      real(x, -1); text = line('most', { x, why: because(x, -1, true) }); mood = 'warm'; look = toward(t, x); said('pick', x, { promise: true }); against(x, false); break; }
    case 'about': case 'me': {
      const x = q.id === 'me' ? 0 : q.x, mean = rest.reduce((a, i) => a + sus[i], 0) / rest.length; k = sus[x] > mean + .08 ? 'bad' : sus[x] < mean - .06 ? 'good' : 'even';
      text = line(x ? 'about' + cap(k) : k, { x, why: k === 'even' ? '' : because(x, k === 'bad' ? 1 : -1, true) }); mood = { bad: 'wary', good: 'warm', even: 'calm' }[k]; look = toward(t, x); if (k === 'even') { about = x; const a = reason(moot, t, x, 1), b = reason(moot, t, x, -1); if (a && b) also(`${a}, but ${b}`); else if (a || b) also(`all I have is that ${a || b}`); } else real(x, k === 'bad' ? 1 : -1); if (k !== 'even') { against(x, k === 'bad'); if (k === 'bad') said('least', x); else if (moot.inquiry) said('pick', x); } break;
    }
    case 'again': {
      const n = q.sat.s === t ? q.sat.claimS : q.sat.claimR, f = FOLK[t].slip, r = rng(), change = liar && m.lied(q.sat) ? f * .9 + .05 : f * .12;
      if (r < change) { const hi = q.sat.s === t ? 3 : 2, alt = n === 0 ? 1 : n === hi ? n - 1 : n + (rng() < .5 ? 1 : -1); text = line('change', { n: alt }); mood = 'shocked'; look = away(); moved = [n, alt]; events.push({ type: 'slip', who: t }); said('changed', null, { from: n, to: alt, hand: q.sat.round }); }
      else if (r < change + f * (liar ? 1.2 : 1)) { text = line('wobble', { n }); mood = 'worried'; look = away(); }
      else { text = line('again', { n }); mood = uneasy() ? 'wary' : 'calm'; }
      break;
    }
    case 'pile': { const p = moot.peeks.findLast(p => p.s === t); text = p.d === null ? 'I said I would rather not say, and I would still rather not.' : line('pile', { n: p.d }); mood = uneasy() ? 'wary' : 'calm'; break; }
    case 'vote': {
      if (moot.inquiry) {
        const o = moot.lastVote, yes = o.votes[t], pair = [o.s, o.c].filter(i => i !== t);
        const sign = yes ? -1 : 1;
        const then = m.ballot?.round === o.round ? m.ballot.sus : sus;
        const first = most(pair, i => sign * then[i]);
        about = [first, ...pair].find(i => reason(moot, t, i, sign, o.round)) ?? first;
        why = reason(moot, t, about, sign, o.round);
        if ((m.lastLean > 0) !== yes) { text = line('gut'); why = null; }
        else text = line(yes ? 'yes' : 'no', { why: why || (yes && moot.voteUnrest ? 'the crowd was getting restless' : doubt(yes ? 'liking' : 'hunch')(about)) });
        break;
      }
      const o = moot.lastVote, yes = o.votes[t]; const pair = [o.s, o.c].filter(i => i !== t), first = most(pair, i => yes ? -sus[i] : sus[i]), x = [first, ...pair].find(i => reason(moot, t, i, yes ? -1 : 1)) ?? first;
      about = x; if ((m.lastLean > 0) !== yes) { text = line('gut'); const u = uneasy(); mood = u ? 'worried' : 'smug'; look = u ? away() : 0; }
      else { real(x, yes ? -1 : 1); text = line(yes ? 'yes' : 'no', { why: reason(moot, t, x, yes ? -1 : 1) || (moot.g.round < 4 ? 'it\'s early, and nobody has done anything yet' : yes && v.unrest ? 'the crowd outside was getting restless' : because(x, yes ? -1 : 1)) }); } break;
    }
    case 'picked': {
      if (moot.inquiry) {
        const p = moot.picks.findLast(p => p.s === t);
        why = reason(moot, t, q.about, -1, p.round);
        text = why ? line('picked', { x: q.about, why }) : line('pickedGut', { x: q.about });
        break;
      }
      const x = q.about, w = reason(moot, t, x, -1); why = w; text = w || sus[x] < .3 ? line('picked', { x, why: because(x, -1) }) : line('pickedGut', { x }); mood = w ? 'calm' : uneasy() ? 'worried' : 'smug'; look = toward(t, x); break; }
    case 'banished': real(q.about, 1); text = line('banished', { x: q.about, why: because(q.about, 1) }); mood = 'sad'; break;
    case 'blame': {
      const { s, c, claimS, claimR } = q.sat, up = implied(claimS ?? null);
      if (s === t && up > 0) { text = line('blameThem', { x: c }); mood = 'cross'; look = toward(t, c); } else if (c === t && up > 0 && claimR === 0) { text = line('blameUp', { x: s }); mood = 'cross'; look = toward(t, s); }
      else { text = line('blamePile'); mood = uneasy() ? 'worried' : 'calm'; look = mood === 'worried' ? away() : 0; const n = s === t ? claimS : claimR; if (n != null) also(`I ${s === t ? 'drew' : 'was handed'} ${amount(n)}`); } break;
    }
    case 'king': text = line('king', { x: most(rest.filter(Boolean), i => sus[i]) }); mood = uneasy() ? 'worried' : FOLK[t].id === 'nettie' ? 'shocked' : 'smug'; look = mood === 'worried' ? away() : 0; break;
    case 'clash': text = line('clash', { x: q.about }); mood = uneasy() ? 'worried' : 'cross'; look = toward(t, q.about); against(q.about); said('least', q.about); { const x = moot.sittings.findLast(x => (x.s === t || x.c === t) && clashOf(x)); also(x.s === t ? `I handed over ${amount(implied(x.claimS))}` : `I was handed ${amount(x.claimR)}`); } break;
    case 'contra': case 'broke': case 'changed':
      if (q.id === 'changed' && moot.inquiry) {
        const slip = moot.said.findLast(w => w.who === t && w.kind === 'changed');
        text = line('changed');
        also(`for round ${slip.hand}, I'm sticking with ${amount(slip.from)}`);
        mood = 'worried'; look = away(); break;
      }
      if (q.word) {
        const x = q.id === 'broke' ? q.act.c : q.about;
        const w = reason(moot, t, x, -1, q.round, q.word.round);
        text = line(q.id, { x: q.about });
        if (q.id === 'contra' && moot.log.some(e => e.type === 'doubt' && e.round === q.round && e.who === t && e.pressure))
          also('one more no and the crowd would have decided');
        else if (w) also('before that choice, ' + w);
        else also(q.id === 'broke' ? 'I went with ' + obj(x, t) + ' on a hunch' : 'a yes to the pair is not a clean bill of health');
        mood = uneasy() ? 'worried' : 'wary';
        break;
      }
      text = line(q.id, { x: q.about }); mood = uneasy() ? 'worried' : 'smug'; look = mood === 'worried' ? away() : 0; break;
  }
  if (!(moot.inquiry && ['vote', 'picked'].includes(q.id)) && !why && about !== undefined && ['least', 'toBanish', 'most', 'about', 'me', 'vote', 'picked'].includes(q.id) && !(k === 'even' && text.includes('ll I have is'))) also(tally(moot, t, about));
  return { text, mood, look, events, note: worth(moot, t, q, { about, why, moved, k }) };
}

// ---- The goblins question the player. ----
const lastWord = (moot, x) => moot.said.findLast(y => y.who === 0 && y.about === x && ['least', 'pick'].includes(y.kind));
// Decides whether somebody has a question for the player this round, and what. Null most quiet rounds.
export function challenge(moot) {
  const rng = moot.chat, v = moot.view, folk = canAsk(moot); if (!v.alive[0] || !folk.length) return null;
  const sat = moot.sittings.at(-1), o = moot.lastVote, done = moot.challenges, last = done.at(-1), fresh = !last || last.round < v.round - 1, asker = not => { const l = folk.filter(i => !not.includes(i)), p = l.length ? l : folk; return moot.inquiry ? questioner(moot, p, null, last?.seat, rng) : p[Math.floor(rng() * p.length)]; };
  const make = (kind, t, bits, options) => { const ch = { kind, seat: t, round: v.round, ...bits, options: [...options, { id: 'none', label: 'Say nothing' }], text: fill(say(moot, t, 'q' + cap(kind)), t, bits) }; done.push(ch); return ch; };
  if (sat && sat.round === v.round - 1 && (sat.s === 0 || sat.c === 0) && clashOf(sat)) {
    const x = sat.s === 0 ? sat.c : sat.s; return make('clash', asker([x]), { x }, [{ id: 'lying', label: `${FOLK[x].name} is lying` }, { id: 'stand', label: 'I stand by what I said' }, { id: 'wrong', label: 'I got my number wrong' }]);
  }
  if (!fresh) return null;
  if (moot.inquiry) {
    const challenge = pressPlayer(moot, folk, (kind, x, text, options) => {
      const seat = questioner(moot, folk, x, last?.seat, rng);
      const ch = { kind, seat, x, round: v.round, text, options: [...options, { id: 'none', label: 'Say nothing' }] };
      done.push(ch);
      return ch;
    });
    if (challenge) return challenge;
  }
  if (!moot.inquiry && o && o.votes[0] && o.round === v.round - 1) { // voted for somebody they had accused
    const x = [o.s, o.c].find(i => i && v.alive[i] && lastWord(moot, i)?.kind === 'least' && lastWord(moot, i).round <= o.round); if (x) return make('contra', asker([x]), { x }, [{ id: 'changed', label: `I changed my mind about ${FOLK[x].name}` }, { id: 'worse', label: 'The other choice was worse' }, { id: 'mistake', label: 'It was a mistake' }]);
  }
  if (rng() > .5) return null;
  const heat = moot.table.pub.suspicion().thorn[0], mine = lastSat(moot, 0), can = [];
  if (heat > .42 && !done.some(d => d.kind === 'king')) can.push('king');
  if (mine && mine.round < v.round - 1 && last?.kind !== 'again' && (!moot.inquiry || !done.some(d => d.hand === mine.round))) can.push('again');
  if (o && o.votes[0] !== null && o.round === v.round - 1 && o.s && o.c) can.push('vote', 'vote');
  if (v.round > 2 && last?.kind !== 'least') can.push('least');
  if (!can.length) return null;
  switch (can[Math.floor(rng() * can.length)]) {
    case 'king': { const t = asker([]), x = most(folk.filter(i => i !== t), i => moot.table.pub.suspicion().thorn[i]); return make('king', t, { x }, [{ id: 'no', label: 'No' }, { id: 'look', label: `No. Look at ${FOLK[x].name}` }]); }
    case 'again': { const S = mine.s === 0, n = S ? mine.claimS : mine.claimR, ch = make('again', asker([]), { n }, (S ? [0, 1, 2, 3] : [0, 1, 2]).map(k => ({ id: 'n' + k, label: cap(amount(k)), n: k }))); if (moot.inquiry) ch.hand = mine.round; ch.text += ` You ${S ? 'were Speaker' : 'were Steward'} in round ${mine.round}.`; return ch; }
    case 'vote': { const yes = o.votes[0], t = asker([o.s, o.c]), names = [o.s, o.c].filter(i => v.alive[i]); return make('vote', t, { s: o.s, c: o.c, vote: yes ? 'yes' : 'no' }, [...names.map(x => ({ id: 'x' + x, x, trust: yes, label: `${yes ? 'I trust' : 'I don\'t trust'} ${FOLK[x].name}` })), ...(yes && moot.voteUnrest ? [{ id: 'crowd', label: 'I didn\'t want the crowd deciding' }] : []), { id: 'guess', label: 'I was guessing' }]); }
    case 'least': { const t = asker([]); return make('least', t, {}, [...folk.map(x => ({ id: 'x' + x, x, trust: false, label: x === t ? `${FOLK[x].name}. You` : FOLK[x].name })), { id: 'guess', label: 'I don\'t know yet' }]); }
  }
}
// How the goblin takes the player's reply, and what the table makes of it.
export function reply(moot, ch, id) {
  const opt = ch.options.find(o => o.id === id), t = ch.seat, v = moot.view, { thorn: sus } = claimed(moot, t), rest = others(moot, t), mean = rest.reduce((a, i) => a + sus[i], 0) / rest.length, events = []; let how, x = ch.x;
  const word = (about, against) => { events.push({ type: 'word', who: 0, about, against }); statement(moot, 0, against ? 'least' : 'pick', about); }, agree = (i, trust) => i === t ? (trust ? true : false) : trust ? sus[i] <= mean + .02 : sus[i] >= mean - .02;
  if (id === 'none') how = 'dodge';
  else if (opt.n !== undefined) how = opt.n === ch.n ? 'good' : 'slip';
  else if (opt.x !== undefined) { const before = lastWord(moot, opt.x), flip = before && (before.kind === 'pick') !== opt.trust; const evidence = moot.inquiry && flip && moot.log.some((e, i) => i >= before.at && e.type === 'enact' && [e.s, e.c].includes(opt.x) && !!e.card === opt.trust);
    how = (!flip || evidence) && agree(opt.x, opt.trust) ? 'good' : 'odd'; word(opt.x, !opt.trust); }
  else switch (id) {
    case 'lying': how = sus[x] > sus[0] ? 'good' : 'odd'; word(x, true); break;
    case 'look': how = agree(x, false) ? 'good' : 'odd'; word(x, true); break;
    case 'wrong': how = 'slip'; break;
    case 'changed': how = agree(x, true) ? 'good' : 'odd'; word(x, false); break;
    case 'pressure': how = moot.voteUnrest >= 2 ? 'good' : 'odd'; break;
    case 'crowd': case 'worse': how = sus[0] <= mean + .1 ? 'good' : 'odd'; break;
    case 'stand': case 'no': how = sus[0] <= mean + .03 ? 'good' : 'odd'; break;
    default: how = 'odd'; // a guess or a mistake: honest enough, but nothing to go on
  }
  events.push(how === 'slip' ? { type: 'slip', who: 0 } : { type: 'reply', who: 0, how });
  return { how, events, seat: t, said: opt.label, text: fill(say(moot, t, 'r' + cap(how)), t, {}), mood: { good: 'warm', odd: 'wary', dodge: 'cross', slip: 'shocked' }[how], look: 0 };
}
// Somebody who wasn't in the government pipes up about two stories that don't match.
export function aside(moot) {
  const sat = moot.sittings.at(-1); if (!sat || sat.aside || !clashOf(sat)) return null; sat.aside = true;
  const who = canAsk(moot).filter(i => i !== sat.s && i !== sat.c); if (!who.length) return null;
  const t = who.reduce((a, b) => { const g = i => { const s = moot.minds[i].cover.suspicion().thorn; return Math.abs(s[sat.s] - s[sat.c]); }; return g(b) > g(a) ? b : a; }), s = moot.minds[t].cover.suspicion().thorn, x = s[sat.s] > s[sat.c] ? sat.s : sat.c, y = x === sat.s ? sat.c : sat.s;
  return { seat: t, text: `I'm with ${obj(y, t)} on this one, not ${obj(x, t)}.`, mood: 'wary', look: x < t ? -.8 : .8, events: [{ type: 'word', who: t, about: x, against: true }] };
}
