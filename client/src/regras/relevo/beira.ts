/**
 * AS LINHAS DO RELEVO: da malha de meio quadrado saem a BEIRA (onde o chão alto acaba) e o PÉ (onde a rocha encontra o chão de
 * baixo), alisados e tortos como o pintor desenha. A mesma linha segura o passo e recorta o olhar.
 *
 * Cada canto da malha anda um pouco do lugar, e os dois trechos que se encontram nele andam juntos: nunca sobra fresta. O canto
 * anda menos de um quarto de quadrado, e por isso o meio da célula fica sempre do lado certo da linha. Puro.
 */
import type { Wall } from '../../types/map'
import type { Segment } from '../../lib/linhaDeVisao'
import { entre } from '../cidade/contas'
import type { MalhaDoRelevo } from './malha'
import { DEGRAU_DE_ANDAR, tortoDaBeira } from './medidas'

export interface LinhasDoRelevo {
  /** Segura quem está em cima e o lado da escada. */
  readonly beiras: readonly Wall[]
  /** Segura quem está embaixo. Quem ficou na pedra desce por ela. */
  readonly pes: readonly Wall[]
  /** Segura o olhar e a luz de quem não passa da altura `topo`. */
  readonly olhar: readonly Segment[]
}

const NADA = 0
const BEIRA = 1
const PE = 2
const SEM_TOPO = -100

const PASSADAS = 3
const ANDA_NO_MAXIMO = 0.19
/** Quanto a linha pode sair do lugar para juntar trechos quase retos, em quadrados. */
const RETA = 0.05
/**
 * Só se juntam trechos do mesmo pedaço de 2 quadrados do mapa, a contar da mesma ponta. Assim a linha de um lugar é uma só: a do
 * mestre é a da jogadora, que só conhece um pedaço dela, e nada que haja longe dali a muda.
 */
const LADO_DO_PEDACO = 4

export function linhasDaMalha(M: MalhaDoRelevo, grade: number, piso: number, olhoEm: (p: { readonly x: number; readonly y: number }) => number): LinhasDoRelevo {
  const arestas = acharArestas(M)
  if (arestas.ativas.length === 0) return { beiras: [], pes: [], olhar: [] }
  const { x, y, aresta, grau, canto, lugar } = cantosAlisados(M, arestas)
  const beiras: Wall[] = []
  const pes: Wall[] = []
  const olhar: Segment[] = []
  const W = M.L + 1
  const noFim = (e: number): number => (e >> 1) + (e % 2 === 0 ? 1 : W)
  const pedaco = (e: number): number => Math.floor((e >> 1) / W / LADO_DO_PEDACO) * W + Math.floor(((e >> 1) % W) / LADO_DO_PEDACO)

  const por = (e: number, a: number, b: number): void => {
    const trecho = { x1: x[a] * grade, y1: y[a] * grade, x2: x[b] * grade, y2: y[b] * grade }
    const topo = arestas.topo[e]
    if (topo !== SEM_TOPO) olhar.push({ ...trecho, topo, olhoEm })
    const passo = arestas.passo[e]
    if (passo === NADA) return
    const lista = passo === PE ? pes : beiras
    lista.push({ id: `relevo:${piso}:${passo}:${lista.length}`, ...trecho, blocksLight: false, blocksMove: true, door: null, ...(piso === 0 ? {} : { piso }) })
  }

  const vista = new Uint8Array(arestas.passo.length)
  const igual = (e: number, f: number): boolean => arestas.passo[e] === arestas.passo[f] && arestas.topo[e] === arestas.topo[f]
  /** Um pedaço da linha, sem os pontos quase retos. */
  const porTrechos = (e: number, pontos: readonly number[]): void => {
    const linha = lugar[pontos[0]] <= lugar[pontos[pontos.length - 1]] ? pontos : pontos.slice().reverse()
    for (let k = 0; k < linha.length - 1; ) {
      let ate = k + 1
      while (ate + 1 < linha.length && quaseReta(x, y, linha, k, ate + 1)) ate += 1
      por(e, linha[k], linha[ate])
      k = ate
    }
  }
  /** Do canto `de`, pela aresta `e`, até a linha se dividir ou mudar de altura. */
  const seguir = (primeira: number, de: number): void => {
    let linha = [de]
    let e = primeira
    let n = de
    for (;;) {
      vista[e] = 1
      const a = canto[e >> 1]
      n = a === n ? canto[noFim(e)] : a
      linha.push(n)
      if (grau[n] !== 2) break
      const outra = aresta[n * 4] === e ? aresta[n * 4 + 1] : aresta[n * 4]
      if (vista[outra] === 1 || !igual(e, outra)) break
      if (pedaco(outra) !== pedaco(e)) {
        porTrechos(primeira, linha)
        linha = [n]
      }
      e = outra
    }
    porTrechos(primeira, linha)
  }
  const comeca = (n: number, e: number): boolean => grau[n] !== 2 || !igual(e, aresta[n * 4] === e ? aresta[n * 4 + 1] : aresta[n * 4])
  for (const e of arestas.ativas) {
    if (vista[e] === 0 && comeca(canto[e >> 1], e)) seguir(e, canto[e >> 1])
    if (vista[e] === 0 && comeca(canto[noFim(e)], e)) seguir(e, canto[noFim(e)])
  }
  for (const e of arestas.ativas) if (vista[e] === 0) seguir(e, canto[e >> 1])
  return { beiras, pes, olhar }
}

function quaseReta(x: Float32Array, y: Float32Array, linha: readonly number[], de: number, ate: number): boolean {
  const [a, b] = [linha[de], linha[ate]]
  const [dx, dy] = [x[b] - x[a], y[b] - y[a]]
  const l = Math.sqrt(dx * dx + dy * dy)
  if (l < 1e-3) return false
  for (let k = de + 1; k < ate; k += 1) if (Math.abs((x[linha[k]] - x[a]) * dy - (y[linha[k]] - y[a]) * dx) / l > RETA) return false
  return true
}

interface Arestas {
  /** `canto * 2` = a que vai para a direita; `canto * 2 + 1`, a que desce. */
  readonly ativas: readonly number[]
  readonly passo: Uint8Array
  readonly topo: Int8Array
}

function acharArestas(M: MalhaDoRelevo): Arestas {
  const { L, A, H, Z, pass, face, sob, conhecido } = M
  const W = L + 1
  const passo = new Uint8Array(W * (A + 1) * 2)
  const topo = new Int8Array(W * (A + 1) * 2).fill(SEM_TOPO)
  const ativas: number[] = []
  const olhar = (a: number, b: number): number => {
    const [pa, pb] = [pass[a] !== 0, pass[b] !== 0]
    if (!pa && !pb) return H[a] === H[b] ? SEM_TOPO : Math.max(H[a], H[b])
    if (pa && pb) return SEM_TOPO
    // A cabeça da escada tapa o alto para quem ainda está no começo dela.
    const [escada, chao] = pa ? [a, b] : [b, a]
    return face[chao] === 0 && H[chao] > Z[escada] ? H[chao] : SEM_TOPO
  }
  const segura = (a: number, b: number): number => {
    const [ra, rb] = [face[a] === 1 || sob[a] === 1, face[b] === 1 || sob[b] === 1]
    if (ra && rb) return NADA
    if (!ra && !rb) return Math.abs(Z[a] - Z[b]) > DEGRAU_DE_ANDAR ? BEIRA : NADA
    const [rocha, chao] = ra ? [a, b] : [b, a]
    return pass[chao] === 0 && H[chao] <= H[rocha] ? PE : BEIRA
  }
  const ver = (e: number, a: number, b: number): void => {
    // Chão plano dos dois lados: é quase o mapa inteiro.
    if (H[a] === H[b] && face[a] === face[b] && sob[a] === sob[b] && pass[a] === 0 && pass[b] === 0) return
    if (conhecido !== undefined && (conhecido[a] === 0 || conhecido[b] === 0)) return
    passo[e] = segura(a, b)
    topo[e] = olhar(a, b)
    if (passo[e] !== NADA || topo[e] !== SEM_TOPO) ativas.push(e)
  }
  for (let j = 0; j < A; j += 1) {
    for (let i = 0; i < L; i += 1) {
      const q = j * L + i
      const canto = j * W + i
      if (j > 0) ver(canto * 2, q - L, q)
      if (i > 0) ver(canto * 2 + 1, q - 1, q)
    }
  }
  return { ativas, passo, topo }
}

interface Cantos {
  readonly x: Float32Array
  readonly y: Float32Array
  /** Até quatro arestas por canto. */
  readonly aresta: Int32Array
  readonly grau: Uint8Array
  /** Do canto da malha para o número dele nas listas acima. */
  readonly canto: Int32Array
  /** E a volta. */
  readonly lugar: readonly number[]
}

function cantosAlisados(M: MalhaDoRelevo, { ativas }: Arestas): Cantos {
  const W = M.L + 1
  const canto = new Int32Array(W * (M.A + 1)).fill(-1)
  const lugar: number[] = []
  const numero = (v: number): number => {
    if (canto[v] < 0) {
      canto[v] = lugar.length
      lugar.push(v)
    }
    return canto[v]
  }
  const pontas = new Int32Array(ativas.length * 2)
  for (let k = 0; k < ativas.length; k += 1) {
    const e = ativas[k]
    pontas[k * 2] = numero(e >> 1)
    pontas[k * 2 + 1] = numero((e >> 1) + (e % 2 === 0 ? 1 : W))
  }
  const n = lugar.length
  const aresta = new Int32Array(n * 4)
  const vizinho = new Int32Array(n * 4)
  const grau = new Uint8Array(n)
  for (let p = 0; p < pontas.length; p += 1) {
    const de = pontas[p]
    aresta[de * 4 + grau[de]] = ativas[p >> 1]
    vizinho[de * 4 + grau[de]] = pontas[p ^ 1]
    grau[de] += 1
  }
  let x = Float32Array.from(lugar, (v) => (v % W) / 2)
  let y = Float32Array.from(lugar, (v) => Math.floor(v / W) / 2)
  for (let vez = 0; vez < PASSADAS; vez += 1) {
    const [nx, ny] = [x.slice(), y.slice()]
    for (let c = 0; c < n; c += 1) {
      const g = grau[c]
      if (g < 2) continue
      let sx = 0
      let sy = 0
      for (let k = 0; k < g; k += 1) {
        sx += x[vizinho[c * 4 + k]]
        sy += y[vizinho[c * 4 + k]]
      }
      nx[c] = (x[c] + sx / g) / 2
      ny[c] = (y[c] + sy / g) / 2
    }
    x = nx
    y = ny
  }
  lugar.forEach((v, c) => {
    const [vx, vy] = [(v % W) / 2, Math.floor(v / W) / 2]
    const [tx, ty] = tortoNoCanto(M, v % W, Math.floor(v / W))
    x[c] = vx + entre(x[c] - vx + tx, -ANDA_NO_MAXIMO, ANDA_NO_MAXIMO)
    y[c] = vy + entre(y[c] - vy + ty, -ANDA_NO_MAXIMO, ANDA_NO_MAXIMO)
  })
  return { x, y, aresta, grau, canto, lugar }
}

/** Para onde a beira entorta neste canto. Junto da escada, reta: ela foi talhada. */
function tortoNoCanto({ L, A, Z, pass }: MalhaDoRelevo, i: number, j: number): readonly [number, number] {
  if (i === 0 || j === 0 || i === L || j === A) return [0, 0]
  const q = j * L + i
  const [no, ne, so, se] = [q - L - 1, q - L, q - 1, q]
  if (pass[no] !== 0 || pass[ne] !== 0 || pass[so] !== 0 || pass[se] !== 0) return [0, 0]
  const gx = Z[ne] + Z[se] - Z[no] - Z[so]
  const gy = Z[so] + Z[se] - Z[no] - Z[ne]
  const l = Math.sqrt(gx * gx + gy * gy)
  if (l < 1e-3) return [0, 0]
  const torto = tortoDaBeira(i / 2, j / 2)
  return [(gx / l) * torto, (gy / l) * torto]
}

