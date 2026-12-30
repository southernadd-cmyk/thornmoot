// node tools/tricks.mjs [games]: does a person with one simple habit beat the table? Seat 0 plays each habit.
import { isMainThread, workerData, parentPort } from 'node:worker_threads'; import { fileURLToPath } from 'node:url';
import { Moot } from '../js/moot.mjs'; import { spread } from './selfplay.mjs';
const HABITS = {
  'plays like the AI': [0, {}], 'votes yes to everything': [0, { vote: () => true }], 'only votes yes to itself': [0, { vote(v) { return v.speaker === 0 || v.steward === 0; } }],
  'Thornsworn, plays like the AI': [1, {}], 'Thornsworn, always Thorn, blames the pile': [1, { discard: (v, c) => c.includes(1) ? 1 : 0, enact: (v, c) => c.includes(0) ? 0 : 1, claimS() { return this.open.card ? 1 : 0; }, claimR() { return this.open.card ? 1 : 0; } }], 'Thornsworn, never lies until three': [1, { discard: (v, c) => c.includes(v.T < 3 ? 0 : 1) ? (v.T < 3 ? 0 : 1) : c[0], enact: (v, c) => c.includes(v.T < 3 ? 1 : 0) ? (v.T < 3 ? 1 : 0) : c[0] }],
  'King, plays like the AI': [2, {}], 'King, perfectly honest': [2, { discard: (v, c) => c.includes(0) ? 0 : 1, enact: (v, c) => c.includes(1) ? 1 : 0, claimS() { return this.saw.d; }, claimR() { return this.saw.p; } }],
};
if (!isMainThread) { const { name, N } = workerData, [role, f] = HABITS[name]; let w = 0; for (let i = 0; i < N; i++) { const m = new Moot({ seed: 9e6 + i, role, people: [] }); Object.assign(m.minds[0], f); while (m.step()); if ((m.g.winner === 'thorn') === role > 0) w++; } parentPort.postMessage([name, w / N]); }
else { const N = +process.argv[2] || 250, names = Object.keys(HABITS); for (let i = 0; i < names.length; i += 4) for (const [n, w] of await spread(fileURLToPath(import.meta.url), names.slice(i, i + 4).map(name => ({ name, N })))) console.log((100 * w).toFixed(0).padStart(3) + '%', n); }
