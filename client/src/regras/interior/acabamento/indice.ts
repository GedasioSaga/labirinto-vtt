import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import type { RetanguloGirado } from '../../posicaoValida'
import { EPOCA_PADRAO, sorteioDaSemente, type QuantidadeDoInterior } from '../arranjo'
import type { PecaPosta } from '../colocacao'
import type { GradeDaSala } from '../gradeDaSala'
import { ACABAMENTO_PADRAO, type AjustesDoAcabamento } from '../meusArranjos'
import { apararOExcesso, coisasEmCima, semCoisasEmCima, semNadaNoMeioDaMesinha } from './emCima'
import { temaDoModelo } from './miudos'
import { comMovelDeApoio } from './movelDeApoio'
import { semCoisaDeMesaNoChao } from './soltasNoChao'
import { varasNaParede } from './varaNaParede'

/*
 * O ACABAMENTO DA SALA (22/12/2026, itens 15 e 16): o que entra depois de os móveis estarem no lugar, as coisas em cima da
 * mesa, da estante, da bancada e do balcão e o que deixa a sala com cara de usada. Puro, no mundo. A ordem importa: o
 * móvel de apoio, depois a Pouca ou a Muita e por último as coisas em cima de todos eles.
 */

export interface PedidoDoAcabamento {
  readonly modeloId: string
  readonly epoca?: Epoca
  readonly padrao?: PadraoDaZona
  readonly quantidade?: QuantidadeDoInterior
  /** O que o mestre ajustou. Ausente = o de fábrica do modelo. */
  readonly ajustes?: AjustesDoAcabamento
  /** Sorte própria: não mexe na do arranjo, para a mesma vez dar os mesmos móveis de antes. */
  readonly semente: number
  /** Os objetos que já estavam na sala e ficam. */
  readonly fixos: readonly RetanguloGirado[]
  /** A Pouca e a Muita (`quantidadeNaSala.ts`): os móveis já no lugar final, antes de as coisas irem para cima deles. */
  readonly naQuantidade?: (moveis: readonly PecaPosta[]) => PecaPosta[]
}

/** Afasta a sorte do acabamento da do arranjo, que parte da mesma vez. */
const SEMENTE_DE_CIMA = 0x15c1

/** As peças do arranjo mais as do acabamento, no mundo. */
export function acabarNoMundo(grade: GradeDaSala, pecas: readonly PecaPosta[], pedido: PedidoDoAcabamento): PecaPosta[] {
  const ajustes = pedido.ajustes ?? ACABAMENTO_PADRAO
  const naQuantidade = pedido.naQuantidade ?? ((moveis) => [...moveis])
  const noLugar = semCoisaDeMesaNoChao(grade, pecas)
  if (!ajustes.emCima) return naQuantidade(semCoisasEmCima(noLugar))
  const epoca = pedido.epoca ?? EPOCA_PADRAO
  const sorte = sorteioDaSemente(pedido.semente * 7919 + SEMENTE_DE_CIMA)
  const refeitas = temaDoModelo(pedido.modeloId).come === true ? semNadaNoMeioDaMesinha(noLugar, grade.lado) : noLugar
  const moveis = naQuantidade(comMovelDeApoio(grade, varasNaParede(grade, refeitas, pedido.fixos), { modeloId: pedido.modeloId, epoca, fixos: pedido.fixos, sorte }))
  const coisas = coisasEmCima(moveis, { modeloId: pedido.modeloId, epoca, quantidade: pedido.quantidade ?? 'media', quantos: ajustes.emCimaQuantos, sorte, fixos: pedido.fixos }, grade.lado)
  // O que a arrumação já tinha posto é aparado só aqui: antes, a régua mudaria o lugar do resto.
  return [...apararOExcesso(moveis, ajustes.emCimaQuantos), ...coisas]
}
