/**
 * O QUE PENDE DA PAREDE DA SALA SECRETA, DO LADO DE DENTRO (24/12/2026, conferência do item 17). O espelho pendurado cabe
 * inteiro no corpo da parede: com o meio alguns px além do eixo, nenhuma amostra da silhueta (`propSamplePoints`) cai na
 * sala, e a jogadora do outro lado da parede recebia o espelho de uma sala que não existe para ela.
 *
 * Preso na parede (a régua de `presoNaParede`: o meio a até meia espessura mais 3 px do eixo), o pendurado mora no lado
 * para onde a FRENTE dele olha. Só isso muda: o quadro do corredor, na mesma parede e virado para o corredor, segue indo, e
 * o que não é de pendurar segue só pela silhueta.
 *
 * Sem giro a frente é o sul de fábrica, e não um lado que alguém escolheu: o espelho que o mestre arrasta para fora da
 * parede norte olha para a sala sem querer, e sumia da jogadora do corredor (24/12/2026, segunda conferência). Esse só é da
 * sala com o meio dentro dela. O que o Mobiliar põe sem giro tem sempre o meio dentro.
 */
import type { MapData, Prop, Wall } from '../../types/map'
import { PENDURADAS } from '../../regras/interior/regua/moveis'
import { ladoDaFrenteNaParede, type ParedeQueSegura, paredesQueSeguram, presoNaParede } from '../faixasDaParede'
import { type BoxedRing, inAnyRing } from './caixas'

/** Alguém virou a peça: a frente dela diz o lado. */
const virada = (prop: Prop): boolean => (prop.rotation ?? 0) % 360 !== 0

/** O pendurado está numa das `salas` pelo lado para onde a frente dele olha? As paredes só são medidas se há quem perguntar. */
export function penduradoNaSecreta(walls: readonly Wall[], grid: number, salas: readonly BoxedRing[]): (prop: Prop) => boolean {
  if (salas.length === 0) return () => false
  let perto: readonly ParedeQueSegura[] | null = null
  const paredesDasSalas = (): readonly ParedeQueSegura[] =>
    (perto ??= paredesQueSeguram(walls, grid).filter((w) => salas.some((s) => w.minX <= s.maxX && w.maxX >= s.minX && w.minY <= s.maxY && w.maxY >= s.minY)))
  const ehDaSala = (prop: Prop): boolean => (virada(prop) || inAnyRing(salas, prop)) && ladoDaFrenteNaParede(prop, paredesDasSalas()).some((p) => inAnyRing(salas, p))
  return (prop) => prop.mobilia !== undefined && PENDURADAS.has(prop.mobilia) && ehDaSala(prop)
}

/**
 * Os objetos sem os que estão presos SÓ em paredes de camada que ela não vê (`escondida`): eles moram na camada da parede, e somem
 * com ela. Preso também numa que ela vê, fica. Nenhum = a mesma lista.
 */
export function semOsDaParedeEscondida(props: MapData['props'], walls: readonly Wall[], grid: number, escondida: (w: Wall) => boolean): MapData['props'] {
  const seguramEscondidas = paredesQueSeguram(walls.filter(escondida), grid)
  if (seguramEscondidas.length === 0) return props
  const seguramVistas = paredesQueSeguram(walls.filter((w) => !escondida(w)), grid)
  return props.filter((p) => !presoNaParede(p, seguramEscondidas) || presoNaParede(p, seguramVistas))
}

/** Os objetos sem os pendurados do lado de dentro das `salas`. Nenhum = a mesma lista. */
export function semOsPenduradosDaSecreta(props: MapData['props'], walls: readonly Wall[], grid: number, salas: readonly BoxedRing[]): MapData['props'] {
  const deDentro = penduradoNaSecreta(walls, grid, salas)
  return props.some(deDentro) ? props.filter((p) => !deDentro(p)) : props
}
