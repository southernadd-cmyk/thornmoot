// One player's mind. It learns only through observe(), which is given public events and the private ones
// addressed to its own seat. Hearthfolk work from what they believe. The thorn side knows who is who, so it
// instead keeps two other pictures: what the table believes (pub) and what an honest person in its chair,
// who had really seen what it claims to have seen, would believe (cover). It bluffs from those.
import { Filter, roleIn } from './filter.mjs';
import { P, hearthWin, thornWin, sigmoid, voteBucket, govKind } from './model.mjs';
import { claimsS, claimsR, implied, nextSeat, SEATS } from './rules.mjs';

// Dials for the balance of the game, set by tournament (tools/selfplay.mjs).
export const DIALS = { cover: .5, pivot: 3, votes: .1, picks: .1, pickCover: .35, caught: .06, read: .5, bold: .05 };
const seatsOf = v => v.alive.flatMap((a, i) => a ? [i] : []);
export function choices(v, s) { const n = seatsOf(v).length; return seatsOf(v).filter(i => i !== s && i !== v.lastC && (n <= 5 || i !== v.lastS)); }
const lay = (v, card) => card ? [v.H + 1, v.T] : [v.H, v.T + 1];
const mean = l => l.reduce((a, b) => a + b, 0) / l.length;

// How good a government looks to an honest mind holding these beliefs.
export function worth(f, v, s, c) { const o = f.forecast(s, c, v); return o.good * hearthWin(v.H + 1, v.T) + o.bad * hearthWin(v.H, v.T + 1); }
function without(f, v) { // and how good it looks to turn it down
  if (v.unrest >= 2) { const t = f.hearthOnTop(); return t * hearthWin(v.H + 1, v.T) + (1 - t) * hearthWin(v.H, v.T + 1); }
  const ns = nextSeat(v.alive, v.speaker), w = choices(v, ns).map(c => worth(f, v, ns, c));
  return .65 * Math.max(...w) + .35 * mean(w) - .012 * (v.unrest + 1);
}
export const lean = (f, v, s, c) => worth(f, v, s, c) - without(f, v);

// The shared, public picture: anybody at the table could work this out, so one copy serves every mind.
export class Table {
  constructor() { this.pub = new Filter(); this.track = new Tracker(this.pub); this.cache = new Map(); }
  observe(ev, v) { this.track.observe(ev, v, null, 1); this.cache.clear(); }
  // The table as seen by an honest seat with no secrets.
  honest(seat) { if (!this.cache.has(seat)) { const f = this.pub.clone(); f.weigh(cfg => roleIn(cfg, seat) ? 0 : 1); this.cache.set(seat, f); } return this.cache.get(seat); }
}

// Feeds events into a filter. secrets(kind) gives what this mind saw, or claims to have seen.
class Tracker {
  constructor(f) { this.f = f; this.open = null; }
  replace(g) { this.f.w = g.w; this.f.pile = g.pile; this.f._c = this.f._s = this.f._d = null; }
  sit(priv, credit) {
    const o = this.open, g = o.pre.clone();
    if (o.peek) g.peek(o.s, { d: priv.d, claim: o.claim }, credit);
    else { g.sitting(o, o.ctx, priv, credit); if (o.shuffled) g.reshuffle(o.shuffled.pile, o.shuffled.hearth); }
    this.replace(g);
  }
  observe(ev, v, priv, credit, table = null) {
    const f = this.f; priv ||= {};
    switch (ev.type) {
      case 'nominate': {
        const late = v.T >= 3 ? 1 : 0, all = choices(v, ev.s);
        f.weigh(cfg => { const r = roleIn(cfg, ev.s); return P.pick(r, roleIn(cfg, ev.c), late) / mean(all.map(x => P.pick(r, roleIn(cfg, x), late))); }, credit * DIALS.picks);
        break;
      }
      case 'vote': {
        const pub = table ? table.pub : f, b = voteBucket(lean(pub, v, ev.s, ev.c));
        f.weigh(cfg => { let l = 1; const kind = govKind(roleIn(cfg, ev.s), roleIn(cfg, ev.c), v.T);
          ev.votes.forEach((y, i) => { if (y !== null) { const r = roleIn(cfg, i); l *= P.vote(r, r ? kind : 0, b, y); } }); return l; }, credit * DIALS.votes);
        break;
      }
      case 'notKing': f.weigh(cfg => cfg[1] === ev.seat ? 0 : 1); break;
      case 'enact': this.open = { pre: f.clone(), ctx: { H: v.H, T: v.T }, s: ev.s, c: ev.c, card: ev.card }; this.sit(priv, credit); break;
      case 'claimS': this.open.claimS = ev.d; this.sit(priv, credit); break;
      case 'claimR': this.open.claimR = ev.r; this.sit(priv, credit); break;
      case 'peek': this.open = { pre: f.clone(), peek: true, s: ev.s }; break;
      case 'peekClaim': this.open.claim = ev.d; this.sit(priv, credit); break;
      case 'reshuffle': if (this.open && !this.open.peek && this.open.claimS === undefined) this.open.shuffled = ev; f.reshuffle(ev.pile, ev.hearth); break;
      case 'chaos': f.chaos(ev.card); break;
      case 'banish': if (!ev.king) {
        const others = seatsOf(v).filter(x => x !== ev.s);
        f.weigh(cfg => { if (cfg[1] === ev.x) return 0; const r = roleIn(cfg, ev.s); return P.banish(r, roleIn(cfg, ev.x)) / mean(others.map(x => P.banish(r, roleIn(cfg, x)))); }, 1);
      } break;
      case 'veto': if (ev.agreed) { f.thrown(priv); this.open = null; } break;
      case 'doubt': {
        f.weigh(cfg => roleIn(cfg, ev.who) ? (ev.pressure ? 1.025 : 1.14) : 1, credit);
        break;
      }
      case 'word': { // somebody named a suspect or a friend out loud: a nudge, no more
        const weight = (cfg, against) => {
          const a = roleIn(cfg, ev.who), b = roleIn(cfg, ev.about);
          return a && b ? (against ? .8 : 1.15) : a ? (against ? 1.05 : .97) : b ? (against ? 1.12 : .9) : 1;
        };
        f.weigh(cfg => weight(cfg, ev.against) / (ev.previous == null ? 1 : weight(cfg, ev.previous)), credit);
        break;
      }
      case 'reply': f.weigh(cfg => roleIn(cfg, ev.who) ? { good: .92, odd: 1.08, dodge: 1.3 }[ev.how] : 1, credit); break; // how the player took a question
      case 'slip': f.weigh(cfg => roleIn(cfg, ev.who) ? 1.6 : 1, credit); break; // a story that changed
    }
  }
}

export class Mind {
  constructor({ seat, role, partner = null, who, rng, table }) {
    Object.assign(this, { seat, role, partner, who, rng, table });
    this.own = new Filter({ self: seat, role, partner });
    this.cover = role ? new Filter({ self: seat, role: 0 }) : this.own;
    const h = Array.from({ length: SEATS }, () => (rng() + rng() - 1) * (who.hunch || 0));
    this.cover.weigh(cfg => Math.exp(h[cfg[0]] + h[cfg[1]]));
    this.tracks = role ? [new Tracker(this.own), new Tracker(this.cover)] : [new Tracker(this.own)];
    this.saw = {}; this.notes = []; this.told = []; this.votes = []; // told: every claim it has made, so it can keep its story straight
  }
  lied(sat) { const x = this.told.find(y => y.round === sat.round && y.type !== 'peekClaim'); return !!x && (x.type === 'claimS' ? x.d !== x.saw.d : x.r !== x.saw.p); }
  king() { return this.role === 2 ? this.seat : this.partner; }
  sworn() { return this.role === 1 ? this.seat : this.partner; }

  observe(ev, v) {
    const me = this.seat;
    if (ev.to !== undefined && ev.to !== me) throw new Error('A mind was shown something private to somebody else');
    if (ev.type === 'drew') { this.saw = { d: ev.d }; return; }
    if (ev.type === 'passed' || ev.type === 'got') { this.saw.p = ev.p; return; }
    if (ev.type === 'peeked') { this.saw = { d: ev.d }; this.tracks.forEach(t => { if (t.f === this.own) t.sit(this.saw, 1); }); return; }
    if (ev.type === 'word' && ev.who === me && ev.against && this.promised?.about === ev.about) this.promised = null;
    if (ev.type === 'vote') this.ballot = { round: v.round, sus: this.cover.suspicion().thorn.slice() };
    const before = this.cover.suspicion().thorn.slice();
    if (ev.type === 'nominate') { if (ev.s === me && this.promised && choices(v, me).includes(this.promised.about)) this.promised = null; this.saw = {}; this.cover.fade(this.who.memory ?? 1); }
    const inIt = ev.s === me || ev.c === me || (this.open && (this.open.s === me || this.open.c === me));
    if (ev.type === 'enact' || ev.type === 'peek') this.open = ev;
    let pretend = {};
    if (ev.type === 'claimS' && ev.s === me) this.story = ev.d === null ? {} : { d: ev.d, p: implied(ev.d) };
    if (ev.type === 'claimR' && ev.c === me) this.story = ev.r === null ? {} : { p: ev.r };
    if (ev.type === 'peekClaim' && ev.s === me) this.story = ev.d === null ? {} : { d: ev.d };
    if (ev.type === 'enact' || ev.type === 'peek') this.story = {};
    if (this.role) pretend = this.story || {};
    for (const t of this.tracks) t.observe(ev, v, !inIt ? {} : t.f === this.own ? this.saw : pretend, t.f === this.own && this.role ? 1 : (this.who.credit ?? 1) * DIALS.read, this.table);
    const after = this.cover.suspicion().thorn, delta = after.map((x, i) => x - before[i]);
    if (['enact', 'claimS', 'claimR', 'peekClaim', 'vote', 'banish', 'notKing', 'slip', 'nominate', 'word', 'reply', 'doubt'].includes(ev.type)) this.notes.push({ ev, round: v.round, delta });
    if (ev.type === 'claimS' && ev.s === me || ev.type === 'claimR' && ev.c === me || ev.type === 'peekClaim' && ev.s === me) this.told.push({ round: v.round, ...ev, saw: { ...this.saw } });
  }

  // Softmax over scored options: near-equal options get mixed, bad ones almost never happen.
  choose(options, score, temp = this.who.temp ?? .02) {
    const s = options.map(score), top = Math.max(...s), w = s.map(x => Math.exp((x - top) / Math.max(temp, 1e-4)));
    let r = this.rng() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < w.length; i++) if ((r -= w[i]) <= 0) return options[i];
    return options[s.indexOf(top)];
  }
  standing(pub, H, T) { const s = pub.suspicion().thorn; return thornWin(H, T, s[this.king()], s[this.sworn()]); }

  approval(v, s, c) { // chance a government gets in, judged from the public picture
    let dist = [1]; const all = seatsOf(v);
    for (const i of all) {
      const side = i === this.seat ? 1 : this.role && i === this.partner ? .85 : sigmoid((lean(this.table.honest(i), v, s, c) + .025) / .04);
      const next = Array(dist.length + 1).fill(0);
      dist.forEach((x, k) => { next[k] += x * (1 - side); next[k + 1] += x * side; }); dist = next;
    }
    return dist.reduce((a, x, k) => a + (k * 2 > all.length ? x : 0), 0);
  }

  // The cost of going back on a public commitment is small compared with
  // losing the game. Careful speakers and liars protecting a cover feel it most.
  consistency(x, v) {
    const p = this.promised;
    if (!p || p.about !== x) return 0;
    const shift = this.cover.suspicion().thorn[x] - p.risk;
    const stale = Math.pow(this.who.memory, v.round - p.round);
    return Math.max(0, .014 - .10 * shift) * stale * (1 - this.who.slip) * (this.role ? 1.25 : 1);
  }
  nominate(v) {
    const me = this.seat, options = choices(v, me);
    if (!this.role) {
      const no = without(this.own, v);
      return this.choose(options, c => { const a = this.approval(v, me, c); return a * worth(this.own, v, me, c) + (1 - a) * (no - .03) + this.consistency(c, v); }, this.who.temp * .6);
    }
    const seem = options.map(c => worth(this.cover, v, me, c)), best = Math.max(...seem), now = this.standing(this.table.pub, v.H, v.T);
    return this.choose(options, c => {
      const a = this.approval(v, me, c), o = this.own.forecast(me, c, v);
      const after = card => { const f = this.table.pub.clone(); f.sitting({ s: me, c, card }, v); return this.standing(f, ...lay(v, card)); };
      const yes = o.crown + (o.good ? o.good * after(1) : 0) + (o.bad ? o.bad * after(0) : 0);
      return a * yes + (1 - a) * (now - .03) - DIALS.pickCover * (best - seem[options.indexOf(c)]) + this.consistency(c, v);
    });
  }
  vote(v) {
    const { speaker: s, steward: c } = v, honest = lean(this.cover, v, s, c) + .02 + (this.who.easy || 0) * .5;
    this.lastLean = honest;
    if (s === this.seat) { this.lastLean = Math.max(honest, .001); return true; } // nobody turns down their own choice
    if (!this.role) return this.rng() < sigmoid(honest / Math.max(this.who.temp, .001));
    const o = this.own.forecast(s, c, v), now = this.table.pub;
    if (o.crown) return true;
    const val = card => this.standing(now, ...lay(v, card));
    const yes = o.good * val(1) + o.bad * val(0);
    let no; if (v.unrest >= 2) { const t = this.own.hearthOnTop(); no = t * val(1) + (1 - t) * val(0); }
    else { const ns = nextSeat(v.alive, s), w = choices(v, ns).map(x => { const q = this.own.forecast(ns, x, v); return q.crown * .4 + (q.good * val(1) + q.bad * val(0)) * (1 - q.crown * .4); }); no = mean(w) + .01; }
    return this.rng() < sigmoid((DIALS.pivot * (yes - no) + DIALS.cover * honest) / Math.max(this.who.temp, .001));
  }

  // What it would cost to have a law go up and then tell each possible story about it.
  // `caught`: an honest partner in government who knows the story is false will never vote with us again.
  tellS(pre, v, c, card, p) {
    return claimsS(card).filter(d => d !== null).map(d => {
      const mate = c === this.partner, r = mate ? (claimsR(card).includes(implied(d)) ? implied(d) : card) : p;
      const f = pre.clone(); f.sitting({ s: this.seat, c, card, claimS: d, claimR: claimsR(card).includes(r) ? r : null }, v);
      return { d, score: this.standing(f, ...lay(v, card)) - (!mate && implied(d) !== p ? DIALS.caught : 0) };
    });
  }
  tellR(pre, v, s, card, p, told) {
    return claimsR(card).filter(r => r !== null).map(r => {
      const f = pre.clone(); f.sitting({ s, c: this.seat, card, claimS: told, claimR: r }, v);
      return { r, score: this.standing(f, ...lay(v, card)) - (s !== this.partner && r !== p ? DIALS.caught : 0) };
    });
  }
  best(list) { return Math.max(...list.map(x => x.score)); }

  // cards: the three drawn. Returns the card thrown away.
  discard(v, cards) {
    const d = cards.reduce((a, b) => a + b, 0);
    if (d === 0) return 0; if (d === 3) return 1;
    if (!this.role) return 0;
    const c = v.steward, mate = c === this.partner, pre = this.table.pub;
    const score = drop => {
      const p = d - drop, laysThorn = p === 0 ? 1 : p === 2 ? 0 : mate ? .75 : .02;
      const end = card => lay(v, card)[1] >= 6 ? 1 : lay(v, card)[0] >= 5 ? 0 : this.best(this.tellS(pre, v, c, card, p));
      return laysThorn * (laysThorn ? end(0) + this.who.bold + DIALS.bold : 0) + (1 - laysThorn) * (laysThorn < 1 ? end(1) : 0);
    };
    return this.choose([0, 1], score);
  }
  enact(v, cards) {
    const p = cards[0] + cards[1];
    if (p !== 1) return cards[0];
    if (!this.role) return 1;
    if (v.T === 5) return 0; if (v.H === 4) return 0;
    const s = v.speaker, told = s === this.partner ? [0, 1] : [1, 1];
    return this.choose([0, 1], card => this.best(this.tellR(this.table.pub, v, s, card, 1, card ? 1 : told[card])) + (card ? 0 : this.who.bold + DIALS.bold));
  }
  claimS(v, before) {
    if (!this.role) return this.saw.d;
    return this.choose(this.tellS(this.tableBefore, before, v.steward, this.open.card, this.saw.p), x => x.score).d;
  }
  claimR(v, before, told) {
    const card = this.open.card;
    if (!this.role) return this.saw.p;
    return this.choose(this.tellR(this.tableBefore, before, v.speaker, card, this.saw.p, told), x => x.score).r;
  }
  peekClaim() { // an honest peeker says what they saw; the thorn side sets up the next government
    const d = this.saw.d; if (!this.role) return d;
    return this.choose([0, 1, 2], x => -.04 * Math.abs(x - d) + (x === 1 ? .015 : 0) - (x === 0 && d ? .02 : 0), .025);
  }
  askVeto(v, cards) { const p = cards[0] + cards[1]; return this.role ? p === 2 : p === 0; }
  answerVeto(v) {
    const p = this.saw.p, c = v.steward;
    if (this.role) return p === 2 || (p === 1 && c !== this.partner);
    return p === 0 || this.own.suspicion().thorn[c] < .3 && p < 2;
  }
  banish(v) {
    const me = this.seat, options = seatsOf(v).filter(i => i !== me);
    if (!this.role) { const s = this.own.suspicion(); return this.choose(options, x => s.king[x] + .45 * s.sworn[x], this.who.temp * 1.2); }
    const cover = this.cover.suspicion();
    return this.choose(options.filter(i => i !== this.partner), x => {
      const f = this.table.pub.clone(); f.weigh(cfg => cfg[1] === x ? 0 : P.banish(roleIn(cfg, me), roleIn(cfg, x)));
      return this.standing(f, v.H, v.T) + .15 * (1 - this.table.pub.suspicion().thorn[x]) + .35 * (cover.king[x] + .45 * cover.sworn[x]);
    });
  }
}
