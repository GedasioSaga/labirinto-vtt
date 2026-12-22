/**
 * A PASSAGEM DA LUZ (22/12/2026, item 13): o anoitecer que anda aos poucos em vez de trocar seco. Pura. O tipo do fio
 * (`PassagemDaLuz`) mora em `lib/periodo.ts`. A frente A2 enche o andamento.
 */
import type { LuzDoJogador, PassagemDaLuz } from '../../lib/periodo'
import type { Periodo } from '../../types/map'

/** A troca de período em curso numa cena, como o mestre a conhece. */
export interface PassagemDoPeriodo {
  de: Periodo
  andadoMs: number
  duraMs: number
}

/** De 0 a 1; `null` = acabou ou não há. NEUTRO até a frente A2 encher. */
export function andamentoDaPassagem(_passagem: PassagemDaLuz | undefined, _agora: number): number | null {
  return null
}

/**
 * Como a luz entra na comparação "a tela dela mudou?": sem `passagem` (o relógio anda na página, e o andamento mudaria a
 * cada pergunta). `undefined` quando o que sobra é o dia sem tinta, fator nem hora: igual a não ter luz.
 */
export function luzParaComparar(luz: LuzDoJogador): LuzDoJogador | undefined {
  if (luz.passagem === undefined) return luz
  const { passagem: _passagem, ...resto } = luz
  const semNada = resto.periodo === 'dia' && resto.forca === 0 && resto.fatorDaLuz === undefined && resto.horaSolar === undefined
  return semNada ? undefined : resto
}
