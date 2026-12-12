// Contrato da página e da cena de Tecnologias: CSS só com variáveis do tema, HTML sem style="" (a CSP barra),
// nenhum recurso externo, nenhuma contagem na tela e as peças ligadas (menu, sitemap, home). `npm test`.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const semComentarios = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const temDist = existsSync(new URL('../dist/tecnologias/index.html', import.meta.url));

const css = semComentarios(ler('src/styles/tecnologias.css'));
const componente = ler('src/components/Tecnologias.astro');

test('CSS: só variáveis do tema (sem #hex, rgb(), hsl() nem url(data:)', () => {
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b/, 'cor solta em #hex');
  assert.doesNotMatch(css, /\b(rgb|rgba|hsl|hsla)\s*\(/i, 'cor solta em rgb/hsl');
  assert.doesNotMatch(css, /url\(\s*['"]?data:/i, 'url(data:) — a CSP não permite');
  assert.doesNotMatch(css, /@import|url\(\s*['"]?https?:/i, 'recurso externo no CSS');
});

test('CSS: todas as classes têm o prefixo tec (sem colisão com o componentes.css)', () => {
  const classes = [...css.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]).filter((c) => !/^\d/.test(c));
  const fora = [...new Set(classes)].filter((c) => !c.startsWith('tec'));
  assert.deepEqual(fora, [], `classes sem o prefixo tec: ${fora.join(', ')}`);
});

test('CSS: movimento reduzido nunca deixa conteúdo escondido (o "escondido" só vale sob html[data-tec])', () => {
  const regras = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ seletor: m[1].trim(), corpo: m[2] }));
  for (const r of regras) {
    if (/opacity\s*:\s*0\s*[;}]|visibility\s*:\s*hidden/.test(r.corpo + ';')) {
      assert.match(r.seletor, /html\[data-tec[\w-]*\]/, `"${r.seletor}" esconde conteúdo fora de html[data-tec]`);
    }
  }
});

test('componente: sem style="", sem URL externa, ícones decorativos com alt vazio', () => {
  assert.doesNotMatch(componente, /\sstyle\s*=/, 'style="" é barrado pela CSP');
  assert.doesNotMatch(componente, /https?:\/\//, 'URL externa no componente');
  for (const m of componente.matchAll(/<img\b[^>]*>/g)) assert.match(m[0], /\balt=""/, `img sem alt vazio: ${m[0]}`);
  assert.match(componente, /aria-labelledby="tec-titulo"/);
});

test('componente: nada de contagem nem numeração ("N projetos", "1/8", "01 —", "em uso")', () => {
  const texto = componente.replace(/---[\s\S]*?---/, '');
  assert.doesNotMatch(texto, /\d+\s*\/\s*8|\busada? em\b|\bem uso\b|\b0\d\s*[—–-]\s*0\d\b/i);
  assert.doesNotMatch(texto, /\b\d+\s+projetos?\b/i);
});

test('a tela não mostra linha de créditos dos logotipos', () => {
  assert.doesNotMatch(componente, /Devicon|Simple Icons|CREDITOS/);
  assert.doesNotMatch(css, /tec__creditos/);
});

test('menu, sitemap e home apontam para /tecnologias', () => {
  assert.match(ler('src/components/Barra.astro'), /href: '\/tecnologias'/);
  assert.match(ler('src/pages/sitemap.xml.ts'), /'\/tecnologias'/);
  assert.match(ler('src/pages/index.astro'), /<Tecnologias\b/);
  assert.match(ler('src/layouts/Base.astro'), /styles\/tecnologias\.css/);
});

test('dist: página, cartões, sitemap e nenhum recurso externo (pulado se não houver build)', { skip: !temDist }, () => {
  const html = readFileSync(new URL('../dist/tecnologias/index.html', import.meta.url), 'utf8');
  assert.equal([...html.matchAll(/data-tec-cartao="/g)].length, 21, 'esperava 21 cartões (19 em uso + 2 em aprofundamento)');
  assert.match(html, /<h1[^>]*>tecnologias<\/h1>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/portfolio-samuel-8fam\.vercel\.app\/tecnologias\/?"/);
  assert.doesNotMatch(html, /<img[^>]+src="https?:/, 'imagem externa');
  assert.doesNotMatch(html, /<script[^>]+src="https?:/, 'script externo');
  assert.doesNotMatch(html, /<link[^>]+href="https?:\/\/(?!portfolio-samuel-8fam)/, 'folha externa');
  for (const m of html.matchAll(/<img[^>]+src="([^"]+)"/g)) assert.match(m[1], /^\/_astro\/[\w.-]+\.svg$/, `ícone fora do padrão: ${m[1]}`);
  const sitemap = readFileSync(new URL('../dist/sitemap.xml', import.meta.url), 'utf8');
  assert.match(sitemap, /<loc>https:\/\/portfolio-samuel-8fam\.vercel\.app\/tecnologias<\/loc>/);
  const home = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  assert.match(home, /id="tecnologias"/);
  assert.match(home, /<h2[^>]*id="tec-titulo"/);
});
