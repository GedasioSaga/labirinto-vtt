import { useEffect, useRef } from 'react'
import { caixaDoAlcance, cameraQueMostra, type CaixaDoAlcance } from '../../lib/canhao/caixaDoAlcance'
import type { CanhaoResolvido, Ponto } from '../../regras/canhao'
import type { Bounds } from '../../pixi/world'
import type { EspelhoDaCamera } from '../espelhoDaCamera'
import type { FocarNoPonto } from '../pagina/usarMenusNotasECaminho'

/**
 * A VISTA ABRE AO PEGAR (26/12/2026): se o alcance do canhão não cabe na tela, a câmera abre até ele caber, uma vez, e
 * volta ao lugar de antes ao largar. Ela mexeu na câmera no meio: a mão dela manda, e nada volta sozinho. A força da opção
 * diz quanto abre (0 = desligada). Só câmera: não pede nem mostra nada que ela não veja.
 */
export interface VistaDoCanhao {
  /** A peça na mão; `null` = nenhuma. */
  readonly peca: string | null
  readonly mapId: string | null
  readonly canhao: CanhaoResolvido | null
  readonly origem: Ponto | null
  readonly frente: number
  readonly grid: number
  readonly espelho: EspelhoDaCamera
  /** O que o painel tapa, em px da tela. */
  readonly obstaculos: () => readonly Bounds[]
  readonly onIr: FocarNoPonto
}

/** O deslize da câmera acaba bem antes disto; o que mexer depois é a mão dela. */
const ASSENTA_MS = 1200
/** O que os controles do mapa ocupam em cada beira, em px: a barra do canhão no alto, o zoom e o Sinalizar à direita. */
const BEIRA = { topo: 128, direita: 84, baixo: 16, esquerda: 16 } as const
/** O painel mais alto que isto da tela é uma coluna, e a vista fica ao lado dele. */
const E_COLUNA = 0.6

function areaLivre(obstaculos: readonly Bounds[]): CaixaDoAlcance {
  const { innerWidth: largura, innerHeight: altura } = window
  let minX: number = BEIRA.esquerda
  let maxX = largura - BEIRA.direita
  for (const o of obstaculos) {
    if (o.maxY - o.minY < altura * E_COLUNA || o.maxX - o.minX > largura * E_COLUNA) continue
    if (o.minX < largura - o.maxX) minX = Math.max(minX, o.maxX + BEIRA.esquerda)
    else maxX = Math.min(maxX, o.minX - BEIRA.esquerda)
  }
  return { minX, maxX, minY: BEIRA.topo, maxY: altura - BEIRA.baixo }
}

export function useVistaDoCanhao(vista: VistaDoCanhao): void {
  const lida = useRef(vista)
  lida.current = vista
  const { peca } = vista
  useEffect(() => {
    const { canhao, origem, frente, grid, espelho, obstaculos, mapId, onIr } = lida.current
    if (peca === null || canhao === null || origem === null) return undefined
    const antes = espelho.atual()
    const alvo = antes === null ? null : cameraQueMostra(caixaDoAlcance(canhao, origem, frente, grid), antes, areaLivre(obstaculos()), canhao.efeitos.vista)
    if (antes === null || alvo === null) return undefined
    let mexeu = false
    const pediuEm = performance.now()
    onIr(0, 0, { suave: true, camera: alvo })
    const aMaoDela = () => {
      mexeu = true
    }
    const parar = espelho.ouvir(() => {
      if (performance.now() - pediuEm > ASSENTA_MS) mexeu = true
    })
    window.addEventListener('wheel', aMaoDela, { capture: true, passive: true })
    return () => {
      parar()
      window.removeEventListener('wheel', aMaoDela, { capture: true })
      if (!mexeu && lida.current.mapId === mapId) lida.current.onIr(0, 0, { suave: true, camera: antes })
    }
  }, [peca])
}
