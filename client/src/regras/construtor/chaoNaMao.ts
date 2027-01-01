/**
 * O CHÃO QUE ELE PÕE COM A MÃO (P78): terra, areia, pedra, cascalho ou grama em qualquer pedaço do mapa. Cada mancha é uma peça de Chão
 * comum, que se escolhe e se muda com as ferramentas do Chão, e entra por baixo das ruas e das casas. O chão novo come o de outro material
 * que ele tinha posto ali, e se junta com o do mesmo: nenhum fica escondido debaixo do outro. Em cima de uma pintura ou de uma caverna ele
 * sobe até ser visto, e as ruas que passam por ele sobem junto: continuam por cima. Medida em casas da grade. Puro.
 */
import { pieceBounds } from '../../lib/floorSdf'
import { cavadoDoPiso, CHAO_DA_MAO, comAltura } from '../../lib/pinturaDeCima'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { amostrasDoTerreno, BORDA_PADRAO, MATERIAIS_DO_CHAO } from '../../lib/terrenoDoChao'
import type { FloorPiece, MapData } from '../../types/map'
import { criarNoChao } from '../cidade/campo'
import { areaDoContorno, caixaDosPontos, caixasSeTocam, dentroDoContorno, numeroDoTexto, varrerContorno, varrerLinha, type Caixa, type Malha, type Ponto } from '../cidade/contas'
import { comAsRuas } from '../cidade/noMapa'
import type { ManchaDoLugar } from '../cidade/doLugar/marcas'
import { criarPilha, pecasDaPilha, tintasDoChao, type MapaDaPilha, type Pilha } from '../cidade/doLugar/pilhaDoChao'
import { alargar, contornoDaMancha, juntarCaixas, malhaEmBranco } from './indice'

/** O começo do número de toda peça que nasce aqui: o pincel só mexe nelas, e nunca no chão do mestre. */
const SEU = CHAO_DA_MAO
/** A grama da gaveta é a que a cidade já tem: onde ela está embaixo, basta tirar o que a cobre. */
const GRAMA = 'grama'
const PARDO = '#8a7a5c'

export interface MaterialDaMao {
  readonly id: string
  readonly nome: string
  readonly cor: string
}
const material = (id: string, nome: string): MaterialDaMao => ({ id, nome, cor: MATERIAIS_DO_CHAO.find((m) => m.textura === id)?.amostra ?? PARDO })
/** À vista na gaveta, nesta ordem. */
export const MATERIAIS_DA_MAO: readonly MaterialDaMao[] = [
  material('terra', 'Terra'), material('terra-batida', 'Terra pisada'), material(GRAMA, 'Grama'), material('areia', 'Areia'), material('calcamento', 'Pedra'), material('cascalho', 'Cascalho'),
]

/** O desenho do gesto: o contorno já certo, o traço do pincel, ou (o quarteirão) só a conta de quem está dentro. */
export interface FormaDoChao {
  readonly mancha: ManchaDoLugar
  readonly contorno?: readonly Ponto[]
  readonly pincel?: { readonly linha: readonly Ponto[]; readonly raio: number }
}
export interface ChaoMexido {
  readonly floor: FloorPiece[]
  /** O pedaço da mancha em que havia chão dele: é onde as plantas voltam quando o chão sai. */
  readonly saiu: ManchaDoLugar
}

interface Seu {
  readonly peca: FloorPiece
  readonly contorno: readonly Ponto[]
  readonly caixa: Caixa
}
/** A peça que ele girou, escondeu ou levou para outro piso já é outra coisa: o pincel não a come. */
function osSeus(floor: readonly FloorPiece[], grade: number): readonly Seu[] {
  return floor.flatMap((peca): readonly Seu[] => {
    if (!peca.id.startsWith(SEU) || peca.shape.kind !== 'poly' || peca.op !== 'add' || peca.hidden === true || (peca.rotation ?? 0) !== 0 || pisoDe(peca) !== 0) return []
    const contorno = peca.shape.points.map(({ x, y }): Ponto => [x / grade, y / grade])
    return [{ peca, contorno, caixa: caixaDosPontos(contorno) }]
  })
}

// ---------------------------------------------------------------- a malha de meia casa

const centro = (M: Malha, q: number): Ponto => [M.x0 + ((q % M.L) + 0.5) / 2, M.y0 + (Math.floor(q / M.L) + 0.5) / 2]
function riscar(M: Malha, { mancha, contorno, pincel }: FormaDoChao, f: (q: number) => void): void {
  if (pincel !== undefined) return varrerLinha(M, pincel.linha.length > 1 ? pincel.linha : [pincel.linha[0], pincel.linha[0]], pincel.raio, f)
  if (contorno !== undefined) return varrerContorno(M, contorno, f)
  for (let q = 0; q < M.m.length; q += 1) if (mancha.dentro(...centro(M, q))) f(q)
}

const CHEIA = 1
/** Menos que isto de meias casas é farelo de um corte, e não chão. */
const FARELO = 4
/** Anda pelas meias casas vizinhas que `serve` aceita, a partir destas. Devolve as alcançadas. */
function alcancar(M: Malha, comeco: readonly number[], serve: (q: number) => boolean, vistas: Uint8Array): readonly number[] {
  const fila = comeco.filter((q) => vistas[q] === 0 && serve(q))
  for (const q of fila) vistas[q] = 1
  for (let k = 0; k < fila.length; k += 1) {
    const q = fila[k]
    const [i, j] = [q % M.L, Math.floor(q / M.L)]
    for (const v of [i > 0 ? q - 1 : -1, i < M.L - 1 ? q + 1 : -1, j > 0 ? q - M.L : -1, j < M.A - 1 ? q + M.L : -1]) {
      if (v < 0 || vistas[v] === 1 || !serve(v)) continue
      vistas[v] = 1
      fila.push(v)
    }
  }
  return fila
}
/** Só estas meias casas, numa malha rente a elas e com uma volta vazia em torno. */
function recortada(M: Malha, celulas: readonly number[]): Malha {
  const colunas = celulas.map((q) => q % M.L)
  const linhas = celulas.map((q) => Math.floor(q / M.L))
  const menor = (v: readonly number[]): number => v.reduce((a, b) => Math.min(a, b), Infinity)
  const maior = (v: readonly number[]): number => v.reduce((a, b) => Math.max(a, b), -Infinity)
  const [i0, j0] = [menor(colunas) - 1, menor(linhas) - 1]
  const [L, A] = [maior(colunas) - i0 + 2, maior(linhas) - j0 + 2]
  const m = new Uint8Array(L * A)
  celulas.forEach((_, k) => { m[(linhas[k] - j0) * L + colunas[k] - i0] = CHEIA })
  return { x0: M.x0 + i0 / 2, y0: M.y0 + j0 / 2, L, A, m }
}

/**
 * Os contornos da malha, um por pedaço. Uma peça de chão é uma volta só, sem buraco: o pedaço que dá a volta em outro chão se parte em dois
 * por cima dele, com um palmo de sobra na emenda, que some porque os dois são do mesmo material.
 */
function contornosDe(M: Malha): readonly (readonly Ponto[])[] {
  const vistas = new Uint8Array(M.m.length)
  const contornos: (readonly Ponto[])[] = []
  for (let q = 0; q < M.m.length; q += 1) {
    if (M.m[q] !== CHEIA || vistas[q] === 1) continue
    const pedaco = alcancar(M, [q], (v) => M.m[v] === CHEIA, vistas)
    if (pedaco.length < FARELO) continue
    const so = recortada(M, pedaco)
    const furo = primeiroFuro(so)
    if (furo === null) {
      const contorno = contornoDaMancha(so)
      if (contorno !== null && contorno.length > 2) contornos.push(contorno)
      continue
    }
    const colunas = furo.map((v) => v % so.L)
    const [de, ate] = [colunas.reduce((a, b) => Math.min(a, b)), colunas.reduce((a, b) => Math.max(a, b))]
    const meio = Math.floor((de + ate) / 2)
    const metade = (fica: (coluna: number) => boolean): Malha => ({ ...so, m: so.m.map((v, k) => (fica(k % so.L) ? v : 0)) })
    contornos.push(...contornosDe(metade((i) => i <= Math.min(ate, meio + 1))), ...contornosDe(metade((i) => i >= Math.max(de, meio - 1))))
  }
  return contornos
}
/** O vazio de dentro, que a volta de fora não alcança. O de farelo se fecha ali mesmo. */
function primeiroFuro(M: Malha): readonly number[] | null {
  const vistas = new Uint8Array(M.m.length)
  const vazia = (q: number): boolean => M.m[q] !== CHEIA
  alcancar(M, [0], vazia, vistas)
  for (let q = 0; q < M.m.length; q += 1) {
    if (!vazia(q) || vistas[q] === 1) continue
    const furo = alcancar(M, [q], vazia, vistas)
    if (furo.length >= FARELO) return furo
    for (const v of furo) M.m[v] = CHEIA
  }
  return null
}

// ---------------------------------------------------------------- as peças

const umDecimo = (v: number): number => Math.round(v * 10) / 10 + 0
const formaDe = (contorno: readonly Ponto[], grade: number): FloorPiece['shape'] => ({ kind: 'poly', points: contorno.map(([x, y]) => ({ x: umDecimo(x * grade), y: umDecimo(y * grade) })) })

/** O número sai do lugar, e não de quantos chãos ele já pôs: ninguém os conta por ele. */
function criarNumeros(floor: readonly FloorPiece[], semente: number): (contorno: readonly Ponto[]) => string {
  const ocupados = new Set(floor.map((p) => p.id))
  return (contorno) => {
    for (let vez = 0; ; vez += 1) {
      const id = `${SEU}${numeroDoTexto(`${semente}|${contorno[0]}|${vez}`).toString(36)}`
      if (ocupados.has(id)) continue
      ocupados.add(id)
      return id
    }
  }
}

/** O que sobra de um chão dele sem as meias casas que `come` aceita. */
function sobra({ contorno, caixa }: Seu, come: (x: number, y: number) => boolean): readonly (readonly Ponto[])[] {
  const M = malhaEmBranco(alargar(caixa, 1))
  varrerContorno(M, contorno, (q) => { if (!come(...centro(M, q))) M.m[q] = CHEIA })
  return contornosDe(M)
}

/** A meia casa em volta: o chão de baixo passa um palmo por baixo da beira do novo, e entre os dois não sobra um fio de grama. */
const EM_VOLTA: readonly Ponto[] = [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]

export type MapaDoChaoDaMao = MapaDaPilha & Pick<MapData, 'floor' | 'cidade'> & Partial<Pick<MapData, 'cavernas'>>

/** O que tapa o chão de baixo neste pedaço do mapa. As ruas não entram: o chão novo fica embaixo delas de qualquer jeito. */
function pilhaDaqui(map: MapaDoChaoDaMao, deBaixo: readonly FloorPiece[], grade: number, caixa: Caixa): Pilha {
  const cavado = cavadoDoPiso(map, 0)
  const daqui = <T extends { readonly caixa: Caixa }>(todos: readonly T[]): readonly T[] => todos.filter((t) => caixasSeTocam(t.caixa, caixa))
  return criarPilha(daqui(tintasDoChao(map, grade)), daqui(pecasDaPilha(deBaixo, grade)), cavado === null ? null : (x, y) => cavado.tem({ x: x * grade, y: y * grade }))
}

/** A mancha nova em cada altura: a inteira embaixo e, onde há caverna, mais um pedaço por cima do piso dela. */
interface Altura {
  readonly malha: Malha
  readonly demao: number
  readonly alto: boolean
}
function porAltura(nova: Malha, pilha: Pilha): readonly Altura[] {
  const emCima = new Uint8Array(nova.m.length)
  let [demaoDeBaixo, demaoDeCima, temEmbaixo] = [0, 0, false]
  nova.m.forEach((v, q) => {
    if (v !== CHEIA) return
    const { alto, demao } = pilha(...centro(nova, q))
    if (alto) [demaoDeCima, emCima[q]] = [Math.max(demaoDeCima, demao), CHEIA]
    else [demaoDeBaixo, temEmbaixo] = [Math.max(demaoDeBaixo, demao), true]
  })
  // Um palmo além da beira do cavado: entre o de cima e o de baixo não sobra um fio do chão da caverna.
  const comUmPalmo = emCima.map((v, q) => (v === CHEIA || (nova.m[q] === CHEIA && [q - 1, q + 1, q - nova.L, q + nova.L].some((k) => emCima[k] === CHEIA)) ? CHEIA : 0))
  return [
    ...(temEmbaixo ? [{ malha: nova, demao: demaoDeBaixo, alto: false }] : []),
    ...(emCima.includes(CHEIA) ? [{ malha: { ...nova, m: comUmPalmo }, demao: demaoDeCima, alto: true }] : []),
  ]
}

/** A rua que cruza um chão que subiu sobe com ele: ele continua passando por baixo dela. */
function comAsRuasPorCima(floor: FloorPiece[], postas: readonly FloorPiece[], grid: number): FloorPiece[] {
  const subiram = postas.flatMap(({ shape, sobreAPintura, naCaverna }) => (sobreAPintura === undefined || shape.kind !== 'poly' ? [] : [{ demao: sobreAPintura, alto: naCaverna === true, contorno: shape.points.map(({ x, y }): Ponto => [x, y]) }])).map((s) => ({ ...s, caixa: caixaDosPontos(s.contorno) }))
  if (subiram.length === 0) return floor
  return floor.map((p) => {
    if (p.shape.kind !== 'corridor' || p.op !== 'add' || p.material === undefined || p.hidden === true || pisoDe(p) !== 0) return p
    const { minX, minY, maxX, maxY } = pieceBounds(p)
    const alto = p.naCaverna === true
    const perto = subiram.filter((s) => s.alto === alto && caixasSeTocam(s.caixa, [minX, minY, maxX, maxY]))
    if (perto.length === 0) return p
    const pontos = amostrasDoTerreno(p, grid)
    const demao = perto.reduce((d, s) => (s.demao > d && pontos.some(({ x, y }) => dentroDoContorno(s.contorno, x, y)) ? s.demao : d), p.sobreAPintura ?? 0)
    return comAltura(p, demao, alto)
  })
}

/** O chão depois do gesto. `qual` nulo = tira. Nada mudou: a mesma lista. */
export function comOChaoDaMao(map: MapaDoChaoDaMao, forma: FormaDoChao, qual: string | null): ChaoMexido {
  const { floor, cidade } = map
  const grade = cidade?.grade ?? map.grid
  const { mancha } = forma
  const daMancha = malhaEmBranco(alargar(mancha.caixa, 1))
  riscar(daMancha, forma, (q) => { daMancha.m[q] = CHEIA })
  const naMancha = (x: number, y: number): boolean => {
    const [i, j] = [Math.floor((x - daMancha.x0) * 2), Math.floor((y - daMancha.y0) * 2)]
    return i >= 0 && j >= 0 && i < daMancha.L && j < daMancha.A && daMancha.m[j * daMancha.L + i] === CHEIA
  }
  const tocados = osSeus(floor, grade).filter(({ contorno, caixa }) => {
    if (!caixasSeTocam(caixa, mancha.caixa)) return false
    let toca = false
    varrerContorno(daMancha, contorno, (q) => { toca ||= daMancha.m[q] === CHEIA })
    return toca
  })
  const saiu: ManchaDoLugar = { caixa: mancha.caixa, dentro: (x, y) => mancha.dentro(x, y) && tocados.some(({ contorno }) => dentroDoContorno(contorno, x, y)) }
  const numero = criarNumeros(floor, cidade?.pronta?.semente ?? 1)
  const cortar = (alvos: readonly Seu[], come: (x: number, y: number) => boolean): ReadonlyMap<string, readonly FloorPiece[]> =>
    new Map(alvos.map((seu) => [seu.peca.id, sobra(seu, come).map((contorno, k): FloorPiece => ({ ...seu.peca, id: k === 0 ? seu.peca.id : numero(contorno), shape: formaDe(contorno, grade) }))]))
  const comCortes = (cortes: ReadonlyMap<string, readonly FloorPiece[]>): FloorPiece[] => (cortes.size === 0 ? floor : floor.flatMap((p) => cortes.get(p.id) ?? [p]))
  if (qual === null) return { floor: comCortes(cortar(tocados, naMancha)), saiu }

  // Onde o chão de baixo já é este, não se põe outro por cima: a peça nova traria a de baixo junto para o alto, por cima de tudo.
  const deBaixo = floor.filter((p) => !p.id.startsWith(SEU) && p.shape.kind !== 'corridor' && pisoDe(p) === 0 && p.hidden !== true)
  const pilha = pilhaDaqui(map, deBaixo, grade, alargar(mancha.caixa, 1))
  const noDeBaixo = criarNoChao(deBaixo, grade, (m) => m === qual || (qual === GRAMA && m.startsWith(GRAMA)))
  // Debaixo de uma pintura ou de uma caverna o chão de baixo não se vê, seja ele qual for: ali o novo tem de nascer.
  const jaE = (x: number, y: number): boolean => noDeBaixo(x, y) && pilha(x, y).tapa === null
  const nova: Malha = { ...daMancha, m: daMancha.m.map((v, q) => (v === CHEIA && !jaE(...centro(daMancha, q)) ? CHEIA : 0)) }
  const [mesmos, outros] = [tocados.filter((s) => s.peca.material === qual), tocados.filter((s) => s.peca.material !== qual)]
  const cortes = cortar(outros, (x, y) => naMancha(x, y) && (jaE(x, y) || EM_VOLTA.every(([dx, dy]) => naMancha(x + dx, y + dy))))
  const ficam = comCortes(cortes)
  if (!nova.m.includes(CHEIA)) return { floor: ficam, saiu }
  const nasce = (contorno: readonly Ponto[]): FloorPiece => ({ id: numero(contorno), shape: formaDe(contorno, grade), op: 'add', modifiers: {}, material: qual, borda: BORDA_PADRAO, soPintura: true })
  const juntadas = new Set<string>()
  const pecas = porAltura(nova, pilha).flatMap(({ malha, demao, alto }): readonly FloorPiece[] => {
    const naAltura = tocados.filter((s) => (s.peca.naCaverna === true) === alto)
    const iguais = naAltura.filter((s) => mesmos.includes(s))
    for (const { peca } of iguais) juntadas.add(peca.id)
    const inteira = forma.contorno !== undefined && iguais.length === 0 && malha.m.every((v, q) => v === daMancha.m[q])
    const contornos = inteira && forma.contorno !== undefined ? [forma.contorno] : contornosDe(juntas(malha, iguais))
    // Por cima também do chão dele de outro material, que fica um palmo debaixo da beira do novo.
    const nivel = naAltura.reduce((n, s) => Math.max(n, s.peca.sobreAPintura ?? 0), demao)
    return contornos.map((contorno, k) => comAltura(k < iguais.length ? { ...iguais[k].peca, shape: formaDe(contorno, grade) } : nasce(contorno), nivel, alto))
  })
  const comAsNovas = comAsRuas(ficam.filter((p) => !juntadas.has(p.id)), { cidade: cidade ?? null, ruasNovas: pecas, ruasTrocadas: [], ruasQueSaem: [] })
  return { floor: comAsRuasPorCima(comAsNovas, pecas, map.grid), saiu }
}
/** A mancha nova e as do mesmo material em que ela encosta, numa malha só. */
function juntas(nova: Malha, mesmos: readonly Seu[]): Malha {
  const M = malhaEmBranco(juntarCaixas([[nova.x0, nova.y0, nova.x0 + nova.L / 2, nova.y0 + nova.A / 2], ...mesmos.map((s) => alargar(s.caixa, 1))]))
  const [di, dj] = [(nova.x0 - M.x0) * 2, (nova.y0 - M.y0) * 2]
  for (let q = 0; q < nova.m.length; q += 1) if (nova.m[q] === CHEIA) M.m[(Math.floor(q / nova.L) + dj) * M.L + (q % nova.L) + di] = CHEIA
  for (const { contorno } of mesmos) varrerContorno(M, contorno, (q) => { M.m[q] = CHEIA })
  return M
}

/** Menos que isto, em casas, não se vê no mapa. */
const MENOR_CHAO = 0.8
export const chaoPequeno = ({ contorno, pincel }: FormaDoChao): boolean => pincel === undefined && contorno !== undefined && areaDoContorno(contorno) < MENOR_CHAO
