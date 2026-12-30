import { writeFileSync } from 'node:fs';
const tidy = x => Array.isArray(x) ? x.map(tidy) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, tidy(v)])) : Math.round(x * 1000) / 1000;
export function writeTables(t) {
  writeFileSync(new URL('../js/tables.mjs', import.meta.url), '// Written by tools/calibrate.mjs from self-play. Do not edit by hand.\nexport const TABLES = {\n' + Object.entries(tidy(t)).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`).join('\n') + '\n};\n');
}
