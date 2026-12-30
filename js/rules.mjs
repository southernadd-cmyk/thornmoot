// The rules of the moot, with no screen code and no AI in it. Cards are 1 (a Hearth law) or 0 (a Thorn law).
// Roles: 0 Hearthfolk, 1 the Thornsworn, 2 the Briar King. Every state change is reported as an event;
// events with `to` are private to that seat and must never reach anybody else's mind.
export const HEARTH = 0, SWORN = 1, KING = 2;
export const SEATS = 6, HEARTH_CARDS = 6, THORN_CARDS = 11, HEARTH_GOAL = 5, THORN_GOAL = 6;

export function makeRng(seed) {
  let a = seed >>> 0;
  const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  r.save = () => a; r.load = v => { a = v; };
  return r;
}
export function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}

// role: the role seat 0 must have, or null for a fair deal.
export function newGame(rng, { role = null } = {}) {
  const roles = shuffle([0, 0, 0, 0, 1, 2], rng);
  if (role !== null && roles[0] !== role) { const j = roles.indexOf(role); [roles[0], roles[j]] = [roles[j], roles[0]]; }
  return {
    roles, deck: shuffle([...Array(HEARTH_CARDS).fill(1), ...Array(THORN_CARDS).fill(0)], rng), discard: [],
    H: 0, T: 0, unrest: 0, alive: Array(SEATS).fill(true), speaker: Math.floor(rng() * SEATS), steward: null,
    lastS: null, lastC: null, phase: 'nominate', hand: null, vetoRefused: false, round: 1, winner: null, why: null,
  };
}

export const living = g => g.alive.flatMap((a, i) => a ? [i] : []);
export const nextSeat = (alive, from) => { let i = from; do i = (i + 1) % SEATS; while (!alive[i]); return i; };
export function eligible(g, speaker = g.speaker) {
  const n = living(g).length;
  return living(g).filter(i => i !== speaker && i !== g.lastC && (n <= 5 || i !== g.lastS));
}
export const powerAt = T => T === 3 ? 'peek' : T === 4 || T === 5 ? 'banish' : null;
const count = cards => cards.reduce((a, b) => a + b, 0);

// What everybody can see. Minds are given this and never the state itself.
export function publicView(g) {
  return { H: g.H, T: g.T, unrest: g.unrest, alive: [...g.alive], speaker: g.speaker, steward: g.steward, lastS: g.lastS, lastC: g.lastC, phase: g.phase, round: g.round, pile: g.deck.length, vetoRefused: g.vetoRefused };
}

function finish(g, winner, why, ev) { g.winner = winner; g.why = why; g.phase = 'over'; ev.push({ type: 'over', winner, why }); }
function reshuffle(g, rng, ev) {
  if (g.deck.length >= 3) return;
  g.deck = shuffle([...g.deck, ...g.discard], rng); g.discard = [];
  ev.push({ type: 'reshuffle', pile: g.deck.length, hearth: HEARTH_CARDS - g.H });
}
function lay(g, card, ev) {
  if (card) g.H++; else g.T++;
  if (g.H >= HEARTH_GOAL) finish(g, 'hearth', 'laws', ev);
  else if (g.T >= THORN_GOAL) finish(g, 'thorn', 'laws', ev);
}
function newRound(g) { g.speaker = nextSeat(g.alive, g.speaker); g.steward = null; g.hand = null; g.vetoRefused = false; g.phase = 'nominate'; g.round++; }
function setback(g, rng, ev) {
  g.unrest++;
  if (g.unrest >= 3) {
    const card = g.deck.pop();
    g.unrest = 0; g.lastS = g.lastC = null;
    ev.push({ type: 'chaos', card });
    lay(g, card, ev);
    if (g.phase === 'over') return;
    reshuffle(g, rng, ev);
  }
  newRound(g);
}
const need = (ok, what) => { if (!ok) throw new Error('Not allowed: ' + what); };

// Applies one action and returns the events it caused, in order.
export function act(g, a, rng) {
  const ev = [];
  need(a.type === g.phase, `${a.type} during ${g.phase}`);
  const s = g.speaker, c = g.steward;
  switch (a.type) {
    case 'nominate':
      need(eligible(g).includes(a.seat), 'that Steward');
      g.steward = a.seat; g.phase = 'vote';
      ev.push({ type: 'nominate', s, c: a.seat });
      break;
    case 'vote': { // votes: one true or false for each seat; null for anyone banished
      const yes = living(g).filter(i => { need(typeof a.votes[i] === 'boolean', 'a missing vote'); return a.votes[i]; }).length;
      const passed = yes * 2 > living(g).length;
      ev.push({ type: 'vote', s, c, votes: a.votes.map((v, i) => g.alive[i] ? v : null), passed });
      if (!passed) { setback(g, rng, ev); break; }
      if (g.T >= 3) {
        if (g.roles[c] === KING) { finish(g, 'thorn', 'crowned', ev); break; }
        ev.push({ type: 'notKing', seat: c });
      }
      g.lastS = s; g.lastC = c;
      g.hand = [g.deck.pop(), g.deck.pop(), g.deck.pop()]; g.phase = 'discard';
      ev.push({ type: 'drew', to: s, d: count(g.hand) });
      break;
    }
    case 'discard': case 'enact': {
      const i = g.hand.indexOf(a.card); need(i >= 0, 'a card not in hand');
      if (a.type === 'discard') {
        g.discard.push(...g.hand.splice(i, 1)); g.phase = 'enact';
        ev.push({ type: 'passed', to: s, p: count(g.hand) }, { type: 'got', to: c, p: count(g.hand) });
      } else {
        g.hand.splice(i, 1); g.discard.push(...g.hand); g.hand = null; g.unrest = 0;
        ev.push({ type: 'enact', s, c, card: a.card });
        lay(g, a.card, ev);
        if (g.phase !== 'over') { reshuffle(g, rng, ev); g.laid = a.card; g.phase = 'claimS'; }
      }
      break;
    }
    case 'veto': // the Speaker's answer; the Steward asks with askVeto()
      ev.push({ type: 'veto', s, c, agreed: a.agree });
      if (a.agree) { g.discard.push(...g.hand); g.hand = null; reshuffle(g, rng, ev); setback(g, rng, ev); }
      else { g.vetoRefused = true; g.phase = 'enact'; }
      break;
    case 'claimS': // what the Speaker says they drew: 0 to 3 Hearth laws, or null for no comment
      need(claimsS(g.laid).includes(a.d), 'that claim');
      ev.push({ type: 'claimS', s, d: a.d }); g.phase = 'claimR';
      break;
    case 'claimR': // what the Steward says they were handed: 0 to 2, or null
      need(claimsR(g.laid).includes(a.r), 'that claim');
      ev.push({ type: 'claimR', c, r: a.r });
      if (!g.laid && powerAt(g.T) === 'peek') { g.phase = 'peekClaim'; const top = g.deck.slice(-3); ev.push({ type: 'peek', s }, { type: 'peeked', to: s, d: count(top) }); }
      else if (!g.laid && powerAt(g.T) === 'banish') g.phase = 'banish';
      else newRound(g);
      break;
    case 'peekClaim':
      need([0, 1, 2, 3, null].includes(a.d), 'that claim');
      ev.push({ type: 'peekClaim', s, d: a.d }); newRound(g);
      break;
    case 'banish':
      need(g.alive[a.seat] && a.seat !== s, 'that seat');
      g.alive[a.seat] = false;
      ev.push({ type: 'banish', s, x: a.seat, king: g.roles[a.seat] === KING });
      if (g.roles[a.seat] === KING) finish(g, 'hearth', 'banished', ev); else newRound(g);
      break;
    default: need(false, a.type);
  }
  return ev;
}
export const canAskVeto = g => g.phase === 'enact' && g.T >= 5 && !g.vetoRefused;
export function askVeto(g) { need(canAskVeto(g), 'a veto'); g.phase = 'veto'; return [{ type: 'vetoAsked', c: g.steward }]; }
// Claims that do not contradict the law everybody just saw go up.
export const claimsS = card => card ? [1, 2, 3, null] : [0, 1, 2, null];
export const claimsR = card => card ? [1, 2, null] : [0, 1, null];
// The hand an honest Speaker would have passed on from that draw.
export const implied = d => d === null ? null : Math.min(d, 2);
