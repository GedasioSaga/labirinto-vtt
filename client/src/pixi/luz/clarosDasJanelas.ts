/** O CLARO DAS JANELAS no chão (22/12/2026, item 13), o mesmo desenho no editor e no jogador. VAZIO até a frente A2 encher. */
import type { Container } from 'pixi.js'
import type { QuandoDoSol } from '../../regras/sombra/sol'
import type { MapData } from '../../types/map'

export interface ClarosDasJanelasNoMapa {
  /** Todo quadro: só refaz quando muda o mapa ou o sol. */
  atualizar(map: MapData, quando: QuandoDoSol): void
  destruir(): void
}

export function criarClarosDasJanelas(_no: Container): ClarosDasJanelasNoMapa {
  return { atualizar: () => undefined, destruir: () => undefined }
}
