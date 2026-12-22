import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
const cfg = { ...L.COBRINHA_CONFIG, ads: { ...L.COBRINHA_CONFIG.ads, enabled: true } };
const play = s => ({ ...s, status: 'playing' });
const S = (snake, extra) => play({ ...L.newGame(cfg, L.mulberry32(1), false), snake, food: { x: 0, y: 0 }, ...extra });
const R = () => L.mulberry32(1);

test('partida inicial', () => {
  const s = L.newGame(cfg, L.mulberry32(1), false);
  assert.deepEqual(s.snake, [{ x: 8, y: 8 }, { x: 7, y: 8 }, { x: 6, y: 8 }]);
  assert.equal(s.dir, 'right'); assert.equal(s.status, 'ready');
  assert.ok(!s.snake.some(p => p.x === s.food.x && p.y === s.food.y));
});
test('placeFood nunca escolhe célula ocupada e devolve null sem espaço', () => {
  const tiny = { ...cfg, cols: 2, rows: 2 };
  const occ = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }];
  for (let seed = 1; seed < 50; seed++) assert.deepEqual(L.placeFood(occ, tiny, L.mulberry32(seed)), { x: 0, y: 1 });
  assert.equal(L.placeFood([...occ, { x: 0, y: 1 }], tiny, L.mulberry32(1)), null);
});
test('não dá meia-volta e começa no primeiro comando', () => {
  const s = L.newGame(cfg, L.mulberry32(1), false);
  assert.equal(L.enqueueDirection(s, 'left', cfg).status, 'ready');
  const up = L.enqueueDirection(s, 'up', cfg); assert.equal(up.status, 'playing'); assert.deepEqual(up.queue, ['up']);
  assert.equal(L.enqueueDirection(s, 'right', cfg).status, 'playing');
});
test('duas teclas no mesmo passo viram em dois passos', () => {
  let s = L.enqueueDirection(L.enqueueDirection(S([{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }]), 'up', cfg), 'left', cfg);
  assert.deepEqual(s.queue, ['up', 'left']);
  assert.equal(L.enqueueDirection(s, 'down', cfg).queue.length, 2);
  s = L.step(s, R(), cfg); assert.deepEqual(s.snake[0], { x: 5, y: 4 });
  s = L.step(s, R(), cfg); assert.deepEqual(s.snake[0], { x: 4, y: 4 }); assert.equal(s.status, 'playing');
});
test('parede termina; sem paredes dá a volta', () => {
  const edge = [{ x: 16, y: 3 }, { x: 15, y: 3 }, { x: 14, y: 3 }];
  const over = L.step(S(edge), R(), cfg);
  assert.equal(over.status, 'over'); assert.deepEqual(over.snake, edge); assert.ok(over.beforeCrash);
  assert.deepEqual(L.step(S(edge, { wrap: true }), R(), cfg).snake[0], { x: 0, y: 3 });
});
test('cabeça pode entrar onde a cauda sai, mas não depois de comer', () => {
  const ring = [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 4, y: 6 }, { x: 4, y: 5 }];
  assert.equal(L.step(S(ring, { dir: 'left' }), R(), cfg).status, 'playing');
  assert.equal(L.step(S(ring, { dir: 'left', food: { x: 4, y: 5 } }), R(), cfg).status, 'over');
});
test('comer cresce, pontua e repõe a comida fora da cobra', () => {
  const s = L.step(S([{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }], { food: { x: 6, y: 5 } }), L.mulberry32(2), cfg);
  assert.equal(s.snake.length, 4); assert.equal(s.score, 10); assert.equal(s.eaten, 1);
  assert.ok(!s.snake.some(p => p.x === s.food.x && p.y === s.food.y));
});
test('grade cheia = vitória', () => {
  const tiny = { ...cfg, cols: 3, rows: 1 };
  const s = L.step(S([{ x: 1, y: 0 }, { x: 0, y: 0 }], { food: { x: 2, y: 0 } }), R(), tiny);
  assert.equal(s.status, 'won'); assert.equal(s.food, null);
});
test('velocidade', () => {
  assert.equal(L.intervalFor(0, cfg), 160); assert.equal(L.intervalFor(4, cfg), 160);
  assert.equal(L.intervalFor(5, cfg), 148); assert.equal(L.intervalFor(1000, cfg), 70);
});
test('bônus aparece na 7ª comida, some depois de 40 passos e vale 50 sem crescer', () => {
  const s = L.step(S([{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }], { food: { x: 6, y: 5 }, eaten: 6 }), L.mulberry32(3), cfg);
  assert.equal(s.bonus.ttl, 40);
  const len = s.snake.length; const head = s.snake[0];
  const eat = L.step({ ...s, bonus: { x: head.x + 1, y: head.y, ttl: 5 }, food: { x: 0, y: 0 } }, L.mulberry32(3), cfg);
  assert.equal(eat.score, s.score + 50); assert.equal(eat.snake.length, len); assert.equal(eat.bonus, null);
  assert.equal(L.step({ ...s, bonus: { x: 0, y: 16, ttl: 1 } }, L.mulberry32(3), cfg).bonus, null);
});
test('pausa e anúncio para continuar', () => {
  const p = L.togglePause(S([{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }]));
  assert.equal(p.status, 'paused'); assert.equal(L.step(p, R(), cfg), p);
  assert.equal(L.togglePause(p).status, 'playing'); assert.equal(L.pause(play(p)).status, 'paused');
  const over = L.step(S([{ x: 16, y: 3 }, { x: 15, y: 3 }, { x: 14, y: 3 }], { score: 30 }), R(), cfg);
  assert.ok(L.canWatchAd(over, cfg));
  const back = L.applyAdReward(over, cfg);
  assert.equal(back.status, 'ready'); assert.equal(back.score, 30); assert.equal(back.adsUsed, 1);
  const again = L.step(play(back), R(), cfg);
  assert.equal(again.status, 'over'); assert.ok(!L.canWatchAd(again, cfg));
});
test('publicidade desligada: sem anúncio recompensado', () => {
  const over = L.step(S([{ x: 16, y: 3 }, { x: 15, y: 3 }, { x: 14, y: 3 }], { score: 30 }), R(), L.COBRINHA_CONFIG);
  assert.equal(over.status, 'over'); assert.ok(over.beforeCrash);
  assert.equal(L.COBRINHA_CONFIG.ads.enabled, false);
  assert.equal(L.canWatchAd(over, L.COBRINHA_CONFIG), false);
  assert.equal(L.applyAdReward(over, L.COBRINHA_CONFIG), over);
});
test('com publicidade ligada a recompensa continua funcionando', () => {
  const over = L.step(S([{ x: 16, y: 3 }, { x: 15, y: 3 }, { x: 14, y: 3 }], { score: 30 }), R(), cfg);
  assert.equal(L.canWatchAd(over, cfg), true);
});
test('recorde por modo', () => {
  const r = L.updateRecord({ walls: 0, wrap: 0 }, false, 120);
  assert.deepEqual(r, { record: { walls: 120, wrap: 0 }, isNew: true });
  assert.equal(L.updateRecord(r.record, false, 120).isNew, false);
  assert.equal(L.updateRecord(r.record, true, 10).record.wrap, 10);
});
test('storage seguro', () => {
  const bad = { getItem: () => '[1,2]', setItem() {} };
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.deepEqual(L.loadRecord(bad), { walls: 0, wrap: 0 });
  assert.equal(L.loadWrap(boom), false); assert.doesNotThrow(() => L.saveRecord(boom, { walls: 1, wrap: 0 }));
});
test('historyEntry: vitória e fim de jogo, com e sem paredes', () => {
  assert.deepEqual(L.historyEntry({ score: 120, won: false, wrap: false }, '7'), { id: '7', level: 'Padrão', result: 'Fim de jogo', detail: '120 pontos · com paredes' });
  assert.deepEqual(L.historyEntry({ score: 120, won: true, wrap: true }, '8'), { id: '8', level: 'Padrão', result: 'Venceu', detail: '120 pontos · sem paredes' });
});
test('recordRows: zero vira traço', () => {
  assert.deepEqual(L.recordRows({ walls: 0, wrap: 0 }), [['Com paredes', '—'], ['Sem paredes', '—']]);
  assert.deepEqual(L.recordRows({ walls: 120, wrap: 30 }), [['Com paredes', '120'], ['Sem paredes', '30']]);
});
