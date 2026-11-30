// Contas da malha de pontos (sem navegador e sem Three.js, para poderem ser testadas com `npm test`).
// A grade repete a do fundo em CSS (.malha), para a troca CSS → WebGL não dar salto.

/** Teto de pontos por nível de qualidade (Fluxo-Estados, seção 5). */
export const TETO = { completa: 3000, leve: 600 } as const;
export type Nivel = keyof typeof TETO;

/** Cor de cada ponto parado: os mesmos degraus do shader. */
export const COR = { longe: 0, azul: 1, claro: 2, verde: 3 } as const;

/** Quantos pontos cabem num eixo: o primeiro fica a meio passo da borda, como no CSS. */
export function pontosNoEixo(tamanho: number, passo: number): number {
  const folga = 1.5; // um ponto quase na borda ainda aparece
  return tamanho > 0 ? Math.max(0, Math.floor((tamanho + folga - passo / 2) / passo) + 1) : 0;
}

/** O menor passo (a partir do desejado) que respeita o teto de pontos. */
export function passoDaGrade(largura: number, altura: number, passoBase: number, teto: number): number {
  let passo = passoBase;
  while (pontosNoEixo(largura, passo) * pontosNoEixo(altura, passo) > teto) passo += 1;
  return passo;
}

/** O ponto da grade mais perto do meio do eixo: o anel central fica em cima de um ponto, como no print. */
export function meioDaGrade(tamanho: number, passo: number): number {
  return passo / 2 + Math.max(0, Math.round((tamanho / 2 - passo / 2) / passo)) * passo;
}

export interface Grade {
  /** x, y, 0 de cada ponto, em px a partir do canto de cima à esquerda. */
  posicoes: Float32Array;
  /** COR de cada ponto parado. */
  cores: Float32Array;
  total: number;
}

export function montarGrade(largura: number, altura: number, passo: number, raioClaro: number, raioVerde: number): Grade {
  const colunas = pontosNoEixo(largura, passo);
  const linhas = pontosNoEixo(altura, passo);
  const total = colunas * linhas;
  const posicoes = new Float32Array(total * 3);
  const cores = new Float32Array(total);
  let i = 0;
  for (let linha = 0; linha < linhas; linha++) {
    for (let coluna = 0; coluna < colunas; coluna++) {
      const x = passo / 2 + coluna * passo;
      const y = passo / 2 + linha * passo;
      posicoes.set([x, y, 0], i * 3);
      const distancia = Math.hypot(x - largura / 2, y - altura / 2);
      cores[i] = distancia <= raioVerde ? COR.verde : distancia <= raioClaro ? COR.claro : COR.longe;
      i++;
    }
  }
  return { posicoes, cores, total };
}

/** "26px" → 26 · "9.5rem" → 152 (os tamanhos da malha vêm das variáveis do CSS, fonte única). */
export function emPx(valor: string, raiz = 16): number {
  const numero = parseFloat(valor);
  if (!Number.isFinite(numero)) return 0;
  return valor.trim().endsWith('rem') ? numero * raiz : numero;
}

/** "#58A6FF" → [0.345, 0.651, 1]. Sem conversão de espaço de cor: o shader devolve o mesmo tom do CSS. */
export function corHex(hex: string): [number, number, number] {
  const n = parseInt(hex.trim().replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
