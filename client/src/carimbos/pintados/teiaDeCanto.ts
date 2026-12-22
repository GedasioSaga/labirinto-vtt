/**
 * TEIA DE CANTO (22/12/2026): um quarto de teia preso numa quina de parede, visto de cima. Como lê a 25% de zoom: um
 * leque de fios claros saindo do canto. A teia que já existe (`teiaDeAranha.ts`, um móvel) é a roda inteira, que só
 * cabe no meio do vão.
 *
 * O ponto de saída fica no canto exato do quadro nos giros de 90 graus, para encaixar na quina de dois lados; nos giros
 * do meio (45, 135...) fica no meio do lado e a teia abre para os dois lados, para a parede reta. Os fios somem na
 * ponta. No piso claro o fio branco some, então cada um tem a sombra fina dele, e um véu de pó fecha o canto.
 *
 * É UMA peça só, do tamanho do quadro, cuja textura mede a distância do ponto ao fio mais perto: o resto do quadro sai
 * transparente.
 */
import { hash, rgb, type Rgb } from '../../texturas/ruido'
import { caixa } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { carimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 1.2
const MEIO = (CASAS * 56) / 2

const FIO: Rgb = rgb('#e8eae5')
const VEU: Rgb = rgb('#a9a89f')
const SOMBRA_DO_FIO: Rgb = [0x2e, 0x2c, 0x2a]

/** Meia grossura dos fios que saem do canto e das voltas (px): 0,02 casa e um pouco menos. */
const MEIA_DO_RAIO = 0.52
const MEIA_DA_VOLTA = 0.36
/** Abaixo disto, em pixels da imagem, o fio sumiria no tamanho de mesa. */
const MEIA_MINIMA_EM_PIXELS = 0.5
const FORCA_NO_CANTO = 0.84
const FORCA_NA_PONTA = 0.24
const SOMBRA_X = 1.05
const SOMBRA_Y = 0.85
const FORCA_DA_SOMBRA = 0.4
const VEU_NO_CANTO = 0.34

/** Uma das oito teias: quantos fios, em que alturas ficam as voltas (frações do fio) e quantas romperam. */
interface Teia {
  readonly fios: number
  readonly voltas: readonly number[]
  readonly rompidas: number
}

const TEIAS: readonly Teia[] = [
  { fios: 7, voltas: [0.17, 0.31, 0.47, 0.66], rompidas: 0.06 },
  { fios: 8, voltas: [0.2, 0.37, 0.57, 0.76], rompidas: 0.06 },
  { fios: 9, voltas: [0.12, 0.22, 0.34, 0.47, 0.62, 0.79], rompidas: 0.07 },
  { fios: 9, voltas: [0.16, 0.29, 0.44, 0.6, 0.78], rompidas: 0.1 },
  // Rasgada: os arcos partidos.
  { fios: 7, voltas: [0.18, 0.33, 0.51, 0.7], rompidas: 0.38 },
  { fios: 8, voltas: [0.18, 0.35, 0.54, 0.75], rompidas: 0.32 },
  // Velha: poucos fios, tortos.
  { fios: 6, voltas: [0.22, 0.43, 0.66], rompidas: 0.22 },
  { fios: 7, voltas: [0.2, 0.4, 0.62], rompidas: 0.24 },
]

/** Um fio que sai do canto. */
interface Raio {
  readonly co: number
  readonly si: number
  readonly rumo: number
  readonly comprido: number
}

/** Uma volta entre o fio `i` e o seguinte: a altura em cada um, a barriga (fração) e se rompeu. */
interface Volta {
  readonly de: number
  readonly ate: number
  readonly barriga: number
  readonly rompeu: boolean
  readonly altura: number
}

interface Fios {
  readonly ox: number
  readonly oy: number
  readonly raios: readonly Raio[]
  /** As voltas de cada vão, na ordem dos fios. */
  readonly vaos: readonly (readonly Volta[])[]
  readonly semente: number
}

function tecer(giro: number, semente: number): Fios {
  const teia = TEIAS[semente % TEIAS.length]
  const sorte = (i: number, k: number): number => hash(i, k, 7300 + semente)
  const naQuina = semente % 2 === 0
  // O meio do leque, sem giro, vai do canto de cima à esquerda para dentro (45 graus).
  const meio = Math.PI / 4 + giro
  const longe = naQuina ? Math.SQRT2 : 1
  const abre = naQuina ? Math.PI / 2 - 0.1 : Math.PI * 0.8
  const n = teia.fios
  const raios = Array.from({ length: n }, (_, i): Raio => {
    const naPonta = i === 0 || i === n - 1
    const passo = i / (n - 1) - 0.5
    const rumo = meio + (passo + (naPonta ? 0 : (sorte(i, 1) - 0.5) * (0.5 / n))) * abre
    // O fio que corre rente à parede vai mais longe; os do meio param antes.
    const comprido = MEIO * (naQuina ? 2 : 1.35) * (naPonta ? 0.94 : 0.7 + 0.24 * sorte(i, 2))
    return { co: Math.cos(rumo), si: Math.sin(rumo), rumo, comprido }
  })
  const vaos = raios.slice(0, -1).map((r, i) =>
    teia.voltas.map((altura, v): Volta => {
      const treme = (k: number): number => altura + (hash(k, v, 7310 + semente) - 0.5) * 0.05
      return {
        de: r.comprido * treme(i),
        ate: raios[i + 1].comprido * treme(i + 1),
        barriga: (0.1 + 0.09 * hash(i, v, 7320 + semente)) * (raios[i + 1].rumo - r.rumo),
        rompeu: sorte(i * 11 + v, 3) < teia.rompidas,
        altura,
      }
    }),
  )
  return { ox: -Math.cos(meio) * longe * MEIO, oy: -Math.sin(meio) * longe * MEIO, raios, vaos, semente }
}

function limitar(t: number, a: number, b: number): number {
  return t < a ? a : t > b ? b : t
}

/** O quanto o fio de meia grossura `meia`, a `d` px do ponto, cobre: a força cai do canto (`ate` 0) para a ponta (1). */
function marca(d: number, meia: number, ate: number, escala: number, macio: number): number {
  const cobre = limitar(0.5 + (Math.max(meia * escala, MEIA_MINIMA_EM_PIXELS) - d * escala) / macio, 0, 1)
  return cobre * (FORCA_NO_CANTO + (FORCA_NA_PONTA - FORCA_NO_CANTO) * limitar(ate, 0, 1))
}

/** O quanto os fios cobrem o ponto, de 0 a 1. */
function cobertura(f: Fios, x: number, y: number, escala: number, macio: number): number {
  const dx = x - f.ox
  const dy = y - f.oy
  const r = Math.hypot(dx, dy)
  let melhor = 0
  for (const [i, raio] of f.raios.entries()) {
    const ao = dx * raio.co + dy * raio.si
    const L = raio.comprido
    // O fio não é uma régua: treme um nada.
    const atraves = Math.abs(-dx * raio.si + dy * raio.co + ruido(ao * 0.11 + i * 7.3, f.semente * 3.1) * 1.1)
    const d = ao < 0 ? r : ao > L ? Math.hypot(ao - L, atraves) : atraves
    melhor = Math.max(melhor, marca(d, MEIA_DO_RAIO, ao / L, escala, macio))
  }
  const rumo = Math.atan2(dy, dx)
  for (const [i, voltas] of f.vaos.entries()) {
    let a = rumo - f.raios[i].rumo
    a -= Math.round(a / (Math.PI * 2)) * Math.PI * 2
    const setor = f.raios[i + 1].rumo - f.raios[i].rumo
    if (a < 0 || a > setor) continue
    const t = a / setor
    const paraLa = Math.sin(setor - a)
    const paraCa = Math.sin(a)
    const inteiro = Math.sin(setor)
    for (const v of voltas) {
      // A volta rompida guarda só o começo, pendurado do fio.
      if (v.rompeu && t > 0.34) continue
      const barriga = v.barriga * Math.min(v.de, v.ate) * (v.rompeu ? 2.4 * t : 4 * t * (1 - t))
      // A corda reta entre os dois fios, em volta do canto, menos a barriga para dentro.
      const reta = (v.de * v.ate * inteiro) / (v.ate * paraLa + v.de * paraCa || 1e-9)
      melhor = Math.max(melhor, marca(Math.abs(r - (reta - barriga)), MEIA_DA_VOLTA, v.altura + 0.08, escala, macio))
    }
    break
  }
  return melhor
}

/** A sombra fina, o véu de pó e o fio, de baixo para cima. */
function texturaDaTeia(f: Fios): Textura {
  return (_u, _v, x, y, p, s, escala) => {
    const sombra = cobertura(f, x - SOMBRA_X, y - SOMBRA_Y, escala, 1.9) * FORCA_DA_SOMBRA
    const falha = 0.74 + 0.26 * limitar(0.5 + ruido(x * 0.22 + p.su, y * 0.22 + p.sv) * 1.6, 0, 1)
    const fio = cobertura(f, x, y, escala, 1) * falha
    const r = Math.hypot(x - f.ox, y - f.oy) / (MEIO * 1.05)
    const mancha = limitar(0.55 + ruido(x * 0.1 + p.su, y * 0.1) * 1.5, 0, 1)
    const veu = r < 1 ? (1 - r) * (1 - r) * VEU_NO_CANTO * mancha : 0
    let a = sombra
    let vermelho = SOMBRA_DO_FIO[0] * a
    let verde = SOMBRA_DO_FIO[1] * a
    let azul = SOMBRA_DO_FIO[2] * a
    for (const [cor, alfa] of [[VEU, veu], [FIO, fio]] as const) {
      vermelho = cor[0] * alfa + vermelho * (1 - alfa)
      verde = cor[1] * alfa + verde * (1 - alfa)
      azul = cor[2] * alfa + azul * (1 - alfa)
      a = alfa + a * (1 - alfa)
    }
    s[5] = a
    if (a <= 0) return
    s[0] = vermelho / a
    s[1] = verde / a
    s[2] = azul / a
  }
}

function montar(c: ContextoDoCarimbo, cena: Cena): void {
  cena.corDoPiso = [0x4c, 0x4a, 0x46]
  cena.partes.push(c.peca(caixa(-MEIO, -MEIO, MEIO, MEIO), { classe: 'liso', rgb: FIO }, { bisel: 0, contorno: 0, tabua: 0, textura: texturaDaTeia(tecer(c.giro, c.semente)), semente: 1 }))
}

export const carimbo = carimboPintado({ id: 'teia-de-canto', nome: 'Teia de canto', casas: CASAS, altura: 0, sombra: 'nenhuma', montar })

export const paleta: readonly Rgb[] = [FIO, VEU]
