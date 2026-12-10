// Testes de contrato do CSS (src/styles/componentes.css) e do que ele combina com os scripts: `npm test`.
// Pegam o tipo de erro que as contas puras não pegam: regra nova que atropela uma antiga (o painel do Northwind esticado) e
// número escrito no CSS que precisa ser igual ao do script.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ALVO_DO_ROLAR, FIM_DA_CENA, INTERATIVO_EM, QUANDO_REARMA, REVELA, TRILHO_SVH, ZOOM } from '../src/lib/zoom-projetos.ts';

const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const css = ler('../src/styles/componentes.css').replace(/\/\*[\s\S]*?\*\//g, '');

/** Todas as regras "seletor { corpo }" do CSS, em qualquer nível de @media (os corpos não têm chaves dentro). */
const regras = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ seletor: m[1].trim().replace(/\s+/g, ' '), corpo: m[2] }));
const dasRegras = (seletor) => regras.filter((r) => r.seletor === seletor);

test('o grafo da home não atropela a peça "tabelas → views" da página de projeto (mesma classe .grafo, outro elemento)', () => {
  // a peça usa <div class="grafo"> e <span class="grafo__nome">; as regras do SVG da home precisam dizer "svg"
  for (const r of dasRegras('.grafo')) assert.doesNotMatch(r.corpo, /position|inset|width|height|overflow/, '.grafo puro só pode controlar o display da peça');
  for (const r of dasRegras('.grafo__nome')) assert.doesNotMatch(r.corpo, /fill|stroke|paint-order|text-anchor/, '.grafo__nome puro não pode ter estilo de texto SVG');
  const home = dasRegras('svg.grafo');
  assert.equal(home.length, 1, 'o SVG da home tem a sua regra');
  assert.match(home[0].corpo, /position:\s*absolute/);
  assert.equal(dasRegras('svg .grafo__nome').length, 1, 'o nome dentro do SVG da home tem a sua regra');
});

test('as classes da home e da peça não se misturam no HTML: o SVG da home é <svg>, a peça usa <div>/<span>', () => {
  const home = ler('../src/components/Grafo.astro');
  assert.match(home, /<svg[^>]*class[^>]*grafo/, 'a home desenha o grafo num <svg>');
  const peca = ler('../src/components/pecas/PecaGrafo.astro');
  assert.match(peca, /<div class="grafo">/);
  assert.doesNotMatch(peca, /<svg[^>]*class="grafo[ "]/, 'a peça não pode virar um <svg class="grafo">');
});

test('o trilho da cena do computador tem a altura que o script espera (nas duas regras: com e sem a cena ligada)', () => {
  const alturas = [...css.matchAll(/\.percurso__trilho \{[^{}]*?height:\s*(\d+)svh/g)].map((m) => Number(m[1]));
  assert.ok(alturas.length >= 2, 'a regra com data-cena e a que reserva o espaço antes do script');
  for (const h of alturas) assert.equal(h, TRILHO_SVH);
});

test('a seção de projetos sobe sobre o fim do trilho e fica presa entre o fim do zoom e o ponto em que o "role ↓" a deixa', () => {
  const margens = [...css.matchAll(/\.projetos-fixo \{[^{}]*?margin-top:\s*calc\(var\(--alt-barra, [\d.]+rem\) - (\d+)svh\)/g)].map((m) => Number(m[1]) / 100);
  assert.ok(margens.length >= 2, 'a regra com data-cena e a que reserva o espaço antes do script');
  const espacadores = [...css.matchAll(/\.projetos-fixo::after \{[^{}]*?height:\s*(\d+)svh/g)].map((m) => Number(m[1]) / 100);
  assert.ok(espacadores.length >= 2);
  for (const margem of margens) {
    // a rolagem (em telas) em que a seção começa presa: 1 (palco) + trilho − margem
    const inicioDaPrisao = 1 + TRILHO_SVH / 100 - margem;
    assert.ok(inicioDaPrisao <= REVELA.de + 1e-9, 'já está no lugar quando começa a aparecer');
    assert.ok(inicioDaPrisao >= QUANDO_REARMA - 1e-9, 'e não antes de os pontos rearmarem');
    for (const espaco of espacadores) {
      const fimDaPrisao = inicioDaPrisao + espaco;
      assert.ok(fimDaPrisao >= ALVO_DO_ROLAR, 'ainda presa quando o "role ↓" chega');
      assert.ok(fimDaPrisao >= INTERATIVO_EM, 'presa ao ficar tocável');
      assert.ok(fimDaPrisao <= FIM_DA_CENA + 0.3, 'solta pouco depois de o palco soltar');
    }
  }
  assert.ok(ZOOM.ate <= REVELA.de + 0.1);
});

test('a seção presa tem fundo opaco, não pega clique pelo wrapper e some do teclado até aparecer', () => {
  const secao = dasRegras('html[data-cena] .projetos-fixo > .projetos').find((r) => /position:\s*sticky/.test(r.corpo));
  assert.ok(secao, 'a seção é sticky quando a cena está ligada');
  assert.match(secao.corpo, /background:\s*var\(--cor-fundo\)/);
  assert.match(dasRegras('html[data-cena] .projetos-fixo')[0].corpo, /pointer-events:\s*none/);
  assert.match(dasRegras('html[data-cena] .projetos-fixo > .projetos[data-oculta]')[0].corpo, /visibility:\s*hidden/);
});

test('sem o script da cena a seção de projetos não fica escondida nem com o vão: a trava solta tudo em 4 s', () => {
  const travas = css.match(/html:not\(\[data-sem-cena\], \[data-cena\]\) \.projetos-fixo[^{}]*\{[^{}]*animation:[^;}]*4s/g) ?? [];
  assert.ok(travas.length >= 3, 'wrapper, espaçador e seção');
  assert.match(css, /@keyframes projetos-trava/);
  assert.match(css, /@keyframes projetos-solta/);
});

test('toque (celular e tablet): a transição entre páginas não nomeia a <main> (não fotografa a página inteira) e não usa o zoom', () => {
  const bloco = css.match(/@media \(hover: none\), \(pointer: coarse\) \{([\s\S]*?\n\})\n/);
  assert.ok(bloco, 'existe o bloco só para toque');
  assert.match(bloco[1], /\.pagina__main \{\s*view-transition-name:\s*none/);
  assert.match(bloco[1], /::view-transition-new\(root\)[^{}]*\{[^{}]*suave-entra/);
  // o zoom do clique só vale quando o <html> recebe data-zoom (script) e o script só marca com mouse
  assert.match(css, /html\[data-zoom\]::view-transition-old\(conteudo\)/);
  const script = ler('../src/scripts/projetos.ts');
  assert.match(script, /matchMedia\('\(hover: hover\) and \(pointer: fine\)'\)\.matches\) return;/);
  assert.ok(script.indexOf('(hover: hover) and (pointer: fine)') < script.indexOf('zoom = {'), 'a checagem vem antes de marcar o zoom');
});

test('movimento reduzido apaga todas as animações de transição, inclusive as novas', () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*::view-transition-group\(\*\),\s*::view-transition-old\(\*\),\s*::view-transition-new\(\*\) \{\s*animation: none !important/);
});

// ── Topo da home: selo, botões do currículo/GitHub/LinkedIn e cartão de localidade (Parte B) ──────────────────────

test('o topo da home usa as mesmas peças no hero e na réplica da abertura (senão as peças "pulam" no fim da entrada)', () => {
  for (const arquivo of ['../src/pages/index.astro', '../src/components/Abertura.astro']) {
    const fonte = ler(arquivo);
    for (const peca of ['Selo', 'AcoesHome', 'CartaoLocal']) assert.match(fonte, new RegExp(`<${peca}[ />]`), `${arquivo} usa <${peca}>`);
    assert.match(fonte, /class="hero-a2__lado"/, `${arquivo} tem a coluna da direita (malha + cartão)`);
  }
  assert.match(ler('../src/components/Abertura.astro'), /<AcoesHome replica/, 'a réplica usa os botões inertes (<span>), não links');
});

test('os links externos do topo abrem em outra aba sem passar a origem, têm nome para o leitor de tela e o botão some sem PDF', () => {
  const acoes = ler('../src/components/AcoesHome.astro');
  assert.match(acoes, /target:\s*'_blank'/);
  assert.match(acoes, /rel:\s*'noopener noreferrer'/);
  assert.match(acoes, /'aria-label':\s*`\$\{nome\} \(abre em nova aba\)`/, 'o botão redondo só tem ícone: o nome vem do aria-label');
  assert.match(acoes, /temCurriculo\s*&&/, 'o botão de baixar só existe se o PDF existir');
  assert.match(acoes, /download:/, 'o PDF baixa em vez de abrir');
});

test('as peças novas do topo não usam style="" (a CSP não deixa) nem cor solta: só variáveis do tema', () => {
  for (const arquivo of ['Selo', 'CartaoLocal', 'AcoesHome']) assert.doesNotMatch(ler(`../src/components/${arquivo}.astro`), /\sstyle=/, `${arquivo} sem style=""`);
  for (const seletor of ['.selo', '.selo__ponto', '.botao--icone', '.cartao-local', '.cartao-local__cidade', '.cartao-local__modalidade', '.hero-a2__lado']) {
    const achadas = dasRegras(seletor);
    assert.ok(achadas.length >= 1, `${seletor} tem regra`);
    for (const r of achadas) assert.doesNotMatch(r.corpo, /#[0-9a-fA-F]{3,8}\b|rgba?\(/, `${seletor} usa só variáveis de cor`);
  }
});

test('janela baixa no computador: o topo encolhe os espaços e a malha, também na réplica da abertura (que tem regra própria mais abaixo)', () => {
  const regraDaMalha = (seletorParte) => regras.filter((r) => r.seletor.includes(seletorParte));
  const duas = regraDaMalha('.hero-a2 .hero-a2__lado > .abertura__area');
  assert.ok(duas.length >= 1, 'a regra da área da réplica precisa de 3 classes para vencer ".hero-a2 .abertura__area" (1024+)');
  assert.match(duas[0].corpo, /min-height:\s*20rem/);
  assert.ok(regraDaMalha('.hero-a2 .hero-a2__lado > .malha').length >= 1, 'a malha de verdade também');
  // a regra antiga que a réplica tem em 1024+ continua mandando 28rem fora da janela baixa
  assert.ok(dasRegras('.hero-a2 .abertura__area').some((r) => /min-height:\s*28rem/.test(r.corpo)));
});
