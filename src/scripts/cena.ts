// Cena de rolagem da home no computador com mouse: A2 → Z1 (raio de proximidade) → Z2 (mergulho) → projetos.
// A tela fica parada (position: sticky) enquanto 2 telas de rolagem passam; tudo é função da posição da rolagem
// (contas em src/lib/cena.ts), então rolar para cima desfaz. Este arquivo move o texto e as peças desenhadas por
// cima; os pontos são da malha (src/scripts/malha-cena.ts), que pede a vista daqui.
// Depois do SELECT (zoom do computador): o anel do ponto "projetos" cresce até encher a tela e a seção de projetos, que
// já está no HTML (dentro de .projetos-fixo, presa por position: sticky), aparece no lugar e os pontos do mapa se
// espalham (scripts/mapa.ts, por eventos). Contas em src/lib/zoom-projetos.ts.
// Celular, movimento reduzido, economia de dados, sem WebGL ou sem JavaScript: sem cena, a página rola normalmente.
// Posições e opacidades são escritas em el.style / atributos de SVG: a regra de segurança só barra style="" no HTML.
// O grafo de dados da A2 (src/components/Grafo.astro, contas em src/lib/grafo.ts) também é função da rolagem: os nós
// ficam em cruzamentos da grade, viram os pontos do Z1 e, no mergulho, chegam ao nó "projetos" um a um.
import { ampliacao, entreTelas, etapa, limitar, LIMITES_Z1, LIMITES_Z2, MARCOS, misturar, RAIOS_Z1, RAIOS_Z2, trecho } from '../lib/cena';
import {
  ancorarNaMalha,
  brilhoDoNo,
  chegada,
  espera,
  FOLGA_ROTULO,
  layoutGrafo,
  posicaoNaTela,
  pulsoCentral,
  raioDoAnel,
  RAIO_NO,
  registrosChegados,
  reuniaoDoNo,
  repulsao,
  trajeto,
  ROTULO_CENTRO,
  visibilidadeDasLinhas,
} from '../lib/grafo';
import { emPx, meioDaGrade } from '../lib/malha';
import {
  ALVO_DO_ROLAR,
  espalhado,
  LIMITE_DE_S,
  posicaoDaCena,
  projetosInterativos,
  escalaParaCaber,
  raioParaCobrir,
  revelaProjetos,
  zoomDoAnel,
} from '../lib/zoom-projetos';
import { rolarPara } from './lenis';
import type { Malha, Vista } from './malha-cena';
import { qualidadeGuardada } from './qualidade';
import { adicionar, remover } from './ticker';

// a mesma condição do CSS (componentes.css, "altura da cena"): abaixo de 590 px de altura a primeira tela não caberia
const condicao = matchMedia(
  '(min-width: 1024px) and (min-height: 590px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
);
const economiaDeDados = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
const RAIOS_A2 = [1.3, 1.7, 1.7, 1.8, 2.2];
const PROMPT = 'cd projetos/';
const CURSOR_A2 = [0.32, 0.62, 1, 1];
const CURSOR_Z1 = [0.3, 0.48, 0.75, 1];
// a caixa "projetos · N registros" fica a este deslocamento do ponto "projetos" (os pontos em espera a evitam)
const CHIP_DX = 55;
const CHIP_DY = -120;

let semWebGL = false; // o navegador não deu contexto: nesta visita não há cena
let malha: Malha | null = null;
let atual: Cena | null = null;

interface Cena {
  vista(): Vista;
  pintar(forcar?: boolean): void;
  desligar(): void;
}

/** A vista que a malha deve desenhar agora (só chamada com a cena ligada). */
export function vistaDaCena(): Vista {
  return atual!.vista();
}

/** O carregador avisa: a malha da cena ligou, ou (null) este aparelho não tem WebGL. */
export function usarMalha(nova: Malha | null) {
  malha = nova;
  if (!nova) {
    semWebGL = true;
    conferir();
  } else atual?.pintar(true);
}

function montar(percurso: HTMLElement): Cena | null {
  const achar = <T extends Element = HTMLElement>(sel: string) => percurso.querySelector<T>(sel);
  const palco = achar('[data-palco]');
  const hero = achar('.hero-a2');
  const caixa = achar('[data-malha]');
  const telaDaMalha = achar('[data-cena-tela]');
  if (!palco || !hero || !caixa || !telaDaMalha) return null;
  const pecas = Object.fromEntries([...percurso.querySelectorAll<HTMLElement>('[data-c]')].map((e) => [e.dataset.c!, e]));
  // a abertura tem uma réplica da barra: a de verdade é a outra
  const digitando = document.querySelector<HTMLElement>('.pagina:not(.abertura__replica) [data-digitando]');
  const controle = new AbortController();
  const opcoes = { signal: controle.signal };

  // grafo de dados: os nós (links), as linhas e o nome do centro; as posições vêm de medir()
  const raizGrafo = pecas.grafo as unknown as SVGSVGElement | undefined;
  const nosEl = raizGrafo ? [...raizGrafo.querySelectorAll<SVGAElement>('[data-no]')] : [];
  const textoMais = raizGrafo?.dataset.mais ?? '';
  const nProjetos = nosEl.length - (textoMais ? 1 : 0);
  const resto = textoMais ? Number(textoMais.match(/\d+/)?.[0] ?? 0) : 0;
  const pontos = nosEl.map((e) => ({ circulo: e.querySelector('circle')!, nome: e.querySelector('text')! }));
  const linhas = raizGrafo
    ? [...raizGrafo.querySelectorAll<SVGLineElement>('line')].map((el) => ({ el, de: Number(el.dataset.de), para: Number(el.dataset.para) }))
    : [];
  const achados = pecas.achados as HTMLElement | undefined;
  const textoAchados = achados?.textContent ?? '';
  let base: [number, number][] = []; // centro de cada nó na A2, em px do palco
  let esperas: { x: number; y: number }[] = []; // onde cada nó espera em volta do ponto "projetos" (relativo a ele)
  let lados: ('esq' | 'dir')[] = [];
  let raioAlvo = 600;
  const desvios: [number, number][] = nosEl.map(() => [0, 0]); // o quanto o mouse afastou cada nó (com mola)

  // medidas da A2 em relação ao palco, sem os deslocamentos da própria cena
  let m = { largura: 0, altura: 0, barra: 0, passo: 26, claro: 152, verde: 72, caixa: [0, 0, 0, 0] };
  const medir = () => {
    const barra = document.querySelector<HTMLElement>('.pagina:not(.abertura__replica) > .container:first-child')?.offsetHeight ?? 0;
    const raizDoc = document.documentElement;
    raizDoc.style.setProperty('--alt-barra', `${barra}px`);
    // quanto falta de cada lado para o palco ocupar a tela inteira (sem contar a barra de rolagem)
    raizDoc.style.setProperty('--sobra', `${Math.max(0, (raizDoc.clientWidth - percurso.clientWidth) / 2)}px`);
    const estilo = getComputedStyle(caixa);
    const raiz = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const ler = (nome: string) => emPx(estilo.getPropertyValue(nome), raiz);
    m = {
      largura: palco.clientWidth,
      altura: palco.clientHeight,
      barra,
      passo: ler('--malha-passo') || 26,
      claro: ler('--malha-raio-azul'),
      verde: ler('--malha-raio-verde'),
      // a caixa mede-se a partir do .hero-a2, que por sua vez começa depois da margem da página: soma os dois
      caixa: [hero.offsetLeft + caixa.offsetLeft, hero.offsetTop + caixa.offsetTop, caixa.offsetWidth, caixa.offsetHeight],
    };
    // quanto o anel precisa crescer para cobrir o palco a partir do ponto "projetos" já no meio da tela
    raioAlvo = raioParaCobrir(focoEm(1), m.largura, window.innerHeight - barra);
    ajustarEscalaDosProjetos(barra);
    if (raizGrafo) {
      const [x, y, w, h] = m.caixa;
      const lay = layoutGrafo(
        pontos.slice(0, nProjetos).map((_, i) => nosEl[i].dataset.nome ?? ''),
        Boolean(textoMais),
        textoMais,
        { largura: w, altura: h, passo: m.passo },
      );
      const todos = [...lay.nos, ...(lay.mais ? [lay.mais] : [])];
      // onde os pontos esperam em volta do ponto "projetos" (o foco com a malha aberta), acima da caixa do SELECT, cada um em cima
      // de um ponto da malha do Z1 e longe da caixa "projetos · N registros" (que fica visível enquanto eles esperam)
      const fim = focoEm(1);
      const topoConsulta = (pecas.consulta as HTMLElement).offsetTop;
      const chip = pecas.chip;
      esperas = ancorarNaMalha(espera(nosEl.length, { largura: m.largura, centroX: fim[0], centroY: fim[1], topoConsulta }), {
        origem: [x, y],
        passo: m.passo,
        foco: fim,
        zoom: ampliacao(MARCOS.chegaZ1, m.passo),
        largura: m.largura,
        topoConsulta,
        evitar: [{ x0: CHIP_DX, y0: CHIP_DY, x1: CHIP_DX + chip.offsetWidth, y1: CHIP_DY + chip.offsetHeight }],
      });
      base = todos.map((p) => [x + p.x, y + p.y]);
      lados = todos.map((p) => p.lado);
      pontos.forEach((p, i) => p.nome.setAttribute('text-anchor', lados[i] === 'dir' ? 'start' : 'end'));
    }
  };

  let s = 0;
  const posicao = () => posicaoDaCena(window.scrollY, window.innerHeight);

  const focoEm = (valor: number): [number, number] => {
    const [x, y, w, h] = m.caixa;
    const { abrir } = etapa(valor);
    // do centro aceso da caixa da A2 ao meio da tela
    return [
      misturar(x + meioDaGrade(w, m.passo), m.largura / 2, abrir),
      misturar(y + meioDaGrade(h, m.passo), window.innerHeight / 2 - m.barra, abrir),
    ];
  };

  const vista = (): Vista => {
    const [x, y, w, h] = m.caixa;
    const { abrir, mergulho, sumir } = etapa(s);
    return {
      passo: m.passo,
      origem: [x, y],
      foco: focoEm(s),
      zoom: ampliacao(s, m.passo),
      // com o grafo, a A2 não acende pontos em volta do centro nem do cursor: a grade é só fundo
      limites: entreTelas(raizGrafo ? [0, 0, 0, 0] : [m.verde, m.claro, 0, 0], LIMITES_Z1, LIMITES_Z2, s),
      raios: entreTelas(RAIOS_A2, RAIOS_Z1, RAIOS_Z2, s),
      recorte: [misturar(x, 0, abrir) - 2, misturar(y, 0, abrir) - 2, misturar(x + w, m.largura, abrir) + 2, misturar(y + h, m.altura, abrir) + 2],
      opacidade: 1 - sumir,
      alcance: misturar(Math.max(90, m.claro * 0.85), LIMITES_Z1[3], abrir) * (1 - mergulho) * (raizGrafo ? abrir : 1),
      // na A2 como antes; no Z1 os degraus do cursor são os do desenho (o de fora em azul apagado)
      doCursor: CURSOR_A2.map((v, i) => misturar(v, CURSOR_Z1[i], abrir)),
      cresce: misturar(1.8, 0.6, abrir),
    };
  };

  // o círculo tracejado segue o cursor com atraso; sem cursor, fica no ponto "projetos"
  let alvo: [number, number] | null = null;
  let segue: [number, number] | null = null;
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = palco.getBoundingClientRect();
      alvo = [e.clientX - r.left, e.clientY - r.top];
    },
    { signal: controle.signal, passive: true },
  );
  document.documentElement.addEventListener('mouseleave', () => (alvo = null), opcoes);

  const atributos = (el: Element | undefined, valores: Record<string, number>) => {
    for (const [nome, v] of Object.entries(valores)) el?.setAttribute(nome, v.toFixed(2));
  };
  const opacidade = (el: HTMLElement | SVGElement | undefined, v: number) => {
    if (!el) return;
    el.style.opacity = v.toFixed(3);
    el.style.visibility = v < 0.01 ? 'hidden' : 'visible';
  };

  // a seção de projetos (já no HTML, dentro de .projetos-fixo): escondida até o zoom terminar, depois tocável
  const secao = document.getElementById('projetos');
  const tituloDosProjetos = secao?.querySelector<HTMLElement>('.titulo-pagina');
  // janela baixa: a seção (~800 px) é encolhida para caber presa na tela; abaixo da escala mínima fica no tamanho normal e o
  // resto aparece quando a página volta a rolar (depois de a seção se soltar)
  let escalaDosProjetos = 1;
  const ajustarEscalaDosProjetos = (barra: number) => {
    if (!secao) return;
    const alto = secao.offsetHeight; // altura de layout: a escala não a muda
    const k = alto ? escalaParaCaber(window.innerHeight - barra - 8, alto) : 1;
    secao.style.transformOrigin = '50% 0';
    secao.style.transform = k < 1 ? `scale(${k.toFixed(3)})` : '';
    if (k !== escalaDosProjetos) {
      escalaDosProjetos = k;
      document.dispatchEvent(new CustomEvent('mapa:medir'));
    }
  };
  let revelado = -1;
  let tocavel: boolean | null = null;
  let jaEspalhou: boolean | null = null;
  const pintarProjetos = () => {
    if (!secao) return;
    const r = revelaProjetos(s);
    if (Math.abs(r - revelado) > 0.002 || revelado < 0) {
      revelado = r;
      secao.style.opacity = r >= 0.999 ? '' : r.toFixed(3);
      secao.toggleAttribute('data-oculta', r < 0.01);
      tituloDosProjetos?.classList.toggle('titulo-pagina--zoom', r > 0.12);
    }
    const pode = projetosInterativos(s);
    if (pode !== tocavel) {
      tocavel = pode;
      secao.inert = !pode;
    }
    const agora = espalhado(s, jaEspalhou ?? false);
    if (agora !== jaEspalhou) {
      jaEspalhou = agora;
      document.dispatchEvent(new CustomEvent(agora ? 'mapa:entrar' : 'mapa:sair'));
    }
  };

  let temMalha = false;
  telaDaMalha.addEventListener('malha:pronta', () => ((temMalha = true), percurso.classList.add('percurso--com-malha'), pintar(true)), opcoes);
  telaDaMalha.addEventListener('malha:saiu', () => ((temMalha = false), (malha = null), percurso.classList.remove('percurso--com-malha')), opcoes);

  let pintado = '';
  function pintar(forcar = false) {
    s = posicao();
    if (!forcar && s >= LIMITE_DE_S && pintado.startsWith(`${LIMITE_DE_S.toFixed(4)}:`)) return false; // já passou da cena: nada a pintar
    const destino = alvo ?? focoEm(s);

    // o mouse afasta os nós com mola, só na A2 (some junto com o grafo)
    let movimento = 0;
    if (base.length) {
      const peso = 1 - etapa(s).abrir;
      base.forEach((b, i) => {
        const [tx, ty] = alvo && peso > 0.01 ? repulsao(b, alvo) : [0, 0];
        const d = desvios[i];
        for (const k of [0, 1] as const) {
          const alvoK = (k ? ty : tx) * peso;
          d[k] = Math.abs(alvoK - d[k]) < 0.02 ? alvoK : d[k] + (alvoK - d[k]) * 0.18;
        }
        movimento += Math.abs(d[0]) + Math.abs(d[1]);
      });
    }
    segue ??= destino;
    segue = [segue[0] + (destino[0] - segue[0]) * 0.12, segue[1] + (destino[1] - segue[1]) * 0.12];
    const chave = `${s.toFixed(4)}:${segue[0].toFixed(1)}:${segue[1].toFixed(1)}:${movimento.toFixed(2)}`;
    if (!forcar && chave === pintado) return false; // nada mudou
    const rolou = forcar || !pintado.startsWith(`${s.toFixed(4)}:`);
    pintado = chave;

    const { abrir, mergulho, sumir } = etapa(s);
    const foco = focoEm(s);

    // o texto da A2 sai (continua no teclado: ao receber o foco, a página volta ao topo)
    const saida = trecho(s, 0.03, 0.3);
    hero!.style.opacity = (1 - saida).toFixed(3);
    hero!.style.transform = saida ? `translateY(${(-48 * saida).toFixed(1)}px)` : '';
    percurso.classList.toggle('percurso--rolando', s > 0.12);

    // anel do ponto "projetos" (na A2, só quando a malha já está desenhando); no zoom ele cresce até sair da tela
    const zoomAnel = zoomDoAnel(s);
    const anel = (temMalha ? 1 : trecho(s, 0, 0.15)) * (1 - trecho(zoomAnel, 0.55, 1));
    // cada projeto que chega faz o nó central pulsar
    const pulso = raizGrafo ? pulsoCentral(s, nosEl.length) : 0;
    atributos(pecas.anel, {
      cx: foco[0],
      cy: foco[1],
      r: raioDoAnel(zoomAnel, misturar(misturar(13, 16, abrir), 46, mergulho), raioAlvo) + pulso * 5,
      'stroke-width': misturar(misturar(1.4, 1.8, abrir), 2.5, mergulho) + zoomAnel * 2.4 + pulso,
    });
    atributos(pecas.miolo, { cx: foco[0], cy: foco[1], r: misturar(misturar(2.6, 3, abrir), 7, mergulho) + pulso * 2 });
    atributos(pecas.fora, { cx: foco[0], cy: foco[1], r: misturar(16, 64, mergulho) });
    opacidade(pecas.anel, anel);
    opacidade(pecas.miolo, anel * (1 - trecho(zoomAnel, 0, 0.3)));
    opacidade(pecas.fora, mergulho * (1 - sumir));

    if (raizGrafo && base.length) {
      // linhas e nomes ficam inteiros na A2 e se apagam enquanto a malha toma a tela; os nós viram pontos da grade
      const claras = visibilidadeDasLinhas(abrir);
      const zoom = ampliacao(s, m.passo);
      // os pontos acompanham o ponto "projetos" até o meio da tela e se reúnem em volta dele (cada um na sua janela); depois
      // cada um entra nele, na sua hora
      const andamento = nosEl.map((_, i) => chegada(s, i, nosEl.length));
      const telas = base.map((b, i) =>
        trajeto(
          posicaoNaTela([b[0] + desvios[i][0], b[1] + desvios[i][1]], foco, zoom),
          [foco[0] + esperas[i].x, foco[1] + esperas[i].y],
          foco,
          reuniaoDoNo(s, i, nosEl.length),
          andamento[i],
        ),
      );
      pontos.forEach(({ circulo, nome }, i) => {
        const [x, y] = telas[i];
        const dir = lados[i] === 'dir' ? 1 : -1;
        atributos(circulo, {
          cx: x,
          cy: y,
          r: misturar(RAIO_NO, 1.9, abrir) * (1 - 0.4 * trecho(andamento[i], 0.85, 1)),
        });
        circulo.style.strokeWidth = misturar(1.8, 3.7, abrir).toFixed(2); // o CSS do nó ganha do atributo
        atributos(nome, { x: x + dir * (RAIO_NO + FOLGA_ROTULO), y });
        opacidade(circulo, brilhoDoNo(andamento[i]) * (1 - sumir));
        opacidade(nome, claras);
      });
      for (const { el, de, para } of linhas) {
        if (claras > 0.01) {
          const a = de < 0 ? foco : telas[de];
          atributos(el, { x1: a[0], y1: a[1], x2: telas[para][0], y2: telas[para][1] });
        }
        opacidade(el, claras);
      }
      atributos(pecas.centroNome, { x: foco[0], y: foco[1] + ROTULO_CENTRO.dy });
      opacidade(pecas.centroNome, claras);
      raizGrafo.style.visibility = 'visible';
      if (achados) {
        const chegados = registrosChegados(s, nProjetos, resto);
        const texto = chegados < nProjetos + resto ? `${chegados} de ${textoAchados}` : textoAchados;
        if (achados.textContent !== texto) achados.textContent = texto;
      }
    }

    const centroDoRaio = [misturar(segue[0], foco[0], mergulho), misturar(segue[1], foco[1], mergulho)];
    atributos(pecas.raio, { cx: centroDoRaio[0], cy: centroDoRaio[1], r: misturar(LIMITES_Z1[3], 420, mergulho) });
    opacidade(pecas.raio, abrir * (1 - sumir));

    // caixa "projetos · N registros" ligada ao ponto
    const caixaZ1 = abrir * (1 - trecho(s, 0.82, 1));
    pecas.chip.style.transform = `translate(${(foco[0] + CHIP_DX).toFixed(1)}px, ${(foco[1] + CHIP_DY).toFixed(1)}px)`;
    atributos(pecas.ligacao, { x1: foco[0] + 11, y1: foco[1] - 11, x2: foco[0] + 55, y2: foco[1] - 59 });
    opacidade(pecas.chip, caixaZ1);
    opacidade(pecas.ligacao, caixaZ1);

    const consulta = trecho(s, 1.15, 1.45) * (1 - sumir);
    opacidade(pecas.consulta, consulta);
    pecas.consulta.style.translate = `0 ${((1 - consulta) * 32).toFixed(1)}px`;

    const rodape = abrir * (1 - sumir);
    opacidade(pecas.rodape, rodape);
    pecas.rodape.classList.toggle('cena__rodape--mergulho', s > 0.85);

    if (digitando) digitando.textContent = PROMPT.slice(0, Math.round(mergulho * (1 - trecho(s, 1.9, 2)) * PROMPT.length));
    pintarProjetos();
    if (rolou) malha?.redesenhar();
    return true;
  }

  // o laço só fica ligado enquanto há o que mover (a rolagem, ou o círculo alcançando o cursor)
  let ligado = false;
  const quadro = () => {
    if (pintar()) return;
    ligado = false;
    remover(quadro);
  };
  const acordar = () => {
    if (ligado) return;
    ligado = true;
    adicionar(quadro);
  };
  for (const tipo of ['scroll', 'pointermove', 'resize']) window.addEventListener(tipo, acordar, { signal: controle.signal, passive: true });
  document.documentElement.addEventListener('mouseleave', acordar, opcoes);

  // teclado: o foco nunca fica num texto que a cena escondeu
  hero.addEventListener('focusin', () => s > 0.12 && rolarPara(0, 0.6), opcoes);
  // "role ↓" e a caixa do Z1 atravessam a cena até os projetos
  document.addEventListener(
    'click',
    (e) => {
      const link = (e.target as Element).closest?.('a[href="#projetos"]');
      if (!link || !secao || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      history.replaceState(history.state, '', '#projetos');
      // a seção está presa na tela: vai até onde ela já está pronta, com os pontos espalhados
      rolarPara(ALVO_DO_ROLAR * window.innerHeight, 1.6);
    },
    { signal: controle.signal, capture: true },
  );

  const olho = new ResizeObserver(() => (medir(), pintar(true)));
  olho.observe(palco);
  olho.observe(caixa);
  window.addEventListener('resize', () => (medir(), pintar(true)), opcoes);
  medir();
  pintar(true);
  acordar();
  // abrir /#projetos: o navegador pousa no início da seção (ainda escondida); segue até ela estar pronta
  if (location.hash === '#projetos' && s > 1.9 && s < 2.3) window.scrollTo(0, ALVO_DO_ROLAR * window.innerHeight);

  return {
    vista,
    pintar,
    desligar() {
      controle.abort();
      olho.disconnect();
      remover(quadro);
      for (const el of [hero!, ...Object.values(pecas), ...(raizGrafo?.querySelectorAll('[style]') ?? [])]) el.removeAttribute('style');
      if (achados) achados.textContent = textoAchados;
      if (secao) {
        secao.style.opacity = '';
        secao.style.transform = '';
        secao.style.transformOrigin = '';
        secao.removeAttribute('data-oculta');
        secao.inert = false;
        tituloDosProjetos?.classList.remove('titulo-pagina--zoom');
        document.dispatchEvent(new CustomEvent('mapa:liberar')); // sem a cena o mapa não espera ninguém
      }
      percurso.classList.remove('percurso--rolando', 'percurso--com-malha');
      if (digitando) digitando.textContent = '';
    },
  };
}

/** Este aparelho vai ter a cena nesta página? */
const temCena = () =>
  Boolean(document.querySelector('[data-percurso]')) &&
  condicao.matches &&
  !semWebGL &&
  !economiaDeDados() &&
  qualidadeGuardada() !== 'estatica' &&
  'WebGL2RenderingContext' in window;

/** O CSS já reserva a altura da cena pelas condições da tela; "data-sem-cena" a tira quando o script sabe que não há. */
function marcar(cabe: boolean) {
  document.documentElement.toggleAttribute('data-cena', cabe);
  document.documentElement.toggleAttribute('data-sem-cena', !cabe);
}

/** Liga ou desliga a cena conforme o aparelho e a página (também quando a janela muda de tamanho). */
function conferir() {
  const percurso = document.querySelector<HTMLElement>('[data-percurso]');
  const cabe = temCena();
  marcar(cabe);
  if (cabe && !atual) atual = montar(percurso!);
  else if (!cabe && atual) {
    atual.desligar();
    atual = null;
  }
}

// a altura extra da cena precisa existir antes de a navegação devolver a posição da rolagem
document.addEventListener('astro:after-swap', () => marcar(temCena()));
document.addEventListener('astro:before-swap', () => {
  atual?.desligar();
  atual = null;
  malha = null;
});
document.addEventListener('astro:page-load', conferir);
condicao.addEventListener('change', conferir);
