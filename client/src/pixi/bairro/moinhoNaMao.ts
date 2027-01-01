/**
 * O MOINHO NA MÃO em A cidade e com a Selecionar: arrastando, só a roda dele anda na tela; ao soltar, vira um gesto só. Com a Selecionar ele
 * vem do clique; com a Bairro, no modo Mover, é preciso escolhê-lo antes, porque ali o arrasto solto anda no mapa.
 */
import type { Ponto } from '../../regras/cidade/contas'
import { moinhoPeloNumero, type Moinho } from '../../regras/cidade/moinho'
import { fazerNaCidade } from '../../stores/cidade/fazerACidade'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, RegionPoint } from '../../types/map'
import { gradeDaCidade, moinhoNoPonto } from './noPonto'
import type { PontosDaMuralha } from './pontosDaMuralha'
import { contornoDoMoinho, riscarAPeca } from './riscos'

/** Quanto a mão pode tremer e ainda ser um clique, em px da tela. */
const TREMOR_PX = 4

interface NaMao {
  readonly moinho: Moinho
  readonly tremor: number
  /** Onde a mão pegou, em px do mundo. */
  readonly de: RegionPoint
  /** O lugar novo, em casas da grade da cidade; `null` = ainda não andou. */
  readonly em: Ponto | null
  readonly solta: boolean
}

/** O moinho escolhido, se é ele que está debaixo da mão. */
function escolhidoNoPonto(map: MapData, p: RegionPoint): Moinho | null {
  const { escolhido, modo } = useFerramentaDoBairro.getState()
  const { activeTool, pisoAtivo } = useMapStore.getState()
  if (escolhido?.tipo !== 'moinho' || pisoAtivo !== 0 || (activeTool === 'bairro' ? modo !== 'mover' : activeTool !== 'select')) return null
  return moinhoNoPonto(map, p)?.id === escolhido.id ? moinhoPeloNumero(map.cidade, escolhido.id) : null
}

export function criarMoinhoNaMao(aoMudar: () => void): PontosDaMuralha {
  let mao: NaMao | null = null

  return {
    pegar(p, umPx) {
      const moinho = escolhidoNoPonto(useMapStore.getState().map, p)
      if (moinho === null) return false
      mao = { moinho, tremor: TREMOR_PX * umPx, de: { x: p.x, y: p.y }, em: null, solta: false }
      return true
    },
    puxando: () => mao !== null && !mao.solta,
    levar(p) {
      if (mao === null || mao.solta) return
      const { de, em, tremor, moinho: { x, y } } = mao
      if (em === null && Math.hypot(p.x - de.x, p.y - de.y) < tremor) return
      const grade = gradeDaCidade(useMapStore.getState().map)
      mao = { ...mao, em: [x + (p.x - de.x) / grade, y + (p.y - de.y) / grade] }
      aoMudar()
    },
    soltar() {
      if (mao === null || mao.solta) return
      const { em, moinho: { id } } = mao
      if (em === null) {
        mao = null
        return
      }
      const esta = { ...mao, solta: true }
      mao = esta
      fazerNaCidade({ tipo: 'mudarMoinho', id, muda: { em } }, {
        onda: { x: em[0], y: em[1] },
        aoAcabar() {
          if (mao !== esta) return
          mao = null
          aoMudar()
        },
      })
    },
    largar() {
      mao = null
    },
    riscar(pena, map) {
      if (mao === null || mao.em === null) return
      const [x, y] = mao.em
      riscarAPeca(pena, gradeDaCidade(map), contornoDoMoinho({ ...mao.moinho, x, y }))
    },
  }
}
