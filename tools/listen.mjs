// node tools/listen.mjs [seed] [role]: a scripted player's game, showing only the talk. Thorn-side goblins are starred.
import { Session } from '../js/session.mjs'; import { makeRng } from '../js/rules.mjs'; import { FOLK } from '../js/folk.mjs';
const seed = +process.argv[2] || 7, s = new Session({ seed, role: +process.argv[3] || 0 }), rng = makeRng(seed), pick = l => l[Math.floor(rng() * l.length)], g = s.moot.g, star = t => t.replace(/\w+/g, w => { const i = FOLK.findIndex(f => f.name === w); return i > 0 && g.roles[i] ? w + '*' : w; });
while (!s.over) {
  const x = s.screen(); if (['asked', 'took'].includes(s.page) && !s.sub || s.sub?.k === 'answer') console.log(`${g.round}. ${star(x.title)} [${x.focus.mood}] ${x.text}`); else if (s.page === 'news' && !s.sub && s.asked === 0) console.log('   ' + x.text);
  const real = x.choices.filter(c => !['back', 'book', 'speak'].includes(c.id) && !c.id.startsWith('more')), ask = real.find(c => c.id === 'ask'), c = s.sub?.k === 'answer' ? x.choices.at(-1) : ask && s.asked < 1 && s.page === 'news' ? ask : pick(real.filter(c => c !== ask).length ? real.filter(c => c !== ask) : real); if (c.move) s.move(c.move); else s.sub = c.sub;
}
console.log(s.screen().text);
