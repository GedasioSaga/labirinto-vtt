/** O CHÃO EM VOLTA DA CIDADE (P57): o material da peça que o botão põe embaixo dela, em cada terreno. Trocar de terreno troca só ele. Pura. */
import type { FloorPiece } from '../../../types/map'
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'

export type ChaoEmVolta = 'grama-calma' | 'grama-seca' | 'areia-do-deserto' | 'areia-de-ferro'
export const CHAOS_EM_VOLTA: readonly ChaoEmVolta[] = ['grama-calma', 'grama-seca', 'areia-do-deserto', 'areia-de-ferro']
export const ehChaoDeAreia = (material: string): boolean => material === 'areia-do-deserto' || material === 'areia-de-ferro'
const ehChaoEmVolta = (material: string | undefined): boolean => CHAOS_EM_VOLTA.some((m) => m === material)

type Cara = Pick<EscolhasDaCidade, 'terreno' | 'estilo'>
/** A cidade branca pede a grama seca do sul. */
export const chaoEmVolta = ({ terreno, estilo }: Cara): ChaoEmVolta =>
  terreno === undefined ? (estilo === undefined ? 'grama-calma' : 'grama-seca') : terreno.qual === 'ferro' ? 'areia-de-ferro' : 'areia-do-deserto'

/** O chão do mapa com a peça da cidade no terreno de agora. `daCidade` = a que o botão pôs; na cidade feita à mão, vale toda área de grama ou de areia. */
export function comOChaoEmVolta(floor: readonly FloorPiece[], daCidade: string | undefined, antes: Cara, agora: Cara): FloorPiece[] {
  if (antes.terreno?.qual === agora.terreno?.qual) return [...floor]
  const material = chaoEmVolta(agora)
  const ehDela = (p: FloorPiece): boolean => p.op === 'add' && p.shape.kind !== 'corridor' && ehChaoEmVolta(p.material) && (daCidade === undefined || p.id === daCidade)
  return floor.map((p) => (ehDela(p) ? { ...p, material } : p))
}
