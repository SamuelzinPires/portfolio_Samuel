// Tela de projetos (na /projetos e na home):
//   · filtro por ano (os desenhos de cada ano já vêm do build; aqui só se escolhe qual aparece);
//   · clique num projeto: a tela aproxima o ponto escolhido antes de abrir a página dele (View Transitions + CSS);
//   · voltando de um projeto, o foco volta para o mesmo nome (a rolagem quem devolve é o navegador).
export {};

const GUARDADO = 'portfolio:projeto';
const SELETOR = '[data-projetos] a[href^="/projetos/"]';
let zoom: { x: number; y: number } | null = null;
let voltando = false;

function ligarFiltro(secao: HTMLElement) {
  const filtro = secao.querySelector<HTMLElement>('[data-filtro]');
  if (!filtro || filtro.dataset.ligado) return;
  filtro.dataset.ligado = '1';
  filtro.hidden = false;
  filtro.addEventListener('click', (e) => {
    const botao = (e.target as Element).closest<HTMLButtonElement>('button[data-ano]');
    if (!botao) return;
    for (const b of filtro.querySelectorAll('button[data-ano]')) b.setAttribute('aria-pressed', String(b === botao));
    const vistas = [...secao.querySelectorAll<HTMLElement>('[data-vista]')];
    // com um ano só não há desenho separado: o ano mostra o mesmo que "todos"
    const chave = vistas.some((v) => v.dataset.vista === botao.dataset.ano) ? botao.dataset.ano : 'todos';
    for (const v of vistas) v.hidden = v.dataset.vista !== chave;
  });
}

document.addEventListener(
  'click',
  (e) => {
    const link = (e.target as Element).closest?.<Element>(SELETOR);
    if (!link || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
    try {
      sessionStorage.setItem(GUARDADO, link.getAttribute('href')!);
    } catch {
      /* sem sessionStorage: só o foco deixa de voltar */
    }
    const conteudo = document.querySelector('main')?.getBoundingClientRect();
    if (!conteudo || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // no toque o zoom não existe: a troca é um fade suave (ver "toque" em componentes.css)
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    // o centro do zoom é o ponto do projeto (no mapa) ou o nome (na curva)
    const alvo = (link.closest('.mapa__item')?.querySelector('.mapa__bola') ?? link).getBoundingClientRect();
    zoom = { x: alvo.left + alvo.width / 2 - conteudo.left, y: alvo.top + alvo.height / 2 - conteudo.top };
  },
  { capture: true },
);

document.addEventListener('astro:before-preparation', (e) => {
  voltando = (e as Event & { navigationType?: string }).navigationType === 'traverse';
});

// depois da troca (e antes de a transição começar) a página nova recebe a marca do zoom
document.addEventListener('astro:after-swap', () => {
  if (!zoom) return;
  const raiz = document.documentElement;
  raiz.style.setProperty('--zx', `${zoom.x}px`);
  raiz.style.setProperty('--zy', `${zoom.y}px`);
  raiz.setAttribute('data-zoom', '');
  zoom = null;
  setTimeout(() => raiz.removeAttribute('data-zoom'), 700);
});

document.addEventListener('astro:page-load', () => {
  document.querySelectorAll<HTMLElement>('[data-projetos]').forEach(ligarFiltro);
  if (!voltando) return;
  voltando = false;
  let href: string | null = null;
  try {
    href = sessionStorage.getItem(GUARDADO);
  } catch {
    return;
  }
  if (!href) return;
  // há um link por desenho (mapa e curva): o que está na tela é o que tem tamanho
  const link = [...document.querySelectorAll<HTMLElement>(`${SELETOR}[href="${CSS.escape(href)}"]`)].find(
    (a) => a.tabIndex >= 0 && a.getClientRects().length > 0,
  );
  link?.focus({ preventScroll: true });
});
