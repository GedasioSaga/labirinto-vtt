/**
 * A RUA EM TRECHOS (P30): na cena com bairro, o Caminho que é só pintura vai para a jogadora em pedaços de 8 casas, e só os que têm
 * um ponto que ela conhece. Inteiro, ele desenharia o mapa das ruas da cidade no primeiro passo. O pedaço tem id opaco: nada diz de
 * que rua é, nem que ela continua. O Caminho que limita o chão segue inteiro, como o resto do chão. Pura.
 *
 * A PONTE E O PÍER (P46): o pedaço também acaba onde a obra muda, e leva só o que ele mesmo é. A balsa e o barco que o mestre
 * escolheu são ideia dele: ali não há o que ver, e nenhum pedaço sai.
 */
import type { Ponto } from '../../regras/cidade/contas'
import { lugaresDasLanternas } from '../../regras/cidade/luzes'
import { aMaisNaLargura, linhaPorTipo, pedacosEmCasas } from '../../regras/cidade/mar/linhaPorTipo'
import { seVe } from '../../regras/cidade/mar/obraDaRua'
import type { FloorPiece, MapData, RegionPoint } from '../../types/map'
import type { TipoDaObra, TrechoDaObra } from '../../types/mapa/cidadeDoMar'
import { pieceBounds, pontosDoCorredor, shapeCenter } from '../floorSdf'
import { foraDoChaoLivre } from '../offFloor'
import { douglasPeucker } from '../pontosChave'
import { boxOf, type Box } from './caixas'
import type { OndeConhece } from './ondeConhece'
import { floorPieceForPlayer } from './pincelNoChao'
import { clippedIslandId } from './recorteNaZona'

const CASAS_DO_TRECHO = 8
/** Desvio da curva, em px, que ninguém vê: ponto a menos no fio. */
const TOLERANCIA = 0.5

export type PontoDaRua = { x: number; y: number; width: number }
export interface Trecho {
  readonly peca: FloorPiece
  readonly tipo: TipoDaObra | null
  readonly pontos: readonly PontoDaRua[]
  /** O eixo e as duas beiras. */
  readonly amostras: readonly RegionPoint[]
  readonly caixa: Box | null
}

/**
 * Diz se a peça de chão desta cena sai em trechos. A rua da cidade sai assim também na cena que já não tem bairro: depois do desfazer,
 * a que ela só viu num pedaço ia inteira. `temBairro`: quem já tirou do mapa as casas da camada escondida responde por ele.
 */
export function ruasQueSaemEmTrechos(map: Pick<MapData, 'cidade' | 'offFloor' | 'floor'>, temBairro = map.cidade !== undefined): (peca: FloorPiece) => boolean {
  const livre = foraDoChaoLivre(map)
  return (peca) => (temBairro || peca.rua === true) && peca.op === 'add' && peca.material !== undefined && peca.shape.kind === 'corridor' && peca.hidden !== true && (peca.soPintura === true || livre)
}

/** A curva que a tela desenha, já girada, com um ponto a cada casa no máximo. */
function linhaDaRua(peca: FloorPiece, grid: number): PontoDaRua[] {
  if (peca.shape.kind !== 'corridor') return []
  const giro = ((peca.rotation ?? 0) * Math.PI) / 180
  const centro = shapeCenter(peca.shape)
  const [cos, sin] = [Math.cos(giro), Math.sin(giro)]
  const curva = pontosDoCorredor(peca.shape).map(({ x, y, width }): PontoDaRua => {
    if (giro === 0) return { x, y, width }
    const [dx, dy] = [x - centro.x, y - centro.y]
    return { x: centro.x + dx * cos - dy * sin, y: centro.y + dx * sin + dy * cos, width }
  })
  return curva.flatMap((b, i) => {
    if (i === 0) return [b]
    const a = curva[i - 1]
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / grid))
    return Array.from({ length: n }, (_, k): PontoDaRua => {
      const t = (k + 1) / n
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, width: a.width + (b.width - a.width) * t }
    })
  })
}

const meioPx = (v: number): number => Math.round(v * 2) / 2
const entrePontos = (a: PontoDaRua, b: PontoDaRua, t: number): PontoDaRua => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, width: a.width + (b.width - a.width) * t })
const medir = (pontos: readonly PontoDaRua[]): number => pontos.slice(1).reduce((soma, p, i) => soma + Math.hypot(p.x - pontos[i].x, p.y - pontos[i].y), 0)

function pecaDosPontos(base: FloorPiece, pontos: readonly PontoDaRua[], id: string): FloorPiece {
  // A largura que muda no meio some com o ponto que saiu: aí ficam todos.
  const larguraIgual = pontos.every((p) => Math.abs(p.width - pontos[0].width) < TOLERANCIA)
  const ficam = larguraIgual ? douglasPeucker(pontos, TOLERANCIA).map((i) => pontos[i]) : pontos
  const { rotation: _giroJaFeito, obra: _daRuaInteira, ...semGiro } = base
  return { ...semGiro, id, shape: { kind: 'corridor', points: ficam.map((p) => ({ x: meioPx(p.x), y: meioPx(p.y), width: meioPx(p.width) })) } }
}

export function amostrasDosPontos(pontos: readonly PontoDaRua[]): RegionPoint[] {
  return pontos.flatMap((p, i) => {
    const [a, b] = [pontos[Math.max(0, i - 1)], pontos[Math.min(pontos.length - 1, i + 1)]]
    const comprimento = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const [nx, ny] = [(-(b.y - a.y) / comprimento) * p.width * 0.45, ((b.x - a.x) / comprimento) * p.width * 0.45]
    return [{ x: p.x, y: p.y }, { x: p.x + nx, y: p.y + ny }, { x: p.x - nx, y: p.y - ny }]
  })
}

/** A linha em pedaços de `tamanho` px, emendados ponta com ponta. */
function emPedacos(linha: readonly PontoDaRua[], tamanho: number): PontoDaRua[][] {
  const pedacos: PontoDaRua[][] = []
  let atual: PontoDaRua[] = linha.slice(0, 1)
  let andado = 0
  for (let i = 1; i < linha.length; i += 1) {
    andado += Math.hypot(linha[i].x - linha[i - 1].x, linha[i].y - linha[i - 1].y)
    atual.push(linha[i])
    if (andado < tamanho || i === linha.length - 1) continue
    pedacos.push(atual)
    atual = [linha[i]]
    andado = 0
  }
  if (atual.length > 1) pedacos.push(atual)
  return pedacos
}

type Lanternas = NonNullable<NonNullable<FloorPiece['obra']>['lanternas']>

/** As lanternas da rua, medidas na linha inteira: o pedaço que ela recebe leva as dele no lugar em que o mestre as vê. */
function lanternasDaRua({ obra }: FloorPiece, linha: readonly PontoDaRua[], grid: number): Lanternas {
  if (obra === undefined || linha.length < 2) return []
  const largura = Math.max(...linha.map((p) => p.width)) / grid
  return pedacosEmCasas(linha.map((p): Ponto => [p.x / grid, p.y / grid]), obra.trechos, grid)
    .flatMap(({ tipo, linha: pedaco }) => (tipo === null ? [] : lugaresDasLanternas(tipo, pedaco, largura + aMaisNaLargura(tipo))))
    .map(([x, y]) => [meioPx(x * grid), meioPx(y * grid)] as const) // as const: o lugar como par
}

const maisPerto = (pontos: readonly PontoDaRua[], [x, y]: Lanternas[number]): PontoDaRua => pontos.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a))

function pecaDoTrecho(base: FloorPiece, obra: FloorPiece['obra'], tipo: TipoDaObra | null, pontos: readonly PontoDaRua[], id: string, lanternas: Lanternas = []): FloorPiece {
  const nua = pecaDosPontos(base, pontos, id)
  return tipo === null ? nua : { ...nua, obra: { trechos: [[tipo, 0, Math.ceil(medir(pontos))]], ...(obra?.mar === undefined ? {} : { mar: obra.mar }), lanternas } }
}

/** Um pedaço do trecho, com a mesma cara e id próprio: o que ela viu dele (`ruasLembradas.ts`). */
export const parteDoTrecho = ({ peca, tipo, pontos: todos }: Trecho, pontos: readonly PontoDaRua[], id: string): FloorPiece =>
  pecaDoTrecho(peca, peca.obra, tipo, pontos, id, peca.obra?.lanternas?.filter((l) => pontos.includes(maisPerto(todos, l))))

const deCadaRua = new WeakMap<FloorPiece, { readonly grid: number; readonly trechos: readonly Trecho[] }>()

export function trechosDaRua(peca: FloorPiece, grid: number): readonly Trecho[] {
  const antes = deCadaRua.get(peca)
  if (antes !== undefined && antes.grid === grid) return antes.trechos
  const linha = linhaDaRua(peca, grid)
  const { obra } = peca
  const partes: readonly { readonly tipo: TipoDaObra | null; readonly pontos: PontoDaRua[] }[] = obra === undefined ? [{ tipo: null, pontos: linha }] : linhaPorTipo(linha, obra.trechos, entrePontos)
  const pedacos = partes.flatMap(({ tipo, pontos }) => (tipo !== null && !seVe(tipo) ? [] : emPedacos(pontos, CASAS_DO_TRECHO * grid).map((pedaco) => ({ tipo, pontos: pedaco }))))
  const base = floorPieceForPlayer(peca)
  // Cada lanterna é de um pedaço só, o que passa mais perto dela.
  const deQual = new Map<PontoDaRua, number>()
  pedacos.forEach(({ pontos }, i) => pontos.forEach((p) => deQual.set(p, i)))
  const lanternas = lanternasDaRua(peca, linha, grid).map((l) => ({ l, i: deQual.get(maisPerto([...deQual.keys()], l)) }))
  const trechos = pedacos.map(({ tipo, pontos }, i): Trecho => {
    const amostras = amostrasDosPontos(pontos)
    return { peca: pecaDoTrecho(base, obra, tipo, pontos, clippedIslandId(`${peca.id}|trecho`, i + 1), lanternas.flatMap(({ l, i: dono }) => (dono === i ? [l] : []))), tipo, pontos, amostras, caixa: boxOf(amostras) }
  })
  deCadaRua.set(peca, { grid, trechos })
  return trechos
}

const caixas = new WeakMap<FloorPiece, Box>()
/** A caixa da rua, guardada por ela: a cidade grande pergunta por todas a cada passo. */
function caixaDaRua(peca: FloorPiece): Box {
  const pronta = caixas.get(peca)
  if (pronta !== undefined) return pronta
  const caixa = pieceBounds(peca)
  caixas.set(peca, caixa)
  return caixa
}

/** As ruas que ela com certeza não conhece: fora da lembrança e longe de tudo o que viu. `candidata`: a que sai em trechos. */
export function ruasLongeDoConhecido(floor: readonly FloorPiece[], candidata: (peca: FloorPiece) => boolean, onde: OndeConhece | undefined): ReadonlySet<FloorPiece> {
  if (onde === undefined) return new Set()
  return new Set(floor.filter((f) => candidata(f) && !onde(caixaDaRua(f))))
}

/** Os pedaços da rua com algum ponto que ela conhece. O mesmo pedaço volta no MESMO objeto. `talvez`: `false` é certeza de que a caixa não tem nenhum. */
export const trechosConhecidos = (peca: FloorPiece, grid: number, conhece: (p: RegionPoint) => boolean, talvez: OndeConhece = () => true): FloorPiece[] =>
  trechosDaRua(peca, grid).flatMap((t) => (t.caixa !== null && talvez(t.caixa) && t.amostras.some(conhece) ? [t.peca] : []))

/** A obra do pedaço que vai de `de` a `ate` px da linha inteira. */
const comAObra = (cortada: FloorPiece, { obra }: FloorPiece, de: number, ate: number): FloorPiece =>
  obra === undefined
    ? cortada
    : { ...cortada, obra: { ...obra, trechos: obra.trechos.flatMap(([tipo, a, b]): TrechoDaObra[] => (Math.min(b, ate) > Math.max(a, de) ? [[tipo, Math.max(a, de) - de, Math.min(b, ate) - de]] : [])) } }

/** Quantas vezes o passo é partido ao meio até a beira do lugar. */
const VEZES = 16
/** Entre um ponto de fora e um de dentro: até onde a rua ainda está do lado de fora. */
function ateABeira(fora: PontoDaRua, dentro: PontoDaRua, escondido: (p: RegionPoint) => boolean): PontoDaRua {
  let [a, b] = [0, 1]
  for (let i = 0; i < VEZES; i += 1) {
    const meio = (a + b) / 2
    if (escondido(entrePontos(fora, dentro, meio))) b = meio
    else a = meio
  }
  return entrePontos(fora, dentro, a)
}

/**
 * A rua num lugar fechado para ela: a que acaba nele para na entrada, com o id que tem, porque outro contaria que ali houve corte; a que só
 * passa por ele segue inteira, a mesma peça. `null` = nada dela fica do lado de fora.
 */
export function ruaSemAsPontas(peca: FloorPiece, grid: number, escondido: (p: RegionPoint) => boolean): FloorPiece | null {
  const linha = linhaDaRua(peca, grid)
  const de = linha.findIndex((p) => !escondido(p))
  if (de < 0) return linha.length === 0 ? peca : null
  let ate = linha.length - 1
  while (escondido(linha[ate])) ate -= 1
  if (de === 0 && ate === linha.length - 1) return peca
  const pontos = [
    ...(de === 0 ? [] : [ateABeira(linha[de], linha[de - 1], escondido)]),
    ...linha.slice(de, ate + 1),
    ...(ate === linha.length - 1 ? [] : [ateABeira(linha[ate], linha[ate + 1], escondido)]),
  ]
  const comeca = de === 0 ? 0 : medir(linha.slice(0, de + 1)) - medir(pontos.slice(0, 2))
  return comAObra(pecaDosPontos(peca, pontos, peca.id), peca, comeca, comeca + medir(pontos))
}

/** Com o pincel de revelar: cada pedaço à mostra é uma rua, e nenhum passa pelo que segue escondido. */
export function ruaForaDo(peca: FloorPiece, grid: number, escondido: (p: RegionPoint) => boolean): FloorPiece[] {
  const pedacos: { de: number; ate: number; readonly pontos: PontoDaRua[] }[] = [{ de: 0, ate: 0, pontos: [] }]
  let [andado, antes]: [number, PontoDaRua | null] = [0, null]
  for (const p of linhaDaRua(peca, grid)) {
    if (antes !== null) andado += Math.hypot(p.x - antes.x, p.y - antes.y)
    antes = p
    const atual = pedacos[pedacos.length - 1]
    if (escondido(p)) {
      if (atual.pontos.length > 0) pedacos.push({ de: 0, ate: 0, pontos: [] })
      continue
    }
    if (atual.pontos.length === 0) atual.de = andado
    atual.ate = andado
    atual.pontos.push(p)
  }
  return pedacos.filter((p) => p.pontos.length > 1).map(({ pontos, de, ate }, i) => comAObra(pecaDosPontos(peca, pontos, clippedIslandId(`${peca.id}|fora`, i + 1)), peca, de, ate))
}

/** As peças de `floor` que saíram em `enviadas`: pelo id delas ou por algum trecho. A lembrança guarda a peça, nunca o pedaço. */
export function pecasQueSairam(map: Pick<MapData, 'cidade' | 'offFloor' | 'floor' | 'grid'>, enviadas: readonly { readonly id: string }[]): FloorPiece[] {
  const ids = new Set(enviadas.map((f) => f.id))
  const emTrechos = ruasQueSaemEmTrechos(map)
  return map.floor.filter((f) => ids.has(f.id) || (emTrechos(f) && trechosDaRua(f, map.grid).some((t) => ids.has(t.peca.id))))
}
