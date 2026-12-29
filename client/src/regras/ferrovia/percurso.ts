/**
 * O PERCURSO DO TREM (28/12/2026): as linhas emendadas pelas pontas viram uma linha só, medida do começo ao fim, e o trem anda nela sem
 * saber de quem é cada pedaço. No desvio e no cruzamento ele segue reto. É conta, nunca dado gravado. Pura.
 */
import type { Trilho } from '../../types/mapa/ferrovia'
import type { LinhaComTrem } from '../../types/mapa/trens'
import { linhaDoTrilho, lugarNaLinha, posDoS, sDaPos, type LinhaDoTrilho, type LugarNaLinha } from './linha'
import { malhaDosTrilhos, type PontaDaLinha } from './malha'

/** Uma linha do percurso, em px ao longo dele. */
export interface PedacoDoPercurso {
  id: string
  de: number
  ate: number
  /** O percurso passa por ela no contrário do sentido de ida. */
  invertido: boolean
}

export type FaixaDoPercurso = readonly [number, number]

export interface Percurso {
  linha: LinhaDoTrilho
  pedacos: readonly PedacoDoPercurso[]
  /** Onde há morro por cima, em px ao longo do percurso: quem está ali em pé não está no trilho nem no vagão. */
  tunel: readonly FaixaDoPercurso[]
  /** Onde as jogadoras não veem o trem: os túneis e as linhas ocultas. Sem linha oculta, a mesma lista de `tunel`. */
  escondido: readonly FaixaDoPercurso[]
  /** O das linhas dele: só se emendam as do mesmo tipo e da mesma bitola. */
  tipo: LinhaComTrem
  bitola: number
  piso: number
}

/** Emenda mais torta que isto não é caminho: o trem dobraria no lugar. */
const QUINA_MAXIMA = Math.PI / 3

interface Vizinho {
  id: string
  ponta: PontaDaLinha
}

const chaveDaPonta = (id: string, ponta: PontaDaLinha): string => `${id}|${ponta}`
const outraPonta = (ponta: PontaDaLinha): PontaDaLinha => (ponta === 'comeco' ? 'fim' : 'comeco')

/** Para onde se sai da linha por esta ponta, em radianos. */
function rumoDeSaida(linha: LinhaDoTrilho, ponta: PontaDaLinha): number {
  return ponta === 'fim' ? lugarNaLinha(linha, linha.total).ang : lugarNaLinha(linha, 0).ang + Math.PI
}

/** Cada ponta com a sua parceira. Três linhas na mesma ponta: valem as duas que seguem mais retas. */
function parceiras(trilhos: readonly Trilho[], grid: number): Map<string, Vizinho> {
  const porId = new Map(trilhos.map((t) => [t.id, linhaDoTrilho(t, grid)]))
  const candidatas = malhaDosTrilhos(trilhos, grid).emendas.flatMap(({ a, b }) => {
    const [la, lb] = [porId.get(a.id), porId.get(b.id)]
    if (la === undefined || lb === undefined) return []
    const quina = Math.PI - Math.acos(Math.min(1, Math.max(-1, Math.cos(rumoDeSaida(la, a.ponta) - rumoDeSaida(lb, b.ponta)))))
    return quina > QUINA_MAXIMA ? [] : [{ a, b, quina }]
  })
  const ligadas = new Map<string, Vizinho>()
  for (const { a, b } of candidatas.sort((x, y) => x.quina - y.quina)) {
    const [ka, kb] = [chaveDaPonta(a.id, a.ponta), chaveDaPonta(b.id, b.ponta)]
    if (ka === kb || ligadas.has(ka) || ligadas.has(kb)) continue
    ligadas.set(ka, b)
    ligadas.set(kb, a)
  }
  return ligadas
}

interface Passo {
  trilho: Trilho
  invertido: boolean
}

/** As linhas na ordem do percurso, com a que foi pedida no seu sentido de ida, e se ele fecha uma volta. */
function corrente(trilhos: readonly Trilho[], inicial: Trilho, grid: number): { passos: Passo[]; fechada: boolean } {
  const ligadas = parceiras(trilhos, grid)
  const porId = new Map(trilhos.map((t) => [t.id, t]))
  const passos: Passo[] = [{ trilho: inicial, invertido: false }]
  const usadas = new Set([inicial.id])
  const seguir = (ponta: PontaDaLinha, por: (passo: Passo) => void): boolean => {
    let daqui: Vizinho = { id: inicial.id, ponta }
    for (;;) {
      const la = ligadas.get(chaveDaPonta(daqui.id, daqui.ponta))
      const trilho = la === undefined ? undefined : porId.get(la.id)
      if (la === undefined || trilho === undefined) return false
      if (usadas.has(la.id)) return true
      usadas.add(la.id)
      // Entra pela ponta `la.ponta`: quem segue para a frente e entra pelo fim vai no contrário dela.
      por({ trilho, invertido: (la.ponta === 'fim') === (ponta === 'fim') })
      daqui = { id: la.id, ponta: outraPonta(la.ponta) }
    }
  }
  const fechada = seguir('fim', (p) => passos.push(p))
  if (!fechada) seguir('comeco', (p) => passos.unshift(p))
  return { passos, fechada }
}

function juntar({ passos, fechada }: { passos: Passo[]; fechada: boolean }, tipo: LinhaComTrem, grid: number): Percurso {
  const { bitola, piso = 0 } = passos[0].trilho
  const tunel: FaixaDoPercurso[] = []
  const ocultas: FaixaDoPercurso[] = []
  const esconder = (trilho: Trilho, linha: LinhaDoTrilho, noPercurso: (s: number) => number): void => {
    const faixa = (a: number, b: number): FaixaDoPercurso => [Math.min(noPercurso(a), noPercurso(b)), Math.max(noPercurso(a), noPercurso(b))]
    if (trilho.secret === true) ocultas.push(faixa(0, linha.total))
    for (const { jeito, de, ate } of trilho.trechos ?? []) if (jeito === 'tunel') tunel.push(faixa(sDaPos(linha, de), sDaPos(linha, ate)))
  }
  const faixas = (): Pick<Percurso, 'tunel' | 'escondido'> => ({ tunel, escondido: ocultas.length === 0 ? tunel : [...tunel, ...ocultas] })
  const primeira = linhaDoTrilho(passos[0].trilho, grid)
  if (passos.length === 1 && (primeira.fechada || !fechada)) {
    esconder(passos[0].trilho, primeira, (s) => s)
    return { linha: primeira, pedacos: [{ id: passos[0].trilho.id, de: 0, ate: primeira.total, invertido: false }], ...faixas(), tipo, bitola, piso }
  }
  const xy: number[] = []
  const s: number[] = []
  const ang: number[] = []
  const pedacos: PedacoDoPercurso[] = []
  const vaoAte = (x: number, y: number): number => (s.length === 0 ? 0 : s[s.length - 1] + Math.hypot(x - xy[xy.length - 2], y - xy[xy.length - 1]))
  for (const { trilho, invertido } of passos) {
    const linha = linhaDoTrilho(trilho, grid)
    const n = linha.s.length
    const [x0, y0] = invertido ? [linha.xy[n * 2 - 2], linha.xy[n * 2 - 1]] : [linha.xy[0], linha.xy[1]]
    const de = vaoAte(x0, y0)
    for (let k = 0; k < n; k += 1) {
      const i = invertido ? n - 1 - k : k
      const aqui = de + (invertido ? linha.total - linha.s[i] : linha.s[i])
      // A ponta colada na anterior é o mesmo lugar: duas amostras com a mesma distância não têm trecho entre elas.
      if (s.length > 0 && aqui - s[s.length - 1] < 1e-6) continue
      xy.push(linha.xy[i * 2], linha.xy[i * 2 + 1])
      s.push(aqui)
      ang.push(linha.ang[i] + (invertido ? Math.PI : 0))
    }
    pedacos.push({ id: trilho.id, de, ate: de + linha.total, invertido })
    esconder(trilho, linha, (v) => de + (invertido ? linha.total - v : v))
  }
  if (fechada) {
    const volta = vaoAte(xy[0], xy[1])
    if (volta - s[s.length - 1] >= 1e-6) {
      s.push(volta)
      xy.push(xy[0], xy[1])
      ang.push(ang[0])
    }
  }
  const total = s[s.length - 1] ?? 0
  // A régua do percurso é a própria distância: `pos` só fala de uma linha.
  return { linha: { xy, s, ang, pos: s, total, fechada, fim: total }, pedacos, ...faixas(), tipo, bitola, piso }
}

/** O mesmo percurso para todas as linhas dele, enquanto a lista de linhas for a mesma. */
const guardados = new WeakMap<readonly Trilho[], { grid: number; porId: Map<string, Percurso> }>()

/** O caminho que passa por esta linha; `null` = linha que não existe, sem trecho nenhum ou de mina. O de um trem é `caminhoDoTrem` (`fila.ts`). */
export function percursoDoTrem(trilhos: readonly Trilho[] | undefined, idDaLinha: string, grid: number): Percurso | null {
  if (trilhos === undefined) return null
  let guarda = guardados.get(trilhos)
  if (guarda === undefined || guarda.grid !== grid) {
    guarda = { grid, porId: new Map() }
    guardados.set(trilhos, guarda)
  }
  const antes = guarda.porId.get(idDaLinha)
  if (antes !== undefined) return antes
  const trilho = trilhos.find((t) => t.id === idDaLinha)
  if (trilho === undefined || trilho.tipo === 'mina' || linhaDoTrilho(trilho, grid).total <= 0) return null
  const percurso = juntar(corrente(trilhos, trilho, grid), trilho.tipo, grid)
  for (const { id } of percurso.pedacos) guarda.porId.set(id, percurso)
  return percurso
}

/** Onde, ao longo do percurso, fica este lugar de uma linha dele; e para que lado o sentido de ida dela aponta. */
export function noPercurso(percurso: Percurso, trilhos: readonly Trilho[], onde: { trilho: string; pos: number; sentido: 1 | -1 }, grid: number): { s: number; rumo: 1 | -1 } | null {
  const pedaco = percurso.pedacos.find((p) => p.id === onde.trilho)
  const trilho = trilhos.find((t) => t.id === onde.trilho)
  if (pedaco === undefined || trilho === undefined) return null
  const dentro = sDaPos(linhaDoTrilho(trilho, grid), onde.pos)
  const vira = pedaco.invertido ? -1 : 1
  return { s: pedaco.invertido ? pedaco.ate - dentro : pedaco.de + dentro, rumo: onde.sentido * vira === 1 ? 1 : -1 }
}

/** O caminho de volta: a linha e o lugar dela em que esta distância cai. */
export function daquiDoPercurso(percurso: Percurso, trilhos: readonly Trilho[], s: number, rumo: 1 | -1, grid: number): { trilho: string; pos: number; sentido: 1 | -1 } | null {
  const { linha, pedacos } = percurso
  const aqui = linha.fechada && linha.total > 0 ? ((s % linha.total) + linha.total) % linha.total : Math.min(linha.total, Math.max(0, s))
  const pedaco = pedacos.find((p) => aqui <= p.ate) ?? pedacos[pedacos.length - 1]
  const trilho = pedaco === undefined ? undefined : trilhos.find((t) => t.id === pedaco.id)
  if (pedaco === undefined || trilho === undefined) return null
  const pos = posDoS(linhaDoTrilho(trilho, grid), pedaco.invertido ? pedaco.ate - aqui : aqui - pedaco.de)
  return { trilho: pedaco.id, pos, sentido: rumo * (pedaco.invertido ? -1 : 1) === 1 ? 1 : -1 }
}

/** O lugar a esta distância; além da ponta da linha aberta, a reta continua: a linha encurtada não amontoa os vagões. */
export function lugarNoPercurso({ linha }: Percurso, s: number): LugarNaLinha {
  const { x, y, ang } = lugarNaLinha(linha, s)
  const sobra = linha.fechada ? 0 : s < 0 ? s : s > linha.total ? s - linha.total : 0
  return sobra === 0 ? { x, y, ang } : { x: x + Math.cos(ang) * sobra, y: y + Math.sin(ang) * sobra, ang }
}
