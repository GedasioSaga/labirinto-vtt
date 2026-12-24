/**
 * AS FORMAS que as bordas vivas medem (22/12/2026, itens 6 e 7): traço grosso (rio, pincelada, caminho) e contorno fechado
 * (lago, balde, cômodo). Tudo em px de mundo, com a mesma pergunta: quantos px faltam até a beira (negativo = dentro).
 *
 * `medirPerto` corta a forma à vizinhança de um bloco antes da conta: um rio de quinhentos pontos vira os dois ou três
 * trechos que passam ali. Pura.
 */
import { dentroDoContorno } from '../../lib/agua/forma'
import { perguntarDentroDoContorno } from '../../lib/contornoEmFaixas'

export interface CaixaDaForma {
  readonly minX: number
  readonly minY: number
  readonly maxX: number
  readonly maxY: number
}

export interface Forma {
  /** Os pontos em linha: x, y, x, y... */
  readonly xy: readonly number[]
  /** Meia largura do traço; 0 no contorno. */
  readonly meia: number
  readonly fechada: boolean
  readonly caixa: CaixaDaForma
}

/** Px até a beira de alguma coisa; negativo = dentro dela. */
export type Medida = (x: number, y: number) => number

/** A forma não chega perto da caixa. */
export const SEM_NADA_PERTO: Medida = () => Infinity
const BEM_DENTRO: Medida = () => -Infinity

function caixaDe(xy: readonly number[], folga: number): CaixaDaForma | null {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (let i = 0; i + 1 < xy.length; i += 2) {
    if (!Number.isFinite(xy[i]) || !Number.isFinite(xy[i + 1])) return null
    minX = Math.min(minX, xy[i])
    minY = Math.min(minY, xy[i + 1])
    maxX = Math.max(maxX, xy[i])
    maxY = Math.max(maxY, xy[i + 1])
  }
  return xy.length < 2 ? null : { minX: minX - folga, minY: minY - folga, maxX: maxX + folga, maxY: maxY + folga }
}

export function emLinha(pontos: readonly { readonly x: number; readonly y: number }[]): number[] {
  return pontos.flatMap((p) => [p.x, p.y])
}

/** Um traço de `meia` px para cada lado; um ponto só é um disco. `null` = sem ponto, ou ponto torto. */
export function formaDoTraco(xy: readonly number[], meia: number): Forma | null {
  const caixa = caixaDe(xy, meia)
  return caixa === null || !(meia > 0) ? null : { xy, meia, fechada: false, caixa }
}

export function formaDoContorno(xy: readonly number[]): Forma | null {
  const caixa = xy.length < 6 ? null : caixaDe(xy, 0)
  return caixa === null ? null : { xy, meia: 0, fechada: true, caixa }
}

export function caixasSeTocam(a: CaixaDaForma, b: CaixaDaForma, folga: number): boolean {
  return a.minX - folga <= b.maxX && b.minX - folga <= a.maxX && a.minY - folga <= b.maxY && b.minY - folga <= a.maxY
}

/** O quadrado da distância do ponto ao trecho (x1, y1)-(x2, y2): a raiz fica para o fim, no trecho que ganhou. */
export function distanciaAoTrecho2(x: number, y: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1
  const dy = y2 - y1
  const l2 = dx * dx + dy * dy
  const t = l2 > 0 ? Math.min(1, Math.max(0, ((x - x1) * dx + (y - y1) * dy) / l2)) : 0
  const ex = x - x1 - dx * t
  const ey = y - y1 - dy * t
  return ex * ex + ey * ey
}

/**
 * A mesma medida, sem refazer a conta de quem está longe: a distância muda no máximo `inclinacao` por px andado, então
 * depois de um ponto longe os vizinhos dele também estão. Exata até `limite` px da beira; além, só o lado é certo.
 */
export function comSalto(medida: Medida, limite: number, inclinacao = 1): Medida {
  let ux = NaN
  let uy = NaN
  let ultima = 0
  return (x, y) => {
    const folga = Math.abs(ultima) - inclinacao * Math.sqrt((x - ux) ** 2 + (y - uy) ** 2)
    if (folga > limite) return Math.sign(ultima) * folga
    ultima = medida(x, y)
    ux = x
    uy = y
    return ultima
  }
}

/** A medida é a mesma em todo lugar: a forma não tem beira nenhuma perto da caixa. */
export function semBeiraPerto(medida: Medida): boolean {
  return medida === SEM_NADA_PERTO || medida === BEM_DENTRO
}

/** O que se prepara uma vez por forma, e serve a todos os blocos do mapa. */
interface Preparo {
  /** A caixa de cada `TRECHOS_NO_PEDACO` trechos seguidos: minX, minY, maxX, maxY. */
  readonly pedacos: readonly number[]
  dentro: ((x: number, y: number) => boolean) | null
}

const TRECHOS_NO_PEDACO = 32
const preparos = new WeakMap<Forma, Preparo>()

function caixasDosTrechos(xy: readonly number[], quantos: number): number[] {
  const n = xy.length / 2
  const caixas: number[] = []
  for (let de = 0; de < quantos; de += TRECHOS_NO_PEDACO) {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
    // O último trecho do pedaço acaba no primeiro ponto do seguinte.
    for (let i = de; i <= Math.min(de + TRECHOS_NO_PEDACO, quantos); i += 1) {
      const k = (i % n) * 2
      x0 = Math.min(x0, xy[k])
      y0 = Math.min(y0, xy[k + 1])
      x1 = Math.max(x1, xy[k])
      y1 = Math.max(y1, xy[k + 1])
    }
    caixas.push(x0, y0, x1, y1)
  }
  return caixas
}

function preparoDe(forma: Forma, quantos: number): Preparo {
  const pronto = preparos.get(forma)
  if (pronto !== undefined) return pronto
  const novo: Preparo = { pedacos: caixasDosTrechos(forma.xy, quantos), dentro: null }
  preparos.set(forma, novo)
  return novo
}

/** Trechos seguidos que dividem uma caixa. */
const TRECHOS_NO_GRUPO = 8
/** O arredondamento da conta da caixa não pode descartar o trecho que ganharia por um fio. */
const SOBRA_DO_ARREDONDAMENTO = 1 + 1e-9

/** O quadrado da distância ao trecho mais perto. O grupo cuja caixa já está mais longe que o melhor achado sai inteiro. */
function distancia2AosTrechos(trechos: readonly number[]): Medida {
  const passo = TRECHOS_NO_GRUPO * 4
  const caixas: number[] = []
  for (let g = 0; g < trechos.length; g += passo) {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
    for (let i = g; i < Math.min(g + passo, trechos.length); i += 2) {
      x0 = Math.min(x0, trechos[i])
      y0 = Math.min(y0, trechos[i + 1])
      x1 = Math.max(x1, trechos[i])
      y1 = Math.max(y1, trechos[i + 1])
    }
    caixas.push(x0, y0, x1, y1)
  }
  /** O melhor do grupo, ou `ate2` se nenhum trecho dele está mais perto que isso. */
  const noGrupo = (grupo: number, x: number, y: number, ate2: number): number => {
    let d2 = ate2
    for (let i = grupo * passo; i < Math.min((grupo + 1) * passo, trechos.length); i += 4) d2 = Math.min(d2, distanciaAoTrecho2(x, y, trechos[i], trechos[i + 1], trechos[i + 2], trechos[i + 3]))
    return d2
  }
  // O grupo que ganhou da última vez vai na frente: o ponto seguinte costuma ser vizinho, e quase todo o resto sai pela caixa.
  let doUltimo = 0
  return (x, y) => {
    const primeiro = doUltimo
    let d2 = noGrupo(primeiro, x, y, Infinity)
    for (let grupo = 0; grupo * 4 < caixas.length; grupo += 1) {
      if (grupo === primeiro) continue
      const c = grupo * 4
      const dx = Math.max(0, caixas[c] - x, x - caixas[c + 2])
      const dy = Math.max(0, caixas[c + 1] - y, y - caixas[c + 3])
      if (dx * dx + dy * dy > d2 * SOBRA_DO_ARREDONDAMENTO) continue
      const novo = noGrupo(grupo, x, y, d2)
      if (novo < d2) doUltimo = grupo
      d2 = novo
    }
    return d2
  }
}

/**
 * A medida da forma para quem pergunta de dentro de `caixa`. Exata até `alcance` px da beira; mais longe, só o lado é certo
 * (Infinity de fora, -Infinity de dentro).
 */
export function medirPerto(forma: Forma, caixa: CaixaDaForma, alcance: number): Medida {
  if (!caixasSeTocam(forma.caixa, caixa, alcance)) return SEM_NADA_PERTO
  const { xy, meia, fechada } = forma
  const folga = alcance + meia
  const trechos: number[] = []
  const n = xy.length / 2
  // No traço de um ponto só, o trecho dele com ele mesmo é o disco.
  const quantos = fechada ? n : Math.max(1, n - 1)
  const preparo = preparoDe(forma, quantos)
  for (let i = 0; i < quantos; i += 1) {
    if (i % TRECHOS_NO_PEDACO === 0) {
      const p = (i / TRECHOS_NO_PEDACO) * 4
      const [x0, y0, x1, y1] = [preparo.pedacos[p], preparo.pedacos[p + 1], preparo.pedacos[p + 2], preparo.pedacos[p + 3]]
      if (x1 < caixa.minX - folga || x0 > caixa.maxX + folga || y1 < caixa.minY - folga || y0 > caixa.maxY + folga) {
        i += TRECHOS_NO_PEDACO - 1
        continue
      }
    }
    const j = fechada ? (i + 1) % n : Math.min(i + 1, n - 1)
    const [x1, y1, x2, y2] = [xy[i * 2], xy[i * 2 + 1], xy[j * 2], xy[j * 2 + 1]]
    if (Math.max(x1, x2) < caixa.minX - folga || Math.min(x1, x2) > caixa.maxX + folga) continue
    if (Math.max(y1, y2) < caixa.minY - folga || Math.min(y1, y2) > caixa.maxY + folga) continue
    trechos.push(x1, y1, x2, y2)
  }
  if (trechos.length === 0) {
    if (!fechada) return SEM_NADA_PERTO
    // Nenhuma beira por perto: a caixa inteira está do mesmo lado.
    return dentroDoContorno(xy, (caixa.minX + caixa.maxX) / 2, (caixa.minY + caixa.maxY) / 2) ? BEM_DENTRO : SEM_NADA_PERTO
  }
  const distancia2 = distancia2AosTrechos(trechos)
  if (!fechada) return comSalto((x, y) => Math.sqrt(distancia2(x, y)) - meia, alcance)
  const dentro = (preparo.dentro ??= perguntarDentroDoContorno(xy))
  return comSalto((x, y) => {
    const d = Math.sqrt(distancia2(x, y))
    return dentro(x, y) ? -d : d
  }, alcance)
}
