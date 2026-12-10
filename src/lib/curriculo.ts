// O botão "Baixar currículo" só aparece se o PDF existir em public/. O build confere: sem arquivo, o botão some
// (nunca um link quebrado). Aceita só um caminho simples na raiz ("/nome.pdf"), sem pastas nem "..".
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const CAMINHO_VALIDO = /^\/[\w.-]+\.pdf$/i;

/** Caminho do arquivo dentro de public/ (ou null se o endereço não for um PDF simples na raiz). */
export function arquivoDoCurriculo(url: string, raiz = join(process.cwd(), 'public')): string | null {
  if (!CAMINHO_VALIDO.test(url) || url.includes('..')) return null;
  return join(raiz, url.slice(1));
}

/** O PDF existe? `existe` e `raiz` ficam como parâmetros só para o teste não precisar de arquivo de verdade. */
export function curriculoDisponivel(url: string, existe: (caminho: string) => boolean = existsSync, raiz?: string): boolean {
  const arquivo = arquivoDoCurriculo(url, raiz);
  return arquivo !== null && existe(arquivo);
}
