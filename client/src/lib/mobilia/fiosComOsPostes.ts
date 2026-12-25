import type { MapData, Prop } from '../../types/map'
import { jeitoDoFio, travessaDoPoste } from './fio'
import { muroDoTraco, type PontoDoMuro } from './muroDeFogo'

/**
 * O POSTE MOVIDO LEVA O FIO (25/12/2026): a ponta e os cantos que estavam na travessa vão com ela; os outros ficam. Quem
 * chama é a store (`mapStore.ts`, no `withHistory` e no fim do arrasto): todo jeito de mover ou girar o poste passa por lá,
 * e o Ctrl+Z devolve os dois juntos. Durante o arrasto o fio espera: o desenho dele é refeito ponto a ponto, e a cada
 * quadro pesaria. O fio travado não anda, e o que se mexeu no mesmo passo já está onde devia.
 */

/** Até onde a ponta conta como presa à travessa, em casas: a fração gravada arredonda. */
const PRESA = 0.05

interface PassoDaTravessa {
  readonly piso: number
  readonly de: PontoDoMuro
  readonly para: PontoDoMuro
}

/** As travessas que saíram do lugar entre um mapa e o outro. */
function travessasQueAndaram(antes: readonly Prop[], depois: ReadonlyMap<string, Prop>): PassoDaTravessa[] {
  return antes.flatMap((poste) => {
    const agora = poste.mobilia === 'posteDeFio' ? depois.get(poste.id) : undefined
    if (agora === undefined || agora === poste) return []
    const de = travessaDoPoste(poste)
    const para = travessaDoPoste(agora)
    return de.x === para.x && de.y === para.y ? [] : [{ piso: poste.piso ?? 0, de, para }]
  })
}

/** Os cantos do fio em px do mapa. */
function cantosNoMapa(fio: Prop, tracado: readonly PontoDoMuro[]): PontoDoMuro[] {
  const giro = ((fio.rotation ?? 0) * Math.PI) / 180
  return tracado.map((ponto) => {
    const x = (ponto.x - 0.5) * fio.width
    const y = (ponto.y - 0.5) * fio.height
    return { x: fio.x + x * Math.cos(giro) - y * Math.sin(giro), y: fio.y + x * Math.sin(giro) + y * Math.cos(giro) }
  })
}

function mesmoLugar(a: Prop, b: Prop): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height && (a.rotation ?? 0) === (b.rotation ?? 0) && a.tracado === b.tracado
}

export function comOsFiosNosPostes(antes: Pick<MapData, 'props'>, depois: MapData): MapData {
  if (antes.props === depois.props || !depois.props.some((prop) => jeitoDoFio(prop.mobilia) === 'esticado')) return depois
  const passos = travessasQueAndaram(antes.props, new Map(depois.props.map((prop) => [prop.id, prop])))
  if (passos.length === 0) return depois
  const eram = new Map(antes.props.map((prop) => [prop.id, prop]))
  let mudou = false
  const props = depois.props.map((fio) => {
    const era = eram.get(fio.id)
    if (jeitoDoFio(fio.mobilia) !== 'esticado' || fio.tracado === undefined || fio.locked === true || era === undefined || !mesmoLugar(era, fio)) return fio
    let preso = false
    const cantos = cantosNoMapa(fio, fio.tracado).map((canto) => {
      const passo = passos.find(({ piso, de }) => piso === (fio.piso ?? 0) && Math.hypot(de.x - canto.x, de.y - canto.y) <= PRESA * depois.grid)
      if (passo !== undefined) preso = true
      return passo?.para ?? canto
    })
    // `null`: os dois postes ficaram quase no mesmo lugar, e o fio não tem mais por onde passar.
    const linha = preso ? muroDoTraco(cantos, depois.grid) : null
    if (linha === null) return fio
    mudou = true
    return { ...fio, x: linha.x, y: linha.y, width: linha.width, height: linha.height, tracado: linha.tracado, ...(fio.rotation === undefined ? {} : { rotation: 0 }) }
  })
  return mudou ? { ...depois, props } : depois
}
