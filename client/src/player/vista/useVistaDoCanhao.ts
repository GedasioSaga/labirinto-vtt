import { useEffect, useRef } from 'react'
import { caixaDoAlcance, cameraQueMostra, tirarDaTela, type CaixaDoAlcance, type CameraDoMapa } from '../../lib/canhao/caixaDoAlcance'
import type { CanhaoResolvido, Ponto } from '../../regras/canhao'
import type { Bounds } from '../../pixi/world'
import type { EspelhoDaCamera } from '../espelhoDaCamera'
import type { FocarNoPonto } from '../pagina/usarMenusNotasECaminho'
import { MAPA_DA_JOGADORA } from './seletorDoMapa'

/**
 * A VISTA ABRE AO PEGAR (26/12/2026): se o alcance do canhão, a peça e a ficha dela não cabem no que os controles deixam
 * livre, a câmera abre até caberem, e volta ao lugar de antes ao largar. O Painel, o menu da vez, a faixa da ordem ou a barra
 * do canhão mudaram de tamanho: abre de novo para o que sobrou. Ela mexeu na câmera (a roda ou o arrasto SOBRE O MAPA, os
 * botões do zoom): a mão dela manda, e nada mais se mexe sozinho. A força da opção diz quanto abre (0 = desligada). Só câmera:
 * não pede nem mostra nada que ela não veja.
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
  /** A peça e a ficha dela, em px do mundo: aparecem inteiras junto com o alcance. */
  readonly junto: readonly CaixaDoAlcance[]
  /** O que o painel tapa, em px da tela. */
  readonly obstaculos: () => readonly Bounds[]
  readonly onIr: FocarNoPonto
}

/** O deslize da câmera acaba bem antes disto; o que mexer depois não é dele. */
const ASSENTA_MS = 1200
/** A folga até a beira da tela, em px. */
const BEIRA_PX = 16
/** De quanto em quanto tempo a vista olha o que os controles tapam: dois olhares iguais, e ela já abre para o que sobrou. */
const OLHA_A_TELA_MS = 120
/** O que muda menos que isto, em px, é o mesmo lugar: uma linha a mais na barra não mexe a câmera no meio da mira. */
const MESMO_LUGAR_PX = 40
/** A barra do canhão, que já fica abaixo da faixa da ordem da batalha. */
const BARRA = '.lb-canhao-dela > .lb-canhao-barra'
/** O menu da vez dela, que toma a coluna da esquerda (o mesmo caso em que a barra do canhão se afasta, `canhao.css`). */
const MENU_DA_VEZ = ".pp-batalha-menu:not([data-contra='sim'], [data-espera='sim']) > .bt-vez"
/** Os botões do zoom são a mão dela na câmera, e a coluna deles fica livre. */
const NO_ZOOM = '.pp-zoom'
/** A caixa da reação tapa o mapa e leva a barra para o canto: enquanto está aberta, a vista espera. */
const REACAO = '.pp-batalha-reacao'
const BOTAO_ESQUERDO = 0

function naTela(seletor: string): Bounds | null {
  const r = document.querySelector(seletor)?.getBoundingClientRect()
  return r === undefined || r.width <= 0 || r.height <= 0 ? null : { minX: r.left, minY: r.top, maxX: r.right, maxY: r.bottom }
}

/** O maior pedaço da tela sem nada por cima, medido nos próprios controles: a barra do canhão, o zoom, o painel e o menu da vez. */
function areaLivre(obstaculos: readonly Bounds[]): CaixaDoAlcance {
  const { innerWidth: largura, innerHeight: altura } = window
  const menu = naTela(MENU_DA_VEZ)
  const tela = { minX: BEIRA_PX, maxX: (naTela(NO_ZOOM)?.minX ?? largura) - BEIRA_PX, minY: (naTela(BARRA)?.maxY ?? 0) + BEIRA_PX, maxY: altura - BEIRA_PX }
  return tirarDaTela(tela, menu === null ? obstaculos : [...obstaculos, { ...menu, minY: 0, maxY: altura }])
}
const mesmoLugar = (a: CaixaDoAlcance, b: CaixaDoAlcance): boolean =>
  (['minX', 'minY', 'maxX', 'maxY'] as const).every((k) => Math.abs(a[k] - b[k]) <= MESMO_LUGAR_PX)

const sobre = (evento: Event, seletor: string): boolean => evento.target instanceof Element && evento.target.closest(seletor) !== null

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
    let arrasta = false
    let abriu = false
    let pediuEm = 0
    const irPara = (camera: CameraDoMapa) => {
      abriu = true
      mexeu = false
      pediuEm = performance.now()
      lida.current.onIr(0, 0, { suave: true, camera })
    }
    /** A câmera de antes, aberta até tudo caber em `livre`; `null` = nela já cabe. */
    const aberta = (livre: CaixaDoAlcance): CameraDoMapa | null => {
      const { canhao, origem, frente, grid, junto } = lida.current
      return canhao === null || origem === null ? null : cameraQueMostra(caixaDoAlcance(canhao, origem, frente, grid, junto), antes, livre, canhao.efeitos.vista)
    }
    let mostrou = areaLivre(lida.current.obstaculos())
    const aoPegar = aberta(mostrou)
    if (aoPegar !== null) irPara(aoPegar)

    // O menu da vez entra, o Painel abre ou fecha: espera o controle parar de se mexer e abre para o que sobrou.
    let ultima = mostrou
    const olhar = window.setInterval(() => {
      if (document.querySelector(REACAO) !== null) return
      const livre = areaLivre(lida.current.obstaculos())
      const parou = mesmoLugar(livre, ultima)
      ultima = livre
      if (!parou || mesmoLugar(livre, mostrou)) return
      mostrou = livre
      if (!daMaoDela) irPara(aberta(livre) ?? antes)
    }, OLHA_A_TELA_MS)
    const ehDela = () => {
      daMaoDela = true
      mexeu = true
    }
    const naRoda = (evento: Event) => {
      if (sobre(evento, MAPA_DA_JOGADORA)) ehDela()
    }
    const aoApertar = (evento: PointerEvent) => {
      if (sobre(evento, NO_ZOOM)) ehDela()
      // O botão esquerdo no mapa é o tiro: só os outros arrastam o mapa com o canhão na mão.
      arrasta = evento.button !== BOTAO_ESQUERDO && sobre(evento, MAPA_DA_JOGADORA)
    }
    const aoSoltar = () => { arrasta = false }
    const parar = espelho.ouvir(() => {
      if (arrasta) ehDela()
      else if (performance.now() - pediuEm > ASSENTA_MS) mexeu = true
    })
    window.addEventListener('wheel', naRoda, { capture: true, passive: true })
    window.addEventListener('pointerdown', aoApertar, { capture: true, passive: true })
    window.addEventListener('pointerup', aoSoltar, { capture: true, passive: true })
    window.addEventListener('pointercancel', aoSoltar, { capture: true, passive: true })
    return () => {
      parar()
      window.clearInterval(olhar)
      window.removeEventListener('wheel', naRoda, { capture: true })
      window.removeEventListener('pointerdown', aoApertar, { capture: true })
      window.removeEventListener('pointerup', aoSoltar, { capture: true })
      window.removeEventListener('pointercancel', aoSoltar, { capture: true })
      if (abriu && !mexeu && lida.current.mapId === mapId) lida.current.onIr(0, 0, { suave: true, camera: antes })
    }
  }, [peca])
}
