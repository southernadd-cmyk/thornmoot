// How often an answer rests on a real event, by round, over many games. node tools/evidence.mjs
import { Session } from '../js/session.mjs'; import { makeRng } from '../js/rules.mjs'; import { questions, answer } from '../js/talk.mjs';
const got = {};
for (let seed = 0; seed < 60; seed++) { const s = new Session({ seed, role: 0 }), rng = makeRng(seed); for (let k = 0; !s.over && k < 300; k++) { const c = s.screen().choices.filter(c => c.move), g = s.moot.g; if (s.page === 'news' && g.alive[0]) for (let t = 1; t < 6; t++) if (g.alive[t]) for (const q of questions(s.moot, t)) if (['least', 'most', 'vote', 'about', 'me'].includes(q.id)) { if (q.id === 'about') q.x = q.who[0]; const n = answer(s.moot, t, q).note, r = Math.min(6, g.round - 1), key = q.id + ' round ' + r; (got[key] ||= [0, 0])[1]++; if (/is true/.test(n)) got[key][0]++; }
  s.move(c[Math.floor(rng() * c.length)].move); } }
for (const k of Object.keys(got).sort()) console.log(k, Math.round(got[k][0] / got[k][1] * 100) + '% with a real reason');

