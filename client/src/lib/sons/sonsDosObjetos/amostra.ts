import { estaCalado, useSomStore } from '../../../stores/somStore'
import type { SomDoObjeto } from '../../../types/map'
import type { CarregadorDeBytes } from '../aoVivo/motor'
import { criarSonsDosObjetos } from './tocador'

/**
 * O "OUVIR" DO PAINEL (0.6.41): toca o som escolhido uma vez, por alguns segundos, no volume do objeto e sem distância.
 * Uma amostra por vez: a nova cala a de antes.
 */

/** Quanto a amostra dura, em ms: o alarme dá duas voltas e o fogo já se reconhece. */
export const AMOSTRA_MS = 4000

export type ResultadoDaAmostra = 'tocando' | 'mudo'

let parar: (() => void) | null = null

export function pararAmostra(): void {
  parar?.()
  parar = null
}

/** `aoAcabar` roda quando ela termina sozinha ou outra entra no lugar. */
export function tocarAmostra(som: SomDoObjeto, carregar: CarregadorDeBytes, aoAcabar: () => void): ResultadoDaAmostra {
  pararAmostra()
  if (estaCalado(useSomStore.getState())) return 'mudo'
  const tocador = criarSonsDosObjetos(carregar)
  const { aCada: _aCada, ...semParar } = som
  tocador.atualizar([{ voz: 'amostra', som: semParar, ganho: som.volume }])
  const relogio = setTimeout(pararAmostra, AMOSTRA_MS)
  parar = () => {
    clearTimeout(relogio)
    tocador.destruir()
    aoAcabar()
  }
  return 'tocando'
}
