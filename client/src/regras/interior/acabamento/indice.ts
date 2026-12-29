import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import type { RetanguloGirado } from '../../posicaoValida'
import { EPOCA_PADRAO, PADRAO_PADRAO, sorteioDaSemente, type QuantidadeDoInterior } from '../arranjo'
import type { PecaPosta } from '../colocacao'
import type { GradeDaSala } from '../gradeDaSala'
import { ACABAMENTO_PADRAO, type AjustesDoAcabamento } from '../meusArranjos'
import { apararOExcesso, coisasEmCima, semCoisasEmCima, semNadaNoMeioDaMesinha } from './emCima'
import { temaDoModelo } from './miudos'
import { comMovelDeApoio } from './movelDeApoio'
import { semCoisaDeMesaNoChao } from './soltasNoChao'
import { varasNaParede } from './varaNaParede'
import { vestirDeHoje } from './vestirDeHoje'

/*
 * O ACABAMENTO DA SALA (22/12/2026, itens 15 e 16): o que entra depois de os móveis estarem no lugar, as coisas em cima da
 * mesa, da estante, da bancada e do balcão e o que deixa a sala com cara de usada. Puro, no mundo. A ordem importa: o
 * móvel de apoio, depois a Pouca ou a Muita, a casa de hoje trocando os móveis antigos e por último as coisas em cima deles.
 */

export interface PedidoDoAcabamento {
  readonly modeloId: string
  /** A variante que o arranjo usou: a sala vitoriana guarda os móveis dela. */
  readonly variante?: string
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
  const epoca = pedido.epoca ?? EPOCA_PADRAO
  const deHoje = { modeloId: pedido.modeloId, variante: pedido.variante, epoca, padrao: pedido.padrao ?? PADRAO_PADRAO, lado: grade.lado }
  const naQuantidade = (moveis: readonly PecaPosta[]): PecaPosta[] => vestirDeHoje(pedido.naQuantidade?.(moveis) ?? moveis, deHoje)
  const noLugar = semCoisaDeMesaNoChao(grade, pecas)
  if (!ajustes.emCima) return naQuantidade(semCoisasEmCima(noLugar))
  const sorte = sorteioDaSemente(pedido.semente * 7919 + SEMENTE_DE_CIMA)
  const refeitas = temaDoModelo(pedido.modeloId, epoca).come === true ? semNadaNoMeioDaMesinha(noLugar, grade.lado) : noLugar
  const moveis = naQuantidade(comMovelDeApoio(grade, varasNaParede(grade, refeitas, pedido.fixos), { modeloId: pedido.modeloId, epoca, fixos: pedido.fixos, sorte }))
  const coisas = coisasEmCima(moveis, { modeloId: pedido.modeloId, epoca, quantidade: pedido.quantidade ?? 'media', quantos: ajustes.emCimaQuantos, sorte, fixos: pedido.fixos }, grade.lado)
  // O que a arrumação já tinha posto é aparado só aqui: antes, a régua mudaria o lugar do resto.
  return [...apararOExcesso(moveis, ajustes.emCimaQuantos), ...coisas]
}
