/**
 * ALCANCE DO GOLPE: OS SELOS QUE O MUDAM (Fase 2, item 6 da arrumação: docs/planos/arrumacao-2026-12/FASE-2-MAPA.md §6).
 * Uma leitura só para os dois lados:
 * - o host confere o golpe com os selos de quem age (`mudancasDoAlcanceDeQuemAge`, lib/batalha/alcance/doGolpe.ts);
 * - o recorte manda à mira do jogador o que cada selo faz no alcance (`SeloParaJogador.alcance`) e põe esses selos antes
 *   do teto da carta (`selosParaACarta`), para a mira acender a mesma forma que o host confere.
 *
 * Puro: sem React, Pixi, Tauri, rede nem store.
 */

import type { MudancaDoAlcance, SeloQueMudaOAlcance } from '../../lib/batalha/alcance/condicoes'
import type { SeloDaBatalha } from '../../lib/batalha/combate'
import { alcanceDaCondicao } from '../../lib/batalha/condicoes'

/** O selo como o alcance o lê: a peça montada e, no host, o "só o nome" (o jogador só tem o nome e o alcance já lido). */
export type SeloQueLeOAlcance = Pick<SeloDaBatalha, 'nome' | 'alcance'> & Partial<Pick<SeloDaBatalha, 'semRegra'>>

/**
 * O que o selo da batalha faz no alcance: o da peça montada e, sem ele, o da condição pelo nome. LC item 3: o "só o
 * nome" (`semRegra`, D1) não lê nada pelo nome, como as outras leituras do selo (`regrasDoSelo`).
 */
export function mudancaDoSelo(selo: SeloQueLeOAlcance): MudancaDoAlcance | null {
  if (selo.alcance !== undefined) return selo.alcance
  return selo.semRegra === true ? null : alcanceDaCondicao(selo.nome)
}

/** Os selos ativos de `tokenId` que mexem no alcance, na ordem da carta (a ordem dos nomes no aviso). Sem corte nenhum. */
export function selosDoAlcance(selos: readonly (SeloQueLeOAlcance & Pick<SeloDaBatalha, 'tokenId'>)[] | undefined, tokenId: string): SeloQueMudaOAlcance[] {
  return (selos ?? []).flatMap((selo) => {
    const alcance = selo.tokenId === tokenId ? mudancaDoSelo(selo) : null
    return alcance === null ? [] : [{ nome: selo.nome, alcance }]
  })
}
