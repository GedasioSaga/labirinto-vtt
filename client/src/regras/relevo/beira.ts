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
import { vivosDe, type CavernaNaMalha, type MalhaDoRelevo } from './malha'
import { DEGRAU_DE_ANDAR, tortoDaBeira } from './medidas'
import { cadaPedaco } from './vivos'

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
/** O limite do lugar baixo demais debaixo da ponte: segura quem vem de fora, e quem ficou lá dentro sai por ele. */
const PE_DA_PONTE = 3
/** Nas listas o topo vai somado disto: zero é não ter, e a lista nasce em zeros. */
const SOMA_DO_TOPO = 100
const SEM_TOPO = 0

const PASSADAS = 3
const ANDA_NO_MAXIMO = 0.19
/** Quanto a linha pode sair do lugar para juntar trechos quase retos, em quadrados. */
const RETA = 0.05
/**
 * Só se juntam trechos do mesmo pedaço de 2 quadrados do mapa, a contar da mesma ponta. Assim a linha de um lugar é uma só: a do
 * mestre é a da jogadora, que só conhece um pedaço dela, e nada que haja longe dali a muda.
 */
const LADO_DO_PEDACO = 4

/** A linha é o limite do lugar baixo debaixo de uma ponte, e não pedra? */
export const ehPeDaPonte = (id: string): boolean => id.split(':').at(-2) === String(PE_DA_PONTE)

export function linhasDaMalha(M: MalhaDoRelevo, grade: number, piso: number, olhoEm: (p: { readonly x: number; readonly y: number }) => number): LinhasDoRelevo {
  const arestas = acharArestas(M)
  if (arestas.ativas.length === 0) return { beiras: [], pes: [], olhar: [] }
  const { x, y, aresta, grau, canto: cantoMais1, lugar } = cantosAlisados(M, arestas)
  const cantoEm = (v: number): number => cantoMais1[v] - 1
  const beiras: Wall[] = []
  const pes: Wall[] = []
  const olhar: Segment[] = []
  const W = M.L + 1
  const noFim = (e: number): number => (e >> 1) + (e % 2 === 0 ? 1 : W)
  const pedaco = (e: number): number => Math.floor((e >> 1) / W / LADO_DO_PEDACO) * W + Math.floor(((e >> 1) % W) / LADO_DO_PEDACO)

  const por = (e: number, a: number, b: number): void => {
    const trecho = { x1: x[a] * grade, y1: y[a] * grade, x2: x[b] * grade, y2: y[b] * grade }
    const topo = arestas.topo[e]
    if (topo !== SEM_TOPO) olhar.push({ ...trecho, topo: topo - SOMA_DO_TOPO, olhoEm })
    const passo = arestas.passo[e]
    if (passo === NADA) return
    const lista = passo === BEIRA ? beiras : pes
    // Quem é segurado pelo abismo da caverna lê o aviso do abismo: `ehParedeDeAbismo` o conhece por este nome.
    lista.push({ id: `relevo:${piso}:${arestas.abismo[e] === 1 ? 'abismo:' : ''}${passo}:${lista.length}`, ...trecho, blocksLight: false, blocksMove: true, door: null, ...(piso === 0 ? {} : { piso }) })
  }

  const vista = new Uint8Array(arestas.passo.length)
  const igual = (e: number, f: number): boolean => arestas.passo[e] === arestas.passo[f] && arestas.topo[e] === arestas.topo[f] && arestas.abismo[e] === arestas.abismo[f]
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
      const a = cantoEm(e >> 1)
      n = a === n ? cantoEm(noFim(e)) : a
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
    if (vista[e] === 0 && comeca(cantoEm(e >> 1), e)) seguir(e, cantoEm(e >> 1))
    if (vista[e] === 0 && comeca(cantoEm(noFim(e)), e)) seguir(e, cantoEm(noFim(e)))
  }
  for (const e of arestas.ativas) if (vista[e] === 0) seguir(e, cantoEm(e >> 1))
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
  readonly topo: Uint8Array
  readonly abismo: Uint8Array
}

function acharArestas(M: MalhaDoRelevo): Arestas {
  const { L, A, H, Z, pass, face, sob, conhecido, caverna } = M
  const W = L + 1
  const abismo = new Uint8Array(caverna === undefined ? 0 : W * (A + 1) * 2)
  const passo = new Uint8Array(W * (A + 1) * 2)
  const topo = new Uint8Array(W * (A + 1) * 2)
  const ativas: number[] = []
  const olhar = (a: number, b: number): number => {
    const [pa, pb] = [pass[a] !== 0, pass[b] !== 0]
    if (!pa && !pb) return H[a] === H[b] ? SEM_TOPO : Math.max(H[a], H[b]) + SOMA_DO_TOPO
    if (pa && pb) return SEM_TOPO
    // A cabeça da escada tapa o alto para quem ainda está no começo dela.
    const [escada, chao] = pa ? [a, b] : [b, a]
    return face[chao] === 0 && H[chao] > Z[escada] ? H[chao] + SOMA_DO_TOPO : SEM_TOPO
  }
  const segura = (a: number, b: number): number => {
    const [ra, rb] = [face[a] === 1 || sob[a] === 1, face[b] === 1 || sob[b] === 1]
    // Debaixo do fim baixo da ponte não se fica de pé, mas ali ainda há chão: o degrau ao lado dele segura quem saiu dela.
    if (ra && rb) return face[a] === face[b] ? (face[a] === 0 && H[a] !== H[b] ? BEIRA : NADA) : H[a] === H[b] ? PE : BEIRA
    // A escada da caverna pode ser íngreme: dentro dela, degrau nenhum segura.
    if (!ra && !rb) return Math.abs(Z[a] - Z[b]) > DEGRAU_DE_ANDAR && (pass[a] === 0 || pass[a] !== pass[b]) ? BEIRA : NADA
    const [rocha, chao] = ra ? [a, b] : [b, a]
    return pass[chao] !== 0 || H[chao] > H[rocha] ? BEIRA : face[rocha] === 1 ? PE : PE_DA_PONTE
  }
  const ver = (e: number, a: number, b: number): void => {
    // Chão plano dos dois lados: é quase o mapa inteiro.
    if (H[a] === H[b] && face[a] === face[b] && sob[a] === sob[b] && pass[a] === 0 && pass[b] === 0) return
    if (conhecido !== undefined && (conhecido[a] === 0 || conhecido[b] === 0)) return
    if (caverna !== undefined) {
      if (naRocha(M, caverna, a, b)) return
      abismo[e] = caverna.abismo[a] | caverna.abismo[b]
    }
    passo[e] = segura(a, b)
    topo[e] = olhar(a, b)
    if (passo[e] !== NADA || topo[e] !== SEM_TOPO) ativas.push(e)
  }
  // Entre dois blocos sem nada não há linha.
  cadaPedaco(vivosDe(M), (de, ate) => {
    const j = Math.floor(de / L)
    for (let q = de; q < ate; q += 1) {
      const i = q - j * L
      const canto = j * W + i
      if (j > 0) ver(canto * 2, q - L, q)
      if (i > 0) ver(canto * 2 + 1, q - 1, q)
    }
  })
  return { ativas, passo, topo, abismo }
}

/**
 * A linha do nível entra um pouco na rocha, para não sobrar fresta entre as duas, e acaba ali. Entre a rocha e o chão ela só existe na
 * quina em que o nível muda ou em que o degrau encosta: a linha da rocha corta o canto, e por ali se pisaria na pedra. No resto quem
 * segura é a própria rocha, e o que há do outro lado de uma parede fina não muda o lado de cá.
 */
function naRocha({ L, A, H, face }: MalhaDoRelevo, { rocha }: CavernaNaMalha, a: number, b: number): boolean {
  if (rocha[a] === 2 || rocha[b] === 2) return true
  if ((rocha[a] === 0) === (rocha[b] === 0)) return false
  const chao = rocha[a] === 0 ? a : b
  const [i, j] = [chao % L, Math.floor(chao / L)]
  for (let jj = Math.max(0, j - 1); jj <= Math.min(A - 1, j + 1); jj += 1) for (let ii = Math.max(0, i - 1); ii <= Math.min(L - 1, i + 1); ii += 1) {
    const q = jj * L + ii
    if (rocha[q] === 0 && (H[q] !== H[chao] || face[q] !== face[chao])) return false
  }
  return true
}

interface Cantos {
  readonly x: Float32Array
  readonly y: Float32Array
  /** Até quatro arestas por canto. */
  readonly aresta: Int32Array
  readonly grau: Uint8Array
  /** Do canto da malha para o número dele nas listas acima, mais 1; 0 = por ele não passa linha. */
  readonly canto: Int32Array
  /** E a volta. */
  readonly lugar: readonly number[]
}

function cantosAlisados(M: MalhaDoRelevo, { ativas }: Arestas): Cantos {
  const W = M.L + 1
  const canto = new Int32Array(W * (M.A + 1))
  const lugar: number[] = []
  const numero = (v: number): number => {
    if (canto[v] === 0) {
      lugar.push(v)
      canto[v] = lugar.length
    }
    return canto[v] - 1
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

