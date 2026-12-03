import type { Personagem } from '../personagem'
import { chaveDaCondicao } from '../condicoes/modelo'
import { regraNoAcervo } from './municoesDoAcervo'

/**
 * A ETIQUETA (kit magnético, docs/design/kit-magnetico/PLANO.md D5): um texto curto que o mestre põe no
 * item ("Metálico" no Sabre, na armadura, na bala) e na ficha (`Personagem.etiquetas`), para as regras
 * dizerem "só em quem é Metálico" sem um sistema de materiais. Uma etiqueta só, comparada sem acento nem
 * caixa (a mesma chave dos nomes das condições). NPC sem ficha não tem etiqueta.
 *
 * Quem lê: o filtro de golpe (`golpeVale`, o "com Metálico" do Vale em), o alvo que a técnica exige
 * (`exigeEtiqueta`) e, nas próximas etapas, as peças de condição por etiqueta.
 *
 * Puro: o Acervo da batalha (`regraNoAcervo`) é o espelho já carregado, sem disco nem rede.
 */

/** A etiqueta de material que o kit magnético lê (na ficha, na arma, na armadura, na bala). */
export const ETIQUETA_DO_METAL = 'Metálico'
/** A condição do kit magnético que marca o alvo como metal (o nome liga o selo à condição criada). */
export const POLARIZADO = 'Polarizado'

/** Teto de letras de uma etiqueta. */
export const ETIQUETA_MAX = 24
/** Teto de etiquetas num item. */
export const ETIQUETAS_MAX = 8

/** A etiqueta lida: aparada, de 1 a `ETIQUETA_MAX` letras; outra coisa = `null`. */
export function etiquetaLida(cru: unknown): string | null {
  if (typeof cru !== 'string') return null
  const limpa = cru.trim().replace(/\s+/g, ' ')
  return limpa === '' || limpa.length > ETIQUETA_MAX ? null : limpa
}

/** As etiquetas de um item: só as boas, sem repetir (pela chave), até `ETIQUETAS_MAX`; nenhuma = `undefined` (sem o campo). */
export function etiquetasLidas(cru: unknown): string[] | undefined {
  if (!Array.isArray(cru)) return undefined
  const vistas = new Set<string>()
  const lidas: string[] = []
  for (const item of cru) {
    const etiqueta = etiquetaLida(item)
    if (etiqueta === null || vistas.has(chaveDaCondicao(etiqueta))) continue
    vistas.add(chaveDaCondicao(etiqueta))
    lidas.push(etiqueta)
    if (lidas.length === ETIQUETAS_MAX) break
  }
  return lidas.length === 0 ? undefined : lidas
}

/** A lista tem a etiqueta (sem acento nem caixa). */
export function temEtiqueta(lista: readonly string[] | undefined, etiqueta: string): boolean {
  if (lista === undefined || lista.length === 0) return false
  const chave = chaveDaCondicao(etiqueta)
  return lista.some((item) => chaveDaCondicao(item) === chave)
}

/** As duas listas numa só, sem repetir. */
function juntas(listas: readonly (readonly string[] | undefined)[]): string[] {
  const vistas = new Set<string>()
  const todas: string[] = []
  for (const lista of listas) {
    for (const etiqueta of lista ?? []) {
      const chave = chaveDaCondicao(etiqueta)
      if (chave === '' || vistas.has(chave)) continue
      vistas.add(chave)
      todas.push(etiqueta)
    }
  }
  return todas
}

/**
 * As etiquetas da ficha: as dela (`Personagem.etiquetas`) e as dos itens EQUIPADOS da mochila (do Acervo de
 * agora ou, sem ele, da `regra` da vaga: o Worker do Lobby e o jogador). `null` = sem ficha (NPC sem ficha).
 */
export function etiquetasDaFicha(personagem: Pick<Personagem, 'etiquetas' | 'mochila'> | null): string[] {
  if (personagem === null) return []
  const dosItens = (personagem.mochila ?? []).filter((vaga) => vaga.equipado === true).map((vaga) => (regraNoAcervo(vaga.itemId)?.blocos ?? vaga.regra)?.etiquetas)
  return juntas([personagem.etiquetas, ...dosItens])
}

/**
 * As etiquetas já usadas, para sugerir nos campos de etiqueta (o item do Acervo, a ficha, o alvo da técnica): as
 * dos itens e as das fichas dadas, sem repetir (sem acento nem caixa), em ordem alfabética.
 */
export function etiquetasUsadas(itens: readonly { etiquetas?: readonly string[] }[], fichas: readonly { etiquetas?: readonly string[] }[] = []): string[] {
  return juntas([...itens.map((item) => item.etiquetas), ...fichas.map((ficha) => ficha.etiquetas)]).sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

/** O que o golpe usa e pode ter etiqueta: a arma (ou o arremesso, que é a arma) e a bala. */
export interface UsadosNoGolpe {
  arma: { etiquetas?: readonly string[] } | null
  bala?: { etiquetas?: readonly string[] } | null
}

/** As etiquetas do golpe: as da arma (ou do arremesso) e as da bala usadas. Sem arma nem bala = nenhuma. */
export function etiquetasDoGolpe({ arma, bala }: UsadosNoGolpe): string[] {
  return juntas([arma?.etiquetas, bala?.etiquetas])
}
