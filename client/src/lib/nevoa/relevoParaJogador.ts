/**
 * O RELEVO PARA A JOGADORA. Ela conhece a célula que vê, a beira de onde desce a pedra que vê e o degrau encostado nela; e lembra
 * como viu: o que o mestre ergue ou cava longe dela só muda na tela quando ela vê o lugar de novo. O bloco sem relevo conhecido, nem
 * dele nem do vizinho, não vai: nem o tamanho do morro, nem quantos andares ele tem. As receitas do mestre, a altura escrita e a de
 * onde a neve começa nunca vão. O que mora em zona oculta ou em sala secreta já saiu antes da visão (`relevoEscondido.ts`). Pura.
 */
import type { MapData, RegionPoint } from '../../types/map'
import type { AlturasDoPiso, BlocoDoRelevo, CaraDasAlturas, TrechoDePassagem } from '../../types/mapa/relevo'
import { idDoBloco, janelaEmVolta, LADO_DO_BLOCO, lugarDoBloco, medidaDaMalha, type MedidaDaMalha } from '../../regras/caverna/malha'
import type { Ponto } from '../../regras/cidade/contas'
import { alturaDeQuemEsta, type FichaNoRelevo } from '../../regras/relevo/altura'
import { gravarBlocoVisto, lerBlocoVisto, SOMA_DA_ALTURA } from '../../regras/relevo/celulas'
import { relevosDoMapa, type MapaComAlturas, type RelevoDePe } from '../../regras/relevo/dePe'
import type { MalhaDoRelevo } from '../../regras/relevo/malha'
import { pisoDaPonte } from '../../regras/relevo/passagens'
import { restoDaCelula } from '../../regras/relevo/vista'
import type { BoxedRing } from './caixas'
import { marcarAVista, type Pedaco } from './cavernaParaJogador'
import type { RelevoLembrado } from './relevoEscondido'
import type { PlanMemory } from './tiposDaVista'
import { mesmaPassagem, passagensConhecidas } from './trechosDoRelevo'

/** Até onde a pedra vista conta de outra célula: a beira de onde ela desce fica a até 9. */
const EM_VOLTA = 10
/** A névoa conta da altura dela, de 3 em 3: a cada passo na escada a tela inteira não muda de cor. */
const NEVOA_DE = 3

export interface OlharNoRelevo {
  /** O mapa do recorte, de um andar só e já sem o escondido. */
  readonly map: Pick<MapData, 'width' | 'height' | 'grid' | 'alturas'>
  readonly lembranca: PlanMemory | undefined
  readonly rings: readonly BoxedRing[]
  /** O pincel de revelar mostrou algum pedaço: a visão dela não é só a dos anéis. */
  readonly pintado: boolean
  /** O chão de cima esconde o que os anéis tocam. */
  readonly temTampa: boolean
  readonly aVista: (p: RegionPoint) => boolean
  /** Sem memória da planta (mesa retomada), vale o que ela explorou. */
  readonly explorado: (pontos: readonly RegionPoint[]) => boolean
  /** As fichas de quem olha, neste mapa. */
  readonly fichas: readonly FichaNoRelevo[]
  readonly terrenoAVista: boolean
}

export interface RelevoDela {
  readonly noRecorte: Pick<MapData, 'alturasVistas' | 'caraDasAlturas'>
  readonly plano: Pick<PlanMemory, 'relevo'>
}

const NADA: Pick<MapData, 'alturasVistas' | 'caraDasAlturas'> = { alturasVistas: undefined, caraDasAlturas: undefined }
const SEM_BLOCOS: readonly BlocoDoRelevo[] = []
const SEM_PASSAGENS: readonly TrechoDePassagem[] = []

export function relevoParaJogador(olhar: OlharNoRelevo): RelevoDela {
  const { map, lembranca, terrenoAVista } = olhar
  const lembrado = lembranca?.relevo
  const r = terrenoAVista ? relevosDoMapa(map).at(0) : undefined
  if (!terrenoAVista || (r === undefined && lembrado === undefined)) return { noRecorte: NADA, plano: lembrado === undefined ? {} : { relevo: lembrado } }
  const dela = conhecer(olhar, r, r !== undefined && lembrado?.cara.grade !== r.grade ? undefined : lembrado)
  return dela === null ? { noRecorte: NADA, plano: {} } : { noRecorte: { alturasVistas: [...dela.blocos], caraDasAlturas: dela.cara }, plano: { relevo: dela } }
}

/** O relevo inteiro como ela o veria: é a planta que o mestre revela. */
export function relevoInteiro(map: OlharNoRelevo['map']): Pick<PlanMemory, 'relevo'> {
  const r = relevosDoMapa(map).at(0)
  if (r === undefined) return {}
  const tudo = conhecer({ map, lembranca: undefined, rings: [], pintado: true, temTampa: false, aVista: () => true, explorado: () => false, fichas: [], terrenoAVista: true }, r, undefined)
  return tudo === null ? {} : { relevo: tudo }
}

// ---------------------------------------------------------------- as células

interface BlocoPossivel {
  readonly id: string
  readonly lugar: readonly [coluna: number, linha: number]
}
const blocosDaMalha = new WeakMap<MalhaDoRelevo, readonly BlocoPossivel[]>()

/** Os blocos da malha que têm relevo, e os vizinhos deles. */
function ondeHaRelevo(M: MalhaDoRelevo): readonly BlocoPossivel[] {
  const pronto = blocosDaMalha.get(M)
  if (pronto !== undefined) return pronto
  const [colunas, linhas] = [Math.ceil(M.L / LADO_DO_BLOCO), Math.ceil(M.A / LADO_DO_BLOCO)]
  const cheio = new Uint8Array(colunas * linhas)
  for (let q = 0; q < M.H.length; q += 1) {
    if (M.H[q] !== 0 || M.mat[q] !== 0 || M.face[q] !== 0 || M.pass[q] !== 0 || M.sob[q] !== 0) cheio[Math.floor(q / M.L / LADO_DO_BLOCO) * colunas + Math.floor((q % M.L) / LADO_DO_BLOCO)] = 1
  }
  const o: BlocoPossivel[] = []
  for (let l = 0; l < linhas; l += 1) {
    for (let c = 0; c < colunas; c += 1) {
      const temPerto = [-1, 0, 1].some((y) => [-1, 0, 1].some((x) => l + y >= 0 && l + y < linhas && c + x >= 0 && c + x < colunas && cheio[(l + y) * colunas + c + x] === 1))
      if (temPerto) o.push({ id: idDoBloco(c, l), lugar: [c, l] })
    }
  }
  blocosDaMalha.set(M, o)
  return o
}

const SEM_LUGAR: readonly BlocoPossivel[] = []

/** Os blocos em que vale a pena olhar: os que têm relevo por perto e os que ela lembra. */
function blocosPossiveis(M: MalhaDoRelevo | undefined, lembrados: ReadonlyMap<string, BlocoDoRelevo>): readonly BlocoPossivel[] {
  const daMalha = M === undefined ? SEM_LUGAR : ondeHaRelevo(M)
  const postos = new Set(daMalha.map(({ id }) => id))
  const soLembrados = [...lembrados.keys()].filter((id) => !postos.has(id)).flatMap((id): BlocoPossivel[] => {
    const lugar = lugarDoBloco(id)
    return lugar === null ? [] : [{ id, lugar }]
  })
  return soLembrados.length === 0 ? daMalha : [...daMalha, ...soLembrados]
}

const noPedaco = ({ lugar: [coluna, linha] }: BlocoPossivel, { L, A, di, dj }: Pedaco): boolean =>
  coluna * LADO_DO_BLOCO < di + L && (coluna + 1) * LADO_DO_BLOCO > di && linha * LADO_DO_BLOCO < dj + A && (linha + 1) * LADO_DO_BLOCO > dj

/** O pedaço do mapa que a visão pode tocar, em blocos inteiros. O que o pincel mostrou e o já explorado podem estar em qualquer lugar. */
function pedacoAVista({ rings, pintado, lembranca }: OlharNoRelevo, blocos: readonly BlocoPossivel[], { L, A }: MedidaDaMalha, lado: number): Pedaco | null {
  let [i0, j0, i1, j1] = [L, A, -1, -1]
  const cabe = (i: number, j: number): void => {
    i0 = Math.min(i0, i)
    j0 = Math.min(j0, j)
    i1 = Math.max(i1, i)
    j1 = Math.max(j1, j)
  }
  for (const { ring } of rings) for (const { x, y } of ring) cabe(Math.floor(x / lado), Math.floor(y / lado))
  if (pintado || lembranca === undefined) {
    for (const { lugar: [coluna, linha] } of blocos) {
      cabe(coluna * LADO_DO_BLOCO, linha * LADO_DO_BLOCO)
      cabe((coluna + 1) * LADO_DO_BLOCO - 1, (linha + 1) * LADO_DO_BLOCO - 1)
    }
  }
  if (i1 < i0 || j1 < j0) return null
  const janela = janelaEmVolta([i0 - EM_VOLTA, j0 - EM_VOLTA, Math.min(L - 1, i1 + EM_VOLTA), Math.min(A - 1, j1 + EM_VOLTA)])
  return janela === null ? null : { ...janela, di: janela.coluna * LADO_DO_BLOCO, dj: janela.linha * LADO_DO_BLOCO, lado }
}

/** Chama `f` nas células do bloco que caem no pedaço e no mapa: a célula no pedaço, a na malha e a no bloco. */
function noBloco({ lugar: [coluna, linha] }: BlocoPossivel, { L, A, di, dj }: Pedaco, medida: MedidaDaMalha, f: (k: number, q: number, c: number) => void): void {
  const i0 = coluna * LADO_DO_BLOCO
  const j0 = linha * LADO_DO_BLOCO
  const iFim = Math.min(LADO_DO_BLOCO, medida.L - i0, L + di - i0)
  const jFim = Math.min(LADO_DO_BLOCO, medida.A - j0, A + dj - j0)
  for (let j = Math.max(0, dj - j0); j < jFim; j += 1) {
    const k = (j0 + j - dj) * L + i0 - di
    const q = (j0 + j) * medida.L + i0
    for (let i = Math.max(0, di - i0); i < iFim; i += 1) f(k + i, q + i, j * LADO_DO_BLOCO + i)
  }
}

function oQueEstaAVista({ rings, pintado, temTampa, aVista, explorado, lembranca }: OlharNoRelevo, pedaco: Pedaco, blocos: readonly BlocoPossivel[], medida: MedidaDaMalha): Uint8Array {
  const vistas = new Uint8Array(pedaco.L * pedaco.A)
  for (const ring of rings) marcarAVista(vistas, pedaco, ring)
  if (!pintado && !temTampa && lembranca !== undefined) return vistas
  const { lado } = pedaco
  for (const bloco of blocos) {
    noBloco(bloco, pedaco, medida, (k, q) => {
      const meio = { x: ((q % medida.L) + 0.5) * lado, y: (Math.floor(q / medida.L) + 0.5) * lado }
      if (vistas[k] === 1) {
        if (temTampa && !aVista(meio)) vistas[k] = 0
      } else if ((pintado && aVista(meio)) || (lembranca === undefined && explorado([meio]))) vistas[k] = 1
    })
  }
  return vistas
}

/** O que ela passa a conhecer com o que vê: a célula, e, da pedra e da escada, a beira de cima e as encostadas. */
function oQueConhece(vistas: Uint8Array, pedaco: Pedaco, blocos: readonly BlocoPossivel[], M: MalhaDoRelevo): Uint8Array {
  const conhece = new Uint8Array(vistas.length)
  const { L, A, di, dj } = pedaco
  const marcar = (i: number, j: number): void => {
    if (i >= 0 && j >= 0 && i < M.L && j < M.A && i - di >= 0 && j - dj >= 0 && i - di < L && j - dj < A) conhece[(j - dj) * L + i - di] = 1
  }
  for (const bloco of blocos) {
    noBloco(bloco, pedaco, M, (k, q) => {
      if (vistas[k] === 0) return
      conhece[k] = 1
      if (M.face[q] === 0 && M.pass[q] === 0 && M.sob[q] === 0) return
      const [i, j] = [q % M.L, Math.floor(q / M.L)]
      const de = M.origem[q]
      if (de >= 0) marcar(de % M.L, Math.floor(de / M.L))
      if (i > di && j > dj && i < di + L - 1 && j < dj + A - 1 && i > 0 && j > 0 && i < M.L - 1 && j < M.A - 1) {
        for (let b = k - L; b <= k + L; b += L) conhece[b - 1] = conhece[b] = conhece[b + 1] = 1
        return
      }
      for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) marcar(i + a, j + b)
    })
  }
  return conhece
}

const NO_BLOCO = LADO_DO_BLOCO * LADO_DO_BLOCO

/** O bloco lembrado com o que ela vê agora. O mesmo bloco quando nada muda; `null` = nada conhecido nele. */
function comOQueViu(bloco: BlocoPossivel, antes: BlocoDoRelevo | undefined, conhece: Uint8Array, pedaco: Pedaco, medida: MedidaDaMalha, M: MalhaDoRelevo | undefined, jaPlano: ((q: number) => boolean) | null): BlocoDoRelevo | null {
  const lidas = antes === undefined ? null : lerBlocoVisto(antes)
  let novas: { readonly alturas: Uint8Array; readonly resto: Uint8Array } | null = null
  const por = (c: number, altura: number, resto: number): void => {
    if (novas === null) {
      if (lidas !== null && lidas.alturas[c] === altura && lidas.resto[c] === resto) return
      novas = lidas === null ? { alturas: new Uint8Array(NO_BLOCO), resto: new Uint8Array(NO_BLOCO) } : { alturas: lidas.alturas.slice(), resto: lidas.resto.slice() }
    }
    novas.alturas[c] = altura
    novas.resto[c] = resto
  }
  noBloco(bloco, pedaco, medida, (k, q, c) => {
    if (conhece[k] === 1) por(c, (M === undefined ? 0 : M.H[q]) + SOMA_DA_ALTURA, M === undefined ? 0 : restoDaCelula(M, q))
    // O primeiro relevo que ela vê neste bloco: o que ela já tinha explorado aqui era chão plano, senão ele já estaria na lembrança.
    else if (lidas === null && jaPlano !== null && jaPlano(q)) por(c, SOMA_DA_ALTURA, 0)
  })
  return novas === null ? (antes ?? null) : gravarBlocoVisto(bloco.id, novas)
}

const comRelevo = new WeakMap<BlocoDoRelevo, boolean>()
function temRelevo(bloco: BlocoDoRelevo): boolean {
  const sabido = comRelevo.get(bloco)
  if (sabido !== undefined) return sabido
  const celulas = lerBlocoVisto(bloco)
  const tem = celulas !== null && celulas.alturas.some((v, c) => v !== 0 && (v !== SOMA_DA_ALTURA || celulas.resto[c] !== 0))
  comRelevo.set(bloco, tem)
  return tem
}

/** O mapa que diminuiu: o que ficou do lado de fora não existe para ela. */
function ateABorda(bloco: BlocoDoRelevo, { L, A }: MedidaDaMalha): BlocoDoRelevo | null {
  const lugar = lugarDoBloco(bloco.id)
  const celulas = lerBlocoVisto(bloco)
  if (lugar === null || celulas === null) return null
  const [i0, j0] = [lugar[0] * LADO_DO_BLOCO, lugar[1] * LADO_DO_BLOCO]
  if (i0 + LADO_DO_BLOCO <= L && j0 + LADO_DO_BLOCO <= A) return bloco
  const fora = (c: number): boolean => i0 + (c % LADO_DO_BLOCO) >= L || j0 + Math.floor(c / LADO_DO_BLOCO) >= A
  if (!celulas.alturas.some((v, c) => v !== 0 && fora(c))) return bloco
  const alturas = celulas.alturas.map((v, c) => (fora(c) ? 0 : v))
  return alturas.every((v) => v === 0) ? null : gravarBlocoVisto(bloco.id, { alturas, resto: celulas.resto.map((v, c) => (fora(c) ? 0 : v)) })
}

function soComRelevoPerto(blocos: ReadonlyMap<string, BlocoDoRelevo>): BlocoDoRelevo[] {
  const cheios = new Set([...blocos.values()].filter(temRelevo).map((b) => b.id))
  return [...blocos.values()]
    .map((bloco) => ({ bloco, lugar: lugarDoBloco(bloco.id) ?? [0, 0] }))
    .filter(({ lugar: [c, l] }) => [-1, 0, 1].some((y) => [-1, 0, 1].some((x) => cheios.has(idDoBloco(c + x, l + y)))))
    // Pelo lugar no mapa: a ordem em que ela descobriu não conta nada a ninguém.
    .sort((a, b) => a.lugar[1] - b.lugar[1] || a.lugar[0] - b.lugar[0])
    .map(({ bloco }) => bloco)
}

// ---------------------------------------------------------------- tudo junto

/** O que ela passa a conhecer com o que vê agora; `null` = nada de relevo. */
function conhecer(olhar: OlharNoRelevo, r: RelevoDePe | undefined, lembrado: RelevoLembrado | undefined): RelevoLembrado | null {
  const grade = r?.grade ?? lembrado?.cara.grade
  if (grade === undefined) return null
  const { map, lembranca, explorado } = olhar
  const M = r?.malha
  const medida = medidaDaMalha(map, grade)
  const lado = grade / 2
  const blocos = new Map<string, BlocoDoRelevo>()
  let mudou = lembrado === undefined
  for (const b of lembrado?.blocos ?? SEM_BLOCOS) {
    const cortado = ateABorda(b, medida)
    if (cortado !== b) mudou = true
    if (cortado !== null) blocos.set(b.id, cortado)
  }
  const todos = blocosPossiveis(M, blocos)
  const pedaco = pedacoAVista(olhar, todos, medida, lado)
  let vistas: Uint8Array | null = null
  if (pedaco !== null) {
    const possiveis = todos.filter((b) => noPedaco(b, pedaco))
    vistas = oQueEstaAVista(olhar, pedaco, possiveis, medida)
    const conhece = M === undefined ? vistas : oQueConhece(vistas, pedaco, possiveis, M)
    const jaPlano = lembranca === undefined ? null : (q: number): boolean => explorado([{ x: ((q % medida.L) + 0.5) * lado, y: (Math.floor(q / medida.L) + 0.5) * lado }])
    const novos: BlocoPossivel[] = []
    for (const bloco of possiveis) {
      const antes = blocos.get(bloco.id)
      const agora = comOQueViu(bloco, antes, conhece, pedaco, medida, M, null)
      if (agora === null || agora === antes) continue
      if (antes === undefined) novos.push(bloco)
      else mudou = true
      blocos.set(bloco.id, agora)
    }
    // Só no bloco que entrou de verdade se pergunta pelo explorado: a conta é por célula.
    const ficam = new Set(novos.length === 0 ? [] : soComRelevoPerto(blocos).map((b) => b.id))
    for (const bloco of novos) {
      if (!ficam.has(bloco.id)) {
        blocos.delete(bloco.id)
        continue
      }
      mudou = true
      const comPlano = jaPlano === null ? null : comOQueViu(bloco, undefined, conhece, pedaco, medida, M, jaPlano)
      if (comPlano !== null) blocos.set(bloco.id, comPlano)
    }
  }
  const [L, A] = [medida.L / 2, medida.A / 2]
  const naBorda = ([x, y]: Ponto): boolean => x >= 0 && y >= 0 && x < L && y < A
  const visto = ([x, y]: Ponto): boolean => {
    if (pedaco === null || vistas === null) return false
    const [i, j] = [Math.floor(x * 2) - pedaco.di, Math.floor(y * 2) - pedaco.dj]
    return i >= 0 && j >= 0 && i < pedaco.L && j < pedaco.A && vistas[j * pedaco.L + i] === 1
  }
  const passagens = passagensConhecidas(M, lembrado?.cara.passagens ?? SEM_PASSAGENS, visto, naBorda)
  const lista = mudou || lembrado === undefined ? soComRelevoPerto(blocos) : lembrado.blocos
  if (lista.length === 0) return null
  const cara = caraDela(olhar, r, lembrado, passagens)
  if (cara === null) return null
  return lembrado !== undefined && lista === lembrado.blocos && cara === lembrado.cara ? lembrado : { cara, blocos: lista }
}

function caraDela({ map, fichas }: OlharNoRelevo, r: RelevoDePe | undefined, lembrado: RelevoLembrado | undefined, passagens: TrechoDePassagem[]): CaraDasAlturas | null {
  const doMestre: AlturasDoPiso | undefined = map.alturas?.[0]
  let nova: CaraDasAlturas | null = null
  if (r !== undefined && doMestre !== undefined) {
    const { sombra, beiraClara, mato, nevoa, corDaPedra } = doMestre.cara
    const alto = fichas.reduce((maior, ficha) => Math.max(maior, alturaDeQuemEsta(r, ficha)), 0)
    nova = {
      grade: r.grade,
      cara: { sombra, beiraClara, mato, nevoa, ...(corDaPedra === undefined ? {} : { corDaPedra }) },
      ...(doMestre.base === undefined ? {} : { base: doMestre.base }),
      nevoaDe: nevoa > 0 ? Math.round(alto / NEVOA_DE) * NEVOA_DE : 0,
      passagens,
    }
  } else if (lembrado !== undefined) nova = { ...lembrado.cara, passagens }
  // A mesma cara volta no mesmo objeto: é por ele que se sabe se algo mudou.
  return lembrado !== undefined && JSON.stringify(nova) === JSON.stringify(lembrado.cara) ? lembrado.cara : nova
}

/** A ficha em cima da ponte vai com o número que a ponte tem para ela; se ela não conhece aquele pedaço, sem nada. */
export function comAPonteQueConhece<T extends MapData['tokens'][number]>(tokens: T[], doMestre: MapaComAlturas, { caraDasAlturas }: Pick<MapData, 'caraDasAlturas'>): T[] {
  if (!tokens.some((t) => t.naPonte !== undefined)) return tokens
  const r = relevosDoMapa(doMestre).at(0)
  return tokens.map((t) => {
    if (t.naPonte === undefined) return t
    const ponte = r?.malha.pontes.find((p) => p.id === t.naPonte)
    const dela = r === undefined || ponte === undefined ? undefined : caraDasAlturas?.passagens.find((v) => (v.que === 'pedra' || v.que === 'corda') && mesmaPassagem(v, ponte) && pisoDaPonte({ ...v, que: ponte.que }, t.x / r.grade, t.y / r.grade, 0.6) !== null)
    return { ...t, naPonte: dela?.id }
  })
}
