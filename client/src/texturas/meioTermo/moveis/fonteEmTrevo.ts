/**
 * FONTE EM TREVO vista de cima (22/12/2026, item 16 do goal): três lóbulos iguais, com mureta de blocos, a água parada dentro
 * e, no meio, um montinho de pedras redondas com uma peça pontuda em cima, de onde escorrem três fios, um para cada lóbulo.
 * Vai em par, uma de cada lado da escadaria, ou sozinha na praça.
 *
 * Como lê a 25% de zoom: um trevo azul de beira clara. O que o separa do chafariz é a SILHUETA, e por isso as dobras entre um
 * lóbulo e outro são fundas e têm sempre uma junta bem no vinco: com a pedra passando por cima da dobra, o trevo virava uma
 * bacia redonda amassada.
 *
 * A água é pintada em três faixas, da beira clara ao fundo: em degradê liso ela lia como vidro. Parada, só tem onda onde os
 * fios caem, e um risco de céu do lado contrário ao da luz.
 *
 * A mureta e o tanque são UMA textura (cada pedra uma peça punha uma emenda por cima da outra na dobra); o montinho e os fios
 * são peças, porque fazem sombra na água.
 */
import type { Rgb } from '../../ruido'
import { emGrade } from '../../../carimbos/pintados/_chaoSujo'
import { ESCURO_DA_PEDRA } from './apoioDasReferencias'
import { liso, tingir, traco } from './apoioDosLivrosEPapeis'
import { limitar } from './apoioDosArcosDePedra'
import { semEstourar } from './apoioDosFardosSacosEVasos'
import { porTom, tonsDaRuina } from './apoioDaRuinaDePedra'
import type { TonsDaPedra } from './pedraPartida'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { cadeia, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type Projecao, type Textura } from './motor'
import { naTela } from './pilhaDeFatias'
import {
  acharNoAnel,
  corDaJunta,
  criarAnel,
  desenharNaTela,
  JEITO,
  medirPedra,
  naMalha,
  NO_ANEL,
  pintarFace,
  pintarPedra,
  porGrao,
  porMusgo,
  quantoEntra,
  ruidosDaPedra,
  rumoDe,
  sombrear,
  virada,
  type Anel,
  type JeitoDaPedra,
} from './apoioDasPlataformasRedondas'

/** A altura da mureta, em casas (`alturaDaSombra`). */
export const ALTURA_DA_FONTE = 0.4
/** Meia pegada de 2,6 casas (px): as medidas abaixo são dela e crescem com a peça. */
const MEIA_PEGADA = 72.8
/** O raio de um lóbulo por fora, e a que distância do meio da fonte fica o meio dele. */
const RAIO = 42
const LONGE = 30
const MURETA = 11.2
/** O que se vê da face de fora, embaixo, e da de dentro, em cima (px). */
const FACE = 7.5
const FACE_DE_DENTRO = 5
/** O comprimento de um bloco da mureta (px). */
const BLOCO = 25
const RAIZ_DE_3 = Math.sqrt(3)

// ---------- a planta ----------

/** As pedras da mureta que faltam: em que lóbulo, e de que a que número. */
interface Abertura {
  readonly lobulo: number
  readonly de: number
  readonly ate: number
}

export interface PlantaDaFonte {
  readonly cx: number
  readonly cy: number
  /** Px por px da pegada de partida, de lado e de alto, e o menor dos dois. */
  readonly sx: number
  readonly sy: number
  readonly k: number
  /** O meio de cada lóbulo, a partir do meio da fonte, na tela. */
  readonly lobulos: readonly Ponto[]
  readonly aneis: readonly Anel[]
  /** O raio de dentro da mureta. */
  readonly oco: number
  readonly sem: number
  readonly quartos: number
  readonly abertura?: Abertura
}

/** `aberto` = o lóbulo que perdeu as pedras do meio da mureta. */
export function plantaDaFonte(t: ContextoDoMovel, quartos: number, sem: number, gasto = 0.1, aberto?: number): PlantaDaFonte {
  const [sx, sy] = [t.hw / MEIA_PEGADA, t.hh / MEIA_PEGADA]
  const k = Math.min(sx, sy)
  // Na fonte grande a pedra fica do tamanho dela: a mureta engorda menos que a bacia, e ganha mais blocos.
  const mureta = MURETA * k ** -0.35
  const oco = RAIO - mureta
  const lobulos = [-90, 30, 150].map((graus): Ponto => {
    const a = (graus * Math.PI) / 180
    return naTela(Math.cos(a) * LONGE, Math.sin(a) * LONGE, quartos)
  })
  // Até onde o arco de um lóbulo vai antes de entrar no vizinho.
  const naDobra = LONGE / 2 + Math.sqrt(RAIO * RAIO - LONGE * LONGE * 0.75)
  const arco = Math.atan2((naDobra * RAIZ_DE_3) / 2, naDobra / 2 - LONGE)
  const n = Math.max(3, Math.round((2 * arco * (RAIO - mureta / 2) * k) / BLOCO))
  const aneis = lobulos.map(([x, y], i) => {
    const meio = Math.atan2(y, x)
    // Uma junta a cada bloco e, atrás, dentro do tanque, uma que ninguém vê: ela separa a primeira pedra da última.
    const rumos = Array.from({ length: n - 1 }, (_, j) => meio + arco * (-1 + (2 * (j + 1 + 0.22 * Math.sin(sem + i * 5 + j * 3))) / n))
    return criarAnel({ de: oco, ate: RAIO, pedra: BLOCO, sem: sem + i * 17, gasto, varia: 0.3, rumos: [...rumos, meio + Math.PI] })
  })
  const xs = lobulos.map((l) => l[0])
  const ys = lobulos.map((l) => l[1])
  return {
    cx: (-(Math.min(...xs) + Math.max(...xs)) / 2) * sx,
    cy: (-(Math.min(...ys) + Math.max(...ys) + FACE) / 2) * sy,
    sx,
    sy,
    k,
    lobulos,
    aneis,
    oco,
    sem,
    quartos,
    abertura: aberto === undefined ? undefined : { lobulo: aberto, de: Math.round(n * 0.2), ate: Math.round(n * 0.2) + Math.round(n * 0.4) - 1 },
  }
}

// ---------- as medidas ----------

/** O lóbulo em que o ponto está, a distância ao meio dele, o rumo a partir dali e quanto falta para a dobra com o vizinho. */
export const TREVO = { i: 0, r: 0, ux: 0, uy: 0, daDobra: 0 }

export function medirTrevo({ lobulos }: PlantaDaFonte, px: number, py: number): void {
  let menor = Infinity
  let segundo = Infinity
  let i = 0
  for (let k = 0; k < 3; k += 1) {
    const dx = px - lobulos[k][0]
    const dy = py - lobulos[k][1]
    const r2 = dx * dx + dy * dy
    if (r2 < menor) {
      segundo = menor
      menor = r2
      i = k
    } else if (r2 < segundo) segundo = r2
  }
  const r = Math.sqrt(menor) || 1e-6
  TREVO.i = i
  TREVO.r = r
  TREVO.ux = (px - lobulos[i][0]) / r
  TREVO.uy = (py - lobulos[i][1]) / r
  TREVO.daDobra = (segundo - menor) / (2 * LONGE * RAIZ_DE_3)
}

/** O ponto dentro do tanque: a distância até a mureta e para onde ela fica. */
export interface NoTanque {
  readonly x: number
  readonly y: number
  /** O ponto a partir do meio da fonte, na medida de partida. */
  readonly px: number
  readonly py: number
  /** Px até a parede do tanque (negativo no leito da pedra que falta), já sem a face dela que aparece em cima. */
  readonly w: number
  readonly nx: number
  readonly ny: number
  readonly treme: number
}

const TANQUE: { -readonly [K in keyof NoTanque]: number } = { x: 0, y: 0, px: 0, py: 0, w: 0, nx: 0, ny: 0, treme: 0 }

/** Mede em `TANQUE` a distância até a parede: no meio da fonte a conta do círculo mais perto dava a beira. */
function medirTanque({ lobulos, oco }: PlantaDaFonte, px: number, py: number): void {
  let menor = Infinity
  // O vinco de dentro fica no rumo contrário ao de cada lóbulo.
  const vinco = LONGE / 2 + Math.sqrt(Math.max(0, oco * oco - LONGE * LONGE * 0.75))
  for (let k = 0; k < 3; k += 1) {
    const [lx, ly] = lobulos[k]
    const dx = px - lx
    const dy = py - ly
    const r = Math.sqrt(dx * dx + dy * dy) || 1e-6
    // Só vale o arco que existe: o resto do círculo está dentro da água. E vale o mais perto, dos dois lados dele: ao lado do
    // vinco o ponto está fora do círculo do vizinho, e com sinal essa distância ganhava da parede de verdade.
    const noVinco = vinco / 2 - LONGE
    const daParede = Math.abs(oco - r)
    if ((dx * lx + dy * ly) / LONGE > (noVinco / oco) * r && daParede < menor) {
      menor = daParede
      TANQUE.nx = dx / r
      TANQUE.ny = dy / r
    }
    const qx = (-lx / LONGE) * vinco - px
    const qy = (-ly / LONGE) * vinco - py
    const l = Math.sqrt(qx * qx + qy * qy) || 1e-6
    if (l < menor) {
      menor = l
      TANQUE.nx = qx / l
      TANQUE.ny = qy / l
    }
  }
  TANQUE.w = menor
}

/** O tanque numa malha: a distância até a parede e para onde ela fica, na medida de partida. */
function tanqueNaMalha(q: PlantaDaFonte): Readonly<Record<'w' | 'nx' | 'ny', (px: number, py: number) => number>> {
  const longe = LONGE + RAIO
  const de = (qual: 'w' | 'nx' | 'ny'): ((px: number, py: number) => number) =>
    emGrade([-longe, -longe, longe, longe], 1.5, (px, py) => {
      medirTanque(q, px, py)
      return TANQUE[qual]
    }).d
  return { w: de('w'), nx: de('nx'), ny: de('ny') }
}

// ---------- a forma ----------

/** Daqui para dentro (px) só importa que é dentro. */
const PERTO = 9

export function formaDaFonte(q: PlantaDaFonte): Forma {
  const { cx, cy, sx, sy, k, lobulos, aneis, abertura, sem } = q
  const face = FACE * k
  const topo = (dx: number, dy: number): number => {
    medirTrevo(q, dx / sx, dy / sy)
    let d = (TREVO.r - RAIO) * k
    if (d <= -PERTO) return d
    const rumo = rumoDe(TREVO.uy, TREVO.ux)
    d += quantoEntra(aneis[TREVO.i], rumo)
    // Sem a pedra, a beira que sobrou é a do leito dela, mais para dentro e roída.
    if (abertura !== undefined && naAbertura(q, abertura, rumo)) d += (3.4 + 7 * (ruido(dx * 0.16 + sem, dy * 0.16) + 0.3)) * k
    return d
  }
  const xs = lobulos.map((l) => l[0])
  const ys = lobulos.map((l) => l[1])
  return {
    b: [cx + (Math.min(...xs) - RAIO) * sx, cy + (Math.min(...ys) - RAIO) * sy, cx + (Math.max(...xs) + RAIO) * sx, cy + (Math.max(...ys) + RAIO) * sy + face],
    d(x, y) {
      const dx = x - cx
      const dy = y - cy
      const d = topo(dx, dy)
      if (d <= -PERTO) return d
      return Math.min(d, topo(dx, dy - face * 0.5), topo(dx, dy - face))
    },
  }
}

/** A pedra deste rumo é uma das que faltam? O lóbulo é o de `TREVO`. */
function naAbertura({ aneis }: PlantaDaFonte, { lobulo, de, ate }: Abertura, rumo: number): boolean {
  if (TREVO.i !== lobulo) return false
  acharNoAnel(aneis[lobulo], rumo)
  return NO_ANEL.k >= de && NO_ANEL.k <= ate
}

// ---------- a água ----------

/** Do raso junto da mureta ao fundo, e a luz do céu nela. */
const AGUA_DA_BEIRA: Rgb = [0x7f, 0xb2, 0xc0]
const AGUA: Rgb = [0x5b, 0x8f, 0x9e]
const AGUA_DO_FUNDO: Rgb = [0x40, 0x70, 0x7e]
export const LUZ_DA_AGUA: Rgb = [0xcf, 0xe6, 0xea]
/** Onde o fio de cada lóbulo cai, a partir do meio da fonte (px). */
export const CAI = 25

/** De 0 a 1 sem quina nas pontas. */
export const macio = (v: number): number => {
  const k = limitar(v, 0, 1)
  return k * k * (3 - 2 * k)
}

/** Pinta o fundo do tanque: recebe o ponto medido e escreve a cor. */
export type Fundo = (s: Float32Array, m: NoTanque, escala: number, q: PlantaDaFonte) => void

export const aguaParada: Fundo = (s, m, escala, q) => {
  const onda = 5.5 * ruido(m.x * 0.05 + 3, m.y * 0.05) + 2.4 * m.treme
  const doMeio = macio((m.w + onda - 3) / 3)
  const doFundo = macio((m.w + onda - 10) / 4)
  for (let i = 0; i < 3; i += 1) {
    const raso = AGUA_DA_BEIRA[i] + (AGUA[i] - AGUA_DA_BEIRA[i]) * doMeio
    s[i] = raso + (AGUA_DO_FUNDO[i] - raso) * doFundo
  }
  // O risco do céu acompanha a mureta do lado contrário ao da luz, em pedaços.
  const contraLuz = limitar(0.5 - 1.6 * virada(m.nx, m.ny), 0, 1)
  tingir(s, LUZ_DA_AGUA, 0.62 * contraLuz * traco(m.w - 7 - 2.5 * m.treme, 0.65, escala) * limitar(5 * ruido(m.x * 0.075 + 9, m.y * 0.075), 0, 1))
  ondasDosFios(s, m, escala, q)
}

/** Os anéis de onde cada fio cai, abertos aqui e ali. */
function ondasDosFios(s: Float32Array, m: NoTanque, escala: number, { lobulos, k }: PlantaDaFonte): void {
  for (const [lx, ly] of lobulos) {
    const dx = m.px - (lx / LONGE) * CAI
    const dy = m.py - (ly / LONGE) * CAI
    const e = Math.sqrt(dx * dx + dy * dy) * k
    if (e > 13) continue
    const falha = 0.62 + 1.6 * ruido(m.x * 0.21, m.y * 0.21 + 5)
    tingir(s, LUZ_DA_AGUA, limitar(falha, 0, 1) * (0.62 * traco(e - 4.6 - m.treme, 0.62, escala) + 0.42 * traco(e - 9.4 - 1.6 * m.treme, 0.55, escala)))
  }
}

// ---------- a pintura ----------

const TREME = 1.1
const TOM_DA_MURETA = 0.46
const JEITO_DA_MURETA: JeitoDaPedra = { ...JEITO, chanfro: 2.2 }
/** A sombra da mureta na água: o alcance (px) em toda a volta, o que ganha do lado da luz e a força. */
const SOMBRA = 1.2
const SOMBRA_DO_LADO_DA_LUZ = 6.4
const FORCA_DA_SOMBRA = 0.42
/** Até onde da parede do tanque a medida é a exata, e não a da malha (px). */
const PAREDE_PERTO = 8
/** O meio da fonte, debaixo do montinho, é sempre tanque. */
const MEIO = 20

export interface ExtrasDaFonte {
  readonly fundo?: Fundo
  /** Quanto limo há nas juntas e no pé, de 0 a 1. */
  readonly musgo?: number
}

function texturaDaFonte(q: PlantaDaFonte, tons: TonsDaPedra, e: ExtrasDaFonte): Textura {
  const { cx, cy, sx, sy, k, aneis, oco, sem, lobulos, abertura } = q
  const longe = LONGE + RAIO
  const ruidos = ruidosDaPedra([cx - longe * sx, cy - longe * sy, cx + longe * sx, cy + longe * sy], sem)
  const tanque = tanqueNaMalha(q)
  const { fundo = aguaParada, musgo = 0.14 } = e
  const junta = corDaJunta(tons)
  const face = FACE * k
  const faceDeDentro = FACE_DE_DENTRO * k
  return (_u, _v, x, y, _p, s, escala) => {
    const treme = ruidos.treme(x, y)
    const px = (x - cx) / sx
    const py = (y - cy) / sy
    medirTrevo(q, px, py)
    const { i, r, ux, uy, daDobra } = TREVO
    const rumo = rumoDe(uy, ux)
    const anel = aneis[i]
    const daLuz = virada(ux, uy)
    const aberto = abertura !== undefined && naAbertura(q, abertura, rumo)
    const fora = (RAIO - r) * k - quantoEntra(anel, rumo)
    const dentro = (r - oco) * k
    const naPedra = dentro > 0 && px * px + py * py > MEIO * MEIO
    if (naPedra && !aberto) {
      porGrao(s, x, y, sem)
      acharNoAnel(anel, rumo)
      let antes = NO_ANEL.antes * r * k - TREME * treme
      let depois = NO_ANEL.depois * r * k + TREME * treme
      const dobra = daDobra * k
      if (lobulos[i][0] * uy - lobulos[i][1] * ux > 0) depois = Math.min(depois, dobra)
      else antes = Math.min(antes, dobra)
      if (fora < 0) {
        // A face de fora: as juntas descem por ela, e o limo sobe do chão.
        const desce = -fora / (0.6 + face * Math.max(0, uy))
        pintarFace(s, tons, desce, daLuz, 1)
        sombrear(s, 0.34 * limitar(1.3 - Math.min(antes, depois), 0, 1))
        porMusgo(s, x, y, limitar(1.5 * (musgo - 0.3 + 0.35 * desce + 1.3 * ruido(x * 0.06, y * 0.06 + sem)), 0, 1))
        return
      }
      const pedra = anel.pedras[NO_ANEL.k]
      const mancha = ruidos.nuvem(x, y) + 0.5 * treme
      medirPedra(dentro, fora, antes, depois, ux, uy, 2.4)
      pintarPedra(s, tons, junta, TOM_DA_MURETA + pedra.tom + (pedra.pendeAoLongo * (antes - depois)) / (antes + depois) + 0.36 * mancha, escala, JEITO_DA_MURETA)
      s[0] *= 1 + pedra.quente
      s[2] *= 1 - pedra.quente
      porMusgo(s, x, y, limitar(2.2 * (musgo - 0.5 + 1.5 * ruido(x * 0.045 + 3, y * 0.045 + sem)) - Math.min(antes, depois) / 3 + 0.9 * treme, 0, 1))
      pintarFace(s, tons, 0, daLuz, limitar(0.5 - fora * escala, 0, 1))
      semEstourar(s)
      return
    }
    // O tanque: a face de dentro da mureta aparece em cima, e a sombra dela cai na água do lado da luz.
    // Junto da parede a conta é a exata: na malha, a face de dentro saía serrilhada perto do vinco.
    const naConta = naPedra || tanque.w(px, py) < PAREDE_PERTO
    if (naConta) medirTanque(q, px, py)
    const nx = naConta ? TANQUE.nx : tanque.nx(px, py)
    const ny = naConta ? TANQUE.ny : tanque.ny(px, py)
    const w = naPedra ? -dentro : (naConta ? TANQUE.w : tanque.w(px, py)) * k
    const largo = naPedra ? 0 : 0.4 + faceDeDentro * Math.max(0, -ny)
    TANQUE.x = x
    TANQUE.y = y
    TANQUE.px = px
    TANQUE.py = py
    TANQUE.treme = treme
    TANQUE.nx = nx
    TANQUE.ny = ny
    TANQUE.w = w - largo
    fundo(s, TANQUE, escala, q)
    if (naPedra) {
      if (fora < 0) pintarFace(s, tons, 0.6, daLuz, 1)
      semEstourar(s)
      return
    }
    const daParede = virada(nx, ny)
    const cai = 1 - (w - largo) / (SOMBRA + SOMBRA_DO_LADO_DA_LUZ * Math.max(0, daParede))
    if (cai > 0) sombrear(s, FORCA_DA_SOMBRA * Math.min(1, cai) ** 0.8)
    if (largo > 0.7) {
      const naFace = limitar((largo - w) * escala + 0.5, 0, 1)
      if (naFace > 0) {
        pintarFace(s, tons, w / largo, virada(-nx, -ny), naFace)
        s[3] += 0.16 * treme * naFace
      }
    }
    semEstourar(s)
  }
}

// ---------- o montinho ----------

interface Seixo {
  readonly x: number
  readonly y: number
  readonly a: number
  readonly b: number
  readonly ang: number
  readonly tom: number
  readonly sem: number
  readonly projeta: Projecao
}

/** Uma pedra redonda: o alto claro, que cai para a beira, e a volta escura do lado da sombra. */
function porSeixo(t: ContextoDoMovel, tela: Cena, { x: cx, y: cy, a, b, ang, tom, sem, projeta }: Seixo, tons: TonsDaPedra): void {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const forma: Forma = {
    b: [cx - a - 1, cy - a - 1, cx + a + 1, cy + a + 1],
    d(x, y) {
      const u = ((x - cx) * co + (y - cy) * si) / a
      const v = ((y - cy) * co - (x - cx) * si) / b
      return (Math.sqrt(u * u + v * v) - 1) * b + 0.8 * ruido(x * 0.24 + sem, y * 0.24)
    },
  }
  tela.partes.push(
    t.peca(forma, t.m.pedra, {
      tabua: 0,
      bisel: 0.9,
      contorno: 0.16,
      semente: sem,
      projeta,
      textura: (_u, _v, x, y, _p, s) => {
        const u = ((x - cx) * co + (y - cy) * si) / a
        const v = ((y - cy) * co - (x - cx) * si) / b
        const q = Math.sqrt(u * u + v * v)
        const [nx, ny] = [(u * co) / a - (v * si) / b, (u * si) / a + (v * co) / b]
        const l = Math.sqrt(nx * nx + ny * ny) || 1
        const cai = limitar(q * 1.15, 0, 1) ** 1.6
        porTom(s, tons, 0.62 + 1.05 * cai * virada(nx / l, ny / l) - 0.45 * cai + 0.5 * ruido(x * 0.16 + sem, y * 0.16), tom)
      },
    }),
  )
}

/** Uma pedra do montinho: onde fica o meio dela e os meios lados (px, na medida de partida), o giro e o tom. */
type PedraDoMontinho = readonly [number, number, number, number, number, number]
/** As de baixo em volta, cada uma de um tamanho (iguais, liam como pétalas), e por cima as do meio. */
const DE_BAIXO: readonly PedraDoMontinho[] = [
  [-9, -11.4, 8, 6.4, 0.5, 0.94],
  [4.6, -13.6, 5.6, 4.8, -0.2, 0.82],
  [13.2, -6.4, 7, 5.8, 1, 0.97],
  [14.6, 5.4, 5.4, 4.8, 1.4, 0.84],
  [7, 12, 8, 6.2, 0.25, 0.92],
  [-6.4, 13.4, 5.6, 4.8, -0.1, 0.86],
  [-13.8, 5.8, 7.6, 6.2, -0.9, 0.96],
]
const DE_CIMA: readonly PedraDoMontinho[] = [
  [-7.4, -1.4, 6.6, 5.6, 0.9, 1.02],
  [6.4, -4.4, 6, 5.2, -0.5, 0.93],
  [1.4, 7, 6.8, 5.2, 0.2, 1],
]
/** A peça pontuda: o raio do pé, quantos lados, quanto ele está virado e quanto a ponta sobe para o alto da tela (px). */
const PE_DA_PONTA = 9
const LADOS_DA_PONTA = 4
const VIRADA_DA_PONTA = -0.16
const SOBE = 6

/** A ponta de pedra: quatro faces que se juntam no bico, cada uma no tom de quanto olha para a luz. Com seis ela lia como mais um seixo. */
function porPonta(t: ContextoDoMovel, tela: Cena, x0: number, y0: number, k: number, tons: TonsDaPedra): void {
  const raio = PE_DA_PONTA * k
  const [bx, by] = [x0, y0 - SOBE * k]
  const passo = (Math.PI * 2) / LADOS_DA_PONTA
  const faces = Array.from({ length: LADOS_DA_PONTA }, (_, i) => {
    const [a0, a1] = [VIRADA_DA_PONTA + i * passo, VIRADA_DA_PONTA + (i + 1) * passo]
    const [x1, y1, x2, y2] = [x0 + Math.cos(a0) * raio, y0 + Math.sin(a0) * raio, x0 + Math.cos(a1) * raio, y0 + Math.sin(a1) * raio]
    return { x1, y1, x2, y2, tom: limitar(0.42 + 1.05 * virada(Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2)), -0.72, 1.1) }
  })
  /** Quanto o ponto está para dentro do lado que vai de (ax, ay) a (bx, by), no sentido da volta. */
  const paraDentro = (x: number, y: number, ax: number, ay: number, cx: number, cy: number): number => ((cx - ax) * (y - ay) - (cy - ay) * (x - ax)) / Math.hypot(cx - ax, cy - ay)
  const forma: Forma = {
    b: [x0 - raio, y0 - raio, x0 + raio, y0 + raio],
    d: (x, y) => Math.max(...faces.map((f) => -paraDentro(x, y, f.x1, f.y1, f.x2, f.y2))),
  }
  tela.partes.push(
    t.peca(forma, t.m.pedra, {
      tabua: 0,
      bisel: 0,
      contorno: 0.16,
      semente: 77,
      projeta: { dist: 8 * k, forca: 0.5, suave: 1.6 },
      textura: (_u, _v, x, y, _p, s, escala) => {
        for (const f of faces) {
          const deUm = paraDentro(x, y, f.x1, f.y1, bx, by) * -1
          const doOutro = paraDentro(x, y, bx, by, f.x2, f.y2) * -1
          if (deUm < -1e-6 || doOutro < -1e-6) continue
          porTom(s, tons, f.tom + 0.3 * ruido(x * 0.3, y * 0.3), 1.03)
          s[3] += 0.1 * Math.max(0.2, f.tom) * limitar(1.1 - Math.min(deUm, doOutro) * escala * 0.8, 0, 1)
          break
        }
        semEstourar(s)
      },
    }),
  )
}

/** Um fio de água sobre a pedra: a beira azul e o miolo quase branco. */
const BEIRA_DO_FIO: Rgb = [0x84, 0xb6, 0xc4]
const MIOLO_DO_FIO: Rgb = [0xe0, 0xef, 0xf1]

export interface OpcoesDoMontinho {
  /** Como sai o fio de cada lóbulo; `null` = não escorre nada. */
  readonly fio?: { readonly beira: Rgb; readonly miolo: Rgb } | null
  /** A peça pontuda está no lugar. */
  readonly ponta?: boolean
}

export function porMontinho(t: ContextoDoMovel, tela: Cena, q: PlantaDaFonte, tons: TonsDaPedra, { fio = { beira: BEIRA_DO_FIO, miolo: MIOLO_DO_FIO }, ponta = true }: OpcoesDoMontinho = {}): void {
  const { cx, cy, k, lobulos } = q
  const por = (lista: readonly PedraDoMontinho[], sem: number, projeta: Projecao): void => {
    const pedras = lista.map(([x, y, a, b, ang, tom], i): Seixo => {
      const [px, py] = naTela(x, y, q.quartos)
      return { x: cx + px * q.sx, y: cy + py * q.sy, a: a * k, b: b * k, ang: ang + (q.quartos * Math.PI) / 2, tom, sem: sem + i, projeta }
    })
    for (const p of pedras.sort((a, b) => a.y - b.y)) porSeixo(t, tela, p, tons)
  }
  por(DE_BAIXO, 31, { dist: 5.4 * k, forca: 0.44, suave: 1.8 })
  por(DE_CIMA, 51, { dist: 4 * k, forca: 0.42, suave: 1.4 })
  if (fio !== null) {
    lobulos.forEach(([lx, ly], i) => {
      const [ux, uy] = [lx / LONGE, ly / LONGE]
      const caminho = (ate: number): Ponto[] => [3, 9, 14, 18.5, ate].map((r, j): Ponto => {
        const torto = [0, 1.3, -0.9, 0.9, 0][j] * (i % 2 === 0 ? 1 : -1)
        return [cx + (ux * r - uy * torto) * q.sx, cy + (uy * r + ux * torto) * q.sy]
      })
      tela.partes.push(
        t.peca(cadeia(caminho(CAI + 0.6), 2 * k), liso(fio.beira), { bisel: 0, contorno: 0.05, semente: 91 + i, projeta: { dist: 1.6 * k, forca: 0.32, suave: 1 } }),
        t.peca(cadeia(caminho(CAI), 1.05 * k), liso(fio.miolo), { bisel: 0, contorno: 0, suave: 0.5, semente: 95 + i }),
      )
    })
  }
  if (ponta) porPonta(t, tela, cx, cy + 0.6 * k, k, tons)
}

// ---------- a peça ----------

/** Põe a fonte na cena da tela: a sombra, a mureta com o tanque e o que ele tem dentro. */
export function levantarFonte(t: ContextoDoMovel, tela: Cena, q: PlantaDaFonte, e: ExtrasDaFonte = {}): void {
  tela.corDoPiso = ESCURO_DA_PEDRA
  const forma = naMalha(formaDaFonte(q))
  tela.sombras.push(contato(forma, 0.3), { forma, z: ALTURA_DA_FONTE * t.g })
  tela.partes.push(t.peca(forma, t.m.pedra, { tabua: 0, bisel: 0.7, contorno: 0.15, semente: 1 + (q.sem % 997), textura: texturaDaFonte(q, tonsDaRuina(t.m.pedra), e) }))
}

export const montarFonteEmTrevo: MontarMovel = (c, cena) =>
  desenharNaTela(c, cena, (t, tela, quartos) => {
    const q = plantaDaFonte(t, quartos, 90)
    levantarFonte(t, tela, q)
    porMontinho(t, tela, q, tonsDaRuina(t.m.pedra))
  })
