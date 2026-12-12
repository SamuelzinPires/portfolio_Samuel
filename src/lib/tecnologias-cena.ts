// Contas da cena "pontos viram cartões" (home, computador), sem navegador: testadas com `npm test`.
// A cena é uma função da rolagem: `p` vai de 0 (a seção acabou de prender) a 1 (solta); é negativo antes de prender.
// Rolar para cima desfaz tudo. A seção aparece aos poucos, depois que o mapa de projetos já passou da metade, e os 8
// pontos grandes dos projetos (os mesmos do mapa) entram na linha pontilhada pela esquerda, em fila, e correm até o
// seu lugar. Quando um ponto chega, ele é lançado para a área das informações: some da linha e solta os cartões das
// tecnologias que nasceram naquele projeto. Os cartões sem projeto (Linux, Git…) saem do título da categoria, no fim.
// Quando o último ponto sai, a linha se apaga.
import { limitar, misturar, trecho } from './cena.ts'; // com a extensão: o teste (Node) importa este arquivo direto

export const TEC = {
  /** Altura extra do trilho, em svh (o CSS repete este valor; o teste confere). */
  trilhoSvh: 180,
  /** A seção aparece (de transparente a cheia) entre estes dois valores de `p`, ainda antes de prender (p < 0). */
  entrada: [-0.35, -0.07],
  /** Em que `p` chega o primeiro ponto (o projeto mais novo, à direita) e o último (o mais antigo, à esquerda). */
  chegada: [-0.05, 0.24],
  /** Quanto de `p` cada ponto leva correndo, da entrada à esquerda até o seu lugar. */
  corrida: 0.22,
  /** Os pontos chegam da esquerda: começam tantos % da largura antes do começo da linha. */
  entradaX: 12,
  /** Quanto de `p` o ponto leva para sumir (e encolher) depois de chegar: é o lançamento. */
  saida: 0.03,
  /** O ponto encolhe até (1 − isto) do tamanho ao sair. */
  escalaSaida: 0.6,
  /** Intervalo entre os cartões que saem do mesmo ponto. */
  passoCartao: 0.035,
  /** Os cartões sem projeto começam aqui (depois do último ponto) e saem com este intervalo. */
  semPonto: 0.32,
  passoSemPonto: 0.04,
  /** Cada cartão leva esta fração da rolagem para ir da origem ao lugar. */
  duracao: 0.3,
  /** A linha se apaga neste intervalo, depois que o último ponto saiu. */
  linhaSome: 0.09,
  /** O cartão sai como um ponto (escala mínima) e cresce até o tamanho normal. */
  escalaInicial: 0.16,
  /** Raio extra (px) que faz o ponto parecer redondo; vai a zero quando o cartão assenta. */
  raioExtra: 60,
} as const;

export type Janela = [number, number];

/** Em que `p` o ponto `j` de `n` chega ao seu lugar (o mais novo, `n − 1`, primeiro; o mais antigo, 0, por último). */
export function chegadaDoPonto(j: number, n: number): number {
  const passo = n > 1 ? (n - 1 - j) / (n - 1) : 0;
  return TEC.chegada[0] + passo * (TEC.chegada[1] - TEC.chegada[0]);
}

/**
 * Quando cada cartão sai e chega. `origens[i]` é o índice do projeto (ponto) de onde o cartão `i` sai, ou -1 se nenhum
 * projeto o cita. Um cartão com ponto sai quando o ponto chega, na ordem da tela entre os do mesmo ponto; os sem ponto
 * saem depois do último ponto, também na ordem da tela.
 */
export function agendaDosCartoes(origens: readonly number[], n: number): Janela[] {
  const jaSairam = new Map<number, number>();
  return origens.map((o) => {
    const grupo = o >= 0 && o < n ? o : -1;
    const k = jaSairam.get(grupo) ?? 0;
    jaSairam.set(grupo, k + 1);
    const de = grupo >= 0 ? chegadaDoPonto(grupo, n) + k * TEC.passoCartao : TEC.semPonto + k * TEC.passoSemPonto;
    return [de, de + TEC.duracao];
  });
}

/** Saída rápida e chegada suave: o cartão se solta do ponto logo e assenta devagar. */
export const saidaSuave = (x: number) => 1 - Math.pow(1 - limitar(x), 3);

export interface Pose {
  /** Quanto da viagem já foi (0 no ponto, 1 no lugar). */
  t: number;
  /** Deslocamento ainda por fazer, em px (é a origem menos o lugar vezes (1 − t)). */
  dx: number;
  dy: number;
  escala: number;
  opacidade: number;
  /** Opacidade do ícone e do nome: só aparecem quando o cartão já está quase do tamanho final. */
  conteudo: number;
  /** Raio extra em px (ponto redondo → quadrado arredondado). */
  raio: number;
}

/** A pose de um cartão na rolagem `p`; `janela` vem de `agendaDosCartoes`, `origem` é (ponto − lugar) em px, na escala natural da página. */
export function poseDoCartao(p: number, janela: Janela, origem: { dx: number; dy: number }): Pose {
  const [de, ate] = janela;
  const bruto = limitar((p - de) / (ate - de));
  const t = saidaSuave(bruto);
  return {
    t,
    dx: origem.dx * (1 - t) || 0,
    dy: origem.dy * (1 - t) || 0,
    escala: misturar(TEC.escalaInicial, 1, t),
    opacidade: bruto <= 0 ? 0 : limitar(bruto / 0.12),
    conteudo: trecho(bruto, 0.55, 0.9),
    raio: TEC.raioExtra * (1 - t),
  };
}

/**
 * O ponto grande `j` de `n` (0 = projeto mais antigo, o mais à esquerda) entra na linha pela esquerda e corre até o seu
 * lugar, onde chega em `chegadaDoPonto`. Ao chegar é lançado: encolhe e some. `t` é a fração do caminho feita (0 na
 * entrada, 1 no lugar); `opacidade` acende o ponto ao sair e o apaga no lançamento; `escala` encolhe no lançamento.
 */
export function viagemDoPonto(p: number, j: number, n: number): { t: number; opacidade: number; escala: number } {
  const chega = chegadaDoPonto(j, n);
  const bruto = limitar((p - (chega - TEC.corrida)) / TEC.corrida);
  const sai = trecho(p, chega, chega + TEC.saida);
  return {
    t: bruto * bruto * (3 - 2 * bruto), // sai devagar, ganha velocidade e assenta: um trem de dados, não um disparo
    opacidade: trecho(bruto, 0, 0.2) * (1 - sai),
    escala: 1 - TEC.escalaSaida * sai,
  };
}

/** O último ponto (o mais antigo) já saiu: a linha se apaga depois disso. */
export const opacidadeDaLinha = (p: number, n: number) => {
  const fim = chegadaDoPonto(0, n) + TEC.saida;
  return 1 - trecho(p, fim, fim + TEC.linhaSome);
};

/** Em que `p` o último cartão termina de chegar ao lugar. */
export const fimDoVoo = (agenda: readonly Janela[]) => agenda.reduce((m, [, ate]) => Math.max(m, ate), 0);

/** Índice do último cartão que já saiu (o de início mais recente que já passou; o da tela, se empatar), ou -1 antes do primeiro. */
export function ultimoQueSaiu(p: number, agenda: readonly Janela[]): number {
  let ultimo = -1;
  let melhor = -Infinity;
  agenda.forEach(([de], i) => {
    if (p >= de && de >= melhor) {
      melhor = de;
      ultimo = i;
    }
  });
  return ultimo;
}

/** A linha de log ("✓ python") aparece enquanto há cartão voando. */
export const logVisivel = (p: number, agenda: readonly Janela[]) => ultimoQueSaiu(p, agenda) >= 0 && p < fimDoVoo(agenda);

/** `p` sem limite (negativo antes de prender, maior que 1 depois de soltar): `topo` é a distância do topo do trilho até a tela (px). */
export const progressoBruto = (topoDoTrilho: number, barra: number, rolagemUtil: number) =>
  rolagemUtil > 0 ? (barra - topoDoTrilho) / rolagemUtil : 0;

/** Rolagem `p` (0 a 1) a partir da posição do trilho: `topo` é a distância da base da barra até o topo do trilho (px, negativa ao rolar). */
export const progressoDaCena = (topoDoTrilho: number, barra: number, rolagemUtil: number) =>
  limitar(progressoBruto(topoDoTrilho, barra, rolagemUtil));

/** A seção inteira (título, linha e categorias) aparece aos poucos enquanto sobe, antes de prender. */
export const revelaDaSecao = (pBruto: number) => trecho(pBruto, TEC.entrada[0], TEC.entrada[1]);
