import type { MapData } from '../types/map'
import type { Point } from './world'
import { useMapStore } from '../stores/mapStore'
import { screenToWorldTolerance } from '../lib/handleHitArea'
import { canInteractInLayer, wallLayer } from '../lib/layers'
import { alcaDeCurvarEm } from '../lib/alcasDaCurva'
import { curvaPorPontos, saidaDaCorda } from '../regras/paredeCurva/conta'
import { alcasDaParede, linhaDaParede, pedacosDaParede, quantoCurva, quantoDasAlcas } from '../regras/paredeCurva/noMapa'

/**
 * O gesto da ALÇA DE CURVAR A PAREDE (31/12/2026), sem Pixi, no molde de `cercaCurvaGesture.ts`: o editor repassa os eventos do palco e a conta
 * fica em `regras/paredeCurva/`. Cada quadro grava a parede no mapa sem histórico, e o arrasto inteiro vira um Ctrl+Z só. Esc devolve tudo.
 *
 * Num mapa com muitas paredes, refazer o desenho de todas a cada quadro travava a mão: ali a prévia é a linha da curva por cima do mapa, e a
 * parede de verdade muda ao soltar.
 */

/** A que distância da reta, em px de tela, a parede volta a ser reta sozinha. */
export const ENCAIXE_NA_RETA_PX_DE_TELA = 7
const TREMOR_PX_DE_TELA = 3
/**
 * Até quantas paredes (cada pedaço de curva conta uma) a prévia é a parede de verdade. Conta tirada do perfil de um mapa de 3.581: redesenhar custa
 * perto de 0,045 ms por parede a cada quadro, e 300 cabem num quadro com folga.
 */
const PAREDES_AO_VIVO = 300

interface Arrasto {
  readonly wallId: string
  /** O mapa do aperto: o que o Ctrl+Z e o Esc devolvem. */
  readonly antes: MapData
  readonly a: Point
  readonly b: Point
  readonly alcas: readonly Point[]
  readonly indice: number
  readonly encaixe: number
  readonly pegouEm: Point
  /** Mexida menor que isto é tremor do clique: não curva nada. */
  readonly tremor: number
  readonly aoVivo: boolean
  /** As alças que ainda não estão no mapa: a parede só muda ao soltar. */
  aGravar: { readonly alcas: readonly Point[]; readonly arco: boolean } | null
  mudou: boolean
}

/** `mostrarPrevia`: a linha da curva por cima do mapa; `null` a apaga. */
export function createParedeCurvaGesture(mostrarPrevia: (linha: readonly Point[] | null) => void, store: Pick<typeof useMapStore, 'getState'> = useMapStore) {
  let arrasto: Arrasto | null = null

  return {
    /** Aperto com a parede `wallId` escolhida: começa se o ponto cai numa das alças dela. */
    begin(wallId: string, ponto: Point, cameraScale: number): boolean {
      const { map } = store.getState()
      const parede = map.walls.find((w) => w.id === wallId)
      if (parede === undefined || !canInteractInLayer(parede, wallLayer(parede), map.lockedLayers)) return false
      const indice = alcaDeCurvarEm(map, parede, ponto, cameraScale)
      if (indice === null) return false
      const pedacos = pedacosDaParede(map.walls, wallId)
      const linha = linhaDaParede(pedacos)
      arrasto = {
        wallId,
        antes: map,
        a: linha[0],
        b: linha[linha.length - 1],
        alcas: alcasDaParede(pedacos).pontos,
        indice,
        encaixe: screenToWorldTolerance(ENCAIXE_NA_RETA_PX_DE_TELA, cameraScale),
        pegouEm: ponto,
        tremor: screenToWorldTolerance(TREMOR_PX_DE_TELA, cameraScale),
        aoVivo: map.walls.length <= PAREDES_AO_VIVO,
        aGravar: null,
        mudou: false,
      }
      return true
    },

    /** A alça vai até o ponteiro. `arco` (Shift): arco de círculo certinho, só com uma alça. Devolve quanto a parede curva, para o rótulo. */
    move(ponto: Point, arco: boolean): number | null {
      if (arrasto === null) return null
      const { wallId, a, b, indice, encaixe, pegouEm, tremor } = arrasto
      const andou = { x: ponto.x - pegouEm.x, y: ponto.y - pegouEm.y }
      if (!arrasto.mudou && Math.hypot(andou.x, andou.y) < tremor) return quantoCurva(pedacosDaParede(arrasto.antes.walls, wallId))
      // Pegar a alça fora do meio dela não faz a parede pular.
      const alcas = arrasto.alcas.map((p, i) => (i === indice ? { x: p.x + andou.x, y: p.y + andou.y } : p))
      const reta = alcas.every((p) => Math.abs(saidaDaCorda(a, b, p)) <= encaixe)
      // Sem sair da reta não houve gesto: a parede reta continua o mesmo pedaço, sem passo no desfazer.
      if (reta && !arrasto.mudou && alcasDaParede(pedacosDaParede(arrasto.antes.walls, wallId)).reta) return 0
      arrasto.mudou = true
      const novas = reta ? [] : alcas
      if (!arrasto.aoVivo) {
        arrasto.aGravar = { alcas: novas, arco }
        mostrarPrevia(novas.length === 0 ? [a, b] : curvaPorPontos(a, novas, b, arrasto.antes.grid, arco).pontos)
        return quantoDasAlcas(a, b, novas)
      }
      store.getState().curvarParedeLive(wallId, novas, arco)
      return quantoCurva(pedacosDaParede(store.getState().map.walls, wallId))
    },

    /** O arrasto vira um Ctrl+Z só. Clique sem mexer não vira passo. */
    finish(): boolean {
      if (arrasto === null) return false
      const { antes, mudou, wallId, aGravar } = arrasto
      arrasto = null
      if (aGravar !== null) {
        mostrarPrevia(null)
        store.getState().curvarParedeLive(wallId, aGravar.alcas, aGravar.arco)
      }
      if (mudou) store.getState().commitDragHistory(antes)
      return true
    },

    /** Esc no meio: a parede, e o contorno da Sala dela, voltam como estavam, sem passo. */
    cancel(): boolean {
      if (arrasto === null) return false
      const { antes, mudou, aGravar } = arrasto
      arrasto = null
      if (aGravar !== null) mostrarPrevia(null)
      else if (mudou) store.getState().cancelDragLive(antes)
      return true
    },
  }
}

/** O que o rótulo junto do ponteiro diz: o mesmo número do painel. */
export function rotuloDaCurva(quanto: number | null): string {
  if (quanto === null) return 'Curva'
  return quanto === 0 ? 'Reta' : `Curva ${Math.abs(quanto)}%`
}
