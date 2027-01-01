/**
 * AS PLANTAS E AS PEDRAS POR LUGAR: cada célula guarda, num número só, se as árvores, o mato e as pedras dali seguem a régua do andar, a da
 * forma que manda nela, ou o que o pincel do mestre fez. A malha guarda só o que é da própria célula, no mestre e na jogadora; o chão em volta da
 * forma é achado na hora de pintar (`comOEmVolta`), pelas células que cada um conhece: assim o que cerca uma montanha que ela não viu nunca viaja. Puro.
 */
import type { AlturasDoPiso, PlantasDaForma, PlantasDaMao } from '../../types/mapa/relevo'
import { entre } from '../cidade/contas'
import { colunaDe, lerMancha, linhaDe } from './celulas'
import type { MalhaDoRelevo } from './malha'
import type { PlantaDoRelevo, PlantasDoRelevo } from './plantas'

export const PLANTAS = ['arvores', 'mato', 'pedras'] as const satisfies readonly PlantaDoRelevo[]

/** Cinco bits por planta: 0 = segue o andar; de 1 a 21, a régua da forma de 0 a 100%; e as duas da mão, que passam por cima de tudo. */
const BITS = 5
const CAMPO = 31
const PASSOS = 20
const TIRADA = 30
const POSTA = 31

const campo = (codigo: number, k: number): number => (codigo >> (k * BITS)) & CAMPO
const ehRegua = (v: number): boolean => v > 0 && v < TIRADA

export function codigoDasPlantas(plantas: PlantasDaForma): number {
  return PLANTAS.reduce((codigo, planta, k) => {
    const v = plantas[planta]
    return v === undefined ? codigo : codigo | ((1 + Math.round(entre(v, 0, 1) * PASSOS)) << (k * BITS))
  }, 0)
}

/** Quanto nasce sozinho ali. Onde a mão pôs, quem responde é `postasNoCodigo`. */
export function plantasDoCodigo(codigo: number, doAndar: PlantasDoRelevo): PlantasDoRelevo {
  if (codigo === 0) return doAndar
  const de = (k: number, planta: PlantaDoRelevo): number => {
    const v = campo(codigo, k)
    return v === 0 ? doAndar[planta] : ehRegua(v) ? (v - 1) / PASSOS : 0
  }
  return { arvores: de(0, 'arvores'), mato: de(1, 'mato'), pedras: de(2, 'pedras') }
}

export const postasNoCodigo = (codigo: number): readonly PlantaDoRelevo[] => PLANTAS.filter((_planta, k) => campo(codigo, k) === POSTA)
/** O mestre pôs alguma planta nesta célula? */
export const temPosta = (codigo: number): boolean => codigo !== 0 && (campo(codigo, 0) === POSTA || campo(codigo, 1) === POSTA || campo(codigo, 2) === POSTA)

function porAMao({ L, A }: MalhaDoRelevo, P: Uint16Array, daMao: PlantasDaMao): void {
  for (const [faz, valor] of [['tira', TIRADA], ['poe', POSTA]] as const) { // `as const`: o nome é o da lista, e não um texto qualquer
    PLANTAS.forEach((planta, k) => {
      const mancha = daMao[faz]?.[planta]
      if (mancha === undefined) return
      const [fora, vale] = [~(CAMPO << (k * BITS)), valor << (k * BITS)]
      for (const c of lerMancha(mancha) ?? []) {
        // A mancha é de quadrados, e cada um tem quatro células.
        const [i, j] = [colunaDe(c) * 2, linhaDe(c) * 2]
        for (let b = j; b < Math.min(A, j + 2); b += 1) for (let a = i; a < Math.min(L, i + 2); a += 1) P[b * L + a] = (P[b * L + a] & fora) | vale
      }
    })
  }
}

/** O código de cada célula do andar. `undefined` = nenhuma forma tem régua própria e o pincel nunca passou: nada se guarda. */
export function plantasDoPiso(M: MalhaDoRelevo, { formas, plantasDaMao }: Pick<AlturasDoPiso, 'formas' | 'plantasDaMao'>): Uint16Array | undefined {
  const daForma = formas.map((f) => ('plantas' in f && f.plantas !== undefined ? codigoDasPlantas(f.plantas) : 0))
  const temRegua = daForma.some((c) => c !== 0)
  if (!temRegua && plantasDaMao === undefined) return undefined
  const P = new Uint16Array(M.H.length)
  if (temRegua) for (let q = 0; q < P.length; q += 1) if (M.dona[q] !== 0) P[q] = daForma[M.dona[q] - 1]
  if (plantasDaMao !== undefined) porAMao(M, P, plantasDaMao)
  return P
}

/** Até onde a régua da forma vale fora dela, em células: a pedra mais larga e o mato que nasce no pé dela. */
export const EM_VOLTA = 17
const DISCO: (readonly [i: number, j: number])[] = []
for (let j = -EM_VOLTA; j <= EM_VOLTA; j += 1) for (let i = -EM_VOLTA; i <= EM_VOLTA; i += 1) if (i * i + j * j <= EM_VOLTA * EM_VOLTA) DISCO.push([i, j])
DISCO.sort((a, b) => a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1])

const comVolta = new WeakMap<MalhaDoRelevo, Uint16Array>()

/**
 * As plantas da malha com a régua de cada forma também no chão em volta dela. Vale a forma mais perto, só onde o chão não é mais alto que o pé dela:
 * no alto da vizinha quem manda é a vizinha.
 */
export function comOEmVolta(M: MalhaDoRelevo): Uint16Array | undefined {
  const { L, A, H, plantas, conhecido } = M
  if (plantas === undefined) return undefined
  const pronta = comVolta.get(M)
  if (pronta !== undefined) return pronta
  const P = plantas.slice()
  const vizinhas = (q: number): number[] => {
    const i = q % L
    return [i > 0 ? q - 1 : q, i < L - 1 ? q + 1 : q, q >= L ? q - L : q, q < L * (A - 1) ? q + L : q]
  }
  const beiras: number[] = []
  for (let q = 0; q < P.length; q += 1) {
    const c = plantas[q]
    if (c === 0) continue
    const i = q % L
    if ((i > 0 && plantas[q - 1] !== c) || (i < L - 1 && plantas[q + 1] !== c) || (q >= L && plantas[q - L] !== c) || (q < L * (A - 1) && plantas[q + L] !== c)) beiras.push(q)
  }
  PLANTAS.forEach((_planta, k) => {
    const fontes = beiras.flatMap((q) => {
      const regua = campo(plantas[q], k)
      if (!ehRegua(regua)) return []
      const deFora = vizinhas(q).filter((v) => !ehRegua(campo(plantas[v], k)) && (conhecido === undefined || conhecido[v] === 1))
      // Do buraco, e da forma encostada numa mais alta, vale o chão de sempre.
      return deFora.length === 0 ? [] : [{ i: q % L, j: Math.floor(q / L), regua, pe: Math.max(...deFora.map((v) => (H[v] <= H[q] ? H[v] : 0))) }]
    })
    if (fontes.length === 0) return
    for (const [di, dj] of DISCO) {
      for (const { i, j, regua, pe } of fontes) {
        const [a, b] = [i + di, j + dj]
        if (a < 0 || b < 0 || a >= L || b >= A) continue
        const t = b * L + a
        if (campo(P[t], k) === 0 && H[t] <= pe) P[t] |= regua << (k * BITS)
      }
    }
  })
  comVolta.set(M, P)
  return P
}
