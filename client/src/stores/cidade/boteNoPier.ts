/** O BOTE NO PÍER (P46): um bote de verdade, já pronto para quem joga subir, na água ao lado da travessia ou do píer. */
import { lugarDoBote } from '../../regras/cidade/mar/lugarDoBote'
import type { RuaDaCena } from '../../regras/cidade/terreno'
import { useMapStore } from '../mapStore'

/** Devolve o que dizer a quem apertou. */
export function porBote(rua: RuaDaCena): string {
  const { map, porVeiculo } = useMapStore.getState()
  const { cidade } = map
  const mar = map.aguas?.find((a) => a.ilhas !== undefined)
  const lugar = cidade === undefined || mar === undefined ? null : lugarDoBote(mar, rua, cidade.grade)
  if (lugar === null) return 'Não há água livre do lado desta rua para um bote.'
  porVeiculo({ id: crypto.randomUUID(), src: '', linkedMapPath: null, mobilia: 'bote', ...lugar })
  return 'O bote está na água. Ctrl+Z tira.'
}
