// Testes da abertura: quando o porteiro liga ou não liga, e se a regra de segurança libera exatamente ele.
// Rodam sem navegador e sem dependência: `npm test`.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { fragmentos, nomeCaos } from '../src/data/abertura.ts';
import { site } from '../src/data/site.ts';

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');
const normalizar = (texto) => texto.replace(/\r\n?/g, '\n'); // igual ao Base.astro
const porteiro = normalizar(ler('src/scripts/porteiro.js'));
const impressao = (texto) => `'sha256-${createHash('sha256').update(texto, 'utf8').digest('base64')}'`;

/** Roda o porteiro num navegador de mentira e diz se a abertura toca. */
function entrar({ jaEntrou = false, caminho = '/', ancora = '', aba = 'visible', reduzido = false, economia, bloqueado = false } = {}) {
  const guardado = new Map(jaEntrou ? [['portfolio:abertura', '1']] : []);
  const atributos = new Set();
  const barrado = () => {
    throw new Error('sessionStorage bloqueado');
  };
  vm.runInNewContext(porteiro, {
    sessionStorage: bloqueado
      ? { getItem: barrado, setItem: barrado }
      : { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, v) },
    location: { pathname: caminho, hash: ancora },
    document: { visibilityState: aba, documentElement: { setAttribute: (nome) => atributos.add(nome) } },
    matchMedia: (consulta) => ({ matches: reduzido && consulta.includes('prefers-reduced-motion: reduce') }),
    navigator: economia === undefined ? {} : { connection: { saveData: economia } },
  });
  return { toca: atributos.has('data-abertura'), marcou: guardado.has('portfolio:abertura') };
}

test('toca na primeira visita à home', () => {
  assert.deepEqual(entrar(), { toca: true, marcou: true });
  assert.equal(entrar({ economia: false }).toca, true);
});

test('não toca de novo na mesma visita (recarregar, voltar)', () => {
  assert.equal(entrar({ jaEntrou: true }).toca, false);
});

test('quem começa por outra página já conta como visita iniciada', () => {
  assert.deepEqual(entrar({ caminho: '/projetos' }), { toca: false, marcou: true });
});

for (const [nome, caso] of [
  ['endereço com #', { ancora: '#projetos' }],
  ['aba aberta em segundo plano', { aba: 'hidden' }],
  ['movimento reduzido', { reduzido: true }],
  ['economia de dados', { economia: true }],
]) {
  test(`não toca: ${nome}`, () => assert.equal(entrar(caso).toca, false));
}

test('com o sessionStorage bloqueado não toca e não quebra', () => {
  assert.equal(entrar({ bloqueado: true }).toca, false);
});

test('a regra de segurança libera o porteiro pela impressão digital, e nada além disso', () => {
  const regras = JSON.parse(ler('vercel.json'))
    .headers.flatMap((r) => r.headers)
    .filter((h) => h.key === 'Content-Security-Policy');
  assert.ok(regras.length >= 2);
  for (const { value } of regras) {
    const script = value.split(';').find((d) => d.trim().startsWith('script-src'));
    assert.equal(script.trim(), `script-src 'self' ${impressao(porteiro)}`, `hash novo para o vercel.json: ${impressao(porteiro)}`);
    assert.doesNotMatch(value, /unsafe-eval/);
  }
});

const dist = new URL('../dist/', import.meta.url);
test('no site montado, o único script embutido é o porteiro', { skip: !existsSync(dist) && 'rode npm run build antes' }, () => {
  const paginas = readdirSync(dist, { recursive: true }).filter((a) => a.endsWith('.html'));
  assert.ok(paginas.length > 10);
  for (const pagina of paginas) {
    const html = readFileSync(new URL(pagina.replaceAll('\\', '/'), dist), 'utf8');
    const embutidos = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    for (const texto of embutidos) assert.equal(impressao(texto), impressao(porteiro), `script embutido não liberado em ${pagina}`);
  }
});

test('o nome embaralhado tem as mesmas palavras e o mesmo número de letras do nome', () => {
  assert.deepEqual(
    nomeCaos.split(' ').map((p) => [...p].length),
    site.nome.split(' ').map((p) => [...p].length),
  );
});

test('o celular recebe menos peças, dentro do orçamento (até 25) e o computador até 60', () => {
  assert.ok(fragmentos.filter((f) => f.celular).length <= 25);
  assert.ok(fragmentos.length <= 60);
});
