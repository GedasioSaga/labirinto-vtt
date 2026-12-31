/** O CHÃO EM VOLTA DA CIDADE (P57): o material da peça que o botão põe embaixo dela, em cada terreno. Trocar de terreno troca só ele, e a grama volta a ser a que era. Pura. */
import { pisoDe } from '../../../lib/pisoDaEntidade'
import type { FloorPiece } from '../../../types/map'
import type { ChaoDeAntes, CidadeDoMapa, EscolhasDaCidade } from '../../../types/mapa/cidade'

export type ChaoEmVolta = 'grama-calma' | 'grama-seca' | 'areia-do-deserto' | 'areia-de-ferro'
export const CHAOS_EM_VOLTA: readonly ChaoEmVolta[] = ['grama-calma', 'grama-seca', 'areia-do-deserto', 'areia-de-ferro']
export const ehChaoDeAreia = (material: string): boolean => material === 'areia-do-deserto' || material === 'areia-de-ferro'
const ehChaoEmVolta = (material: string | undefined): boolean => CHAOS_EM_VOLTA.some((m) => m === material)

type Cara = Pick<EscolhasDaCidade, 'terreno' | 'estilo'>
/** A cidade branca pede a grama seca do sul. */
export const chaoEmVolta = ({ terreno, estilo }: Cara): ChaoEmVolta =>
  terreno === undefined ? (estilo === undefined ? 'grama-calma' : 'grama-seca') : terreno.qual === 'ferro' ? 'areia-de-ferro' : 'areia-do-deserto'

/** O que veio do arquivo: só peça e chão que ele conhece. */
export function lerChaoDeAntes(valor: unknown): Pick<CidadeDoMapa, 'chaoDeAntes'> {
  const lista: readonly unknown[] = Array.isArray(valor) ? valor : []
  const lidos = lista.flatMap((v): ChaoDeAntes[number][] => (Array.isArray(v) && typeof v[0] === 'string' && typeof v[1] === 'string' && ehChaoEmVolta(v[1]) ? [[v[0], v[1]]] : []))
  return lidos.length === 0 ? {} : { chaoDeAntes: lidos }
}

/**
 * O chão do térreo com a peça da cidade no terreno de agora, e o que cada uma era antes da areia. Na cidade feita à mão vale toda área de
 * grama ou de areia; a grama que o mestre pintou depois no meio do deserto fica.
 */
export function comOChaoEmVolta(floor: FloorPiece[], { chaoDeAntes = [], ...antes }: Pick<CidadeDoMapa, 'terreno' | 'estilo' | 'pronta' | 'chaoDeAntes'>, agora: Cara): { readonly floor: FloorPiece[]; readonly chaoDeAntes: ChaoDeAntes } {
  if (antes.terreno?.qual === agora.terreno?.qual) return { floor, chaoDeAntes }
  const [daCidade, material, eram] = [antes.pronta?.grama, chaoEmVolta(agora), new Map(chaoDeAntes)]
  const muda = (p: FloorPiece): boolean => pisoDe(p) === 0 && p.op === 'add' && p.shape.kind !== 'corridor' && p.material !== undefined && (daCidade === undefined || p.id === daCidade)
    && (antes.terreno === undefined ? ehChaoEmVolta(p.material) : ehChaoDeAreia(p.material))
  if (agora.terreno === undefined) return { floor: floor.map((p) => (muda(p) ? { ...p, material: eram.get(p.id) ?? (p.id === daCidade ? material : p.material) } : p)), chaoDeAntes: [] }
  const novas = floor.flatMap((p): ChaoDeAntes[number][] => (muda(p) && p.material !== undefined && !eram.has(p.id) ? [[p.id, p.material]] : []))
  return { floor: floor.map((p) => (muda(p) ? { ...p, material } : p)), chaoDeAntes: [...chaoDeAntes, ...novas] }
}
