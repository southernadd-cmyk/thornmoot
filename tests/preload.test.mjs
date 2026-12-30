import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync, existsSync } from 'node:fs';
const root = new URL('..', import.meta.url), page = readFileSync(new URL('index.html', root), 'utf8');
test('the page asks for every script at the start, and for nothing that is missing', () => {
  for (const f of readdirSync(new URL('js/', root)).filter(f => f.endsWith('.mjs'))) assert.ok(page.includes(`href="js/${f}"`), f);
  for (const [, f] of page.matchAll(/href="([^"]+)"/g)) assert.ok(existsSync(new URL(f, root)), f);
});
