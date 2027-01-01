/**
 * A ESTAÇÃO NA MÃO (01/01/2027), sem Pixi, no molde de `arrastoDoTrem.ts`: o aperto na placa ou na plataforma abre a ficha dela; passar da
 * folga a leva pela linha. No meio do arrasto é só prévia; soltar é um Ctrl+Z só, e o Esc a devolve.
 */
import { estacaoPelaLinha, folgaDaEstacao } from '../../lib/estacoesNosTrilhos'
import { selectionOfItem } from '../../lib/selectionModel'
import { useFerramentaDosTrilhos } from '../../stores/ferramentaDosTrilhos'
import { useMapStore } from '../../stores/mapStore'
import type { Estacao } from '../../types/mapa/estacoes'
import type { Point } from '../world'

interface Aperto {
  estacao: Estacao
  /** Do ponto em que ela foi pega até o lugar dela, pela linha. */
  folga: number
  tela: Point
  /** Onde ela fica se soltar agora; `null` = ainda é toque. */
  la: Estacao | null
}

/** Escolhe a linha e abre, na ficha dela, a desta estação. */
function mostrarAFicha({ id, trilho }: Estacao): void {
  useMapStore.getState().setSelection(selectionOfItem({ kind: 'trilho', id: trilho }))
  useFerramentaDosTrilhos.getState().abrirEstacao(id)
}

export function criarArrastoDaEstacao(folgaDoToquePx: number, prever: (estacao: Estacao | null) => void) {
  let aperto: Aperto | null = null
  return {
    apertar(id: string, ponto: Point, tela: Point): boolean {
      const { map } = useMapStore.getState()
      const estacao = map.estacoes?.find((e) => e.id === id)
      const folga = estacao === undefined ? null : folgaDaEstacao(map, estacao, ponto)
      if (estacao === undefined || folga === null) return false
      aperto = { estacao, folga, tela, la: null }
      mostrarAFicha(estacao)
      return true
    },

    mover(ponto: Point, tela: Point): void {
      if (aperto === null || (aperto.la === null && Math.hypot(tela.x - aperto.tela.x, tela.y - aperto.tela.y) < folgaDoToquePx)) return
      aperto.la = estacaoPelaLinha(useMapStore.getState().map, aperto.estacao, ponto, aperto.folga)
      prever(aperto.la)
    },

    soltar(): void {
      const la = aperto?.la ?? null
      aperto = null
      if (la === null) return
      useMapStore.getState().mudarEstacao(la.id, (de) => (de.trilho === la.trilho && de.pos === la.pos && de.lado === la.lado ? de : { ...de, trilho: la.trilho, pos: la.pos, lado: la.lado }))
      prever(null)
      // Ela pode ter passado para a linha ligada a esta.
      mostrarAFicha(la)
    },

    cancelar(): void {
      aperto = null
      prever(null)
    },
  }
}

export type ArrastoDaEstacao = ReturnType<typeof criarArrastoDaEstacao>
