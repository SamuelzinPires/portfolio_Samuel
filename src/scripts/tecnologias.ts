// Tecnologias na home. No computador (mouse, janela alta o bastante, movimento permitido) a seção prende na tela e,
// rolando, os 8 pontos dos projetos soltam os cartões, que voam até o seu lugar ("pontos viram cartões"). No celular os
// grupos só entram em sequência curta ao aparecer. Sem JavaScript, com movimento reduzido ou economia de dados a
// seção fica parada e legível (é o HTML real). As contas estão em lib/tecnologias-cena.ts (testadas).
import { escalaParaCaber } from '../lib/zoom-projetos';
import {
  agendaDosCartoes,
  logVisivel,
  opacidadeDaLinha,
  poseDoCartao,
  progressoBruto,
  revelaDaSecao,
  TEC,
  ultimoQueSaiu,
  viagemDoPonto,
} from '../lib/tecnologias-cena';
import { qualidadeGuardada } from './qualidade';
import { adicionar, remover } from './ticker';

// a mesma condição da cena de rolagem da home (scripts/cena.ts): sem mouse ou com janela baixa, fica a seção parada
const desktop = matchMedia(
  '(min-width: 1024px) and (min-height: 590px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
);
const movimentoOk = matchMedia('(prefers-reduced-motion: no-preference)');
const economiaDeDados = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
const leve = () => economiaDeDados() || qualidadeGuardada() === 'estatica';

const alturaDaBarra = () => document.querySelector<HTMLElement>('.pagina:not(.abertura__replica) > .container:first-child')?.offsetHeight ?? 0;
/** Altura que a seção ocupa, sem o respiro de baixo (que a cena tira). */
const alturaUtil = (secao: HTMLElement) => secao.offsetHeight - (parseFloat(getComputedStyle(secao).paddingBottom) || 0);
/** A seção cabe presa na tela (se preciso, encolhida até a escala mínima)? */
const cabe = (secao: HTMLElement) => {
  const disponivel = window.innerHeight - alturaDaBarra() - 8;
  const alto = alturaUtil(secao);
  return alto * escalaParaCaber(disponivel, alto) <= disponivel + 1;
};

interface Cena {
  medir(): void;
  desligar(): void;
}

function montar(fixo: HTMLElement, secao: HTMLElement): Cena | null {
  const palco = fixo.querySelector<HTMLElement>('[data-tec-palco]');
  const voo = secao.querySelector<HTMLElement>('[data-tec-voo]');
  const fio = secao.querySelector<HTMLElement>('[data-tec-fio]');
  const log = secao.querySelector<HTMLElement>('[data-tec-log]');
  const pontos = [...secao.querySelectorAll<HTMLElement>('[data-tec-ponto]')];
  const cartoes = [...secao.querySelectorAll<HTMLElement>('[data-tec-cartao]')];
  if (!palco || !voo || !fio || !log || !pontos.length || !cartoes.length) return null;

  const raiz = document.documentElement;
  const nPontos = pontos.length;
  // quando cada cartão sai: junto com a chegada do ponto de onde nasceu (ou, sem projeto, depois do último ponto)
  const agenda = agendaDosCartoes(
    cartoes.map((c) => Number(c.dataset.origem)),
    nPontos,
  );
  const nomes = cartoes.map((c) => c.querySelector('.tec__nome')?.textContent?.trim().toLowerCase() ?? '');
  let origens = cartoes.map(() => ({ dx: 0, dy: 0 }));
  let escala = 1;
  let barra = 0;
  let ultimoBruto = -9;
  // lugar de cada ponto na linha (em % da largura, o mesmo x do mapa de projetos) e de onde eles entram (à esquerda)
  let xs: number[] = [];
  let xEntrada = 0;

  // liga o modo cena (o CSS prende o palco) e mede com ele ligado; se não couber, desfaz e deixa a seção parada
  raiz.setAttribute('data-tec', '');

  const medir = () => {
    barra = alturaDaBarra();
    raiz.style.setProperty('--alt-barra', `${barra}px`);
    // mede os cartões nos lugares de verdade: tira o que a rolagem pôs
    secao.style.transform = '';
    for (const c of cartoes) c.style.transform = '';
    const alto = alturaUtil(secao);
    escala = escalaParaCaber(window.innerHeight - barra - 8, alto);
    secao.style.transform = escala < 1 ? `scale(${escala.toFixed(3)})` : '';
    // os pontos ficam no mesmo x do mapa de projetos (data-x, em % da largura)
    xs = pontos.map((p) => Number(p.dataset.x));
    const xMin = Math.min(...xs);
    xEntrada = xMin - TEC.entradaX;
    // mede com os pontos nos lugares de verdade; a rolagem os põe na posição certa logo abaixo (pintar)
    pontos.forEach((p, i) => (p.style.left = `${xs[i]}%`));
    fio.style.left = `${xMin}%`;
    fio.style.width = `${Math.max(...xs) - xMin}%`;
    const centro = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    const centros = pontos.map((p) => centro(p.getBoundingClientRect()));
    origens = cartoes.map((c) => {
      const i = Number(c.dataset.origem);
      const meu = centro(c.getBoundingClientRect());
      // sem projeto que o use: sai do título da própria categoria
      const de =
        i >= 0 && centros[i]
          ? centros[i]
          : (() => {
              const titulo = c.closest('[data-tec-grupo]')?.querySelector<HTMLElement>('.tec__grupo-titulo')?.getBoundingClientRect();
              return titulo ? { x: titulo.left + 24, y: titulo.top + titulo.height / 2 } : meu;
            })();
      return { dx: (de.x - meu.x) / escala, dy: (de.y - meu.y) / escala };
    });
    pintar(true);
  };

  const pintar = (forcar = false) => {
    const topo = fixo.getBoundingClientRect().top;
    // a rolagem bruta (negativa antes de prender): a seção aparece e os pontos já correm antes de a tela prender
    const p = progressoBruto(topo, barra, fixo.offsetHeight - palco.offsetHeight);
    const chave = Math.max(-1, Math.min(1, p));
    if (!forcar && Math.abs(chave - ultimoBruto) < 0.0005) return;
    ultimoBruto = chave;
    const revela = revelaDaSecao(p);
    secao.style.opacity = revela >= 0.999 ? '' : revela.toFixed(3);
    // os pontos grandes entram na linha pela esquerda, em fila, correm até o lugar do mapa e, ao chegar, são lançados
    pontos.forEach((pt, i) => {
      const v = viagemDoPonto(p, i, nPontos);
      pt.style.left = `${(xEntrada + (xs[i] - xEntrada) * v.t).toFixed(2)}%`;
      pt.style.opacity = v.opacidade >= 0.999 ? '' : v.opacidade.toFixed(3);
      pt.style.transform = v.escala >= 0.999 ? '' : `scale(${v.escala.toFixed(3)})`;
    });
    cartoes.forEach((c, i) => {
      const pose = poseDoCartao(p, agenda[i], origens[i]);
      if (pose.t >= 1) {
        c.style.transform = '';
        c.style.opacity = '';
        c.style.removeProperty('--tec-c');
        c.style.removeProperty('--tec-r');
        return;
      }
      c.style.transform = `translate(${pose.dx.toFixed(1)}px, ${pose.dy.toFixed(1)}px) scale(${pose.escala.toFixed(3)})`;
      c.style.opacity = pose.opacidade.toFixed(3);
      c.style.setProperty('--tec-c', pose.conteudo.toFixed(3));
      c.style.setProperty('--tec-r', `${pose.raio.toFixed(1)}px`);
    });
    // a linha se apaga depois que o último ponto saiu
    const linha = opacidadeDaLinha(p, nPontos);
    fio.style.opacity = linha >= 0.999 ? '' : linha.toFixed(3);
    fio.style.visibility = linha < 0.01 ? 'hidden' : '';
    const ultimo = ultimoQueSaiu(p, agenda);
    log.textContent = logVisivel(p, agenda) ? `✓ ${nomes[ultimo]}` : '';
  };

  const quadro = () => pintar();
  adicionar(quadro);
  medir();

  return {
    medir,
    desligar() {
      remover(quadro);
      for (const c of cartoes) {
        c.removeAttribute('style');
      }
      for (const el of [secao, voo, fio, ...pontos, log]) el.removeAttribute('style');
      log.textContent = '';
      raiz.removeAttribute('data-tec');
    },
  };
}

let atual: Cena | null = null;
let saiuDoMovel: (() => void) | null = null;

/** Celular e janela baixa: os grupos entram em sequência curta ao aparecer (só CSS + um observador). */
function ligarMovel(secao: HTMLElement) {
  if (!('IntersectionObserver' in window)) return;
  const grupos = [...secao.querySelectorAll<HTMLElement>('[data-tec-grupo]')];
  const olho = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('tec__grupo--entrou');
        olho.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.08 },
  );
  document.documentElement.setAttribute('data-tec-movel', '');
  for (const g of grupos) olho.observe(g);
  saiuDoMovel = () => {
    olho.disconnect();
    document.documentElement.removeAttribute('data-tec-movel');
    for (const g of grupos) g.classList.remove('tec__grupo--entrou');
  };
}

/** Liga ou desliga a cena conforme o aparelho e a página (também quando a janela muda de tamanho). */
function conferir() {
  const secao = document.querySelector<HTMLElement>('[data-tec-secao]');
  const fixo = document.querySelector<HTMLElement>('[data-tec-fixo]');
  if (!secao) return;
  const querCena = Boolean(fixo) && desktop.matches && !leve() && (atual !== null || cabe(secao));
  if (querCena && !atual && fixo) atual = montar(fixo, secao);
  else if (!querCena && atual) {
    atual.desligar();
    atual = null;
  } else atual?.medir();
  const querMovel = !atual && !desktop.matches && movimentoOk.matches && !leve();
  if (querMovel && !saiuDoMovel) ligarMovel(secao);
  else if (!querMovel && saiuDoMovel) {
    saiuDoMovel();
    saiuDoMovel = null;
  }
  // desligar a cena quando a janela fica baixa demais: confere de novo, já sem o modo cena
  if (atual && !cabe(secao)) {
    atual.desligar();
    atual = null;
  }
}

let aguardando = 0;
const reconferir = () => {
  cancelAnimationFrame(aguardando);
  aguardando = requestAnimationFrame(conferir);
};

document.addEventListener('astro:before-swap', () => {
  atual?.desligar();
  atual = null;
  saiuDoMovel?.();
  saiuDoMovel = null;
});
document.addEventListener('astro:page-load', conferir);
window.addEventListener('resize', reconferir);
desktop.addEventListener('change', conferir);
movimentoOk.addEventListener('change', conferir);
