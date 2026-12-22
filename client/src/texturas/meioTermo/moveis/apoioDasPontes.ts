/**
 * APOIO DAS PONTES (22/12/2026, família "Pontes de pedra e de tábua" do item 16 do goal): o que a ponte de pedra larga, a
 * ponte de pranchas e a ponte em arco dividem: o EIXO da ponte, o MOSAICO de pedras e a PRANCHA.
 *
 * São as maiores peças desta arte (6 x 3 casas), e o que pesa nelas é medir a forma de cada coisa em cada ponto da imagem.
 * Daí as duas contas daqui:
 *
 * - o MOSAICO é uma peça só com quantas pedras quiser. Elas são medidas uma vez, numa grade de cerca de 1 px (a distância
 *   até a beira, a luz do lado do chanfro que passa ali, de que pedra é o ponto, o tom e o musgo), e a pintura só lê dela;
 * - a PRANCHA guarda a beira, as pontas e o veio em tabelas: a distância sai de duas leituras, e não de um polígono.
 *
 * A pedra tem o degrau de tom da família da ruína: o tampo quase de nível, o chanfro em planos (claro para a luz, escuro
 * para longe dela) e um fio claro na quina. Nada tem contorno riscado: quem separa uma pedra da outra é a junta.
 */
import { hash, passoSuave, rgb, type Rgb } from '../../ruido'
import type { Caixa, Forma, Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Projecao, type Sombra } from './motor'
import { materialDaPeca, type ContextoDoMovel } from './contexto'
import { claridade, liso, luzNaCoisa, tingir, type Risco } from './apoioDosLivrosEPapeis'
import { tomDoPlano, TOM_DO_TAMPO } from './apoioDaRuinaDePedra'
import type { TonsDaPedra } from './pedraPartida'

const VOLTA = Math.PI * 2

const preso = (t: number, de: number, ate: number): number => (t < de ? de : t > ate ? ate : t)

// ---------- o eixo da ponte ----------

/** A ponte no referencial dela: `a` corre no comprido (o lado maior da pegada) e `b` atravessa. */
export interface Ponte {
  /** A meia ida e a meia largura da pegada (px do protótipo). */
  readonly ida: number
  readonly meia: number
  /** De onde vem a luz da tela, no referencial da ponte: o giro do objeto e o pé trocado já desfeitos. */
  readonly luz: Ponto
  virada(f: Forma): Forma
  por(f: Forma, mat: MaterialDaPeca, o: OpcoesDaPeca, pintar?: Risco): void
  sombra(s: Sombra): void
}

export function ponteDaPegada(c: ContextoDoMovel, cena: Cena): Ponte {
  const dePe = c.h > c.w
  const virada = (f: Forma): Forma => (dePe ? { b: [-f.b[3], f.b[0], -f.b[1], f.b[2]], d: (x, y) => f.d(y, -x) } : f)
  return {
    ida: Math.max(c.hw, c.hh),
    meia: Math.min(c.hw, c.hh),
    luz: luzNaCoisa(c.giro, dePe ? Math.PI / 2 : 0),
    virada,
    por(f, mat, o, pintar) {
      if (pintar === undefined) cena.partes.push(c.peca(virada(f), mat, o))
      else cena.partes.push(c.peca(virada(f), mat, { ...o, textura: dePe ? (_u, _v, x, y, _p, s, escala) => pintar(y, -x, s, escala) : (_u, _v, x, y, _p, s, escala) => pintar(x, y, s, escala) }))
    },
    sombra(s) {
      cena.sombras.push({ ...s, forma: virada(s.forma) })
    },
  }
}

/** Uma faixa ao comprido, entre duas beiras que mudam com `a` (a neve, o corrimão). As beiras viram tabela, de `passo` em `passo` px. */
export function faixa(a0: number, a1: number, cima: (a: number) => number, baixo: (a: number) => number, passo = 3): Forma {
  const n = Math.max(2, Math.ceil((a1 - a0) / passo))
  const k = n / (a1 - a0)
  const C = Float32Array.from({ length: n + 1 }, (_, i) => cima(a0 + i / k))
  const B = Float32Array.from({ length: n + 1 }, (_, i) => baixo(a0 + i / k))
  return {
    b: [a0, Math.min(...C), a1, Math.max(...B)],
    d(a, b) {
      const g = preso((a - a0) * k, 0, n - 0.001)
      const i = g | 0
      const f = g - i
      const deCima = C[i] + (C[i + 1] - C[i]) * f - b
      const deBaixo = b - B[i] - (B[i + 1] - B[i]) * f
      const daPonta = a0 - a > a - a1 ? a0 - a : a - a1
      const dentro = deCima > deBaixo ? deCima : deBaixo
      return daPonta > dentro ? daPonta : dentro
    },
  }
}

/**
 * O cordão de neve que ficou numa mureta ou numa viga, de `a0` a `a1`: a largura varia (`meia` é a de onde ele é cheio) e
 * cada ponta some do jeito dela, uma comprida e outra rombuda. Com as duas redondas ele lia como linguiça.
 */
export function cordaoDeNeve(a0: number, a1: number, eixo: (a: number) => number, meia: number, sem: number): Forma {
  const ida = (a1 - a0) / 2
  const [some, acaba] = [Math.min(meia * (2.4 + 1.6 * hash(2, sem, 5160)), ida), Math.min(meia * (0.8 + 0.4 * hash(3, sem, 5160)), ida)]
  const [r0, r1] = hash(1, sem, 5160) < 0.5 ? [some, acaba] : [acaba, some]
  const larga = (a: number, fase: number): number => {
    const daPonta = Math.max(0, Math.min((a - a0) / r0, (a1 - a) / r1))
    const fecha = daPonta >= 1 ? 1 : Math.sqrt(1 - (1 - daPonta) ** 2)
    return meia * fecha * (0.88 + 0.5 * ruido(a * 0.05 + sem, fase) + 0.26 * ruido(a * 0.16 + sem, fase + 4.4))
  }
  const anda = (a: number): number => eixo(a) + meia * 0.42 * ruido(a * 0.035 + sem, 5.7)
  return faixa(a0, a1, (a) => anda(a) - larga(a, 3.9), (a) => anda(a) + larga(a, 21.7), 1.5)
}

// ---------- o mosaico ----------

/** Uma pedra do mosaico: o contorno convexo, quanto do canto é comido (px), o tom dela por cima do da camada e o quanto puxa para o quente. */
export interface Pedra {
  readonly pontos: readonly Ponto[]
  readonly canto?: number
  readonly tom?: number
  readonly quente?: number
}

export interface OpcoesDoMosaico {
  /** A meia junta (px): cada pedra recua isto da linha dela. */
  readonly meiaJunta: number
  /** Px por célula da grade: 1,2 chega para a laje, a pedrinha e a mureta; a folha miúda pede a metade. */
  readonly passo?: number
  /** Quanto a beira das pedras treme (px): a mão que cortou. */
  readonly torto?: number
  /** Quanto a forma passa das pedras (px): fecha as juntas do piso. No bloco solto, zero. */
  readonly engorda?: number
  /** Quanto um lado do chanfro emenda no outro (px): com zero cada lado é um plano, com mais a pedra arredonda. */
  readonly macio?: number
  /** Até que fundura a luz do chanfro é medida (px): um pouco mais que o chanfro. */
  readonly fundura?: number
  readonly sem: number
}

export interface Mosaico {
  readonly pedras: readonly Pedra[]
  readonly forma: Forma
  /** A distância até a beira da pedra mais perto (negativa dentro). */
  ler(a: number, b: number): number
  /** A luz do lado do chanfro que passa no último ponto lido, e o número da pedra dele. */
  luz(): number
  qual(): number
  /** Guarda na grade uma conta que muda devagar (recebe a distância e o número da pedra) e devolve quem a lê no último ponto. */
  camada(conta: (a: number, b: number, d: number, qual: number) => number): () => number
}

/** Px que a grade sobra em volta das pedras: a sombra ainda mede a distância ali. */
const SOBRA = 3.5
const LONGE = 99
const NENHUMA = 0xffff
/** A inclinação do chanfro (px por px). */
const QUEDA = 0.85

/** Os planos de uma pedra, de três em três (a normal e onde ele passa): os lados e o corte de cada canto. */
function planosDaPedra({ pontos, canto = 2 }: Pedra): Float64Array {
  const n = pontos.length
  let area = 0
  for (let i = 0; i < n; i += 1) area += pontos[i][0] * pontos[(i + 1) % n][1] - pontos[(i + 1) % n][0] * pontos[i][1]
  const volta = area < 0 ? -1 : 1
  const lados = pontos.map(([ax, ay], i): Ponto => {
    const [bx, by] = pontos[(i + 1) % n]
    const l = Math.hypot(bx - ax, by - ay) || 1e-6
    return [((by - ay) * volta) / l, (-(bx - ax) * volta) / l]
  })
  const planos: number[] = []
  const plano = (nx: number, ny: number, [px, py]: Ponto, recuo: number): void => {
    planos.push(nx, ny, nx * px + ny * py - recuo)
  }
  lados.forEach(([nx, ny], i) => {
    plano(nx, ny, pontos[i], 0)
    const [mx, my] = lados[(i + n - 1) % n]
    const quina = 1 - (nx * mx + ny * my)
    if (quina < 0.06) return
    const l = Math.hypot(nx + mx, ny + my) || 1e-6
    // O canto agudo perde mais: com o corte de todos ele virava espeto na ponta da ponte.
    plano((nx + mx) / l, (ny + my) / l, pontos[i], canto * (quina < 1 ? quina : 1 + (quina - 1) * 2))
  })
  return Float64Array.from(planos)
}

interface Grade {
  readonly D: Float32Array
  readonly L: Float32Array
  readonly Q: Uint16Array
}

/** Mede as pedras na grade: em cada célula fica a pedra mais perto. */
function assentar(pedras: readonly Pedra[], luz: Ponto, { meiaJunta, torto = 1.6, macio = 0.8, fundura = 5.5, sem }: OpcoesDoMosaico, passo: number, x0: number, y0: number, W: number, H: number): Grade {
  const D = new Float32Array(W * H).fill(LONGE)
  const L = new Float32Array(W * H)
  const Q = new Uint16Array(W * H).fill(NENHUMA)
  // O tremor da beira só é medido nas células que alguma pedra alcança.
  const TA = new Float32Array(W * H).fill(NaN)
  const TB = new Float32Array(W * H)
  const PLANOS = pedras.map(planosDaPedra)
  pedras.forEach((p, numero) => {
    const planos = PLANOS[numero]
    const xs = p.pontos.map((q) => q[0])
    const ys = p.pontos.map((q) => q[1])
    const i0 = Math.max(0, Math.floor((Math.min(...xs) - SOBRA - x0) / passo))
    const i1 = Math.min(W - 1, Math.ceil((Math.max(...xs) + SOBRA - x0) / passo))
    const j0 = Math.max(0, Math.floor((Math.min(...ys) - SOBRA - y0) / passo))
    const j1 = Math.min(H - 1, Math.ceil((Math.max(...ys) + SOBRA - y0) / passo))
    for (let j = j0; j <= j1; j += 1) {
      const y = y0 + j * passo
      for (let i = i0, k = j * W + i0; i <= i1; i += 1, k += 1) {
        if (TA[k] !== TA[k]) {
          const x = x0 + i * passo
          TA[k] = x + torto * ruido(x * 0.17 + sem, y * 0.17)
          TB[k] = y + torto * ruido(x * 0.17 + 71, y * 0.17 + sem)
        }
        const a = TA[k]
        const b = TB[k]
        const teto = D[k] - meiaJunta
        let d = -LONGE
        for (let e = 0; e < planos.length && d < teto; e += 3) {
          const v = planos[e] * a + planos[e + 1] * b - planos[e + 2]
          if (v > d) d = v
        }
        if (d >= teto) continue
        D[k] = d + meiaJunta
        Q[k] = numero
      }
    }
  })
  // A normal do chanfro: a do lado mais perto, puxada pelos que passam a menos de `macio` dele. Só perto da beira.
  for (let k = 0; k < D.length; k += 1) {
    if (Q[k] === NENHUMA) Q[k] = 0
    else if (D[k] > -fundura) {
      const planos = PLANOS[Q[k]]
      const daqui = D[k] - meiaJunta - macio
      let nx = 0
      let ny = 0
      for (let e = 0; e < planos.length; e += 3) {
        const peso = planos[e] * TA[k] + planos[e + 1] * TB[k] - planos[e + 2] - daqui
        if (peso <= 0) continue
        nx += planos[e] * peso
        ny += planos[e + 1] * peso
      }
      const cai = QUEDA / (Math.sqrt(nx * nx + ny * ny) || 1)
      L[k] = tomDoPlano(luz, -nx * cai, -ny * cai) - TOM_DO_TAMPO
    }
  }
  return { D, L, Q }
}

/** Junta as pedras numa forma só. A grade é feita na primeira leitura, já dentro da fila que pinta, e não ao montar a cena. */
export function mosaico(pedras: readonly Pedra[], luz: Ponto, o: OpcoesDoMosaico): Mosaico {
  const { passo = 1, engorda = 0 } = o
  const b = [Infinity, Infinity, -Infinity, -Infinity]
  for (const p of pedras) {
    for (const [x, y] of p.pontos) {
      b[0] = Math.min(b[0], x)
      b[1] = Math.min(b[1], y)
      b[2] = Math.max(b[2], x)
      b[3] = Math.max(b[3], y)
    }
  }
  if (pedras.length === 0) b.fill(0)
  const [x0, y0] = [b[0] - SOBRA, b[1] - SOBRA]
  const W = Math.ceil((b[2] + SOBRA - x0) / passo) + 2
  const H = Math.ceil((b[3] + SOBRA - y0) / passo) + 2
  const [inv, fimX, fimY] = [1 / passo, W - 1.001, H - 1.001]
  let grade: Grade | null = null
  // O último ponto lido: ele, a distância e o peso das quatro células em volta. Num vetor, e não em variáveis soltas: a
  // forma é lida centenas de milhares de vezes por imagem, e cada número solto guardado custava uma alocação.
  const U = new Float64Array([NaN, NaN, 0, 1, 0, 0, 0])
  let k = 0
  const ler = (x: number, y: number): number => {
    if (x === U[0] && y === U[1]) return U[2]
    grade ??= assentar(pedras, luz, o, passo, x0, y0, W, H)
    const { D } = grade
    const gx = preso((x - x0) * inv, 0, fimX)
    const gy = preso((y - y0) * inv, 0, fimY)
    const i = gx | 0
    const j = gy | 0
    const fx = gx - i
    const fy = gy - j
    k = j * W + i
    U[0] = x
    U[1] = y
    U[6] = fx * fy
    U[5] = fy - U[6]
    U[4] = fx - U[6]
    U[3] = 1 - fx - U[5]
    U[2] = D[k] * U[3] + D[k + 1] * U[4] + D[k + W] * U[5] + D[k + W + 1] * U[6]
    return U[2]
  }
  const pesar = (G: Float32Array): number => G[k] * U[3] + G[k + 1] * U[4] + G[k + W] * U[5] + G[k + W + 1] * U[6]
  const doTorto = (o.torto ?? 1.6) / 2 + engorda
  const caixa: Caixa = [b[0] - doTorto, b[1] - doTorto, b[2] + doTorto, b[3] + doTorto]
  return {
    pedras,
    forma: { b: caixa, d: engorda === 0 ? ler : (x, y) => ler(x, y) - engorda },
    ler,
    luz: () => (grade === null ? 0 : pesar(grade.L)),
    qual: () => (grade === null ? 0 : grade.Q[k + (U[4] + U[6] > 0.5 ? 1 : 0) + (U[5] + U[6] > 0.5 ? W : 0)]),
    camada(conta) {
      let G: Float32Array | null = null
      return () => {
        if (grade === null) return 0
        if (G === null) {
          G = new Float32Array(W * H)
          for (let j = 0, n = 0; j < H; j += 1) {
            for (let i = 0; i < W; i += 1, n += 1) if (grade.D[n] < SOBRA) G[n] = conta(x0 + i * passo, y0 + j * passo, grade.D[n], grade.Q[n])
          }
        }
        return pesar(G)
      }
    },
  }
}

// ---------- a pintura da pedra ----------

/** O verde das juntas, apagado. */
export const MUSGO: Rgb = [0x6f, 0x7d, 0x4b]
/** O fio claro da quina que olha para a luz (px) e quanto ele clareia. */
const FIO = 0.95
const LUZ_DO_FIO = 0.34
/** O tom mais claro e o mais escuro a que uma pedra chega, em volta dos três da família. */
const TOM_MAXIMO = 1.2

export interface Calcamento {
  readonly tons: TonsDaPedra
  /** O tom da camada (-1 = a sombra da família, 0 = o meio, 1 = a luz), a largura do chanfro (px) e a força dele. */
  readonly tom: number
  readonly chanfro: number
  readonly relevo: number
  /** Em quantos px o chanfro vira tampo: sem ela, uma quina viva; larga como o chanfro, a pedrinha redonda. */
  readonly quina?: number
  readonly junta: Rgb
  readonly sem: number
  /** De 0 a 1: quanto o musgo tomou as juntas. */
  readonly musgo?: number
  /** O tom a mais num ponto da ponte: o meio gasto, a beira clara, o fio escuro no pé da mureta. */
  readonly noLugar?: (a: number, b: number) => number
  readonly riscos?: readonly Risco[]
}

/** Os três tons, o chanfro, a junta e o musgo de um mosaico. */
export function pintarPedras(m: Mosaico, q: Calcamento): Risco {
  const { tons: [escuro, meio, claro], chanfro, relevo, quina = 0, junta, noLugar, riscos = [], musgo = 0 } = q
  const QUENTE = Float32Array.from(m.pedras, (p) => p.quente ?? 0)
  const [s1, s2] = [(q.sem * 1.73) % 211, (q.sem * 2.91) % 197]
  const pega = 0.4 - 0.34 * musgo
  const tomDali = m.camada((a, b, _d, n) => q.tom + (m.pedras[n].tom ?? 0) + ruido(a * 0.065 + s1, b * 0.065 + s2) * 0.5 + (noLugar === undefined ? 0 : noLugar(a, b)))
  // O musgo nasce na junta e só depois sobe para o tampo.
  const verdeDali = musgo > 0 ? m.camada((a, b, d) => passoSuave(pega, pega + 0.2, ruido(a * 0.04 + s2, b * 0.04 + s1) + 0.5 * ruido(a * 0.19 + s1, b * 0.19 + s2) + (d > -2.2 ? 0.17 : 0))) : null
  return (a, b, s, escala) => {
    const d = m.ler(a, b)
    const daQuina = -d - chanfro
    const noTampo = preso(daQuina * (quina * escala > 1 ? 1 / quina : escala) + 0.5, 0, 1)
    const doLado = noTampo < 1 || daQuina < FIO ? m.luz() : 0
    let t = tomDali() + ruido(a * 0.33 + s2, b * 0.33 + s1) * 0.3 + doLado * relevo * (1 - noTampo)
    if (quina === 0 && daQuina > 0 && daQuina < FIO && doLado > 0) t += LUZ_DO_FIO * doLado * (1 - daQuina / FIO)
    const ponta = t >= 0 ? claro : escuro
    const forca = preso(t < 0 ? -t : t, 0, TOM_MAXIMO)
    const quente = QUENTE[m.qual()]
    s[0] = (meio[0] + (ponta[0] - meio[0]) * forca) * (1 + quente)
    s[1] = meio[1] + (ponta[1] - meio[1]) * forca
    s[2] = (meio[2] + (ponta[2] - meio[2]) * forca) * (1 - quente)
    for (const risco of riscos) risco(a, b, s, escala)
    const naJunta = preso(d * escala + 0.5, 0, 1)
    if (naJunta > 0) tingir(s, junta, naJunta)
    if (verdeDali !== null) tingir(s, MUSGO, verdeDali() * (naJunta > 0.5 ? 0.62 : 0.5))
  }
}

// ---------- como as pedras se repartem ----------

/** O pedaço do polígono convexo do lado de dentro da reta `nx a + ny b = onde`. */
export function aparado(p: readonly Ponto[], nx: number, ny: number, onde: number): Ponto[] {
  const saida: Ponto[] = []
  p.forEach(([ax, ay], i) => {
    const [bx, by] = p[(i + 1) % p.length]
    const [da, db] = [nx * ax + ny * ay - onde, nx * bx + ny * by - onde]
    if (da <= 0) saida.push([ax, ay])
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) saida.push([ax + ((bx - ax) * da) / (da - db), ay + ((by - ay) * da) / (da - db)])
  })
  return saida
}

export function meioDaPedra(p: readonly Ponto[]): Ponto {
  let [x, y] = [0, 0]
  for (const q of p) {
    x += q[0] / p.length
    y += q[1] / p.length
  }
  return [x, y]
}

/** Reparte a caixa entre as sementes de uma malha desencontrada e tremida, de `[la, lb]` px por pedra: cada pedra é o que está mais perto da semente dela. */
export function repartir([x0, y0, x1, y1]: Caixa, [la, lb]: Ponto, treme: number, sem: number): Ponto[][] {
  const colunas = Math.max(1, Math.round((x1 - x0) / la))
  const linhas = Math.max(1, Math.round((y1 - y0) / lb))
  const [da, db] = [(x1 - x0) / colunas, (y1 - y0) / linhas]
  const largura = colunas + 2
  const sementes: Ponto[] = []
  for (let j = -1; j <= linhas; j += 1) {
    for (let i = -1; i <= colunas; i += 1) {
      const k = (j + 1) * 211 + i
      sementes.push([x0 + (i + 0.5 + (j % 2 === 0 ? 0 : 0.5) + (hash(k, sem, 5101) - 0.5) * treme) * da, y0 + (j + 0.5 + (hash(k, sem, 5102) - 0.5) * treme) * db])
    }
  }
  const saida: Ponto[][] = []
  sementes.forEach(([ax, ay], qual) => {
    let p: Ponto[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
    const coluna = qual % largura
    // Só as vizinhas da malha chegam a tocar a pedra: comparar com todas pesava na pedrinha, que tem centenas.
    for (let j = -2; j <= 2 && p.length >= 3; j += 1) {
      for (let i = Math.max(-2, -coluna); i <= Math.min(2, largura - 1 - coluna) && p.length >= 3; i += 1) {
        const outra = sementes[qual + j * largura + i]
        if (outra === undefined || (i === 0 && j === 0)) continue
        const [dx, dy] = [outra[0] - ax, outra[1] - ay]
        p = aparado(p, dx, dy, (dx * (ax + outra[0]) + dy * (ay + outra[1])) / 2)
      }
    }
    if (p.length >= 3) saida.push(p)
  })
  return saida
}

/** Parte a pedra em duas, de través no lado comprido: é o que dá o encontro em T do lajeado torto. */
export function partirAoMeio(p: readonly Ponto[], sem: number): [Ponto[], Ponto[]] {
  let maior = 0
  let rumo = 0
  for (let i = 0; i < p.length; i += 1) {
    for (let j = i + 1; j < p.length; j += 1) {
      const l = Math.hypot(p[j][0] - p[i][0], p[j][1] - p[i][1])
      if (l <= maior) continue
      maior = l
      rumo = Math.atan2(p[j][1] - p[i][1], p[j][0] - p[i][0])
    }
  }
  const [cx, cy] = meioDaPedra(p)
  const [nx, ny] = [Math.cos(rumo + (hash(1, sem, 5103) - 0.5) * 0.5), Math.sin(rumo + (hash(1, sem, 5103) - 0.5) * 0.5)]
  const onde = nx * cx + ny * cy + (hash(2, sem, 5103) - 0.5) * maior * 0.2
  return [aparado(p, nx, ny, onde), aparado(p, -nx, -ny, -onde)]
}

/** Uma pedra de quatro lados em volta de (a, b), girada, com cada canto um nada fora do lugar. */
export function blocoEm(a: number, b: number, meioA: number, meioB: number, ang: number, sem: number, torto = 1): Ponto[] {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const fora = (i: number, k: number): number => (hash(i, sem, 5110 + k) - 0.5) * 2 * torto
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([x, y], i): Ponto => {
    const [u, v] = [x * meioA + fora(i, 0), y * meioB + fora(i, 1)]
    return [a + u * co - v * si, b + u * si + v * co]
  })
}

// ---------- as madeiras ----------

/** O corte da tábua, onde o miolo da madeira aparece. */
export const CORTE = rgb('#ead9b4')
/** O cinza que o tempo deixa na ponta da tábua, e o escuro da racha. */
const CINZA = rgb('#8a857a')
const FUNDO_DA_RACHA = rgb('#3d3028')
/** O escuro das pontes de madeira: pardo frio. Com o da nogueira, as frestas avermelhavam. */
export const ESCURO_DA_PONTE = rgb('#483c33')
/**
 * O escuro debaixo do tabuado, por cima da sombra no chão: as frestas são vazadas e a água aparece por elas. Mais forte que
 * isto, a soma com a sombra passava do ponto em que o motor levanta o escuro: a beira do vão saía pontilhada, e o vão de uma
 * tábua que falta virava uma chapa cinza.
 */
export const ALFA_DO_VAO = 0.3

/** Os cinco tons de madeira da família, da velha clara à nova. */
export interface MadeirasDaPonte {
  readonly velha: Rgb
  readonly gasta: Rgb
  readonly funda: Rgb
  readonly nova: Rgb
  readonly novaEscura: Rgb
}

const VELHA = rgb('#8a7560')
const GASTA = rgb('#6e5745')
const FUNDA = rgb('#4d3c30')
const NOVA = rgb('#b9895f')
const NOVA_ESCURA = rgb('#8d6239')
/** Quanto a madeira escolhida puxa os tons da família: a velha perde a cor com o tempo e fica mais perto da de todas. */
const PUXA_A_VELHA = 0.6
const CANAL_DA_MADEIRA = 222

export function madeirasDaPonte(m: MaterialDaPeca): MadeirasDaPonte {
  const partida = materialDaPeca('carvalho').rgb
  const puxada = (cor: Rgb, quanto: number): Rgb => {
    const v = [0, 1, 2].map((i) => cor[i] * (1 + (m.rgb[i] / partida[i] - 1) * quanto))
    const k = Math.min(1, CANAL_DA_MADEIRA / Math.max(...v))
    return [v[0] * k, v[1] * k, v[2] * k]
  }
  return { velha: puxada(VELHA, PUXA_A_VELHA), gasta: puxada(GASTA, PUXA_A_VELHA), funda: puxada(FUNDA, PUXA_A_VELHA), nova: puxada(NOVA, 1), novaEscura: puxada(NOVA_ESCURA, 1) }
}

export const vezes = (cor: Rgb, k: number): Rgb => [cor[0] * k, cor[1] * k, cor[2] * k]

// ---------- a prancha ----------

/** A ponta da prancha: cortada a serra, comida pelo tempo ou partida em lascas. */
export type Ponta = 'serrada' | 'gasta' | 'lascada'

export interface Prancha {
  /** O meio dela, o rumo do comprimento (rad), o meio comprimento e a meia largura (px). */
  readonly a: number
  readonly b: number
  readonly ang: number
  readonly meio: number
  readonly meia: number
  readonly cor: Rgb
  readonly sem: number
  readonly pontas?: readonly [Ponta, Ponta]
  /** Os pregos, no referencial dela (ao longo, de través). */
  readonly pregos?: readonly Ponto[]
  readonly bisel?: number
  readonly projeta?: Projecao
  /** Quanto a beira entra, no máximo (px). */
  readonly roida?: number
  /** Quanto do filete claro do corte aparece nas pontas (0 a 1). */
  readonly corte?: number
  /** A força do veio (1 = a da prancha velha). */
  readonly veio?: number
  /** A luz a mais num ponto da ponte: a trilha das rodas, a sombra de um canto. */
  readonly noLugar?: (a: number, b: number) => number
  /** Pinta por cima da madeira, no referencial da prancha (a laca, o pó). */
  readonly porCima?: Risco
}

/** Em quantos pedaços a beira e a ponta são guardadas. */
const PARTES_DA_BEIRA = 30
const PARTES_DA_PONTA = 26
/** Quanto da quina a prancha perde (px). */
const QUINA = 0.9

/** Quanto falta para o comprimento cheio em cada ponto da ponta (px), de uma beira à outra. */
function recuosDaPonta(ponta: Ponta, meia: number, sem: number): Float32Array {
  const sorte = (i: number): number => hash(i, sem, 5121)
  const n = PARTES_DA_PONTA
  const vies = (sorte(0) - 0.5) * 2.6
  const entalhe = sorte(1) < 0.4 ? [(sorte(2) - 0.5) * 1.1, 1.4 + 2.4 * sorte(3)] : [0, 0]
  // As tiras da ponta lascada: onde cada uma começa, até onde vai e para que lado pende.
  const tiras = Array.from({ length: 5 }, (_, i) => [i / 5 + (i === 0 ? 0 : (sorte(10 + i) - 0.5) * 0.13), sorte(20 + i), sorte(30 + i) - 0.5] as const)
  return Float32Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * 2 - 1
    const reta = Math.max(0, vies * t) + 0.5 * sorte(40 + i)
    if (ponta === 'serrada') return reta
    if (ponta === 'gasta') return reta + 3 * Math.max(0, Math.abs(t) - 0.66) * (t < 0 ? 0.6 + sorte(4) : 0.6 + sorte(5)) + entalhe[1] * Math.max(0, 1 - Math.abs(t - entalhe[0]) / 0.26)
    const u = (t + 1) / 2
    const tira = tiras.reduce((dela, q) => (u >= q[0] ? q : dela), tiras[0])
    return meia * (0.15 + 1.15 * tira[1]) + (u - tira[0] - 0.1) * tira[2] * meia * 5
  })
}

/** Os fios do veio, de uma beira à outra: a luz de cada quarto de px. */
const POR_PX = 4
const FOLGA_DO_VEIO = 5

function fiosDoVeio(meia: number, sem: number): Float32Array {
  const V = new Float32Array(Math.ceil((meia + FOLGA_DO_VEIO) * 2 * POR_PX) + 2)
  for (let i = 0; i < V.length; i += 1) V[i] = ruido((i / POR_PX) * 0.3 + sem * 1.7, 5.3) * 0.2
  for (let v = 1.2 + 3 * hash(1, sem, 5131), k = 0; v < meia * 2 + 3; k += 1) {
    const [funda, larga] = [0.09 + 0.17 * hash(k, sem, 5132) ** 2, 0.42 + 0.45 * hash(k, sem, 5133)]
    const onde = (v + FOLGA_DO_VEIO) * POR_PX
    for (let i = Math.max(0, Math.floor(onde - 9)); i < Math.min(V.length, onde + 9); i += 1) V[i] -= funda * Math.exp(-(((i - onde) / POR_PX / larga) ** 2))
    v += 2.4 + 4.6 * hash(k, sem, 5134)
  }
  return V
}

const CABECA_DO_PREGO = rgb('#4a4643')
const FERRUGEM = rgb('#74452b')
/** Até onde a ponta desbotou, o filete do corte (px). */
const PONTA_CINZA = 15
const FILETE = 2
/** O canal mais claro a que o filete chega, já com a luz. */
const CLARO_DO_FILETE = 214

/** Põe a prancha na cena e devolve a forma dela, no referencial da ponte. */
export function porPrancha(P: Ponte, q: Prancha): Forma {
  const { a: ca, b: cb, meio, meia, sem, pregos = [], corte = 1, veio: forcaDoVeio = 1, noLugar, porCima } = q
  const [co, si] = [Math.cos(q.ang), Math.sin(q.ang)]
  const [n, m] = [PARTES_DA_BEIRA, PARTES_DA_PONTA]
  const roida = q.roida ?? 1.1
  const beira = (lado: number): Float32Array => Float32Array.from({ length: n + 1 }, (_, i) => meia - roida * (0.5 + ruido(((i / n) * 2 * meio) * 0.05 + sem * 3.1, lado * 7.7 + 0.5)) - (hash(i, sem + lado, 5141) > 0.955 ? 1.1 : 0))
  const [cima, baixo] = [beira(0), beira(1)]
  const fins = (q.pontas ?? ['serrada', 'serrada']).map((ponta, k) => recuosDaPonta(ponta, meia, sem + k * 37).map((r) => meio - Math.max(0, r)))
  // Na lasca a linha da ponta é quase a do veio: a distância encolhe com a subida dela, senão a beira serrilha.
  const jeitos = fins.map((F) => Float32Array.from({ length: m }, (_, j) => 1 / Math.sqrt(1 + (((F[j + 1] - F[j]) * m) / (2 * meia)) ** 2)))
  const [ku, kv] = [n / (2 * meio), m / (2 * meia)]
  /** Até onde a prancha vai no ponto `v`, do lado `u` dela. */
  const fimEm = (u: number, v: number): number => {
    const g = preso((v + meia) * kv, 0, m - 0.001)
    const j = g | 0
    const F = u < 0 ? fins[0] : fins[1]
    return F[j] + (F[j + 1] - F[j]) * (g - j)
  }
  const [ha, hb] = [Math.abs(co) * meio + Math.abs(si) * meia, Math.abs(si) * meio + Math.abs(co) * meia]
  const forma: Forma = {
    b: [ca - ha, cb - hb, ca + ha, cb + hb],
    d(a, b) {
      const dx = a - ca
      const dy = b - cb
      const u = dx * co + dy * si
      const v = dy * co - dx * si
      const gu = preso((u + meio) * ku, 0, n - 0.001)
      const i = gu | 0
      const B = v < 0 ? cima : baixo
      const dv = (v < 0 ? -v : v) - (B[i] + (B[i + 1] - B[i]) * (gu - i))
      const gv = preso((v + meia) * kv, 0, m - 0.001)
      const j = gv | 0
      const F = u < 0 ? fins[0] : fins[1]
      const du = ((u < 0 ? -u : u) - (F[j] + (F[j + 1] - F[j]) * (gv - j))) * (u < 0 ? jeitos[0] : jeitos[1])[j]
      const naQuina = (du + dv) * 0.7071 + QUINA
      const reto = du > dv ? du : dv
      return naQuina > reto ? naQuina : reto
    },
  }
  // O filete já nasce descontado da luz que bate naquela ponta: a que olha para ela estouraria em branco.
  const filetes = [0, Math.PI].map((volta) => {
    const daLuz = [-0.8, 0, 0.8].map((quina) => claridade(P.luz, 1.3 * Math.cos(q.ang + volta + quina), 1.3 * Math.sin(q.ang + volta + quina)))
    return vezes(CORTE, Math.min(1, CLARO_DO_FILETE / (CORTE[0] * (1 + Math.max(...daLuz)))))
  })
  const V = fiosDoVeio(meia, sem)
  const T = Float32Array.from({ length: n + 1 }, (_, i) => ruido(((i / n) * 2 * meio) * 0.022 + sem * 2.3, 3.3) * meia * 0.6)
  const no: Ponto | null = hash(3, sem, 5131) < 0.42 ? [(hash(4, sem, 5131) - 0.5) * meio * 1.5, (hash(5, sem, 5131) - 0.5) * meia * 1.1] : null
  const raioDoNo = Math.min(2.2, meia * 0.2)
  const rachas = [0, 1].map((k) => (hash(k, sem, 5135) > 0.55 ? null : ([(hash(k, sem, 5136) - 0.5) * meia * 1.3, 5 + 20 * hash(k, sem, 5137) ** 1.5] as const)))
  const [s1, s2] = [(sem * 1.31) % 199, (sem * 2.77) % 187]
  P.por(forma, liso(q.cor), { bisel: q.bisel ?? 1.4, contorno: 0.2, projeta: q.projeta }, (a, b, s, escala) => {
    const dx = a - ca
    const dy = b - cb
    const u = dx * co + dy * si
    const v = dy * co - dx * si
    const gu = preso((u + meio) * ku, 0, n - 0.001)
    let f = v + T[gu | 0] + (T[(gu | 0) + 1] - T[gu | 0]) * (gu - (gu | 0))
    let luz = 0
    if (no !== null) {
      // O veio abre em volta do nó.
      const du = (u - no[0]) / (raioDoNo * 4)
      if (du < 1 && du > -1) {
        const abre = (1 - du * du) ** 2
        const db = f - no[1]
        f -= (db < 0 ? -1 : 1) * raioDoNo * 1.3 * abre * (1 / (1 + ((db * db) / (raioDoNo * raioDoNo)) * 0.4))
        const r2 = ((u - no[0]) * (u - no[0]) * 0.5 + (v - no[1]) * (v - no[1])) / (raioDoNo * raioDoNo)
        if (r2 < 1.5) luz -= 0.36 * passoSuave(1.4, 0.4, r2)
      }
    }
    const g = preso((f + meia + FOLGA_DO_VEIO) * POR_PX, 0, V.length - 1.001)
    const fio = V[g | 0] + (V[(g | 0) + 1] - V[g | 0]) * (g - (g | 0))
    const some = 0.7 + 1.3 * ruido(u * 0.031 + s1, f * 0.17 + s2)
    luz += forcaDoVeio * (fio * (some < 0.15 ? 0.15 : some) + ruido(u * 0.05 + s2, v * 0.11 + s1) * 0.17)
    if (noLugar !== undefined) luz += noLugar(a, b)
    const ate = fimEm(u, v) - (u < 0 ? -u : u)
    if (ate < 26) {
      const racha = rachas[u < 0 ? 0 : 1]
      if (racha !== null && ate < racha[1]) luz -= 0.5 * passoSuave(0.9, 0.2, Math.abs(f - racha[0]) + 0.55 * (ate / racha[1]))
      if (ate < PONTA_CINZA) tingir(s, CINZA, 0.34 * (1 - ate / PONTA_CINZA))
      if (ate < FILETE + 0.6 && corte > 0) {
        const claro = corte * preso((FILETE - ate) * escala * 0.7 + 0.5, 0, 1)
        tingir(s, u < 0 ? filetes[0] : filetes[1], 0.86 * claro)
        luz *= 1 - (luz > 0 ? 1 : 0.7) * claro
      }
    }
    for (const [pu, pv] of pregos) {
      const [du, dv] = [u - pu, v - pv]
      if (du > 7 || du < -4 || dv > 3 || dv < -3) continue
      const r2 = du * du + dv * dv
      tingir(s, FERRUGEM, 0.34 * Math.exp(-(du * du) / (du > 0 ? 14 : 5) - (dv * dv) / 1.8))
      if (r2 < 3.4) tingir(s, CABECA_DO_PREGO, 0.9 * passoSuave(1.9, 0.9, Math.sqrt(r2)))
    }
    s[3] += luz
    porCima?.(u, v, s, escala)
  })
  return forma
}

/** Uma racha ao comprido na viga: o fio fundo, aberto no meio e fechado nas pontas. */
export function rachaAoComprido(u0: number, u1: number, v0: number, meia: number, sem: number): Risco {
  const [meioDela, metade] = [(u0 + u1) / 2, (u1 - u0) / 2]
  return (u, v, s) => {
    const t = (u - meioDela) / metade
    if (t < -1 || t > 1) return
    const longe = Math.abs(v - v0 - 2.6 * ruido(u * 0.06 + sem, 2.2))
    if (longe < meia + 0.7) tingir(s, FUNDO_DA_RACHA, 0.75 * passoSuave(meia * (1 - t * t) + 0.45, meia * (1 - t * t) - 0.3, longe))
  }
}

// ---------- o pilarete ----------

/** O topo serrado de um pilarete quadrado, em volta de (a, b): os anéis saem de um miolo fora do meio, para não virar alvo. */
export function porPilarete(P: Ponte, { a, b, meio, cor, sem, alto, ang = 0 }: { readonly a: number; readonly b: number; readonly meio: number; readonly cor: Rgb; readonly sem: number; readonly alto: number; readonly ang?: number }): void {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const quadrado = (h: number, r: number): Forma => {
    const caixaDele = h * (Math.abs(co) + Math.abs(si))
    return {
      b: [a - caixaDele, b - caixaDele, a + caixaDele, b + caixaDele],
      d(x, y) {
        const qx = Math.abs((x - a) * co + (y - b) * si) - h + r
        const qy = Math.abs((y - b) * co - (x - a) * si) - h + r
        const [ox, oy] = [qx > 0 ? qx : 0, qy > 0 ? qy : 0]
        const dentro = qx > qy ? qx : qy
        return Math.sqrt(ox * ox + oy * oy) + (dentro < 0 ? dentro : 0) - r
      },
    }
  }
  P.por(quadrado(meio, 2), liso(cor), { bisel: 2.4, contorno: 0.2, projeta: { dist: alto * 0.36, forca: 0.44, suave: 1.6 } }, (x, y, s) => { s[3] += ruido(x * 0.3 + sem, y * 0.3) * 0.2 })
  const rumo = hash(1, sem, 5151) * VOLTA
  const [ma, mb] = [a + Math.cos(rumo) * meio * 0.45, b + Math.sin(rumo) * meio * 0.45]
  const topo: Rgb = [CORTE[0] * 0.62 + cor[0] * 0.33, CORTE[1] * 0.62 + cor[1] * 0.33, CORTE[2] * 0.62 + cor[2] * 0.33]
  const racha = rumo + Math.PI + (hash(2, sem, 5151) - 0.5) * 1.2
  P.por(quadrado(meio - 2.6, 1.4), liso(topo), { bisel: 0.8, contorno: 0.14 }, (x, y, s) => {
    const [dx, dy] = [x - ma, y - mb]
    const r = Math.sqrt(dx * dx + dy * dy * 1.12) + 1.8 * ruido(x * 0.16 + sem, y * 0.16)
    const volta = r / 3.7
    const doFio = Math.abs(volta - Math.round(volta)) * 3.7
    let luz = ruido(x * 0.12 + sem, y * 0.12) * 0.2 - 0.17 * passoSuave(1.25, 0.35, doFio)
    if (r < 1.7) luz -= 0.2
    let da = Math.atan2(dy, dx) - racha - 0.3 * ruido(r * 0.2 + sem, 1.1)
    da -= Math.round(da / VOLTA) * VOLTA
    if (r > 2) luz -= 0.5 * passoSuave(0.5 + r * 0.045, 0.1, Math.abs(da) * r)
    s[3] += luz
  })
}
