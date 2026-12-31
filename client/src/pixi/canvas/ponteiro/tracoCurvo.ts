import type { Graphics } from 'pixi.js'
import { findNearestExistingVertex } from '../../../lib/selectionHitTest'
import { isFreeMoveModifier } from '../../../lib/alignmentGuides'
import { buildWallFromDraft, isValidWallDraft } from '../../../lib/drawingFactory'
import type { PontaQueCresce } from '../../../lib/encostarParede'
import { screenToWorldTolerance } from '../../../lib/handleHitArea'
import { alcasDoTraco, barrigaSuave, curvaPorPontos, saidaDaCorda, type FormaDaCurva } from '../../../regras/paredeCurva/conta'
import { saidaDaPonta } from '../../../regras/paredeCurva/noMapa'
import { useMapStore } from '../../../stores/mapStore'
import { useTracadoDaParede } from '../../../stores/tracadoDaParede'
import type { MapData } from '../../../types/map'
import { drawWallCurveDraft } from '../../drawDraft'
import { ENCAIXE_NA_RETA_PX_DE_TELA, rotuloDaCurva } from '../../paredeCurvaGesture'
import type { Point } from '../../world'

/**
 * A PAREDE QUE JÁ NASCE CURVA (31/12/2026), nos dois jeitos da ferramenta Parede (`stores/tracadoDaParede.ts`):
 *  - CURVA: o arrasto de ponta a ponta é o da parede reta. Ao soltar, a parede fica na mão: o mouse dá a barriga, e o clique grava.
 *    Enter a deixa reta e Esc desiste. A que sai da ponta de outra pode seguir a direção dela (Emenda suave).
 *  - À MÃO: o traço livre vira parede suave, com poucos pontos, já na prévia.
 */

type Teclas = { readonly shiftKey: boolean; readonly altKey: boolean; readonly ctrlKey: boolean; readonly metaKey: boolean }

export interface ContextoDoTracoCurvo {
  readonly camera: { readonly scale: number }
  readonly draftGraphics: Graphics
  readonly doPisoEmEdicao: (map: MapData) => MapData
  readonly vertexMagnetTolerance: () => number
  readonly pontasDaLinhaLivre: (pontos: Point[], soltos: readonly Point[]) => Point[]
  readonly mostrarRotulo: (texto: string | null, ponto: Point) => void
}

/** A parede de ponta a ponta, à espera da barriga. */
interface NaMao {
  readonly a: Point
  readonly b: Point
  readonly vizinhas: readonly PontaQueCresce[]
  /** Para onde a parede de trás ia, com a Emenda suave. */
  readonly direcao: Point | null
  alca: Point | null
  arco: boolean
}

/** O traço à mão guarda um ponto a cada tanto, em px de tela: menos que isto é tremor do mouse. */
const PASSO_DO_TRACO_PX = 3
/** Até onde o traço à mão se afasta da parede suave que sai dele, em px de tela. */
const FOLGA_DO_TRACO_PX = 5

export function criarTracoCurvo(ctx: ContextoDoTracoCurvo) {
  let naMao: NaMao | null = null
  let traco: Point[] | null = null

  const casa = (): number => useMapStore.getState().map.grid
  const mundo = (px: number): number => screenToWorldTolerance(px, ctx.camera.scale)

  const limpar = (): void => {
    naMao = null
    traco = null
    ctx.draftGraphics.clear()
    ctx.mostrarRotulo(null, { x: 0, y: 0 })
  }

  const gravar = (a: Point, alcas: readonly Point[], b: Point, arco: boolean, vizinhas: readonly PontaQueCresce[]): void => {
    if (!isValidWallDraft(a, b) && alcas.length === 0) return
    const { addWall, addParedeCurva, wallKind } = useMapStore.getState()
    const parede = buildWallFromDraft(crypto.randomUUID(), a, b, wallKind)
    if (alcas.length === 0) addWall(parede, [...vizinhas])
    else addParedeCurva(parede, alcas, arco, vizinhas)
  }

  /** A ponta do traço à mão vai para o vértice de outra parede, sem grade: o traço é livre. O Ctrl solta. */
  const pontaLivre = (ponto: Point, teclas: Teclas): Point =>
    isFreeMoveModifier(teclas) ? ponto : findNearestExistingVertex(ctx.doPisoEmEdicao(useMapStore.getState().map), ponto, ctx.vertexMagnetTolerance()) ?? ponto

  /** A parede suave do traço de agora, com as pontas que ela vai ter. */
  const doTraco = (pontos: readonly Point[], fim: Point): { readonly a: Point; readonly b: Point; readonly alcas: Point[] } => {
    const linha = [...pontos.slice(0, -1), fim]
    return { a: linha[0], b: fim, alcas: alcasDoTraco(linha, mundo(FOLGA_DO_TRACO_PX), casa()) }
  }

  return {
    /** O jeito de traçar de agora: a ferramenta só usa este gesto quando não é "Reta". */
    jeito: () => useTracadoDaParede.getState().tracado,

    /** A reta foi solta: ela fica na mão, e o próximo clique a grava. */
    pedirBarriga(a: Point, b: Point, vizinhas: readonly PontaQueCresce[]): void {
      const { emenda } = useTracadoDaParede.getState()
      const direcao = emenda === 'suave' ? saidaDaPonta(ctx.doPisoEmEdicao(useMapStore.getState().map).walls, a) : null
      naMao = { a, b, vizinhas, direcao, alca: null, arco: false }
      drawWallCurveDraft(ctx.draftGraphics, [a, b], vizinhas)
    },

    /** O ponteiro solto dá a barriga. Perto da reta a parede encaixa nela, e o Shift faz o arco de círculo. */
    pairar(ponto: Point, teclas: Teclas): void {
      if (naMao === null) return
      const { a, b, vizinhas, direcao } = naMao
      const suave = direcao !== null && !teclas.shiftKey ? barrigaSuave(a, b, direcao, ponto) : null
      const alca = suave ?? ponto
      naMao.arco = teclas.shiftKey
      naMao.alca = Math.abs(saidaDaCorda(a, b, alca)) <= mundo(ENCAIXE_NA_RETA_PX_DE_TELA) ? null : alca
      const forma: Pick<FormaDaCurva, 'pontos'> = naMao.alca === null ? { pontos: [a, b] } : curvaPorPontos(a, [naMao.alca], b, casa(), naMao.arco)
      drawWallCurveDraft(ctx.draftGraphics, forma.pontos, vizinhas)
      const corda = Math.hypot(b.x - a.x, b.y - a.y)
      ctx.mostrarRotulo(rotuloDaCurva(naMao.alca === null ? 0 : Math.round((saidaDaCorda(a, b, naMao.alca) / (corda / 2)) * 100)), ponto)
    },

    /** O clique que grava a barriga. `false`: não havia parede na mão, e o clique é o começo de outra. */
    confirmar(ponto: Point, teclas: Teclas): boolean {
      if (naMao === null) return false
      this.pairar(ponto, teclas)
      const { a, b, vizinhas, alca, arco } = naMao
      limpar()
      gravar(a, alca === null ? [] : [alca], b, arco, vizinhas)
      return true
    },

    /** Enter: a parede que está na mão fica reta. */
    deixarReta(): boolean {
      if (naMao === null) return false
      const { a, b, vizinhas } = naMao
      limpar()
      gravar(a, [], b, false, vizinhas)
      return true
    },

    /** Esc, ou outra ferramenta: desiste do que está na mão. `false`: não havia nada. */
    cancelar(): boolean {
      if (naMao === null && traco === null) return false
      limpar()
      return true
    },

    comecarAMao(ponto: Point, teclas: Teclas): Point {
      const inicio = pontaLivre(ponto, teclas)
      traco = [inicio]
      return inicio
    },

    riscandoAMao: (): boolean => traco !== null,

    riscarAMao(ponto: Point, teclas: Teclas): void {
      if (traco === null) return
      const ultimo = traco[traco.length - 1]
      if (Math.hypot(ponto.x - ultimo.x, ponto.y - ultimo.y) >= mundo(PASSO_DO_TRACO_PX)) traco.push(ponto)
      if (traco.length < 2) return
      const { a, b, alcas } = doTraco(traco, pontaLivre(ponto, teclas))
      drawWallCurveDraft(ctx.draftGraphics, alcas.length === 0 ? [a, b] : curvaPorPontos(a, alcas, b, casa()).pontos, [])
    },

    soltarAMao(ponto: Point, teclas: Teclas): void {
      if (traco === null) return
      const riscado = [...traco, ponto]
      const { a, b, alcas } = doTraco(riscado, pontaLivre(ponto, teclas))
      limpar()
      // As pontas que param perto de uma parede chegam nela, como na parede reta (com o Ctrl, não).
      const linha = isFreeMoveModifier(teclas) ? [a, ...alcas, b] : ctx.pontasDaLinhaLivre([a, ...alcas, b], [])
      gravar(linha[0], linha.slice(1, -1), linha[linha.length - 1], false, [])
    },
  }
}

export type TracoCurvo = ReturnType<typeof criarTracoCurvo>
