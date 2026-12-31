// Postgame only. Private card events are ordered between public votes, but
// carry no round number. Attach them to that vote, including discarded deals.
import { FOLK } from './folk.mjs';
import { MARKS, clashOf } from './notebook.mjs';

const name = i => FOLK[i].name;
const object = i => i ? name(i) : 'you';
const law = c => c ? 'Hearth' : 'Thorn';
const roles = ['Hearthfolk', 'the Thornsworn', 'the Briar King'];
const cards = (n, size) => Array.from({ length: size }, (_, i) => Number(i < n));

function history(log) {
  const rows = [];
  for (const e of log) {
    if (e.type === 'vote') rows.push({ ...e });
    const r = rows.at(-1);
    if (!r) continue;
    switch (e.type) {
      case 'drew': r.draw = e.d; break;
      case 'got': r.got = e.p; break;
      case 'claimS': r.claimS = e.d; break;
      case 'claimR': r.claimR = e.r; break;
      case 'enact': r.card = e.card; break;
      case 'veto': r.veto = e.agreed; break;
      case 'chaos': r.crowd = e.card; break;
      case 'banish': r.out = e.x; break;
    }
  }
  // Show the law totals after each decision and the voters who were seated
  // for it. A successful veto, like a rejected pair, advances unrest.
  let H = 0, T = 0, unrest = 0;
  for (const r of rows) {
    const card = r.card ?? r.crowd;
    if (card != null) {
      if (card) H++; else T++;
      unrest = 0;
    } else if (!r.passed || r.veto) unrest++;
    r.board = { H, T, unrest, alive: r.votes.map(v => v != null) };
  }
  return rows;
}

function ballot(r) {
  const yes = r.votes.filter(Boolean).length, no = r.votes.filter(v => v === false).length;
  return yes + ' yes, ' + no + ' no. ' + (r.votes[0] == null ? 'You were out.' : 'You voted ' + (r.votes[0] ? 'yes.' : 'no.'));
}

function pivotal(r) {
  if (r.votes[0] == null) return false;
  const changedYes = r.votes.filter(Boolean).length + (r.votes[0] ? -1 : 1);
  return (changedYes * 2 > r.votes.filter(v => v !== null).length) !== r.passed;
}

function decision(r) {
  // Counts are Hearth cards. A single Thorn law can be entirely forced.
  if (r.draw === 0) return 'All three cards were Thorn. Neither goblin had a choice.';
  if (r.draw === 3) return 'All three cards were Hearth. Neither goblin had a choice.';
  if (r.got === 1) return name(r.c) + ' had one of each and chose ' + law(r.card) + '.';
  return name(r.s) + ' discarded the only ' + law(1 - r.card) + ' card. ' + name(r.c) + ' had two ' + law(r.card) + ' cards.';
}

function ending(g, r) {
  if (g.why === 'crowned') return ballot(r) + ' With at least three Thorn laws up, electing ' + object(r.c) + ' as Steward crowned the King immediately.';
  if (g.why === 'banished') return name(r.s) + ' used the power of Thorn law ' + g.T + ' to banish ' + object(r.out) + '. Removing the King won the game for Hearth.';
  const goal = g.winner === 'hearth' ? 'fifth Hearth' : 'sixth Thorn';
  if (r.crowd != null) return (r.passed ? 'The pair burned both cards.' : 'The vote failed.') + ' Unrest reached three. The crowd turned up the ' + goal + ' law from the pile.';
  return 'The ' + goal + ' law settled it. ' + decision(r);
}

function evidence(r) {
  const s = name(r.s), c = name(r.c);
  if (r.claimS != null && r.claimS !== r.draw)
    return { text: s + ' claimed ' + r.claimS + ' Hearth but drew ' + r.draw + '. ' + decision(r), hand: cards(r.draw, 3) };
  if (r.claimR != null && r.claimR !== r.got)
    return { text: c + ' reported ' + r.claimR + ' Hearth but received ' + r.got + '. ' + decision(r), hand: cards(r.got, 2) };
  if (clashOf(r))
    return { text: 'Both counts were true. ' + s + ' drew ' + r.draw + ' Hearth and passed ' + r.got + '. ' + decision(r), hand: cards(r.draw, 3) };
  return { text: s + ' drew ' + r.draw + ' Hearth out of three. ' + decision(r), hand: cards(r.draw, 3) };
}

export function debrief(moot, marks) {
  if (moot.g.phase !== 'over') return [];
  const rows = history(moot.log), last = rows.pop();
  const pages = [{ r: last, title: 'The deciding turn', text: ending(moot.g, last),
    hand: last.card != null && moot.g.why === 'laws' ? cards(last.draw, 3) : null }];
  // Prefer a demonstrably false count, then a clash or a forced Thorn law.
  const weight = r => (r.claimS != null && r.claimS !== r.draw) || (r.claimR != null && r.claimR !== r.got)
    ? 4 : clashOf(r) ? 3 : r.draw === 0 ? 2 : r.card === 0 ? 1 : 0;
  const deal = rows.filter(r => r.card != null).reverse().sort((a,b) => weight(b) - weight(a))[0];
  if (deal) pages.push({ r: deal, title: 'Behind the cards', ...evidence(deal) });

  // Marks are final opinions. Never suggest they were already made at vote time.
  const marked = Object.keys(marks).map(Number).filter(i => i && MARKS[marks[i]]);
  const votes = rows.filter(r => r !== deal).reverse();
  const involves = r => marked.includes(r.c) || marked.includes(r.s);
  const markedVote = r => marked.some(i => r.votes[i] != null);
  while (pages.length < 3 && votes.length) {
    const r = votes.find(r => involves(r) && pivotal(r)) || votes.find(involves) || votes.find(markedVote) || votes.find(pivotal) || votes[0];
    votes.splice(votes.indexOf(r), 1);
    const i = [r.c, r.s, ...marked].find(t => marked.includes(t) && r.votes[t] != null);
    const seat = i ?? (r.c || r.s);
    const note = i ? 'Your final mark for ' + name(i) + ' was “' + MARKS[marks[i]] + '”. ' : '';
    const reveal = name(seat) + ' was ' + roles[moot.g.roles[seat]] + '.';
    const action = name(r.s) + ' nominated ' + object(r.c) + '. ' + ballot(r);
    const lesson = pivotal(r) ? 'Switching your vote would have ' + (r.passed ? 'blocked' : 'approved') + ' the pair.'
      : 'One vote alone cannot reveal a side.';
    pages.push({ r, title: i ? 'Your notebook' : 'The vote',
      text: action + ' ' + note + reveal + ' ' + lesson });
  }
  return pages;
}
