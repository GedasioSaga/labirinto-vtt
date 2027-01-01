/** AS CÉLULAS DE UMA PARTE DA CAVERNA: da mancha guardada para a caixa em que se faz conta, e de volta. Pura. */
import type { ManchaDeCelulas } from '../../../types/mapa/relevo'
import type { ParteDaCaverna } from '../../../types/mapa/caverna'
import type { Ponto } from '../../cidade/contas'
import type { CelulasNaCaixa } from '../../formaDoTraco/voltas'
import { LINHA, celula, colunaDe, gravarMancha, lerMancha, linhaDe } from '../../relevo/celulas'
import { ABISMO, ALTO, CELULAS, CHAO, type MedidaDaMalha } from '../malha'
import { voltasDasCelulas } from '../previa'

/** O contorno das células sem os dentes delas, em quadrados do mapa: é assim que o olho lê a beira. */
export const contornoDasCelulas = (c: CelulasNaCaixa): Ponto[][] =>
  voltasDasCelulas(c, (q) => c.dentro[q] === 1, [0, 0, c.L / CELULAS, c.A / CELULAS]).map((volta) => volta.map(([x, y]): Ponto => [x + c.i0 / CELULAS, y + c.j0 / CELULAS]))

/** Salão e túnel abrem a rocha; nível e abismo mudam o que já está aberto, ou abrem o lugar deles. */
export const ehEspaco = ({ que }: Pick<ParteDaCaverna, 'que'>): boolean => que === 'salao' || que === 'tunel'
export const codigoDaParte = ({ que, nivel = ALTO }: Pick<ParteDaCaverna, 'que' | 'nivel'>): number => (que === 'abismo' ? ABISMO : que === 'nivel' ? nivel : CHAO)

const prontas = new WeakMap<ManchaDeCelulas, CelulasNaCaixa>()
export function daMancha(mancha: ManchaDeCelulas): CelulasNaCaixa {
  const pronta = prontas.get(mancha)
  if (pronta !== undefined) return pronta
  const celulas = lerMancha(mancha) ?? []
  const [i0, j0, L] = [mancha.i, mancha.j, mancha.w]
  const A = celulas.length === 0 ? 0 : linhaDe(celulas[celulas.length - 1]) - j0 + 1
  const dentro = new Uint8Array(L * A)
  for (const c of celulas) dentro[(linhaDe(c) - j0) * L + colunaDe(c) - i0] = 1
  const feita = { i0, j0, L, A, dentro }
  prontas.set(mancha, feita)
  return feita
}

export const celulasDe = ({ celulas }: Pick<ParteDaCaverna, 'celulas'>): CelulasNaCaixa => daMancha(celulas)

/** Só o que cai no mapa e passa por `serve`. `null` = nada sobrou. */
export function paraMancha({ i0, j0, L, A, dentro }: CelulasNaCaixa, medida: MedidaDaMalha, serve: (q: number) => boolean = () => true): ManchaDeCelulas | null {
  const celulas: number[] = []
  for (let j = Math.max(0, -j0); j < Math.min(A, medida.A - j0); j += 1) {
    for (let i = Math.max(0, -i0); i < Math.min(L, medida.L - i0); i += 1) if (dentro[j * L + i] === 1 && serve((j + j0) * medida.L + i + i0)) celulas.push(celula(i0 + i, j0 + j))
  }
  return gravarMancha(celulas)
}

/** Já dentro do mapa: só guarda. */
export const manchaDaCaixa = (c: CelulasNaCaixa): ManchaDeCelulas | null => paraMancha(c, { L: LINHA, A: LINHA })

export const tem = ({ i0, j0, L, A, dentro }: CelulasNaCaixa, i: number, j: number): boolean => i >= i0 && j >= j0 && i < i0 + L && j < j0 + A && dentro[(j - j0) * L + i - i0] === 1

/** Chama `f(coluna, linha)` em cada célula. */
export function cadaUma({ i0, j0, L, A, dentro }: CelulasNaCaixa, f: (i: number, j: number) => void): void {
  for (let j = 0; j < A; j += 1) for (let i = 0; i < L; i += 1) if (dentro[j * L + i] === 1) f(i + i0, j + j0)
}

const semSaida = new WeakMap<CelulasNaCaixa, CelulasNaCaixa>()
/** O que as células cercam por todos os lados: as colunas de rocha de um salão. */
export function cercadas(c: CelulasNaCaixa): CelulasNaCaixa {
  const pronta = semSaida.get(c)
  if (pronta !== undefined) return pronta
  const { L, A, dentro } = c
  const fora = new Uint8Array(L * A)
  const fila: number[] = []
  const entrar = (q: number): void => {
    if (dentro[q] === 1 || fora[q] === 1) return
    fora[q] = 1
    fila.push(q)
  }
  for (let i = 0; i < L; i += 1) for (const q of [i, (A - 1) * L + i]) if (A > 0) entrar(q)
  for (let j = 0; j < A; j += 1) for (const q of [j * L, j * L + L - 1]) entrar(q)
  for (let k = 0; k < fila.length; k += 1) {
    const q = fila[k]
    const i = q % L
    if (i > 0) entrar(q - 1)
    if (i < L - 1) entrar(q + 1)
    if (q >= L) entrar(q - L)
    if (q < L * (A - 1)) entrar(q + L)
  }
  const feita = { ...c, dentro: dentro.map((v, q) => (v === 0 && fora[q] === 0 ? 1 : 0)) }
  semSaida.set(c, feita)
  return feita
}
