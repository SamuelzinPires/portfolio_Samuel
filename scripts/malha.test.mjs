// Testes das contas da malha de pontos (src/lib/malha.ts): `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COR, corHex, corPorDistancia, emPx, meioDaGrade, montarGrade, passoDaGrade, pontosNoEixo, TETO } from '../src/lib/malha.ts';

test('a grade repete a do CSS: o 1º ponto fica a meio passo da borda', () => {
  const { posicoes, total } = montarGrade(260, 130, 26);
  assert.deepEqual([posicoes[0], posicoes[1]], [13, 13]);
  assert.equal(posicoes[3] - posicoes[0], 26);
  assert.equal(total, pontosNoEixo(260, 26) * pontosNoEixo(130, 26));
});

test('a grade de tela inteira coincide com a da caixa da A2', () => {
  const caixa = [757, 204];
  const tela = montarGrade(1440, 900, 26, caixa);
  const chave = (x, y) => `${Math.round(x)},${Math.round(y)}`;
  const naTela = new Set();
  for (let i = 0; i < tela.total; i++) naTela.add(chave(tela.posicoes[i * 3], tela.posicoes[i * 3 + 1]));
  const daCaixa = montarGrade(600, 450, 26);
  for (let i = 0; i < daCaixa.total; i++) {
    const x = caixa[0] + daCaixa.posicoes[i * 3];
    const y = caixa[1] + daCaixa.posicoes[i * 3 + 1];
    if (x <= 1440 && y <= 900) assert.ok(naTela.has(chave(x, y)), chave(x, y));
  }
  assert.ok(tela.posicoes[0] >= 0 && tela.posicoes[0] < 26);
});

test('verde no centro, depois azul claro, azul, azul fraco e cinza', () => {
  const limites = [70, 115, 175, 240];
  assert.deepEqual(
    [0, 70, 71, 115, 160, 200, 241].map((d) => corPorDistancia(d, limites)),
    [COR.verde, COR.verde, COR.claro, COR.claro, COR.azul, COR.fraco, COR.longe],
  );
  // na A2 só há verde, azul claro e cinza
  assert.equal(corPorDistancia(100, [72, 152, 0, 0]), COR.claro);
  assert.equal(corPorDistancia(160, [72, 152, 0, 0]), COR.longe);
});

test('nunca passa do teto de pontos: em tela grande o passo cresce', () => {
  for (const [largura, altura] of [[390, 220], [600, 600], [1440, 900], [2560, 1440], [3840, 2160]]) {
    for (const [nivel, teto] of Object.entries(TETO)) {
      const passo = passoDaGrade(largura, altura, 20, teto);
      assert.ok(montarGrade(largura, altura, passo).total <= teto, `${largura}×${altura} ${nivel}`);
      assert.ok(passo >= 20);
    }
  }
  assert.equal(passoDaGrade(600, 600, 26, TETO.completa), 26); // cabendo, não muda
});

test('o anel central cai em cima de um ponto da grade, o mais perto do meio', () => {
  for (const [tamanho, passo] of [[600, 26], [358, 20], [220, 20], [10, 26]]) {
    const meio = meioDaGrade(tamanho, passo);
    assert.equal((meio - passo / 2) % passo, 0);
    assert.ok(tamanho < passo || Math.abs(meio - tamanho / 2) <= passo / 2);
  }
});

test('tamanho zero não gera ponto', () => {
  assert.equal(montarGrade(0, 0, 20).total, 0);
});

test('lê as medidas e as cores escritas no CSS', () => {
  assert.equal(emPx(' 26px'), 26);
  assert.equal(emPx('9.5rem'), 152);
  assert.equal(emPx(''), 0);
  assert.deepEqual(corHex(' #58A6FF'), [88 / 255, 166 / 255, 1]);
});
