import type { Prop } from '../../types/map'
import type { Arranjo } from './arranjo'
import { firme } from './chaoDaSala'
import type { PecaPosta } from './colocacao'

/*
 * OUTRA SALA (24/12/2026, conferência do item 17): clicar de novo no mesmo modelo repetia a sala. O "Outro" comparava o
 * arranjo cru, e o que vem depois dele (o meio, a quantidade, a conferência) podia fazer dois arranjos diferentes
 * acabarem na mesma sala. Aqui se compara a sala pronta com a que está no mapa, pelos móveis de pé: trocar só a vela da
 * mesa não é outra sala. Puro. Quem chama: `aplicar.ts`.
 */

/** A sala de uma vez, como vai ao mapa. */
export interface SalaPronta {
  readonly vez: number
  readonly arranjo: Arranjo
  readonly pecas: readonly PecaPosta[]
}

/** Quantas vezes entram na procura de uma sala bem diferente; e, se todas repetem a de antes, até quantas. */
const PROCURA = 3
const PROCURA_DA_IGUAL = 7
/** É bem diferente quando ao menos esta parte dos móveis de pé mudou de tipo, de lugar ou de lado. */
const PARTE_QUE_MUDA = 0.34

const cara = (tipo: string | undefined, x: number, y: number, giro: number): string => `${tipo}@${Math.round(x)},${Math.round(y)}:${Math.round(giro)}`

/** A parte dos móveis de pé de `pecas` que não estava no mapa, de 0 (a mesma sala) a 1. */
function mudou(pecas: readonly PecaPosta[], antes: ReadonlySet<string>): number {
  const dePe = pecas.filter(firme)
  return dePe.length === 0 ? 0 : dePe.filter((p) => !antes.has(cara(p.tipo, p.x, p.y, p.giro))).length / dePe.length
}

/**
 * A primeira vez, de `vez` em diante, cuja sala difere bem de `antes` (os móveis do clique anterior). Sem nenhuma em
 * `PROCURA` vezes, a que mais difere; se todas repetem, segue até `PROCURA_DA_IGUAL` atrás de qualquer diferença. Começa
 * na própria `vez` porque a versão seguinte do modelo pode já dar outra sala, a da miniatura dela.
 */
export function outraSala(naVez: (vez: number) => SalaPronta, vez: number, antes: readonly Prop[]): SalaPronta {
  const deAntes = new Set(antes.map((p) => cara(p.mobilia, p.x, p.y, p.rotation ?? 0)))
  let melhor = naVez(vez)
  let quanto = mudou(melhor.pecas, deAntes)
  for (let n = 1; n < PROCURA_DA_IGUAL && (n < PROCURA ? quanto < PARTE_QUE_MUDA : quanto === 0); n += 1) {
    const outra = naVez(vez + n)
    const muda = mudou(outra.pecas, deAntes)
    if (muda > quanto) [melhor, quanto] = [outra, muda]
  }
  // Nada mudou em nenhuma: a vez anda assim mesmo, para o clique seguinte procurar mais adiante.
  return quanto === 0 ? { ...melhor, vez: vez + PROCURA_DA_IGUAL - 1 } : melhor
}
