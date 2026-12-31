import type { MapData } from '../types/map'
import type { Point } from './world'
import { useMapStore } from '../stores/mapStore'
import { screenToWorldTolerance } from '../lib/handleHitArea'
import { canInteractInLayer, wallLayer } from '../lib/layers'
import { alcaDeCurvarEm } from '../lib/alcasDaCurva'
import { saidaDaCorda } from '../regras/paredeCurva/conta'
import { alcasDaParede, linhaDaParede, pedacosDaParede, quantoCurva } from '../regras/paredeCurva/noMapa'

/**
 * O gesto da ALÇA DE CURVAR A PAREDE (31/12/2026), sem Pixi, no molde de `cercaCurvaGesture.ts`: o editor repassa os eventos do palco e a conta
 * fica em `regras/paredeCurva/`. Cada quadro grava a parede no mapa sem histórico, e o arrasto inteiro vira um Ctrl+Z só. Esc devolve tudo.
 */

/** A que distância da reta, em px de tela, a parede volta a ser reta sozinha. */
export const ENCAIXE_NA_RETA_PX_DE_TELA = 7
const TREMOR_PX_DE_TELA = 3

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
  mudou: boolean
}

export function createParedeCurvaGesture(store: Pick<typeof useMapStore, 'getState'> = useMapStore) {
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
      store.getState().curvarParedeLive(wallId, reta ? [] : alcas, arco)
      return quantoCurva(pedacosDaParede(store.getState().map.walls, wallId))
    },

    /** O arrasto vira um Ctrl+Z só. Clique sem mexer não vira passo. */
    finish(): boolean {
      if (arrasto === null) return false
      const { antes, mudou } = arrasto
      arrasto = null
      if (mudou) store.getState().commitDragHistory(antes)
      return true
    },

    /** Esc no meio: a parede, e o contorno da Sala dela, voltam como estavam, sem passo. */
    cancel(): boolean {
      if (arrasto === null) return false
      const { antes, mudou } = arrasto
      arrasto = null
      if (mudou) store.getState().cancelDragLive(antes)
      return true
    },
  }
}

/** O que o rótulo junto do ponteiro diz: o mesmo número do painel. */
export function rotuloDaCurva(quanto: number | null): string {
  if (quanto === null) return 'Curva'
  return quanto === 0 ? 'Reta' : `Curva ${Math.abs(quanto)}%`
}
