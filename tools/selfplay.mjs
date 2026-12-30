// node tools/selfplay.mjs [games] [dial=value ...]: how the sides fare when the AI plays every seat.
// Spread over worker threads. `read` and other dials can be tried without editing the game.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { Moot } from '../js/moot.mjs';
import { DIALS } from '../js/mind.mjs';
import { FOLK } from '../js/folk.mjs';
export function play(seed, opts = {}) { const m = new Moot({ seed, people: [], ...opts }); let n = 0; while (m.step()) if (++n > 2000) throw new Error('endless game ' + seed); return m; }
export function spread(file, jobs) { return Promise.all(jobs.map(data => new Promise((ok, no) => { const w = new Worker(file, { workerData: data }); w.once('message', ok); w.once('error', no); }))); }
export const THREADS = 5;
const me = fileURLToPath(import.meta.url);
if (!isMainThread && workerData?.selfplay) {
  const { from, to, dials } = workerData; Object.assign(DIALS, dials);
  const why = {}, by = FOLK.map(() => [[0, 0], [0, 0], [0, 0]]); let rounds = 0;
  for (let i = from; i < to; i++) { const { g } = play(i); const k = g.winner + ' ' + g.why; why[k] = (why[k] || 0) + 1; rounds += g.round; g.roles.forEach((r, s) => { by[s][r][1]++; if ((g.winner === 'thorn') === !!r) by[s][r][0]++; }); }
  parentPort.postMessage({ why, by, rounds });
}
export async function tournament(N, dials = {}, base = 1) {
  const rs = await spread(me, Array.from({ length: THREADS }, (_, i) => ({ selfplay: true, dials, from: base + Math.floor(i * N / THREADS), to: base + Math.floor((i + 1) * N / THREADS) })));
  const why = {}, by = FOLK.map(() => [[0, 0], [0, 0], [0, 0]]); let rounds = 0;
  for (const r of rs) { rounds += r.rounds; for (const k in r.why) why[k] = (why[k] || 0) + r.why[k]; r.by.forEach((x, s) => x.forEach((y, k) => { by[s][k][0] += y[0]; by[s][k][1] += y[1]; })); }
  return { N, why, by, rounds: rounds / N, hearth: ((why['hearth laws'] || 0) + (why['hearth banished'] || 0)) / N };
}
if (isMainThread && process.argv[1]?.endsWith('selfplay.mjs')) {
  const N = +process.argv[2] || 500, dials = Object.fromEntries(process.argv.slice(3).map(x => { const [k, v] = x.split('='); return [k, +v]; }));
  const r = await tournament(N, dials), pc = (a, b) => (100 * a / b).toFixed(0) + '%';
  console.log(JSON.stringify(dials), 'Hearth', pc(r.hearth, 1), Object.entries(r.why).map(([k, v]) => k + ' ' + pc(v, N)).join(', '), 'rounds', r.rounds.toFixed(1));
  if (!process.argv[3]) r.by.forEach((b, i) => console.log(FOLK[i].name.padEnd(8), 'hearth', pc(...b[0]), 'sworn', pc(...b[1]), 'king', pc(...b[2])));
}
