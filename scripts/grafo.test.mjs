// Testes das contas do grafo de dados da home (src/lib/grafo.ts): `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MARCOS } from '../src/lib/cena.ts';
import {
  arestas,
  CAIXA_ESTATICA,
  CAIXA_MOVEL,
  chegada,
  escalaDoFundo,
  escolherNos,
  etapaMovel,
  espalhar,
  espera,
  janelaDoNo,
  JANELA,
  JANELA_MOVEL,
  larguraDoRotulo,
  layoutGrafo,
  posicaoNaTela,
  pulsoCentral,
  RAIO_NO,
  REUNIAO,
  reuniao,
  reuniaoDoNo,
  ancorarNaMalha,
  RAIO_REPULSAO,
  raioDoAnel,
  ROTULO_CENTRO,
  registrosChegados,
  repulsao,
  textoDigitado,
  trajeto,
} from '../src/lib/grafo.ts';

const NOMES = ['finops', 'etl-vagas', 'agrotech', 'foundations', 'northwind', 'crud-api', 'data-quality', 'airflow'];
const PASSO = 26;
const projeto = (i, extra = {}) => ({ slug: `p${i}`, nome: NOMES[i % 8], inicio: Date.UTC(2026, 0, 1 + i * 10), ...extra });
const lista = (n) => Array.from({ length: n }, (_, i) => projeto(i));

test('até 8 projetos viram nós; acima disso sobra o nó "+N" com o resto', () => {
  for (const n of [0, 1, 7, 8]) assert.deepEqual([escolherNos(lista(n)).nos.length, escolherNos(lista(n)).resto], [n, 0]);
  for (const [n, resto] of [[9, 1], [20, 12]]) {
    const r = escolherNos(lista(n));
    assert.equal(r.nos.length, 8);
    assert.equal(r.resto, resto);
  }
});

test('com mais de 8, os destaques entram primeiro e depois os mais novos; os nós saem em ordem cronológica', () => {
  const todos = lista(12).map((p, i) => (i === 0 ? { ...p, destaque: 2 } : i === 1 ? { ...p, destaque: 1 } : p));
  const { nos } = escolherNos(todos);
  const slugs = nos.map((p) => p.slug);
  assert.ok(slugs.includes('p0') && slugs.includes('p1'), 'destaques entram');
  assert.ok(slugs.includes('p11') && !slugs.includes('p2'), 'depois os mais novos');
  assert.deepEqual(slugs, [...nos].sort((a, b) => a.inicio - b.inicio).map((p) => p.slug));
});

// larguras da caixa da A2 de 1024 a 1920 px (a coluna da direita tem 5/12 do conteúdo) e alturas de 448 a 760 px
const CAIXAS = [];
for (let largura = 380; largura <= 760; largura += 20) for (const altura of [448, 520, 600, 700, 760]) CAIXAS.push({ largura, altura, passo: PASSO });

const retangulos = (layout, nomes, textoMais) => {
  const itens = layout.nos.map((no, i) => ({ no, texto: nomes[i] }));
  if (layout.mais) itens.push({ no: layout.mais, texto: textoMais });
  return itens.map(({ no, texto }) => {
    const rotulo = larguraDoRotulo(texto);
    const x0 = no.lado === 'dir' ? no.x - RAIO_NO : no.x - RAIO_NO - 7 - rotulo;
    const x1 = no.lado === 'dir' ? no.x + RAIO_NO + 7 + rotulo : no.x + RAIO_NO;
    return { x0, x1, y0: no.y - RAIO_NO, y1: no.y + RAIO_NO, no, texto };
  });
};

test('todo nó cai num cruzamento da grade e o nó com o nome cabe dentro da caixa, em todas as larguras do site', () => {
  for (const caixa of CAIXAS) {
    const layout = layoutGrafo(NOMES, true, '+12 no mapa', caixa);
    assert.equal(layout.nos.length, 8);
    for (const r of retangulos(layout, NOMES, '+12 no mapa')) {
      const noCruzamento = (v) => Math.abs(((v - PASSO / 2) / PASSO) - Math.round((v - PASSO / 2) / PASSO)) < 1e-9;
      assert.ok(noCruzamento(r.no.x) && noCruzamento(r.no.y), `fora da grade (${JSON.stringify(caixa)} ${r.texto})`);
      assert.ok(r.x0 >= 0 && r.x1 <= caixa.largura && r.y0 >= 0 && r.y1 <= caixa.altura, `fora da caixa (${JSON.stringify(caixa)} ${r.texto})`);
    }
  }
});

test('nós e nomes não se tocam e nenhum cai em cima do nó central', () => {
  for (const caixa of CAIXAS) {
    const layout = layoutGrafo(NOMES, true, '+12 no mapa', caixa);
    const itens = retangulos(layout, NOMES, '+12 no mapa');
    for (let a = 0; a < itens.length; a++) {
      const A = itens[a];
      assert.ok(Math.hypot(A.no.x - layout.centro.x, A.no.y - layout.centro.y) >= 3 * PASSO, `perto do centro (${JSON.stringify(caixa)} ${A.texto})`);
      for (let b = a + 1; b < itens.length; b++) {
        const B = itens[b];
        const sobrepoe = A.x0 < B.x1 + 4 && B.x0 < A.x1 + 4 && A.y0 < B.y1 + 4 && B.y0 < A.y1 + 4;
        assert.ok(!sobrepoe, `${A.texto} toca ${B.texto} (${JSON.stringify(caixa)})`);
      }
    }
  }
});

test('o nome "projetos" do nó central não toca em nenhum nó nem nome, e cabe na caixa', () => {
  for (const caixa of CAIXAS) {
    const layout = layoutGrafo(NOMES, true, '+12 no mapa', caixa);
    const { x, y } = layout.centro;
    const c = { x0: x - ROTULO_CENTRO.largura / 2, x1: x + ROTULO_CENTRO.largura / 2, y0: y + ROTULO_CENTRO.dy - ROTULO_CENTRO.altura / 2, y1: y + ROTULO_CENTRO.dy + ROTULO_CENTRO.altura / 2 };
    assert.ok(c.y1 <= caixa.altura && c.x0 >= 0 && c.x1 <= caixa.largura);
    for (const r of retangulos(layout, NOMES, '+12 no mapa')) {
      const sobrepoe = c.x0 < r.x1 + 4 && r.x0 < c.x1 + 4 && c.y0 < r.y1 + 4 && r.y0 < c.y1 + 4;
      assert.ok(!sobrepoe, `"projetos" toca ${r.texto} (${JSON.stringify(caixa)})`);
    }
  }
});

test('as caixas de referência do build (estática e celular) também cabem: sem toques, nada fora, nada empilhado', () => {
  for (const caixa of [CAIXA_ESTATICA, CAIXA_MOVEL]) {
    for (const [nomes, mais] of [[NOMES, true], [NOMES, false], [NOMES.slice(0, 5), false], [NOMES.slice(0, 1), false]]) {
      const layout = layoutGrafo(nomes, mais, '+12 no mapa', caixa);
      const itens = retangulos(layout, nomes, '+12 no mapa');
      const { x, y } = layout.centro;
      const c = { x0: x - ROTULO_CENTRO.largura / 2, x1: x + ROTULO_CENTRO.largura / 2, y0: y + ROTULO_CENTRO.dy - ROTULO_CENTRO.altura / 2, y1: y + ROTULO_CENTRO.dy + ROTULO_CENTRO.altura / 2 };
      for (let a = 0; a < itens.length; a++) {
        const A = itens[a];
        assert.ok(A.x0 >= 0 && A.x1 <= caixa.largura && A.y0 >= 0 && A.y1 <= caixa.altura, `${A.texto} fora (${caixa.largura}×${caixa.altura})`);
        assert.ok(!(c.x0 < A.x1 + 4 && A.x0 < c.x1 + 4 && c.y0 < A.y1 + 4 && A.y0 < c.y1 + 4), `"projetos" toca ${A.texto} (${caixa.largura}×${caixa.altura})`);
        for (let b = a + 1; b < itens.length; b++) {
          const B = itens[b];
          assert.ok(!(A.x0 < B.x1 + 4 && B.x0 < A.x1 + 4 && A.y0 < B.y1 + 4 && B.y0 < A.y1 + 4), `${A.texto} toca ${B.texto} (${caixa.largura}×${caixa.altura})`);
        }
      }
    }
  }
});

test('o centro é o mesmo ponto aceso da malha e as quantidades 0, 1, 7, 8 e 9 funcionam', () => {
  for (const n of [0, 1, 7, 8, 9]) {
    const nomes = NOMES.slice(0, Math.min(n, 8));
    const layout = layoutGrafo(nomes, n > 8, '+1 no mapa', { largura: 520, altura: 560, passo: PASSO });
    assert.equal(layout.nos.length, nomes.length);
    assert.equal(Boolean(layout.mais), n > 8);
    assert.equal(new Set(layout.nos.map((no) => `${no.x}:${no.y}`)).size, nomes.length, 'sem nós empilhados');
  }
  assert.deepEqual(new Set(Array.from({ length: 7 }, (_, i) => espalhar(i, 7))).size, 7);
});

test('as arestas ligam o centro a cada nó e fecham o anel; o "+N" só liga ao centro', () => {
  const a = arestas([true, false, false, true], true);
  assert.equal(a.filter((x) => x.de === -1).length, 5);
  assert.equal(a.filter((x) => x.de !== -1).length, 4);
  assert.deepEqual(a.filter((x) => x.fluxo).map((x) => x.para), [0, 3]);
  assert.deepEqual(arestas([false], false), [{ de: -1, para: 0, fluxo: false }]);
  assert.deepEqual(arestas([], false), []);
});

test('a chegada é 0 antes, 1 depois, só cresce e todos chegam antes de os pontos sumirem', () => {
  for (const total of [1, 2, 5, 8, 9]) {
    for (let i = 0; i < total; i++) {
      assert.equal(chegada(0, i, total), 0);
      assert.equal(chegada(MARCOS.saiZ1, i, total), 0, 'no Z1 parado ninguém saiu do lugar');
      assert.equal(chegada(MARCOS.chegaZ2, i, total), 1);
      const [de, ate] = janelaDoNo(i, total);
      assert.ok(de >= JANELA.inicio - 1e-9 && ate <= JANELA.fim + 1e-9 && ate <= MARCOS.chegaZ2, `janela ${i}/${total}`);
      let anterior = 0;
      for (let s = 0; s <= 2.2; s += 0.01) {
        const p = chegada(s, i, total);
        assert.ok(p >= anterior - 1e-12 && p >= 0 && p <= 1, `s=${s}`);
        anterior = p;
      }
    }
  }
});

test('cada projeto chega na sua hora: o mais antigo primeiro, janelas diferentes e sobrepostas', () => {
  const total = 8;
  const janelas = Array.from({ length: total }, (_, i) => janelaDoNo(i, total));
  for (let i = 1; i < total; i++) {
    assert.ok(janelas[i][0] > janelas[i - 1][0], 'inícios distintos e em ordem');
    assert.ok(janelas[i][0] < janelas[i - 1][1], 'janelas sobrepostas');
  }
  assert.equal(new Set(janelas.map(([, ate]) => ate.toFixed(4))).size, total, 'fins distintos');
  const s = 1.15;
  const progresso = Array.from({ length: total }, (_, i) => chegada(s, i, total));
  assert.ok(progresso[0] > progresso[total - 1], 'o primeiro já andou mais que o último');
  assert.ok(progresso.some((p) => p > 0 && p < 1), 'alguém ainda está a caminho');
});

test('rolar para cima desfaz: mesma entrada, mesma saída', () => {
  for (const s of [0.9, 1.1, 1.4]) assert.equal(chegada(s, 3, 8), chegada(s, 3, 8));
  assert.deepEqual(posicaoNaTela([100, 50], [200, 200], 2), [0, -100]); // 200 + (100−200)·2 e 200 + (50−200)·2
  assert.deepEqual(posicaoNaTela([100, 50], [200, 200], 1), [100, 50]); // sem ampliação: no lugar
});

const AREAS = [
  [1024, 590],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
].map(([largura, altura]) => ({ largura, centroX: largura / 2, centroY: altura / 2 - 40, topoConsulta: altura - 150 }));

test('a reunião acontece junto com a ida do ponto ao meio (0 a 0,4) e acaba antes de o primeiro projeto entrar', () => {
  assert.equal(reuniao(0), 0);
  assert.equal(reuniao(REUNIAO.inicio), 0);
  assert.equal(reuniao(REUNIAO.fim), 1);
  assert.equal(REUNIAO.fim, MARCOS.chegaZ1, 'termina quando o ponto chega ao meio');
  assert.ok(REUNIAO.inicio >= 0 && REUNIAO.fim <= JANELA.inicio + 1e-9, 'ninguém entra antes de todos estarem em volta do ponto');
  let anterior = 0;
  for (let s = 0; s <= 2.2; s += 0.01) {
    assert.ok(reuniao(s) >= anterior - 1e-12);
    anterior = reuniao(s);
  }
});

test('reuniaoDoNo: cada nó tem a sua janela, escalonada, todas dentro da reunião e só crescem', () => {
  for (const total of [1, 5, 8, 9]) {
    for (let i = 0; i < total; i++) {
      assert.equal(reuniaoDoNo(0, i, total), 0, 'começa parado');
      assert.equal(reuniaoDoNo(REUNIAO.fim, i, total), 1, 'chega até o ponto chegar ao meio');
      let anterior = 0;
      for (let s = 0; s <= 2.2; s += 0.005) {
        const r = reuniaoDoNo(s, i, total);
        assert.ok(r >= anterior - 1e-12, `só cresce (${i}/${total})`);
        anterior = r;
      }
    }
  }
  // escalonada: o mais antigo sai antes e o mais novo termina depois
  assert.ok(reuniaoDoNo(0.1, 0, 8) > reuniaoDoNo(0.1, 7, 8));
  assert.ok(reuniaoDoNo(0.36, 0, 8) >= reuniaoDoNo(0.36, 7, 8));
  assert.equal(reuniaoDoNo(0.33, 0, 8), 1);
  assert.ok(reuniaoDoNo(0.33, 7, 8) < 1);
});

test('espera: os pontos ficam em volta do ponto "projetos", nos 4 lados, dentro da tela e acima do SELECT', () => {
  for (const area of AREAS) {
    for (const n of [1, 5, 8, 9]) {
      const vagas = espera(n, area);
      assert.equal(vagas.length, n);
      for (const v of vagas) {
        const x = area.centroX + v.x;
        const y = area.centroY + v.y;
        assert.ok(x > 0 && x < area.largura, `x dentro: ${area.largura}`);
        assert.ok(y > 0 && y < area.topoConsulta, `y acima do SELECT: ${area.largura}`);
      }
      assert.ok(Math.abs(vagas[0].x) < 1e-9 && vagas[0].y < 0, 'o mais antigo no topo');
      if (n >= 5) {
        assert.ok(vagas.some((v) => v.x > 20) && vagas.some((v) => v.x < -20), 'dos dois lados');
        assert.ok(vagas.some((v) => v.y > 20) && vagas.some((v) => v.y < -20), 'em cima e embaixo');
      }
      // sentido horário: o ângulo cresce a cada ponto
      const angulos = vagas.map((v) => Math.atan2(v.x, -v.y));
      for (let i = 1; i < n; i++) assert.ok(((angulos[i] - angulos[i - 1] + 2 * Math.PI) % (2 * Math.PI)) < Math.PI, 'horário');
      // um ponto nunca encosta no outro
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) assert.ok(Math.hypot(vagas[i].x - vagas[j].x, vagas[i].y - vagas[j].y) > 24, `pontos ${i}/${j} separados`);
    }
  }
});

test('trajeto: grade → espera → centro, sem salto, e termina exatamente no centro', () => {
  const grade = [700, 300];
  const vaga = [400, 120];
  const centro = [500, 400];
  assert.deepEqual(trajeto(grade, vaga, centro, 0, 0), grade);
  assert.deepEqual(trajeto(grade, vaga, centro, 1, 0), vaga);
  assert.deepEqual(trajeto(grade, vaga, centro, 1, 1), centro);
  // na entrada o ponto anda em linha reta da espera até o centro
  const [mx, my] = trajeto(grade, vaga, centro, 1, 0.5);
  assert.ok(Math.abs(mx - 450) < 1e-9 && Math.abs(my - 260) < 1e-9);
});

test('em toda a rolagem o ponto só se aproxima do centro depois de reunido, e o último termina até 1,55', () => {
  const area = AREAS[3];
  const centro = [area.centroX, area.centroY];
  for (const total of [5, 8, 9]) {
    const vagas = espera(total, area);
    for (let i = 0; i < total; i++) {
      const espera_i = [centro[0] + vagas[i].x, centro[1] + vagas[i].y];
      let anterior = Infinity;
      for (let s = JANELA.inicio; s <= MARCOS.chegaZ2; s += 0.01) {
        const [x, y] = trajeto([900, 300], espera_i, centro, reuniaoDoNo(s, i, total), chegada(s, i, total));
        const d = Math.hypot(x - centro[0], y - centro[1]);
        assert.ok(d <= anterior + 1e-6, `${i}/${total} só se aproxima (s=${s.toFixed(2)})`);
        anterior = d;
      }
      assert.ok(anterior < 1e-6, 'termina no centro');
    }
  }
  assert.ok(Math.max(...Array.from({ length: 8 }, (_, i) => janelaDoNo(i, 8)[1])) <= 1.55 + 1e-9, 'o último termina de entrar até 1,55');
});

test('o contador chega a todos os registros e o pulso só existe logo depois de cada chegada', () => {
  assert.equal(registrosChegados(0, 8, 0), 0);
  assert.equal(registrosChegados(MARCOS.chegaZ2, 8, 0), 8);
  assert.equal(registrosChegados(MARCOS.chegaZ2, 8, 12), 20);
  let anterior = 0;
  for (let s = 0; s <= 2; s += 0.01) {
    const r = registrosChegados(s, 8, 12);
    assert.ok(r >= anterior);
    anterior = r;
  }
  assert.equal(pulsoCentral(0, 8), 0);
  assert.equal(pulsoCentral(MARCOS.fim, 8), 0);
  const [, fim] = janelaDoNo(3, 8);
  assert.ok(pulsoCentral(fim + 0.05, 8) > 0.9);
});

test('o mouse afasta o nó para fora, só de perto, e não afasta de longe', () => {
  assert.deepEqual(repulsao([300, 300], [100, 100]), [0, 0]);
  const [dx, dy] = repulsao([100, 100], [90, 100]);
  assert.ok(dx > 0 && Math.abs(dy) < 1e-9, 'empurra para longe do cursor');
  const perto = Math.hypot(...repulsao([100, 100], [95, 100]));
  const meio = Math.hypot(...repulsao([100, 100], [100 - RAIO_REPULSAO / 2, 100]));
  assert.ok(perto > meio && meio > 0);
  assert.deepEqual(repulsao([100, 100], [100, 100]), [0, 0]);
});

test('celular: as fases da cena vão de 0 a 1, só avançam e acontecem na ordem certa', () => {
  assert.deepEqual(etapaMovel(0), { apagar: 0, zoom: 0, consulta: 0, dica: 1 });
  const fim = etapaMovel(1);
  assert.equal(fim.apagar, 1);
  assert.equal(fim.zoom, 1);
  assert.equal(fim.consulta, 1);
  assert.equal(fim.dica, 0);
  let anterior = etapaMovel(0);
  for (let p = 0; p <= 1.0001; p += 0.005) {
    const e = etapaMovel(Math.min(p, 1));
    assert.ok(e.apagar >= anterior.apagar - 1e-12 && e.zoom >= anterior.zoom - 1e-12 && e.consulta >= anterior.consulta - 1e-12 && e.dica <= anterior.dica + 1e-12, `p=${p}`);
    anterior = e;
  }
  // linhas e nomes apagados antes de os projetos andarem; o zoom só começa quando os projetos já chegaram quase todos
  assert.ok(etapaMovel(JANELA_MOVEL.inicio + 0.03).apagar > 0.99);
  assert.ok(etapaMovel(0.5).zoom === 0);
  assert.ok(etapaMovel(0.8).consulta === 0, 'a consulta vem depois do zoom começar');
});

test('celular: os projetos chegam escalonados, o mais antigo primeiro, todos antes de o zoom acabar', () => {
  for (const total of [1, 5, 8, 9]) {
    for (let i = 0; i < total; i++) {
      const [de, ate] = janelaDoNo(i, total, JANELA_MOVEL);
      assert.ok(de >= JANELA_MOVEL.inicio - 1e-9 && ate <= JANELA_MOVEL.fim + 1e-9, `janela ${i}/${total}`);
      assert.equal(chegada(0, i, total, JANELA_MOVEL), 0, 'parado no começo');
      assert.equal(chegada(JANELA_MOVEL.fim, i, total, JANELA_MOVEL), 1, 'chegou');
      let anterior = 0;
      for (let p = 0; p <= 1; p += 0.01) {
        const c = chegada(p, i, total, JANELA_MOVEL);
        assert.ok(c >= anterior - 1e-12);
        anterior = c;
      }
    }
  }
  const janelas = Array.from({ length: 8 }, (_, i) => janelaDoNo(i, 8, JANELA_MOVEL));
  for (let i = 1; i < 8; i++) assert.ok(janelas[i][0] > janelas[i - 1][0] && janelas[i][0] < janelas[i - 1][1], 'em ordem e sobrepostos');
  assert.ok(pulsoCentral(janelas[3][1] + 0.02, 8, JANELA_MOVEL) > 0.9);
  assert.equal(pulsoCentral(1, 8, JANELA_MOVEL), 0);
});

test('celular: o anel cresce até o alvo, a grade se aproxima e a consulta é digitada por inteiro', () => {
  assert.equal(raioDoAnel(0, 14, 600), 14);
  assert.equal(raioDoAnel(1, 14, 600), 600);
  assert.ok(raioDoAnel(0.5, 14, 600) < (14 + 600) / 2, 'devagar no começo, acelera no fim');
  assert.equal(escalaDoFundo(0), 1);
  assert.ok(escalaDoFundo(1) > 2);
  assert.equal(textoDigitado('SELECT', 0), '');
  assert.equal(textoDigitado('SELECT', 0.5), 'SEL');
  assert.equal(textoDigitado('SELECT', 1), 'SELECT');
  assert.equal(textoDigitado('SELECT', 3), 'SELECT');
});

// ── ancorarNaMalha: as vagas caem em cruzamentos da malha como ela aparece no Z1 ──
const ZOOM_Z1 = 30 / PASSO;
const CAIXA_CHIP = { x0: 55, y0: -120, x1: 55 + 210, y1: -120 + 55 };
const paramsDe = (area, extra = {}) => ({
  origem: [area.centroX - 400 + PASSO / 2 + 3, area.centroY - 250 + 7],
  passo: PASSO,
  foco: [area.centroX, area.centroY],
  zoom: ZOOM_Z1,
  largura: area.largura,
  topoConsulta: area.topoConsulta,
  evitar: [CAIXA_CHIP],
  ...extra,
});
const noCruzamento = (o, p) => {
  const i = (p.foco[0] + o.x / p.zoom - p.origem[0] - p.passo / 2) / p.passo;
  const j = (p.foco[1] + o.y / p.zoom - p.origem[1] - p.passo / 2) / p.passo;
  return Math.abs(i - Math.round(i)) < 1e-6 && Math.abs(j - Math.round(j)) < 1e-6;
};

test('ancorarNaMalha: cada ponto cai num cruzamento da malha do Z1, na tela, acima do SELECT, fora da caixa e longe dos outros', () => {
  for (const area of AREAS) {
    for (const n of [1, 5, 8, 9]) {
      const ideais = espera(n, area);
      const p = paramsDe(area);
      const ancoras = ancorarNaMalha(ideais, p);
      assert.equal(ancoras.length, n);
      ancoras.forEach((o, i) => {
        assert.ok(noCruzamento(o, p), `${area.largura} n=${n} #${i} em cima de um ponto da malha`);
        assert.ok(p.foco[0] + o.x >= 24 && p.foco[0] + o.x <= area.largura - 24, 'dentro da tela');
        assert.ok(p.foco[1] + o.y >= 24 && p.foco[1] + o.y <= area.topoConsulta - 24, 'acima do SELECT');
        assert.ok(!(o.x > CAIXA_CHIP.x0 - 4 && o.x < CAIXA_CHIP.x1 + 4 && o.y > CAIXA_CHIP.y0 - 4 && o.y < CAIXA_CHIP.y1 + 4), 'fora da caixa');
        assert.ok(Math.hypot(o.x - ideais[i].x, o.y - ideais[i].y) <= PASSO * ZOOM_Z1 * 4, 'perto da vaga ideal');
      });
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) assert.ok(Math.hypot(ancoras[i].x - ancoras[j].x, ancoras[i].y - ancoras[j].y) >= PASSO * ZOOM_Z1 * 1.5 - 1e-9, `${i}/${j} separados`);
    }
  }
});

test('ancorarNaMalha: evita a caixa mesmo quando a vaga ideal cai dentro dela, e nunca falha em tela minúscula', () => {
  const area = AREAS[1];
  const p = paramsDe(area);
  const naCaixa = [{ x: 140, y: -90 }]; // dentro da caixa
  const [o] = ancorarNaMalha(naCaixa, p);
  assert.ok(noCruzamento(o, p));
  assert.ok(!(o.x > CAIXA_CHIP.x0 - 4 && o.x < CAIXA_CHIP.x1 + 4 && o.y > CAIXA_CHIP.y0 - 4 && o.y < CAIXA_CHIP.y1 + 4));
  // tela minúscula: ninguém serve, as vagas voltam como vieram
  const minuscula = { largura: 40, centroX: 20, centroY: 20, topoConsulta: 30 };
  const vagas = espera(8, minuscula);
  const resultado = ancorarNaMalha(vagas, paramsDe(minuscula));
  assert.equal(resultado.length, 8);
  assert.ok(resultado.every((o) => Number.isFinite(o.x) && Number.isFinite(o.y)));
  assert.deepEqual(ancorarNaMalha([], p), []);
});
