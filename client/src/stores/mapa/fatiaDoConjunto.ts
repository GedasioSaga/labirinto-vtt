/** Fatia da store do mapa: girar e crescer tudo o que está escolhido, junto, num passo só do desfazer. A conta mora em `regras/conjunto/transformar.ts`. */
import { isSelectionEmpty, selectionToAreaSelection } from '../../lib/selectionModel'
import { comOConjunto, type GestoDoConjunto } from '../../regras/conjunto/transformar'
import { levarOsDeCima } from '../../regras/interior/oQueEstaEmCima'
import { reparentRooms } from './ajudantes'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'
import { barradoPeloGesto } from './gesto'
import { movedRoomIds } from './selecao'

export interface AcoesDoConjunto {
  /** Gira os escolhidos em volta de um ponto, ou cresce todos a partir dele. */
  transformarEscolhidos: (gesto: GestoDoConjunto) => void
}

export function criarFatiaDoConjunto({ get, withHistory }: ContextoDaStore) {
  return {
    transformarEscolhidos: (gesto) => {
      const { map, selection } = get()
      if (isSelectionEmpty(selection) || barradoPeloGesto()) return
      const feito = comOConjunto(map, selection, gesto)
      if (feito === map) return
      const depois = reparentRooms(levarOsDeCima(map, feito, selectionToAreaSelection(selection).props), movedRoomIds(feito, selection), map)
      withHistory(() => depois)
    },
  } satisfies Partial<MapStoreState>
}
