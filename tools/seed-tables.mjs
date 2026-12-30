// First guesses, by hand, for self-play to improve on.
import { writeTables } from './write-tables.mjs';
const st8 = f => Array.from({ length: 8 }, (_, i) => f(i >> 1, i & 1));
const yes = p => [100 * (1 - p), 100 * p];
const drop = [st8(() => [yes(.01), yes(.02)]), st8((t, h) => [yes(h ? .95 : t ? .7 : .5), yes(h ? .8 : .3)]), st8((t, h) => [yes(h ? .9 : t > 1 ? .5 : .25), yes(h ? .5 : .1)])];
const thorn = [[0, 1].map(() => st8(() => yes(.01))), [0, 1].map(m => st8((t, h) => yes(h || t > 2 ? .97 : t ? .75 : .55))), [0, 1].map(m => st8((t, h) => yes(h || t > 2 ? .95 : t > 1 ? .6 : .3)))];
const S = (liar, card, d, p) => { const row = [1, 1, 1, 1, 2]; if (card) row[0] = 0; else row[3] = 0; if (!liar) row[d] += 95; else if (card) row[d] += 60; else { row[0] += 45; row[1] += 45; } return row; };
const claimS = [0, 1, 1].map(l => [0, 1].map(card => [0, 1, 2, 3].map(d => [0, 1].map(k => S(l, card, d, d - k)))));
const R = (liar, card, p, told) => { const row = card ? [0, 1, 1, 2] : [1, 1, 0, 2]; if (!liar || card) row[p === 2 && !card ? 1 : p === 0 && card ? 1 : p] += 95; else row[0] += told === 0 ? 95 : 80; return row; };
const claimR = [0, 1, 1].map(l => [0, 1].map(card => [0, 1, 2].map(p => [0, 1, 2, 3].map(t => R(l, card, p, t)))));
const peek = [0, 1, 1].map(l => [0, 1, 2, 3].map(d => { const r = [2, 2, 2, 2, 2]; r[d] += l ? 40 : 95; if (l) { r[1] += 20; r[0] += 15; } return r; }));
const b = [.15, .3, .45, .6, .75, .88].map(yes);
const vote = [[b, b, b], [[.2, .3, .4, .5, .6, .7].map(yes), [.4, .5, .6, .7, .85, .95].map(yes), Array(6).fill(yes(.97))], [[.2, .3, .4, .5, .6, .7].map(yes), [.4, .5, .6, .7, .85, .95].map(yes), Array(6).fill(yes(.97))]];
const pick = [[[1, 1], [.8, .6], [.9, .7]], [[1, 1], [1, 1], [1, 2.5]], [[1, 1], [1.2, .8], [1, 1]]];
const banish = [[.7, 1.6, 1.6], [1, 1, 0.02], [1, .1, 1]];
const win = [0, 1, 2, 3, 4].map(H => [0, 1, 2, 3, 4, 5].map(T => 1 / (1 + Math.exp(-(.1 + .55 * H - .5 * T + (H === 4 ? .4 : 0))))));
writeTables({ drop, thorn, claimS, claimR, peek, vote, pick, banish, win, value: [-.8, -2.5, -.5, -.8] });
