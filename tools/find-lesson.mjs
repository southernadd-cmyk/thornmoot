// node tools/find-lesson.mjs [from] [to]: looks for a deal that teaches well whatever the player chooses.
import { Lesson } from '../js/lesson.mjs';
import { Moot } from '../js/moot.mjs';
import { implied } from '../js/rules.mjs';
import { questions } from '../js/talk.mjs';
import { fileURLToPath } from 'node:url';
export const act = a => ({ k: 'act', a });
// Every way through the first round: vote, then one question or two.
export function* starts(moot, pair) { const ids = t => questions(moot, t).map(q => q.id).filter(i => ['clash', 'again', 'least', 'king'].includes(i)); for (const t of pair) for (const q of ids(t)) { yield [{ k: 'ask', t, q }]; for (const t2 of pair) for (const q2 of ids(t2)) if (t2 !== t || q2 !== q) yield [{ k: 'ask', t, q }, { k: 'ask', t: t2, q: q2 }]; } }
export function opening(seed, v) { const s = new Lesson(seed); s.move({ k: 'go' }); s.move({ k: 'vote', v }); return s; }
// Reasons this deal would not do, or null.
export function wrong(seed, v) {
  const s = opening(seed, v), g = s.moot.g, x = s.first; if (!x || x.round !== 1) return 'voted down'; if (x.card) return 'Hearth law'; if (x.claimS == null || x.claimR == null || implied(x.claimS) === x.claimR) return 'stories fit';
  const t = s.truth(); if (t.liars.length !== 1 || !g.roles[t.liars[0]]) return 'not one Thorn liar'; if (g.deck.slice(-3).reduce((a, b) => a + b) !== 2) return 'second hand'; return null;
}
export function branches(seed, each) { // plays every way through as far as the third vote
  for (const v of [true, false]) { const o = opening(seed, v); for (const asks of starts(o.moot, [o.first.s, o.first.c])) for (const c of [1, 2, 3, 4, 5]) { if (c === o.first.c || c === o.first.s) continue; { const s = opening(seed, v); for (const a of asks) s.move(a); s.move({ k: 'go' }); s.move(act({ type: 'nominate', seat: c })); s.move({ k: 'vote', v: true }); if (each(s) === false) return false; } } }
  return true;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [a, b] = [+process.argv[2] || 1, +process.argv[3] || 60000]; let tried = 0; const end = Date.now() + 50000;
  for (let seed = a; seed < b && Date.now() < end; seed++) {
    const m = new Moot({ seed, role: 0 }).g; if (m.speaker !== 5 || m.deck.slice(-6, -3).reduce((x, y) => x + y) !== 2 || m.deck.slice(-3).every(c => c)) continue; tried++;
    if (wrong(seed, true) || wrong(seed, false)) continue;
    let n = 0, back = 0; const ok = branches(seed, s => { if (s.moot.g.phase !== 'discard') return false; s.move(act({ type: 'discard', card: 0 })); s.move(act({ type: 'claimS', d: 2 })); s.move({ k: 'go' }); const g = s.moot.g, l = s.truth().liars[0]; n++; if ([g.speaker, g.steward].includes(l)) back++; });
    if (ok) { const s = opening(seed, true); console.log(seed, `the liar is back in round 3: ${back} of ${n}. Roles ${s.moot.g.roles}, liar ${s.truth().liars}. ${s.news.join(' ')}`); }
  }
  console.log('tried', tried);
}
