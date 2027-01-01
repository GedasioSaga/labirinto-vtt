/**
 * O ÍNDICE: "quem está perto daqui", com a saída de quem mudou. O `Blocos` da cidade só cresce; aqui um gesto tira uma casa e
 * põe outra, mil vezes, e refazer o índice inteiro a cada vez seria o gesto todo. Mais as contas de mancha e de contorno.
 */
import { areaDoContorno, caixaDosPontos, comprimento, curto, dentroDoContorno, distanciaAoTrecho, distanciaDoRetangulo, enxugar, varrerContorno, varrerLinha, type Caixa, type Malha, type Ponto } from '../cidade/contas'
import type { Terreno } from './tipos'

interface Ficha<T> {
  readonly coisa: T
  vez: number
}

export class Indice<T, D extends string | number = number> {
  private readonly blocos = new Map<number, Ficha<T>[]>()
  private readonly donos = new Map<D, [bloco: number, ficha: Ficha<T>][]>()
  private readonly lado: number
  /** O número da pergunta: quem já entrou na resposta desta vez não entra de novo. */
  private vez = 0

  constructor(lado = 12) {
    this.lado = lado
  }

  get vazio(): boolean {
    return this.donos.size === 0
  }

  /** `dono` pode pôr várias coisas; `tirar(dono)` leva todas. */
  por(dono: D, caixa: Caixa, coisa: T): void {
    const l = this.lado
    const minhas = this.donos.get(dono) ?? []
    const ficha: Ficha<T> = { coisa, vez: 0 }
    for (let i = Math.floor(caixa[0] / l); i <= Math.floor(caixa[2] / l); i += 1) {
      for (let j = Math.floor(caixa[1] / l); j <= Math.floor(caixa[3] / l); j += 1) {
        const k = i * 4096 + j
        const lista = this.blocos.get(k)
        if (lista !== undefined) lista.push(ficha)
        else this.blocos.set(k, [ficha])
        minhas.push([k, ficha])
      }
    }
    this.donos.set(dono, minhas)
  }

  tirar(dono: D): void {
    const minhas = this.donos.get(dono)
    if (minhas === undefined) return
    this.donos.delete(dono)
    for (const [k, ficha] of minhas) {
      const lista = this.blocos.get(k)
      const q = lista === undefined ? -1 : lista.indexOf(ficha)
      if (lista === undefined || q < 0) continue
      lista[q] = lista[lista.length - 1]
      lista.pop()
      if (lista.length === 0) this.blocos.delete(k)
    }
  }

  perto(caixa: Caixa): T[] {
    const l = this.lado
    this.vez += 1
    const achados: T[] = []
    for (let i = Math.floor(caixa[0] / l); i <= Math.floor(caixa[2] / l); i += 1) {
      for (let j = Math.floor(caixa[1] / l); j <= Math.floor(caixa[3] / l); j += 1) {
        const lista = this.blocos.get(i * 4096 + j)
        if (lista === undefined) continue
        for (const ficha of lista) {
          if (ficha.vez === this.vez) continue
          ficha.vez = this.vez
          achados.push(ficha.coisa)
        }
      }
    }
    return achados
  }
}

export const alargar = ([a, b, c, d]: Caixa, f: number): Caixa => [a - f, b - f, c + f, d + f]
export const juntarCaixas = (caixas: readonly Caixa[]): Caixa =>
  caixas.reduce<Caixa>((m, c) => [Math.min(m[0], c[0]), Math.min(m[1], c[1]), Math.max(m[2], c[2]), Math.max(m[3], c[3])], [Infinity, Infinity, -Infinity, -Infinity])

/** O retângulo encosta no contorno fechado? */
export function retanguloNoContorno(P: Terreno, contorno: readonly Ponto[], folga = 0.2): boolean {
  if (dentroDoContorno(contorno, (P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2)) return true
  for (let i = 0, j = contorno.length - 1; i < contorno.length; j = i, i += 1) if (distanciaDoRetangulo(P, contorno[j], contorno[i]) < folga) return true
  return false
}

/** Quanto falta até a beira do contorno; negativo por dentro. */
export function distanciaAoContorno(p: readonly Ponto[], x: number, y: number): number {
  let d = Infinity
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) d = Math.min(d, distanciaAoTrecho(x, y, p[j][0], p[j][1], p[i][0], p[i][1]))
  return dentroDoContorno(p, x, y) ? -d : d
}

/** Uma malha de meia casa toda em branco que cobre a caixa. */
export function malhaEmBranco(c: Caixa): Malha {
  const x0 = Math.floor(c[0])
  const y0 = Math.floor(c[1])
  const L = (Math.ceil(c[2]) - x0) * 2
  const A = (Math.ceil(c[3]) - y0) * 2
  return { x0, y0, L, A, m: new Uint8Array(L * A) }
}

/** O maior contorno de uma mancha marcada em meias casas, já sem os dentes da malha. */
export function contornoDaMancha(M: Malha, tolerancia = 0.45): Ponto[] | null {
  const melhor = maiorVolta(M)
  if (melhor === null) return null
  // A média dos vizinhos come os degraus de meia casa antes de a linha ser enxugada.
  const n = melhor.length
  const noEixo = (i: number, e: 0 | 1): number => (melhor[(i + n - 2) % n][e] + melhor[(i + n - 1) % n][e] + melhor[i][e] + melhor[(i + 1) % n][e] + melhor[(i + 2) % n][e]) / 5
  const liso = melhor.map((_, i): Ponto => [noEixo(i, 0), noEixo(i, 1)])
  return enxugar([...liso, liso[0]], tolerancia * 2).slice(0, -1).map(([x, y]): Ponto => [M.x0 + x / 2, M.y0 + y / 2])
}

/** Anda pela divisa com a mancha sempre à direita: cada aresta sai de um vértice e entra no seguinte. */
function maiorVolta(M: Malha): Ponto[] | null {
  const em = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < M.L && j < M.A && M.m[j * M.L + i] !== 0
  const saidas = new Map<string, Ponto[]>()
  const por = (a: Ponto, b: Ponto): void => {
    const k = `${a}`
    const lista = saidas.get(k)
    if (lista === undefined) saidas.set(k, [b])
    else lista.push(b)
  }
  for (let j = 0; j < M.A; j += 1) {
    for (let i = 0; i < M.L; i += 1) {
      if (!em(i, j)) continue
      if (!em(i, j - 1)) por([i, j], [i + 1, j])
      if (!em(i + 1, j)) por([i + 1, j], [i + 1, j + 1])
      if (!em(i, j + 1)) por([i + 1, j + 1], [i, j + 1])
      if (!em(i - 1, j)) por([i, j + 1], [i, j])
    }
  }
  let melhor: Ponto[] | null = null
  let maior = 0
  for (let comeco = primeiraChave(saidas); comeco !== null; comeco = primeiraChave(saidas)) {
    const p: Ponto[] = []
    let agora = comeco
    for (let lista = saidas.get(agora); lista !== undefined; lista = saidas.get(agora)) {
      const b = lista.pop()
      if (lista.length === 0) saidas.delete(agora)
      if (b === undefined) break
      p.push(b)
      agora = `${b}`
      if (agora === comeco) break
    }
    const cobre = p.length > 3 ? areaDoContorno(p) : 0
    if (cobre > maior) {
      maior = cobre
      melhor = p
    }
  }
  return melhor
}
const primeiraChave = (mapa: ReadonlyMap<string, unknown>): string | null => {
  for (const chave of mapa.keys()) return chave
  return null
}

export interface Pincelada {
  readonly linha: readonly Ponto[]
  readonly raio: number
}

function passar(M: Malha, { linha, raio }: Pincelada, valor: 0 | 1): void {
  const p = enxugar(linha, 0.3)
  varrerLinha(M, p.length > 1 ? p : [p[0], p[0]], raio, (q) => { M.m[q] = valor })
}

/** A união (ou o que sobra, com `tiradas`) de contornos e pinceladas, num contorno só. */
export function juntarManchas(contornos: readonly (readonly Ponto[])[], pinceladas: readonly Pincelada[], tiradas: readonly Pincelada[] = []): Ponto[] | null {
  const pontos = [...contornos.flat(), ...pinceladas.flatMap((t) => t.linha)]
  if (pontos.length === 0) return null
  const M = malhaEmBranco(caixaDosPontos(pontos, Math.max(1, ...pinceladas.map((t) => t.raio)) + 1))
  for (const p of contornos) varrerContorno(M, p, (q) => { M.m[q] = 1 })
  for (const t of pinceladas) passar(M, t, 1)
  for (const t of tiradas) passar(M, t, 0)
  return contornoDaMancha(M)
}

/** O que sobra de um contorno sem o que os outros cobrem. */
export function tirarContornos(contorno: readonly Ponto[], outros: readonly (readonly Ponto[])[]): Ponto[] | null {
  const M = malhaEmBranco(caixaDosPontos(contorno, 1))
  varrerContorno(M, contorno, (q) => { M.m[q] = 1 })
  for (const p of outros) varrerContorno(M, p, (q) => { M.m[q] = 0 })
  return contornoDaMancha(M)
}

export const longe = (a: Ponto, b: Ponto): number => comprimento(a[0] - b[0], a[1] - b[1])

/** Enxuga uma volta fechada sem repetir o primeiro ponto no fim. */
function enxugarVolta(p: readonly Ponto[], tolerancia: number): readonly Ponto[] {
  if (p.length < 5) return p
  let k = 0
  for (let i = 1; i < p.length; i += 1) if (longe(p[i], p[0]) > longe(p[k], p[0])) k = i
  return [...enxugar(p.slice(0, k + 1), tolerancia).slice(0, -1), ...enxugar([...p.slice(k), p[0]], tolerancia).slice(0, -1)]
}

export const pontoCurto = ([x, y]: Ponto): Ponto => [curto(x), curto(y)]
export const pontosCurtos = (p: readonly Ponto[]): Ponto[] => p.map(pontoCurto)

/** O contorno com poucos pontos, para se puxar um a um sem perder a forma. */
export function contornoEnxuto(p: readonly Ponto[], pontos = 22): Ponto[] {
  let tolerancia = 0.7
  let fica = enxugarVolta(p, tolerancia)
  while (fica.length > pontos && tolerancia < 9) {
    tolerancia *= 1.3
    fica = enxugarVolta(p, tolerancia)
  }
  return pontosCurtos(fica)
}

const VOLTA_INTEIRA = Math.PI * 2
export const circulo = (x: number, y: number, r: number, lados = 28): Ponto[] =>
  Array.from({ length: lados }, (_, k): Ponto => [x + Math.cos((k / lados) * VOLTA_INTEIRA) * r, y + Math.sin((k / lados) * VOLTA_INTEIRA) * r])

export function giraEmVolta([x, y]: Ponto, [cx, cy]: Ponto, giro: number): Ponto {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return [cx + (x - cx) * co - (y - cy) * si, cy + (x - cx) * si + (y - cy) * co]
}
