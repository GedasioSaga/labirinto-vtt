/** Fatia da store da aventura: os BARALHOS da campanha (`lib/cartas/tipos.ts`). Mudam o `adventure.json` (`structureDirty`), fora do Ctrl+Z da cena. */
import { lerBaralhos } from '../../lib/cartas/leitor'
import type { Baralho } from '../../lib/cartas/tipos'
import type { ContextoDaAventura } from './contexto'

export interface AcoesDosBaralhos {
  /**
   * Troca a lista inteira; vazia tira a chave. O mapa sem aventura vira uma, para ter onde guardar. `false` = não coube
   * (`TETO_DE_BARALHOS`) ou um baralho veio torto, e nada mudou.
   */
  setBaralhos: (baralhos: readonly Baralho[]) => boolean
}

export function criarFatiaDosBaralhos({ set, get }: ContextoDaAventura): AcoesDosBaralhos {
  return {
    setBaralhos: (baralhos) => {
      const lidos = lerBaralhos(baralhos) ?? []
      if (lidos.length !== baralhos.length) return false
      if (get().adventure === null) get().virarAventura(null)
      const { adventure } = get()
      if (adventure === null) return false
      const { baralhos: _antes, ...semBaralhos } = adventure
      set({ adventure: lidos.length === 0 ? semBaralhos : { ...adventure, baralhos: lidos }, structureDirty: true })
      return true
    },
  }
}
