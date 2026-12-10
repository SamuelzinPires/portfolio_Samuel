// Testes do mapa de projetos (src/lib/mapa.ts): `npm test`. Datas e títulos dos 8 projetos, do frontmatter.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { caixasDoPonto, calcularMapa, colidem, MAPA, resumoCabeADireita } from '../src/lib/mapa.ts';

const d = (s) => new Date(`${s}T00:00:00Z`);
const p = (id, titulo, inicio, fim) => ({ id, titulo, inicio: d(inicio), fim: fim && d(fim) });
const REAIS = [
  p('finops', 'FinOps Data Engineering', '2026-02-21', '2026-02-21'),
  p('etl-vagas', 'ETL Vagas Tech', '2026-02-25', '2026-03-07'),
  p('agrotech', 'Pipeline ELT AgroTech AWS', '2026-03-11', '2026-03-31'),
  p('foundations', 'Data Project Foundations', '2026-04-16', '2026-04-23'),
  p('northwind', 'Northwind SQL Analytics', '2026-06-10', '2026-06-10'),
  p('crud', 'CRUD API Data Application', '2026-07-09', '2026-08-01'),
  p('data-quality', 'Data Quality Engineering', '2026-08-02', '2026-08-06'),
  p('airflow', 'Airflow ETL Orchestration', '2026-08-18', '2026-10-25'),
];

function sobreposicoes(mapa, entrada, largura = mapa.larguraMinima) {
  const titulo = new Map(entrada.map((e) => [e.id, e.titulo]));
  const caixas = mapa.pontos.map((ponto) => [ponto.id, caixasDoPonto(ponto, titulo.get(ponto.id), largura)]);
  const achadas = [];
  for (let i = 0; i < caixas.length; i++) {
    if (caixas[i][1].some((c) => c.x0 < 0 || c.x1 > largura)) achadas.push(`${caixas[i][0]} sai do mapa`);
    for (let j = i + 1; j < caixas.length; j++) {
      if (caixas[i][1].some((a) => caixas[j][1].some((b) => colidem(a, b)))) achadas.push(`${caixas[i][0]} × ${caixas[j][0]}`);
    }
  }
  return achadas;
}

test('o eixo vai do mês do 1º projeto ao do último fim', () => {
  const m = calcularMapa(REAIS);
  assert.deepEqual(m.meses.map((x) => x.rotulo), ['FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT']);
  assert.equal(m.meses.at(-1).ultimo, true);
});

test('cada projeto fica no mês em que começou; o 2º do mesmo mês anda um pouco', () => {
  const m = calcularMapa(REAIS);
  const x = (id) => (m.pontos.find((q) => q.id === id).xPct / 100) * MAPA.referencia;
  assert.equal(Math.round(x('finops')), 165);
  assert.equal(Math.round(x('etl-vagas') - x('finops')), MAPA.mesmoMes);
  const passo = (MAPA.referencia - MAPA.margemEsquerda - MAPA.margemDireita) / 8;
  assert.equal(Math.round(x('agrotech')), Math.round(MAPA.margemEsquerda + passo));
  assert.equal(Math.round(x('airflow') - x('data-quality')), MAPA.mesmoMes);
});

test('com os 8 projetos nada se sobrepõe, da menor largura às maiores', () => {
  const m = calcularMapa(REAIS);
  assert.equal(m.larguraMinima, MAPA.larguraMinima);
  // 934 = área útil numa tela de 1024 px
  for (const largura of [m.larguraMinima, 934, 1280, 1440, 1920]) assert.deepEqual(sobreposicoes(m, REAIS, Math.max(largura, m.larguraMinima)), [], `${largura}px`);
});

test('projeto novo no fim não muda a altura dos anteriores', () => {
  const antes = calcularMapa(REAIS);
  const depois = calcularMapa([...REAIS, p('novo', 'Projeto Novo', '2026-10-02', '2026-10-30')]);
  for (const q of antes.pontos) assert.equal(depois.pontos.find((r) => r.id === q.id).y, q.y, q.id);
  assert.equal(depois.pontos.length, 9);
});

test('com 20 projetos nada se sobrepõe (o mapa ganha largura se precisar)', () => {
  const vinte = [...REAIS];
  for (let i = 0; i < 12; i++) {
    const mes = String(((i * 2) % 12) + 1).padStart(2, '0');
    vinte.push(p(`extra-${i}`, `Projeto de teste número ${i}`, `2027-${mes}-05`, `2027-${mes}-20`));
  }
  const m = calcularMapa(vinte);
  assert.equal(m.pontos.length, 20);
  assert.deepEqual(sobreposicoes(m, vinte), []);
});

test('só projeto sem data de fim aparece como em andamento, e o eixo vai até hoje', () => {
  assert.ok(calcularMapa(REAIS).pontos.every((q) => !q.emAndamento));
  const m = calcularMapa([...REAIS, p('aberto', 'Em aberto', '2026-09-01')], d('2026-12-15'));
  assert.equal(m.pontos.at(-1).emAndamento, true);
  assert.equal(m.meses.at(-1).rotulo, 'DEZ');
});

test('sem projetos não quebra', () => {
  assert.deepEqual(calcularMapa([]).pontos, []);
});

test('resumoCabeADireita: o resultado não depende da escala que a cena aplicou à seção', () => {
  // medidas de layout: o quadro tem 1200 px, o cartão 220 px; o ponto está em x = 940 (cabe? 940 + 30 + 220 = 1190 ≤ 1200) ou 960 (não cabe)
  for (const k of [1, 0.95, 0.86, 0.8, 0.78]) {
    assert.equal(resumoCabeADireita(940 * k, 220, 1200, k), true, `cabe com escala ${k}`);
    assert.equal(resumoCabeADireita(960 * k, 220, 1200, k), false, `não cabe com escala ${k}`);
  }
  // sem a correção, a medida encolhida diria que sempre cabe: é o erro que a escala evita
  assert.equal(resumoCabeADireita(960 * 0.8, 220, 1200), true);
  assert.equal(resumoCabeADireita(100, 220, 1200, 0), true, 'escala 0 é tratada como 1 (sem dividir por zero)');
});
