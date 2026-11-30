// Abertura: o CSS faz a animação inteira e tira a camada no fim, mesmo sem este script.
// Aqui ficam só o "pular", o acerto de tempo quando o script chega atrasado e a limpeza.
// Roda uma vez, na 1ª carga: o porteiro só marca <html data-abertura> na primeira página da visita.
export {}; // módulo (e não script global): os nomes deste arquivo não colidem com os dos outros scripts

const TETO_MS = 3000; // a abertura acaba até 3 s depois do começo do carregamento
const SAIDA_MS = 250; // o "pular" leva 0,2 s para sumir

const raiz = document.documentElement;
const camada = document.querySelector<HTMLElement>('[data-abertura-camada]');
if (camada && raiz.hasAttribute('data-abertura')) preparar(camada);

function preparar(camada: HTMLElement) {
  const entradas = new AbortController(); // o que a pessoa faz para pular
  const vida = new AbortController(); // o fim da abertura

  const encerrar = () => {
    entradas.abort();
    vida.abort();
    raiz.removeAttribute('data-abertura');
  };

  const pular = () => {
    if (entradas.signal.aborted) return;
    entradas.abort();
    camada.classList.add('abertura--saindo');
    setTimeout(encerrar, SAIDA_MS);
  };

  // qualquer tecla, clique, toque ou rolagem; o botão "pular" entra aqui pelo clique e pelo teclado
  const opcoes = { signal: entradas.signal, capture: true, passive: true };
  for (const tipo of ['keydown', 'pointerdown', 'touchstart', 'wheel'] as const) window.addEventListener(tipo, pular, opcoes);
  camada.querySelector('button')?.addEventListener('click', pular, { signal: entradas.signal });

  camada.addEventListener(
    'animationend',
    (e) => {
      if (e.target === camada) encerrar(); // os filhos também disparam o evento: só vale o da camada
    },
    { signal: vida.signal },
  );
  document.addEventListener('astro:before-swap', encerrar, { signal: vida.signal });

  // rede lenta: o script chegou tarde. Acelera o que falta para caber no teto, ou pula de uma vez
  const animacoes = camada.getAnimations({ subtree: true });
  const resto = Math.max(0, ...animacoes.map((a) => Number(a.effect?.getComputedTiming().endTime ?? 0) - Number(a.currentTime ?? 0)));
  const sobra = TETO_MS - performance.now();
  if (resto <= sobra) return;
  if (sobra <= SAIDA_MS) pular();
  else for (const a of animacoes) a.updatePlaybackRate(resto / sobra);
}
