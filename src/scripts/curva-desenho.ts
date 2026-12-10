// No celular e no tablet (abaixo de 1024 px) a linha dos projetos se desenha de cima para baixo conforme a rolagem,
// com suavidade, até ficar inteira como no modelo; cada ponto e nome aparece quando a linha chega nele. Rolar para
// cima desfaz. O desenho é revelado por uma máscara do SVG (um retângulo que cresce): nada muda de lugar.
// Sem JavaScript, com movimento reduzido ou economia de dados, a linha vem pronta. Nome ainda não desenhado continua
// no teclado e no leitor de tela (só fica transparente; com foco, aparece na hora).
import { alvoDaLinha, pontoJaDesenhado } from '../lib/curva';
import { qualidadeGuardada } from './qualidade';
import { adicionar, remover } from './ticker';

const condicao = matchMedia('(max-width: 1023px) and (prefers-reduced-motion: no-preference)');
const economiaDeDados = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
const SUAVIDADE = 0.065; // fração do caminho percorrida por quadro a 60 fps (menor = mais lento)

interface Desenho {
  svg: SVGSVGElement;
  retangulo: SVGRectElement;
  itens: HTMLElement[];
  altura: number;
  atual: number;
  // medidas guardadas: onde o desenho está na página e a que distância do topo dele cada ponto fica
  topoNaPagina: number;
  visivel: boolean;
  topos: number[];
}

let desenhos: Desenho[] = [];
let ligado = false;
let medidasVelhas = true;
const olhoDaPagina = new ResizeObserver(() => {
  medidasVelhas = true;
  acordar();
});

/** Mede o layout uma vez (e de novo só quando o tamanho da página ou o filtro mudam). Ler o layout a cada quadro, logo
    depois de a cena escrever, forçava o navegador a recalcular tudo: era a travadinha ao rolar e ao abrir um projeto. */
function medir() {
  medidasVelhas = false;
  for (const d of desenhos) {
    const r = d.svg.getBoundingClientRect();
    d.visivel = r.height > 0; // vista escondida pelo filtro
    d.topoNaPagina = r.top + window.scrollY;
    d.topos = d.visivel ? d.itens.map((item) => item.getBoundingClientRect().top - r.top + 18) : []; // o ponto fica a 18 px do topo da linha da lista
  }
}

function quadro(_tempo: number, delta: number) {
  if (medidasVelhas) medir();
  const fim = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  const fator = 1 - Math.pow(1 - SUAVIDADE, delta / (1000 / 60));
  let pendente = false;
  for (const d of desenhos) {
    if (!d.visivel) continue;
    const topo = d.topoNaPagina - window.scrollY;
    const alvo = alvoDaLinha(topo, window.innerHeight, d.altura, fim);
    if (Math.abs(alvo - d.atual) < 0.4) {
      if (d.atual === alvo) continue;
      d.atual = alvo;
    } else {
      d.atual += (alvo - d.atual) * fator;
      pendente = true;
    }
    d.retangulo.setAttribute('height', d.atual.toFixed(1));
    d.itens.forEach((item, j) => item.classList.toggle('no-v--desenhada', pontoJaDesenhado(d.topos[j], d.atual)));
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
    desenhos.push({ svg, retangulo, itens: [...curva.querySelectorAll<HTMLElement>('.no-v')], altura: Number(svg.getAttribute('height')), atual: 0, topoNaPagina: 0, visivel: true, topos: [] });
    retangulo.setAttribute('height', '0');
    curva.classList.add('curva--desenhando');
  }
  medidasVelhas = true;
  olhoDaPagina.disconnect(); // a navegação troca o <body>: observa o novo
  olhoDaPagina.observe(document.body);
  acordar();
}

for (const tipo of ['scroll', 'resize']) window.addEventListener(tipo, acordar, { passive: true });
window.addEventListener('resize', () => (medidasVelhas = true), { passive: true });
// algo acima da curva mudou de altura (fonte, imagem): as medidas guardadas envelheceram

// o filtro troca o desenho que está na tela
document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest?.('[data-filtro]')) return;
  medidasVelhas = true;
  requestAnimationFrame(acordar);
});
document.addEventListener('astro:page-load', ligar);
document.addEventListener('astro:before-swap', desligar);
condicao.addEventListener('change', ligar);
