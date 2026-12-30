import { Container } from 'pixi.js'
import type { Caixa } from '../../lib/texturas'
import type { MapData } from '../../types/map'
import { relevoDoMapa } from './relevoDoMapa'
import { pintorDoRelevoAParte, relevoSoCores, type RelevoPintado } from './relevoNoPalco'

/**
 * O relevo de um andar que não está em edição, pintado por partes para a cena do andar de baixo (`pixi/andarDeBaixo/`): os mesmos
 * azulejos e pontes do palco, só da parte pedida, e soltos quando ela muda. Os quatro planos vêm separados porque o chão, a caverna e a
 * cachoeira passam entre eles (`lib/camadas/ordem.ts`).
 */
export interface RelevoPorPartes extends Pick<RelevoPintado, 'base' | 'chao' | 'pedra' | 'pontes'> {
  preparar: (parte: Caixa) => Promise<void>
  soltar: () => void
}

/** `null` = o andar não tem relevo; os níveis e as pontes da caverna são pintados por ela. `escala`: px da pintura por px do mundo. */
export function relevoPorPartes(map: MapData, piso: number, escala: number): RelevoPorPartes | null {
  const relevo = relevoDoMapa(map, piso)
  if (relevo === null) return null
  const nos = { base: new Container(), chao: new Container(), pedra: new Container(), pontes: new Container() }
  const pintor = pintorDoRelevoAParte(relevo)
  let atual: RelevoPintado | null = null
  let pedido = 0
  let solto = false
  const pintar = async (parte: Caixa): Promise<RelevoPintado> => {
    try {
      return await pintor.pintar(parte, escala)
    } catch (erro: unknown) {
      console.warn('[andar de baixo] a pintura do relevo falhou; ele fica só com as cores', erro)
      return relevoSoCores(relevo)
    }
  }
  return {
    ...nos,
    preparar: async (parte) => {
      pedido += 1
      const meu = pedido
      const nova = await pintar(parte)
      // Outra parte foi pedida, ou a cena saiu, enquanto esta pintava.
      if (solto || meu !== pedido) {
        nova.destruir()
        return
      }
      atual?.destruir()
      atual = nova
      nos.base.addChild(nova.base)
      nos.chao.addChild(nova.chao)
      nos.pedra.addChild(nova.pedra)
      nos.pontes.addChild(nova.pontes)
    },
    soltar: () => {
      solto = true
      pintor.destruir()
      atual?.destruir()
      atual = null
    },
  }
}
