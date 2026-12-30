/**
 * O ÍNDICE DA BASE DE TRANSMISSÃO POR FORA (30/12/2026): as versões de cada peça, com o que ela mexe e solta, no molde de `../vapor/indice.ts`.
 * Também a versão grande de duas peças de antes, que mexe ou é parada: a antena giratória Colossal e a torre de hastes Grande.
 */
import { IDS_DA_BASE_POR_FORA, type IdDaBasePorFora } from '../../../../lib/mobilia/doMovelDaArteNova/ids'
import type { TipoMobilia } from '../../../../lib/mobilia/tipos'
import type { MontarMovel } from '../contexto'
import type { VersaoDaMaquina, VersoesDaMaquina } from '../vapor/apoio'
import type { VersoesDesenhadas } from '../versoes'
import { antenaColossal, antenaMastro } from './antenas'
import { caixaDeForca, geradorDeFora, heliceDeVento, holofoteDeVigia } from './energia'
import { canosDeParede, radiografia, trepadeiraDeParede } from './parede'
import { circuloDePouso, muretaDaBase, portaoDaBase, posteComCorrente, posteDeAltoFalantes } from './patio'
import { guaritaDePedra, torreaoComFaixa, torreFarol } from './torres'

const VERSOES: Readonly<Record<IdDaBasePorFora, VersoesDaMaquina>> = {
  torreFarol, torreaoComFaixa, guaritaDePedra, antenaMastro, geradorDeFora, caixaDeForca, posteComCorrente, posteDeAltoFalantes, holofoteDeVigia, heliceDeVento,
  portaoDaBase, muretaDaBase, circuloDePouso, trepadeiraDeParede, canosDeParede, radiografia,
}

/** A versão da peça com o que ela mexe; `undefined` = a de fábrica. `null` = o tipo ou a versão não são daqui. */
export function versaoDaBasePorFora(tipo: TipoMobilia, versao: string | undefined): VersaoDaMaquina | null {
  if (tipo === 'antenaGiratoria') return versao === 'colossal' ? antenaColossal : null
  const versoes = Object.hasOwn(VERSOES, tipo) ? VERSOES[tipo as IdDaBasePorFora] : undefined // as: a chave existe na tabela
  return versoes?.[versao ?? Object.keys(versoes)[0]] ?? null
}

function porId<T>(fazer: (versoes: VersoesDaMaquina) => T): Record<IdDaBasePorFora, T> {
  return Object.fromEntries(IDS_DA_BASE_POR_FORA.map((id) => [id, fazer(VERSOES[id])])) as Record<IdDaBasePorFora, T>
}

/** A 1ª versão de cada tipo, a de `MONTADORES`. */
export const MONTADORES_DA_BASE_POR_FORA: Record<IdDaBasePorFora, MontarMovel> = porId((versoes) => Object.values(versoes)[0].inteira)
/** As outras versões, sem a 1ª. */
export const VERSOES_DA_BASE_POR_FORA: Record<IdDaBasePorFora, VersoesDesenhadas> = porId((versoes) => Object.fromEntries(Object.entries(versoes).slice(1).map(([id, v]) => [id, v.inteira])))

const tiposCom = (parte: 'mexe' | 'vapor'): ReadonlySet<TipoMobilia> => new Set(IDS_DA_BASE_POR_FORA.filter((id) => Object.values(VERSOES[id]).some((v) => v[parte] !== null)))
export const TIPOS_DA_BASE_POR_FORA_QUE_MEXEM = tiposCom('mexe')
export const TIPOS_DA_BASE_POR_FORA_COM_NUVEM = tiposCom('vapor')
