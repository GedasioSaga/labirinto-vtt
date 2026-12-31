import type { MapData } from '../../types/map'

/**
 * A CONTA ADIANTADA (31/12/2026): o lugar pronto e o bairro são contados num quadro e gravados no seguinte. A conta e a pintura no mesmo clique
 * passavam de 200 ms, e a tela travava. O que foi contado só vale para o mapa e o pedido em que foi contado: qualquer mudança no meio, e a gravação
 * conta de novo.
 */
export function criarContaAdiantada<T>() {
  let pronta: { readonly map: MapData; readonly pedido: string; readonly conta: T } | null = null
  return {
    adiantar: (map: MapData, pedido: readonly unknown[], fazer: () => T): void => {
      pronta = { map, pedido: JSON.stringify(pedido), conta: fazer() }
    },
    /** A adiantada, se ainda vale, ou a conta feita agora. Usa uma vez só: os ids dela não podem nascer de novo. */
    usar: (map: MapData, pedido: readonly unknown[], fazer: () => T): T => {
      const guardada = pronta
      pronta = null
      return guardada !== null && guardada.map === map && guardada.pedido === JSON.stringify(pedido) ? guardada.conta : fazer()
    },
  }
}

/** Faz a conta agora e grava depois que a tela respirou. */
export function contarEGravar(contar: () => void, gravar: () => void): void {
  contar()
  requestAnimationFrame(() => setTimeout(gravar))
}
