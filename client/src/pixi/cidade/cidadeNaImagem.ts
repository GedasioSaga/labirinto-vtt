import { Container, Graphics, type Rectangle } from 'pixi.js'
import { portoesDePe } from '../../regras/cidade/portoes'
import type { MapData } from '../../types/map'
import { cidadeDoMapa } from './cenaDaCidade'
import { cidadeAParte, silhuetaDasCasas } from './cidadeNoPalco'
import { desenharPortoes } from './portoesNoPalco'
import { criarRuasLisas } from './ruasLisas'

export interface CidadeNaImagem {
  /** As dunas em volta, por baixo de tudo. */
  readonly terreno: Container
  readonly ruas: Container
  readonly quintal: Container
  readonly telhados: Container
  destruir: () => void
}

/** A cidade de uma imagem exportada. `nitida: false` (a miniatura): só a rua lisa, o retângulo e a cor de cada casa. `null` = sem casas, ou a pintura falhou. */
export async function cidadeDaImagem(map: MapData, quadro: Pick<Rectangle, 'x' | 'y' | 'width' | 'height'>, escala: number, nitida: boolean): Promise<CidadeNaImagem | null> {
  const cidade = cidadeDoMapa(map)
  if (cidade === null) return null
  const portoes = [...portoesDePe(map).values()]
  const comPortoes = (telhados: Container): void => {
    if (portoes.length === 0) return
    const g = new Graphics()
    desenharPortoes(g, portoes)
    telhados.addChild(g)
  }
  if (nitida) {
    try {
      const pintada = await cidadeAParte(cidade, { minX: quadro.x, minY: quadro.y, maxX: quadro.x + quadro.width, maxY: quadro.y + quadro.height }, escala)
      comPortoes(pintada.telhados)
      return pintada
    } catch (erro: unknown) {
      console.warn('[exportar] a cidade da imagem falhou; ela sai só com a cor das casas', erro)
    }
  }
  const telhados = new Container()
  telhados.scale.set(cidade.grade)
  telhados.addChild(silhuetaDasCasas(cidade))
  comPortoes(telhados)
  const ruas = new Container()
  ruas.scale.set(cidade.grade)
  const lisas = criarRuasLisas()
  lisas.acertar(cidade)
  ruas.addChild(lisas.no)
  const [terreno, quintal] = [new Container(), new Container()]
  return { terreno, ruas, quintal, telhados, destruir: () => [terreno, ruas, quintal, telhados].forEach((no) => no.destroy({ children: true })) }
}
