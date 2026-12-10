// Geometria do mapa de projetos (Z3 do Paper), pura: roda no build (MapaProjetos.astro) e nos testes.
// Um eixo de meses na horizontal; cada projeto é um ponto no mês em que começou, ligado ao anterior por um tracejado.
// Alturas por posição (o desenho do Paper), não pelos dados: um projeto novo não muda a altura dos anteriores, a não
// ser que falte espaço, quando o mapa ganha largura (e passa a rolar para o lado).
import { nomeDoMes } from './datas.ts'; // com a extensão: o teste (Node) importa este arquivo direto

export interface EntradaMapa {
  id: string;
  titulo: string;
  inicio: Date;
  fim?: Date;
}

export const MAPA = {
  /** Largura do desenho de referência (Paper). As posições horizontais saem em % dela. */
  referencia: 1440,
  margemEsquerda: 165,
  /** O Paper usa 75; com 150 o nome do último projeto cabe à direita do ponto também em telas de 1024 px. */
  margemDireita: 150,
  /** Deslocamento de um 2º, 3º… projeto no mesmo mês. */
  mesmoMes: 30,
  /** Alturas em px dentro do desenho, na ordem cronológica (Paper); repete a partir do 9º. */
  alturas: [315, 105, 375, 225, 75, 345, 165, 465],
  /** Alturas extras, usadas só quando a preferida colide. */
  reservas: [30, 270, 420, 135, 510, 195],
  altura: 620,
  eixo: 566,
  /** A menor largura em que o desenho é conferido; abaixo dela a área rola para o lado. */
  larguraMinima: 920,
  larguras: [920, 1120, 1312, 1500, 1750, 2000, 2400, 2800, 3400],
} as const;

/** Caixa do nome ao lado do ponto: largura estimada para a fonte mono de 14 px (nome) e 13 px (período). */
export const larguraDoRotulo = (titulo: string) => Math.max(titulo.length + 2, 20) * 8.45 + 16;
const ALTURA_ROTULO = 44;
const AFASTAMENTO = 20;
const RAIO = 15;

export interface Caixa {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
export const colidem = (a: Caixa, b: Caixa) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

export interface PontoMapa {
  id: string;
  /** Posição horizontal em % da largura. */
  xPct: number;
  y: number;
  /** Lado do nome em relação ao ponto. */
  lado: 'direita' | 'esquerda';
  /** Sem data de fim: ganha a barra verde até o fim do eixo. */
  emAndamento: boolean;
}

export interface Mapa {
  altura: number;
  larguraMinima: number;
  meses: { rotulo: string; ano: number; xPct: number; ultimo: boolean }[];
  /** Do mais antigo ao mais recente (a ordem das ligações). */
  pontos: PontoMapa[];
}

export function caixasDoPonto(p: { xPct: number; y: number; lado: PontoMapa['lado'] }, titulo: string, largura: number): Caixa[] {
  const x = (p.xPct / 100) * largura;
  const rotulo = larguraDoRotulo(titulo);
  const x0 = p.lado === 'direita' ? x + AFASTAMENTO : x - AFASTAMENTO - rotulo;
  return [
    { x0: x - RAIO, x1: x + RAIO, y0: p.y - RAIO, y1: p.y + RAIO },
    { x0, x1: x0 + rotulo, y0: p.y - ALTURA_ROTULO / 2, y1: p.y + ALTURA_ROTULO / 2 },
  ];
}

const indiceDoMes = (d: Date) => d.getUTCFullYear() * 12 + d.getUTCMonth();
const arredondar = (n: number) => Math.round(n * 1000) / 1000;

/** `hoje` só importa se houver projeto em andamento (o eixo vai até o mês atual). */
export function calcularMapa(entrada: readonly EntradaMapa[], hoje = new Date()): Mapa {
  const ordenados = [...entrada].sort((a, b) => a.inicio.getTime() - b.inicio.getTime() || a.id.localeCompare(b.id));
  if (!ordenados.length) return { altura: MAPA.altura, larguraMinima: MAPA.larguraMinima, meses: [], pontos: [] };

  const primeiro = indiceDoMes(ordenados[0].inicio);
  const ultimo = Math.max(...ordenados.map((p) => indiceDoMes(p.fim ?? hoje)), ...ordenados.map((p) => indiceDoMes(p.inicio)));
  const quantos = ultimo - primeiro + 1;
  const util = MAPA.referencia - MAPA.margemEsquerda - MAPA.margemDireita;
  const passo = quantos > 1 ? util / (quantos - 1) : 0;
  const xDoMes = (i: number) => MAPA.margemEsquerda + i * passo;
  const pct = (x: number) => arredondar((x / MAPA.referencia) * 100);

  const meses = Array.from({ length: quantos }, (_, i) => {
    const data = new Date(Date.UTC(Math.floor((primeiro + i) / 12), (primeiro + i) % 12, 1));
    return { rotulo: nomeDoMes(data).toUpperCase(), ano: data.getUTCFullYear(), xPct: pct(xDoMes(i)), ultimo: i === quantos - 1 };
  });

  const noMes = new Map<number, number>();
  const xs = ordenados.map((p) => {
    const mes = indiceDoMes(p.inicio) - primeiro;
    const repetido = noMes.get(mes) ?? 0;
    noMes.set(mes, repetido + 1);
    return pct(xDoMes(mes) + repetido * MAPA.mesmoMes);
  });

  /** Tenta colocar todos numa largura; devolve null se algum não couber sem tocar em outro. */
  function colocar(largura: number): PontoMapa[] | null {
    const ocupadas: Caixa[] = [];
    const pontos: PontoMapa[] = [];
    for (let i = 0; i < ordenados.length; i++) {
      const p = ordenados[i];
      const preferida = MAPA.alturas[i % MAPA.alturas.length];
      const candidatas = [preferida, ...MAPA.reservas, ...MAPA.alturas.filter((y) => y !== preferida)];
      let escolhido: PontoMapa | undefined;
      for (const y of candidatas) {
        for (const lado of ['direita', 'esquerda'] as const) {
          const ponto = { id: p.id, xPct: xs[i], y, lado, emAndamento: !p.fim };
          const caixas = caixasDoPonto(ponto, p.titulo, largura);
          const dentro = caixas.every((c) => c.x0 >= 0 && c.x1 <= largura);
          if (dentro && !caixas.some((c) => ocupadas.some((o) => colidem(c, o)))) {
            escolhido = ponto;
            ocupadas.push(...caixas);
            break;
          }
        }
        if (escolhido) break;
      }
      if (!escolhido) return null;
      pontos.push(escolhido);
    }
    return pontos;
  }

  for (const largura of MAPA.larguras) {
    const pontos = colocar(largura);
    if (pontos) return { altura: MAPA.altura, larguraMinima: largura, meses, pontos };
  }
  throw new Error(`mapa: ${ordenados.length} projetos não cabem sem sobrepor nomes; revisar MAPA.larguras em src/lib/mapa.ts`);
}

/**
 * O resumo de um ponto abre à direita dele quando cabe dentro do quadro. `centroNaTela` é a posição do ponto medida na tela (a partir
 * da borda esquerda do quadro) e `larguraDoQuadro` a largura de layout; a cena pode ter encolhido a seção para caber em janelas
 * baixas (`escala` ≤ 1), então a medida de tela é dividida por ela. Resultado igual para qualquer escala.
 */
export function resumoCabeADireita(centroNaTela: number, larguraDoCartao: number, larguraDoQuadro: number, escala = 1, recuo = 30): boolean {
  return centroNaTela / (escala || 1) + recuo + larguraDoCartao <= larguraDoQuadro;
}
