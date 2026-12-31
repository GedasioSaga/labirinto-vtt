/**
 * A MALHA DA CAVERNA: os blocos de texto do mapa para células e de volta. Um código por célula de meio quadrado. Quem mexe
 * troca só os blocos que mudaram e devolve a mesma lista quando nada mudou: é por ela que o desenho, a parede e o recorte
 * sabem o que refazer. Pura.
 */
import type { BlocoDaCaverna, CavernaDoMapa } from '../../types/mapa/caverna'
import type { Caixa, Ponto } from '../cidade/contas'
import { gravarBits } from '../gas'

/** Quantas células cabem num quadrado, de lado. */
export const CELULAS = 2
/** Lado do bloco: 32 células são 16 quadrados. */
export const LADO_DO_BLOCO = 32
const NO_BLOCO = LADO_DO_BLOCO * LADO_DO_BLOCO

/** O que se cavou, do mais fundo ao mais alto. Quanto cada nível vale em altura é conta de `regras/relevo/comACaverna.ts`. */
export const ABISMO = 0
export const FUNDO_DA_CAVERNA = 1
export const CHAO = 2
export const ALTO = 3
export const MAIS_ALTO = 4
export const ROCHA = 5
/** Só no recorte da jogadora: ela não sabe o que há ali. */
export const DESCONHECIDA = 6
/** Nada: ali não há caverna, e aparece o que o mapa tiver. */
export const SEM = 7

/** Cavada: chão de qualquer nível ou o abismo. */
export const ehAberta = (celula: number): boolean => celula < ROCHA
/** Chão em que se fica de pé, em qualquer nível. */
export const ehChaoDePe = (celula: number): boolean => celula > ABISMO && celula < ROCHA
/** Da caverna: cavada ou rocha. */
export const ehDaCaverna = (celula: number): boolean => celula <= ROCHA

const ID_DO_BLOCO = /^(\d{1,4}),(\d{1,4})$/

export const idDoBloco = (coluna: number, linha: number): string => `${coluna},${linha}`
export function lugarDoBloco(id: string): readonly [coluna: number, linha: number] | null {
  const lugar = ID_DO_BLOCO.exec(id)
  return lugar === null ? null : [Number(lugar[1]), Number(lugar[2])]
}
export const chaveDoBloco = (coluna: number, linha: number): number => linha * 10_000 + coluna

/** Corrida até 31 células num byte (código nos 3 bits de baixo); a mais comprida leva mais um byte. */
const CORRIDA_CURTA = 31
const CORRIDA_LONGA = CORRIDA_CURTA + 256

/** O bloco de um código só: num mapa grande a rocha é quase toda assim. As células e o texto são os mesmos para todos eles. */
const LISOS = Array.from({ length: 8 }, (_, codigo) => {
  const celulas = new Uint8Array(NO_BLOCO).fill(codigo)
  return { celulas, p: gravarBits(Uint8Array.from(emCorridas(celulas))) }
})
const lisoDoTexto = new Map(LISOS.map(({ celulas, p }) => [p, celulas]))

/** As células de um bloco inteiro com este código. Quem compara a lista por `===` sabe, sem ler, que o bloco é liso. */
export const blocoLiso = (codigo: number): Uint8Array => LISOS[codigo].celulas

export function ehTudo(celulas: Uint8Array, codigo: number): boolean {
  if (celulas === LISOS[codigo]?.celulas) return true
  for (let q = 0; q < celulas.length; q += 1) if (celulas[q] !== codigo) return false
  return true
}

function iguais(a: Uint8Array, b: Uint8Array): boolean {
  if (a === b) return true
  for (let q = 0; q < a.length; q += 1) if (a[q] !== b[q]) return false
  return true
}

export function gravarBloco(id: string, celulas: Uint8Array): BlocoDaCaverna {
  const liso = ehTudo(celulas, celulas[0]) ? LISOS[celulas[0]] : undefined
  const bloco = { id, p: liso?.p ?? gravarBits(Uint8Array.from(emCorridas(celulas))) }
  lidos.set(bloco, liso?.celulas ?? celulas)
  return bloco
}

function emCorridas(celulas: Uint8Array): number[] {
  const bytes: number[] = []
  for (let q = 0; q < NO_BLOCO; ) {
    const codigo = celulas[q]
    let n = 1
    while (n < CORRIDA_LONGA && q + n < NO_BLOCO && celulas[q + n] === codigo) n += 1
    if (n <= CORRIDA_CURTA) bytes.push(codigo | ((n - 1) << 3))
    else bytes.push(codigo | (CORRIDA_CURTA << 3), n - CORRIDA_CURTA - 1)
    q += n
  }
  return bytes
}

const lidos = new WeakMap<BlocoDaCaverna, Uint8Array>()

/** As células de um bloco, linha a linha; `null` = o texto não dá um bloco inteiro. Só leitura: a lista é compartilhada. */
export function lerBloco(bloco: BlocoDaCaverna): Uint8Array | null {
  const prontas = lidos.get(bloco)
  if (prontas !== undefined) return prontas
  const liso = lisoDoTexto.get(bloco.p)
  if (liso !== undefined) {
    lidos.set(bloco, liso)
    return liso
  }
  let texto: string
  try {
    texto = atob(bloco.p)
  } catch {
    return null
  }
  const celulas = new Uint8Array(NO_BLOCO)
  let q = 0
  for (let k = 0; k < texto.length; k += 1) {
    const byte = texto.charCodeAt(k)
    const curta = byte >> 3
    let n = curta + 1
    if (curta === CORRIDA_CURTA) {
      k += 1
      if (k >= texto.length) return null
      n = CORRIDA_CURTA + 1 + texto.charCodeAt(k)
    }
    if (q + n > NO_BLOCO) return null
    celulas.fill(byte & 7, q, q + n)
    q += n
  }
  if (q !== NO_BLOCO) return null
  lidos.set(bloco, celulas)
  return celulas
}

/** O tamanho do mapa em células da caverna. */
export interface MedidaDaMalha {
  readonly L: number
  readonly A: number
}

export function medidaDaMalha(map: { readonly width: number; readonly height: number; readonly grid: number }, grade: number): MedidaDaMalha {
  const lado = (casas: number): number => Math.max(1, Math.ceil((casas * map.grid * CELULAS) / grade - 1e-6))
  return { L: lado(map.width), A: lado(map.height) }
}

/** Os blocos de uma caverna por lugar, para ler célula solta sem montar o mapa inteiro. */
export interface LeituraDaCaverna {
  readonly lista: readonly BlocoDaCaverna[]
  readonly blocos: ReadonlyMap<number, { readonly bloco: BlocoDaCaverna; readonly celulas: Uint8Array }>
  /** O que vale num lugar sem bloco: SEM no mapa do mestre, DESCONHECIDA no da jogadora. */
  readonly falta: number
}

const leituras = new WeakMap<readonly BlocoDaCaverna[], LeituraDaCaverna>()

export function lerBlocos(lista: readonly BlocoDaCaverna[], falta: number = SEM): LeituraDaCaverna {
  const pronta = leituras.get(lista)
  if (pronta !== undefined && pronta.falta === falta) return pronta
  const blocos = new Map<number, { bloco: BlocoDaCaverna; celulas: Uint8Array }>()
  for (const bloco of lista) {
    const lugar = lugarDoBloco(bloco.id)
    const celulas = lerBloco(bloco)
    if (lugar !== null && celulas !== null) blocos.set(chaveDoBloco(...lugar), { bloco, celulas })
  }
  const leitura = { lista, blocos, falta }
  leituras.set(lista, leitura)
  return leitura
}

export function celulaEm({ blocos, falta }: LeituraDaCaverna, i: number, j: number): number {
  if (i < 0 || j < 0) return falta
  const bloco = blocos.get(chaveDoBloco(i >> 5, j >> 5))
  return bloco === undefined ? falta : bloco.celulas[(j & 31) * LADO_DO_BLOCO + (i & 31)]
}

/**
 * A caixa do que se cavou neste mapa, em px do mundo: a rocha em volta não é conteúdo para enquadrar. `null` = nada cavado.
 * Mora aqui, e não em `noMapa.ts`: quem pergunta é a câmera (`pixi/world.ts`), que o servidor do Lobby também lê, e `noMapa.ts` traz o editor junto.
 */
export function caixaDoCavado(cavernas: readonly CavernaDoMapa[] | undefined): { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number } | null {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const { grade, blocos } of cavernas ?? []) {
    const lado = grade / CELULAS
    for (const [chave, { celulas }] of lerBlocos(blocos).blocos) {
      const [coluna, linha] = [chave % 10_000, Math.floor(chave / 10_000)]
      for (let q = 0; q < NO_BLOCO; q += 1) {
        if (!ehAberta(celulas[q])) continue
        const i = q % LADO_DO_BLOCO
        const [x, y] = [(coluna * LADO_DO_BLOCO + i) * lado, (linha * LADO_DO_BLOCO + (q - i) / LADO_DO_BLOCO) * lado]
        minX = Math.min(minX, x)
        minY = Math.min(minY, y)
        maxX = Math.max(maxX, x + lado)
        maxY = Math.max(maxY, y + lado)
      }
    }
  }
  return maxX > minX ? { minX, minY, maxX, maxY } : null
}

/** A malha inteira do mapa, para os gestos e para a memória da jogadora: uma cópia, que quem chama pode escrever. */
export function malhaInteira(lista: readonly BlocoDaCaverna[] | undefined, { L, A }: MedidaDaMalha, falta: number = SEM): Uint8Array {
  const malha = new Uint8Array(L * A).fill(falta)
  if (lista === undefined) return malha
  for (const { bloco, celulas } of lerBlocos(lista, falta).blocos.values()) {
    const [coluna, linha] = lugarDoBloco(bloco.id) ?? [0, 0]
    const [i0, j0] = [coluna * LADO_DO_BLOCO, linha * LADO_DO_BLOCO]
    const n = Math.min(LADO_DO_BLOCO, L - i0)
    if (n <= 0) continue
    for (let j = 0; j < LADO_DO_BLOCO && j0 + j < A; j += 1) malha.set(celulas.subarray(j * LADO_DO_BLOCO, j * LADO_DO_BLOCO + n), (j0 + j) * L + i0)
  }
  return malha
}

/**
 * Os blocos com o que a malha tem agora dentro da caixa (em quadrados; ausente = o mapa todo). Só os que mudaram são outros;
 * nenhum mudou: a própria lista. Bloco que ficou sem nada sai dela.
 */
export function comCelulas(lista: readonly BlocoDaCaverna[], malha: Uint8Array, { L, A }: MedidaDaMalha, caixa?: Caixa, falta: number = SEM): readonly BlocoDaCaverna[] {
  const { blocos } = lerBlocos(lista, falta)
  const emBlocos = LADO_DO_BLOCO / CELULAS
  const [c0, l0, c1, l1] = caixa === undefined ? [0, 0, Infinity, Infinity] : caixa.map((v) => Math.floor(v / emBlocos))
  const ultimo = [Math.ceil(L / LADO_DO_BLOCO) - 1, Math.ceil(A / LADO_DO_BLOCO) - 1]
  const trocados = new Map<string, BlocoDaCaverna | null>()
  for (let linha = Math.max(0, l0); linha <= Math.min(ultimo[1], l1); linha += 1) {
    for (let coluna = Math.max(0, c0); coluna <= Math.min(ultimo[0], c1); coluna += 1) {
      const antes = blocos.get(chaveDoBloco(coluna, linha))?.celulas
      const celulas = antes === undefined ? new Uint8Array(NO_BLOCO).fill(falta) : antes.slice()
      const [i0, j0] = [coluna * LADO_DO_BLOCO, linha * LADO_DO_BLOCO]
      const n = Math.min(LADO_DO_BLOCO, L - i0)
      for (let j = 0; j < LADO_DO_BLOCO && j0 + j < A; j += 1) celulas.set(malha.subarray((j0 + j) * L + i0, (j0 + j) * L + i0 + n), j * LADO_DO_BLOCO)
      trocar(trocados, idDoBloco(coluna, linha), antes, celulas, falta)
    }
  }
  return comOsTrocados(lista, trocados)
}

/** Anota o bloco que ficou diferente; `null` = ficou sem nada. */
function trocar(trocados: Map<string, BlocoDaCaverna | null>, id: string, antes: Uint8Array | undefined, celulas: Uint8Array, falta: number): void {
  const vazio = ehTudo(celulas, falta)
  if (antes === undefined ? vazio : !vazio && iguais(celulas, antes)) return
  trocados.set(id, vazio ? null : gravarBloco(id, celulas))
}

function comOsTrocados(lista: readonly BlocoDaCaverna[], trocados: Map<string, BlocoDaCaverna | null>): readonly BlocoDaCaverna[] {
  if (trocados.size === 0) return lista
  const nova: BlocoDaCaverna[] = []
  for (const bloco of lista) {
    const troca = trocados.get(bloco.id)
    trocados.delete(bloco.id)
    if (troca === undefined) nova.push(bloco)
    else if (troca !== null) nova.push(troca)
  }
  for (const troca of trocados.values()) if (troca !== null) nova.push(troca)
  return nova
}

/** Um pedaço do mapa em blocos inteiros: começa no bloco `coluna,linha`, e `L` e `A` são múltiplos do bloco. */
export interface JanelaDaMalha extends MedidaDaMalha {
  readonly coluna: number
  readonly linha: number
}

/** A menor janela de blocos com estas células dentro. `null` = nenhuma célula. */
export function janelaEmVolta([i0, j0, i1, j1]: readonly [number, number, number, number]): JanelaDaMalha | null {
  if (i1 < i0 || j1 < j0) return null
  const [coluna, linha] = [Math.max(0, i0) >> 5, Math.max(0, j0) >> 5]
  return { coluna, linha, L: ((i1 >> 5) - coluna + 1) * LADO_DO_BLOCO, A: ((j1 >> 5) - linha + 1) * LADO_DO_BLOCO }
}

/** As células da janela, numa cópia: a visão de uma ficha não paga pelo tamanho do mapa. */
export function malhaDaJanela({ blocos, falta }: LeituraDaCaverna, { coluna, linha, L, A }: JanelaDaMalha): Uint8Array {
  const malha = new Uint8Array(L * A).fill(falta)
  for (let l = 0; l < A / LADO_DO_BLOCO; l += 1) {
    for (let c = 0; c < L / LADO_DO_BLOCO; c += 1) {
      const celulas = blocos.get(chaveDoBloco(coluna + c, linha + l))?.celulas
      if (celulas === undefined) continue
      for (let j = 0; j < LADO_DO_BLOCO; j += 1) malha.set(celulas.subarray(j * LADO_DO_BLOCO, (j + 1) * LADO_DO_BLOCO), (l * LADO_DO_BLOCO + j) * L + c * LADO_DO_BLOCO)
    }
  }
  return malha
}

/** Os blocos com o que a janela tem agora, com as regras de `comCelulas`. */
export function comAJanela(lista: readonly BlocoDaCaverna[], malha: Uint8Array, { coluna, linha, L, A }: JanelaDaMalha, falta: number = SEM): readonly BlocoDaCaverna[] {
  const { blocos } = lerBlocos(lista, falta)
  const trocados = new Map<string, BlocoDaCaverna | null>()
  for (let l = 0; l < A / LADO_DO_BLOCO; l += 1) {
    for (let c = 0; c < L / LADO_DO_BLOCO; c += 1) {
      const celulas = new Uint8Array(NO_BLOCO)
      for (let j = 0; j < LADO_DO_BLOCO; j += 1) {
        const de = (l * LADO_DO_BLOCO + j) * L + c * LADO_DO_BLOCO
        celulas.set(malha.subarray(de, de + LADO_DO_BLOCO), j * LADO_DO_BLOCO)
      }
      trocar(trocados, idDoBloco(coluna + c, linha + l), blocos.get(chaveDoBloco(coluna + c, linha + l))?.celulas, celulas, falta)
    }
  }
  return comOsTrocados(lista, trocados)
}

/** O código da malha inteira neste ponto, em quadrados; fora do mapa, SEM. */
export function celulaNoPonto({ L, A }: MedidaDaMalha, celulas: Uint8Array, [x, y]: Ponto): number {
  const [i, j] = [Math.floor(x * CELULAS), Math.floor(y * CELULAS)]
  return i < 0 || j < 0 || i >= L || j >= A ? SEM : celulas[j * L + i]
}

/** Chama `f(índice, x, y)` no meio (em quadrados) de cada célula que toca a caixa. */
export function cadaCelula({ L, A }: MedidaDaMalha, [x0, y0, x1, y1]: Caixa, f: (q: number, x: number, y: number) => void): void {
  const i0 = Math.max(0, Math.floor(x0 * CELULAS))
  const i1 = Math.min(L, Math.ceil(x1 * CELULAS))
  const j1 = Math.min(A, Math.ceil(y1 * CELULAS))
  for (let j = Math.max(0, Math.floor(y0 * CELULAS)); j < j1; j += 1) for (let i = i0; i < i1; i += 1) f(j * L + i, (i + 0.5) / CELULAS, (j + 0.5) / CELULAS)
}

/** A caixa (em quadrados) das células que mudaram dentro de outra caixa, ou `null`. */
export function caixaDasMudancas(medida: MedidaDaMalha, antes: Uint8Array, depois: Uint8Array, dentro: Caixa): Caixa | null {
  const { L, A } = medida
  let [i0, j0, i1, j1] = [Infinity, Infinity, -1, -1]
  // Laço corrido, e não `cadaCelula`: no primeiro traço de um mapa vazio a caixa é o mapa todo, 4 milhões de células no de 1.000 de lado.
  const [de, ate] = [Math.max(0, Math.floor(dentro[0] * CELULAS)), Math.min(L, Math.ceil(dentro[2] * CELULAS))]
  const fim = Math.min(A, Math.ceil(dentro[3] * CELULAS))
  for (let j = Math.max(0, Math.floor(dentro[1] * CELULAS)); j < fim; j += 1) {
    const linha = j * L
    let i = de
    while (i < ate && antes[linha + i] === depois[linha + i]) i += 1
    if (i === ate) continue
    if (i < i0) i0 = i
    // Do outro lado, só o que passaria do que já se sabe.
    let k = ate - 1
    while (k > i1 && antes[linha + k] === depois[linha + k]) k -= 1
    if (k > i1) i1 = k
    if (j < j0) j0 = j
    j1 = j
  }
  return i1 < 0 ? null : [i0 / CELULAS, j0 / CELULAS, (i1 + 1) / CELULAS, (j1 + 1) / CELULAS]
}

/** Manchas de células ligadas por lado em que `vale`: `dono[q]` diz o número da mancha, e 0 é nenhuma. */
export function manchas({ L, A }: MedidaDaMalha, vale: (q: number) => boolean): Int32Array {
  const dono = new Int32Array(L * A)
  const pilha = new Int32Array(L * A)
  let quantas = 0
  for (let comeco = 0; comeco < L * A; comeco += 1) {
    if (dono[comeco] !== 0 || !vale(comeco)) continue
    quantas += 1
    let topo = 0
    const por = (q: number): void => {
      if (dono[q] !== 0 || !vale(q)) return
      dono[q] = quantas
      pilha[topo] = q
      topo += 1
    }
    por(comeco)
    while (topo > 0) {
      topo -= 1
      const q = pilha[topo]
      const i = q % L
      if (i > 0) por(q - 1)
      if (i < L - 1) por(q + 1)
      if (q >= L) por(q - L)
      if (q < L * (A - 1)) por(q + L)
    }
  }
  return dono
}
