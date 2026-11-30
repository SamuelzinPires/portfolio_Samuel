// Testes das contas da cena de rolagem (src/lib/cena.ts): `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ampliacao, entreTelas, etapa, LIMITES_Z1, LIMITES_Z2, MARCOS, PASSO_Z1, PASSO_Z2 } from '../src/lib/cena.ts';

test('no topo nada mudou: é a A2', () => {
  assert.deepEqual(etapa(0), { abrir: 0, mergulho: 0, sumir: 0 });
  assert.equal(ampliacao(0, 26), 1);
});

test('Z1 e Z2 chegam nas medidas do Paper e o fim apaga os pontos', () => {
  const perto = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
  perto(ampliacao(MARCOS.chegaZ1, 26) * 26, PASSO_Z1);
  perto(ampliacao(MARCOS.saiZ1, 26) * 26, PASSO_Z1); // parado no Z1 para brincar com o cursor
  perto(ampliacao(MARCOS.chegaZ2, 26) * 26, PASSO_Z2);
  assert.equal(etapa(MARCOS.fim).sumir, 1);
  assert.deepEqual(entreTelas([0, 0, 0, 0], LIMITES_Z1, LIMITES_Z2, MARCOS.chegaZ2), [...LIMITES_Z2]);
});

test('a ampliação só cresce enquanto se rola para baixo', () => {
  let anterior = 0;
  for (let s = 0; s <= 2.2; s += 0.01) {
    const z = ampliacao(s, 26);
    assert.ok(z >= anterior - 1e-9, `s=${s}`);
    anterior = z;
  }
});
