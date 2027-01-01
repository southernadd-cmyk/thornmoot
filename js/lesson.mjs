// A guided first moot: three rounds of the real game on a chosen deal, with a tip on each screen and only the
// choices that matter. The goblins think for themselves here as they do anywhere else. tools/find-lesson.mjs
// chooses the deal: two stories clash in the first round, and the player's own hand is easy to get right.
import { Session } from './session.mjs';
import { FOLK } from './folk.mjs';
import { questions, amount } from './talk.mjs';

export const SEED = 1504, PARTS = 6;
const who = i => FOLK[i].name, ASK = ['clash', 'again', 'least', 'king'];

export class Lesson extends Session {
  constructor(seed = SEED) { super({ seed, role: 0, inquiry: false }); this.lesson = true; this.read = false; }
  move(m) {
    if (m.k === 'go' && this.page === 'news' && this.moot.g.round === 4) { this.page = 'final'; this.sub = this.focus = null; return; }
    super.move(m); this.query = null; // nobody questions a beginner
    if (this.page === 'news' && this.moot.g.round > 2) { this.news = this.news.filter(t => !t.includes(' speaks up: ')); this.focus = null; } // room for the tip
  }
  get first() { return this.moot.sittings[0]; }
  // What really happened in round 1.
  truth() { const { log, sittings: [x] } = this.moot, d = log.find(e => e.type === 'drew').d, p = log.find(e => e.type === 'passed').p; return { d, p, liars: [...(x.claimS !== d ? [x.s] : []), ...(x.claimR !== p ? [x.c] : [])] }; }
  screen() {
    const x = this.scene(), leave = { id: 'leave', label: 'Leave the lesson', ui: 'title' }; return this.page === 'final' ? x : { ...x, choices: [...x.choices, leave] };
  }
  scene() {
    const { moot, sub, page } = this, g = moot.g, round = g.round, pair = this.first && [this.first.s, this.first.c];
    if (page === 'final') {
      const { d, p, liars } = this.truth(), K = g.roles.indexOf(2), W = g.roles.indexOf(1), [s] = pair;
      return { part: 6, title: 'The borrowed face', text: `${who(K)} is the Briar King, and ${who(W)} was helping ${FOLK[K].them}. In round 1 ${who(s)} drew ${amount(d)} and passed on ${amount(p)}. ${who(liars[0])} lied about it.`, focus: { seat: K, mood: 'smug', look: 0 },
        tip: 'In a real moot, goblins question you too. Five Hearth laws win, and so does banishing the King. After three Thorn laws, never vote him in as Steward.', choices: [{ id: 'new', label: 'Start a real moot', ui: 'new' }, { id: 'title', label: 'Title', ui: 'title' }] };
    }
    const s = super.screen(), only = (...ids) => s.choices.filter(c => ids.includes(c.id));
    if (sub) switch (sub.k) {
      case 'ask': return { ...s, part: 3, text: '', tip: 'Pick either one, and watch their face as they answer.', choices: s.choices.filter(c => c.id === 'back' || pair.includes(c.seat)) };
      case 'what': return { ...s, part: 3, text: '', tip: 'Any of these is worth asking.', choices: [...questions(moot, sub.t).filter(q => ASK.includes(q.id)).map(q => ({ id: q.id, label: q.text, move: { k: 'ask', t: sub.t, q: q.id } })), ...only('back')] };
      case 'answer': { const o = pair.find(i => i !== sub.t); return { ...s, part: 3, tip: { again: 'Liars find a story harder to tell twice. Honest goblins get flustered too, so it\'s a clue and not proof.', king: 'Everybody says no to that one. The face may tell you more.' }[sub.q.id] || 'When a goblin gives you a reason, it really happened. What they make of it is up to them.', choices: [...(this.asked < 2 ? [{ id: 'other', label: `Ask ${who(o)}`, sub: { k: 'what', t: o } }] : []), ...only('back')] }; }
      case 'book': this.read = true; return { ...s, part: 5, tip: 'Each row is a goblin and each column is a round. Choose one of these two to see what doesn\'t add up.', choices: s.choices.filter(c => pair.includes(c.seat) || c.id === 'back') };
      case 'page': return { ...s, part: 5, tip: 'Mark anyone you suspect, so that you don\'t have to remember.', choices: only('mark', 'back') };
      case 'mark': return { ...s, part: 5, tip: 'You can change it whenever you like.', choices: only('mtrust', 'msuspect', 'mking', 'back') };
    }
    if (page === 'deal') return { ...s, part: 1, title: 'Your first moot', text: 'There are two sides. Hearth is the town: you and three others. Thorn is the Briar King, in a borrowed face, and his helper. They pretend to be on your side. Can you tell who they are?', tip: 'Every round puts up one law, and each law is a point for one side. Five Hearth laws win it for the town. Six Thorn laws win it for the King.' };
    if (page === 'news') {
      if (round === 2) return this.asked ? { ...s, part: 3, tip: 'In a real moot you can ask two questions every round. Go on when you\'re ready.', choices: only('go', ...(this.asked < 2 ? ['ask'] : [])) } : { ...s, part: 2, tip: `A Speaker draws three laws and passes on two. ${who(pair[0])} and ${who(pair[1])} tell stories that don't fit, so somebody is lying. Ask about it.`, choices: only('ask') };
      if (round === 3) return this.read ? { ...s, part: 5, tip: 'One more round. Go on.', choices: only('go', 'book') } : { ...s, part: 5, tip: 'Your notebook keeps every vote, law and story. Have a look.', choices: only('book') };
      return { ...s, part: 6, tip: 'A real moot goes on until one side wins. So, who was lying?', choices: [{ ...only('go')[0], label: 'Show me' }] };
    }
    switch (g.phase) {
      case 'nominate': return { ...s, part: 4, tip: 'Your turn to be Speaker. The last pair have to sit out, so choose one of these three.', choices: s.choices.filter(c => c.seat) };
      case 'vote': {
        const back = pair && [g.speaker, g.steward].filter(i => pair.includes(i));
        const tip = round === 1 ? 'Every round starts with a vote on two goblins: a Speaker, and the Steward they chose. It takes four yes votes. Nobody has done anything yet, so vote as you like.' : round === 2 ? 'You vote as well, even on your own choice. It may be close, so give them your yes.' : `${back.length > 1 ? 'Those two told the stories that didn\'t fit. Which one did you believe?' : back.length ? `${who(back[0])} told one of the two stories that didn't fit. Did you believe ${FOLK[back[0]].them}?` : 'What have you seen of these two?'} Vote no if you have doubts, but after three refusals in a row the crowd puts up a law itself.`;
        return { ...s, part: round === 1 ? 1 : round === 2 ? 4 : 6, tip, choices: round === 2 ? only('yes') : only('yes', 'no') };
      }
      case 'discard': return { ...s, part: 4, tip: 'You want Hearth laws. Throw away the Thorn law, and your Steward can only put up a Hearth one.' };
      case 'claimS': return { ...s, part: 4, tip: 'Now tell your story. You have nothing to hide.' };
    }
    return s;
  }
}
