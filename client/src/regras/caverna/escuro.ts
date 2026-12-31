/**
 * O ESCURO DA CAVERNA (29/12/2026): uma célula, um valor. Cheio na rocha e no chão dela, zero fora e nas Salas, amaciado só para dentro:
 * fora da caverna nenhum pixel muda. É só desenho: não tira nem dá visão a ninguém. Quem pinta é `pixi/luz/escuroDaCaverna.ts`.
 *
 * Na página da jogadora só estão as células que ela recebeu. A que ela não conhece copia a conhecida mais perto: o escuro continua até a
 * névoa, sem dizer onde a caverna acaba. Pura.
 */
import type { CavernaDoMapa } from '../../types/mapa/caverna'
import type { MapData } from '../../types/map'
import { COR_DO_ESCURO } from './aparencia'
import { CELULAS, DESCONHECIDA, SEM, malhaInteira, medidaDaMalha, type MedidaDaMalha } from './malha'
import { cavernaDoPiso } from './noMapa'
import { salasDaCaverna, type SalaEmCelulas } from './salas'

/** Em quantas células o escuro chega ao cheio, da beira para dentro. A da beira fica clara: o desenho mistura cada uma com a vizinha. */
const MACIO = 3
/** Até quantas células o que ela não conhece copia do que conhece. */
const COPIA_ATE = 8
const CHEIO = 255

export interface CelulasDoEscuro extends MedidaDaMalha {
  readonly grade: number
  /** De 0 a 255, fileira por fileira. */
  readonly valor: Uint8Array
  /** 1 = dentro da caverna. */
  readonly dentro: Uint8Array
}

export interface EscuroDaCaverna {
  readonly celulas: CelulasDoEscuro
  readonly forca: number
  readonly cor: string
}

interface Guardado {
  readonly salas: readonly SalaEmCelulas[]
  readonly celulas: CelulasDoEscuro
}
const guardados = new WeakMap<CavernaDoMapa['blocos'], Guardado>()

/** A caverna deste andar como ESTA tela a conhece: a do mestre inteira, a da jogadora só com o que o recorte trouxe. */
function cavernaNaTela(map: MapData, piso: number): { readonly cara: Pick<CavernaDoMapa, 'grade' | 'aparencia'>; readonly blocos: CavernaDoMapa['blocos']; readonly dela: boolean } | null {
  const { cavernaVista, caraDaCaverna } = map
  const dela = cavernaVista !== undefined && caraDaCaverna !== undefined
  const minha = dela ? undefined : cavernaDoPiso(map, piso)
  const cara = dela ? caraDaCaverna : minha
  const blocos = dela ? cavernaVista : minha?.blocos
  return cara === undefined || blocos === undefined || blocos.length === 0 ? null : { cara, blocos, dela }
}

/** Onde é dentro da caverna, com o escuro dela ligado ou não: a chuva e a neve param ali. As mesmas células devolvem o MESMO objeto. */
export function celulasDaCaverna(map: MapData, piso: number): CelulasDoEscuro | null {
  const caverna = cavernaNaTela(map, piso)
  if (caverna === null) return null
  const { cara: { grade }, blocos, dela } = caverna
  return celulasDe(blocos, dela ? DESCONHECIDA : SEM, medidaDaMalha(map, grade), grade, salasDaCaverna(map.regions, dela ? null : piso, grade))
}

/** O escuro da caverna deste andar; `null` = sem caverna, ou o mestre deixou clara. As mesmas células devolvem o MESMO objeto em `celulas`. */
export function escuroDaCaverna(map: MapData, piso: number): EscuroDaCaverna | null {
  const aparencia = cavernaNaTela(map, piso)?.cara.aparencia
  if (aparencia === undefined || aparencia.escuro <= 0) return null
  const celulas = celulasDaCaverna(map, piso)
  return celulas === null ? null : { celulas, forca: aparencia.escuro, cor: aparencia.corDoEscuro ?? COR_DO_ESCURO }
}

function celulasDe(blocos: CavernaDoMapa['blocos'], falta: number, { L, A }: MedidaDaMalha, grade: number, salas: readonly SalaEmCelulas[]): CelulasDoEscuro {
  const antes = guardados.get(blocos)
  if (antes !== undefined && antes.celulas.L === L && antes.celulas.A === A && antes.celulas.grade === grade && antes.salas.length === salas.length && antes.salas.every((s, k) => s === salas[k])) return antes.celulas
  const dentro = quemEstaDentro(malhaInteira(blocos, { L, A }, falta), { L, A })
  for (const { i0, j0, w, h, bits } of salas) {
    for (let j = j0; j < Math.min(A, j0 + h); j += 1) for (let i = i0; i < Math.min(L, i0 + w); i += 1) if (bits[(j - j0) * w + i - i0] === 1) dentro[j * L + i] = 0
  }
  const celulas: CelulasDoEscuro = { L, A, grade, valor: amaciado(dentro, { L, A }), dentro }
  guardados.set(blocos, { salas, celulas })
  return celulas
}

function quemEstaDentro(malha: Uint8Array, { L, A }: MedidaDaMalha): Uint8Array {
  const dentro = new Uint8Array(L * A)
  const sabida = new Uint8Array(L * A)
  let borda: number[] = []
  for (let q = 0; q < malha.length; q += 1) {
    if (malha[q] === DESCONHECIDA) continue
    sabida[q] = 1
    dentro[q] = malha[q] === SEM ? 0 : 1
    borda.push(q)
  }
  if (borda.length === malha.length) return dentro
  for (let passo = 0; passo < COPIA_ATE && borda.length > 0; passo += 1) {
    const proxima: number[] = []
    for (const q of borda) {
      const i = q % L
      for (const r of [i > 0 ? q - 1 : -1, i < L - 1 ? q + 1 : -1, q - L, q + L < L * A ? q + L : -1]) {
        if (r < 0 || sabida[r] === 1) continue
        sabida[r] = 1
        dentro[r] = dentro[q]
        proxima.push(r)
      }
    }
    borda = proxima
  }
  return dentro
}

/** Quanto cada célula está para dentro, em duas passadas; a borda do mapa não conta como fora. */
function amaciado(dentro: Uint8Array, { L, A }: MedidaDaMalha): Uint8Array {
  const fundo = new Uint8Array(L * A)
  for (let q = 0; q < fundo.length; q += 1) fundo[q] = dentro[q] === 1 ? MACIO + 1 : 0
  // Em cada passada, a fileira de trás inteira e o vizinho do lado por onde ela já passou.
  const olhar = (q: number, rumo: 1 | -1): void => {
    if (fundo[q] === 0) return
    const i = q % L
    let menor = fundo[q]
    if (i + rumo >= 0 && i + rumo < L) menor = Math.min(menor, fundo[q + rumo] + 1)
    for (let u = -1; u <= 1; u += 1) {
      const r = q + rumo * L + u
      if (i + u >= 0 && i + u < L && r >= 0 && r < fundo.length) menor = Math.min(menor, fundo[r] + 1)
    }
    fundo[q] = menor
  }
  for (let q = 0; q < fundo.length; q += 1) olhar(q, -1)
  for (let q = fundo.length - 1; q >= 0; q -= 1) olhar(q, 1)
  for (let q = 0; q < fundo.length; q += 1) fundo[q] = Math.round((Math.max(0, fundo[q] - 1) / MACIO) * CHEIO)
  return fundo
}

/** Este ponto (px de mundo) está dentro da caverna? De dia, só a luz que nasce ali aparece no escuro dela. */
export function noEscuroDaCaverna({ L, A, grade, dentro }: CelulasDoEscuro, x: number, y: number): boolean {
  const [i, j] = [Math.floor((x / grade) * CELULAS), Math.floor((y / grade) * CELULAS)]
  return i >= 0 && j >= 0 && i < L && j < A && dentro[j * L + i] === 1
}
