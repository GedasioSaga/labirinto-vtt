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

/** Quantas vezes seguintes o "Outro" confere atrás de um arranjo diferente (a sala minúscula pode só ter um). */
export const TENTATIVAS_DO_OUTRO = 6

/** A vez da primeira aplicação de uma escolha. */
export const PRIMEIRA_VEZ = 1

const sementeDaVez = (vez: number): number => Math.max(1, Math.floor(vez))

/** O arranjo do modelo na vez `vez`: a mesma vez, na mesma sala, dá o mesmo arranjo. */
export function saidaDaVez(grade: GradeDaSala, modelo: ModeloDeInterior, opcoes: OpcoesDaSaida, vez: number): Arranjo {
  return arranjarNaSala(grade, modelo, { ...opcoes, semente: sementeDaVez(vez) })
}

/** A cara do arranjo: tipo, centro (em px inteiros) e giro de cada peça. Dois arranjos iguais têm a mesma. */
export function assinaturaDoArranjo(arranjo: Arranjo): string {
  return arranjo.pecas.map((p) => `${p.tipo}@${Math.round(p.x)},${Math.round(p.y)}:${Math.round(p.giro)}`).join('|')
}

/**
 * O "Outro": a primeira vez depois de `vez` cujo arranjo difere do da vez atual. Nenhuma diferente nas
 * `TENTATIVAS_DO_OUTRO` seguintes (a sala só comporta um jeito): a vez seguinte, mesmo igual.
 */
export function outraSaida(grade: GradeDaSala, modelo: ModeloDeInterior, opcoes: OpcoesDaSaida, vez: number): { readonly vez: number; readonly arranjo: Arranjo } {
  const atual = assinaturaDoArranjo(saidaDaVez(grade, modelo, opcoes, vez))
  for (let passo = 1; passo <= TENTATIVAS_DO_OUTRO; passo += 1) {
    const arranjo = saidaDaVez(grade, modelo, opcoes, vez + passo)
    if (assinaturaDoArranjo(arranjo) !== atual) return { vez: vez + passo, arranjo }
  }
  return { vez: vez + 1, arranjo: saidaDaVez(grade, modelo, opcoes, vez + 1) }
}
