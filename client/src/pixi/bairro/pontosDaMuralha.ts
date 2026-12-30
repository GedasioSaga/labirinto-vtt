/**
 * AS QUINAS DA MURALHA ESCOLHIDA (P32), no modo Mover: puxar uma mostra o muro novo debaixo da mão e, ao soltar, vira um
 * gesto só. O muro do mapa fica no lugar até lá: refazê-lo a cada passo da mão encheria a beira de casas que vão sair.
 */
import type { Ponto } from '../../regras/cidade/contas'
import { fazerNaCidade } from '../../stores/cidade/fazerACidade'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, RegionPoint } from '../../types/map'
import type { MuralhaDoMapa } from '../../types/mapa/cidade'
import { gradeDaCidade } from './noPonto'
import { riscarAMuralha, riscarQuinas, type Pena } from './riscos'

/** Quanto a mão pode errar a quina, em px da tela. */
const PEGA_ATE_PX = 14

/** O que a mão puxa no que está escolhido: as quinas da muralha ou a alça da ilha. */
export interface PontosDaMuralha {
  /** `true` = havia um ponto debaixo da mão, e o arrasto é dele. */
  pegar: (p: RegionPoint, umPx: number) => boolean
  puxando: () => boolean
  levar: (p: RegionPoint) => void
  /** Soltou: o muro novo vai para a conta, e a prévia fica até ele chegar. */
  soltar: () => void
  largar: () => void
  /** A prévia do muro, ou as quinas do que está escolhido. */
  riscar: (pena: Pena, map: MapData) => void
}

function muralhaNaMao(map: MapData): MuralhaDoMapa | undefined {
  const { escolhido, modo } = useFerramentaDoBairro.getState()
  if (escolhido?.tipo !== 'muralha' || modo !== 'mover' || useMapStore.getState().activeTool !== 'bairro') return undefined
  return map.cidade?.muralhas?.find((m) => m.id === escolhido.id)
}

export function criarPontosDaMuralha(aoMudar: () => void): PontosDaMuralha {
  let quina: { readonly muralha: number; readonly qual: number; readonly em: Ponto; readonly andou: boolean; readonly solta: boolean } | null = null

  return {
    pegar(p, umPx) {
      const { map } = useMapStore.getState()
      const muralha = muralhaNaMao(map)
      if (muralha === undefined) return false
      const grade = gradeDaCidade(map)
      const perto = muralha.p.map(([x, y], qual) => ({ qual, d: Math.hypot(x * grade - p.x, y * grade - p.y) })).sort((a, b) => a.d - b.d)[0]
      if (perto === undefined || perto.d > PEGA_ATE_PX * umPx) return false
      quina = { muralha: muralha.id, qual: perto.qual, em: muralha.p[perto.qual], andou: false, solta: false }
      return true
    },
    puxando: () => quina !== null && !quina.solta,
    levar(p) {
      if (quina === null || quina.solta) return
      const grade = gradeDaCidade(useMapStore.getState().map)
      quina = { ...quina, em: [p.x / grade, p.y / grade], andou: true }
      aoMudar()
    },
    soltar() {
      if (quina === null || quina.solta) return
      if (!quina.andou) {
        quina = null
        return
      }
      const esta = { ...quina, solta: true }
      quina = esta
      const [x, y] = esta.em
      fazerNaCidade({ tipo: 'mudarMuralha', id: esta.muralha, muda: { quinaMovida: [esta.qual, x, y] } }, {
        onda: { x, y },
        aoAcabar() {
          if (quina !== esta) return
          quina = null
          aoMudar()
        },
      })
    },
    largar() {
      quina = null
    },
    riscar(pena, map) {
      const muralha = muralhaNaMao(map)
      if (muralha === undefined) return
      const puxada = quina?.muralha === muralha.id && quina.andou ? quina : null
      const p = puxada === null ? muralha.p : muralha.p.map((v, i): Ponto => (i === puxada.qual ? puxada.em : v))
      if (puxada !== null) riscarAMuralha(pena, map, { ...muralha, p })
      riscarQuinas(pena, p, gradeDaCidade(map), puxada?.qual)
    },
  }
}
