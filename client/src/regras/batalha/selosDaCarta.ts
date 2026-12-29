/**
 * OS SELOS QUE A CARTA DO JOGADOR LEVA (Fase 2, item 6 da arrumação: docs/planos/arrumacao-2026-12/FASE-2-MAPA.md §6).
 * O fio tem teto de selos por ficha (`SELOS_POR_TOKEN_MAX`) e recusa nome torto (`ehNomeDeSelo`). A tela do jogador
 * confere sozinha, com os selos da carta, o alcance da mira, os bloqueios ("Não pode usar técnica", "Não pode reagir") e
 * as saídas da reação. O selo que mexe nisso não pode ficar fora do corte: o botão acenderia e o host recusaria.
 *
 * Puro: sem React, Pixi, Tauri, rede nem store.
 */

import { NOME_DO_SELO_MAX, type SeloDaBatalha } from '../../lib/batalha/combate'
import { regrasDoSelo, saidasTiradas } from '../../lib/batalha/condicoes'
import { ehNomeDeSelo, NOME_DO_SELO_PADRAO } from '../../lib/batalha/selos'
import { mudancaDoSelo } from './alcance'
import { moraNaTecnica } from './regraDaFicha'

/** O selo como o corte o lê (o da batalha, no host). */
export type SeloDoCorte = Pick<SeloDaBatalha, 'nome' | 'alcance'> & Partial<Pick<SeloDaBatalha, 'semRegra' | 'regras' | 'regra'>>

/** O selo mexe numa conta que a tela do jogador faz com a carta: o alcance da mira, um bloqueio da condição ou as saídas da reação. */
export function seloQueATelaConfere(selo: SeloDoCorte): boolean {
  // Selo comum não tem regra (`null`) e regra sem bloqueio não tem a lista: os dois são "não confere".
  const bloqueios = regrasDoSelo(selo)?.bloqueios ?? []
  // B36: a regra que mora na técnica conta sempre, seja qual for: ficar ou não no corte não pode dizer o que ela faz.
  return moraNaTecnica(selo) || mudancaDoSelo(selo) !== null || bloqueios.length > 0 || saidasTiradas([selo]).length > 0
}

/** O nome com que o selo vai no fio: o dele, no teto. Torto = `null` (fica de fora), menos no que a tela confere, que vai limpo. */
function nomeNoFio(selo: SeloDoCorte, confere: boolean): string | null {
  const noTeto = selo.nome.slice(0, NOME_DO_SELO_MAX)
  if (ehNomeDeSelo(noTeto)) return noTeto
  if (!confere) return null
  const limpo = selo.nome.replace(/\s+/g, ' ').trim().slice(0, NOME_DO_SELO_MAX).trim()
  return ehNomeDeSelo(limpo) ? limpo : NOME_DO_SELO_PADRAO
}

/**
 * Os selos da ficha que vão na carta, até `teto`, com o nome de cada um: os que a tela confere entram primeiro e os
 * outros ficam com as vagas que sobram, na ordem de chegada (a ordem dos nomes no aviso da mira). Até `teto` selos de
 * nome certo, a mesma lista.
 */
export function selosParaACarta<S extends SeloDoCorte>(selos: readonly S[], teto: number): { selo: S; nome: string }[] {
  const lidos = selos.flatMap((selo) => {
    const confere = seloQueATelaConfere(selo)
    const nome = nomeNoFio(selo, confere)
    return nome === null ? [] : [{ selo, nome, confere }]
  })
  let vagasDosQueConferem = teto
  let vagasDosOutros = Math.max(0, teto - lidos.filter((lido) => lido.confere).length)
  return lidos.flatMap(({ selo, nome, confere }) => {
    if (confere) {
      if (vagasDosQueConferem === 0) return []
      vagasDosQueConferem -= 1
    } else {
      if (vagasDosOutros === 0) return []
      vagasDosOutros -= 1
    }
    return [{ selo, nome }]
  })
}
