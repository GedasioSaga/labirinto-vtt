import { Container, type Rectangle } from 'pixi.js'
import type { CavernaParaPintar } from '../../texturas/caverna/cenaDaPintura'
import type { MapData } from '../../types/map'
import { aguasAVista, cavernaDoMapa } from './cavernaDoMapa'
import { cavernaAParte, cavernaLisa, type CavernaPintada } from './cavernaNoPalco'
import { criarMargemMolhada } from './margemMolhada'

function soAsCores(caverna: CavernaParaPintar): CavernaPintada {
  const chao = new Container()
  chao.scale.set(caverna.grade)
  const lisa = cavernaLisa(caverna)
  chao.addChild(lisa)
  const rocha = new Container()
  return {
    chao,
    rocha,
    destruir: () => {
      lisa.destroy({ texture: true, textureSource: true })
      for (const no of [chao, rocha]) no.destroy({ children: true })
    },
  }
}

/** Com a umidade da beira da água por cima do piso, como no editor. */
function comAMargem(pintada: CavernaPintada, map: MapData, piso: number): CavernaPintada {
  const margem = criarMargemMolhada()
  if (!margem.atualizar(aguasAVista(map, piso), map.grid)) {
    margem.no.destroy()
    return pintada
  }
  const chao = new Container()
  chao.addChild(pintada.chao, margem.no)
  return {
    chao,
    rocha: pintada.rocha,
    destruir: () => {
      if (!margem.no.destroyed) margem.no.destroy({ children: true })
      pintada.destruir()
      if (!chao.destroyed) chao.destroy()
    },
  }
}

/** A caverna de uma imagem exportada. `nitida: false` (a miniatura): só a cor da pedra e a do chão. `null` = sem caverna no andar. */
export async function cavernaDaImagem(map: MapData, piso: number, quadro: Pick<Rectangle, 'x' | 'y' | 'width' | 'height'>, escala: number, nitida: boolean): Promise<CavernaPintada | null> {
  const caverna = cavernaDoMapa(map, piso)
  if (caverna === null) return null
  if (nitida) {
    try {
      return comAMargem(await cavernaAParte(caverna, { minX: quadro.x, minY: quadro.y, maxX: quadro.x + quadro.width, maxY: quadro.y + quadro.height }, escala), map, piso)
    } catch (erro: unknown) {
      console.warn('[exportar] a caverna da imagem falhou; ela sai só com as cores', erro)
    }
  }
  return comAMargem(soAsCores(caverna), map, piso)
}
