import { Container, type Rectangle } from 'pixi.js'
import type { MapData } from '../../types/map'
import { cidadeDoMapa } from './cenaDaCidade'
import { cidadeAParte, silhuetaDasCasas } from './cidadeNoPalco'

export interface CidadeNaImagem {
  readonly quintal: Container
  readonly telhados: Container
  destruir: () => void
}

/** A cidade de uma imagem exportada. `nitida: false` (a miniatura): só o retângulo e a cor de cada casa. `null` = sem casas, ou a pintura falhou. */
export async function cidadeDaImagem(map: MapData, quadro: Pick<Rectangle, 'x' | 'y' | 'width' | 'height'>, escala: number, nitida: boolean): Promise<CidadeNaImagem | null> {
  const cidade = cidadeDoMapa(map)
  if (cidade === null) return null
  if (nitida) {
    try {
      return await cidadeAParte(cidade, { minX: quadro.x, minY: quadro.y, maxX: quadro.x + quadro.width, maxY: quadro.y + quadro.height }, escala)
    } catch (erro: unknown) {
      console.warn('[exportar] a cidade da imagem falhou; ela sai só com a cor das casas', erro)
    }
  }
  const telhados = new Container()
  telhados.scale.set(cidade.grade)
  telhados.addChild(silhuetaDasCasas(cidade.casas))
  const quintal = new Container()
  return { quintal, telhados, destruir: () => [quintal, telhados].forEach((no) => no.destroy({ children: true })) }
}
