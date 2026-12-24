import type { Arranjo, OpcoesDoArranjo } from './arranjo'
import { arranjarNaSala } from './casaInteira'
import type { GradeDaSala } from './gradeDaSala'
import type { ModeloDeInterior } from './modelos'

/*
 * A SAÍDA DA VEZ (interiores prontos, I3): cada clique da escolha tem uma "vez" (um número). Hoje a vez é a semente do
 * arranjo. Quando os modelos ganharem variantes (5 a 6 arranjos por modelo, pesquisa de 17/12), é aqui que a vez passa a
 * escolher a variante e a semente: o "Outro" da tela e a fatia (`stores/mapa/fatiaDoInterior.ts`) não mudam.
 */

/** As opções da escolha sem a semente: quem dá a semente é a vez. */
export type OpcoesDaSaida = Omit<OpcoesDoArranjo, 'semente'>

/** A vez da primeira aplicação de uma escolha. */
export const PRIMEIRA_VEZ = 1

const sementeDaVez = (vez: number): number => Math.max(1, Math.floor(vez))

/** O arranjo do modelo na vez `vez`: a mesma vez, na mesma sala, dá o mesmo arranjo. */
export function saidaDaVez(grade: GradeDaSala, modelo: ModeloDeInterior, opcoes: OpcoesDaSaida, vez: number): Arranjo {
  return arranjarNaSala(grade, modelo, { ...opcoes, semente: sementeDaVez(vez) })
}
