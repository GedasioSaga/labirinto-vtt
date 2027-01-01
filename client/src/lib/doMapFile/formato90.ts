/**
 * O FORMATO 90 DO MAPA (01/01/2027): a água e os muros do Construtor de cidade. O rio mais largo que a régua de antes, o muro mais fino, mais
 * grosso ou com as torres mais juntas, o que o mestre pôs e tirou à mão num muro (torre, portão, canhão), o muro que para na água, e a água, o
 * cais ou o muro trancado ou com o nome que a jogadora conhece. O app de antes apertaria as medidas e jogaria o resto fora ao gravar. Com o 90
 * ele abre só para leitura e avisa. Mapa sem nada disso grava igual ao que era. Quem lê são `lib/agua/dados.ts`, `cidadeDoArquivo.ts` e
 * `regras/construtor/conferir.ts`.
 */
import type { MapData } from '../../types/map'
import type { MuralhaDoMapa } from '../../types/mapa/cidade'
import { LARGURA_DO_RIO } from '../agua/dados'

export type MapaDoFormato90 = Pick<MapData, 'cidade' | 'aguas'>

/** O que o app de antes aceitava num muro. */
const [LARGURA_DE_ANTES, TORRES_DE_ANTES] = [[1.5, 4], [10, 60]] as const // as const: cada uma é um par de limites
const fora = (v: number, [menor, maior]: readonly [number, number]): boolean => v < menor || v > maior
const muroNovo = ({ largura, cadaTorre, tiradas, postas, portoesPostos, naAgua }: MuralhaDoMapa): boolean =>
  fora(largura, LARGURA_DE_ANTES) || fora(cadaTorre, TORRES_DE_ANTES) || (tiradas ?? postas ?? portoesPostos ?? naAgua) !== undefined

export function usaCampoDoFormato90({ cidade, aguas = [] }: MapaDoFormato90): boolean {
  if (aguas.some((a) => a.tipo === 'rio' && (a.largura ?? 0) > LARGURA_DO_RIO.max) || (cidade?.muralhas ?? []).some(muroNovo)) return true
  const tabelas = cidade?.construtor?.dados.tabelas
  if (tabelas === undefined) return false
  return [...tabelas.aguas, ...tabelas.obras, ...tabelas.muros].some((r) => r.trancada === true || r.conhecida === true) || tabelas.muros.some((m) => m.canhoes !== undefined || m.tiradas !== undefined || m.postas !== undefined || m.portoes !== undefined || m.paraNaAgua !== undefined)
}
