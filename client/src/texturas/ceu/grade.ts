/**
 * A GRADE SOBRE A NUVEM (30/12/2026): as barras chatas em pé, as travessas e a moldura de cada painel de 2 x 2 casas. Vazada, deixa ver a nuvem de
 * verdade (o piso da passarela no ar); fechada por uma nuvem pintada, é o chão da biblioteca (`texturas/chaos/gradeSobreANuvem.ts`).
 */
import { ateALinha, comRebite } from '../chaos/_chaosDeMaquina'
import { fbm, luz, misturar, mod } from '../ruido'
import { FERRO_CLARO, FERRO_NEGRO } from './cores'
import { cobre, porCima, type Tinta } from './faixa'

const PAINEL = 2
const BARRA = { passo: 0.25, meia: 0.042 } as const
const TRAVESSA = { passo: 0.5, meia: 0.026 } as const
const MOLDURA = 0.085

/** O ponto da grade, em casas; `cheia` = o painel de tábua de ferro, um a cada tantos, onde a grade foi remendada. */
export function pontoDaGrade(x: number, y: number, remendos: boolean): Tinta | null {
  const [i, j] = [Math.floor(mod(x, 8) / PAINEL), Math.floor(mod(y, 8) / PAINEL)]
  const [bx, by] = [ateALinha(x, PAINEL), ateALinha(y, PAINEL)]
  const naMoldura = Math.min(Math.abs(bx), Math.abs(by)) - MOLDURA
  const gasto = fbm(mod(x, 8) / 8, mod(y, 8) / 8, 24, 3, 671)
  let t: Tinta | null = null
  if (remendos && (i * 3 + j * 5) % 7 === 2) {
    const d = Math.max(Math.abs(ateALinha(x - 1, PAINEL)), Math.abs(ateALinha(y - 1, PAINEL))) - 0.86
    t = { cor: luz(misturar(FERRO_NEGRO, FERRO_CLARO, 0.35 + gasto * 0.3), Math.abs(ateALinha(x + y, 0.28)) < 0.03 ? 0.14 : 0), alfa: cobre(d) }
  }
  if (t === null) {
    const travessa = ateALinha(y - 0.25, TRAVESSA.passo)
    t = { cor: luz(misturar(FERRO_NEGRO, FERRO_CLARO, 0.3), travessa < 0 ? 0.06 : -0.26), alfa: cobre(Math.abs(travessa) - TRAVESSA.meia) }
    const barra = ateALinha(x - BARRA.passo / 2, BARRA.passo)
    t = porCima(t, { cor: luz(misturar(FERRO_NEGRO, FERRO_CLARO, 0.62 + gasto * 0.3), barra < -0.006 ? 0.16 : -0.2), alfa: cobre(Math.abs(barra) - BARRA.meia) })
  }
  if (naMoldura < 0.03) {
    const beira = Math.min(bx, by) < 0 ? 0.08 : -0.12
    const cor = comRebite(luz(misturar(FERRO_NEGRO, FERRO_CLARO, 0.42 + gasto * 0.25), beira), ateALinha(x, PAINEL / 2), ateALinha(y, PAINEL / 2), 0.05, luz(FERRO_CLARO, 0.16))
    t = porCima(t, { cor, alfa: cobre(naMoldura) })
  }
  return t
}
