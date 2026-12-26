import { useEffect, useRef } from 'react'
import { caixaDoAlcance, cameraQueMostra, type CaixaDoAlcance, type CameraDoMapa } from '../../lib/canhao/caixaDoAlcance'
import type { CanhaoResolvido, Ponto } from '../../regras/canhao'
import type { Bounds } from '../../pixi/world'
import type { EspelhoDaCamera } from '../espelhoDaCamera'
import type { FocarNoPonto } from '../pagina/usarMenusNotasECaminho'

/**
 * A VISTA ABRE AO PEGAR (26/12/2026): se o alcance do canhão não cabe na tela, a câmera abre até ele caber, uma vez, e
 * volta ao lugar de antes ao largar. Ela mexeu na câmera no meio: a mão dela manda, e nada volta sozinho. A força da opção
 * diz quanto abre (0 = desligada). Na vez dela na batalha, abre de novo para caber ao lado do menu. Só câmera: não pede nem
 * mostra nada que ela não veja.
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

/** O menu da vez dela, que toma a coluna da esquerda (o mesmo caso em que a barra do canhão se afasta, `canhao.css`). */
const MENU_DA_VEZ = ".pp-batalha-menu:not([data-contra='sim'], [data-espera='sim']) > .bt-vez"
const OLHA_O_MENU_MS = 250
/** O que é a mão dela na câmera: a roda e os botões do zoom. */
const NO_ZOOM = '.pp-zoom'

const menuDaVez = (): Element | null => document.querySelector(MENU_DA_VEZ)

export function useVistaDoCanhao(vista: VistaDoCanhao): void {
  const lida = useRef(vista)
  lida.current = vista
  const { peca } = vista
  useEffect(() => {
    const { canhao: naMao, espelho, mapId } = lida.current
    const antes = espelho.atual()
    if (peca === null || naMao === null || naMao.efeitos.vista <= 0 || antes === null) return undefined
    /** A câmera de agora é a que ela pôs com a mão: nada mais se mexe sozinho. */
    let daMaoDela = false
    /** Alguém mexeu na câmera depois do deslize: ao largar, ela fica onde está. */
    let mexeu = false
    let abriu = false
    let pediuEm = 0
    const irPara = (camera: CameraDoMapa) => {
      abriu = true
      mexeu = false
      pediuEm = performance.now()
      lida.current.onIr(0, 0, { suave: true, camera })
    }
    /** A câmera de antes, aberta até o alcance caber no que o painel e o menu da vez deixam livre; `null` = nela já cabe. */
    const aberta = (): CameraDoMapa | null => {
      const { canhao, origem, frente, grid, obstaculos } = lida.current
      if (canhao === null || origem === null) return null
      const menu = menuDaVez()?.getBoundingClientRect()
      const colunas = menu === undefined ? obstaculos() : [...obstaculos(), { minX: menu.left, maxX: menu.right, minY: 0, maxY: window.innerHeight }]
      return cameraQueMostra(caixaDoAlcance(canhao, origem, frente, grid), antes, areaLivre(colunas), canhao.efeitos.vista)
    }
    const aoPegar = aberta()
    if (aoPegar !== null) irPara(aoPegar)

    // Na vez dela o menu entra, e a câmera da batalha traz só a ficha: o alvo ficava fora da tela.
    let comMenu = menuDaVez() !== null
    const olhar = window.setInterval(() => {
      const temMenu = menuDaVez() !== null
      if (temMenu === comMenu) return
      comMenu = temMenu
      if (!daMaoDela) irPara(aberta() ?? antes)
    }, OLHA_O_MENU_MS)
    const aMaoDela = (evento: Event) => {
      if (evento.type === 'pointerdown' && !(evento.target instanceof Element && evento.target.closest(NO_ZOOM) !== null)) return
      daMaoDela = true
      mexeu = true
    }
    const parar = espelho.ouvir(() => {
      if (performance.now() - pediuEm > ASSENTA_MS) mexeu = true
    })
    window.addEventListener('wheel', aMaoDela, { capture: true, passive: true })
    window.addEventListener('pointerdown', aMaoDela, { capture: true, passive: true })
    return () => {
      parar()
      window.clearInterval(olhar)
      window.removeEventListener('wheel', aMaoDela, { capture: true })
      window.removeEventListener('pointerdown', aMaoDela, { capture: true })
      if (abriu && !mexeu && lida.current.mapId === mapId) lida.current.onIr(0, 0, { suave: true, camera: antes })
    }
  }, [peca])
}
