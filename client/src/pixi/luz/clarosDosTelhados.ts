/**
 * O CLARO DAS JANELAS DOS TELHADOS no mapa de luz (30/12/2026). Quem diz quais são é `pixi/telhados/porCimaDoTelhado.ts`.
 *
 * Ele não entra na soma das outras luzes porque o recorte dele é outro: o das outras é o que a jogadora conhece, e o dele é o
 * telhado. O telhado aparece inteiro por cima da névoa, então o claro pode valer nele todo sem mostrar nada que ela já não
 * veja; com o recorte das outras, a janela ficava meio acesa, cortada na linha em que a visão acabava. E do telhado ele não
 * sai: nem para o chão, nem para o telhado do vizinho que só se lembra. A janela é do telhado, e a parede da casa não a barra.
 */
import { Container, Graphics, type Texture } from 'pixi.js'
import type { Light, RegionPoint } from '../../types/map'
import { luzesDoMapa, type FatorDaLuz } from './partePura'
import { matrizRedonda } from './quedas'

export interface TelhadoComJanela {
  readonly pontos: readonly RegionPoint[]
  /** Quanto o telhado passa da sala, em px do mapa. */
  readonly beiral: number
}

export interface JanelasNoMapa {
  readonly luzes: readonly Light[]
  readonly telhados: readonly TelhadoComJanela[]
}

export interface ClarosDosTelhados {
  /** Entra no palco do mapa de luz, por cima dos outros claros. */
  readonly no: Container
  refazer: (janelas: JanelasNoMapa | undefined, fatorDaLuz: FatorDaLuz) => void
}

/** `queda`: a textura da luz redonda (`texturaDaQueda`), de quem cria. */
export function criarClarosDosTelhados(queda: Texture): ClarosDosTelhados {
  const claro = new Graphics()
  claro.label = 'claroDasJanelas'
  claro.blendMode = 'add'
  const telhado = new Graphics()
  const no = new Container()
  no.addChild(claro, telhado)
  return {
    no,
    refazer(janelas, fatorDaLuz) {
      claro.clear()
      telhado.clear()
      const luzes = luzesDoMapa(janelas?.luzes ?? [], [], fatorDaLuz)
      if (janelas === undefined || luzes.length === 0) {
        claro.mask = null
        return
      }
      for (const { x, y, raio, cor, forca, poligono } of luzes) claro.poly(poligono, true).fill({ texture: queda, matrix: matrizRedonda(x, y, raio), textureSpace: 'global', color: cor, alpha: forca })
      for (const { pontos, beiral } of janelas.telhados)
        telhado
          .poly(pontos.map(({ x, y }) => ({ x, y })), true)
          .fill(0xffffff)
          .stroke({ color: 0xffffff, width: beiral * 2, join: 'round' })
      if (claro.mask !== telhado) claro.setMask({ mask: telhado })
    },
  }
}
