// No celular e no tablet (abaixo de 1024 px) a linha dos projetos se desenha de cima para baixo conforme a rolagem,
// com suavidade, até ficar inteira como no modelo; cada ponto e nome aparece quando a linha chega nele. Rolar para
// cima desfaz. O desenho é revelado por uma máscara do SVG (um retângulo que cresce): nada muda de lugar.
// Sem JavaScript, com movimento reduzido ou economia de dados, a linha vem pronta. Nome ainda não desenhado continua
// no teclado e no leitor de tela (só fica transparente; com foco, aparece na hora).
import { qualidadeGuardada } from './qualidade';
import { adicionar, remover } from './ticker';

const condicao = matchMedia('(max-width: 1023px) and (prefers-reduced-motion: no-preference)');
const economiaDeDados = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
const ALTURA_NA_TELA = 0.82; // a ponta da linha anda nesta altura da tela (0 = topo)
const SUAVIDADE = 0.065; // fração do caminho percorrida por quadro a 60 fps (menor = mais lento)

interface Desenho {
  svg: SVGSVGElement;
  retangulo: SVGRectElement;
  itens: HTMLElement[];
  altura: number;
  atual: number;
}

let desenhos: Desenho[] = [];
let ligado = false;

function quadro(_tempo: number, delta: number) {
  const fim = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  const fator = 1 - Math.pow(1 - SUAVIDADE, delta / (1000 / 60));
  let pendente = false;
  for (const d of desenhos) {
    const r = d.svg.getBoundingClientRect();
    if (!r.height) continue; // vista escondida pelo filtro
    const alvo = fim ? d.altura : Math.min(d.altura, Math.max(0, window.innerHeight * ALTURA_NA_TELA - r.top));
    if (Math.abs(alvo - d.atual) < 0.4) {
      if (d.atual === alvo) continue;
      d.atual = alvo;
    } else {
      d.atual += (alvo - d.atual) * fator;
      pendente = true;
    }
    d.retangulo.setAttribute('height', d.atual.toFixed(1));
    for (const item of d.itens) {
      const ponto = item.getBoundingClientRect().top - r.top + 18; // o ponto fica a 18 px do topo da linha da lista
      item.classList.toggle('no-v--desenhada', ponto <= d.atual + 2);
    }
  }
  // tudo no lugar: o laço desliga até a próxima rolagem (nada de medir a página à toa)
  if (!pendente) parar();
}

function parar() {
  if (ligado) remover(quadro);
  ligado = false;
}

function acordar() {
  if (ligado || !desenhos.length) return;
  ligado = true;
  adicionar(quadro);
}

function desligar() {
  parar();
  for (const d of desenhos) {
    d.retangulo.setAttribute('height', String(d.altura));
    d.svg.closest('.curva')?.classList.remove('curva--desenhando');
  }
  desenhos = [];
}

function ligar() {
  desligar();
  const anima = condicao.matches && !economiaDeDados() && qualidadeGuardada() !== 'estatica';
  for (const curva of document.querySelectorAll<HTMLElement>('[data-projetos] .curva')) {
    curva.dataset.pronta = '1'; // o script chegou: a trava do CSS não é mais necessária
    const svg = curva.querySelector<SVGSVGElement>('.curva__linha-vertical');
    const retangulo = svg?.querySelector<SVGRectElement>('[data-revela]');
    if (!anima || !svg || !retangulo) continue;
    desenhos.push({ svg, retangulo, itens: [...curva.querySelectorAll<HTMLElement>('.no-v')], altura: Number(svg.getAttribute('height')), atual: 0 });
    retangulo.setAttribute('height', '0');
    curva.classList.add('curva--desenhando');
  }
  acordar();
}

for (const tipo of ['scroll', 'resize']) window.addEventListener(tipo, acordar, { passive: true });
// o filtro troca o desenho que está na tela
document.addEventListener('click', (e) => (e.target as Element).closest?.('[data-filtro]') && requestAnimationFrame(acordar));
document.addEventListener('astro:page-load', ligar);
document.addEventListener('astro:before-swap', desligar);
condicao.addEventListener('change', ligar);
