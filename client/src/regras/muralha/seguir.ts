/**
 * A ALTURA SEGUE A PEÇA: pôr, mover, girar, esticar, copiar, apagar e desfazer uma peça de muralha leva a altura do chão junto, como a garganta do
 * relevo segue o rio. O mestre mexe numa coisa só. Pura.
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData } from '../../types/map'
import type { FormaDoRelevo, MuralhaDoRelevo } from '../../types/mapa/relevo'
import { cenaDoRelevo, comOGestoNoRelevo } from '../relevo/noMapa'
import { muralhaDaPeca, temMuralha } from './geometria'

const daPeca = (f: FormaDoRelevo): f is MuralhaDoRelevo & { objeto: string } => f.tipo === 'muralha' && f.objeto !== undefined

/** O mapa com a altura de cada peça de muralha no lugar dela. Nada mudou: o próprio mapa. */
export function comAsMuralhasNoLugar(map: MapData): MapData {
  const pisos = new Set([...map.props.filter((p) => temMuralha({ props: [p] })).map((p) => pisoDe(p)), ...(map.alturas ?? []).filter((a) => a.formas.some(daPeca)).map((a) => pisoDe(a))])
  return [...pisos].reduce((atual, piso) => {
    const { piso: andar } = cenaDoRelevo(atual, piso)
    const querem = new Map(atual.props.flatMap((p) => {
      const forma = pisoDe(p) === piso ? muralhaDaPeca(p, andar.grade) : null
      return forma === null ? [] : [[forma.id, forma] as const]
    }))
    // A forma que já existe fica no lugar dela na lista: a ordem é a de quem nasceu antes.
    const ficam = andar.formas.flatMap((f): FormaDoRelevo[] => {
      if (!daPeca(f)) return [f]
      const nova = querem.get(f.id)
      querem.delete(f.id)
      return nova === undefined ? [] : [JSON.stringify(nova) === JSON.stringify(f) ? f : nova]
    })
    const formas = [...ficam, ...querem.values()]
    if (formas.length === andar.formas.length && formas.every((f, k) => f === andar.formas[k])) return atual
    return comOGestoNoRelevo(atual, piso, { piso: { ...andar, formas }, id: null, avisos: [] }).map
  }, map)
}

/** Depois de um passo do mestre. Quem não mexeu em objeto nem na grade não paga nada. */
export const comAsMuralhasSeguidas = (antes: MapData, depois: MapData): MapData =>
  antes.props === depois.props && antes.grid === depois.grid && antes.alturas === depois.alturas ? depois : comAsMuralhasNoLugar(depois)
