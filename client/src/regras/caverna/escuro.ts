/**
 * O ESCURO DA CAVERNA (29/12/2026): uma célula, um valor. Cheio na rocha e no chão dela, zero fora e nas Salas, amaciado só para dentro:
 * fora da caverna nenhum pixel muda. É só desenho: não tira nem dá visão a ninguém. Quem pinta é `pixi/luz/escuroDaCaverna.ts`.
 *
 * Na página da jogadora só estão as células que ela recebeu. A que ela não conhece copia a conhecida mais perto: o escuro continua até a
 * névoa, sem dizer onde a caverna acaba. Pura.
 */
import { criarGuardaCurta } from '../../lib/guardaCurta'
import type { CavernaDoMapa } from '../../types/mapa/caverna'
import type { MapData } from '../../types/map'
import { blocosVivos, cadaPedaco, comOsVizinhos, type BlocosVivos } from '../relevo/vivos'
import { COR_DO_ESCURO } from './aparencia'
import { CELULAS, DESCONHECIDA, LADO_DO_BLOCO, ROCHA, SEM, blocoLiso, chaveDoBloco, lerBlocos, lugarDoBloco, malhaInteira, medidaDaMalha, type MedidaDaMalha } from './malha'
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
  readonly falta: number
  readonly blocos: CavernaDoMapa['blocos']
  readonly celulas: CelulasDoEscuro
}
const guardados = criarGuardaCurta<CavernaDoMapa['blocos'], Guardado>({ teto: 64 * 1024 * 1024, sempre: 2, peso: ({ celulas }) => celulas.valor.length * 2 })
/** A última conta: a caverna seguinte quase sempre é ela com um traço a mais, e só os blocos do traço se refazem. */
let ultimo: Guardado | null = null

/** Um retângulo de células: `i1` e `j1` já ficam de fora. */
export type PedacoDoEscuro = readonly [i0: number, j0: number, i1: number, j1: number]
let mudanca: { readonly de: CelulasDoEscuro; readonly para: CelulasDoEscuro; readonly pedacos: readonly PedacoDoEscuro[] } | null = null

/** O que mudou de uma conta para a seguinte; `null` = não se sabe, e quem desenha refaz tudo. */
export function mudouNoEscuro(antes: CelulasDoEscuro, depois: CelulasDoEscuro): readonly PedacoDoEscuro[] | null {
  return mudanca !== null && mudanca.de === antes && mudanca.para === depois ? mudanca.pedacos : null
}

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
  const forca = aparencia?.escuro ?? 0
  const celulas = forca > 0 ? celulasDaCaverna(map, piso) : null
  return celulas === null ? null : { celulas, forca, cor: aparencia?.corDoEscuro ?? COR_DO_ESCURO }
}

function celulasDe(blocos: CavernaDoMapa['blocos'], falta: number, { L, A }: MedidaDaMalha, grade: number, salas: readonly SalaEmCelulas[]): CelulasDoEscuro {
  const serve = (g: Guardado | null | undefined): g is Guardado => g !== null && g !== undefined && g.falta === falta && g.celulas.L === L && g.celulas.A === A && g.celulas.grade === grade && g.salas.length === salas.length && g.salas.every((s, k) => s === salas[k])
  const pronta = guardados.ler(blocos)
  if (serve(pronta)) return pronta.celulas
  const feito: Guardado = { salas, falta, blocos, celulas: (falta === SEM && serve(ultimo) ? comOTraco(ultimo, blocos) : null) ?? doZero(blocos, falta, { L, A }, grade, salas) }
  guardados.por(blocos, feito)
  ultimo = feito
  return feito.celulas
}

function doZero(blocos: CavernaDoMapa['blocos'], falta: number, medida: MedidaDaMalha, grade: number, salas: readonly SalaEmCelulas[]): CelulasDoEscuro {
  const { L, A } = medida
  const vivos = blocosVivos(medida)
  for (const { id } of blocos) {
    const lugar = lugarDoBloco(id)
    if (lugar !== null && lugar[0] < vivos.colunas && lugar[1] < vivos.linhas) vivos.vivo[lugar[1] * vivos.colunas + lugar[0]] = 1
  }
  // O que a jogadora não conhece copia o vizinho até menos que um bloco dali: o resto do mapa fica de fora sem ser lido.
  const onde = falta === SEM ? vivos : comOsVizinhos(vivos)
  const dentro = falta === SEM ? new Uint8Array(L * A) : quemEstaDentro(malhaInteira(blocos, medida, falta), medida, vivos)
  if (falta === SEM) for (const { id } of blocos) marcarOBloco(dentro, medida, blocos, id)
  semAsSalas(dentro, medida, salas, [0, 0, L, A])
  const valor = new Uint8Array(L * A)
  amaciarTudo(valor, dentro, medida, onde)
  return { ...medida, grade, valor, dentro }
}

/** A conta de antes com os blocos que mudaram; `null` = mudou tanto que refazer tudo custa menos. */
function comOTraco({ blocos: velhos, celulas: antes, salas }: Guardado, blocos: CavernaDoMapa['blocos']): CelulasDoEscuro | null {
  const { L, A } = antes
  const deAntes = new Map(velhos.map((b) => [b.id, b]))
  const trocados: string[] = []
  for (const bloco of blocos) {
    if (deAntes.get(bloco.id)?.p !== bloco.p) trocados.push(bloco.id)
    deAntes.delete(bloco.id)
  }
  trocados.push(...deAntes.keys())
  if (trocados.length > MUITOS_BLOCOS) return null
  const [dentro, valor] = [antes.dentro.slice(), antes.valor.slice()]
  const pedacos = trocados.flatMap((id): PedacoDoEscuro[] => {
    const lugar = lugarDoBloco(id)
    if (lugar === null) return []
    const [i, j] = [lugar[0] * LADO_DO_BLOCO, lugar[1] * LADO_DO_BLOCO]
    const pedaco: PedacoDoEscuro = [Math.max(0, i - MACIO), Math.max(0, j - MACIO), Math.min(L, i + LADO_DO_BLOCO + MACIO), Math.min(A, j + LADO_DO_BLOCO + MACIO)]
    if (pedaco[0] >= L || pedaco[1] >= A) return []
    marcarOBloco(dentro, antes, blocos, id)
    semAsSalas(dentro, antes, salas, [i, j, Math.min(L, i + LADO_DO_BLOCO), Math.min(A, j + LADO_DO_BLOCO)])
    return [pedaco]
  })
  for (const pedaco of pedacos) amaciar(valor, dentro, antes, pedaco)
  const depois = { ...antes, valor, dentro }
  mudanca = { de: antes, para: depois, pedacos }
  return depois
}
const MUITOS_BLOCOS = 256

/** 1 em cada célula da caverna deste bloco do mapa do mestre; o bloco que saiu fica todo de fora. */
function marcarOBloco(dentro: Uint8Array, { L, A }: MedidaDaMalha, blocos: CavernaDoMapa['blocos'], id: string): void {
  const lugar = lugarDoBloco(id)
  if (lugar === null) return
  const celulas = lerBlocos(blocos).blocos.get(chaveDoBloco(...lugar))?.celulas
  const [i0, j0] = [lugar[0] * LADO_DO_BLOCO, lugar[1] * LADO_DO_BLOCO]
  const n = Math.min(LADO_DO_BLOCO, L - i0)
  for (let j = 0; n > 0 && j < LADO_DO_BLOCO && j0 + j < A; j += 1) {
    const q = (j0 + j) * L + i0
    if (celulas === undefined) dentro.fill(0, q, q + n)
    else if (celulas === blocoLiso(ROCHA)) dentro.fill(1, q, q + n)
    else for (let i = 0; i < n; i += 1) dentro[q + i] = celulas[j * LADO_DO_BLOCO + i] === SEM ? 0 : 1
  }
}

function semAsSalas(dentro: Uint8Array, { L, A }: MedidaDaMalha, salas: readonly SalaEmCelulas[], [i0, j0, i1, j1]: PedacoDoEscuro): void {
  for (const s of salas) {
    for (let j = Math.max(j0, s.j0); j < Math.min(j1, A, s.j0 + s.h); j += 1) for (let i = Math.max(i0, s.i0); i < Math.min(i1, L, s.i0 + s.w); i += 1) if (s.bits[(j - s.j0) * s.w + i - s.i0] === 1) dentro[j * L + i] = 0
  }
}

/** A que a jogadora não conhece copia a conhecida mais perto. Só em volta do que ela conhece: o resto do mapa fica de fora. */
function quemEstaDentro(malha: Uint8Array, { L, A }: MedidaDaMalha, vivos: BlocosVivos): Uint8Array {
  const dentro = new Uint8Array(L * A)
  const sabida = new Uint8Array(L * A)
  let borda: number[] = []
  const aoLado = (q: number): readonly number[] => {
    const i = q % L
    return [i > 0 ? q - 1 : -1, i < L - 1 ? q + 1 : -1, q - L, q + L < L * A ? q + L : -1]
  }
  cadaPedaco(vivos, (de, ate) => {
    for (let q = de; q < ate; q += 1) {
      if (malha[q] === DESCONHECIDA) continue
      sabida[q] = 1
      dentro[q] = malha[q] === SEM ? 0 : 1
    }
  })
  // Só a célula conhecida com uma desconhecida ao lado tem para quem passar.
  cadaPedaco(vivos, (de, ate) => {
    const j = Math.floor(de / L)
    for (let q = de; q < ate; q += 1) {
      const i = q - j * L
      if (sabida[q] === 1 && ((i > 0 && sabida[q - 1] === 0) || (i < L - 1 && sabida[q + 1] === 0) || (j > 0 && sabida[q - L] === 0) || (j < A - 1 && sabida[q + L] === 0))) borda.push(q)
    }
  })
  for (let passo = 0; passo < COPIA_ATE && borda.length > 0; passo += 1) {
    const proxima: number[] = []
    for (const q of borda) {
      for (const r of aoLado(q)) {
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

/** Bloco por bloco: o que é todo de dentro, cercado de outros assim, está cheio, e o que é todo de fora está vazio. Só a beira faz conta. */
function amaciarTudo(valor: Uint8Array, dentro: Uint8Array, medida: MedidaDaMalha, onde: BlocosVivos): void {
  const { L, A } = medida
  const [colunas, linhas] = [Math.ceil(L / LADO_DO_BLOCO), Math.ceil(A / LADO_DO_BLOCO)]
  const somas = new Uint32Array(colunas * linhas)
  cadaPedaco(onde, (de, ate) => {
    const j = Math.floor(de / L)
    for (let q = de; q < ate; q += 1) somas[(j >> 5) * colunas + ((q - j * L) >> 5)] += dentro[q]
  })
  for (let l = 0; l < linhas; l += 1) {
    for (let c = 0; c < colunas; c += 1) {
      if (somas[l * colunas + c] === 0) continue
      const pedaco: PedacoDoEscuro = [c * LADO_DO_BLOCO, l * LADO_DO_BLOCO, Math.min(L, (c + 1) * LADO_DO_BLOCO), Math.min(A, (l + 1) * LADO_DO_BLOCO)]
      let cheio = true
      for (let v = Math.max(0, l - 1); v <= Math.min(linhas - 1, l + 1); v += 1) {
        for (let u = Math.max(0, c - 1); u <= Math.min(colunas - 1, c + 1); u += 1) if (somas[v * colunas + u] !== (Math.min(L, (u + 1) * LADO_DO_BLOCO) - u * LADO_DO_BLOCO) * (Math.min(A, (v + 1) * LADO_DO_BLOCO) - v * LADO_DO_BLOCO)) cheio = false
      }
      if (cheio) for (let j = pedaco[1]; j < pedaco[3]; j += 1) valor.fill(CHEIO, j * L + pedaco[0], j * L + pedaco[2])
      else amaciar(valor, dentro, medida, pedaco)
    }
  }
}

/** Quanto cada célula do pedaço está para dentro: a distância até a de fora mais perto, contando quina; a borda do mapa não conta como fora. */
function amaciar(valor: Uint8Array, dentro: Uint8Array, { L, A }: MedidaDaMalha, [i0, j0, i1, j1]: PedacoDoEscuro): void {
  const w = i1 - i0
  // Na fileira: quantas células até a de fora, para um lado e para o outro. Depois, a menor das fileiras vizinhas.
  const linhas = [Math.max(0, j0 - MACIO), Math.min(A, j1 + MACIO)]
  const naFileira = new Uint8Array(w * (linhas[1] - linhas[0]))
  for (let j = linhas[0]; j < linhas[1]; j += 1) {
    const [de, para] = [j * L, (j - linhas[0]) * w]
    let longe = MACIO + 1
    for (let i = Math.max(0, i0 - MACIO); i < i1; i += 1) {
      longe = dentro[de + i] === 0 ? 0 : Math.min(MACIO + 1, longe + 1)
      if (i >= i0) naFileira[para + i - i0] = longe
    }
    longe = MACIO + 1
    for (let i = Math.min(L, i1 + MACIO) - 1; i >= i0; i -= 1) {
      longe = dentro[de + i] === 0 ? 0 : Math.min(MACIO + 1, longe + 1)
      if (i < i1 && longe < naFileira[para + i - i0]) naFileira[para + i - i0] = longe
    }
  }
  for (let j = j0; j < j1; j += 1) {
    const [em, doMeio] = [j * L + i0, (j - linhas[0]) * w]
    for (let i = 0; i < w; i += 1) {
      let menor = naFileira[doMeio + i]
      for (let v = 1; v < menor; v += 1) {
        const [acima, abaixo] = [j - v, j + v]
        if (acima >= linhas[0]) menor = Math.min(menor, Math.max(v, naFileira[(acima - linhas[0]) * w + i]))
        if (abaixo < linhas[1]) menor = Math.min(menor, Math.max(v, naFileira[(abaixo - linhas[0]) * w + i]))
      }
      valor[em + i] = POR_FUNDURA[menor]
    }
  }
}
const POR_FUNDURA = Uint8Array.from({ length: MACIO + 2 }, (_, fundo) => Math.round((Math.max(0, fundo - 1) / MACIO) * CHEIO))

/** Este ponto (px de mundo) está dentro da caverna? De dia, só a luz que nasce ali aparece no escuro dela. */
export function noEscuroDaCaverna({ L, A, grade, dentro }: CelulasDoEscuro, x: number, y: number): boolean {
  const [i, j] = [Math.floor((x / grade) * CELULAS), Math.floor((y / grade) * CELULAS)]
  return i >= 0 && j >= 0 && i < L && j < A && dentro[j * L + i] === 1
}
