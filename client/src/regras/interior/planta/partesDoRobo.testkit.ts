/*
 * AS PARTES DE UM ROBÔ (24/12/2026): os robôs das plantas com 200 sementes num teste só estouravam o tempo e acabavam sem
 * dizer nada. Cada parte é um teste, com as sementes seguidas dela, e termina em poucos minutos. Roda uma só com
 * `-t "sementes 41 a 80"`.
 */

export interface ParteDoRobo {
  readonly nome: string
  /** A primeira e a última semente, as duas inclusive. */
  readonly de: number
  readonly ate: number
}

/** As sementes de 1 a `sementes`, em partes de até `porParte`. */
export function partesDasSementes(sementes: number, porParte: number): ParteDoRobo[] {
  return Array.from({ length: Math.ceil(sementes / porParte) }, (_, k) => {
    const de = k * porParte + 1
    const ate = Math.min(sementes, de + porParte - 1)
    return { nome: `sementes ${de} a ${ate}`, de, ate }
  })
}
