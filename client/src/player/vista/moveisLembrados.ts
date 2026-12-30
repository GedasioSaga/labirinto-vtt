/**
 * OS MÓVEIS NA LEMBRANÇA, NA TELA DELA (30/12/2026): os que o recorte manda à parte (`MapData.moveisLembrados`), logo embaixo dos que
 * ela vê agora. Quem apaga é a névoa por cima, como na planta lembrada. Só o desenho: sem chama, sem som, sem sombra e sem toque.
 */
import { Container, Graphics } from 'pixi.js'
import { visibleProps } from '../../lib/layers'
import type { MapData, Prop } from '../../types/map'
import { createPropLooksRenderer } from '../../pixi/drawPropLooks'
import { drawPropSilhouettes } from '../../pixi/drawPropSilhouettes'
import { alturasDasCoisas } from '../../regras/interior/alturaDoTampo'
import { objetoPassaDaBorda } from '../recorteDosMoveis'
import { temSilhueta } from './constantes'

interface ComoDesenhar {
  readonly escala: number
  readonly resolucao: number
  readonly imagemDaMesa: Parameters<ReturnType<typeof createPropLooksRenderer>['draw']>[5]
}

export interface MoveisLembradosNaCena {
  /** A faixa `moveisLembrados`, sob a névoa. */
  readonly camada: Container
  readonly rotulos: Container
  /** Lista vazia também passa: limpa o que saiu. Devolve se algum passa da borda do mapa. */
  desenhar(map: MapData, como: ComoDesenhar): boolean
  destruir(): void
}

export function criarMoveisLembrados(): MoveisLembradosNaCena {
  const camada = new Container()
  camada.label = 'moveisLembrados'
  camada.eventMode = 'none'
  const [silhuetas, imagens, rotulos] = [new Graphics(), new Container(), new Container()]
  camada.addChild(silhuetas, imagens, rotulos)
  const looks = createPropLooksRenderer()
  return {
    camada,
    rotulos,
    desenhar(map, { escala, resolucao, imagemDaMesa }) {
      const lista: readonly Prop[] = map.moveisLembrados === undefined ? [] : visibleProps(map.moveisLembrados, map.hiddenLayers)
      const vista = map.vistaDosMoveis
      drawPropSilhouettes(silhuetas, lista.filter(temSilhueta), escala, resolucao, vista, map.grid, undefined, alturasDasCoisas([...lista, ...map.props], vista))
      looks.draw(imagens, rotulos, lista, map.grid, escala, imagemDaMesa, undefined, vista)
      const [largura, altura] = [map.width * map.grid, map.height * map.grid]
      return lista.some((p) => objetoPassaDaBorda(p, largura, altura))
    },
    destruir: () => looks.destruir(),
  }
}
