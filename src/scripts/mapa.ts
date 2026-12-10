// Mapa de projetos: a malha acende em volta do cursor e, na chegada, os pontos se espalham do centro até o lugar
// deles (como um grafo se abrindo). É melhoria: sem JavaScript o mapa aparece pronto e todos os links funcionam; com
// movimento reduzido não há chegada animada.
import { resumoCabeADireita } from '../lib/mapa';
export {};

const movimento = matchMedia('(prefers-reduced-motion: no-preference)');
let olho: IntersectionObserver | null = null;
let tamanho: ResizeObserver | null = null;

/** Quanto a tela mostra o elemento em relação ao seu tamanho de layout: 1, ou menos quando a cena encolheu a seção de projetos
    para caber em janelas baixas (scripts/cena.ts). As medidas da tela (getBoundingClientRect, clientX) precisam dividir por isso. */
const escalaDe = (el: HTMLElement) => (el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1) || 1;

/** O resumo abre à direita do ponto quando cabe (como no desenho); senão, à esquerda. */
function ladoDosResumos(mapa: HTMLElement) {
  const quadro = mapa.querySelector<HTMLElement>('.mapa__quadro');
  if (!quadro?.clientWidth) return; // mapa escondido (celular): nada a medir
  const q = quadro.getBoundingClientRect();
  const k = escalaDe(quadro);
  for (const item of mapa.querySelectorAll('.mapa__item')) {
    const cartao = item.querySelector('[data-cartao]');
    const bola = item.querySelector('.mapa__bola')?.getBoundingClientRect();
    if (!cartao || !bola) continue;
    const largura = Number(cartao.getAttribute('width'));
    const cabe = resumoCabeADireita(bola.left + bola.width / 2 - q.left, largura, quadro.clientWidth, k);
    cartao.setAttribute('x', String(cabe ? 30 : -(largura + 30)));
  }
}

/** Cada ponto parte do meio do mapa; as ligações surgem quando eles estão chegando. */
function espalhar(mapa: HTMLElement) {
  const quadro = mapa.querySelector<HTMLElement>('.mapa__quadro');
  const area = mapa.querySelector<HTMLElement>('.mapa__rolagem');
  if (!quadro || !area) return;
  const q = quadro.getBoundingClientRect();
  const k = escalaDe(quadro);
  const visivel = area.getBoundingClientRect();
  const meio = { x: (visivel.left + visivel.width / 2 - q.left) / k, y: q.height / k / 2 - 24 };
  mapa.querySelectorAll<SVGGElement>('[data-ponto]').forEach((ponto, i) => {
    const bola = ponto.querySelector('.mapa__bola')!.getBoundingClientRect();
    const dx = meio.x - (bola.left + bola.width / 2 - q.left) / k;
    const dy = meio.y - (bola.top + bola.height / 2 - q.top) / k;
    ponto.animate(
      [
        { transform: `translate(${dx}px, ${dy}px)`, opacity: 0 },
        { opacity: 1, offset: 0.25 },
        { transform: 'translate(0px, 0px)', opacity: 1 },
      ],
      { duration: 1100, delay: i * 55, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' },
    );
  });
  mapa.querySelector('.mapa__ligacoes')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 850, fill: 'backwards' });
  mapa.classList.remove('mapa--espera');
}

// Na home do computador a cena (scripts/cena.ts) manda: "mapa:entrar" quando o zoom chega aos projetos, "mapa:sair" ao
// voltar para cima e "mapa:liberar" quando a cena desliga. Sem ela, o mapa se espalha ao aparecer na tela (IntersectionObserver).
let cenaMandou: 'entrar' | 'sair' | null = null;
const todosOsMapas = () => [...document.querySelectorAll<HTMLElement>('[data-mapa]')];
document.addEventListener('mapa:entrar', () => {
  cenaMandou = 'entrar';
  for (const mapa of todosOsMapas()) if (mapa.classList.contains('mapa--espera')) espalhar(mapa);
});
document.addEventListener('mapa:sair', () => {
  cenaMandou = 'sair';
  if (movimento.matches) for (const mapa of todosOsMapas()) mapa.classList.add('mapa--espera');
});
document.addEventListener('mapa:medir', () => todosOsMapas().forEach(ladoDosResumos)); // a cena mudou a escala da seção
document.addEventListener('mapa:liberar', () => {
  cenaMandou = null;
  for (const mapa of todosOsMapas()) mapa.classList.remove('mapa--espera');
});

function preparar() {
  olho?.disconnect();
  tamanho?.disconnect();
  tamanho = new ResizeObserver((entradas) => entradas.forEach((e) => ladoDosResumos(e.target as HTMLElement)));
  olho = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        if (document.documentElement.hasAttribute('data-cena')) continue; // com a cena, quem decide é ela
        olho?.unobserve(e.target);
        espalhar(e.target.closest<HTMLElement>('[data-mapa]')!);
      }
    },
    { threshold: 0.45 },
  );
  for (const mapa of document.querySelectorAll<HTMLElement>('[data-mapa]')) {
    if (movimento.matches) {
      mapa.classList.add('mapa--espera');
      olho.observe(mapa.querySelector('.mapa__rolagem')!);
      if (cenaMandou === 'entrar') espalhar(mapa); // a cena chegou antes deste script: já é hora
    }
    mapa.dataset.pronta = '1'; // o script chegou: a trava do CSS não é mais necessária
    tamanho?.observe(mapa);

    const quadro = mapa.querySelector<HTMLElement>('.mapa__quadro');
    const luz = mapa.querySelector<HTMLElement>('[data-luz]');
    if (!quadro || !luz || quadro.dataset.ouvindo) continue;
    quadro.dataset.ouvindo = '1';
    quadro.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = quadro.getBoundingClientRect();
        const k = escalaDe(quadro);
        luz.style.setProperty('--mx', `${(e.clientX - r.left) / k}px`);
        luz.style.setProperty('--my', `${(e.clientY - r.top) / k}px`);
        quadro.classList.add('mapa--cursor');
      },
      { passive: true },
    );
    quadro.addEventListener('pointerleave', () => quadro.classList.remove('mapa--cursor'), { passive: true });
  }
}

document.addEventListener('astro:page-load', preparar);
document.addEventListener('astro:before-swap', () => {
  olho?.disconnect();
  tamanho?.disconnect();
});
