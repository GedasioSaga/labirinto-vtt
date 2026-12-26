import { pisoDe } from '../../lib/pisoDaEntidade'
import { findContainingRoom } from '../../lib/roomNesting'
import type { MapData, Prop, Region, TipoMobilia } from '../../types/map'
import { doQuadroAoMundo, gradeDaSala, noQuadro } from '../interior/gradeDaSala'
import { casinhaDe, comodoFechado, espacoDoPiso, type EspacoDoPiso } from './espacoDeParedes'
import { leitosDoMovel } from './leitos'
import type { LugarDaCena } from './lugares'

/*
 * POR QUE A CASA DORME N (26/12/2026): as camas por cômodo, para a tela dizer "quarto: cama de casal (2)". O cômodo sai da
 * planta gravada (`Region.planta`), senão do nome da sub-sala; sem os dois, só o andar. É conta de clique: a tela pede
 * para a casa que está aberta, e não para a cidade inteira.
 */

/** O cômodo da cama: o uso gravado na planta, o nome da sub-sala, ou nada. */
export type ComodoDaCama = { readonly uso: string } | { readonly nome: string } | null

export interface CamasDoComodo {
  readonly comodo: ComodoDaCama
  readonly piso: number
  readonly camas: readonly { readonly tipo: TipoMobilia; readonly quantas: number; readonly vagas: number }[]
}

/** O uso do cômodo gravado em que o ponto está: a âncora dele cai no mesmo espaço entre paredes. */
export function usoGravadoNoPonto(map: Pick<MapData, 'grid' | 'regions' | 'walls' | 'props'>, sala: Region, espaco: EspacoDoPiso, x: number, y: number): string | null {
  const comodos = sala.planta?.comodos ?? []
  if (comodos.length === 0) return null
  const comodo = comodoFechado(espaco, casinhaDe(espaco, x, y))
  const grade = comodo === null ? null : gradeDaSala(map, sala.id, { obstaculos: [] })
  if (comodo === null || grade === null) return null
  for (const c of comodos) {
    const meio = doQuadroAoMundo(grade.quadro, noQuadro(grade, (c.ancora % grade.colunas) + 0.5, Math.floor(c.ancora / grade.colunas) + 0.5))
    if (comodo.has(casinhaDe(espaco, meio.x, meio.y))) return c.uso
  }
  return null
}

type MapaDoPorque = Pick<MapData, 'grid' | 'regions' | 'walls' | 'props' | 'width' | 'height'>

function comodoDaCama(map: MapaDoPorque, lugar: LugarDaCena, cama: Prop, espacoDe: (piso: number) => EspacoDoPiso): ComodoDaCama {
  const piso = pisoDe(cama)
  for (const parte of lugar.partes) {
    if (parte.tipo !== 'sala' || parte.piso !== piso) continue
    const dentro = findContainingRoom([...parte.salas], [{ x: cama.x, y: cama.y }])
    if (dentro === null) continue
    const uso = usoGravadoNoPonto(map, dentro, espacoDe(piso), cama.x, cama.y)
    if (uso !== null) return { uso }
    const nome = dentro.room?.name.trim() ?? ''
    return dentro.id === parte.raiz.id || nome === '' ? null : { nome }
  }
  return null
}

/** As camas da casa por cômodo, na ordem dos andares; o cômodo com mais vagas primeiro. */
export function porQueDorme(map: MapaDoPorque, lugar: LugarDaCena): CamasDoComodo[] {
  const espacos = new Map<number, EspacoDoPiso>()
  const espacoDe = (piso: number): EspacoDoPiso => {
    const espaco = espacos.get(piso) ?? espacoDoPiso(map, piso)
    espacos.set(piso, espaco)
    return espaco
  }
  const grupos = new Map<string, { comodo: ComodoDaCama; piso: number; porTipo: Map<TipoMobilia, number> }>()
  for (const cama of lugar.camas) {
    if (cama.mobilia === undefined) continue
    const comodo = comodoDaCama(map, lugar, cama, espacoDe)
    const chave = JSON.stringify([pisoDe(cama), comodo])
    const grupo = grupos.get(chave) ?? { comodo, piso: pisoDe(cama), porTipo: new Map<TipoMobilia, number>() }
    grupo.porTipo.set(cama.mobilia, (grupo.porTipo.get(cama.mobilia) ?? 0) + 1)
    grupos.set(chave, grupo)
  }
  const vagasDe = (camas: CamasDoComodo['camas']): number => camas.reduce((soma, c) => soma + c.vagas, 0)
  return [...grupos.values()]
    .map(({ comodo, piso, porTipo }) => ({ comodo, piso, camas: [...porTipo].map(([tipo, quantas]) => ({ tipo, quantas, vagas: quantas * leitosDoMovel(tipo) })) }))
    .sort((a, b) => lugar.pisos.indexOf(a.piso) - lugar.pisos.indexOf(b.piso) || vagasDe(b.camas) - vagasDe(a.camas))
}
