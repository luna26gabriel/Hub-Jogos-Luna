import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyTheme } from '../../tools/apply-theme.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const cssText = readFileSync(path.join(dir, '..', 'theme.css'), 'utf8');
const jsText = readFileSync(path.join(dir, '..', 'theme.js'), 'utf8');
const { THEME_KEY, ADS_ENABLED, resolveTheme, nextTheme, readSavedTheme, saveTheme, LEAVE_MSG, isNewTabClick, HISTORY_MAX, historyKey, pushHistory, readHistory, writeHistory, formatDay, RULES_DAYS, rulesKey, rulesDue, saveRulesClosed } =
  new Function(jsText + '\n;return { THEME_KEY, ADS_ENABLED, resolveTheme, nextTheme, readSavedTheme, saveTheme, LEAVE_MSG, isNewTabClick, HISTORY_MAX, historyKey, pushHistory, readHistory, writeHistory, formatDay, RULES_DAYS, rulesKey, rulesDue, saveRulesClosed };')();

test('resolveTheme: escolha salva vence o sistema', () => {
  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('light', true), 'light');
});
test('resolveTheme: sem escolha válida segue o sistema', () => {
  assert.equal(resolveTheme(null, true), 'dark');
  assert.equal(resolveTheme(null, false), 'light');
  assert.equal(resolveTheme('azul', true), 'dark');
});
test('nextTheme alterna', () => { assert.equal(nextTheme('dark'), 'light'); assert.equal(nextTheme('light'), 'dark'); });
test('constantes', () => { assert.equal(THEME_KEY, 'luna-jogos:theme'); assert.equal(ADS_ENABLED, false); });
test('storage que lança não quebra', () => {
  const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.equal(readSavedTheme(bad), null);
  assert.doesNotThrow(() => saveTheme(bad, 'dark'));
});
test('saveTheme + readSavedTheme', () => {
  const m = new Map(); const s = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  saveTheme(s, 'light'); assert.equal(readSavedTheme(s), 'light');
});

function block(selectorRe) {
  const m = cssText.match(selectorRe);
  assert.ok(m, 'bloco não encontrado: ' + selectorRe);
  const vars = {};
  for (const [, name, value] of m[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars[name] = value.trim();
  return vars;
}
const light = block(/^:root\s*\{([^}]*)\}/m);
const dark = block(/^:root\[data-theme="dark"\]\s*\{([^}]*)\}/m);

test('claro e escuro definem as mesmas variáveis', () => {
  assert.deepEqual(Object.keys(dark).sort(), Object.keys(light).sort());
});
test('paleta com os valores do plano', () => {
  assert.equal(light['--bg'], '#ffffff'); assert.equal(dark['--bg'], '#0a0a0a');
  assert.equal(light['--gold'], '#b8922e'); assert.equal(dark['--gold'], '#d4af37');
  assert.equal(light['--ad-space'], '116px');
  assert.match(cssText, /:root\[data-ads="off"\]\s*\{\s*--ad-space:\s*0px;\s*\}/);
});

function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a, b) { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }

test('contraste ≥ 4.5 nos dois modos', () => {
  for (const [name, t] of [['claro', light], ['escuro', dark]])
    for (const [fg, bg] of [['--text', '--bg'], ['--text', '--surface'], ['--on-gold', '--gold'], ['--gold-strong', '--bg'], ['--muted', '--bg']])
      assert.ok(ratio(t[fg], t[bg]) >= 4.5, `${name}: ${fg} sobre ${bg} = ${ratio(t[fg], t[bg]).toFixed(2)}`);
});

const parts = { fontsBlock: '/*FONTS:START*/\nx\n/*FONTS:END*/\n', themeCss: 'body{color:red}', themeJs: 'window.a = 1;' };
test('applyTheme insere os blocos e é idempotente', () => {
  const html = '<!DOCTYPE html><html><head><style>\n/*FONTS:START*/\nx\n/*FONTS:END*/\nbody{}</style></head><body></body></html>';
  const once = applyTheme(html, parts);
  assert.match(once, /\/\*FONTS:END\*\/\n\/\*THEME:START\*\//);
  assert.match(once, /<script id="shared-theme">\/\*THEME-JS:START\*\/[\s\S]*<\/script>\n?<\/head>/);
  assert.equal(applyTheme(once, parts), once);
});
test('applyTheme substitui blocos antigos e cria o bloco de fontes', () => {
  const html = '<html><head><style>\nbody{}</style></head></html>';
  const once = applyTheme(html, parts);
  const twice = applyTheme(once, { ...parts, themeCss: 'body{color:blue}', themeJs: 'window.b = 2;' });
  assert.match(twice, /color:blue/); assert.doesNotMatch(twice, /color:red/);
  assert.match(twice, /window\.b = 2;/); assert.doesNotMatch(twice, /window\.a = 1;/);
  assert.equal(twice.match(/THEME:START/g).length, 1);
  assert.equal(twice.match(/shared-theme/g).length, 1);
});
test('applyTheme não mexe em $ do conteúdo', () => {
  const out = applyTheme('<html><head><style>\n</style></head></html>', { ...parts, themeJs: "x = '$&$1';" });
  assert.ok(out.includes("x = '$&$1';"));
});

test('applyTheme em CRLF: blocos uma vez, continua CRLF e idempotente', () => {
  const html = '<!DOCTYPE html>\r\n<html><head><style>\r\n/*FONTS:START*/\r\nx\r\n/*FONTS:END*/\r\nbody{}</style></head><body></body></html>\r\n';
  const once = applyTheme(html, parts);
  assert.equal(once.match(/THEME:START/g).length, 1);
  assert.equal(once.match(/shared-theme/g).length, 1);
  assert.doesNotMatch(once, /(?<!\r)\n/);
  assert.equal(applyTheme(once, parts), once);
});
test('applyTheme: partes em CRLF dão o mesmo resultado que em LF', () => {
  const html = '<html><head><style>\n</style></head></html>';
  const crlfParts = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v.replace(/\n/g, '\r\n')]));
  assert.equal(applyTheme(html, crlfParts), applyTheme(html, parts));
});

test('sair do jogo: mensagem fixa, modal do site e não o confirm do navegador', () => {
  assert.equal(LEAVE_MSG, 'Quer mesmo sair do jogo?');
  assert.ok(!/window\.confirm/.test(jsText), 'theme.js não deve usar window.confirm');
  assert.match(jsText, /leave-dialog/);
  assert.match(jsText, /Cancelar/);
  assert.match(jsText, /'Sair'/);
});
test('voltar do celular: o jogo registra um passo no histórico e o voltar passa pela mesma pergunta', () => {
  assert.match(jsText, /started = true;\s*enterGame\(\);/);
  assert.match(jsText, /pushState\(\{ lunaGame: true \}/);
  const pop = jsText.slice(jsText.indexOf("addEventListener('popstate'"), jsText.indexOf('function askLeave'));
  assert.match(pop, /pushGameStep\(\);[\s\S]*askLeave\(\)/);
  assert.match(jsText, /setAttribute\('closedby', 'none'\)/);
});
test('isNewTabClick: só Ctrl/Cmd/Shift ou botão do meio pulam a pergunta', () => {
  assert.equal(isNewTabClick({ button: 0 }), false);
  assert.equal(isNewTabClick({ button: 0, ctrlKey: true }), true);
  assert.equal(isNewTabClick({ button: 0, metaKey: true }), true);
  assert.equal(isNewTabClick({ button: 0, shiftKey: true }), true);
  assert.equal(isNewTabClick({ button: 1 }), true);
});

const mk = (n, extra = {}) => ({ at: n, level: '', result: 'Venceu', detail: '', ...extra });
const memStore = (init = {}) => ({ m: { ...init }, getItem(k) { return k in this.m ? this.m[k] : null; }, setItem(k, v) { this.m[k] = String(v); } });

test('histórico: chave e limite', () => { assert.equal(historyKey('forca'), 'luna-forca:history'); assert.equal(HISTORY_MAX, 10); });
test('histórico: mais recente primeiro e no máximo 10', () => {
  let list = [];
  for (let i = 1; i <= 12; i++) list = pushHistory(list, mk(i));
  assert.deepEqual(list.map(e => e.at), [12, 11, 10, 9, 8, 7, 6, 5, 4, 3]);
});
test('histórico: mesmo id substitui em vez de duplicar', () => {
  let list = pushHistory([], mk(1, { id: 'a', result: 'Perdeu' }));
  list = pushHistory(list, mk(2, { id: 'a' }));
  assert.equal(list.length, 1);
  assert.equal(list[0].result, 'Venceu');
});
test('histórico: sem id nunca substitui', () => assert.equal(pushHistory([mk(1)], mk(2)).length, 2));
test('histórico: grava e lê por jogo', () => {
  const s = memStore();
  writeHistory(s, 'forca', [mk(5)]);
  assert.ok('luna-forca:history' in s.m);
  assert.deepEqual(readHistory(s, 'forca'), [mk(5)]);
  assert.deepEqual(readHistory(s, 'sudoku'), []);
});
test('histórico: dado corrompido ou storage bloqueado não quebra', () => {
  for (const v of ['abc', '{}', 'null', '"x"']) assert.deepEqual(readHistory(memStore({ 'luna-forca:history': v }), 'forca'), []);
  const mixed = JSON.stringify([null, { at: 'x' }, { at: 1 }, mk(1e300), mk(7)]);
  assert.deepEqual(readHistory(memStore({ 'luna-forca:history': mixed }), 'forca'), [mk(7)]);
  const blocked = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.deepEqual(readHistory(blocked, 'forca'), []);
  assert.doesNotThrow(() => writeHistory(blocked, 'forca', [mk(1)]));
  assert.deepEqual(readHistory(null, 'forca'), []);
});
test('formatDay: DD/MM', () => assert.equal(formatDay(new Date(2026, 11, 5, 10).getTime()), '05/12'));

const DAY = 86400000;
test('regras: abrem na primeira vez e ficam 30 dias fechadas, por jogo', () => {
  const s = memStore();
  assert.equal(RULES_DAYS, 30);
  assert.equal(rulesDue(s, 'forca', 1000), true);
  saveRulesClosed(s, 'forca', 1000);
  assert.deepEqual(s.m, { 'luna-forca:rules-closed': '1000' });
  assert.equal(rulesDue(s, 'forca', 1000), false);
  assert.equal(rulesDue(s, 'forca', 1000 + 30 * DAY - 1), false);
  assert.equal(rulesDue(s, 'forca', 1000 + 30 * DAY), true);
  assert.equal(rulesDue(s, 'termo', 1000), true);
});
test('regras: data inválida, no futuro ou storage bloqueado mostram as regras', () => {
  for (const v of ['abc', '', '5000']) assert.equal(rulesDue(memStore({ [rulesKey('forca')]: v }), 'forca', 1000), true, v);
  assert.equal(rulesDue(null, 'forca', 1000), true);
  assert.doesNotThrow(() => saveRulesClosed(null, 'forca', 1000));
});
test('regras: altura pela área visível, não por 100vh', () => {
  const rule = cssText.match(/dialog\.rules-modal \{([^}]*)\}/)[1];
  assert.match(rule, /height: min\(600px, calc\(100% - 24px\)\)/);
  assert.doesNotMatch(rule, /vh/);
});
