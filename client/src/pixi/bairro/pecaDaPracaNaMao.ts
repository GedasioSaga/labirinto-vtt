/**
 * A PEÇA DA PRAÇA NA MÃO: arrastando, só o contorno dela anda na tela; ao soltar, vira um gesto só. Com a Selecionar ela vem do clique; com a
 * Bairro, no modo Mover, é preciso escolhê-la antes, porque ali o arrasto solto anda no mapa.
 */
import { contornoDaPeca, lugarNaPraca, pecaEscolhida, type PecaNoMapa } from '../../regras/cidade/pecasDaPraca'
import type { Ponto } from '../../regras/cidade/contas'
import { fazerNaCidade } from '../../stores/cidade/fazerACidade'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, RegionPoint } from '../../types/map'
import type { PracaDoBairro } from '../../types/mapa/cidade'
import { gradeDaCidade, pecaDaPracaNoPonto } from './noPonto'
import type { PontosDaMuralha } from './pontosDaMuralha'
import { riscarAPeca } from './riscos'

/** Quanto a mão pode tremer e ainda ser um clique, em px da tela. */
const TREMOR_PX = 4

interface NaMao {
  readonly peca: PecaNoMapa
  readonly praca: PracaDoBairro
  readonly tremor: number
  /** Onde a mão pegou, em px do mundo. */
  readonly de: RegionPoint
  /** O lugar novo, em casas a partir do meio da praça; `null` = ainda não andou. */
  readonly em: Ponto | null
  readonly solta: boolean
}

/** A peça escolhida, se é ela que está debaixo da mão. */
function escolhidaNoPonto(map: MapData, p: RegionPoint): PecaNoMapa | null {
  const { escolhido, modo } = useFerramentaDoBairro.getState()
  const { activeTool, pisoAtivo } = useMapStore.getState()
  if (escolhido?.tipo !== 'peca' || pisoAtivo !== 0 || (activeTool === 'bairro' ? modo !== 'mover' : activeTool !== 'select')) return null
  const [daqui, escolhida] = [pecaDaPracaNoPonto(map, p), pecaEscolhida(map, escolhido.bairro, escolhido.qual)]
  return daqui !== null && daqui.bairro === escolhida?.bairro && daqui.pintada === escolhida.pintada ? escolhida : null
}

export function criarPecaDaPracaNaMao(aoMudar: () => void): PontosDaMuralha {
  let mao: NaMao | null = null

  return {
    pegar(p, umPx) {
      const { map } = useMapStore.getState()
      const peca = escolhidaNoPonto(map, p)
      const praca = map.cidade?.bairros.find((b) => b.id === peca?.bairro)?.praca
      if (peca === null || praca === undefined) return false
      mao = { peca, praca, tremor: TREMOR_PX * umPx, de: { x: p.x, y: p.y }, em: null, solta: false }
      return true
    },
    puxando: () => mao !== null && !mao.solta,
    levar(p) {
      if (mao === null || mao.solta) return
      const { de, em, tremor, peca: { qual }, praca } = mao
      if (em === null && Math.hypot(p.x - de.x, p.y - de.y) < tremor) return
      const grade = gradeDaCidade(useMapStore.getState().map)
      mao = { ...mao, em: lugarNaPraca(praca, [qual.x + (p.x - de.x) / grade, qual.y + (p.y - de.y) / grade]) }
      aoMudar()
    },
    soltar() {
      if (mao === null || mao.solta) return
      if (mao.em === null) {
        mao = null
        return
      }
      const esta = { ...mao, solta: true }
      mao = esta
      const { peca: { bairro, qual }, praca, em } = esta
      if (em === null) return
      fazerNaCidade({ tipo: 'mexerNaPraca', bairro, qual, faz: { levar: em } }, {
        onda: { x: praca.x + em[0], y: praca.y + em[1] },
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
      const { peca: { pintada }, praca, em: [x, y] } = mao
      riscarAPeca(pena, gradeDaCidade(map), contornoDaPeca({ ...pintada, x: praca.x + x, y: praca.y + y }))
    },
  }
}
