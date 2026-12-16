// Prüft die Farbkontraste des App-Themes gegen WCAG 2.2 AA.
// Text: mindestens 4,5:1 · Bedienelemente und Grafiken: mindestens 3:1
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/lib/theme.ts', import.meta.url), 'utf8');
function block(name) {
  const start = src.indexOf(`export const ${name}`);
  const end = src.indexOf('};', start);
  const body = src.slice(start, end);
  const out = {};
  for (const m of body.matchAll(/(\w+): '(#[0-9A-Fa-f]{6})'/g)) out[m[1]] = m[2];
  return out;
}
const brand = (() => {
  const s = src.indexOf('const brand = {');
  const body = src.slice(s, src.indexOf('};', s));
  const out = {};
  for (const m of body.matchAll(/(\w+): '(#[0-9A-Fa-f]{6})'/g)) out[m[1]] = m[2];
  return out;
})();
const grad = (name) => [...src.slice(src.indexOf(`export const ${name}`)).match(/heroGradient: \[([^\]]+)\]/)[1].matchAll(/'(#[0-9A-Fa-f]{6})'/g)].map((m) => m[1]);
const light = { ...brand, ...block('light'), heroGradient: grad('light') };
const dark = { ...brand, ...block('dark'), heroGradient: grad('dark') };
const fach = [...src.matchAll(/color: '(#[0-9A-Fa-f]{6})', icon/g)].map((m) => m[1]);

const lum = (h) => {
  const c = h.slice(1).match(/../g).map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

for (const [name, t] of [['hell', light], ['dunkel', dark]]) {
  test(`Kontraste ${name}: Text ≥ 4,5:1`, () => {
    const pairs = [
      ['text', 'bg'], ['text', 'card'], ['text', 'cardAlt'],
      ['muted', 'bg'], ['muted', 'card'], ['muted', 'cardAlt'],
      ['primary2', 'card'], ['link', 'card'], ['link', 'bg'],
      ['success', 'card'], ['success', 'successSoft'],
      ['error', 'card'], ['error', 'errorSoft'],
      ['accentText', 'card'], ['accentText', 'accentSoft'],
      ['onColor', 'primary2'], ['onColor', 'success'], ['onColor', 'error'],
      ['text', 'primarySoft'], ['text', 'successSoft'], ['text', 'errorSoft'], ['text', 'accentSoft'],
    ];
    for (const [f, b] of pairs) {
      const r = ratio(t[f], t[b]);
      assert.ok(r >= 4.5, `${f} auf ${b}: ${r.toFixed(2)}:1`);
    }
    assert.ok(ratio('#FFFFFF', t.primary) >= 4.5, 'weiß auf primary');
    assert.ok(ratio(t.onAccent, t.accent) >= 4.5, 'dunkle Schrift auf accent (Akzent-Knopf)');
    assert.ok(ratio('#FFFFFF', t.heroGradient[0]) >= 4.5 && ratio('#FFFFFF', t.heroGradient[t.heroGradient.length - 1]) >= 4.5, 'weiße Schrift auf dem Hero-Verlauf');
  });
  test(`Kontraste ${name}: Bedienelemente ≥ 3:1`, () => {
    for (const bg of ['card', 'cardAlt']) assert.ok(ratio(t.inputBorder, t[bg]) >= 3, `Eingabefeld-Rahmen auf ${bg}: ${ratio(t.inputBorder, t[bg]).toFixed(2)}`);
    for (const c of fach) assert.ok(ratio(c, t.card) >= 3, `Fachfarbe ${c} auf card: ${ratio(c, t.card).toFixed(2)}`);
  });
}

test('Fachfarben: weiße Schrift darauf ≥ 4,5:1', () => {
  assert.equal(fach.length, 3);
  for (const c of fach) assert.ok(ratio('#FFFFFF', c) >= 4.5, `${c}: ${ratio('#FFFFFF', c).toFixed(2)}`);
});

test('Dunkelmodus: ausgewählte Elemente (primary) heben sich vom Grund ab ≥ 3:1', () => {
  for (const bg of ['card', 'cardAlt', 'bg']) assert.ok(ratio(dark.primary, dark[bg]) >= 3, `primary auf ${bg}: ${ratio(dark.primary, dark[bg]).toFixed(2)}`);
});
