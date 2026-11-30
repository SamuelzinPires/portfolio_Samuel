// Contas da malha de pontos (sem navegador e sem Three.js, para poderem ser testadas com `npm test`).
// A grade repete a do fundo em CSS (.malha), para a troca CSS → WebGL não dar salto.

/** Teto de pontos por nível de qualidade (Fluxo-Estados, seção 5). */
export const TETO = { completa: 3000, leve: 600 } as const;
export type Nivel = keyof typeof TETO;

/** Degraus de cor da malha, do mais apagado ao mais aceso (os mesmos do shader). */
export const COR = { longe: 0, fraco: 1, azul: 2, claro: 3, verde: 4 } as const;

/** Cor de um ponto pela distância ao centro aceso: limites em px para verde, azul claro, azul e azul fraco. */
export function corPorDistancia(d: number, [verde, claro, azul, fraco]: readonly number[]): number {
  return d <= verde ? COR.verde : d <= claro ? COR.claro : d <= azul ? COR.azul : d <= fraco ? COR.fraco : COR.longe;
}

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
  total: number;
}

/**
 * A grade que cobre uma área de `largura` × `altura`. `origem` é o canto de uma outra área (a caixa da malha na A2)
 * com a qual os pontos precisam coincidir: na cena de rolagem a grade começa na tela inteira, alinhada à caixa.
 */
export function montarGrade(largura: number, altura: number, passo: number, origem: readonly [number, number] = [0, 0]): Grade {
  const inicio = (o: number) => ((((o + passo / 2) % passo) + passo) % passo);
  const eixo = (tamanho: number, o: number) => {
    const posicoes: number[] = [];
    for (let v = inicio(o); v <= tamanho + 1.5; v += passo) posicoes.push(v);
    return posicoes;
  };
  const xs = largura > 0 ? eixo(largura, origem[0]) : [];
  const ys = altura > 0 ? eixo(altura, origem[1]) : [];
  const total = xs.length * ys.length;
  const posicoes = new Float32Array(total * 3);
  let i = 0;
  for (const y of ys) for (const x of xs) posicoes.set([x, y, 0], i++ * 3);
  return { posicoes, total };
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
