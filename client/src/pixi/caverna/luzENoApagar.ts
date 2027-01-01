/**
 * A LUZ E O APAGAR da ferramenta Caverna: o clique põe uma luz (tecla L) ou escolhe a que está ali, e o Apagar (tecla X) tira só o que ela
 * pôs. A rocha, o chão, a água da outra ferramenta e o objeto comum ficam. O contorno dourado diz antes o que o clique vai pegar.
 */
import type { Graphics } from 'pixi.js'
import { propCorners } from '../../lib/objectTransform'
import { contornoDaAgua } from '../../regras/caverna/aguaDaCaverna'
import { aguaTocada, daCavernaNoPonto, ligacaoTocada, luzTocada, type DaCaverna } from '../../regras/caverna/luzDaCaverna'
import { useFerramentaDaCaverna } from '../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import type { RegionPoint } from '../../types/map'
import { LATAO } from '../bairro/riscos'
import { gradeDaCaverna } from '../../regras/caverna/noMapa'
import { cantosDaLigacao } from './riscosDaCaverna'

/** `comPontes: false` = quem põe luz ou pinta água em cima da ponte não a escolhe. */
export const noPonto = (p: RegionPoint, comPontes = true): DaCaverna | null => {
  const { map, pisoAtivo } = useMapStore.getState()
  return daCavernaNoPonto(map, pisoAtivo, p, comPontes)
}

/** Escolhe para o cartão a água, a luz ou a ponte deste ponto. `false` = não há nenhuma. */
export function escolherNoPonto(p: RegionPoint, comPontes = true): boolean {
  const achada = noPonto(p, comPontes)
  useFerramentaDaCaverna.getState().tocar(achada)
  return achada !== null
}

/** O contorno dourado em volta da água, da luz ou da ponte. `z` = um px da tela em px de mundo; `leva` = quanto a mão já a levou, em px de mundo. */
export function riscarDaCaverna(g: Graphics, z: number, qual: DaCaverna | null, leva: RegionPoint = { x: 0, y: 0 }): void {
  const levados = (pontos: readonly RegionPoint[]): RegionPoint[] => pontos.map(({ x, y }) => ({ x: x + leva.x, y: y + leva.y }))
  const { map, pisoAtivo } = useMapStore.getState()
  const luz = luzTocada(map, qual)
  const ligacao = ligacaoTocada(map, pisoAtivo, qual)
  const agua = aguaTocada(map, qual)
  const traco = { width: 2 * z, color: LATAO, join: 'round' as const }
  if (luz !== null) g.poly(levados(propCorners(luz)), true).stroke(traco)
  if (ligacao !== null) g.poly(levados(cantosDaLigacao(ligacao, gradeDaCaverna(map, pisoAtivo))), true).stroke(traco)
  if (agua !== null) g.poly(contornoDaAgua(agua, map.grid).map((v, k) => v + (k % 2 === 0 ? leva.x : leva.y)), agua.tipo !== 'rio').stroke(traco)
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
      useFerramentaDaCaverna.getState().dizer(tirou > 0 ? '' : 'Aqui não há ponte, água nem luz da Caverna. A rocha sai com o Encher e o Cavar; os outros objetos, com a Borracha.')
    },
    desistir() {
      gesto = null
    },
    apagando: () => gesto !== null,
  }
}
