/** A ALTURA DA MURALHA na peça (31/12/2026): a escolha do mestre, a leitura do arquivo e a escada que falta para se subir. Pura. */
import type { MapData, Prop } from '../../types/map'
import { ALTURA_DA_MURALHA, ehPecaDeMuralha } from './geometria'

const vale = (altura: unknown): altura is number => typeof altura === 'number' && Number.isInteger(altura) && altura >= ALTURA_DA_MURALHA.min && altura <= ALTURA_DA_MURALHA.max

/** O campo só fica na peça de muralha, inteiro e dentro dos limites; a altura de fábrica não se grava. */
export function lerAlturaDaMuralha(prop: Prop): Prop {
  if (!Object.hasOwn(prop, 'alturaDaMuralha')) return prop
  if (ehPecaDeMuralha(prop.mobilia) && vale(prop.alturaDaMuralha) && prop.alturaDaMuralha !== ALTURA_DA_MURALHA.padrao) return prop
  const { alturaDaMuralha: _fora, ...resto } = prop
  return resto
}

/** A peça com outra altura: a mesma, o próprio mapa. A altura do chão vem atrás dela (`seguir.ts`). */
export function comAlturaDaMuralha(map: MapData, id: string, altura: number): MapData {
  const antes = map.props.find((p) => p.id === id)
  if (antes === undefined || antes.locked === true || !ehPecaDeMuralha(antes.mobilia) || !vale(altura) || (antes.alturaDaMuralha ?? ALTURA_DA_MURALHA.padrao) === altura) return map
  const depois = lerAlturaDaMuralha({ ...antes, alturaDaMuralha: altura })
  return { ...map, props: map.props.map((p) => (p === antes ? depois : p)) }
}
