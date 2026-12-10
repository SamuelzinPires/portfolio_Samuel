// Contas do zoom do computador depois do "SELECT * FROM projetos;" (usadas por src/scripts/cena.ts): o anel do ponto
// "projetos" cresce até encher a tela, a tela fica escura e a seção de projetos aparece no lugar, presa na tela
// (position: sticky, em componentes.css), com os pontos do mapa se espalhando do centro. Tudo é função da rolagem
// `s` (= scrollY / altura da janela), então rolar para cima desfaz.
import { limitar, trecho } from './cena.ts'; // com a extensão: o teste (Node) importa este arquivo direto

/** O anel cresce de `de` a `ate`; o resto da cena (grade, SELECT) já some entre 1,6 e 2 (MARCOS em cena.ts). */
export const ZOOM = { de: 1.6, ate: 2.1 } as const;
/** A seção de projetos aparece (opacidade e título com zoom). */
export const REVELA = { de: 2.05, ate: 2.4 } as const;
/** Cruzando este valor os pontos do mapa se espalham; só voltam a esperar abaixo de QUANDO_REARMA (evita piscar na fronteira). */
export const QUANDO_ESPALHA = 2.2;
export const QUANDO_REARMA = 2.0;
/** A partir daqui a seção recebe mouse e teclado. */
export const INTERATIVO_EM = 2.4;
/** Onde "role ↓" e a caixa do Z1 param: a seção já está pronta. */
export const ALVO_DO_ROLAR = 2.5;
/** A tela (palco) fica presa até aqui. Altura do trilho = FIM_DA_CENA × 100svh. */
export const FIM_DA_CENA = 2.6;
/** A posição de rolagem usada pela cena é limitada a este valor (depois dele nada mais muda). */
export const LIMITE_DE_S = FIM_DA_CENA + 0.1;

/** 0 → 1 enquanto o anel cresce. */
export const zoomDoAnel = (s: number) => trecho(s, ZOOM.de, ZOOM.ate);

/** 0 → 1 enquanto a seção de projetos aparece. */
export const revelaProjetos = (s: number) => trecho(s, REVELA.de, REVELA.ate);

export const projetosInterativos = (s: number) => s >= INTERATIVO_EM;

/** Os pontos já foram espalhados? Com histerese: espalha ao passar de QUANDO_ESPALHA e só rearma abaixo de QUANDO_REARMA. */
export function espalhado(s: number, atual: boolean): boolean {
  if (s >= QUANDO_ESPALHA) return true;
  if (s < QUANDO_REARMA) return false;
  return atual;
}

/** Raio que o anel precisa ter para cobrir um palco de `largura` × `altura` a partir de `centro` (o canto mais distante + folga). */
export function raioParaCobrir(centro: readonly [number, number], largura: number, altura: number, folga = 60): number {
  const [x, y] = centro;
  return folga + Math.max(Math.hypot(x, y), Math.hypot(largura - x, y), Math.hypot(x, altura - y), Math.hypot(largura - x, altura - y));
}

/** Escala mínima para encolher a seção de projetos e fazê-la caber presa na tela; abaixo disso o texto ficaria pequeno demais. */
export const ESCALA_MINIMA = 0.78;

/** Escala (≤ 1) que faz uma seção de `altura` px caber em `disponivel` px; 1 se já cabe ou se ficaria menor que ESCALA_MINIMA. */
export function escalaParaCaber(disponivel: number, altura: number): number {
  if (!(altura > 0) || !(disponivel > 0) || disponivel >= altura) return 1;
  const k = disponivel / altura;
  return k < ESCALA_MINIMA ? 1 : k;
}

/** Altura do trilho (o espaço de rolagem da cena) em svh. */
export const TRILHO_SVH = Math.round(FIM_DA_CENA * 100);

/** `s` da cena para uma posição de rolagem (px) e altura de janela. */
export const posicaoDaCena = (scrollY: number, alturaDaJanela: number) => limitar(scrollY / alturaDaJanela, 0, LIMITE_DE_S);
