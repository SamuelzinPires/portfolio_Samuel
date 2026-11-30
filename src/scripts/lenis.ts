// Rolagem suave (Lenis) movida pelo ticker único. No toque o Lenis não interfere (rolagem nativa).
// O CSS do Lenis é importado no layout (Base.astro), para ir junto com o <head>.
import Lenis from 'lenis';
import { adicionar } from './ticker';

let instancia: Lenis | null = null;
let cancelar: (() => void) | null = null;

export function iniciarLenis() {
  if (instancia) return;
  const lenis = new Lenis({ autoRaf: false });
  instancia = lenis;
  cancelar = adicionar((tempo) => lenis.raf(tempo));
}

/** Rola até um elemento (ou posição): suave com o Lenis; sem ele, a rolagem nativa (parada com movimento reduzido). */
export function rolarPara(alvo: HTMLElement | number, segundos = 1.2) {
  if (instancia) return instancia.scrollTo(alvo, { duration: segundos });
  const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  if (typeof alvo === 'number') window.scrollTo({ top: alvo, behavior });
  else alvo.scrollIntoView({ behavior });
}

export function destruirLenis() {
  cancelar?.();
  cancelar = null;
  instancia?.destroy();
  instancia = null;
}
