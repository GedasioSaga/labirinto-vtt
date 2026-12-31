/**
 * O MONUMENTO ESCOLHIDO NA MÃO (P57), no modo Mover: a mesma alça redonda da ilha, no meio dele. Arrastando, só o contorno anda na
 * tela e mostra onde ele vai parar; ao soltar, vira um gesto só, que leva o que há dentro.
 */
import { cabeOMonumento } from '../../regras/cidade/imperio/gestosDoImperio'
import { cantosDoMonumento } from '../../regras/cidade/imperio/obstaculos'
import { cenaDoMapa } from '../../regras/cidade/noMapa'
import type { CenaDaCidade } from '../../regras/cidade/terreno'
import { fazerNaCidade } from '../../stores/cidade/fazerACidade'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, RegionPoint } from '../../types/map'
import type { MonumentoDoMapa } from '../../types/mapa/imperio'
import { gradeDaCidade } from './noPonto'
import type { PontosDaMuralha } from './pontosDaMuralha'
import { BRASA, LATAO, riscarAIlhaPuxada, riscarAlcaDaIlha } from './riscos'

/** Quanto a mão pode errar a alça, em px da tela. */
const PEGA_ATE_PX = 18

interface NaMao {
  readonly antes: MonumentoDoMapa
  readonly agora: MonumentoDoMapa
  /** A cidade de quando a mão pegou: nada muda nela até soltar. */
  readonly cena: CenaDaCidade
  /** Onde a mão pegou, em px do mundo. */
  readonly de: RegionPoint
  readonly cabe: boolean
  readonly solta: boolean
}

function escolhido(map: MapData): MonumentoDoMapa | undefined {
  const { escolhido: coisa, modo } = useFerramentaDoBairro.getState()
  if (coisa?.tipo !== 'monumento' || modo !== 'mover' || useMapStore.getState().activeTool !== 'bairro') return undefined
  return map.cidade?.monumentos?.find((m) => m.id === coisa.id)
}

export function criarPontosDoMonumento(aoMudar: () => void): PontosDaMuralha {
  let mao: NaMao | null = null

  return {
    pegar(p, umPx) {
      const { map } = useMapStore.getState()
      const antes = escolhido(map)
      const grade = gradeDaCidade(map)
      if (antes === undefined || Math.hypot(antes.x * grade - p.x, antes.y * grade - p.y) > PEGA_ATE_PX * umPx) return false
      mao = { antes, agora: antes, cena: cenaDoMapa(map), de: { x: p.x, y: p.y }, cabe: true, solta: false }
      return true
    },
    puxando: () => mao !== null && !mao.solta,
    levar(p) {
      if (mao === null || mao.solta) return
      const { map } = useMapStore.getState()
      const grade = gradeDaCidade(map)
      const { antes, cena, de } = mao
      // De quadrado em quadrado do mapa: o que está dentro dele continua na grade.
      const passo = (a: number, b: number): number => (Math.round((b - a) / map.grid) * map.grid) / grade
      const agora = { ...antes, x: antes.x + passo(de.x, p.x), y: antes.y + passo(de.y, p.y) }
      if (agora.x === mao.agora.x && agora.y === mao.agora.y) return
      mao = { ...mao, agora, cabe: cabeOMonumento(cena, agora, antes) }
      aoMudar()
    },
    soltar() {
      if (mao === null || mao.solta) return
      const { antes, agora: { id, x, y } } = mao
      if (x === antes.x && y === antes.y) {
        mao = null
        aoMudar()
        return
      }
      const esta = { ...mao, solta: true }
      mao = esta
      fazerNaCidade({ tipo: 'mudarMonumento', id, muda: { x, y } }, {
        onda: { x, y },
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
      const grade = gradeDaCidade(map)
      const aqui = mao?.agora ?? escolhido(map)
      if (aqui === undefined) return
      const cabe = mao?.cabe ?? true
      if (mao !== null && mao.agora !== mao.antes) riscarAIlhaPuxada(pena, grade, { margem: cantosDoMonumento(aqui), ligacoes: [], cabe })
      riscarAlcaDaIlha(pena, { x: aqui.x * grade, y: aqui.y * grade }, cabe ? LATAO : BRASA)
    },
  }
}
