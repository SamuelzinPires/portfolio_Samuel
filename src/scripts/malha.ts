// Carregador da malha WebGL, pequeno de propósito. O Three.js (pesado) só é baixado se este aparelho vai usar
// a malha, e só quando faz diferença: depois que a página apareceu, a abertura terminou e a pessoa mexeu o mouse,
// tocou ou rolou. Parada, a malha é igual ao fundo em CSS, então nada muda de cara; e o carregamento da página não
// paga o custo de ligar a placa de vídeo (no celular simulado do Lighthouse, mais de 1 s de página travada).
// Sem uso: movimento reduzido, economia de dados ou sem WebGL → fica o fundo de pontos em CSS.
import { usarMalha, vistaDaCena } from './cena';
import { qualidadeGuardada } from './qualidade';

let desfazer: (() => void) | null = null;
let pedido: AbortController | null = null; // o carregamento em andamento: trocar de página cancela

const movimentoReduzido = matchMedia('(prefers-reduced-motion: reduce)');
const economiaDeDados = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

const paginaCarregada = () =>
  new Promise<void>((ok) => {
    if (document.readyState === 'complete') ok();
    else window.addEventListener('load', () => ok(), { once: true });
  });

/** Espera a abertura terminar: montar a cena durante a animação poderia travar um aparelho fraco. */
const aberturaTerminada = () =>
  new Promise<void>((ok) => {
    const raiz = document.documentElement;
    if (!raiz.hasAttribute('data-abertura')) return ok();
    const fim = () => {
      observador.disconnect();
      clearTimeout(reserva);
      ok();
    };
    const observador = new MutationObserver(() => !raiz.hasAttribute('data-abertura') && fim());
    observador.observe(raiz, { attributes: true, attributeFilter: ['data-abertura'] });
    const reserva = setTimeout(fim, 3500);
  });

const primeiraInteracao = (cancelar: AbortSignal) =>
  new Promise<void>((ok) => {
    const ouvindo = new AbortController();
    const opcoes = { signal: AbortSignal.any ? AbortSignal.any([ouvindo.signal, cancelar]) : ouvindo.signal, passive: true };
    const fim = () => {
      ouvindo.abort();
      ok();
    };
    for (const tipo of ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'scroll', 'keydown']) window.addEventListener(tipo, fim, opcoes);
  });

const momentoLivre = () =>
  new Promise<void>((ok) => {
    if ('requestIdleCallback' in window) requestIdleCallback(() => ok(), { timeout: 600 });
    else setTimeout(ok, 100); // Safari
  });

async function ligar() {
  const caixa = document.querySelector<HTMLElement>('[data-malha]');
  if (!caixa || desfazer || movimentoReduzido.matches || economiaDeDados() || !('WebGL2RenderingContext' in window)) return;
  if (qualidadeGuardada() === 'estatica') return; // já se mostrou lenta nesta visita: nem baixa o Three
  if (!caixa.getClientRects().length) return; // abaixo de 1024 px a home não tem malha (CSS): nem baixa o Three
  pedido?.abort();
  const este = (pedido = new AbortController());
  const { signal } = este;

  await paginaCarregada();
  await aberturaTerminada();
  if (signal.aborted) return;
  await primeiraInteracao(signal);
  await momentoLivre();
  // com a cena de rolagem (computador) a mesma malha é desenhada na tela inteira, por cima da caixa
  const daCena = document.documentElement.hasAttribute('data-cena') ? document.querySelector<HTMLElement>('[data-cena-tela]') : null;
  const alvo = daCena ?? caixa;
  const tela = alvo.querySelector('canvas');
  if (signal.aborted || !tela || !alvo.isConnected) return;
  // um contexto só, criado na própria tela da malha; sem ele (WebGL desligado) o Three nem é baixado
  const contexto = tela.getContext('webgl2', { antialias: false, powerPreference: 'low-power' });
  if (!contexto) return usarMalha(null);
  try {
    const { criarMalha } = await import('./malha-cena');
    if (signal.aborted || !alvo.isConnected) return;
    const malha = criarMalha(alvo, contexto, {
      comMouse: matchMedia('(hover: hover) and (pointer: fine)').matches,
      vista: daCena ? vistaDaCena : undefined,
    });
    if (daCena) usarMalha(malha);
    desfazer = malha.destruir;
  } catch {
    // o download falhou (rede): o fundo em CSS continua sendo a malha
  }
}

function desligar() {
  pedido?.abort();
  pedido = null;
  desfazer?.();
  desfazer = null;
}

document.addEventListener('astro:page-load', ligar);
document.addEventListener('astro:before-swap', desligar);
movimentoReduzido.addEventListener('change', () => (movimentoReduzido.matches ? desligar() : ligar()));
// girar o tablet ou redimensionar a janela: a malha aparece e some nesta largura
matchMedia('(min-width: 1024px)').addEventListener('change', () => {
  desligar();
  ligar();
});
