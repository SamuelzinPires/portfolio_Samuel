// Testes das contas da malha de pontos (src/lib/malha.ts): `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COR, corHex, emPx, meioDaGrade, montarGrade, passoDaGrade, pontosNoEixo, TETO } from '../src/lib/malha.ts';

test('a grade repete a do CSS: o 1º ponto fica a meio passo da borda', () => {
  const { posicoes, total } = montarGrade(260, 130, 26, 100, 50);
  assert.deepEqual([posicoes[0], posicoes[1]], [13, 13]);
  assert.equal(posicoes[3] - posicoes[0], 26);
  assert.equal(total, pontosNoEixo(260, 26) * pontosNoEixo(130, 26));
});

test('verde no centro, azul claro em volta, cinza longe', () => {
  const { posicoes, cores } = montarGrade(600, 600, 20, 150, 60);
  for (let i = 0; i < cores.length; i++) {
    const d = Math.hypot(posicoes[i * 3] - 300, posicoes[i * 3 + 1] - 300);
    assert.equal(cores[i], d <= 60 ? COR.verde : d <= 150 ? COR.claro : COR.longe);
  }
  assert.ok(cores.includes(COR.verde) && cores.includes(COR.claro) && cores.includes(COR.longe));
});

test('nunca passa do teto de pontos: em tela grande o passo cresce', () => {
  for (const [largura, altura] of [[390, 220], [600, 600], [1440, 900], [2560, 1440], [3840, 2160]]) {
    for (const [nivel, teto] of Object.entries(TETO)) {
      const passo = passoDaGrade(largura, altura, 20, teto);
      assert.ok(montarGrade(largura, altura, passo, 100, 40).total <= teto, `${largura}×${altura} ${nivel}`);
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
  assert.equal(montarGrade(0, 0, 20, 10, 5).total, 0);
});

test('lê as medidas e as cores escritas no CSS', () => {
  assert.equal(emPx(' 26px'), 26);
  assert.equal(emPx('9.5rem'), 152);
  assert.equal(emPx(''), 0);
  assert.deepEqual(corHex(' #58A6FF'), [88 / 255, 166 / 255, 1]);
});
