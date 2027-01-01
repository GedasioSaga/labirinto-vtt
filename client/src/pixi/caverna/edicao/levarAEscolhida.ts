/**
 * LEVAR COM A MÃO o que está escolhido na caverna, no modo Mover: o salão, o túnel, o nível e o abismo de meio em meio quadrado, e a água, a luz e
 * a ponte livres. Enquanto a mão anda só o contorno vai com ela; o mapa muda uma vez, ao soltar, e é um passo só do Ctrl+Z.
 */
import type { Graphics } from 'pixi.js'
import { CELULAS } from '../../../regras/caverna/malha'
import { gradeDaCaverna } from '../../../regras/caverna/noMapa'
import { celulasDe, contornoDasCelulas, tem } from '../../../regras/caverna/partes/celulas'
import { comprimento, type Ponto } from '../../../regras/cidade/contas'
import { useFerramentaDaCaverna } from '../../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../../stores/mapStore'
import { mudarAParte, parteEscolhida } from '../../../stores/parteEscolhida'
import type { RegionPoint } from '../../../types/map'
import type { ParteDaCaverna } from '../../../types/mapa/caverna'
import { LATAO } from '../../bairro/riscos'
import { noPonto, riscarDaCaverna } from '../luzENoApagar'

/** Quanto a mão pode tremer e ainda ser um clique, em px da tela. */
const TREMOR_PX = 4
const TINTA = 0x0c0a08

export interface LevarAEscolhida {
  /** `true` = o aperto caiu no que está escolhido: o arrasto é daqui. */
  readonly pegar: (p: RegionPoint) => boolean
  readonly levando: () => boolean
  readonly mover: (p: RegionPoint) => void
  /** `false` = a mão não saiu do lugar: foi um clique. */
  readonly soltar: () => boolean
  readonly desistir: () => void
  readonly riscar: (g: Graphics, z: number) => void
}

const contornos = new WeakMap<ParteDaCaverna, readonly (readonly Ponto[])[]>()
function contornoDa(parte: ParteDaCaverna): readonly (readonly Ponto[])[] {
  const pronto = contornos.get(parte) ?? contornoDasCelulas(celulasDe(parte))
  contornos.set(parte, pronto)
  return pronto
}

export function criarLevarAEscolhida(): LevarAEscolhida {
  let arrasto: { readonly de: RegionPoint; readonly parte: boolean; leva: Ponto; andou: boolean } | null = null
  const grade = (): number => {
    const { map, pisoAtivo } = useMapStore.getState()
    return gradeDaCaverna(map, pisoAtivo)
  }

  return {
    pegar(p) {
      const { modo, tocada, mexer } = useFerramentaDaCaverna.getState()
      if (modo !== 'mover' || mexer !== 'nada') return false
      const parte = parteEscolhida()
      const g = grade()
      const naParte = parte !== null && parte.trancada !== true && tem(celulasDe(parte), Math.floor((p.x / g) * CELULAS), Math.floor((p.y / g) * CELULAS))
      const aqui = tocada === null ? null : noPonto(p)
      if (!naParte && (aqui === null || aqui.que !== tocada?.que || aqui.id !== tocada.id)) return false
      arrasto = { de: { x: p.x, y: p.y }, parte: naParte, leva: [0, 0], andou: false }
      return true
    },
    levando: () => arrasto !== null,
    mover(p) {
      if (arrasto === null) return
      const [dx, dy] = [p.x - arrasto.de.x, p.y - arrasto.de.y]
      if (!arrasto.andou && comprimento(dx, dy) * useMapStore.getState().camera.scale < TREMOR_PX) return
      arrasto.andou = true
      const g = grade()
      const preso = (v: number): number => Math.round((v / g) * CELULAS) / CELULAS
      arrasto.leva = arrasto.parte ? [preso(dx), preso(dy)] : [dx / g, dy / g]
    },
    soltar() {
      const feito = arrasto
      arrasto = null
      if (feito === null || !feito.andou) return false
      const [dx, dy] = feito.leva
      const { tocada, dizer } = useFerramentaDaCaverna.getState()
      if (feito.parte) mudarAParte({ como: 'mover', dx, dy })
      else if (tocada !== null) dizer(useMapStore.getState().moverDaCaverna(tocada, dx, dy))
      return true
    },
    desistir() {
      arrasto = null
    },
    riscar(g, z) {
      const quadrado = grade()
      const [dx, dy] = arrasto?.leva ?? [0, 0]
      const { tocada } = useFerramentaDaCaverna.getState()
      if (tocada !== null) riscarDaCaverna(g, z, tocada, { x: dx * quadrado, y: dy * quadrado })
      const parte = parteEscolhida()
      if (parte === null) return
      for (const volta of contornoDa(parte)) {
        const naTela = volta.map(([x, y]) => ({ x: (x + dx) * quadrado, y: (y + dy) * quadrado }))
        g.poly(naTela, true).fill({ color: LATAO, alpha: arrasto?.andou === true ? 0.22 : 0.1 })
        g.poly(naTela, true).stroke({ width: 4 * z, color: TINTA, alpha: 0.55, join: 'round' })
        g.poly(naTela, true).stroke({ width: 2 * z, color: LATAO, join: 'round' })
      }
    },
  }
}
