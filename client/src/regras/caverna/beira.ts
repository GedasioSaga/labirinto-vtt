/**
 * A BEIRA DA ROCHA em linha: a mesma para o passo, o olhar, a luz e o som. Sai das células: o meio de cada aresta entre
 * rocha e não rocha, alisado com as vizinhas da mesma volta e com o tremor do lugar. Um ponto dela depende só das células
 * encostadas na beira, a até 3 quadrados pela volta: o que há do outro lado de uma parede fina nunca muda o lado de cá, e a
 * jogadora, só com o que ela conhece, chega à mesma linha do mestre.
 *
 * Cada volta anda com a rocha à direita. Duas rochas que só se tocam pela quina contam como emendadas: a ficha não passa.
 * Onde a rocha encontra uma Sala, a linha é a da célula, reta. Pura.
 */
import type { BlocoDaCaverna } from '../../types/mapa/caverna'
import type { Wall } from '../../types/map'
import { entre, type Ponto } from '../cidade/contas'
import { CELULAS, DESCONHECIDA, LADO_DO_BLOCO, ROCHA, blocoLiso, chaveDoBloco, lerBloco, type LeituraDaCaverna } from './malha'
import { BEIRA_PARA_DENTRO, BEIRA_PARA_FORA, tremor } from './ruido'
import type { SalaEmCelulas } from './salas'

/** O bloco é lido com estas células a mais de cada lado: até onde a volta de uma aresta dele pode chegar. */
const MARGEM = 7
const W = LADO_DO_BLOCO + MARGEM * 2

/** Até quantas arestas tem a volta de três células. */
const VOLTA_CURTA = 8

const ABERTA = 0
const DE_ROCHA = 1
const DE_SALA = 2
const NAO_SEI = 3

/** Leste, sul, oeste e norte. O começo da aresta é o canto de cima e da esquerda da célula de mesmo índice. */
const PASSO = [1, W, -1, -W]
/** A célula à direita (a rocha) e à esquerda de uma aresta que começa no canto. */
const A_DIREITA = [0, -1, -W - 1, -W]
const A_ESQUERDA = [-W, 0, -1, -W - 1]

export const PREFIXO_DA_ROCHA = 'rocha:'

interface Feito {
  readonly vizinhos: readonly (BlocoDaCaverna | undefined)[]
  readonly salas: readonly SalaEmCelulas[]
  readonly grade: number
  readonly piso: number
  readonly trechos: readonly Wall[]
}
const feitos = new WeakMap<BlocoDaCaverna, Feito>()

const iguais = <T>(a: readonly T[], b: readonly T[]): boolean => a.length === b.length && a.every((v, i) => v === b[i])

const SEM_TRECHO: readonly Wall[] = []

/** Os trechos da beira da rocha deste bloco, em px de mundo. Bloco e volta iguais devolvem a MESMA lista. */
export function trechosDoBloco(leitura: LeituraDaCaverna, coluna: number, linha: number, salas: readonly SalaEmCelulas[], grade: number, piso: number): readonly Wall[] {
  const meu = leitura.blocos.get(chaveDoBloco(coluna, linha))
  if (meu === undefined) return SEM_TRECHO
  const { bloco: doMeio, celulas } = meu
  const vizinhos: (BlocoDaCaverna | undefined)[] = []
  for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) vizinhos.push(coluna + a < 0 || linha + b < 0 ? undefined : leitura.blocos.get(chaveDoBloco(coluna + a, linha + b))?.bloco)
  const [i0, j0] = [coluna * LADO_DO_BLOCO - MARGEM, linha * LADO_DO_BLOCO - MARGEM]
  const daqui = salas.filter((s) => s.i0 < i0 + W && s.j0 < j0 + W && s.i0 + s.w > i0 && s.j0 + s.h > j0)
  // Rocha cercada de rocha não tem beira: num mapa grande, é quase tudo.
  const rocha = blocoLiso(ROCHA)
  if (daqui.length === 0 && celulas === rocha && vizinhos.every((v) => v !== undefined && lerBloco(v) === rocha)) return SEM_TRECHO
  const antes = feitos.get(doMeio)
  if (antes !== undefined && antes.grade === grade && antes.piso === piso && iguais(antes.vizinhos, vizinhos) && iguais(antes.salas, daqui)) return antes.trechos
  const trechos = tracar(janela(leitura, coluna, linha, daqui), i0, j0, grade, piso)
  feitos.set(doMeio, { vizinhos, salas: daqui, grade, piso, trechos })
  return trechos
}

/** O que há em cada célula do bloco e da margem dele. */
function janela(leitura: LeituraDaCaverna, coluna: number, linha: number, salas: readonly SalaEmCelulas[]): Uint8Array {
  const st = new Uint8Array(W * W).fill(leitura.falta === DESCONHECIDA ? NAO_SEI : ABERTA)
  const [i0, j0] = [coluna * LADO_DO_BLOCO - MARGEM, linha * LADO_DO_BLOCO - MARGEM]
  for (let b = -1; b <= 1; b += 1) {
    for (let a = -1; a <= 1; a += 1) {
      if (coluna + a < 0 || linha + b < 0) continue
      const celulas = leitura.blocos.get(chaveDoBloco(coluna + a, linha + b))?.celulas
      if (celulas === undefined) continue
      const [u0, v0] = [a * LADO_DO_BLOCO + MARGEM, b * LADO_DO_BLOCO + MARGEM]
      for (let v = Math.max(0, v0); v < Math.min(W, v0 + LADO_DO_BLOCO); v += 1) {
        for (let u = Math.max(0, u0); u < Math.min(W, u0 + LADO_DO_BLOCO); u += 1) {
          const codigo = celulas[(v - v0) * LADO_DO_BLOCO + u - u0]
          st[v * W + u] = codigo === ROCHA ? DE_ROCHA : codigo === DESCONHECIDA ? NAO_SEI : ABERTA
        }
      }
    }
  }
  for (const s of salas) {
    for (let v = Math.max(0, s.j0 - j0); v < Math.min(W, s.j0 + s.h - j0); v += 1) {
      for (let u = Math.max(0, s.i0 - i0); u < Math.min(W, s.i0 + s.w - i0); u += 1) if (s.bits[(v + j0 - s.j0) * s.w + u + i0 - s.i0] === 1) st[v * W + u] = DE_SALA
    }
  }
  return st
}

/** Uma aresta é o canto em que começa e o rumo, num número só; -1 = a volta sai do que se conhece. */
const aresta = (canto: number, rumo: number): number => canto * 4 + rumo

function tracar(st: Uint8Array, i0: number, j0: number, grade: number, piso: number): readonly Wall[] {
  const depois = (e: number): number => {
    const rumo = e & 3
    const fim = (e >> 2) + PASSO[rumo]
    const esquerda = st[fim + A_ESQUERDA[rumo]]
    if (esquerda === DE_ROCHA) return aresta(fim, (rumo + 3) & 3)
    const direita = st[fim + A_DIREITA[rumo]]
    if (esquerda === NAO_SEI || direita === NAO_SEI) return -1
    return aresta(fim, direita === DE_ROCHA ? rumo : (rumo + 1) & 3)
  }
  const anterior = (e: number): number => {
    const rumo = e & 3
    const canto = e >> 2
    const esquerda = st[canto - PASSO[rumo] + A_ESQUERDA[rumo]]
    const direita = st[canto - PASSO[rumo] + A_DIREITA[rumo]]
    if (esquerda !== DE_ROCHA && (esquerda === NAO_SEI || direita === NAO_SEI)) return -1
    const veio = esquerda === DE_ROCHA ? (rumo + 1) & 3 : direita === DE_ROCHA ? rumo : (rumo + 3) & 3
    return aresta(canto - PASSO[veio], veio)
  }
  const daSala = (e: number): boolean => st[(e >> 2) + A_ESQUERDA[e & 3]] === DE_SALA
  /** Um canto da janela, em quadrados do mapa. */
  const lugar = (canto: number): Ponto => [((canto % W) + i0) / CELULAS, (Math.floor(canto / W) + j0) / CELULAS]
  const fimDe = (e: number): number => (e >> 2) + PASSO[e & 3]

  const liso = (e: number): Ponto => {
    let [sx, sy, n] = [0, 0, 0]
    let [primeira, ultima] = [e, e]
    const somar = (a: number): void => {
      const [ax, ay] = lugar(a >> 2)
      const [bx, by] = lugar(fimDe(a))
      sx += (ax + bx) / 2
      sy += (ay + by) / 2
      n += 1
    }
    somar(e)
    for (let k = 0, a = anterior(e); k < 2 && a >= 0 && !daSala(a); k += 1, a = anterior(a)) {
      somar(a)
      primeira = a
    }
    for (let k = 0, a = depois(e); k < 2 && a >= 0 && !daSala(a); k += 1, a = depois(a)) {
      somar(a)
      ultima = a
    }
    let [x, y] = [sx / n, sy / n]
    const [ax, ay] = lugar(primeira >> 2)
    const [bx, by] = lugar(fimDe(ultima))
    const longe = Math.hypot(bx - ax, by - ay)
    // À esquerda de quem anda está o chão: é para lá que a rocha cresce quando o tremor é positivo.
    if (longe > 1e-6) {
      const anda = entre(tremor(x, y), -BEIRA_PARA_DENTRO, BEIRA_PARA_FORA)
      x += ((by - ay) / longe) * anda
      y -= ((bx - ax) / longe) * anda
    }
    const [mx, my] = lugar(e >> 2)
    const rumo = e & 3
    if (rumo === 0) y = entre(y, my - BEIRA_PARA_FORA, my + BEIRA_PARA_DENTRO)
    else if (rumo === 2) y = entre(y, my - BEIRA_PARA_DENTRO, my + BEIRA_PARA_FORA)
    else if (rumo === 1) x = entre(x, mx - BEIRA_PARA_DENTRO, mx + BEIRA_PARA_FORA)
    else x = entre(x, mx - BEIRA_PARA_FORA, mx + BEIRA_PARA_DENTRO)
    return [x, y]
  }

  /**
   * A volta de até três células, que alisada se fecharia sobre si mesma: 1 = uma lasca de rocha, que fica nos cantos das células;
   * -1 = um furo na rocha onde ninguém cabe, que não segura nada; 0 = a volta é maior.
   */
  const voltinha = (e: number): -1 | 0 | 1 => {
    let area = 0
    let a = e
    for (let k = 0; k < VOLTA_CURTA; k += 1) {
      const [x, y] = lugar(a >> 2)
      const [u, v] = lugar(fimDe(a))
      area += x * v - u * y
      a = depois(a)
      if (a < 0) return 0
      if (a === e) return area > 0 ? 1 : -1
    }
    return 0
  }

  const prontos = new Map<number, readonly Ponto[]>()
  /** Os pontos da linha que esta aresta dá: uma sim, uma não; na Sala, os cantos dela; onde o que se conhece acaba, a ponta. */
  const pontosDe = (e: number): readonly Ponto[] => {
    const antes = prontos.get(e)
    if (antes !== undefined) return antes
    const canto = e >> 2
    const pontos: Ponto[] = []
    const seguinte = depois(e)
    const curta = voltinha(e)
    if (curta !== 0) {
      if (curta === 1) pontos.push(lugar(canto))
    } else if (daSala(e)) {
      pontos.push(lugar(canto))
      if (seguinte < 0 || !daSala(seguinte)) pontos.push(lugar(fimDe(e)))
    } else {
      if (anterior(e) < 0) pontos.push(lugar(canto))
      if (((canto % W) + Math.floor(canto / W) + i0 + j0) % 2 === 0) pontos.push(liso(e))
      if (seguinte < 0) pontos.push(lugar(fimDe(e)))
    }
    prontos.set(e, pontos)
    return pontos
  }

  const trechos: Wall[] = []
  const por = (e: number, k: number, [ax, ay]: Ponto, [bx, by]: Ponto): void => {
    const canto = e >> 2
    trechos.push({
      id: `${PREFIXO_DA_ROCHA}${(canto % W) + i0}_${Math.floor(canto / W) + j0}_${(e & 3) + k * 4}`,
      x1: ax * grade, y1: ay * grade, x2: bx * grade, y2: by * grade, blocksLight: true, blocksMove: true, door: null, ...(piso === 0 ? {} : { piso }),
    })
  }
  for (let v = MARGEM; v < MARGEM + LADO_DO_BLOCO; v += 1) {
    for (let u = MARGEM; u < MARGEM + LADO_DO_BLOCO; u += 1) {
      const q = v * W + u
      if (st[q] !== DE_ROCHA) continue
      for (let rumo = 0; rumo < 4; rumo += 1) {
        const canto = q - A_DIREITA[rumo]
        const doLado = st[canto + A_ESQUERDA[rumo]]
        if (doLado === DE_ROCHA || doLado === NAO_SEI) continue
        const e = aresta(canto, rumo)
        const pontos = pontosDe(e)
        for (let k = 1; k < pontos.length; k += 1) por(e, k, pontos[k - 1], pontos[k])
        if (pontos.length === 0) continue
        let seguinte = depois(e)
        while (seguinte >= 0 && pontosDe(seguinte).length === 0) seguinte = depois(seguinte)
        if (seguinte >= 0) por(e, 0, pontos[pontos.length - 1], pontosDe(seguinte)[0])
      }
    }
  }
  return trechos
}
