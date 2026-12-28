import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const files = (dir, out = []) => {
  for (const name of readdirSync(dir)) {
    if (['node_modules', '.git', 'vendor', 'reports', 'test-results', 'playwright-report'].includes(name)) continue;
    const at = join(dir, name);
    statSync(at).isDirectory() ? files(at, out) : out.push(at);
  }
  return out;
};
const root = new URL('..', import.meta.url).pathname;

test('the page is self-contained and every file it names exists', () => {
  const html = read('index.html'), css = read('src/style.css');
  const links = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]);
  for (const link of links) { assert.ok(!/^(https?:)?\/\//.test(link), link); assert.ok(existsSync(join(root, link)), link); }
  for (const [, url] of css.matchAll(/url\(([^)]+)\)/g)) assert.ok(existsSync(join(root, 'src', url)), url);
  assert.match(html, /<title>Powder Day · Love of Powder<\/title>/);
  assert.match(html, /rel="icon"[^>]+crest-64\.png/);
  assert.ok(!html.includes('data:image/svg'), 'no placeholder favicon');
});

test('nothing private is in the project', () => {
  for (const file of files(root)) {
    assert.ok(!/(^|\/)\.env/.test(file), file);
    if (!/\.(m?js|css|html|md|json|ya?ml|txt)$/.test(file) || file.endsWith('page.test.mjs')) continue;
    const text = readFileSync(file, 'utf8');
    assert.ok(!/(sk-[a-z0-9]{16}|ghp_|github_pat_|AKIA[0-9A-Z]{12}|BEGIN [A-Z ]*PRIVATE KEY|[\w.]+@(outlook|gmail|hotmail|icloud)\.com)/i.test(text), file);
  }
});

test('the whole game is a light download', () => {
  const size = files(root).filter(f => /\/(src|assets)\//.test(f) || f.endsWith('index.html')).reduce((n, f) => n + statSync(f).size, 0) + statSync(join(root, 'vendor/three.module.min.js')).size;
  assert.ok(size < 1.1e6, `${(size / 1024).toFixed(0)} KB`);
});
