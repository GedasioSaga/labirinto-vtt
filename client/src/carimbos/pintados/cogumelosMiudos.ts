/**
 * COGUMELOS MIÚDOS (22/12/2026): a família de chapéus que nasce no pé de árvore, no toco, na pedra e no canto da parede.
 * Cor de tijolo, cor de creme ou vermelhos de pintas claras; em família, aos pares, um só ou num rastro de miúdos.
 *
 * Como lê a 25% de zoom: um punhado de pontos de tamanhos misturados, de miolo escuro e beira clara, encostados uns nos
 * outros; o rastro lê como uma linha torta de bolinhas.
 *
 * O chapéu se reconhece de cima por três coisas: a cor do miolo que escorre pelas fibras até a margem clara, a beira que
 * vira para baixo e escurece, e um chapéu cobrindo a beira do outro. Não serviram: o chapéu liso (lia como botão e tomate),
 * as pregas iguais até a beira (tampinha de garrafa), a rachadura em todos (folha de ninfeia) e a sombra de um no outro por
 * multiplicação (o claro ficava cinza). O pé nunca aparece de lado: quem tombou está de cabeça para baixo, com as lamelas.
 *
 * O rastro é um oitavo de volta: oito dele, um em cada giro, a 0,96 casa do mesmo meio, fecham uma roda de fadas.
 */
import { hash, rgb, type Rgb } from '../../texturas/ruido'
import { elipseGirada } from '../../texturas/meioTermo/moveis/formas'
import { contato, ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, sorteioDaPeca, VOLTA } from './_folha'
import { aprontarChapeu, emDegraus, fibraDoChapeu, LUGAR, naSombra, pintarDaEscada, rampa, type ChapeuPronto, type Corte } from './_cogumelosELuzes'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56

interface Especie {
  /** Seis tons, da beira na sombra ao alto na luz. */
  readonly escada: readonly Rgb[]
  /** O degrau do corpo do chapéu, em luz neutra. */
  readonly tom: number
  /** Quantos degraus o domo sobe e desce com a luz. */
  readonly ganho: number
  /** Quanto o umbigo do meio se levanta. */
  readonly umbigo: number
  /** O miolo: até onde vai (fração do raio) e quantos degraus muda. */
  readonly miolo: readonly [ate: number, degraus: number]
  /** A margem clara: de onde vem (fração do raio) e quantos degraus clareia. */
  readonly margem: readonly [desde: number, degraus: number]
  /** Quantos degraus a fibra risca. */
  readonly fibra: number
  readonly pintas?: true
  /** O escuro em que o motor levanta o fundo da peça. */
  readonly fundo: Rgb
}

const TIJOLO: Especie = { escada: ['#5c312a', '#7b3d33', '#9d4f40', '#b9694f', '#d1977a', '#e4c4a4'].map(rgb), tom: 2.1, ganho: 1.5, umbigo: 0.4, miolo: [0.44, -0.9], margem: [0.7, 1.9], fibra: 0.7, fundo: [0x68, 0x3a, 0x32] }
const CREME: Especie = { escada: ['#7c6440', '#a08455', '#c4a97a', '#d8c49a', '#e8d8b0', '#f0e3c2'].map(rgb), tom: 3, ganho: 1.7, umbigo: 0.4, miolo: [0.42, -1.7], margem: [0.7, 0.4], fibra: 1.1, fundo: [0x7c, 0x66, 0x44] }
const TERRA: Especie = { escada: ['#5a3a32', '#7a5145', '#9c6c5c', '#b58a79', '#cba899', '#dec4b8'].map(rgb), tom: 2.4, ganho: 1.6, umbigo: 0.4, miolo: [0.46, -1.4], margem: [0.5, 1.1], fibra: 0.9, fundo: [0x5e, 0x3e, 0x35] }
const PINTADO: Especie = { escada: ['#6e2a29', '#903531', '#b0463b', '#c25f4e', '#d17c69', '#e0a08e'].map(rgb), tom: 2.4, ganho: 1.9, umbigo: 0, miolo: [0, 0], margem: [0.8, 0.4], fibra: 0.6, pintas: true, fundo: [0x6e, 0x30, 0x2c] }

const PINTA: Rgb = rgb('#eee4d0')
/** A lamela e o pé de quem caiu de cabeça para baixo, do vão à crista. */
const LAMELA: readonly Rgb[] = ['#846647', '#ad8e65', '#d0b88d', '#e5d3ab', '#f0e4c6'].map(rgb)

/** A luz dos móveis (`motor.ts`). */
const [LX, LY, LZ] = [-0.62, -0.48, 0.62]

/** Quanto clareia a face que se inclina `inclina` para o lado de fora do ponto, contra a face chata (0). */
function luzNoDomo(inclina: number): number {
  return (inclina * (LUGAR[3] * LX + LUGAR[4] * LY) + LZ) / Math.sqrt(1 + inclina * inclina) / LZ - 1
}

/** O domo: quase chato no alto e cada vez mais em pé até a beira. */
function inclinaDoDomo(longe: number): number {
  return 0.05 + 0.45 * longe + 0.9 * longe * longe * longe
}

/** Quantos degraus a sombra de um chapéu desce o que está por baixo, e a meia largura da beira dela (px). */
const DEGRAUS_DA_SOMBRA = 1.9
const MEIA_BEIRA_DA_SOMBRA = 1

/** De 0 a 1, quanto o ponto está na sombra dos chapéus de cima. A sombra desce na escada da espécie: multiplicada, o claro ficava cinza. */
function sombraDosDeCima(acima: readonly ChapeuPronto[], x: number, y: number): number {
  let k = 0
  for (const { forma, raio } of acima) {
    const dist = 0.7 + raio * 0.2
    const [sx, sy] = [x + LUZ_X * dist, y + LUZ_Y * dist]
    const [x0, y0, x1, y1] = forma.b
    if (sx < x0 - 1 || sx > x1 + 1 || sy < y0 - 1 || sy > y1 + 1) continue
    k = Math.max(k, rampa(-MEIA_BEIRA_DA_SOMBRA, MEIA_BEIRA_DA_SOMBRA, -forma.d(sx, sy)))
  }
  return k
}

function texturaDoChapeu(p: ChapeuPronto, e: Especie, acima: readonly ChapeuPronto[]): Textura {
  const semente = p.semente
  const marca = e.fibra * Math.min(1, p.raio / 7)
  const [ate, degrausDoMiolo] = e.miolo
  const [desde, degrausDaMargem] = e.margem
  return (_u, _v, x, y, _p, s) => {
    p.lugar(x, y)
    const longe = LUGAR[0]
    const fibra = fibraDoChapeu(p)
    const doUmbigo = e.umbigo * Math.max(0, 1 - Math.abs(longe - 0.2) / 0.14)
    let tom = e.tom + e.ganho * luzNoDomo(doUmbigo + inclinaDoDomo(longe)) + ruido(x * 0.3 + semente * 7.7, y * 0.3) * 0.5
    // A cor do meio escorre pelas fibras para dentro da margem clara.
    if (ate > 0) tom += degrausDoMiolo * (1 - rampa(ate * 0.5, ate * 1.5, longe + 0.2 * fibra))
    tom += degrausDaMargem * rampa(desde - 0.18, desde + 0.18, longe + 0.3 * fibra)
    tom += marca * fibra * rampa(0.25, 0.7, longe)
    const escuro = naSombra()
    // O brilho: uma meia-lua do lado da luz, a meio caminho da beira.
    const daMeiaLua = (longe - 0.52) / 0.2
    if (escuro < 0.4 && daMeiaLua > -1 && daMeiaLua < 1) tom += (1 - daMeiaLua * daMeiaLua) * (1 - escuro / 0.4) * (0.65 + fibra)
    if (longe > 0.9) tom -= (longe - 0.9) * 10 * (0.6 + 1.2 * escuro)
    tom -= DEGRAUS_DA_SOMBRA * sombraDosDeCima(acima, x, y)
    pintarDaEscada(e.escada, emDegraus(tom, 0.42), s)
  }
}

/** O chapéu de cabeça para baixo: a tigela de lamelas, clara do lado contrário ao da luz, com a sombra do pé. */
function texturaDaLamela(p: ChapeuPronto, pe: ChapeuPronto): Textura {
  const lamelas = Math.max(12, Math.round(p.raio * 2.7))
  return (_u, _v, x, y, _p, s) => {
    p.lugar(x, y)
    const longe = LUGAR[0]
    const risco = Math.cos(Math.atan2(LUGAR[2], LUGAR[1]) * lamelas + p.semente)
    const tom = 2.3 + 1.2 * luzNoDomo(-0.6 * longe) + 0.55 * risco * rampa(0.2, 0.6, longe) - 0.6 * (1 - rampa(0.2, 0.7, longe)) - 1.1 * sombraDosDeCima([pe], x, y)
    pintarDaEscada(LAMELA, tom, s)
  }
}

/** A ponta arrancada do pé: clara no meio, e o lado dele na sombra. */
function texturaDoPe(p: ChapeuPronto): Textura {
  return (_u, _v, x, y, _p, s) => {
    p.lugar(x, y)
    pintarDaEscada(LAMELA, LUGAR[0] < 0.62 ? 3.6 : 2.7 - 1.7 * naSombra(), s)
  }
}

/** O que aconteceu com ele: `mordido` por lesma na beira, ou `virado` de cabeça para baixo. */
type Sina = 'mordido' | 'virado'
/** Um cogumelo no desenho: onde e o raio, em frações do meio do quadro. */
type Posto = readonly [x: number, y: number, raio: number, sina?: Sina]

interface Cogumelo {
  readonly x: number
  readonly y: number
  readonly raio: number
  readonly rumo: number
  readonly pende: number
  readonly semente: number
}

/** Do raio (px) em diante a beira racha. */
const RAIO_QUE_RACHA = 5

/** As falhas da beira: nenhuma, uma ou duas rachaduras finas e, se foi mordido, a boca da lesma. */
function cortesDe(q: Cogumelo, mordido: boolean): Corte[] {
  const sorte = (i: number, k: number): number => hash(q.semente * 7 + i, k, 7012)
  const cortes: Corte[] = []
  if (mordido) cortes.push({ onde: sorte(0, 1) * VOLTA, meia: 0.24, fundo: 0.24 })
  if (q.raio < RAIO_QUE_RACHA) return cortes
  const quantas = Math.floor(sorte(1, 2) * 2.4)
  for (let i = 0; i < quantas; i += 1) cortes.push({ onde: (sorte(2, 3) + (i + 0.5 * sorte(i, 4)) / quantas) * VOLTA, meia: 0.45 / q.raio + 0.02, fundo: 0.07 + 0.08 * sorte(i, 5) })
  return cortes
}

function porChapeu(c: ContextoDoCarimbo, cena: Cena, e: Especie, p: ChapeuPronto, acima: readonly ChapeuPronto[]): void {
  cena.sombras.push(contato(p.forma, 0.26))
  cena.partes.push(
    c.peca(p.forma, { classe: 'liso', rgb: e.escada[3] }, {
      textura: texturaDoChapeu(p, e, acima),
      bisel: Math.min(0.9, p.raio * 0.18),
      contorno: 0.12,
      semente: 10 + (p.semente % 97),
    }),
  )
  if (e.pintas === true) porPintas(c, cena, p)
}

function porVirado(c: ContextoDoCarimbo, cena: Cena, e: Especie, q: Cogumelo, fora: ChapeuPronto): void {
  const dentro = aprontarChapeu({ ...q, raio: q.raio * 0.84, torto: 0.02, cortes: [] })
  cena.sombras.push(contato(fora.forma, 0.26))
  // O pé, curto e gordo, pende um pouco para fora do meio: do alto se vê a ponta arrancada dele.
  const [x0, y0] = dentro.ponto(0.2, q.rumo + 0.9)
  const pe = aprontarChapeu({ x: x0, y: y0, raio: q.raio * 0.33, rumo: q.rumo + 0.9, pende: 0.5, torto: 0.05, cortes: [], semente: q.semente + 9 })
  const n = q.semente % 97
  cena.partes.push(
    c.peca(fora.forma, { classe: 'liso', rgb: e.escada[2] }, { bisel: 0.8, contorno: 0.12, semente: 10 + n }),
    c.peca(dentro.forma, { classe: 'liso', rgb: LAMELA[2] }, { textura: texturaDaLamela(dentro, pe), bisel: 0, contorno: 0.16, semente: 30 + n }),
    c.peca(pe.forma, { classe: 'liso', rgb: LAMELA[3] }, { textura: texturaDoPe(pe), bisel: 0, contorno: 0.14, semente: 50 + n }),
  )
}

/** O ângulo que nunca repete a volta: espalha as pintas por igual sem que duas se alinhem. */
const ANGULO_DE_OURO = 2.39996
/** As pintas: maiores no alto, miúdas e achatadas ao chegar à beira. */
function porPintas(c: ContextoDoCarimbo, cena: Cena, p: ChapeuPronto): void {
  const sorte = sorteioDaPeca(p.semente, 7300)
  const quantas = Math.max(4, Math.min(10, Math.round(p.raio * 0.95)))
  const comeco = sorte(9, 1) * VOLTA
  const [ax, ay] = p.ponto(0, 0)
  for (let i = 0; i < quantas; i += 1) {
    const longe = Math.min(0.88, Math.sqrt((i + 0.25) / quantas) * 0.92 + 0.07 * (sorte(i, 3) - 0.5))
    const [x, y] = p.ponto(longe, comeco + i * ANGULO_DE_OURO + 0.9 * (sorte(i, 2) - 0.5))
    const r = Math.max(0.62, p.raio * (0.19 - 0.09 * longe) * (0.6 + 0.85 * sorte(i, 4)))
    const inclina = inclinaDoDomo(longe)
    const forma = elipseGirada(x, y, r / Math.sqrt(1 + inclina * inclina), r * (0.9 + 0.3 * sorte(i, 5)), Math.atan2(y - ay, x - ax))
    cena.partes.push(c.peca(forma, { classe: 'liso', rgb: PINTA }, { bisel: Math.min(0.55, r * 0.4), contorno: 0.1, semente: 200 + ((p.semente * 12) % 700) + i, projeta: { dist: 0.6, forca: 0.32, suave: 0.6 } }))
  }
}

function porFamilia(c: ContextoDoCarimbo, cena: Cena, postos: readonly Posto[], meio: number, e: Especie, salto: number): void {
  cena.corDoPiso = e.fundo
  const sorte = sorteioDaPeca(c.semente, 7100 + salto)
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  // O pequeno primeiro: o grande é mais alto e cobre a beira dele.
  const ordem = postos.map((posto, numero) => ({ posto, numero })).sort((a, b) => a.posto[2] - b.posto[2])
  const familia = ordem.map(({ posto: [fx, fy, fr, sina], numero }) => {
    const x = (fx * co - fy * si) * meio
    const y = (fx * si + fy * co) * meio
    const longe = Math.hypot(fx, fy)
    // Cada um pende para fora da família; o do meio fica de pé.
    const rumo = (longe > 0.12 ? Math.atan2(y, x) : sorte(numero, 1) * VOLTA) + (sorte(numero, 2) - 0.5) * 1.2
    const pende = Math.min(0.6, 0.1 + 0.5 * longe + 0.26 * (sorte(numero, 3) - 0.3))
    const q: Cogumelo = { x, y, raio: fr * meio, rumo, pende: sina === 'virado' ? 0.15 : pende, semente: (c.semente + salto) * 31 + numero }
    return { q, sina, pronto: aprontarChapeu({ ...q, torto: 0.022, cortes: cortesDe(q, sina === 'mordido') }) }
  })
  const prontos = familia.map(({ pronto }) => pronto)
  familia.forEach(({ q, sina, pronto }, i) => {
    if (sina === 'virado') porVirado(c, cena, e, q, pronto)
    else porChapeu(c, cena, e, pronto, prontos.slice(i + 1))
  })
}

/** As oito famílias: um ou dois grandes, os médios por baixo da beira deles e os miúdos fugindo. */
const FAMILIAS: readonly (readonly Posto[])[] = [
  [[-0.14, -0.14, 0.38], [0.34, 0.06, 0.27], [-0.02, 0.4, 0.24], [0.4, 0.44, 0.15], [-0.52, 0.32, 0.14], [0.62, -0.32, 0.1]],
  [[0.2, -0.16, 0.37], [-0.3, 0.08, 0.28, 'mordido'], [-0.02, 0.42, 0.2], [0.44, 0.36, 0.14], [-0.44, -0.44, 0.23, 'virado']],
  [[-0.16, -0.3, 0.29], [0.28, -0.02, 0.31], [-0.22, 0.22, 0.24], [0.2, 0.48, 0.15], [-0.58, -0.02, 0.11]],
  [[0, -0.06, 0.35], [0.42, 0.14, 0.2], [0.2, 0.42, 0.22], [-0.18, 0.44, 0.16], [-0.42, 0.18, 0.19], [0.46, -0.3, 0.13], [-0.62, 0.5, 0.09]],
  [[-0.1, -0.08, 0.39, 'mordido'], [0.38, 0.26, 0.23], [-0.48, 0.48, 0.15]],
  [[-0.4, -0.28, 0.27], [-0.06, -0.42, 0.2], [-0.2, 0.04, 0.19], [0.38, 0.3, 0.23], [0.16, 0.54, 0.16], [0.66, 0.5, 0.1], [0.6, -0.02, 0.1]],
  [[0.36, -0.36, 0.32], [0, -0.1, 0.28], [-0.3, 0.2, 0.23], [-0.48, 0.48, 0.16], [0.4, 0.34, 0.23, 'virado']],
  [[-0.26, 0.14, 0.34], [0.2, -0.1, 0.3], [0.24, 0.4, 0.23], [-0.22, -0.4, 0.18], [0.64, -0.36, 0.13], [-0.02, 0.74, 0.09]],
]

/** O raio (px) da volta do rastro: oito dele, um em cada giro, fecham uma roda de duas casas. */
const VOLTA_DO_RASTRO = 55
/** Onde ficam os três ninhos do rastro, em graus da volta. */
const NINHOS_DO_RASTRO = [-13.5, 0.5, 14] as const

/** O rastro: três ninhos de dois a quatro miúdos num pedaço de roda. */
function rastro(semente: number, meio: number): Posto[] {
  const sorte = sorteioDaPeca(semente, 7500)
  const postos: Posto[] = []
  NINHOS_DO_RASTRO.forEach((graus, n) => {
    const a = ((graus + 5 * (sorte(n, 1) - 0.5) - 90) * Math.PI) / 180
    const fora = VOLTA_DO_RASTRO + 5 * (sorte(n, 2) - 0.5)
    const [nx, ny] = [Math.cos(a) * fora, Math.sin(a) * fora + VOLTA_DO_RASTRO * 0.98]
    const quantos = 2 + Math.floor(sorte(n, 3) * 2.4)
    const grande = 3.7 + 1.6 * sorte(n, 4)
    postos.push([nx / meio, ny / meio, grande / meio])
    let rumo = sorte(n, 5) * VOLTA
    for (let i = 1; i < quantos; i += 1) {
      const raio = 2.2 + 1.3 * sorte(n * 5 + i, 6)
      const longe = grande + raio + (sorte(n * 5 + i, 7) < 0.6 ? -0.9 : 1.4)
      postos.push([(nx + Math.cos(rumo) * longe) / meio, (ny + Math.sin(rumo) * longe) / meio, raio / meio])
      rumo += 1.5 + 1.8 * sorte(n * 5 + i, 8)
    }
  })
  return postos
}

const SOZINHOS = Array.from({ length: 8 }, (_, k): readonly Posto[] => [k % 4 === 1 ? [0, 0, 0.86, 'mordido'] : [0, 0, 0.86]])
const PARES: readonly (readonly Posto[])[] = [
  [[-0.22, -0.1, 0.56], [0.42, 0.24, 0.38]],
  [[-0.24, 0.12, 0.5], [0.34, -0.2, 0.46]],
  [[-0.3, -0.04, 0.5, 'mordido'], [0.4, 0.1, 0.42]],
  [[-0.14, 0, 0.58], [0.5, 0.26, 0.3]],
  [[-0.26, 0.14, 0.5], [0.34, -0.14, 0.44]],
  [[-0.2, -0.16, 0.54], [0.3, 0.38, 0.36]],
  [[-0.16, 0.06, 0.58, 'mordido'], [0.5, -0.28, 0.28]],
  [[-0.32, 0.08, 0.46], [0.3, -0.12, 0.5]],
]

const ALTURA = 0.1

/** `salto` muda a família que cai em cada giro: duas espécies lado a lado não repetem o mesmo arranjo. */
function cogumelos(id: string, nome: string, casas: number, postosDe: (semente: number, meio: number) => readonly Posto[], e: Especie, salto: number): CarimboPintado {
  const meio = (casas * PX) / 2
  return carimboPintado({ id, nome, casas, altura: ALTURA, sombra: 'deitada', montar: (c, cena) => porFamilia(c, cena, postosDe(c.semente + salto, meio), meio, e, salto) })
}

const daFamilia = (semente: number): readonly Posto[] => FAMILIAS[semente % FAMILIAS.length]

export const carimbo = cogumelos('cogumelos-miudos', 'Cogumelos miúdos', 0.9, daFamilia, TIJOLO, 0)
export const creme = cogumelos('cogumelos-miudos-creme', 'Cogumelos claros', 0.9, daFamilia, CREME, 3)
export const emRastro = cogumelos('cogumelos-miudos-rastro', 'Rastro de cogumelos', 0.9, rastro, TERRA, 1)
export const sozinho = cogumelos('cogumelos-miudos-um', 'Cogumelo sozinho', 0.42, (semente) => SOZINHOS[semente % 8], TIJOLO, 40)
export const par = cogumelos('cogumelos-miudos-par', 'Par de cogumelos', 0.6, (semente) => PARES[semente % 8], TIJOLO, 16)
export const pintados = cogumelos('cogumelos-miudos-pintados', 'Cogumelos pintados', 0.9, daFamilia, PINTADO, 5)

export const paleta: readonly Rgb[] = [...TIJOLO.escada, ...CREME.escada, ...TERRA.escada, ...PINTADO.escada, ...LAMELA, PINTA]
