// node tools/calibrate.mjs [passes] [games]: plays the AI against itself, counts what each role really does,
// and folds the counts back into the tables every mind reasons with. Repeated until behaviour settles.
import { spawnSync } from 'node:child_process';
import { isMainThread, workerData, parentPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { writeTables } from './write-tables.mjs';
const me = fileURLToPath(import.meta.url);
if (isMainThread && process.argv[2] !== '--pass') {
  const passes = +process.argv[2] || 6, games = +process.argv[3] || 1500;
  for (let i = 0; i < passes; i++) { const r = spawnSync(process.execPath, [me, '--pass', games, 1e6 * (i + 1) + (Date.now() % 1e5)], { stdio: 'inherit' }); if (r.status) process.exit(r.status); }
} else {
  const { play, spread, THREADS } = await import('./selfplay.mjs'), { T } = await import('../js/model.mjs');
  const { implied } = await import('../js/rules.mjs'), { stage } = await import('../js/filter.mjs');
  const { voteBucket, govKind, logit } = await import('../js/model.mjs'), { lean, choices, Table } = await import('../js/mind.mjs');
  const N = isMainThread ? 0 : workerData.N, seed0 = isMainThread ? 0 : workerData.seed, KEEP = .5, PRIOR = 12;
  const zero = x => Array.isArray(x) ? x.map(zero) : 0;
  const C = Object.fromEntries(['drop', 'thorn', 'claimS', 'claimR', 'peek', 'vote'].map(k => [k, zero(T[k])]));
  const pickN = zero(T.pick), pickD = zero(T.pick), banN = zero(T.banish), banD = zero(T.banish);
  const won = T.win.map(r => r.map(() => [0, 0])), rows = []; let wins = 0;
  for (let n = 0; n < N; n++) {
    const m = play(seed0 + n), g = m.g, R = g.roles, hearth = g.winner === 'hearth' ? 1 : 0; wins += hearth;
    const v = { H: 0, T: 0, unrest: 0, alive: Array(6).fill(true), speaker: null, lastS: null, lastC: null }, table = new Table(); let d, p, sit, pk;
    const mark = () => { if (v.H < 5 && v.T < 6) { won[v.H][v.T][hearth]++; const s = table.pub.suspicion().thorn; rows.push([v.H, v.T, s[R.indexOf(2)] - 1 / 3, s[R.indexOf(1)] - 1 / 3, 1 - hearth]); } };
    won[0][0][hearth]++;
    for (const e of m.log) {
      if (e.to !== undefined) { if (e.type === 'drew') d = e.d; if (e.type === 'passed') p = e.p; if (e.type === 'peeked') pk = e.d; continue; }
      const seen = { ...v, alive: [...v.alive], speaker: e.s ?? v.speaker };
      if (e.type === 'nominate') { const late = v.T >= 3 ? 1 : 0; v.speaker = seen.speaker = e.s; const r = R[e.s], all = choices(seen, e.s); pickN[r][R[e.c]][late]++; for (const x of all) pickD[r][R[x]][late] += 1 / all.length; }
      if (e.type === 'vote') { const b = voteBucket(lean(table.pub, seen, e.s, e.c)), k = govKind(R[e.s], R[e.c], v.T); e.votes.forEach((y, i) => { if (y !== null) C.vote[R[i]][R[i] ? k : 0][b][y ? 1 : 0]++; }); }
      if (e.type === 'enact') {
        const st = stage(v.T, v.H), rs = R[e.s], rc = R[e.c]; sit = { rs, rc, d, p, card: e.card };
        if (d === 1 || d === 2) C.drop[rs][st][d - 1][d - p]++;
        if (p === 1) C.thorn[rc][rs && rc ? 1 : 0][st][e.card ? 0 : 1]++;
      }
      if (e.type === 'claimS') { sit.told = e.d; C.claimS[sit.rs][sit.card][sit.d][sit.d - sit.p][e.d ?? 4]++; }
      if (e.type === 'claimR') C.claimR[sit.rc][sit.card][sit.p][sit.told === null ? 3 : implied(sit.told)][e.r ?? 3]++;
      if (e.type === 'peekClaim') C.peek[R[e.s]][pk][e.d ?? 4]++;
      if (e.type === 'banish' && !e.king) { const r = R[e.s], all = v.alive.flatMap((a, i) => a && i !== e.s ? [i] : []); banN[r][R[e.x]]++; for (const x of all) banD[r][R[x]] += 1 / all.length; }
      if (e.type === 'banish' && e.king) { const r = R[e.s], all = v.alive.flatMap((a, i) => a && i !== e.s ? [i] : []); banN[r][2]++; for (const x of all) banD[r][R[x]] += 1 / all.length; }
      table.observe(e, seen);
      if (e.type === 'vote') { if (e.passed) { v.unrest = 0; v.lastS = e.s; v.lastC = e.c; } else v.unrest++; }
      if (e.type === 'chaos') { v.unrest = 0; v.lastS = v.lastC = null; }
      if (e.type === 'enact' || e.type === 'chaos') { e.card ? v.H++ : v.T++; if (e.type === 'chaos') mark(); }
      if (e.type === 'claimR') mark();
      if (e.type === 'banish') v.alive[e.x] = false;
    }
  }
  if (!isMainThread) parentPort.postMessage({ C, pickN, pickD, banN, banD, won, rows, wins });
  else {
  const total = +process.argv[3], each = Math.ceil(total / THREADS), add = (a, b) => a.forEach((x, i) => { if (Array.isArray(x)) add(x, b[i]); else a[i] += b[i]; });
  for (const r of await spread(me, Array.from({ length: THREADS }, (_, i) => ({ N: each, seed: +process.argv[4] + i * each })))) { for (const k in C) add(C[k], r.C[k]); add(pickN, r.pickN); add(pickD, r.pickD); add(banN, r.banN); add(banD, r.banD); add(won, r.won); for (const x of r.rows) rows.push(x); wins += r.wins; }
  // Blend old and new as proportions, so rare rows lean on what was already there.
  const blend = (old, now) => { if (Array.isArray(old[0])) return old.map((o, i) => blend(o, now[i])); const so = old.reduce((a, b) => a + b, 0), sn = now.reduce((a, b) => a + b, 0), k = sn * (1 - KEEP), w = PRIOR + sn * KEEP * .5; return old.map((o, i) => 100 * (o / so * w + now[i] / Math.max(sn, 1) * k) / (w + k)); };
  const next = { ...T }; for (const k in C) next[k] = blend(T[k], C[k]);
  const rate = (old, n, d) => Array.isArray(old) ? old.map((o, i) => rate(o, n[i], d[i])) : Math.max(.02, (old * 20 + n * 1) / (20 + d));
  next.pick = rate(T.pick, pickN, pickD); next.banish = rate(T.banish, banN, banD);
  next.win = T.win.map((r, H) => r.map((o, t) => { const [l, w] = won[H][t]; return Math.min(.97, Math.max(.03, (o * 25 + w) / (25 + l + w))); }));
  // Logistic regression: how much being suspected costs the thorn side, early and late.
  const w = [...T.value];
  for (let it = 0; it < 300; it++) { const gr = [0, 0, 0, 0]; for (const [H, t, k, s, y] of rows) { const late = t >= 3 ? 1 : 0, z = -logit(next.win[H][t]) + w[late] * k + w[2 + late] * s, e = y - 1 / (1 + Math.exp(-z)); gr[late] += e * k; gr[2 + late] += e * s; } for (let i = 0; i < 4; i++) w[i] += (gr[i] / rows.length * 60) - (i < 4 ? w[i] * .0002 : 0); }
  next.value = T.value.map((o, i) => Math.max(-8, Math.min(-.2, .4 * o + .6 * w[i])));
  writeTables(next);
  console.log('Hearth wins', (100 * wins / (each * THREADS)).toFixed(1) + '%', 'value', next.value.map(x => x.toFixed(2)).join(' '), 'drop S', next.drop[1].map(r => (r[0][1] / (r[0][0] + r[0][1])).toFixed(2)).join(' '), 'K', next.drop[2].map(r => (r[0][1] / (r[0][0] + r[0][1])).toFixed(2)).join(' '), 'lay S', next.thorn[1][0].map(r => (r[1] / (r[0] + r[1])).toFixed(2)).join(' '));
}
}
