/**
 * A TERRA NA MÃO: puxar, levar, girar e tirar uma ilha com a Cidade na mão. Quem faz a conta é a da costa (`fazerNaCidade`), que acerta a areia,
 * as casas e as pontes; aqui fica o rascunho enquanto ela corre, e a terra volta a ficar escolhida quando o mapa novo chega.
 */
import type { Ponto } from '../../regras/cidade/contas'
import type { GestoPedido } from '../../regras/cidade/gestos'
import { ehIlhaInteira, pedacoDaCosta, pontoDeDentro } from '../../regras/construtor/costa'
import type { AguaDaCidade } from '../../regras/construtor/tipos'
import { fazerNaCidade } from '../cidade/fazerACidade'
import { useMapStore } from '../mapStore'
import { useConstrutorStore } from './construtorStore'
import { useMaoDoConstrutor, type RascunhoDaCosta } from './maoDoConstrutor'

const SO_A_BEIRA = 'Esta terra vai até a borda do mapa: puxe a beira dela pelos pontos claros.'
const MENOS_PONTOS = 'A terra precisa de pelo menos três pontos.'
export const TERRA_TRANCADA = 'Esta terra está trancada. Destranque na ficha para mexer.'
const dizer = (frase: string): void => useConstrutorStore.setState({ recado: { frase, onde: null } })

function pedir(gesto: GestoPedido, costa: RascunhoDaCosta | null, volta: Ponto | null): void {
  useConstrutorStore.setState({ recado: null })
  useMaoDoConstrutor.setState({ costa })
  fazerNaCidade(gesto, { aoAcabar: () => useMaoDoConstrutor.setState({ costa: null, voltarATerra: volta }) })
}

/** `nova` = os pontos dela depois do gesto; `mexido` = o que entrou, andou ou saiu. */
export function puxarACosta(terra: AguaDaCidade, nova: readonly Ponto[], k: number, mexido: Ponto): void {
  if (terra.trancada === true) return dizer(TERRA_TRANCADA)
  if (nova.length < 3) return dizer(MENOS_PONTOS)
  const pedaco = pedacoDaCosta(terra, nova, k, mexido)
  if (pedaco === null) return undefined
  return pedir({ tipo: 'puxarABeira', ...pedaco, jeito: 'margem', tamanho: 0, beira: useMaoDoConstrutor.getState().agua.beira }, pedaco, pontoDeDentro({ p: nova }))
}

function daIlha(terra: AguaDaCidade, fazer: (em: Ponto) => void): void {
  if (terra.trancada === true) return dizer(TERRA_TRANCADA)
  const { cidade, grid, width, height } = useMapStore.getState().map
  const grade = cidade?.grade ?? grid
  if (ehIlhaInteira(terra, [width / grade, height / grade])) return fazer(pontoDeDentro(terra))
  return dizer(SO_A_BEIRA)
}
/** Leva a ilha inteira, com as casas, as ruas e o que mais há nela. */
export const levarAIlha = (terra: AguaDaCidade, dx: number, dy: number): void => daIlha(terra, (em) => pedir({ tipo: 'moverIlha', em, dx, dy }, null, [em[0] + dx, em[1] + dy]))
export const girarAIlha = (terra: AguaDaCidade, giro: number): void => daIlha(terra, (em) => pedir({ tipo: 'moverIlha', em, giro }, null, em))
export const apagarAIlha = (terra: AguaDaCidade): void => daIlha(terra, (em) => pedir({ tipo: 'apagarIlha', em }, null, null))
