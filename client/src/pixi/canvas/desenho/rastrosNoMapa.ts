import type { Container } from 'pixi.js'
import { rastrosDe, rastrosQueValem } from '../../../regras/rastros'
import { useMapStore } from '../../../stores/mapStore'
import { useRastrosStore } from '../../../stores/rastrosStore'
import { cenaAbertaDaVida } from '../../../stores/vidaStore'
import { criarRastrosDoMapa } from '../../rastrosDoMapa'

/**
 * RASTROS NO MAPA DO MESTRE (mecânica 1): as marcas da cena aberta no piso em edição, na faixa `rastrosDoMapa`
 * (logo abaixo da gente). O desenho é o de `pixi/rastrosDoMapa.ts`, o mesmo da jogadora; o mestre vê todas as que
 * valem (todo tipo ligado, de quem quer que ande), a jogadora só as que vê. Rastros desligados no mapa: nada.
 */
export interface ContextoDosRastrosNoMapa {
  /** O container da faixa `rastrosDoMapa` (`canvas/camadasDoMapa.ts`). */
  camada: Container
  /** As marcas e as peças (pés, gotas, riscos) que a camada mostra agora. */
  aoDesenhar?: (quantas: number, pecas: number) => void
}

export interface RastrosNoMapa {
  destruir(): void
}

export function criarRastrosNoMapa(ctx: ContextoDosRastrosNoMapa): RastrosNoMapa {
  const desenho = criarRastrosDoMapa({ pai: ctx.camada, aoDesenhar: ctx.aoDesenhar })
  const desenhar = (): void => {
    const { map, pisoAtivo } = useMapStore.getState()
    const config = rastrosDe(map.rastros)
    const daCena = useRastrosStore.getState().porCena.get(cenaAbertaDaVida()) ?? []
    desenho.mostrar(rastrosQueValem(daCena, Date.now(), { config, piso: pisoAtivo }), config.duracaoMin, map.grid)
  }
  desenhar()
  const pararRastros = useRastrosStore.subscribe((estado, antes) => {
    if (estado.porCena !== antes.porCena) desenhar()
  })
  const pararMapa = useMapStore.subscribe((estado, antes) => {
    const mudou =
      estado.map.id !== antes.map.id ||
      estado.map.rastros !== antes.map.rastros ||
      estado.map.grid !== antes.map.grid ||
      estado.pisoAtivo !== antes.pisoAtivo
    if (mudou) desenhar()
  })
  return {
    destruir() {
      pararRastros()
      pararMapa()
      desenho.destruir()
    },
  }
}
