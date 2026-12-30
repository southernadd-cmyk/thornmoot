// The belief tracker: exact Bayesian filtering over every arrangement of the two hidden roles (30) and
// how many Hearth laws are left in the pile (0 to 6), with a peeked hand kept waiting when there is one.
// It is told only what its owner could know. How each role tends to behave comes from the model tables.
import { SEATS, HEARTH_CARDS, implied } from './rules.mjs';
import { P } from './model.mjs';

export const CONFIGS = [];
for (let a = 0; a < SEATS; a++) for (let k = 0; k < SEATS; k++) if (a !== k) CONFIGS.push([a, k]);
const NC = CONFIGS.length, NH = HEARTH_CARDS + 1, NP = 5, NONE = 4, SIZE = NC * NH * NP;
export const roleIn = (cfg, seat) => cfg[0] === seat ? 1 : cfg[1] === seat ? 2 : 0;
const at = (c, h, p) => (c * NH + h) * NP + p;

const choose = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
const HYPER = {}; // chance of d Hearth laws in a hand of three from n cards, h of them Hearth
export function hyper(h, n, d) { const k = (h * 32 + n) * 4 + d; return HYPER[k] ??= choose(h, d) * choose(n - h, 3 - d) / choose(n, 3); }
export const stage = (T, H) => (T >= 5 ? 3 : T >= 3 ? 2 : T === 2 ? 1 : 0) * 2 + (H === 4 ? 1 : 0);

export class Filter {
  // known: {self, role, partner}; a Hearthfolk mind passes only self, the public passes nothing
  constructor(known = null) {
    this.w = new Float64Array(SIZE); this.pile = 17;
    CONFIGS.forEach((cfg, c) => {
      if (known) {
        if (roleIn(cfg, known.self) !== known.role) return;
        if (known.role && roleIn(cfg, known.partner) !== 3 - known.role) return;
      }
      this.w[at(c, HEARTH_CARDS, NONE)] = 1;
    });
    this.normalise();
  }
  clone() { const f = Object.create(Filter.prototype); f.w = this.w.slice(); f.pile = this.pile; return f; }
  normalise() { let s = 0; for (const x of this.w) s += x; if (!(s > 0)) return false; for (let i = 0; i < SIZE; i++) this.w[i] /= s; return true; }
  configs() { if (this._c) return this._c; const m = new Float64Array(NC); for (let i = 0; i < SIZE; i++) m[i / (NH * NP) | 0] += this.w[i]; return this._c = m; }
  // For each seat: the chance of being the Thornsworn, and of being the Briar King.
  suspicion() {
    if (this._s) return this._s;
    const sworn = Array(SEATS).fill(0), king = Array(SEATS).fill(0), m = this.configs();
    CONFIGS.forEach(([a, k], c) => { sworn[a] += m[c]; king[k] += m[c]; });
    return this._s = { sworn, king, thorn: sworn.map((x, i) => x + king[i]) };
  }
  draws() { // per arrangement: the chance of each next hand (d = 0..3), times the arrangement's weight
    if (this._d) return this._d;
    const out = new Float64Array(NC * 4);
    for (let c = 0; c < NC; c++) for (let h = 0; h < NH; h++) for (let p = 0; p < NP; p++) {
      const w = this.w[at(c, h, p)]; if (!w) continue;
      if (p !== NONE) out[c * 4 + p] += w; else for (let d = 0; d < 4; d++) out[c * 4 + d] += w * hyper(h, this.pile, d);
    }
    return this._d = out;
  }
  hearthOnTop() { let s = 0; for (let c = 0; c < NC; c++) for (let h = 0; h < NH; h++) for (let p = 0; p < NP; p++) { const w = this.w[at(c, h, p)]; if (w) s += w * (p === NONE ? h / this.pile : p / 3); } return s; }

  // Replaces the weights. `weight` below 1 means this mind takes the evidence less than literally;
  // it scales what the evidence says about people, never what it says about the pile.
  take(next, weight = 1) {
    if (weight !== 1) {
      const m = this.configs(), after = new Float64Array(NC);
      for (let i = 0; i < SIZE; i++) after[i / (NH * NP) | 0] += next[i];
      for (let i = 0; i < SIZE; i++) { const c = i / (NH * NP) | 0; if (next[i]) next[i] *= Math.pow(after[c] / m[c], weight - 1); }
    }
    const old = this.w; this.w = next; this._c = this._s = this._d = null;
    if (!this.normalise()) { this.w = old; return false; } // never let impossible evidence break a mind
    return true;
  }
  // Evidence about people only: f(cfg) is how likely it was under that arrangement.
  weigh(f, weight = 1) {
    const l = CONFIGS.map(f), next = this.w.slice();
    for (let i = 0; i < SIZE; i++) if (next[i]) next[i] *= l[i / (NH * NP) | 0];
    return this.take(next, weight);
  }
  // Old evidence fades: memory 1 forgets nothing.
  fade(memory) {
    if (memory >= 1) return;
    const m = this.configs().slice(), next = this.w.slice();
    for (let i = 0; i < SIZE; i++) if (next[i]) next[i] *= Math.pow(m[i / (NH * NP) | 0], memory - 1);
    this.take(next);
  }

  // A sitting: Speaker s, Steward c, the law that went up, and whatever has been claimed so far.
  // ctx: {T, H} before the law. priv: {d, p} this mind saw for itself. A claim left undefined has not been made.
  sitting({ s, c, card, claimS, claimR }, ctx, priv = {}, weight = 1) {
    const next = new Float64Array(SIZE), st = stage(ctx.T, ctx.H);
    const like = new Float64Array(NC * 4);
    CONFIGS.forEach((cfg, i) => {
      const rs = roleIn(cfg, s), rc = roleIn(cfg, c), mate = rs && rc ? 1 : 0;
      for (let d = 0; d < 4; d++) {
        if (priv.d !== undefined && priv.d !== d) continue;
        let sum = 0;
        for (let p = Math.max(0, d - 1); p <= Math.min(2, d); p++) {
          if (priv.p !== undefined && priv.p !== p) continue;
          const pass = d === 0 || d === 3 ? 1 : p === d ? 1 - P.drop(rs, st, d) : P.drop(rs, st, d);
          const thorn = p === 0 ? 1 : p === 2 ? 0 : P.thorn(rc, mate, st);
          let l = pass * (card ? 1 - thorn : thorn);
          if (l && claimS !== undefined) l *= P.claimS(rs, d, p, card, claimS);
          if (l && claimR !== undefined) l *= P.claimR(rc, p, card, implied(claimS), claimR);
          sum += l;
        }
        like[i * 4 + d] = sum;
      }
    });
    for (let i = 0; i < NC; i++) for (let h = 0; h < NH; h++) for (let q = 0; q < NP; q++) {
      const w = this.w[at(i, h, q)]; if (!w) continue;
      for (let d = 0; d < 4; d++) {
        if (d > h) break;
        const l = w * (q === NONE ? hyper(h, this.pile, d) : q === d ? 1 : 0) * like[i * 4 + d];
        if (l) next[at(i, h - d, NONE)] += l;
      }
    }
    const ok = this.take(next, weight); this.pile -= 3; return ok;
  }
  // Three cards went away unseen: a vetoed sitting.
  thrown(priv = {}) {
    const next = new Float64Array(SIZE);
    for (let i = 0; i < NC; i++) for (let h = 0; h < NH; h++) for (let q = 0; q < NP; q++) {
      const w = this.w[at(i, h, q)]; if (!w) continue;
      for (let d = 0; d < 4 && d <= h; d++) if (priv.d === undefined || priv.d === d) next[at(i, h - d, NONE)] += w * (q === NONE ? hyper(h, this.pile, d) : q === d ? 1 : 0);
    }
    this.take(next); this.pile -= 3;
  }
  chaos(card) {
    const next = new Float64Array(SIZE);
    for (let i = 0; i < NC; i++) for (let h = 0; h < NH; h++) for (let q = 0; q < NP; q++) {
      const w = this.w[at(i, h, q)]; if (!w || h < card) continue;
      const up = q === NONE ? h / this.pile : q / 3;
      next[at(i, h - card, NONE)] += w * (card ? up : 1 - up);
    }
    this.take(next); this.pile -= 1;
  }
  reshuffle(pile, hearth) {
    const m = this.configs().slice(); this.w = new Float64Array(SIZE); this.pile = pile; this._c = this._s = this._d = null;
    for (let i = 0; i < NC; i++) this.w[at(i, hearth, NONE)] = m[i];
  }
  // The Speaker looked at the top three. d if this mind saw them; claim once one has been made.
  peek(s, { d, claim } = {}, weight = 1) {
    const next = new Float64Array(SIZE);
    CONFIGS.forEach((cfg, i) => {
      const r = roleIn(cfg, s);
      for (let h = 0; h < NH; h++) for (let e = 0; e < 4 && e <= h; e++) {
        const w = this.w[at(i, h, NONE)]; if (!w || (d !== undefined && d !== e)) continue;
        next[at(i, h, e)] += w * hyper(h, this.pile, e) * (claim === undefined ? 1 : P.peek(r, e, claim));
      }
    });
    return this.take(next, weight);
  }
  // What a government would probably do: the chance of a Hearth law, and of crowning the King.
  forecast(s, c, ctx) {
    const dr = this.draws(), st = stage(ctx.T, ctx.H); let good = 0, crown = 0;
    CONFIGS.forEach((cfg, i) => {
      const m = dr[i * 4] + dr[i * 4 + 1] + dr[i * 4 + 2] + dr[i * 4 + 3]; if (!m) return;
      const rs = roleIn(cfg, s), rc = roleIn(cfg, c), mate = rs && rc ? 1 : 0;
      if (rc === 2 && ctx.T >= 3) { crown += m; return; }
      const ok = 1 - P.thorn(rc, mate, st), one = P.drop(rs, st, 1), two = P.drop(rs, st, 2);
      good += dr[i * 4 + 1] * (1 - one) * ok + dr[i * 4 + 2] * (1 - two + two * ok) + dr[i * 4 + 3];
    });
    return { good, crown, bad: 1 - good - crown };
  }
}
