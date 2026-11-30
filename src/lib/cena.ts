// Contas da cena de rolagem (Z1 raio de proximidade → Z2 mergulho), sem navegador: testadas com `npm test`.
// A cena é uma função da posição da rolagem: `s` conta quantas telas já rolaram (0 a 2). Rolar para cima desfaz.
// Medidas tiradas do Paper (Z1 e Z2, quadro de 1440 × 900).

/** Marcos em telas de rolagem (Fluxo-Estados, seção 1). */
export const MARCOS = { chegaZ1: 0.4, saiZ1: 0.8, chegaZ2: 1.6, fim: 2 } as const;

/** Passo da grade em px: o da A2 (CSS) cresce até o do Z1 e depois até o do Z2. */
export const PASSO_Z1 = 30;
export const PASSO_Z2 = 90;

/** Até que distância do ponto "projetos" (px na tela) vale cada cor: verde, azul claro, azul, azul fraco. */
export const LIMITES_Z1 = [72, 118, 182, 242] as const;
export const LIMITES_Z2 = [135, 212, 285, 392] as const;

/** Raio de cada ponto em px, por cor: cinza, azul fraco, azul, azul claro, verde. */
export const RAIOS_Z1 = [2, 2.5, 3, 3.5, 4] as const;
export const RAIOS_Z2 = [4.5, 5, 6, 7.5, 8] as const;

export const limitar = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));
export const misturar = (a: number, b: number, t: number) => a + (b - a) * t;

/** 0 antes de `de`, 1 depois de `ate`, com saída e chegada suaves no meio. */
export function trecho(s: number, de: number, ate: number): number {
  const t = limitar((s - de) / (ate - de));
  return t * t * (3 - 2 * t);
}

export interface Etapa {
  /** A2 → Z1: o texto sai e a malha toma a tela. */
  abrir: number;
  /** Z1 → Z2: o mergulho. */
  mergulho: number;
  /** Fim: os pontos somem antes de os projetos chegarem. */
  sumir: number;
}

export const etapa = (s: number): Etapa => ({
  abrir: trecho(s, 0, MARCOS.chegaZ1),
  mergulho: trecho(s, MARCOS.saiZ1, MARCOS.chegaZ2),
  sumir: trecho(s, MARCOS.chegaZ2, MARCOS.fim),
});

/** Quantas vezes a grade da A2 está ampliada: 1 na A2, 30/passo no Z1, 90/passo no Z2. */
export function ampliacao(s: number, passoA2: number): number {
  const { abrir, mergulho } = etapa(s);
  return misturar(misturar(1, PASSO_Z1 / passoA2, abrir), PASSO_Z2 / passoA2, mergulho);
}

/** Interpola listas do mesmo tamanho: A2 → Z1 (abrir) → Z2 (mergulho). */
export function entreTelas(a2: readonly number[], z1: readonly number[], z2: readonly number[], s: number): number[] {
  const { abrir, mergulho } = etapa(s);
  return a2.map((v, i) => misturar(misturar(v, z1[i], abrir), z2[i], mergulho));
}
