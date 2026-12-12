// Testes dos dados de tecnologias (src/data/tecnologias.ts + src/lib/tecnologias.ts): `npm test`.
// Lê os 8 projetos de verdade (frontmatter) e confere o catálogo, os ícones e a licença. Nada de contagem na tela.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { GRUPOS, TECNOLOGIAS } from '../src/data/tecnologias.ts';
import {
  agruparTecnologias,
  indiceDeAliases,
  normalizarNome,
  origemDosCartoes,
  stackSemEquivalente,
  tecnologiasDoStack,
} from '../src/lib/tecnologias.ts';

const PASTA_PROJETOS = new URL('../src/content/projetos/', import.meta.url);
const PASTA_ICONES = new URL('../src/assets/tecnologias/', import.meta.url);

/** Os projetos reais, do mais antigo ao mais recente, só com o que o teste precisa. */
function projetosReais() {
  return readdirSync(PASTA_PROJETOS)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const texto = readFileSync(new URL(f, PASTA_PROJETOS), 'utf8').replace(/\r\n/g, '\n');
      const stack = /^stack:\s*\[(.*)\]\s*$/m.exec(texto)?.[1];
      const inicio = /^inicio:\s*(\S+)/m.exec(texto)?.[1];
      assert.ok(stack && inicio, `${f}: faltou stack ou inicio`);
      return { id: f.replace(/\.md$/, ''), inicio, stack: stack.split(',').map((s) => s.trim()) };
    })
    .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.id.localeCompare(b.id));
}

test('catálogo: id e nome únicos, todo grupo existe, nenhum grupo vazio', () => {
  const ids = TECNOLOGIAS.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, 'id repetido');
  const nomes = TECNOLOGIAS.map((t) => t.nome);
  assert.equal(new Set(nomes).size, nomes.length, 'nome repetido');
  const grupos = new Set(GRUPOS.map((g) => g.id));
  for (const t of TECNOLOGIAS) assert.ok(grupos.has(t.grupo), `${t.id}: grupo ${t.grupo} não existe`);
  for (const g of GRUPOS) assert.ok(TECNOLOGIAS.some((t) => t.grupo === g.id), `grupo ${g.id} sem tecnologia`);
});

test('catálogo: a lista é a do README do perfil mais a AWS (e nada além disso)', () => {
  const porGrupo = Object.fromEntries(agruparTecnologias().map((g) => [g.grupo.id, g.itens.map((t) => t.nome)]));
  assert.deepEqual(porGrupo, {
    dados: ['Python', 'PostgreSQL', 'Pandas', 'DuckDB'],
    orquestracao: ['Airflow', 'Docker', 'GitHub Actions', 'AWS', 'Linux'],
    qualidade: ['pytest', 'Pandera', 'Pydantic', 'FastAPI', 'SQLAlchemy', 'Streamlit'],
    ferramentas: ['Git', 'GitHub', 'VS Code', 'Poetry'],
    aprofundando: ['Apache Spark', 'Delta Lake'],
  });
});

test('ícones: todo ícone citado existe; sem ícone exige monograma; nenhum arquivo sobrando', () => {
  for (const t of TECNOLOGIAS) {
    if (t.icone) assert.ok(existsSync(new URL(`${t.icone}.svg`, PASTA_ICONES)), `${t.id}: falta ${t.icone}.svg`);
    else assert.match(t.monograma ?? '', /^[A-Za-z]{2}$/, `${t.id}: sem ícone e sem monograma de 2 letras`);
  }
  const usados = new Set(TECNOLOGIAS.flatMap((t) => (t.icone ? [`${t.icone}.svg`] : [])));
  const naPasta = readdirSync(PASTA_ICONES).filter((f) => f.endsWith('.svg'));
  assert.deepEqual([...naPasta].sort(), [...usados].sort(), 'SVG na pasta que o catálogo não usa (ou o contrário)');
});

test('ícones: só <svg> local, sem script, imagem, link externo, estilo nem data:', () => {
  for (const f of readdirSync(PASTA_ICONES).filter((n) => n.endsWith('.svg'))) {
    const svg = readFileSync(new URL(f, PASTA_ICONES), 'utf8');
    assert.match(svg, /^\s*<svg[\s>]/, `${f}: não começa em <svg>`);
    assert.doesNotMatch(svg, /<script|<image|<foreignObject|<style|\son\w+\s*=|javascript:|data:|https?:\/\/(?!www\.w3\.org\/)/i, `${f}: conteúdo não permitido`);
    assert.ok(svg.length < 12_000, `${f}: SVG grande demais (${svg.length} bytes)`);
  }
});

test('licenças dos ícones estão no repositório (sem linha de créditos na tela)', () => {
  assert.match(readFileSync(new URL('LICENCA-DEVICON.txt', PASTA_ICONES), 'utf8'), /MIT License/i);
  assert.match(readFileSync(new URL('LICENCA-SIMPLE-ICONS.txt', PASTA_ICONES), 'utf8'), /CC0/);
});

test('aliases: cada nome aponta para uma só tecnologia e ignora maiúsculas e espaços', () => {
  const indice = indiceDeAliases();
  assert.equal(indice.get('postgres'), 'postgresql');
  assert.equal(indice.get(normalizarNome('  GH   Actions ')), 'githubactions');
  assert.equal(indice.get(normalizarNome('Airflow 3')), 'airflow');
  assert.throws(
    () => indiceDeAliases([
      { id: 'a', nome: 'A', grupo: 'dados', monograma: 'AA', aliases: ['x'] },
      { id: 'b', nome: 'B', grupo: 'dados', monograma: 'BB', aliases: ['X'] },
    ]),
    /Alias/,
  );
});

test('stack real: Postgres e PostgreSQL contam como uma só e entradas desconhecidas não derrubam nada', () => {
  assert.deepEqual(tecnologiasDoStack(['Postgres', 'PostgreSQL', 'Python', 'Looker Studio']).sort(), ['postgresql', 'python']);
  assert.deepEqual(tecnologiasDoStack([]), []);
});

test('origem dos cartões: o projeto mais antigo que usa cada tecnologia', () => {
  const projetos = projetosReais();
  assert.equal(projetos.length, 8);
  const ids = projetos.map((p) => p.id);
  const origem = origemDosCartoes(projetos);
  const de = (tec) => (origem[tec] === null ? null : ids[origem[tec]]);
  assert.equal(de('python'), 'finops-data-engineering');
  assert.equal(de('postgresql'), 'finops-data-engineering');
  assert.equal(de('aws'), 'agrotech-elt-aws');
  assert.equal(de('poetry'), 'data-project-foundations');
  assert.equal(de('githubactions'), 'data-project-foundations');
  assert.equal(de('pytest'), 'data-project-foundations');
  assert.equal(de('fastapi'), 'crud-api-data-app');
  assert.equal(de('duckdb'), 'data-quality-engineering');
  assert.equal(de('pandera'), 'data-quality-engineering');
  assert.equal(de('airflow'), 'airflow-etl-orchestration');
  for (const sem of ['linux', 'git', 'github', 'vscode', 'spark', 'delta']) assert.equal(origem[sem], null, `${sem} não está no stack de nenhum projeto`);
});

test('toda tecnologia em uso nos projetos está no catálogo e nenhuma sem projeto é inventada como usada', () => {
  const projetos = projetosReais();
  const origem = origemDosCartoes(projetos);
  const sem = Object.entries(origem).filter(([, i]) => i === null).map(([id]) => id).sort();
  assert.deepEqual(sem, ['delta', 'git', 'github', 'linux', 'spark', 'vscode']);
});

test('entradas do stack sem equivalente só são listadas (aviso), sem falhar', () => {
  const fora = stackSemEquivalente(projetosReais());
  assert.ok(Array.isArray(fora));
  for (const esperado of ['boto3', 'Plotly', 'SQLite']) assert.ok(fora.includes(esperado), `${esperado} deveria aparecer no aviso`);
  console.log(`# aviso: ${fora.length} itens do stack sem cartão: ${fora.join(', ')}`);
});
