/**
 * A LUZ E O APAGAR da ferramenta Caverna: o clique põe uma luz (tecla L) ou escolhe a que está ali, e o Apagar (tecla X) tira só o que ela
 * pôs. A rocha, o chão, a água da outra ferramenta e o objeto comum ficam. O contorno dourado diz antes o que o clique vai pegar.
 */
import type { Graphics } from 'pixi.js'
import { propCorners } from '../../lib/objectTransform'
import { contornoDaAgua } from '../../regras/caverna/aguaDaCaverna'
import { aguaTocada, daCavernaNoPonto, luzTocada, type DaCaverna } from '../../regras/caverna/luzDaCaverna'
import { useFerramentaDaCaverna } from '../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import type { RegionPoint } from '../../types/map'
import { LATAO } from '../bairro/riscos'

export const noPonto = (p: RegionPoint): DaCaverna | null => {
  const { map, pisoAtivo } = useMapStore.getState()
  return daCavernaNoPonto(map, pisoAtivo, p)
}

/** Escolhe para o cartão a água ou a luz deste ponto. `false` = não há nenhuma. */
export function escolherNoPonto(p: RegionPoint): boolean {
  const achada = noPonto(p)
  useFerramentaDaCaverna.getState().tocar(achada)
  return achada !== null
}

/** O contorno dourado em volta da água ou da luz. `z` = um px da tela em px de mundo. */
export function riscarDaCaverna(g: Graphics, z: number, qual: DaCaverna | null): void {
  const { map } = useMapStore.getState()
  const luz = luzTocada(map, qual)
  const agua = aguaTocada(map, qual)
  const traco = { width: 2 * z, color: LATAO, join: 'round' as const }
  if (luz !== null) g.poly(propCorners(luz), true).stroke(traco)
  if (agua !== null) g.poly([...contornoDaAgua(agua, map.grid)], agua.tipo !== 'rio').stroke(traco)
}

export interface ApagarNaMao {
  readonly comecar: (p: RegionPoint) => void
  readonly mover: (pontos: readonly RegionPoint[]) => void
  /** Largou sem ter tirado nada: o recado diz o que o Apagar tira. */
  readonly soltar: () => void
  readonly desistir: () => void
  readonly apagando: () => boolean
}

let gestos = 0

/** O Apagar: cada coisa sai na hora em que a mão passa por ela, e o gesto inteiro é um passo só do desfazer. */
export function criarApagarNaMao(): ApagarNaMao {
  let gesto: { readonly juntar: string; tirou: number } | null = null
  function passar(p: RegionPoint): void {
    const achada = gesto === null ? null : noPonto(p)
    if (gesto !== null && achada !== null && useMapStore.getState().apagarDaCaverna(achada, gesto.juntar)) gesto.tirou += 1
  }
  return {
    comecar(p) {
      gestos += 1
      gesto = { juntar: `apagar-da-caverna-${gestos}`, tirou: 0 }
      passar(p)
    },
    mover: (pontos) => pontos.forEach(passar),
    soltar() {
      if (gesto === null) return
      const { tirou } = gesto
      gesto = null
      useFerramentaDaCaverna.getState().dizer(tirou > 0 ? '' : 'Aqui não há água nem luz da Caverna. A rocha sai com o Encher e o Cavar; os outros objetos, com a Borracha.')
    },
    desistir() {
      gesto = null
    },
    apagando: () => gesto !== null,
  }
}
