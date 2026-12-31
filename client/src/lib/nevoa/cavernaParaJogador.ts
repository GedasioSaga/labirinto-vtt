/**
 * A CAVERNA PARA A JOGADORA. Ela conhece o chão que vê e a rocha encostada nele, e lembra como viu: o que o mestre cava ou enche
 * longe dela só muda na tela quando ela vê o lugar de novo. O que ela não conhece vai marcado como desconhecido dentro do bloco, e
 * bloco sem nada conhecido não vai: nem o tamanho da caverna, nem quantos blocos ela tem, nem onde o próximo túnel começa. Do nível
 * que vê, ela conhece também a beira de onde a pedra desce; a ponte, a escada e a rampa vão em pedaços vistos (`trechosDoRelevo.ts`). O que
 * está em zona oculta, em sala secreta ou além da borda já saiu antes da visão (`cavernaEscondida.ts`). Pura.
 */
import { ABISMO, CELULAS, CHAO, DESCONHECIDA, LADO_DO_BLOCO, ROCHA, SEM, comAJanela, comCelulas, ehAberta, ehDaCaverna, janelaEmVolta, lerBloco, lerBlocos, lugarDoBloco, malhaDaJanela, malhaInteira, medidaDaMalha, type JanelaDaMalha, type MedidaDaMalha } from '../../regras/caverna/malha'
import { salasDaCaverna, type SalaEmCelulas } from '../../regras/caverna/salas'
import type { Ponto } from '../../regras/cidade/contas'
import { relevosDoMapa, type RelevoDePe } from '../../regras/relevo/dePe'
import { celulaEm } from '../../regras/relevo/malha'
import type { MapData, Region, RegionPoint } from '../../types/map'
import type { AparenciaDaCaverna, BlocoDaCaverna, CaraDaCaverna, CavernaDoMapa } from '../../types/mapa/caverna'
import type { TrechoDePassagem } from '../../types/mapa/relevo'
import type { BoxedRing } from './caixas'
import type { CavernaLembrada } from './cavernaEscondida'
import { enfeitesQueVe, soDoQueConhece } from './enfeitesDaCaverna'
import type { PlanMemory } from './tiposDaVista'
import { linhasDaCaverna, passagensConhecidas } from './trechosDoRelevo'

/** Onde a linha de olhar passa em cada célula: duas linhas por fileira, para a rocha que se dobra por cima do meio não a esconder. */
const LINHAS_NA_CELULA = [0.25, 0.75] as const
/** Quanto da célula a faixa à vista tem de tocar, dos lados. */
const TOCA = 0.2
/** A pedra vista por fora vai com um fio do que não é caverna, para a beira dela ter onde acabar. */
const FIO_DE_FORA = 3

export interface OlharNaCaverna {
  /** O mapa do recorte, de um andar só e já sem o escondido. */
  readonly map: Pick<MapData, 'width' | 'height' | 'grid' | 'cavernas' | 'regions' | 'alturas'>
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

const semPatamares = new WeakMap<AparenciaDaCaverna, AparenciaDaCaverna>()

/** O jeito da beira do abismo só vai para quem conhece um. */
function aparenciaDela(aparencia: AparenciaDaCaverna, veAbismo: boolean): AparenciaDaCaverna {
  if (veAbismo || aparencia.patamares === undefined) return aparencia
  const pronta = semPatamares.get(aparencia)
  if (pronta !== undefined) return pronta
  const { patamares: _doAbismo, ...resto } = aparencia
  semPatamares.set(aparencia, resto)
  return resto
}

/**
 * O que vai da caverna além das células: a rocha, o sorteio dela e as passagens que ela viu. Quanto vale um nível só vai para quem conhece um.
 * A mesma cara volta no mesmo objeto: é por ele que se sabe se algo mudou.
 */
function caraDela(doMestre: CaraDaCaverna, blocos: readonly BlocoDaCaverna[], passagens: TrechoDePassagem[], enfeites: CaraDaCaverna['enfeites'], antes: CaraDaCaverna | undefined): CaraDaCaverna {
  const { grade, grao, degrau } = doMestre
  const aparencia = aparenciaDela(doMestre.aparencia, blocos.some((b) => oQueTem(b).abismo))
  const vale = degrau !== undefined && blocos.some((b) => oQueTem(b).nivel) ? degrau : undefined
  if (antes !== undefined && antes.grade === grade && antes.grao === grao && antes.aparencia === aparencia && antes.degrau === vale && antes.enfeites === enfeites && JSON.stringify(antes.passagens ?? []) === JSON.stringify(passagens)) return antes
  return { grade, grao, aparencia, ...(vale === undefined ? {} : { degrau: vale }), ...(enfeites === undefined ? {} : { enfeites }), ...(passagens.length === 0 ? {} : { passagens }) }
}

/** A caverna inteira como ela a veria: é a planta que o mestre revela. */
export function cavernaInteira(map: OlharNaCaverna['map']): Pick<PlanMemory, 'caverna'> {
  const caverna = map.cavernas?.[0]
  if (caverna === undefined) return {}
  const medida = medidaDaMalha(map, caverna.grade)
  const malha = malhaInteira(caverna.blocos, medida)
  const conhece = new Uint8Array(malha.length).fill(DESCONHECIDA)
  for (let q = 0; q < malha.length; q += 1) if (ehAberta(malha[q])) abrir(conhece, malha, medida, q)
  const blocos = comCelulas([], conhece, medida, undefined, DESCONHECIDA)
  const tudo = (): boolean => true
  return blocos.length === 0 ? {} : { caverna: { cara: caraDela(caverna, blocos, passagensConhecidas(linhasDaCaverna(map), SEM_PASSAGENS, tudo, tudo, 'c'), soDoQueConhece(caverna.enfeites, blocos), undefined), blocos } }
}

const SEM_PASSAGENS: readonly TrechoDePassagem[] = []

/** O nível para comparar: o que não é caverna está na altura do chão. `-1` = não se sabe ou é rocha. */
const nivelDe = (celula: number): number => (ehAberta(celula) ? celula : celula === SEM ? CHAO : -1)

/** A célula à vista, a rocha que encosta nela, a de quina também, e a de outro nível: é a beira que o olhar alcança. */
function abrir(conhece: Uint8Array, agora: Uint8Array, { L, A }: MedidaDaMalha, q: number): void {
  conhece[q] = agora[q]
  const i = q % L
  const j = (q - i) / L
  const nivel = nivelDe(agora[q])
  for (let dj = -1; dj <= 1; dj += 1) {
    if (j + dj < 0 || j + dj >= A) continue
    for (let di = -1; di <= 1; di += 1) {
      if (i + di < 0 || i + di >= L) continue
      const n = q + dj * L + di
      if (agora[n] === ROCHA || (nivelDe(agora[n]) >= 0 && nivelDe(agora[n]) !== nivel)) conhece[n] = agora[n]
    }
  }
}

function temCavernaPerto(malha: Uint8Array, { L, A }: MedidaDaMalha, q: number): boolean {
  const i = q % L
  const j = (q - i) / L
  for (let y = Math.max(0, j - FIO_DE_FORA); y <= Math.min(A - 1, j + FIO_DE_FORA); y += 1) {
    for (let x = Math.max(0, i - FIO_DE_FORA); x <= Math.min(L - 1, i + FIO_DE_FORA); x += 1) if (ehDaCaverna(malha[y * L + x])) return true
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
    } else if (ehAberta(agora[q]) && ((pintado && aVista(meio(q))) || (lembranca === undefined && explorado([meio(q)])))) vistas[q] = 1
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
  const doMestre: CaraDaCaverna | undefined = caverna ?? lembrada?.cara
  if (doMestre === undefined) return null
  const { map, fechadas } = olhar
  const { grade } = doMestre
  const medida = medidaDaMalha(map, grade)
  const lado = grade / CELULAS
  const secretas = new Set(fechadas.map((r) => r.id))
  const salas = salasDaCaverna(secretas.size === 0 ? map.regions : map.regions.filter((r) => !secretas.has(r.id)), null, grade)
  const blocosDeAntes = lembrada?.blocos ?? SEM_BLOCOS
  const pedaco = pedacoAVista(olhar, caverna?.blocos ?? SEM_BLOCOS, medida, lado)
  const r = caverna === undefined ? undefined : relevosDoMapa(map).at(0)
  const olhado = pedaco === null ? null : conhecerOPedaco(olhar, pedaco, caverna, salas, blocosDeAntes, r?.malha.caverna === undefined ? undefined : r)
  const blocos = pedaco === null || olhado === null ? blocosDeAntes : comAJanela(blocosDeAntes, olhado.conhece, pedaco, DESCONHECIDA)
  if (!blocos.some((b) => oQueTem(b).caverna)) return null
  const visto = ([x, y]: Ponto): boolean => {
    if (pedaco === null || olhado === null) return false
    const [i, j] = [Math.floor(x * CELULAS) - pedaco.di, Math.floor(y * CELULAS) - pedaco.dj]
    return i >= 0 && j >= 0 && i < pedaco.L && j < pedaco.A && olhado.vistas[j * pedaco.L + i] === 1
  }
  const naBorda = ([x, y]: Ponto): boolean => x >= 0 && y >= 0 && x * CELULAS < medida.L && y * CELULAS < medida.A
  const linhas = caverna === undefined ? undefined : linhasDaCaverna(map, r)
  const enfeites = soDoQueConhece(pedaco === null || olhado === null ? lembrada?.cara.enfeites : enfeitesQueVe(caverna?.enfeites, lembrada?.cara.enfeites, pedaco, olhado.vistas), blocos)
  const cara = caraDela(doMestre, blocos, passagensConhecidas(linhas, lembrada?.cara.passagens ?? SEM_PASSAGENS, visto, naBorda, 'c'), enfeites, lembrada?.cara)
  return lembrada !== undefined && lembrada.blocos === blocos && lembrada.cara === cara ? lembrada : { cara, blocos }
}

/** De que célula desce a pedra em pé vista em `q`; `-1` = ali não há pedra, ou ela desce de fora do pedaço. */
function deOndeDesce({ malha, grade }: RelevoDePe, { L, A, di, dj, lado }: Pedaco, q: number): number {
  const i = q % L
  const naMalha = celulaEm(malha, ((i + di + 0.5) * lado) / grade, (((q - i) / L + dj + 0.5) * lado) / grade)
  if (naMalha < 0 || malha.face[naMalha] !== 1 || malha.origem[naMalha] < 0) return -1
  const de = malha.origem[naMalha]
  const [x, y] = [(((de % malha.L) + 0.5) * grade) / CELULAS, ((Math.floor(de / malha.L) + 0.5) * grade) / CELULAS]
  const [oi, oj] = [Math.floor(x / lado) - di, Math.floor(y / lado) - dj]
  return oi >= 0 && oj >= 0 && oi < L && oj < A ? oj * L + oi : -1
}

/** `r` só vem quando a caverna tem níveis. */
function conhecerOPedaco(olhar: OlharNaCaverna, pedaco: Pedaco, caverna: CavernaDoMapa | undefined, salas: readonly SalaEmCelulas[], blocosDeAntes: readonly BlocoDaCaverna[], r: RelevoDePe | undefined): { readonly conhece: Uint8Array; readonly vistas: Uint8Array } {
  const agora = doMestreNoPedaco(caverna?.blocos ?? SEM_BLOCOS, pedaco, salas)
  const conhece = malhaDaJanela(lerBlocos(blocosDeAntes, DESCONHECIDA), pedaco)
  const antes = conhece.slice()
  const vistas = oQueEstaAVista(olhar, pedaco, agora)
  const haCaverna = agora.some(ehDaCaverna)
  const deFora: number[] = []
  for (let q = 0; q < vistas.length; q += 1) {
    if (vistas[q] === 0) continue
    if (agora[q] === ROCHA) {
      if (olhar.deCima) conhece[q] = ROCHA
      continue
    }
    const aberta = ehAberta(agora[q])
    if (!aberta && (agora[q] !== SEM || (antes[q] === DESCONHECIDA && !(haCaverna && temCavernaPerto(agora, pedaco, q))))) continue
    // Quem vê a pedra vê a beira de onde ela desce.
    const de = r === undefined ? -1 : deOndeDesce(r, pedaco, q)
    if (de >= 0 && nivelDe(agora[de]) >= 0) conhece[de] = agora[de]
    if (aberta || de >= 0 || antes[q] !== DESCONHECIDA || encostaNaBeira(agora, pedaco, q)) abrir(conhece, agora, pedaco, q)
    else deFora.push(q)
  }
  for (const q of deFora) if (temCavernaPerto(conhece, pedaco, q)) conhece[q] = SEM
  return { conhece, vistas }
}

interface OQueTem {
  /** Só o fio de fora, sem rocha nem chão, não é caverna que ela conheça. */
  readonly caverna: boolean
  readonly nivel: boolean
  readonly abismo: boolean
}
const doBloco = new WeakMap<BlocoDaCaverna, OQueTem>()

function oQueTem(bloco: BlocoDaCaverna): OQueTem {
  const sabido = doBloco.get(bloco)
  if (sabido !== undefined) return sabido
  const celulas = lerBloco(bloco)
  const tem = { caverna: celulas?.some(ehDaCaverna) === true, nivel: celulas?.some((c) => ehAberta(c) && c !== CHAO) === true, abismo: celulas?.includes(ABISMO) === true }
  doBloco.set(bloco, tem)
  return tem
}

/** Rocha, ou um nível que não é o do chão de fora. */
function encostaNaBeira(malha: Uint8Array, { L, A }: MedidaDaMalha, q: number): boolean {
  const i = q % L
  const beira = (n: number): boolean => malha[n] === ROCHA || (ehAberta(malha[n]) && malha[n] !== CHAO)
  return (i > 0 && beira(q - 1)) || (i < L - 1 && beira(q + 1)) || (q >= L && beira(q - L)) || (q < L * (A - 1) && beira(q + L))
}
