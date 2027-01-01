// Runs a moot: owns the true state, tells each mind only what its seat may know, and asks minds for decisions.
// `asks` returns what is needed next; seats listed in `people` are left for a person (or a test) to answer.
import * as R from './rules.mjs';
import { Mind, Table, choices } from './mind.mjs';
import { reversals } from './record.mjs';
import { FOLK } from './folk.mjs';

export class Moot {
  constructor({ seed = Date.now(), role = null, people = [0], folk = FOLK, inquiry = true } = {}) {
    this.inquiry = inquiry; this.asked = []; this.rng = R.makeRng(seed); this.g = R.newGame(this.rng, { role }); this.people = people; this.log = []; this.table = new Table();
    this.sittings = []; this.peeks = []; this.picks = []; this.said = []; this.banished = []; this.challenges = []; this.heard = {}; this.voteUnrest = 0; this.lastVote = null; // the public record, which talk is made from
    const roles = this.g.roles, plain = { temp: .02, memory: 1, credit: 1, hunch: 0, bold: 0, easy: 0, slip: 0 };
    this.minds = roles.map((role, seat) => new Mind({ seat, role, partner: role ? roles.indexOf(3 - role) : null, who: { ...plain, ...folk[seat] }, rng: R.makeRng(this.rng() * 2 ** 32), table: this.table }));
    this.chat = R.makeRng(this.rng() * 2 ** 32);
  }
  get view() { return R.publicView(this.g); }
  tell(events, v) {
    for (let ev of events) {
      // Hearing the same opinion twice isn't independent corroboration. A reversal
      // cancels the old nudge before applying the new one.
      if (this.inquiry && ev.type === 'word') {
        const prior = this.log.findLast(e => e.type === 'word' && e.who === ev.who && e.about === ev.about);
        if (prior) ev = { ...ev, previous: prior.against };
      }
      if (ev.to !== undefined) { this.minds[ev.to].observe(ev, v); this.log.push(ev); continue; }
      if (ev.type === 'enact') { const pre = this.table.pub.clone(); for (const m of this.minds) m.tableBefore = pre; this.before = v; }
      this.minds.forEach((m, i) => { if (this.g.alive[i] || ev.type === 'banish') m.observe(ev, v); });
      this.record(ev, v); this.table.observe(ev, v); this.log.push({ ...ev, round: v.round });
    }
    if (this.inquiry && events.some(e => e.type === 'nominate' || e.type === 'vote')) {
      // Once per commitment, not once per question. Even an honest voter can
      // have a reason to compromise, especially just before a crowd law.
      const doubts = [...new Set(this.said.map(w => w.who))].flatMap(who =>
        reversals(this, who).filter(r => r.round === v.round && events.some(e =>
          e.type === (r.kind === 'contra' ? 'vote' : 'nominate')))
          .map(r => ({ type: 'doubt', who, about: r.about, kind: r.kind, pressure: v.unrest >= 2 })));
      if (doubts.length) this.tell(doubts, v);
    }
    return events;
  }
  record(ev, v) {
    if (ev.type === 'nominate') this.picks.push({ at: this.log.length, round: v.round, s: ev.s, c: ev.c, could: choices(v, ev.s) });
    if (ev.type === 'vote') { this.lastVote = { ...ev, round: v.round }; this.voteUnrest = v.unrest; }
    if (ev.type === 'banish') this.banished.push({ round: v.round, s: ev.s, x: ev.x });
    if (ev.type === 'enact') this.sittings.push({ round: v.round, s: ev.s, c: ev.c, card: ev.card });
    if (ev.type === 'claimS') this.sittings.at(-1).claimS = ev.d;
    if (ev.type === 'claimR') this.sittings.at(-1).claimR = ev.r;
    if (ev.type === 'chaos') this.crowdLaw = { round: v.round, card: ev.card };
    if (ev.type === 'peekClaim') this.peeks.push({ round: v.round, s: ev.s, d: ev.d });
  }
  do(action) { const v = this.view; return this.tell(R.act(this.g, action, this.rng), v); }
  // Whose decision is next.
  actor() { const p = this.g.phase; return p === 'over' ? null : p === 'vote' ? 'all' : p === 'enact' || p === 'claimR' ? this.g.steward : this.g.speaker; }
  // Lets the minds act once. Returns null when a person has to decide.
  step() {
    const g = this.g, who = this.actor(), v = this.view;
    if (who === null) return null;
    if (who === 'all') {
      if (this.people.some(i => g.alive[i])) return null;
      return this.do({ type: 'vote', votes: this.ballots() });
    }
    if (this.people.includes(who)) return null;
    return this.decide(this.minds[who], v);
  }
  ballots(extra = {}) { const v = this.view; return this.g.alive.map((a, i) => !a ? null : i in extra ? extra[i] : this.minds[i].vote(v)); }
  decide(m, v) {
    const g = this.g;
    switch (g.phase) {
      case 'nominate': return this.do({ type: 'nominate', seat: m.nominate(v) });
      case 'discard': return this.do({ type: 'discard', card: m.discard(v, [...g.hand]) });
      case 'enact':
        if (R.canAskVeto(g) && m.askVeto(v, [...g.hand])) return this.tell(R.askVeto(g), v);
        return this.do({ type: 'enact', card: m.enact(v, [...g.hand]) });
      case 'veto': return this.do({ type: 'veto', agree: m.answerVeto(v) });
      case 'claimS': return this.do({ type: 'claimS', d: m.claimS(v, this.before) });
      case 'claimR': return this.do({ type: 'claimR', r: m.claimR(v, this.before, this.log.findLast(e => e.type === 'claimS').d) });
      case 'peekClaim': return this.do({ type: 'peekClaim', d: m.peekClaim(v) });
      case 'banish': return this.do({ type: 'banish', seat: m.banish(v) });
    }
  }
}
