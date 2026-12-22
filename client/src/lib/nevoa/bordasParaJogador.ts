/**
 * AS BORDAS VIVAS DO JOGADOR (22/12/2026, itens 6 a 9): do mapa do mestre vai só o que a tela dele pinta sozinha, o encontro
 * dos chãos e a margem da água. Nunca a semente, a beira nem o pé da parede: com eles o jogador preveria onde falta uma
 * peça, e a falta aponta o segredo. Pura.
 */
import type { BordasDoMapa } from '../../types/mapa/bordas'

export function bordasParaJogador(bordas: BordasDoMapa | undefined): BordasDoMapa | undefined {
  if (bordas === undefined) return undefined
  const { encontro, margem } = bordas
  if (encontro === undefined && margem === undefined) return undefined
  return { ...(encontro === undefined ? {} : { encontro }), ...(margem === undefined ? {} : { margem }) }
}
