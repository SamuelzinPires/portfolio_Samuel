// Cena de rolagem do celular e do tablet (abaixo de 1024 px). O palco (CenaMovel.astro) fica fixo na tela enquanto o
// trilho passa; tudo é função da posição da rolagem (p de 0 a 1), então rolar para cima desfaz:
//   · linhas e nomes se apagam; cada projeto desliza em linha reta até o ponto "projetos", um de cada vez;
//   · o anel central cresce até encher a tela (a grade de fundo se aproxima junto) e a consulta é digitada;
//   · o palco solta e a seção de projetos vem logo atrás, com o título entrando em zoom.
// Só transform, opacidade e atributos de SVG, sem WebGL (as contas estão em src/lib/grafo.ts, testadas com `npm test`).
// O aparelho é medido pelos próprios quadros: se ficar lento a cena perde os enfeites e, se continuar lento, desliga
// e o grafo volta a ser a figura parada (nível "estatica", lembrado na visita, como na malha do computador).
// Movimento reduzido, economia de dados e sem JavaScript: sem cena. Posições vão em el.style/atributos (CSP sem style="").
import { limitar, trecho } from '../lib/cena';
import { brilhoDoNo, chegada, escalaDoFundo, etapaMovel, JANELA_MOVEL, pulsoCentral, raioDoAnel, textoDigitado } from '../lib/grafo';
import { guardarQualidade, qualidadeGuardada } from './qualidade';
import { adicionar, remover } from './ticker';

export {}; // módulo: os nomes deste arquivo não colidem com os dos outros scripts

const condicao = matchMedia('(max-width: 1023px) and (prefers-reduced-motion: no-preference)');
const economiaDeDados = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
const QUADRO_LENTO_MS = 34; // média de 30 quadros acima disso: aparelho lento (≈ menos de 30 quadros por segundo)
const QUADROS_MEDIDOS = 30;
const RAIO_CENTRO = 14;

interface Cena {
  pintar(forcar?: boolean): void;
  desligar(): void;
}
let atual: Cena | null = null;

function montar(raiz: HTMLElement): Cena | null {
  const achar = <T extends Element = HTMLElement>(sel: string) => raiz.querySelector<T>(sel);
  const palco = achar('[data-m="palco"]');
  const trilho = achar('.cena-movel__trilho');
  const svg = achar<SVGSVGElement>('.grafo--movel');
  const centro = svg?.querySelector<SVGCircleElement>('.grafo__centro');
  const miolo = svg?.querySelector<SVGCircleElement>('.grafo__miolo');
  const halo = svg?.querySelector<SVGCircleElement>('.grafo__centro-halo');
  const centroNome = svg?.querySelector<SVGTextElement>('.grafo__nome--centro');
  const fundo = achar('[data-m="fundo"]');
  const topo = achar('[data-m="topo"]');
  const consulta = achar('[data-m="consulta"]');
  const sql = achar('[data-m="sql"]');
  const achados = achar('.cena-movel__achados');
  const dica = achar('[data-m="dica"]');
  if (!palco || !trilho || !svg || !centro || !miolo || !centroNome || !fundo || !topo || !consulta || !sql || !achados || !dica) return null;

  const nos = [...svg.querySelectorAll<SVGAElement>('.grafo__no')].map((a) => ({
    mover: a.querySelector<SVGGElement>('.grafo__mover')!,
    nome: a.querySelector<SVGTextElement>('.grafo__nome')!,
    dx: Number(a.dataset.dx ?? 0),
    dy: Number(a.dataset.dy ?? 0),
  }));
  const linhas = [...svg.querySelectorAll<SVGLineElement>('.grafo__linha')];
  const textoSql = sql.dataset.texto ?? sql.textContent ?? '';
  const controle = new AbortController();
  const opcoes = { signal: controle.signal };
  let nivel: 'completa' | 'leve' = qualidadeGuardada() === 'leve' ? 'leve' : 'completa';
  raiz.classList.toggle('cena-movel--leve', nivel === 'leve');

  const opacidade = (el: Element & ElementCSSInlineStyle, v: number) => {
    el.style.opacity = v.toFixed(3);
  };

  // medidas: o quanto o anel precisa crescer (em unidades do desenho) para cobrir a tela e de onde a grade se aproxima
  // a geometria da cena é medida só quando o tamanho muda; no quadro a rolagem vira conta com o scrollY
  // (ler layout a cada quadro, logo depois de outros scripts escreverem, forçava recálculo e travava o toque)
  let raioAlvo = 600;
  let topoNoDocumento = 0;
  let distancia = 0;
  const medir = () => {
    distancia = trilho.offsetHeight;
    topoNoDocumento = raiz.getBoundingClientRect().top + window.scrollY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const ponto = svg.createSVGPoint();
    ponto.x = centro.cx.baseVal.value;
    ponto.y = centro.cy.baseVal.value;
    const tela = ponto.matrixTransform(ctm);
    const quadro = palco.getBoundingClientRect();
    const x = tela.x - quadro.left;
    const y = tela.y - quadro.top;
    const longe = Math.max(Math.hypot(x, y), Math.hypot(quadro.width - x, y), Math.hypot(x, quadro.height - y), Math.hypot(quadro.width - x, quadro.height - y));
    raioAlvo = (longe + 60) / ctm.a;
    fundo.style.transformOrigin = `${(x - fundo.offsetLeft).toFixed(1)}px ${(y - fundo.offsetTop).toFixed(1)}px`;
  };

  let pintado = -1;
  let rolando = false;
  const pintar = (forcar = false) => {
    const p = distancia > 0 ? limitar((window.scrollY - topoNoDocumento) / distancia) : 0;
    if (!forcar && Math.abs(p - pintado) < 0.0003) return false;
    pintado = p;
    const e = etapaMovel(p);
    const pulso = pulsoCentral(p, nos.length, JANELA_MOVEL);
    const apagado = 1 - e.apagar;

    nos.forEach((n, i) => {
      const c = chegada(p, i, nos.length, JANELA_MOVEL);
      n.mover.setAttribute('transform', c ? `translate(${(n.dx * c).toFixed(1)} ${(n.dy * c).toFixed(1)})` : '');
      opacidade(n.mover, brilhoDoNo(c));
      opacidade(n.nome, apagado);
    });
    for (const linha of linhas) opacidade(linha, apagado);

    centro.setAttribute('r', (raioDoAnel(e.zoom, RAIO_CENTRO, raioAlvo) + pulso * 3).toFixed(2));
    centro.setAttribute('stroke-width', (1.8 + e.zoom * 2.4 + pulso).toFixed(2));
    miolo.setAttribute('r', (2.6 + pulso * 2).toFixed(2));
    opacidade(miolo, 1 - trecho(e.zoom, 0, 0.3));
    opacidade(centroNome, 1 - trecho(p, 0.42, 0.58));
    if (halo) halo.style.visibility = e.zoom > 0.01 ? 'hidden' : '';

    fundo.style.transform = `scale(${escalaDoFundo(e.zoom).toFixed(3)})`;
    opacidade(fundo, 1 - trecho(e.zoom, 0.3, 0.95));
    opacidade(topo, 1 - e.zoom);
    opacidade(dica, e.dica);

    const digitado = nivel === 'leve' ? textoSql : textoDigitado(textoSql, e.consulta);
    if (sql.textContent !== digitado) sql.textContent = digitado;
    opacidade(consulta, e.consulta > 0 ? 1 : 0);
    opacidade(achados, trecho(e.consulta, 0.75, 1));

    const quer = p > 0.005 && p < 0.995;
    if (quer !== rolando) {
      rolando = quer;
      raiz.classList.toggle('cena-movel--rolando', quer);
    }
    return true;
  };

  // quadros: o laço só roda enquanto a rolagem muda a cena; os quadros que pintaram são medidos
  let ligado = false;
  let descartar = 8;
  let soma = 0;
  let medidos = 0;
  let parado = 0;
  const quadro = (_tempo: number, delta: number) => {
    if (pintar()) {
      parado = 0;
      if (descartar > 0) descartar--;
      else {
        soma += delta;
        if (++medidos >= QUADROS_MEDIDOS) {
          const media = soma / medidos;
          soma = 0;
          medidos = 0;
          if (media > QUADRO_LENTO_MS) lento();
        }
      }
    } else if (++parado > 3) {
      ligado = false;
      remover(quadro);
    }
  };
  const acordar = () => {
    if (ligado) return;
    ligado = true;
    parado = 0;
    adicionar(quadro);
  };
  const lento = () => {
    if (nivel === 'completa') {
      nivel = 'leve';
      guardarQualidade('leve');
      raiz.classList.add('cena-movel--leve');
      descartar = 10;
      pintar(true);
    } else {
      guardarQualidade('estatica');
      desligar();
      conferir();
    }
  };

  for (const tipo of ['scroll', 'resize']) window.addEventListener(tipo, acordar, { ...opcoes, passive: true });
  const olho = new ResizeObserver(() => (medir(), pintar(true)));
  olho.observe(palco);
  olho.observe(document.body); // algo acima da cena mudou de altura (fonte, imagem): mede de novo

  // o título da seção de projetos entra com um pequeno zoom quando aparece
  const titulo = document.querySelector<HTMLElement>('.projetos .titulo-pagina');
  const entrada = titulo
    ? new IntersectionObserver(
        (entradas) => {
          if (!entradas.some((x) => x.isIntersecting)) return;
          titulo.classList.add('titulo-pagina--zoom');
          entrada?.disconnect();
        },
        { threshold: 0.2 },
      )
    : null;

  document.documentElement.setAttribute('data-cena-movel', '');
  entrada?.observe(titulo!);
  medir();
  pintar(true);
  acordar();

  function desligar() {
    controle.abort();
    olho.disconnect();
    entrada?.disconnect();
    remover(quadro);
    ligado = false;
    for (const n of nos) {
      n.mover.removeAttribute('transform');
      n.mover.removeAttribute('style');
      n.nome.removeAttribute('style');
    }
    for (const el of [...linhas, centro!, miolo!, halo, centroNome!, fundo!, topo!, consulta!, achados!, dica!]) el?.removeAttribute('style');
    centro!.setAttribute('r', String(RAIO_CENTRO));
    centro!.removeAttribute('stroke-width');
    miolo!.setAttribute('r', '2.6');
    sql!.textContent = textoSql;
    raiz.classList.remove('cena-movel--rolando', 'cena-movel--leve');
    titulo?.classList.remove('titulo-pagina--zoom');
    document.documentElement.removeAttribute('data-cena-movel');
  }

  return { pintar, desligar };
}

/** Esta visita vai ter a cena do celular nesta página? */
const temCena = () =>
  Boolean(document.querySelector('[data-palco-movel]')) && condicao.matches && !economiaDeDados() && qualidadeGuardada() !== 'estatica';

/** O CSS já reserva a altura da cena; "data-sem-cena-movel" a tira quando o script sabe que não há cena. */
function marcar(cabe: boolean) {
  document.documentElement.toggleAttribute('data-sem-cena-movel', !cabe);
}

function conferir() {
  const raiz = document.querySelector<HTMLElement>('[data-palco-movel]');
  const cabe = temCena();
  marcar(cabe);
  if (cabe && !atual && raiz) atual = montar(raiz);
  else if (!cabe && atual) {
    atual.desligar();
    atual = null;
  }
}

document.addEventListener('astro:after-swap', () => marcar(temCena()));
document.addEventListener('astro:before-swap', () => {
  atual?.desligar();
  atual = null;
});
document.addEventListener('astro:page-load', conferir);
condicao.addEventListener('change', conferir);
