// Agrupamento e ligação das tecnologias com os projetos, puros: rodam no build e nos testes.
// A ligação só decide DE ONDE cada cartão sai na animação ("pontos viram cartões"); nunca vira número na tela.
import { GRUPOS, TECNOLOGIAS, type Grupo, type Tecnologia } from '../data/tecnologias.ts'; // com a extensão: o teste (Node) importa este arquivo direto

export interface GrupoComItens {
  grupo: Grupo;
  itens: Tecnologia[];
}

/** "  Airflow  3 " → "airflow 3" */
export const normalizarNome = (texto: string) => texto.trim().replace(/\s+/g, ' ').toLowerCase();

/** Cada nome (alias) aponta para uma única tecnologia; alias repetido é erro do catálogo. */
export function indiceDeAliases(catalogo: readonly Tecnologia[] = TECNOLOGIAS): Map<string, string> {
  const indice = new Map<string, string>();
  for (const t of catalogo) {
    for (const alias of t.aliases) {
      const chave = normalizarNome(alias);
      const dono = indice.get(chave);
      if (dono && dono !== t.id) throw new Error(`Alias "${alias}" está em "${dono}" e em "${t.id}".`);
      indice.set(chave, t.id);
    }
  }
  return indice;
}

/** As tecnologias por grupo, na ordem do catálogo. Grupo sem item não aparece. */
export function agruparTecnologias(catalogo: readonly Tecnologia[] = TECNOLOGIAS, grupos: readonly Grupo[] = GRUPOS): GrupoComItens[] {
  return grupos
    .map((grupo) => ({ grupo, itens: catalogo.filter((t) => t.grupo === grupo.id) }))
    .filter((g) => g.itens.length > 0);
}

/** Os ids de tecnologia que um `stack` cita, sem repetir (Postgres e PostgreSQL contam como uma só). */
export function tecnologiasDoStack(stack: readonly string[], indice = indiceDeAliases()): string[] {
  const ids = new Set<string>();
  for (const item of stack) {
    const id = indice.get(normalizarNome(item));
    if (id) ids.add(id);
  }
  return [...ids];
}

/** Entradas do `stack` que o catálogo não conhece (Plotly, boto3, SQLite…): só para o aviso do build, nada falha. */
export function stackSemEquivalente(projetos: readonly { stack: readonly string[] }[], indice = indiceDeAliases()): string[] {
  const fora = new Set<string>();
  for (const p of projetos) for (const item of p.stack) if (!indice.has(normalizarNome(item))) fora.add(item);
  return [...fora].sort((a, b) => a.localeCompare(b));
}

/**
 * Para cada tecnologia, o índice do PRIMEIRO projeto (o mais antigo) que a usa; `null` quando nenhum projeto a cita
 * (Linux, Git, GitHub, VS Code, Spark, Delta Lake). `projetos` já vem do mais antigo ao mais recente.
 */
export function origemDosCartoes(
  projetos: readonly { stack: readonly string[] }[],
  catalogo: readonly Tecnologia[] = TECNOLOGIAS,
): Record<string, number | null> {
  const indice = indiceDeAliases(catalogo);
  const origem: Record<string, number | null> = Object.fromEntries(catalogo.map((t) => [t.id, null]));
  projetos.forEach((p, i) => {
    for (const id of tecnologiasDoStack(p.stack, indice)) if (origem[id] === null) origem[id] = i;
  });
  return origem;
}
