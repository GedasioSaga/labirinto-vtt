/**
 * A CAVERNA PARA A JOGADORA. Ela conhece o chão que vê e a rocha encostada nele, e lembra como viu: o que o mestre cava ou enche
 * longe dela só muda na tela quando ela vê o lugar de novo. O que ela não conhece vai marcado como desconhecido dentro do bloco, e
 * bloco sem nada conhecido não vai: nem o tamanho da caverna, nem quantos blocos ela tem, nem onde o próximo túnel começa. O que
 * está em zona oculta, em sala secreta ou além da borda já saiu antes da visão (`cavernaEscondida.ts`). Pura.
 */
import { CELULAS, CHAO, DESCONHECIDA, LADO_DO_BLOCO, ROCHA, SEM, comAJanela, comCelulas, janelaEmVolta, lerBloco, lerBlocos, lugarDoBloco, malhaDaJanela, malhaInteira, medidaDaMalha, type JanelaDaMalha, type MedidaDaMalha } from '../../regras/caverna/malha'
import { salasDaCaverna, type SalaEmCelulas } from '../../regras/caverna/salas'
import type { MapData, Region, RegionPoint } from '../../types/map'
import type { BlocoDaCaverna, CaraDaCaverna, CavernaDoMapa } from '../../types/mapa/caverna'
import type { BoxedRing } from './caixas'
import type { CavernaLembrada } from './cavernaEscondida'
import type { PlanMemory } from './tiposDaVista'

/** Onde a linha de olhar passa em cada célula: duas linhas por fileira, para a rocha que se dobra por cima do meio não a esconder. */
const LINHAS_NA_CELULA = [0.25, 0.75] as const
/** Quanto da célula a faixa à vista tem de tocar, dos lados. */
const TOCA = 0.2
/** A pedra vista por fora vai com um fio do que não é caverna, para a beira dela ter onde acabar. */
const FIO_DE_FORA = 3

export interface OlharNaCaverna {
  /** O mapa do recorte, de um andar só e já sem o escondido. */
  readonly map: Pick<MapData, 'width' | 'height' | 'grid' | 'cavernas' | 'regions'>
  readonly lembranca: PlanMemory | undefined
  readonly rings: readonly BoxedRing[]
  /** O pincel de revelar mostrou algum pedaço: a visão dela não é só a dos anéis. */
  readonly pintado: boolean
  /**
   * Ela olha do andar de cima: o chão de cima esconde o que os anéis tocam, e a rocha ela vê por cima, também longe do que se cavou. A
   * sala secreta não entra aqui: a caverna já chega sem ela.
   */
  readonly deCima: boolean
  readonly aVista: (p: RegionPoint) => boolean
  /** Sem memória da planta (mesa retomada), vale o que ela explorou. */
  readonly explorado: (pontos: readonly RegionPoint[]) => boolean
  /** As salas secretas que continuam fechadas: o lugar delas é da caverna. */
  readonly fechadas: readonly Region[]
  readonly terrenoAVista: boolean
}

export interface CavernaDela {
  readonly noRecorte: Pick<MapData, 'cavernaVista' | 'caraDaCaverna'>
  readonly plano: Pick<PlanMemory, 'caverna'>
}

const caras = new WeakMap<CavernaDoMapa['aparencia'], CaraDaCaverna>()

/** O que vai da caverna além das células: a rocha e o sorteio dela. */
function caraDe({ grade, grao, aparencia }: CavernaDoMapa): CaraDaCaverna {
  const antes = caras.get(aparencia)
  if (antes !== undefined && antes.grade === grade && antes.grao === grao) return antes
  const nova = { grade, grao, aparencia }
  caras.set(aparencia, nova)
  return nova
}

/** A caverna inteira como ela a veria: é a planta que o mestre revela. */
export function cavernaInteira(map: OlharNaCaverna['map']): Pick<PlanMemory, 'caverna'> {
  const caverna = map.cavernas?.[0]
  if (caverna === undefined) return {}
  const medida = medidaDaMalha(map, caverna.grade)
  const malha = malhaInteira(caverna.blocos, medida)
  const conhece = new Uint8Array(malha.length).fill(DESCONHECIDA)
  for (let q = 0; q < malha.length; q += 1) if (malha[q] === CHAO) abrir(conhece, malha, medida, q)
  const blocos = comCelulas([], conhece, medida, undefined, DESCONHECIDA)
  return blocos.length === 0 ? {} : { caverna: { cara: caraDe(caverna), blocos } }
}

/** A célula aberta à vista e a rocha que encosta nela, a de quina também: é a beira que o olhar alcança. */
function abrir(conhece: Uint8Array, agora: Uint8Array, { L, A }: MedidaDaMalha, q: number): void {
  conhece[q] = agora[q]
  const i = q % L
  const j = (q - i) / L
  for (let dj = -1; dj <= 1; dj += 1) {
    if (j + dj < 0 || j + dj >= A) continue
    for (let di = -1; di <= 1; di += 1) if (i + di >= 0 && i + di < L && agora[q + dj * L + di] === ROCHA) conhece[q + dj * L + di] = ROCHA
  }
}

function temCavernaPerto(malha: Uint8Array, { L, A }: MedidaDaMalha, q: number): boolean {
  const i = q % L
  const j = (q - i) / L
  for (let y = Math.max(0, j - FIO_DE_FORA); y <= Math.min(A - 1, j + FIO_DE_FORA); y += 1) {
    for (let x = Math.max(0, i - FIO_DE_FORA); x <= Math.min(L - 1, i + FIO_DE_FORA); x += 1) if (malha[y * L + x] === ROCHA || malha[y * L + x] === CHAO) return true
  }
  return false
}

/** Um pedaço da malha e onde ele começa, em células. */
export interface Pedaco extends JanelaDaMalha {
  readonly di: number
  readonly dj: number
  /** Px de mundo por célula. */
  readonly lado: number
}

/** Marca as células que os anéis da visão tocam, fileira por fileira: por célula, cada anel seria lido milhares de vezes. */
export function marcarAVista(vistas: Uint8Array, { L, A, di, dj, lado }: Pedaco, { ring }: BoxedRing): void {
  const linhas: number[][] = []
  const porCelula = LINHAS_NA_CELULA.length
  for (let k = 0; k < ring.length; k += 1) {
    const [a, b] = [ring[k], ring[(k + 1) % ring.length]]
    const [de, ate] = a.y < b.y ? [a, b] : [b, a]
    if (de.y === ate.y) continue
    for (let j = Math.max(0, Math.floor(de.y / lado) - dj); j <= Math.min(A - 1, Math.floor(ate.y / lado) - dj); j += 1) {
      for (let l = 0; l < porCelula; l += 1) {
        const y = (j + dj + LINHAS_NA_CELULA[l]) * lado
        if (y < de.y || y >= ate.y) continue
        ;(linhas[j * porCelula + l] ??= []).push(de.x + ((y - de.y) / (ate.y - de.y)) * (ate.x - de.x))
      }
    }
  }
  linhas.forEach((xs, linha) => {
    xs.sort((a, b) => a - b)
    const j = Math.floor(linha / porCelula)
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const i1 = Math.min(L - 1, Math.floor(xs[k + 1] / lado - TOCA) - di)
      for (let i = Math.max(0, Math.ceil(xs[k] / lado - 1 + TOCA) - di); i <= i1; i += 1) vistas[j * L + i] = 1
    }
  })
}

/**
 * O pedaço do mapa que a visão pode tocar, em blocos inteiros. O que o pincel mostrou e o que ela já tinha explorado podem estar
 * em qualquer lugar: aí entram também os blocos da caverna.
 */
function pedacoAVista({ rings, pintado, lembranca }: OlharNaCaverna, blocos: readonly BlocoDaCaverna[], { L, A }: MedidaDaMalha, lado: number): Pedaco | null {
  let [i0, j0, i1, j1] = [L, A, -1, -1]
  const cabe = (i: number, j: number): void => {
    i0 = Math.min(i0, i)
    j0 = Math.min(j0, j)
    i1 = Math.max(i1, i)
    j1 = Math.max(j1, j)
  }
  for (const { ring } of rings) for (const { x, y } of ring) cabe(Math.floor(x / lado), Math.floor(y / lado))
  if (pintado || lembranca === undefined) {
    for (const { id } of blocos) {
      const [coluna, linha] = lugarDoBloco(id) ?? [0, 0]
      cabe(coluna * LADO_DO_BLOCO, linha * LADO_DO_BLOCO)
      cabe((coluna + 1) * LADO_DO_BLOCO - 1, (linha + 1) * LADO_DO_BLOCO - 1)
    }
  }
  // A folga é o fio de fora: a célula na ponta da visão pergunta pela rocha a até três dela.
  const janela = janelaEmVolta([i0 - FIO_DE_FORA, j0 - FIO_DE_FORA, Math.min(L - 1, i1 + FIO_DE_FORA), Math.min(A - 1, j1 + FIO_DE_FORA)])
  return janela === null ? null : { ...janela, di: janela.coluna * LADO_DO_BLOCO, dj: janela.linha * LADO_DO_BLOCO, lado }
}

/** A caverna do mestre no pedaço. Debaixo de uma Sala não há caverna para conhecer. */
function doMestreNoPedaco(blocos: readonly BlocoDaCaverna[], pedaco: Pedaco, salas: readonly SalaEmCelulas[]): Uint8Array {
  const { L, A, di, dj } = pedaco
  const malha = malhaDaJanela(lerBlocos(blocos), pedaco)
  for (const { i0, j0, w, h, bits } of salas) {
    for (let j = Math.max(j0, dj); j < Math.min(j0 + h, dj + A); j += 1) {
      for (let i = Math.max(i0, di); i < Math.min(i0 + w, di + L); i += 1) if (bits[(j - j0) * w + i - i0] === 1) malha[(j - dj) * L + i - di] = DESCONHECIDA
    }
  }
  return malha
}

function oQueEstaAVista({ rings, pintado, deCima, aVista, explorado, lembranca }: OlharNaCaverna, pedaco: Pedaco, agora: Uint8Array): Uint8Array {
  const { L, di, dj, lado } = pedaco
  const vistas = new Uint8Array(agora.length)
  for (const ring of rings) marcarAVista(vistas, pedaco, ring)
  if (!pintado && !deCima && lembranca !== undefined) return vistas
  const meio = (q: number): RegionPoint => ({ x: ((q % L) + di + 0.5) * lado, y: (Math.floor(q / L) + dj + 0.5) * lado })
  for (let q = 0; q < vistas.length; q += 1) {
    if (vistas[q] === 1) {
      if (deCima && !aVista(meio(q))) vistas[q] = 0
    } else if (agora[q] === CHAO && ((pintado && aVista(meio(q))) || (lembranca === undefined && explorado([meio(q)])))) vistas[q] = 1
  }
  return vistas
}

export function cavernaParaJogador(olhar: OlharNaCaverna): CavernaDela {
  const { map, lembranca } = olhar
  const caverna = map.cavernas?.[0]
  const lembrada = lembranca?.caverna
  if (!olhar.terrenoAVista || (caverna === undefined && lembrada === undefined)) return { noRecorte: { cavernaVista: undefined, caraDaCaverna: undefined }, plano: lembrada === undefined ? {} : { caverna: lembrada } }
  const dela = conhecer(olhar, caverna, caverna !== undefined && lembrada !== undefined && lembrada.cara.grade !== caverna.grade ? undefined : lembrada)
  return dela === null
    ? { noRecorte: { cavernaVista: undefined, caraDaCaverna: undefined }, plano: {} }
    : { noRecorte: { cavernaVista: dela.blocos, caraDaCaverna: dela.cara }, plano: { caverna: dela } }
}

const SEM_BLOCOS: readonly BlocoDaCaverna[] = []

/** O que ela passa a conhecer com o que vê agora; `null` = nada de caverna. */
function conhecer(olhar: OlharNaCaverna, caverna: CavernaDoMapa | undefined, lembrada: CavernaLembrada | undefined): CavernaLembrada | null {
  const cara = caverna === undefined ? lembrada?.cara : caraDe(caverna)
  if (cara === undefined) return null
  const { map, fechadas } = olhar
  const medida = medidaDaMalha(map, cara.grade)
  const lado = cara.grade / CELULAS
  const secretas = new Set(fechadas.map((r) => r.id))
  const salas = salasDaCaverna(secretas.size === 0 ? map.regions : map.regions.filter((r) => !secretas.has(r.id)), null, cara.grade)
  const blocosDeAntes = lembrada?.blocos ?? SEM_BLOCOS
  const pedaco = pedacoAVista(olhar, caverna?.blocos ?? SEM_BLOCOS, medida, lado)
  const blocos = pedaco === null ? blocosDeAntes : comAJanela(blocosDeAntes, conhecerOPedaco(olhar, pedaco, caverna, salas, blocosDeAntes), pedaco, DESCONHECIDA)
  if (!blocos.some(temCaverna)) return null
  return lembrada !== undefined && lembrada.blocos === blocos && lembrada.cara === cara ? lembrada : { cara, blocos }
}

function conhecerOPedaco(olhar: OlharNaCaverna, pedaco: Pedaco, caverna: CavernaDoMapa | undefined, salas: readonly SalaEmCelulas[], blocosDeAntes: readonly BlocoDaCaverna[]): Uint8Array {
  const agora = doMestreNoPedaco(caverna?.blocos ?? SEM_BLOCOS, pedaco, salas)
  const conhece = malhaDaJanela(lerBlocos(blocosDeAntes, DESCONHECIDA), pedaco)
  const antes = conhece.slice()
  const vistas = oQueEstaAVista(olhar, pedaco, agora)
  const haCaverna = agora.includes(ROCHA) || agora.includes(CHAO)
  const deFora: number[] = []
  for (let q = 0; q < vistas.length; q += 1) {
    if (vistas[q] === 0) continue
    if (agora[q] === CHAO) abrir(conhece, agora, pedaco, q)
    else if (agora[q] === ROCHA && olhar.deCima) conhece[q] = ROCHA
    else if (agora[q] === SEM && (antes[q] !== DESCONHECIDA || (haCaverna && temCavernaPerto(agora, pedaco, q)))) {
      if (encostaNaRocha(agora, pedaco, q) || antes[q] !== DESCONHECIDA) abrir(conhece, agora, pedaco, q)
      else deFora.push(q)
    }
  }
  for (const q of deFora) if (temCavernaPerto(conhece, pedaco, q)) conhece[q] = SEM
  return conhece
}

const comCaverna = new WeakMap<BlocoDaCaverna, boolean>()

/** Só o fio de fora, sem rocha nem chão, não é caverna que ela conheça. */
function temCaverna(bloco: BlocoDaCaverna): boolean {
  const sabida = comCaverna.get(bloco)
  if (sabida !== undefined) return sabida
  const celulas = lerBloco(bloco)
  const tem = celulas !== null && (celulas.includes(CHAO) || celulas.includes(ROCHA))
  comCaverna.set(bloco, tem)
  return tem
}

function encostaNaRocha(malha: Uint8Array, { L, A }: MedidaDaMalha, q: number): boolean {
  const i = q % L
  return (i > 0 && malha[q - 1] === ROCHA) || (i < L - 1 && malha[q + 1] === ROCHA) || (q >= L && malha[q - L] === ROCHA) || (q < L * (A - 1) && malha[q + L] === ROCHA)
}
