// Contas do grafo de dados da home (sem navegador, para poderem ser testadas com `npm test`).
// O grafo é o desenho da direita da A2: o nó "projetos" no meio e, em volta, um nó por projeto com o nome por fora.
// Os nós ficam sempre em cruzamentos da grade de pontos (a mesma da malha): ao rolar, a grade aparece por baixo e
// cada nó vira um ponto dela, sem salto. No mergulho os projetos se reúnem em volta do ponto "projetos" e entram nele, um a um, na sua hora.
import { limitar, MARCOS, trecho } from './cena.ts'; // com a extensão: o teste (Node) importa este arquivo direto
import { meioDaGrade } from './malha.ts';

/** O que o grafo precisa de cada projeto. */
export interface ProjetoDoGrafo {
  slug: string;
  nome: string;
  /** Início do projeto, em ms (define a ordem de chegada ao centro). */
  inicio: number;
  /** 1 a 4: os destaques entram primeiro quando há mais de 8 projetos. */
  destaque?: number;
}

export const MAX_NOS = 8;

/** Os projetos que viram nó (até `max`, em ordem cronológica) e quantos ficaram de fora (o nó "+N"). */
export function escolherNos<T extends ProjetoDoGrafo>(projetos: readonly T[], max = MAX_NOS): { nos: T[]; resto: number } {
  const porPrioridade = [...projetos].sort(
    (a, b) => (a.destaque ?? 99) - (b.destaque ?? 99) || b.inicio - a.inicio || a.slug.localeCompare(b.slug),
  );
  const nos = porPrioridade.slice(0, max).sort((a, b) => a.inicio - b.inicio || a.slug.localeCompare(b.slug));
  return { nos, resto: projetos.length - nos.length };
}

// ── Layout ──────────────────────────────────────────────────────────────────

/** Medidas em px do desenho (a fonte dos rótulos é a de 11 px do site, em mono). */
export const RAIO_NO = 7;
export const RAIO_CENTRO = 14;
export const LARGURA_CARACTERE = 6.6;
export const FOLGA_ROTULO = 7;
const MARGEM = 10;

/** Posições dos nós em volta do centro, no sentido horário a partir do alto à esquerda: fração do espaço livre e lado do nome. */
const POSICOES: readonly { ux: number; uy: number; lado: 'esq' | 'dir' }[] = [
  { ux: -0.45, uy: -0.62, lado: 'esq' },
  { ux: 0.08, uy: -0.82, lado: 'dir' },
  { ux: 0.55, uy: -0.5, lado: 'dir' },
  { ux: 1, uy: 0.08, lado: 'dir' },
  { ux: 0.55, uy: 0.68, lado: 'dir' },
  { ux: -0.12, uy: 0.9, lado: 'dir' },
  { ux: -0.62, uy: 0.42, lado: 'esq' },
  { ux: -1, uy: -0.2, lado: 'esq' },
];
/** O nó "+N" fica à parte, no canto de baixo à esquerda. */
const POSICAO_MAIS = { ux: -0.55, uy: 0.92, lado: 'esq' } as const;

export interface Caixa {
  largura: number;
  altura: number;
  /** Passo da grade em px (26 na A2 do computador). */
  passo: number;
}

export interface NoPosto {
  /** Centro do nó, em px a partir do canto da caixa. */
  x: number;
  y: number;
  lado: 'esq' | 'dir';
  /** Largura do nome em px. */
  larguraRotulo: number;
}

export interface Layout {
  centro: { x: number; y: number };
  nos: NoPosto[];
  /** O nó "+N", se houver. */
  mais?: NoPosto;
}

/** O nome "projetos" fica centralizado logo abaixo do nó central (negrito de 12 px). */
export const ROTULO_CENTRO = { dy: 34, largura: 62, altura: 16 } as const;

/** Caixas de referência dos desenhos feitos no build: a da A2 em 1440 px e a do celular (a figura se ajusta à largura da tela). */
export const CAIXA_ESTATICA = { largura: 520, altura: 560, passo: 26 } as const;
export const CAIXA_MOVEL = { largura: 340, altura: 620, passo: 26 } as const;

export const larguraDoRotulo = (texto: string) => texto.length * LARGURA_CARACTERE;

/** Os nomes (e o rótulo "+N") podem ficar de fora do desenho em caixa estreita; o teste varre as larguras do site. */
export function layoutGrafo(nomes: readonly string[], temMais: boolean, textoMais: string, caixa: Caixa): Layout {
  const { largura, altura, passo } = caixa;
  const cx = meioDaGrade(largura, passo);
  const cy = meioDaGrade(altura, passo);
  const meio = passo / 2;
  const encaixar = (valor: number) => meio + Math.round((valor - meio) / passo) * passo;
  const limiteY = Math.min(cy, altura - cy) - MARGEM - RAIO_NO;

  const colocar = (p: { ux: number; uy: number; lado: 'esq' | 'dir' }, texto: string): NoPosto => {
    const rotulo = larguraDoRotulo(texto);
    const ocupa = RAIO_NO + FOLGA_ROTULO + rotulo;
    const direita = largura - MARGEM - (p.lado === 'dir' ? ocupa : RAIO_NO);
    const esquerda = MARGEM + (p.lado === 'esq' ? ocupa : RAIO_NO);
    let x = p.ux >= 0 ? cx + p.ux * (direita - cx) : cx + p.ux * (cx - esquerda);
    let y = cy + p.uy * limiteY;
    x = encaixar(x);
    y = encaixar(y);
    // o arredondamento para a grade nunca pode empurrar o nó (ou o nome) para fora
    while (x > direita && x - passo >= meio) x -= passo;
    while (x < esquerda) x += passo;
    while (y > cy + limiteY && y - passo >= meio) y -= passo;
    while (y < cy - limiteY) y += passo;
    return { x, y, lado: p.lado, larguraRotulo: rotulo };
  };

  const nos = nomes.slice(0, POSICOES.length).map((nome, i) => colocar(POSICOES[espalhar(i, Math.min(nomes.length, POSICOES.length))], nome));
  return { centro: { x: cx, y: cy }, nos, mais: temMais ? colocar(POSICAO_MAIS, textoMais) : undefined };
}

/** Com menos de 8 nós, usa posições espalhadas (não as 3 primeiras coladas): 0, 8/n, 2·8/n… */
export function espalhar(i: number, n: number): number {
  return Math.floor((i * POSICOES.length) / Math.max(1, n));
}

export interface Aresta {
  /** Índice do nó de origem; -1 é o nó central. */
  de: number;
  para: number;
  /** Linha de "dado correndo" (nó em destaque) ou só estrutura. */
  fluxo: boolean;
}

/** Do centro a cada nó (`fluxo` nos destaques) e de cada nó ao vizinho do anel. O nó "+N" (índice `n`) só liga ao centro. */
export function arestas(destaques: readonly boolean[], temMais: boolean): Aresta[] {
  const n = destaques.length;
  const lista: Aresta[] = destaques.map((d, i) => ({ de: -1, para: i, fluxo: d }));
  if (n >= 3) for (let i = 0; i < n; i++) lista.push({ de: i, para: (i + 1) % n, fluxo: false });
  else if (n === 2) lista.push({ de: 0, para: 1, fluxo: false });
  if (temMais) lista.push({ de: -1, para: n, fluxo: false });
  return lista;
}

// ── Chegada ao nó central (mergulho) ────────────────────────────────────────

/**
 * Os pontos se reúnem em volta do ponto "projetos" junto com a ida dele ao meio da tela (a janela do `abrir`, 0 a `chegaZ1`),
 * ficam parados ali e só depois entram nele, um a um (`JANELA`).
 */
export const REUNIAO = { inicio: 0.02, fim: MARCOS.chegaZ1 } as const;
/** O quanto as viagens de reunião se escalonam: o mais antigo sai primeiro e o mais novo chega por último (ambos dentro de `REUNIAO`). */
const ESCALONA_REUNIAO = 0.08;
/** Janela da rolagem (em telas) em que os projetos entram no centro: dentro do mergulho, antes de os pontos sumirem. */
export const JANELA = { inicio: 1.0, fim: 1.55 } as const;
const DURACAO_MAX = 0.3;
const DURACOES = [0.22, 0.3, 0.25, 0.28] as const;

export interface Janela {
  inicio: number;
  fim: number;
}

/**
 * Início e fim da viagem do nó `i` (0 = o mais antigo, que chega primeiro) entre `total` nós. As viagens se sobrepõem.
 * `janela` é o trecho da rolagem em que todos chegam; as durações se ajustam à largura dele (o do celular é outro).
 */
export function janelaDoNo(i: number, total: number, janela: Janela = JANELA): [number, number] {
  const escala = (janela.fim - janela.inicio) / (JANELA.fim - JANELA.inicio);
  const passo = total > 1 ? (janela.fim - janela.inicio - DURACAO_MAX * escala) / (total - 1) : 0;
  const inicio = janela.inicio + i * passo;
  return [inicio, inicio + DURACOES[i % DURACOES.length] * escala];
}

/** 0 → 1: quanto do caminho até o centro o nó `i` já fez com a rolagem em `s`. Função pura: rolar para cima desfaz. */
export function chegada(s: number, i: number, total: number, janela: Janela = JANELA): number {
  const [de, ate] = janelaDoNo(i, total, janela);
  return trecho(s, de, ate);
}

/** 0 → 1: quanto os pontos já se reuniram em volta do ponto "projetos" com a rolagem em `s` (a janela do grupo). */
export const reuniao = (s: number) => trecho(s, REUNIAO.inicio, REUNIAO.fim);

/**
 * 0 → 1: quanto o nó `i` (0 = o mais antigo) já foi à sua vaga em volta do ponto "projetos". Cada nó tem a sua janela, um pouco
 * deslocada (as viagens se sobrepõem, para o movimento parecer natural), e todos terminam até `REUNIAO.fim`, quando o ponto
 * chega ao meio da tela.
 */
export function reuniaoDoNo(s: number, i: number, total: number): number {
  const f = total > 1 ? i / (total - 1) : 0;
  return trecho(s, REUNIAO.inicio + ESCALONA_REUNIAO * f, REUNIAO.fim - ESCALONA_REUNIAO * (1 - f));
}

/** Onde o nó está na tela, sem viagem: a grade ampliada em volta do foco (o ponto "projetos"). */
export function posicaoNaTela(no: readonly [number, number], foco: readonly [number, number], zoom: number): [number, number] {
  return [foco[0] + (no[0] - foco[0]) * zoom, foco[1] + (no[1] - foco[1]) * zoom];
}

/**
 * O trajeto do nó em duas fases contínuas: da grade até a sua posição de espera (`reuniu`, 0 a 1) e dali em linha reta até
 * o centro (`entrou`, 0 a 1). Em `entrou = 1` ele está exatamente no centro; em `reuniu = 1` e `entrou = 0`, na espera.
 */
export function trajeto(
  grade: readonly [number, number],
  espera: readonly [number, number],
  centro: readonly [number, number],
  reuniu: number,
  entrou: number,
): [number, number] {
  const x = grade[0] + (espera[0] - grade[0]) * reuniu;
  const y = grade[1] + (espera[1] - grade[1]) * reuniu;
  return [x + (centro[0] - x) * entrou, y + (centro[1] - y) * entrou];
}

// ── Espera: os pontos em volta do ponto "projetos" ─────────────────────────

const RX_ESPERA = 380;
const RY_ESPERA = 280;
const MARGEM_ESPERA = 24;

export interface AreaDeEspera {
  /** Largura do palco e posição do ponto "projetos" no Z2, em px do palco. */
  largura: number;
  centroX: number;
  centroY: number;
  /** Onde começa a caixa do SELECT (px do palco): os pontos esperam acima dela. */
  topoConsulta: number;
}

/** Onde cada um dos `n` pontos espera, em px a partir do ponto "projetos": igualmente espaçados em 360°, o mais antigo no topo, sentido horário. */
export function espera(n: number, area: AreaDeEspera): { x: number; y: number }[] {
  const rx = Math.max(0, Math.min(RX_ESPERA, area.centroX - MARGEM_ESPERA, area.largura - area.centroX - MARGEM_ESPERA));
  const ry = Math.max(0, Math.min(RY_ESPERA, area.centroY - MARGEM_ESPERA, area.topoConsulta - MARGEM_ESPERA - area.centroY));
  return Array.from({ length: n }, (_, i) => {
    const angulo = (2 * Math.PI * i) / Math.max(1, n);
    return { x: rx * Math.sin(angulo), y: -ry * Math.cos(angulo) };
  });
}

export interface Retangulo {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface ParametrosDeAncora {
  /** Canto de cima à esquerda da caixa da malha na A2, em px do palco: os cruzamentos da malha ficam alinhados a ele. */
  origem: readonly [number, number];
  /** Passo da malha na A2, em px. */
  passo: number;
  /** O ponto "projetos" já no meio da tela (Z1), em px do palco, e a ampliação da malha nessa etapa. */
  foco: readonly [number, number];
  zoom: number;
  largura: number;
  topoConsulta: number;
  margem?: number;
  /** Retângulos (em px a partir do ponto "projetos") que os pontos não podem cobrir, como a caixa "projetos · N registros". */
  evitar?: readonly Retangulo[];
}

/**
 * Leva cada vaga de `espera()` ao cruzamento da malha mais perto dela, na malha como ela aparece no Z1
 * (`foco + (cruzamento − foco) × zoom`): assim, quando o ponto chega, ele está em cima de um ponto da malha. O cruzamento
 * precisa estar na tela, acima do SELECT, fora dos retângulos a evitar e longe dos outros pontos. Se nenhum servir (tela
 * minúscula), a vaga fica como veio. Mesma ordem e mesmo tamanho da lista de entrada.
 */
export function ancorarNaMalha(vagas: readonly { x: number; y: number }[], p: ParametrosDeAncora): { x: number; y: number }[] {
  const { origem, passo, foco, zoom, largura, topoConsulta } = p;
  const margem = p.margem ?? MARGEM_ESPERA;
  const folga = RAIO_NO + 4;
  const meio = passo / 2;
  const separacao = passo * zoom * 1.5;
  const evitar = p.evitar ?? [];
  const usados: { x: number; y: number }[] = [];
  const pontoDe = (i: number, j: number) => ({ x: (origem[0] + meio + i * passo - foco[0]) * zoom, y: (origem[1] + meio + j * passo - foco[1]) * zoom });
  const serve = (o: { x: number; y: number }) =>
    foco[0] + o.x >= margem &&
    foco[0] + o.x <= largura - margem &&
    foco[1] + o.y >= margem &&
    foco[1] + o.y <= topoConsulta - margem &&
    !evitar.some((r) => o.x > r.x0 - folga && o.x < r.x1 + folga && o.y > r.y0 - folga && o.y < r.y1 + folga) &&
    usados.every((u) => Math.hypot(u.x - o.x, u.y - o.y) >= separacao);

  return vagas.map((v) => {
    // o cruzamento inteiro mais perto do ideal e os vizinhos (±3), do mais perto ao mais longe
    const i0 = Math.round((foco[0] + v.x / zoom - origem[0] - meio) / passo);
    const j0 = Math.round((foco[1] + v.y / zoom - origem[1] - meio) / passo);
    const candidatos: { x: number; y: number; d: number }[] = [];
    for (let di = -3; di <= 3; di++) {
      for (let dj = -3; dj <= 3; dj++) {
        const o = pontoDe(i0 + di, j0 + dj);
        candidatos.push({ ...o, d: Math.hypot(o.x - v.x, o.y - v.y) });
      }
    }
    candidatos.sort((a, b) => a.d - b.d);
    const escolhido = candidatos.find(serve);
    const final = escolhido ? { x: escolhido.x, y: escolhido.y } : { x: v.x, y: v.y };
    usados.push(final);
    return final;
  });
}

/** O nó se apaga nos últimos 15% da viagem, ao entrar no centro. */
export const brilhoDoNo = (p: number) => 1 - trecho(p, 0.85, 1);

/** Pulso do nó central (0 a 1): um por chegada, logo depois que o nó entra. */
export function pulsoCentral(s: number, total: number, janela: Janela = JANELA): number {
  const largura = 0.1 * ((janela.fim - janela.inicio) / (JANELA.fim - JANELA.inicio));
  let maior = 0;
  for (let i = 0; i < total; i++) {
    const t = (s - janelaDoNo(i, total, janela)[1]) / largura;
    if (t > 0 && t < 1) maior = Math.max(maior, Math.sin(Math.PI * t));
  }
  return maior;
}

/** Quantos registros já chegaram: cada nó vale 1 e o nó "+N" (o último) vale o `resto`. */
export function registrosChegados(s: number, nos: number, resto: number): number {
  const total = nos + (resto > 0 ? 1 : 0);
  let soma = 0;
  for (let i = 0; i < total; i++) if (chegada(s, i, total) >= 1) soma += i < nos ? 1 : resto;
  return soma;
}

// ── Mouse ───────────────────────────────────────────────────────────────────

export const RAIO_REPULSAO = 90;
export const FORCA_REPULSAO = 16;

/** Quanto o nó se afasta do cursor (px): zero longe, empurra para fora de perto, com a curva do seno do shader. */
export function repulsao(no: readonly [number, number], cursor: readonly [number, number]): [number, number] {
  const dx = no[0] - cursor[0];
  const dy = no[1] - cursor[1];
  const d = Math.hypot(dx, dy);
  if (d >= RAIO_REPULSAO || d < 1e-6) return [0, 0];
  const forca = FORCA_REPULSAO * Math.sin(((1 - d / RAIO_REPULSAO) * Math.PI) / 2);
  return [(dx / d) * forca, (dy / d) * forca];
}

/** Linhas e nomes: inteiros na A2 e apagados na primeira metade da abertura (`abrir` de 0 a 0,5). */
export const visibilidadeDasLinhas = (abrir: number) => limitar(1 - abrir / 0.5);

// ── Celular: a cena de rolagem (src/scripts/cena-movel.ts) ──────────────────

/** A rolagem da cena do celular vai de `p = 0` a `p = 1`. Os projetos entram no centro entre estes dois pontos. */
export const JANELA_MOVEL: Janela = { inicio: 0.12, fim: 0.6 };

export interface EtapaMovel {
  /** Linhas e nomes se apagam (0 a 1) antes de os projetos andarem. */
  apagar: number;
  /** O anel do centro cresce até encher a tela (0 a 1). */
  zoom: number;
  /** A consulta `SELECT` aparece e é digitada (0 a 1). */
  consulta: number;
  /** O aviso "role ↓" some assim que a pessoa começa a rolar (1 a 0). */
  dica: number;
}

export const etapaMovel = (p: number): EtapaMovel => ({
  apagar: trecho(p, 0.03, 0.15),
  zoom: trecho(p, 0.5, 0.86),
  consulta: trecho(p, 0.8, 0.96),
  dica: 1 - trecho(p, 0.02, 0.1),
});

/** Raio do anel central (px do desenho): cresce devagar e depois acelera até `alvo`, que cobre a tela inteira. */
export const raioDoAnel = (zoom: number, base: number, alvo: number) => base + (alvo - base) * zoom * zoom;

/** A grade de fundo se aproxima junto com o anel (escala de 1 a `1 + ganho`). */
export const escalaDoFundo = (zoom: number, ganho = 2.4) => 1 + ganho * zoom;

/** O texto da consulta digitado até a fração `t` (0 a 1). */
export const textoDigitado = (texto: string, t: number) => texto.slice(0, Math.round(limitar(t) * texto.length));

