/**
 * O QUE É DO MESTRE NO MAPA (P46), em caixas: onde a cidade com mar não nasce e até onde o mar dela pode ir sem cobrir nada. Entra tudo
 * o que ele põe com a mão, de todo piso; a ficha e o pino não, porque saem andando. Pura.
 */
import { caixaDoAlvo } from '../../../lib/baldeDeTextura'
import { caixaDaPeca } from '../../../lib/foraDoMapa/caixas'
import type { EntidadePorTipo } from '../../../lib/tiposDoEditor'
import type { MapData, RegionPoint } from '../../../types/map'
import type { SelectionKind } from '../../../types/tools'
import { caixaDoCavado } from '../../caverna/malha'
import { caixaDasAlturas } from '../../relevo/dePe'
import { caixaDosPontos, caixasSeTocam, type Caixa, type Ponto } from '../contas'

/** A caixa de cada coisa, em casas de `grade` px. O chão que fica embaixo de tudo (`noFundo`) é a grama, e não conta. */
export function caixasDoMestre(map: MapData, grade: number): Caixa[] {
  const caixas: Caixa[] = []
  const por = (b: ReturnType<typeof caixaDaPeca>): void => {
    if (b !== null) caixas.push([b.minX / grade, b.minY / grade, b.maxX / grade, b.maxY / grade])
  }
  const porTodas = <K extends SelectionKind>(tipo: K, lista: readonly EntidadePorTipo[K][] = []): void => {
    for (const item of lista) por(caixaDaPeca(tipo, item, map.grid))
  }
  const porTraco = (pontos: readonly RegionPoint[], folga = 0): void => {
    if (pontos.length > 0) caixas.push(caixaDosPontos(pontos.map((p): Ponto => [p.x / grade, p.y / grade]), folga / grade))
  }
  porTodas('wall', map.walls)
  porTodas('region', map.regions)
  porTodas('prop', map.props)
  porTodas('drawing', map.drawings)
  porTodas('stair', map.stairs)
  porTodas('agua', map.aguas)
  porTodas('trilho', map.trilhos)
  porTodas('abismo', map.abismos)
  porTodas('barranco', map.barranco?.riscos)
  porTodas('carimbo', map.carimbos)
  porTodas('floor', map.floor.filter((p) => p.noFundo !== true))
  por(caixaDoCavado(map.cavernas))
  por(caixaDasAlturas(map))
  for (const { points } of map.lines) porTraco(points)
  for (const { pontos, raio } of map.penhascos ?? []) porTraco(pontos, raio)
  for (const t of map.texturas ?? []) {
    if (t.tipo === 'pincel') porTraco(t.pontos, t.raio)
    else if (t.tipo === 'balde') por(caixaDoAlvo(t.alvo, map.regions, map.drawings))
  }
  return caixas
}

/** Dá para o terreno ir a `nova` sem cobrir nada do mestre? O que já tocava em algum de `eram` não conta: já estava na cidade. */
const semCobrir = (doMestre: readonly Caixa[], nova: Caixa, eram: readonly Caixa[]): boolean =>
  !doMestre.some((c) => caixasSeTocam(c, nova) && !eram.some((era) => caixasSeTocam(c, era)))

/** O que a cidade com mar pergunta do que é do mestre. `antiga` = o lugar da que sai: o que ele pôs nele fica por conta dele. */
export interface VaoLivre {
  readonly cabeEm: (nova: Caixa) => boolean
  /** O lugar esticado até as bordas do mapa, de cada lado em que não há nada dele: o mar que acaba antes é cortado em linha reta na grama. */
  readonly ateAsBordas: (lugar: Caixa, fim: Ponto, soParaAFrente: boolean) => Caixa
  /** Onde acaba tudo o que é dele, à direita e embaixo. */
  readonly fimDele: Ponto
}

export function vaoLivre(doMestre: readonly Caixa[], antiga?: Caixa): VaoLivre {
  const eram = antiga === undefined ? [] : [antiga]
  return {
    cabeEm: (nova) => semCobrir(doMestre, nova, eram),
    ateAsBordas: (lugar, [fimX, fimY], soParaAFrente) => {
      const esticadas: readonly ((c: Caixa) => Caixa)[] = [
        ([x0, y0, x1, y1]) => [x0, y0, Math.max(x1, fimX), y1],
        ([x0, y0, x1, y1]) => [x0, y0, x1, Math.max(y1, fimY)],
        ...(soParaAFrente ? [] : [([, y0, x1, y1]: Caixa): Caixa => [0, y0, x1, y1], ([x0, , x1, y1]: Caixa): Caixa => [x0, 0, x1, y1]]),
      ]
      return esticadas.reduce((atual, esticar) => (semCobrir(doMestre, esticar(atual), [...eram, atual]) ? esticar(atual) : atual), lugar)
    },
    fimDele: [Math.max(0, ...doMestre.map((c) => c[2])), Math.max(0, ...doMestre.map((c) => c[3]))],
  }
}
