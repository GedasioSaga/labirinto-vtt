import { alturaDaSombraDoTipo, type TipoDeImagem } from '../../lib/mobilia/moveisDeImagem'
import { ehMovelDasSalas, MOVEIS_DAS_SALAS } from '../../lib/mobilia/doMovelDeImagem/todos'
import { FICHAS_DAS_PECAS_NOVAS } from '../../lib/mobilia/pecasNovas'
import type { ImagemDoPacote } from '../desenhado/movel'
import { folgaDaSombra, sombraEmCasas, type PlanoDaPlanta, type SombraDaPlanta } from '../desenhado/trecho'
import { pintarVaso } from '../desenhado/vaso'
import { repetirImagem } from './repetir'

/**
 * O PLANO DO MÓVEL DE IMAGEM (20/12/2026, lote 1 da taverna): o PNG do estúdio posto na camada do raster dos móveis,
 * sem I/O (o carregador é `carregador.ts`). A colagem e a sombra são as do vaso do Desenhado (`pintarVaso`: bilinear
 * no nível do mipmap que a escala pede e a sombra pela silhueta, à parte); o desenho e a cor não mudam.
 *
 * - O pivô do estúdio é o meio da imagem, que é o meio da pegada: ele cai no meio do móvel.
 * - A imagem tem 128 px por casa. A pegada pedida diferente da de partida (o mestre esticou) estica a imagem junto,
 *   em cada eixo. O que REPETE (o tapete do Cassino) ganha mais desenho em vez de esticar (`repetir.ts`).
 * - A imagem não traz giro pintado: a tela gira o móvel inteiro.
 */

/** A convenção do estúdio: px da imagem por casa. */
export const PX_POR_CASA_DO_ESTUDIO = 128

/**
 * A sombra longa que o estúdio deixa para o app (a de contato já vem na imagem): a do vaso do Desenhado, na
 * direção da luz de cima à esquerda, medida em casas (o tamanho da sombra não cresce com o móvel). O que é alto e diz a
 * altura (a torre da Marinha) a joga mais longe.
 */
const SOMBRA_DO_APP: SombraDaPlanta = { jeito: 'deslocada', direcao: [7, 11], deslocamento: 0.08, borrao: 0.03 }

/** A pegada pedida, em casas da grade do mapa, sem giro. */
export interface PedidoDoMovelDeImagem {
  readonly casasW: number
  readonly casasH: number
}

/** O plano do móvel na resolução `pxPorCasa` (px da camada por casa); `null` = tamanho que não se desenha. */
export function planejarMovelDeImagem(original: ImagemDoPacote, tipo: TipoDeImagem, pedido: PedidoDoMovelDeImagem, pxPorCasa: number): PlanoDaPlanta | null {
  const deFabrica = FICHAS_DAS_PECAS_NOVAS[tipo].tamanho
  if (!(pxPorCasa > 0) || !(pedido.casasW > 0) || !(pedido.casasH > 0) || original.w === 0 || original.h === 0) return null
  const repete = ehMovelDasSalas(tipo) ? MOVEIS_DAS_SALAS[tipo].repete : undefined
  const { img, pxPorCasa: pxDoEstudio, ...partida } =
    repete === undefined ? { ...deFabrica, img: original, pxPorCasa: PX_POR_CASA_DO_ESTUDIO } : repetirImagem(original, repete, deFabrica, pedido, PX_POR_CASA_DO_ESTUDIO, pxPorCasa)
  // px da imagem -> px da camada, em cada eixo (o esticar do mestre entra aqui).
  const kx = (pxPorCasa / pxDoEstudio) * (pedido.casasW / partida.largura)
  const ky = (pxPorCasa / pxDoEstudio) * (pedido.casasH / partida.altura)
  // O meio da imagem no meio do móvel (a origem da camada).
  const mapa: readonly [number, number, number, number, number, number] = [kx, 0, 0, ky, (-img.w / 2) * kx, (-img.h / 2) * ky]
  const sb = sombraEmCasas({ ...SOMBRA_DO_APP, deslocamento: SOMBRA_DO_APP.deslocamento * Math.max(1, alturaDaSombraDoTipo(tipo) ?? 1) }, 1)
  const folga = folgaDaSombra(sb, pxPorCasa) + 1
  const x0 = Math.floor(mapa[4] - folga)
  const y0 = Math.floor(mapa[5] - folga)
  const W = Math.ceil(-mapa[4] + folga) - x0
  const H = Math.ceil(-mapa[5] + folga) - y0
  return {
    W,
    H,
    cx: -x0,
    cy: -y0,
    pxPorCasa,
    giroPintado: 0,
    pintar: (pixels, sombra) => pintarVaso(img, Math.min(kx, ky), mapa, x0, y0, W, H, sb, pxPorCasa, pixels, sombra),
  }
}
