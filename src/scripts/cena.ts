// Cena de rolagem da home no computador com mouse: A2 → Z1 (raio de proximidade) → Z2 (mergulho) → projetos.
// A tela fica parada (position: sticky) enquanto 2 telas de rolagem passam; tudo é função da posição da rolagem
// (contas em src/lib/cena.ts), então rolar para cima desfaz. Este arquivo move o texto e as peças desenhadas por
// cima; os pontos são da malha (src/scripts/malha-cena.ts), que pede a vista daqui.
// Celular, movimento reduzido, economia de dados, sem WebGL ou sem JavaScript: sem cena, a página rola normalmente.
// Posições e opacidades são escritas em el.style / atributos de SVG: a regra de segurança só barra style="" no HTML.
import { ampliacao, entreTelas, etapa, limitar, LIMITES_Z1, LIMITES_Z2, misturar, RAIOS_Z1, RAIOS_Z2, trecho } from '../lib/cena';
import { emPx, meioDaGrade } from '../lib/malha';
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
      caixa: [caixa.offsetLeft, caixa.offsetTop, caixa.offsetWidth, caixa.offsetHeight],
    };
  };

  let s = 0;
  const posicao = () => limitar(window.scrollY / window.innerHeight, 0, 2.2);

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
      limites: entreTelas([m.verde, m.claro, 0, 0], LIMITES_Z1, LIMITES_Z2, s),
      raios: entreTelas(RAIOS_A2, RAIOS_Z1, RAIOS_Z2, s),
      recorte: [misturar(x, 0, abrir) - 2, misturar(y, 0, abrir) - 2, misturar(x + w, m.largura, abrir) + 2, misturar(y + h, m.altura, abrir) + 2],
      opacidade: 1 - sumir,
      alcance: misturar(Math.max(90, m.claro * 0.85), LIMITES_Z1[3], abrir) * (1 - mergulho),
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

  let temMalha = false;
  telaDaMalha.addEventListener('malha:pronta', () => ((temMalha = true), percurso.classList.add('percurso--com-malha'), pintar(true)), opcoes);
  telaDaMalha.addEventListener('malha:saiu', () => ((temMalha = false), (malha = null), percurso.classList.remove('percurso--com-malha')), opcoes);

  let pintado = '';
  function pintar(forcar = false) {
    s = posicao();
    if (!forcar && s >= 2.2 && pintado.startsWith('2.2000:')) return false; // já passou da cena: nada a pintar
    const destino = alvo ?? focoEm(s);
    segue ??= destino;
    segue = [segue[0] + (destino[0] - segue[0]) * 0.12, segue[1] + (destino[1] - segue[1]) * 0.12];
    const chave = `${s.toFixed(4)}:${segue[0].toFixed(1)}:${segue[1].toFixed(1)}`;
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

    // anel do ponto "projetos" (na A2, só quando a malha já está desenhando)
    const anel = (temMalha ? 1 : trecho(s, 0, 0.15)) * (1 - sumir);
    atributos(pecas.anel, { cx: foco[0], cy: foco[1], r: misturar(misturar(13, 16, abrir), 46, mergulho), 'stroke-width': misturar(misturar(1.4, 1.8, abrir), 2.5, mergulho) });
    atributos(pecas.miolo, { cx: foco[0], cy: foco[1], r: misturar(misturar(2.6, 3, abrir), 7, mergulho) });
    atributos(pecas.fora, { cx: foco[0], cy: foco[1], r: misturar(16, 64, mergulho) });
    opacidade(pecas.anel, anel);
    opacidade(pecas.miolo, anel);
    opacidade(pecas.fora, mergulho * (1 - sumir));

    const centroDoRaio = [misturar(segue[0], foco[0], mergulho), misturar(segue[1], foco[1], mergulho)];
    atributos(pecas.raio, { cx: centroDoRaio[0], cy: centroDoRaio[1], r: misturar(LIMITES_Z1[3], 420, mergulho) });
    opacidade(pecas.raio, abrir * (1 - sumir));

    // caixa "projetos · N registros" ligada ao ponto
    const caixaZ1 = abrir * (1 - trecho(s, 0.82, 1));
    pecas.chip.style.transform = `translate(${(foco[0] + 55).toFixed(1)}px, ${(foco[1] - 120).toFixed(1)}px)`;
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
      const alvoDosProjetos = document.getElementById('projetos');
      if (!link || !alvoDosProjetos || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      history.replaceState(history.state, '', '#projetos');
      rolarPara(alvoDosProjetos, 1.6);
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

  return {
    vista,
    pintar,
    desligar() {
      controle.abort();
      olho.disconnect();
      remover(quadro);
      for (const el of [hero!, ...Object.values(pecas)]) el.removeAttribute('style');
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
