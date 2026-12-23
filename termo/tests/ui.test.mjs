// Exercita o bloco termo-ui com um DOM mínimo de mentira (sem dependências).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const block = id => html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)</script>'))[1];
const code = new vm.Script(['termo-words', 'termo-logic', 'termo-ui'].map(block).join('\n;\n'));

class El {
  constructor() { this.children = []; this.attrs = {}; this.dataset = {}; this.listeners = {}; this.className = ''; this.text = ''; this.open = false; this.style = { setProperty() {} }; }
  get classList() {
    const all = () => this.className.split(' ').filter(Boolean);
    return {
      add: c => { if (!all().includes(c)) this.className = [...all(), c].join(' '); },
      remove: c => { this.className = all().filter(x => x !== c).join(' '); },
    };
  }
  get textContent() { return this.text + this.children.map(c => typeof c === 'string' ? c : c.textContent).join(''); }
  set textContent(v) { this.text = String(v); this.children = []; }
  set innerHTML(v) { this.textContent = v; }
  append(...nodes) { this.children.push(...nodes); }
  appendChild(node) { this.children.push(node); }
  replaceChildren(...nodes) { this.text = ''; this.children = nodes; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k]; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  emit(type, event = {}) { for (const fn of this.listeners[type] || []) fn({ target: this, currentTarget: this, ...event }); }
  querySelector() { return new El(); }
  showModal() { this.open = true; }
  close() { this.open = false; }
  remove() {}
}

function memory(data = {}) {
  return { data, getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, removeItem: k => { delete data[k]; } };
}

// Abre o jogo. `start: false` para antes de "Jogar local".
function open({ store = memory(), now = new Date(2026, 11, 23, 12), start = true } = {}) {
  const page = { store, now, reloads: 0, rulesAsked: 0, history: [] };
  const ids = {}, gameEl = new El(), doc = new El(), win = new El();
  const byId = id => (ids[id] ||= new El());
  byId('modes').children = ['padrao', 'seis', 'duplo', 'quarteto'].map(level => Object.assign(new El(), { dataset: { level } }));
  const dialogs = () => ['result-modal', 'help-modal'].map(byId).filter(d => d.open);
  Object.assign(doc, {
    getElementById: byId,
    createElement: () => new El(),
    querySelector: sel => (sel === '.game' ? gameEl : dialogs()[0] || null),
    querySelectorAll: sel => (sel === 'dialog[open]' ? dialogs() : []),
  });
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(page.now.getTime()); } }
  Object.assign(win, { localStorage: store });
  const context = vm.createContext({
    window: win, document: doc, Date: FakeDate, setTimeout: () => 0, setInterval: () => 0, clearInterval() {},
    location: { reload: () => { page.reloads++; } },
    LunaStart: { init: boot => { if (start) boot(); } },
    LunaRules: { auto: () => { page.rulesAsked++; byId('help-modal').showModal(); } },
    LunaHistory: { add: entry => page.history.push(entry) },
  });
  code.runInContext(context);
  page.run = expr => JSON.parse(vm.runInContext('JSON.stringify(' + expr + ') ?? "null"', context));
  page.el = byId;
  page.win = win;
  page.mode = id => byId('modes').children.find(b => b.dataset.level === id).emit('click');
  page.esc = () => dialogs().forEach(d => d.close());
  page.key = (key, { on = [], repeat = false } = {}) => {
    const event = { key, repeat, prevented: false, preventDefault() { this.prevented = true; } };
    const target = { closest: sel => (on.some(s => sel.includes(s)) ? {} : null), blur() {} };
    for (const fn of doc.listeners.keydown) fn(Object.assign(event, { target }));
    return event;
  };
  page.word = w => { for (const c of w.normalize('NFD').replace(/[̀-ͯ]/g, '')) page.key(c); page.key('Enter'); };
  // Palavras aceitas que não respondem nenhum desafio do dia.
  page.fillers = () => page.run(`(()=>{const a=new Set(MODE_IDS.flatMap(m=>answersForDay(m,today,answerLists)).map(normalize));return validLists[config.wordLength].filter(w=>!a.has(normalize(w))).slice(0,9)})()`);
  page.boards = () => byId('boards').children.map(b => b.children.map(r => r.textContent));
  return page;
}

test('jogar um tipo grava só as chaves dele', () => {
  const page = open();
  page.esc();
  page.word(page.fillers()[0]);
  const padrao = { ...page.store.data };
  page.mode('duplo');
  page.word(page.fillers()[1]);
  assert.equal(page.store.data['luna-termo:state'], padrao['luna-termo:state']);
  assert.equal(page.store.data['luna-termo:stats'], padrao['luna-termo:stats']);
  assert.ok(page.store.data['luna-termo:state-duplo']);
  assert.ok(page.store.data['luna-termo:stats-duplo']);
});

test('Duplo só termina com as duas palavras, e o tabuleiro acertado para', () => {
  const page = open();
  page.esc();
  page.mode('duplo');
  const [first, second] = page.run('answers');
  page.word(first);
  assert.equal(page.run('state.status'), 'playing');
  const filler = page.fillers()[0];
  page.word(filler);
  page.key('z');
  const [done, other] = page.boards();
  assert.deepEqual(done, [first, '', '', '', '', '', '']);
  assert.deepEqual(other.slice(0, 3), [first, filler, 'z']);
  page.key('Backspace');
  page.word(second);
  assert.equal(page.run('state.status'), 'won');
});

test('virada do dia recarrega: ao digitar, ao voltar o foco e ao trocar de tipo', () => {
  for (const act of [p => p.key('a'), p => p.win.emit('focus'), p => p.mode('seis')]) {
    const page = open();
    page.esc();
    act(page);
    assert.equal(page.reloads, 0);
    const other = open();
    other.esc();
    other.now = new Date(2026, 11, 24, 0, 1);
    act(other);
    assert.ok(other.reloads > 0);
  }
});

test('regras: pedidas ao começar com partida em andamento, não com a do dia já terminada', () => {
  const page = open();
  assert.equal(page.rulesAsked, 1);
  page.esc();
  page.word(page.run('answers')[0]);
  const again = open({ store: page.store });
  assert.equal(again.rulesAsked, 0);
  assert.equal(again.el('result-modal').open, true);
});

test('outra aba no mesmo tipo: relê a partida sem contar de novo', () => {
  const store = memory();
  const a = open({ store });
  a.esc();
  a.mode('duplo');
  const b = open({ store });
  b.esc();
  const answers = a.run('answers');
  b.key('x');
  const event = { key: 'luna-termo:state-duplo' };
  b.win.emit('storage', { key: 'luna-termo:stats-duplo' });
  b.win.emit('storage', event);
  assert.equal(b.run('buffer'), 'x', 'sem palpite novo, as letras ficam');
  a.word(answers[0]);
  b.win.emit('storage', event);
  assert.deepEqual([b.run('buffer'), b.run('state.guesses.length')], ['', 1]);
  b.el('help-modal').showModal();
  a.word(answers[1]);
  b.win.emit('storage', event);
  assert.equal(b.run('state.status'), 'won');
  assert.equal(b.el('result-modal').open, false, 'não abre sobre outro diálogo');
  b.esc();
  b.word(a.fillers()[0]);
  assert.equal(JSON.parse(store.data['luna-termo:state-duplo']).status, 'won');
  assert.equal(JSON.parse(store.data['luna-termo:stats-duplo']).played, 1);
  assert.equal(b.history.length, 0);
});

test('outra aba termina a partida: abre o resultado se não há diálogo', () => {
  const store = memory();
  const a = open({ store });
  a.esc();
  const b = open({ store });
  b.esc();
  a.word(a.run('answers')[0]);
  b.win.emit('storage', { key: 'luna-termo:state' });
  assert.equal(b.el('result-modal').open, true);
  assert.equal(b.history.length, 0);
});

test('storage que lê mas não grava: a visita fica na memória', () => {
  const real = memory({ 'luna-termo:stats': JSON.stringify({ played: 3, wins: 3, distribution: { 2: 3 } }) });
  real.setItem = () => { throw new Error('cheio'); };
  const page = open({ store: real });
  page.esc();
  assert.equal(page.run('stats.played'), 3, 'o que já estava salvo continua legível');
  page.word(page.run('answers')[0]);
  assert.equal(page.run('stats.played'), 4);
  assert.match(page.el('stats-grid').textContent, /^4Jogos/);
  page.esc();
  page.mode('seis');
  page.mode('padrao');
  assert.equal(page.run('state.status'), 'won');
});

test('Enter repetido é ignorado', () => {
  const page = open();
  page.esc();
  assert.equal(page.key('Enter', { repeat: true }).prevented, true);
  assert.equal(page.el('toast').children.length, 0);
});

test('Enter num botão do cabeçalho não envia o palpite', () => {
  const page = open();
  page.esc();
  assert.equal(page.key('Enter', { on: ['.header-btns'] }).prevented, false);
  assert.equal(page.el('toast').children.length, 0);
  page.key('Enter');
  assert.equal(page.el('toast').children.length, 1);
});
