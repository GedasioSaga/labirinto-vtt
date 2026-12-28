/**
 * ARRASTAR O TREM PELA LINHA (28/12/2026), sem Pixi, no molde de `papelNoMapaGesture.ts`: o aperto no vagão só segura. Soltar dentro da
 * folga é o toque, que abre a barra do trem (quem chama abre); passar dela é arrasto. Esc devolve o trem ao lugar.
 */
import { porqueNaoCabe } from '../../components/ferrovia/porTrem'
import { pegarOTrem, type PreviaDoTrem, preverOTrem, soltarOTrem, type TremNaMao } from '../../stores/arrastarOTrem'
import { useToastStore } from '../../stores/toastStore'
import type { Point } from '../world'

export type SoltarDoTrem = { tipo: 'toque'; tremId: string } | { tipo: 'arrasto' }

interface Aperto {
  naMao: TremNaMao
  /** Onde o botão desceu, em px de tela: a folga do toque se mede aqui. */
  tela: Point
  /** O último ponto do mapa sob o ponteiro; `null` = ainda é toque. */
  em: Point | null
}

export function criarArrastoDoTrem(folgaDoToquePx: number, prever: (previa: PreviaDoTrem | null) => void) {
  let aperto: Aperto | null = null
  return {
    apertar(tremId: string, ponto: Point, tela: Point): boolean {
      const naMao = pegarOTrem(tremId, ponto)
      if (naMao === null) return false
      aperto = { naMao, tela, em: null }
      return true
    },

    mover(ponto: Point, tela: Point): void {
      if (aperto === null || (aperto.em === null && Math.hypot(tela.x - aperto.tela.x, tela.y - aperto.tela.y) < folgaDoToquePx)) return
      aperto.em = ponto
      prever(preverOTrem(aperto.naMao, ponto))
    },

    soltar(): SoltarDoTrem | null {
      if (aperto === null) return null
      const { naMao, em } = aperto
      aperto = null
      if (em === null) return { tipo: 'toque', tremId: naMao.tremId }
      const porque = soltarOTrem(naMao, em)
      prever(null)
      if (porque !== null) useToastStore.getState().push('info', `${porqueNaoCabe(porque, naMao.vagoes)} O trem voltou para onde estava.`)
      return { tipo: 'arrasto' }
    },

    cancelar(): void {
      aperto = null
      prever(null)
    },
  }
}

export type ArrastoDoTrem = ReturnType<typeof criarArrastoDoTrem>
