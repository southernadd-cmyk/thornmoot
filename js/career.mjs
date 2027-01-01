// A local, profile-scoped record of completed full moots. The result comes
// from the actual dealt role, never the requested role or the visible claims.
export const ROLES = ['Hearthfolk', 'Thornsworn', 'Briar King'];
export function career(raw) {
  const games = [], seen = new Set();
  for (const g of raw?.v === 1 && Array.isArray(raw.games) ? raw.games : []) {
    if (!g || typeof g.id !== 'string' || !g.id || seen.has(g.id) ||
        !Number.isInteger(g.role) || g.role < 0 || g.role > 2 || typeof g.won !== 'boolean') continue;
    seen.add(g.id);
    games.push({ id: g.id, role: g.role, won: g.won });
  }
  return { v: 1, games };
}
export function recordCompletion(store, session) {
  if (!session || session.lesson || !session.over) return false;
  const g = session.moot.g, role = g.roles[0];
  if (!['hearth', 'thorn'].includes(g.winner) || !ROLES[role]) return false;
  const id = session.runId || `legacy:${session.seed}:${session.role ?? 'any'}`;
  const record = career(store.read('career'));
  if (record.games.some(x => x.id === id)) return true;
  record.games.push({ id, role, won: (g.winner === 'thorn') === (role > 0) });
  return store.write('career', record);
}
export function standings(raw) {
  const rows = ROLES.map(name => ({ name, wins: 0, losses: 0, streak: 0, best: 0 }));
  for (const g of career(raw).games) {
    const row = rows[g.role];
    if (g.won) { row.wins++; row.streak++; row.best = Math.max(row.best, row.streak); }
    else { row.losses++; row.streak = 0; }
  }
  return rows;
}
