/**
 * IMPORTAR MAPA PRONTO (`.dd2vtt` e `.uvtt`; 22/12/2026, item 27): escolhe o arquivo, grava o mapa em `maps/` e diz por onde
 * abrir. VAZIO até a frente E2 encher; o item do menu fica escondido até lá (`pronto.ts`).
 */
export type MapaProntoImportado =
  | { readonly ok: true; readonly id: string; readonly caminho: string; /** A frase do aviso: o que veio. */ readonly resumo: string }
  | { readonly ok: false; readonly erro: string }

/** `null` = a pessoa fechou o seletor. */
export async function importarUvtt(): Promise<MapaProntoImportado | null> {
  return null
}
