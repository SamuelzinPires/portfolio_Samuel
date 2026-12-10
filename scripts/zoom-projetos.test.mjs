// Testes das contas do zoom do computador (src/lib/zoom-projetos.ts): `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MARCOS } from '../src/lib/cena.ts';
import {
  ALVO_DO_ROLAR,
  escalaParaCaber,
  ESCALA_MINIMA,
  espalhado,
  FIM_DA_CENA,
  INTERATIVO_EM,
  LIMITE_DE_S,
  posicaoDaCena,
  projetosInterativos,
  QUANDO_ESPALHA,
  QUANDO_REARMA,
  raioParaCobrir,
  revelaProjetos,
  REVELA,
  TRILHO_SVH,
  ZOOM,
  zoomDoAnel,
} from '../src/lib/zoom-projetos.ts';

test('o zoom começa onde a cena antiga terminava o mergulho e acaba antes de a seção aparecer por inteiro', () => {
  assert.equal(ZOOM.de, MARCOS.chegaZ2);
  assert.ok(ZOOM.ate > ZOOM.de && ZOOM.ate <= REVELA.ate);
  assert.equal(zoomDoAnel(ZOOM.de), 0);
  assert.equal(zoomDoAnel(ZOOM.ate), 1);
  assert.ok(zoomDoAnel(1.85) > 0 && zoomDoAnel(1.85) < 1);
});

test('a seção só aparece depois que o anel já está crescendo e fica inteira antes de ser tocável', () => {
  assert.equal(revelaProjetos(1.6), 0);
  assert.equal(revelaProjetos(REVELA.de), 0);
  assert.equal(revelaProjetos(REVELA.ate), 1);
  assert.ok(INTERATIVO_EM >= REVELA.ate);
  assert.equal(projetosInterativos(INTERATIVO_EM - 0.01), false);
  assert.equal(projetosInterativos(INTERATIVO_EM), true);
});

test('revela e zoom nunca recuam quando se rola para baixo', () => {
  let a = 0;
  let b = 0;
  for (let s = 0; s <= LIMITE_DE_S; s += 0.01) {
    assert.ok(zoomDoAnel(s) >= a - 1e-12);
    assert.ok(revelaProjetos(s) >= b - 1e-12);
    a = zoomDoAnel(s);
    b = revelaProjetos(s);
  }
});

test('espalhar tem histerese: não pisca perto da fronteira e rearma ao voltar', () => {
  assert.equal(espalhado(QUANDO_ESPALHA, false), true);
  assert.equal(espalhado(QUANDO_ESPALHA + 0.3, false), true);
  assert.equal(espalhado(2.1, true), true); // entre os dois limites mantém o que estava
  assert.equal(espalhado(2.1, false), false);
  assert.equal(espalhado(QUANDO_REARMA - 0.01, true), false);
  assert.equal(espalhado(0, true), false);
  assert.ok(QUANDO_REARMA < QUANDO_ESPALHA);
});

test('o ponto de parada do "role ↓" já tem a seção pronta, os pontos espalhados e a cena ainda presa', () => {
  assert.ok(ALVO_DO_ROLAR >= INTERATIVO_EM);
  assert.ok(ALVO_DO_ROLAR > QUANDO_ESPALHA);
  assert.ok(ALVO_DO_ROLAR <= FIM_DA_CENA);
  assert.equal(TRILHO_SVH, 260);
});

test('raioParaCobrir alcança o canto mais distante com folga', () => {
  assert.equal(Math.round(raioParaCobrir([0, 0], 300, 400, 0)), 500);
  assert.equal(Math.round(raioParaCobrir([150, 200], 300, 400, 0)), 250);
  assert.equal(Math.round(raioParaCobrir([150, 200], 300, 400, 60)), 310);
  // qualquer centro dentro do palco: o raio cobre os quatro cantos
  const r = raioParaCobrir([400, 300], 1000, 600);
  for (const [x, y] of [[0, 0], [1000, 0], [0, 600], [1000, 600]]) assert.ok(r >= Math.hypot(x - 400, y - 300));
});

test('posicaoDaCena limita a rolagem ao fim da cena', () => {
  assert.equal(posicaoDaCena(-50, 900), 0);
  assert.equal(posicaoDaCena(900, 900), 1);
  assert.equal(posicaoDaCena(99999, 900), LIMITE_DE_S);
});

test('escalaParaCaber: 1 quando cabe, encolhe até o mínimo e, abaixo dele, não encolhe', () => {
  assert.equal(escalaParaCaber(900, 800), 1);
  assert.equal(escalaParaCaber(800, 800), 1);
  assert.equal(Math.round(escalaParaCaber(684, 800) * 1000) / 1000, 0.855);
  assert.equal(escalaParaCaber(800 * ESCALA_MINIMA, 800), ESCALA_MINIMA);
  assert.equal(escalaParaCaber(800 * ESCALA_MINIMA - 1, 800), 1);
  assert.equal(escalaParaCaber(500, 0), 1);
  assert.equal(escalaParaCaber(0, 800), 1);
  for (let d = 100; d <= 1000; d += 25) {
    const k = escalaParaCaber(d, 800);
    assert.ok(k === 1 || (k >= ESCALA_MINIMA && k <= 1));
  }
});
