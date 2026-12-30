/** O BOTE NO PÍER (P46): um bote de verdade, já pronto para quem joga subir, na água ao lado da travessia ou do píer. */
import { pisoDe } from '../../lib/pisoDaEntidade'
import { lugarDoBote } from '../../regras/cidade/mar/lugarDoBote'
import type { RuaDaCena } from '../../regras/cidade/terreno'
import { objetoNoLugar, temCorpo } from '../../regras/veiculo/corpo'
import type { MapData, Prop } from '../../types/map'
import { useMapStore } from '../mapStore'

type Retangulo = Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation'>

/** O que já está no térreo: o segundo bote não nasce em cima do primeiro, nem de quem nada ali. */
function oQueOcupa({ tokens, props, grid }: MapData): Retangulo[] {
  const fichas = tokens.filter((t) => pisoDe(t) === 0).map((t): Retangulo => (temCorpo(t) ? objetoNoLugar(t, grid) : { x: t.x, y: t.y, width: (t.size ?? 1) * grid, height: (t.size ?? 1) * grid }))
  return [...fichas, ...props.filter((p) => pisoDe(p) === 0)]
}

/** Devolve o que dizer a quem apertou. */
export function porBote(rua: RuaDaCena): string {
  const { map, porVeiculo } = useMapStore.getState()
  const { cidade } = map
  const mar = map.aguas?.find((a) => a.ilhas !== undefined)
  const lugar = cidade === undefined || mar === undefined ? null : lugarDoBote(mar, rua, cidade.grade, oQueOcupa(map))
  if (lugar === null) return 'Não há água livre do lado desta rua para um bote.'
  porVeiculo({ id: crypto.randomUUID(), src: '', linkedMapPath: null, mobilia: 'bote', ...lugar })
  return 'O bote está na água. Ctrl+Z tira.'
}
