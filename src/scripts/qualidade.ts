// O que esta placa de vídeo aguentou nesta visita. A malha mede os quadros enquanto desenha; se ficar lento, ela
// simplifica ("leve") e, se continuar lento, desliga ("estatica"). O nível só desce e vale para as próximas páginas
// (Fluxo-Estados, seção 4): com "estatica" não há malha WebGL, cena de rolagem nem linha se desenhando.
export type Qualidade = 'completa' | 'leve' | 'estatica';

const CHAVE = 'portfolio:qualidade';

export function qualidadeGuardada(): Qualidade {
  try {
    const valor = sessionStorage.getItem(CHAVE);
    return valor === 'leve' || valor === 'estatica' ? valor : 'completa';
  } catch {
    return 'completa'; // sem sessionStorage: cada página mede de novo
  }
}

export function guardarQualidade(valor: Qualidade) {
  try {
    sessionStorage.setItem(CHAVE, valor);
  } catch {
    /* só não lembra */
  }
}
