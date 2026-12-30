// How each role tends to behave, as counted from self-play (tools/calibrate.mjs writes tables.mjs), and
// how good each position is. Every figure is softened, because a person may do anything at all.
import { TABLES } from './tables.mjs';
export const T = TABLES;
const soft = (row, i, e = 0.05) => { let s = 0; for (const x of row) s += x; return (1 - e) * row[i] / s + e / row.length; };
const claim = d => d === null ? 4 : d;
export const P = {
  drop: (role, st, d) => soft(T.drop[role][st][d - 1], 1, 0.06),            // throws a Hearth law away
  thorn: (role, mate, st) => soft(T.thorn[role][mate][st], 1, 0.06),        // lays Thorn when it had the choice
  claimS: (role, d, p, card, said) => soft(T.claimS[role][card][d][d - p], claim(said)),
  claimR: (role, p, card, told, said) => soft(T.claimR[role][card][p][told === null ? 3 : told], said === null ? 3 : said),
  peek: (role, d, said) => soft(T.peek[role][d], claim(said)),
  vote: (role, kind, bucket, yes) => soft(T.vote[role][kind][bucket], yes ? 1 : 0, 0.15),
  pick: (role, side, late) => T.pick[role][side][late],                     // relative appetite for that Steward
  banish: (role, side) => T.banish[role][side],
};
export const sigmoid = x => 1 / (1 + Math.exp(-x));
export const logit = p => Math.log(p / (1 - p));
// Hearth's chance of winning from a position; for the thorn side, adjusted by how suspected they are.
export const hearthWin = (H, Th) => H >= 5 ? 1 : Th >= 6 ? 0 : T.win[H][Th];
export function thornWin(H, Th, king, sworn) {
  if (H >= 5) return 0; if (Th >= 6) return 1;
  const w = T.value;
  return sigmoid(-logit(T.win[H][Th]) + (Th >= 3 ? w[1] : w[0]) * (king - 1 / 3) + (Th >= 3 ? w[3] : w[2]) * (sworn - 1 / 3));
}
export const voteBucket = lean => lean < -0.12 ? 0 : lean < -0.05 ? 1 : lean < 0 ? 2 : lean < 0.05 ? 3 : lean < 0.12 ? 4 : 5;
// What a government looks like to someone who knows the roles: all Hearth, one or more thorn, or the crowning one.
export const govKind = (rs, rc, Th) => rc === 2 && Th >= 3 ? 2 : rs || rc ? 1 : 0;
