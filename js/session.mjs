// One evening at the moot, as a series of screens: {title, text, focus, mood, choices}. No page code here, so
// tests can play it, and a saved game is only a seed and the list of moves made.
import { debrief } from './debrief.mjs';
import { Moot } from './moot.mjs';
import { FOLK } from './folk.mjs';
import { TOWN } from './tale.mjs';
import { MARKS, conflicts, grid, page } from './notebook.mjs';
import { questions, answer, aside, canAsk, amount, challenge, reply } from './talk.mjs';
import { eligible, claimsS, claimsR, canAskVeto, askVeto, implied, powerAt, living } from './rules.mjs';

const who = i => FOLK[i].name, inline = i => i ? who(i) : 'you', ROLE = ['Hearthfolk', 'the Thornsworn', 'the Briar King'];
export const QUESTIONS = 2; // questions the player may ask in each round
// What the two sides and the laws are, in the same words wherever the player meets them.
export const RULES = {
  sides: ['Hearth and Thorn', 'These are the two sides. Hearth is the town: four of the six goblins. Thorn is the Briar King and his one helper. Hearth doesn\'t know who they are. Thorn goblins pretend to be Hearth.'],
  laws: ['What laws do', 'A law is a point for one side. Hearth wins with five Hearth laws, or by banishing the King. Thorn wins with six Thorn laws. Once three Thorn laws are up, Thorn also wins if the King is voted in as Steward.'],
  powers: ['Thorn law powers', 'Some Thorn laws give that round\'s Speaker a power, whichever side they are on.\n3rd: look at the next three laws.\n4th and 5th: banish a goblin.\nAfter the 5th, a Steward may ask to burn both laws.\nHearth laws have no powers.'],
};
const NTH = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'], FOR = ['A point for the King', 'A point for the town'];
const list = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1);

export class Session {
  constructor({ seed, role = null, moves = [], runId = null, v, inquiry = v !== 2 }) {
    this.seed = seed; this.role = role; this.runId = typeof runId === 'string' && /^[a-f0-9]{32}$/.test(runId) ? runId : null; this.moves = []; this.moot = new Moot({ seed, role, inquiry }); this.news = []; this.asked = 0; this.sub = null; this.page = 'deal'; this.round = 1; this.focus = null;
    this.marks = {}; this.cues = []; for (const m of moves) this.move(m); this.sub = null; this.cues = [];
  }
  save() { return { v: 2, inquiry: this.moot.inquiry, seed: this.seed, role: this.role, moves: this.moves, ...(this.runId ? { runId: this.runId } : {}) }; }
  get over() { return this.moot.g.phase === 'over'; }
  get alive() { return this.moot.g.alive[0]; }

  // Everything that changes the game goes through here, and is remembered.
  move(m) {
    const { moot } = this, g = moot.g, v = moot.view; this.moves.push(m); if (m.k === 'mark') { this.marks[m.t] = m.m; this.sub = { k: 'page', t: m.t }; return; } this.sub = null; this.focus = null;
    switch (m.k) {
      case 'go': this.news = []; if (this.page === 'news' && this.query) { this.page = 'asked'; return; } this.page = this.query = null; break;
      case 'reply': { this.took = reply(moot, this.query, m.id); moot.tell(this.took.events, v); this.query = null; this.page = 'took'; return; }
      case 'ask': { const q = { ...questions(moot, m.t).find(q => q.id === m.q), x: m.x }, a = answer(moot, m.t, q); this.asked++; if (a.events.length) moot.tell(a.events, v); this.sub = { k: 'answer', t: m.t, q, a }; return; }
      case 'say': moot.tell([{ type: 'word', who: 0, about: m.x, against: m.against }], v); moot.said.push({ who: 0, kind: m.against ? 'least' : 'pick', about: m.x, round: v.round, at: moot.log.length - 1 }); this.asked++; this.sub = { k: 'said', x: m.x, against: m.against }; return;
      case 'vote': this.hear(moot.do({ type: 'vote', votes: moot.ballots({ 0: m.v }) })); break;
      case 'askVeto': moot.tell(askVeto(g), v); this.news.push('You ask to burn both laws.'); break;
      default: this.hear(moot.do(m.a));
    }
    this.run();
  }
  run() { // lets the others act until the player is needed or there is something to read
    const { moot } = this, g = moot.g;
    while (!this.over) {
      if (g.round !== this.round) { this.round = g.round; this.asked = 0; const a = aside(moot); if (a) { this.news.push(`${who(a.seat)} speaks up: "${a.text}"`); this.focus = { seat: a.seat, mood: a.mood, look: a.look }; moot.tell(a.events, moot.view); } this.query = challenge(moot); this.page = 'news'; return; }
      const ev = moot.step(); if (!ev) return; this.hear(ev);
    }
    this.page = 'end';
  }
  hear(events) { for (const e of events) { this.cue(e); const t = this.tell(e); if (t) this.news.push(t); } }
  cue(e) { // what can be heard; the page plays these once and clears them
    const c = this.cues, g = this.moot.g;
    if (e.type === 'nominate') c.push({ k: 'gavel' }); if (e.type === 'vote') { c.push({ k: 'votes', votes: e.votes }); if (!e.passed) c.push({ k: 'crowd' }); }
    if (e.type === 'drew' && e.to === 0) c.push({ k: 'cards' }); if (e.type === 'chaos') c.push({ k: 'uproar' }); if (e.type === 'enact' || e.type === 'chaos') c.push({ k: 'nail' }, { k: e.card ? 'hearth' : 'thorn' });
    if (e.type === 'peek') c.push({ k: 'paper' }); if (e.type === 'reshuffle') c.push({ k: 'shuffle' }); if (e.type === 'banish') c.push({ k: 'door' }); if (e.type === 'veto' && e.agreed) c.push({ k: 'burn' });
    if (e.type === 'over') c.push({ k: (e.winner === 'thorn') === g.roles[0] > 0 ? 'won' : 'lost' });
  }
  tell(e) { // an event in words
    const S = i => i ? who(i) : 'You', g = this.moot.g;
    switch (e.type) {
      case 'nominate': return e.s ? null : `You choose ${who(e.c)}.`;
      case 'vote': { const yes = e.votes.flatMap((y, i) => y ? [i] : []), no = e.votes.flatMap((y, i) => y === false ? [i] : []), names = l => l.length ? list(l.map(inline)) : 'nobody';
        return `${e.passed ? 'Voted in' : 'Voted down'}, ${yes.length} to ${no.length}. Yes: ${names(yes)}. No: ${names(no)}.${e.passed ? '' : g.unrest ? ` The crowd outside is restless: ${g.unrest} of 3.` : ''}`; }
      case 'notKing': return `${S(e.seat)} ${e.seat ? 'is' : 'are'} not the Briar King. Everyone breathes out.`;
      case 'chaos': return `The crowd has had enough and nails up the top law itself. It is a ${e.card ? 'Hearth' : 'Thorn'} law: ${this.town(e.card)}. ${this.score(e.card)}`;
      case 'enact': return `A ${e.card ? 'Hearth' : 'Thorn'} law goes up: ${this.town(e.card)}. ${this.score(e.card, e.s)}`;
      case 'claimS': return e.d === null ? `${S(e.s)} would rather not say what the pile held.` : `${S(e.s)} ${e.s ? 'says' : 'say'} the draw was ${amount(e.d)}.`;
      case 'claimR': return e.r === null ? `${S(e.c)} would rather not say what came across.` : `${S(e.c)} ${e.c ? 'says' : 'say'} ${amount(e.r)} came across.`;
      case 'peek': return `${S(e.s)} ${e.s ? 'looks' : 'look'} at the next three laws.`;
      case 'peekClaim': return e.d === null ? `${S(e.s)} ${e.s ? 'says' : 'say'} nothing about them.` : `${S(e.s)} ${e.s ? 'says' : 'say'} they hold ${amount(e.d)}.`;
      case 'banish': return `${S(e.s)} ${e.s ? 'banishes' : 'banish'} ${inline(e.x)}.${e.king ? '' : e.x ? ` ${who(e.x)} was not the Briar King.` : ' You may stay and watch from the gallery.'}`;
      case 'vetoAsked': return `${S(e.c)} ${e.c ? 'asks' : 'ask'} to burn both laws.`;
      case 'veto': return e.agreed ? `${S(e.s)} ${e.s ? 'agrees' : 'agree'}. Both laws are burned.` : `${S(e.s)} ${e.s ? 'refuses' : 'refuse'}. One of them must go up.`;
      case 'reshuffle': return `The pile is shuffled: ${e.hearth} Hearth and ${e.pile - e.hearth} Thorn.`;
    }
    return null;
  }

  town(card) { const { H, T } = this.moot.g; return card ? TOWN.hearth[H] : TOWN.thorn[T]; }
  // Where a new law leaves things. s: the Speaker, who gets any power; the crowd's own laws bring none.
  score(card, s = null) {
    const { H, T, winner } = this.moot.g; if (card) return `That is ${H} of 5 for the town.`;
    const p = !winner && s !== null && powerAt(T), who1 = s ? who(s) : 'you';
    return `That is ${T} of 6 for the King.${p ? ` The ${NTH[T]} Thorn law lets ${who1} ${p === 'peek' ? 'look at the next three' : 'banish someone'}.` : ''}${!winner && T === 3 ? ' From now on, voting the King in as Steward loses the town.' : ''}${!winner && T === 5 ? ' From now on a Steward may ask to burn both laws.' : ''}`;
  }

  // What the room should show: the round being talked about, which on a news page is the one just finished.
  tableau() {
    const { moot } = this, g = moot.g, vote = moot.lastVote, past = !['deal', null].includes(this.page), r = past && this.page !== 'end' ? g.round - 1 : g.round, now = vote && vote.round === r, hand = !this.sub && this.actorIsYou() && ['discard', 'enact'].includes(g.phase) ? [...g.hand] : null, sat = moot.sittings.at(-1);
    if (this.sub?.k === 'review' && this.page === 'end' && this.over) {
      const p = debrief(moot, this.marks)[this.sub.index];
      return { ...p.r.board, votes: p.r.votes, law: p.r.card ?? p.r.crowd ?? null,
        hand: p.hand, speaker: p.r.s, steward: p.r.c };
    }
    return { H: g.H, T: g.T, unrest: g.unrest, alive: [...g.alive], votes: now ? vote.votes : null, law: now ? sat?.round === r ? sat.card : moot.crowdLaw?.round === r ? moot.crowdLaw.card : null : null, hand, speaker: now ? vote.s : g.speaker, steward: now ? vote.c : g.steward };
  }
  actorIsYou() { return this.moot.actor() === 0; }

  // The screen now. Each choice: {id, label, note, move} or {id, label, sub} for a screen that changes nothing.
  screen() {
    const { moot } = this, g = moot.g, v = moot.view, sub = this.sub, me = moot.minds[0], act = a => ({ k: 'act', a }), text = this.news.join(' ');
    const back = { id: 'back', label: 'Back', sub: null }, folk = canAsk(moot), role = g.roles[0];
    if (sub?.k === 'review' && this.page === 'end' && this.over) {
      const pages = debrief(moot, this.marks), i = sub.index, p = pages[i];
      const link = (label, index) => ({ id: index > i ? 'next' : 'previous', label, sub: { k: 'review', index } });
      return { title: 'Round ' + p.r.round + ' · ' + p.title, text: p.text, hand: p.hand, review: p.r.board,
        choices: [
          ...(i + 1 < pages.length ? [link('Next clue', i + 1)] : []),
          ...(i ? [link('Previous clue', i - 1)] : []),
          { ...back, label: 'Back to result' },
        ] };
    }
    if (sub) {
      if (sub.k === 'answer') {
        const next = moot.inquiry && this.asked < QUESTIONS ? questions(moot, sub.t) : [];
        // Offer the question raised by THIS answer. Other leads stay in the full menu.
        const direct = sub.a.events.some(e => e.type === 'slip') ? 'changed' :
          sub.a.events.some(e => e.type === 'word') ? 'test' :
          ({ again: 'clash', pile: 'mismatch', vote: 'contra', picked: 'broke', blame: 'again' })[sub.q.id];
        const follow = next.find(q => q.id === direct) || (sub.q.id === 'vote' && next.find(q => q.id === 'switch'));
        const press = follow ? [{ id: 'press', label: follow.text, move: { k: 'ask', t: sub.t, q: follow.id } }] : [];
        return { title: `${who(sub.t)} answers`, text: `"${sub.q.x ? `What do you make of ${who(sub.q.x)}?` : sub.q.text}" ${sub.a.text}`, said: sub.a.text, tip: sub.a.note, focus: { seat: sub.t, mood: sub.a.mood, look: sub.a.look, talk: true }, choices: [...(this.asked < QUESTIONS ? [...press, { id: 'more', label: `Ask ${who(sub.t)} more`, sub: { k: 'what', t: sub.t } }, { id: 'ask', label: 'Ask someone else', sub: { k: 'ask' } }] : []), { id: 'back', label: 'Done', sub: null }] };
      }
      if (sub.k === 'ask') return { title: 'Ask who?', text: `You have ${QUESTIONS - this.asked === 1 ? 'one question' : 'two questions'} left this round.`, choices: [...folk.map(i => ({ id: 'f' + i, label: who(i), note: this.where(i), seat: i, sub: { k: 'what', t: i } })), back] };
      if (sub.k === 'what') { // five at a time, the most pointed first
        const all = questions(moot, sub.t), from = sub.from || 0, some = all.length <= 6 ? all : all.slice(from, from + 5);
        return { title: `Ask ${who(sub.t)}`, text: FOLK[sub.t].about, focus: { seat: sub.t, mood: 'calm', look: 0 }, choices: [...some.map(q => q.id === 'about' ? { id: q.id, label: q.text, sub: { k: 'about', t: sub.t } } : { id: q.id, label: q.text, move: { k: 'ask', t: sub.t, q: q.id } }), ...(all.length > 6 ? [{ id: 'more' + from, label: 'More questions', sub: { k: 'what', t: sub.t, from: from + 5 < all.length ? from + 5 : 0 } }] : []), { ...back, sub: { k: 'ask' } }] };
      }
      if (sub.k === 'about') return { title: 'What do you make of...', text: `You are asking ${who(sub.t)}.`, focus: { seat: sub.t, mood: 'calm', look: 0 }, choices: [...folk.filter(i => i !== sub.t).map(i => ({ id: 'f' + i, label: `${who(i)}?`, note: this.where(i), move: { k: 'ask', t: sub.t, q: 'about', x: i } })), { ...back, sub: { k: 'what', t: sub.t } }] };
      if (sub.k === 'speak') return { title: 'Tell the moot', text: 'They will weigh what you say by how far they trust you. It uses one of your questions.', choices: [{ id: 'accuse', label: 'I suspect someone', sub: { k: 'name', against: true } }, { id: 'vouch', label: 'I trust someone', sub: { k: 'name', against: false } }, back] };
      if (sub.k === 'name') return { title: sub.against ? 'I suspect someone' : 'I trust someone', text: '', choices: [...folk.map(i => ({ id: 'f' + i, label: who(i), note: this.where(i), seat: i, move: { k: 'say', x: i, against: sub.against } })), back] };
      if (sub.k === 'said') return { title: 'You have the floor', text: `You tell the moot you ${sub.against ? 'suspect' : 'trust'} ${who(sub.x)}. It is noted, in some cases literally.`, focus: { seat: sub.x, mood: sub.against ? 'shocked' : 'warm', look: 0 }, choices: [{ id: 'back', label: 'Go on', sub: null }] };
      if (sub.k === 'book') { const odd = FOLK.flatMap((_, i) => i ? [conflicts(moot, i).length] : []), sum = odd.filter(Boolean).length, any = moot.lastVote; return { title: 'Your notebook', text: any ? `Y and N are votes. Sp is Speaker, St is Steward. A red mark means their stories don't match.` : 'Votes, laws and stories will collect here, a round at a time.', say: any ? `${sum ? `${sum} of them have something that doesn't add up` : 'Nothing contradicts anything yet'}. Choose a goblin to read their page.` : '', sheet: grid(moot, this.marks), choices: [...FOLK.flatMap((f, i) => i ? [{ id: 'p' + i, label: f.name, note: [g.alive[i] ? null : 'Banished', this.marks[i] ? MARKS[this.marks[i]] : null, odd[i - 1] ? `${odd[i - 1]} ${odd[i - 1] === 1 ? 'doesn\'t' : 'don\'t'} add up` : null].filter(Boolean).join(', ') || 'No mark yet', seat: i, sub: { k: 'page', t: i } }] : []), { id: 'rounds', label: 'Round by round', sub: { k: 'rounds' } }, { id: 'more', label: 'Rules and settings', sub: { k: 'more' } }, back] }; }
      if (sub.k === 'page') { const sheet = page(moot, sub.t, this.marks), mark = this.marks[sub.t]; return { title: `${who(sub.t)}'s page`, text: `Your mark: ${mark ? MARKS[mark] : 'none yet'}.`, say: sheet.parts.map(([h, l]) => `${h}. ${l.join(' ')}`).join(' '), sheet, choices: [{ id: 'mark', label: mark ? 'Change your mark' : 'Mark them', note: 'Only you see it', sub: { k: 'mark', t: sub.t } }, ...(this.asked < QUESTIONS && this.alive && g.alive[sub.t] && !this.over && this.page !== 'asked' ? [{ id: 'quiz', label: `Ask ${who(sub.t)}`, sub: { k: 'what', t: sub.t } }] : []), { id: 'nextp', label: 'Next goblin', sub: { k: 'page', t: sub.t % 5 + 1 } }, { ...back, label: 'Back to the notebook', sub: { k: 'book' } }] }; }
      if (sub.k === 'mark') return { title: `Mark ${who(sub.t)}`, text: 'What do you think? Your mark goes beside their name wherever you choose somebody.', focus: { seat: sub.t, mood: 'wary', look: 0 }, choices: [...Object.entries(MARKS).map(([id, label]) => ({ id: 'm' + id, label, move: { k: 'mark', t: sub.t, m: id } })), { ...back, sub: { k: 'page', t: sub.t } }] };
      if (sub.k === 'more') return { title: 'Rules and settings', text: '', choices: [{ id: 'who', label: 'Who am I?', sub: { k: 'who' } }, { id: 'rules', label: 'Sides and powers', sub: { k: 'rules', page: 'sides' } }, { id: 'set', label: 'Settings', ui: 'set' }, { ...back, sub: { k: 'book' } }] };
      if (sub.k === 'rounds') { const all = moot.sittings, at = Math.max(0, sub.at ?? all.length - 4); return { title: 'Round by round', text: all.length ? all.slice(at, at + 4).map(x => `Round ${x.round}: ${who(x.s)} and ${inline(x.c)}, ${x.card ? 'Hearth' : 'Thorn'} law. Speaker says ${x.claimS === undefined || x.claimS === null ? 'nothing' : amount(x.claimS)} drawn; Steward says ${x.claimR === undefined || x.claimR === null ? 'nothing' : amount(x.claimR)} received.`).join('\n') : 'Nothing has gone up yet.', choices: [...(at > 0 ? [{ id: 'older', label: 'Older', sub: { k: 'rounds', at: Math.max(0, at - 4) } }] : []), ...(sub.at !== undefined ? [{ id: 'newest', label: 'Newest', sub: { k: 'rounds' } }] : []), { ...back, sub: { k: 'book' } }] }; }
      if (sub.k === 'rules') { const next = { sides: 'laws', laws: 'powers' }[sub.page]; return { title: RULES[sub.page][0], text: RULES[sub.page][1], choices: [...(next ? [{ id: 'next', label: 'Next', note: RULES[next][0], sub: { k: 'rules', page: next } }] : []), { ...back, sub: { k: 'more' } }] }; }
      if (sub.k === 'who') return { title: `You are ${ROLE[role]}`, text: this.brief(), choices: [{ ...back, sub: { k: 'more' } }] };
    }
    const extras = this.alive && !this.over ? [...(this.asked < QUESTIONS ? [{ id: 'ask', label: 'Ask a question', sub: { k: 'ask' } }, { id: 'speak', label: 'Tell the moot', sub: { k: 'speak' } }] : []), { id: 'book', label: 'Notebook', sub: { k: 'book' } }] : [];
    if (this.page === 'deal') return { title: `You are ${ROLE[role]}`, text: this.brief(), choices: [{ id: 'go', label: 'Take your seat', move: { k: 'go' } }] };
    if (this.page === 'news') return { title: this.alive ? 'The moot so far' : 'From the gallery', text, aside: this.focus, choices: [{ id: 'go', label: 'Go on', move: { k: 'go' } }, ...extras] };
    if (this.page === 'asked') { const q = this.query; return { title: `${who(q.seat)} asks you`, text: `"${q.text}"`, said: q.text, focus: { seat: q.seat, mood: { clash: 'cross', contra: 'cross', king: 'wary' }[q.kind] || 'calm', look: 0, talk: true }, choices: [...q.options.map(o => ({ id: o.id, label: o.label, move: { k: 'reply', id: o.id } })), { id: 'book', label: 'Notebook', sub: { k: 'book' } }] }; }
    if (this.page === 'took') { const r = this.took; return { title: `${who(r.seat)} listens`, text: `You: "${r.said}." ${who(r.seat)}: "${r.text}"`, said: r.text, focus: { seat: r.seat, mood: r.mood, look: r.look, talk: true }, choices: [{ id: 'go', label: 'Go on', move: { k: 'go' } }] }; }
    if (this.page === 'end') { const won = (g.winner === 'thorn') === (role > 0), K = g.roles.indexOf(2), W = g.roles.indexOf(1);
      const how = { laws: g.winner === 'hearth' ? 'Five Hearth laws are up. The town keeps its fires.' : 'Six Thorn laws are up, and the briars come in under the doors.', crowned: `The Steward's chair was all it took. ${who(K)} ${K ? 'stands' : 'stand'} up and the crown is already on.`, banished: `${who(K)} ${K ? 'was' : 'were'} the Briar King, and the gate is shut behind ${K ? FOLK[K].them : 'you'}.` }[g.why];
      return { title: won ? 'Your side wins' : 'Your side loses', text: `${text} ${how} The Briar King: ${inline(K)}. The Thornsworn: ${inline(W)}.`.trim(), focus: K ? { seat: K, mood: g.winner === 'thorn' ? 'smug' : 'sad', look: 0 } : W ? { seat: W, mood: g.winner === 'thorn' ? 'smug' : 'sad', look: 0 } : null, choices: [{ id: 'again', label: 'Play again', ui: 'new' }, { id: 'review', label: 'Detective debrief', sub: { k: 'review', index: 0 } }, { id: 'title', label: 'Title', ui: 'title' }] }; }
    const s = v.speaker, c = v.steward, hand = g.hand, laws = h => list([h.filter(x => x).length ? `${h.filter(x => x).length} Hearth` : null, h.filter(x => !x).length ? `${h.filter(x => !x).length} Thorn` : null].filter(Boolean));
    switch (g.phase) {
      case 'nominate': return { title: 'You are Speaker', text: `${text} Choose a Steward to sit with you.${g.T >= 3 ? ' If the Briar King takes that chair now, the town is lost.' : ''}`.trim(), choices: [...eligible(g).map(i => ({ id: 'f' + i, label: who(i), note: this.where(i), seat: i, move: act({ type: 'nominate', seat: i }) })), ...extras] };
      case 'vote': return { title: s ? `${who(s)} is Speaker` : 'You are Speaker', text: `${s ? `${who(s)} chooses ${inline(c)} as Steward.` : `You have chosen ${who(c)} as Steward.`} Do you vote ${c ? 'them' : 'yourself'} in?${g.T >= 3 ? ' If the Steward is the Briar King, the town is lost.' : ''}${g.unrest === 2 ? ' One more refusal and the crowd acts.' : ''}`, pair: [s, c], choices: [{ id: 'yes', label: 'Vote yes', move: { k: 'vote', v: true } }, { id: 'no', label: 'Vote no', move: { k: 'vote', v: false } }, ...extras] };
      case 'discard': return { title: 'Three laws', text: `${text} You draw ${laws(hand)}. Throw one away. ${who(c)} gets the other two.`, hand: [...hand], choices: [...new Set(hand)].sort((a, b) => b - a).map(x => ({ id: 'd' + x, label: `Throw away a ${x ? 'Hearth' : 'Thorn'} law`, note: FOR[x], card: x, move: act({ type: 'discard', card: x }) })) };
      case 'enact': return { title: 'Two laws', text: `${text} ${who(s)} hands you ${laws(hand)}. Put one up.`, hand: [...hand], choices: [...[...new Set(hand)].sort((a, b) => b - a).map(x => ({ id: 'e' + x, label: `Put up a ${x ? 'Hearth' : 'Thorn'} law`, note: FOR[x], card: x, move: act({ type: 'enact', card: x }) })), ...(canAskVeto(g) ? [{ id: 'veto', label: 'Ask to burn both', move: { k: 'askVeto' } }] : [])] };
      case 'veto': return { title: 'Burn them?', text: `${who(c)} wants to burn both laws. You handed over ${laws(hand)}.`, choices: [{ id: 'yes', label: 'Agree', move: act({ type: 'veto', agree: true }) }, { id: 'no', label: 'Refuse', move: act({ type: 'veto', agree: false }) }] };
      case 'claimS': return { title: 'What did you draw?', text: `${text} The moot asks what you drew. The truth is ${amount(me.saw.d)}. You may say what you like.`, choices: this.truthFirst(claimsS(g.laid), me.saw.d).map(d => ({ id: 'c' + d, label: d === null ? 'I would rather not say' : cap(amount(d)), note: d === me.saw.d ? 'The truth' : d === null ? '' : `Means you passed on ${amount(implied(d))}`, move: act({ type: 'claimS', d }) })) };
      case 'claimR': return { title: 'What were you handed?', text: `${text} The moot asks what you were handed. The truth is ${amount(me.saw.p)}.`, choices: this.truthFirst(claimsR(g.laid), me.saw.p).map(r => ({ id: 'c' + r, label: r === null ? 'I would rather not say' : cap(amount(r)), note: r === me.saw.p ? 'The truth' : '', move: act({ type: 'claimR', r }) })) };
      case 'peekClaim': return { title: 'The next three laws', text: `${text} Only you see them: ${amount(me.saw.d)}. What do you tell the moot?`, choices: this.truthFirst([0, 1, 2, 3, null], me.saw.d).map(d => ({ id: 'c' + d, label: d === null ? 'Say nothing' : cap(amount(d)), note: d === me.saw.d ? 'The truth' : '', move: act({ type: 'peekClaim', d }) })) };
      case 'banish': return { title: 'Banish someone', text: `${text} The new law lets you banish one goblin for good. If it is the Briar King, the town is saved.`, choices: folk.map(i => ({ id: 'f' + i, label: who(i), note: this.where(i), seat: i, move: act({ type: 'banish', seat: i }) })) };
    }
  }
  truthFirst(options, truth) { return [...options].sort((a, b) => (b === truth) - (a === truth)); }
  where(i) { // what the record says about somebody, in a few words
    const sat = this.moot.sittings.filter(x => x.s === i || x.c === i), h = sat.filter(x => x.card).length; const cleared = this.moot.log.some(e => e.type === 'notKing' && e.seat === i);
    return (sat.length ? `${h} Hearth, ${sat.length - h} Thorn` : 'No laws yet') + (cleared ? ', not the King' : '') + (this.marks[i] ? `. ${MARKS[this.marks[i]]}` : '');
  }
  brief() {
    const r = this.moot.g.roles, p = r[0] ? who(r.indexOf(3 - r[0])) : null;
    return [`You are on the town's side, called Hearth, and so are three others. The last two are on the side called Thorn: the Briar King in a borrowed face, and his helper. Your side wins with five Hearth laws, or by banishing the King.`,
      `You are on the King's side, called Thorn. The Briar King is ${p}, and nobody else knows. The other four are the town's side, Hearth. Your side wins with six Thorn laws, or if ${p} is voted in as Steward once three are up.`,
      `You are the tyrant the town buried, back in a borrowed face. Your side is called Thorn, and ${p} is your helper. The other four are the town's side, Hearth, so seem kind. You win with six Thorn laws, or by being voted in as Steward once three are up.`][r[0]];
  }
}
const cap = t => t[0].toUpperCase() + t.slice(1);
