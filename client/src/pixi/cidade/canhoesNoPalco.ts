/** OS CANHÕES DA MURALHA, por cima da passarela: o móvel de sempre fica embaixo do muro, onde ninguém o veria. O mesmo desenho no editor e na tela da jogadora. */
import { Container, Graphics } from 'pixi.js'
import { visibleProps } from '../../lib/layers'
import { canhoesEmCimaDoMuro } from '../../regras/cidade/canhoesNaMuralha'
import type { MapData, Prop } from '../../types/map'
import { drawPropSilhouettes } from '../drawPropSilhouettes'

export interface CanhoesNoPalco {
  readonly no: Container
  /** `props` = os da cena e, na tela dela, os que ela só lembra. */
  mostrar: (map: MapData, props: readonly Prop[]) => void
  /** O fio do desenho é em pixels de tela: muda com o zoom. */
  ajustarOZoom: (zoom: number) => void
}

/** O que a jogadora não vê fica meio apagado para o mestre. */
const APAGADO = 0.5
/** O fio só se refaz quando o zoom mudou tanto assim. */
const OUTRO_ZOOM = 1.4

export function criarCanhoesNoPalco(): CanhoesNoPalco {
  const no = new Container({ label: 'canhoesDaMuralha', eventMode: 'none' })
  const [aVista, escondidos] = [new Graphics(), new Graphics({ alpha: APAGADO })]
  no.addChild(aVista, escondidos)
  let naTela: { readonly map: MapData; readonly canhoes: readonly Prop[] } | null = null
  let zoom = 1
  function pintar(): void {
    if (naTela === null) return
    const { map, canhoes } = naTela
    const pinta = (g: Graphics, quais: readonly Prop[]): number => drawPropSilhouettes(g, quais, zoom, 1, map.vistaDosMoveis, map.grid)
    pinta(aVista, canhoes.filter((p) => p.secret !== true))
    pinta(escondidos, canhoes.filter((p) => p.secret === true))
  }
  return {
    no,
    mostrar(map, props) {
      const canhoes = canhoesEmCimaDoMuro(map, visibleProps([...props], map))
      const antes = naTela?.canhoes ?? []
      const iguais = canhoes.length === antes.length && canhoes.every((c, i) => c === antes[i]) && naTela?.map.vistaDosMoveis === map.vistaDosMoveis
      naTela = { map, canhoes }
      if (!iguais) pintar()
    },
    ajustarOZoom(novo) {
      if (!Number.isFinite(novo) || novo <= 0 || Math.max(novo / zoom, zoom / novo) < OUTRO_ZOOM) return
      zoom = novo
      if (naTela !== null && naTela.canhoes.length > 0) pintar()
    },
  }
}
