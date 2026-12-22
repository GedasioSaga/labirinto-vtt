/**
 * VAGA-LUMES (22/12/2026): pontos de luz soltos no ar, por cima de tudo, para a mata de noite, o brejo e a ruína. Verde-limão,
 * âmbar, azul e violeta; em nuvem, poucos ou voando em roda; e a poeira dourada do facho de luz.
 *
 * Como lê a 25% de zoom: meia dúzia de pontos claros de tamanhos diferentes, espalhados sem ordem; a poeira, uma faixa rala
 * de ciscos dourados.
 *
 * Os lugares são escritos à mão, um a um: sorteados, eles se repartiam por igual e liam como confete. Do miolo para fora a
 * cor vai do quase branco à viva e à funda enquanto a força cai, para o ponto aparecer também na grama e na pedra clara.
 * Quem voa se estica em gota curta que se apaga: com um risco fino e curvo atrás, ele lia como girino.
 */
import { hash, rgb, type Rgb } from '../../texturas/ruido'
import type { Forma } from '../../texturas/meioTermo/moveis/formas'
import type { Cena, Textura } from '../../texturas/meioTermo/moveis/motor'
import { sorteioDaPeca } from './_folha'
import { pintarDaEscada } from './_cogumelosELuzes'
import { espalharPunhado } from './_punhado'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56
const CASAS = 2.6
const MEIO = (CASAS * PX) / 2

/** Do fim do halo ao miolo: a cor funda, a viva, a clara e o quase branco. */
type Luz = readonly Rgb[]
const LIMAO: Luz = ['#a3bf42', '#cde572', '#e6f0b4', '#f0f5da'].map(rgb)
const AMBAR: Luz = ['#c98f3c', '#e6c474', '#f0deae', '#f5eed8'].map(rgb)
const CIANO: Luz = ['#5fb4c6', '#9fe3ee', '#cbf0f4', '#e8f4f5'].map(rgb)
const VIOLETA: Luz = ['#9a78cc', '#cdb2ee', '#e2d3f4', '#f0eaf5'].map(rgb)
const POEIRA: Luz = ['#a8742e', '#d6a94f', '#e9cf8e', '#f4e8c2'].map(rgb)

type Porte = 0 | 1 | 2
/** Um ponto: onde (em frações do meio do quadro), o porte (0 = miúdo, 2 = grande) e, se voa, para onde (graus). */
type Ponto = readonly [x: number, y: number, porte: Porte, voa?: number]

/** O raio do miolo e o do halo (px), e a força do halo, por porte. */
const PORTES = [
  { miolo: 1.25, halo: 4.6, forca: 0.6 },
  { miolo: 2, halo: 8, forca: 0.74 },
  { miolo: 3, halo: 12.4, forca: 0.84 },
] as const

/**
 * Treze pontos por desenho, dos que aparecem primeiro aos que só a nuvem tem: os quatro primeiros são a versão rala, os oito
 * primeiros a de sempre. Em cada trecho há um par ou um trio e o resto fica solto.
 */
const LUGARES: readonly (readonly Ponto[])[] = [
  [[-0.42, -0.3, 2], [-0.2, -0.46, 0], [0.5, 0.1, 1, 210], [-0.1, 0.62, 1], [-0.3, -0.12, 1], [0.66, -0.52, 1], [0.24, 0.34, 0], [-0.76, 0.36, 0, 100], [0.3, -0.72, 0], [0.62, 0.62, 2], [0.8, 0.44, 0], [-0.52, 0.78, 1, 40], [0.12, -0.06, 0]],
  [[0.3, -0.4, 2], [0.52, -0.26, 1], [-0.56, 0.12, 1, 330], [0.04, 0.54, 0], [0.42, -0.62, 0], [-0.3, -0.66, 0], [0.7, 0.4, 1, 240], [-0.36, 0.7, 1], [-0.82, -0.36, 1], [-0.08, -0.02, 1], [-0.7, 0.5, 0], [0.4, 0.78, 0], [-0.2, 0.16, 0]],
  [[-0.1, 0.24, 2], [0.12, 0.38, 0], [-0.62, -0.46, 1], [0.6, -0.34, 1, 120], [0.1, 0.12, 0], [0.7, 0.5, 0], [-0.7, 0.4, 1, 300], [0, -0.7, 0], [-0.42, -0.62, 0], [-0.32, 0.76, 1], [0.34, -0.72, 2], [-0.36, -0.1, 0], [0.84, 0.08, 0]],
  [[0.5, 0.36, 2], [0.34, 0.56, 1], [-0.46, -0.16, 1, 260], [0.16, -0.62, 0], [0.7, 0.2, 0], [-0.7, 0.44, 1, 20], [-0.22, 0.2, 0], [0.62, -0.44, 1], [-0.5, -0.7, 1], [-0.26, -0.3, 0], [-0.1, 0.78, 0], [0.1, 0, 0], [-0.86, -0.1, 0]],
  [[-0.5, 0.36, 2], [-0.34, 0.16, 0], [0.36, -0.52, 1, 250], [0.62, 0.34, 1], [-0.66, 0.6, 1], [-0.42, -0.5, 1, 150], [0.12, 0.06, 0], [0.1, 0.74, 0], [0.56, -0.3, 0], [0.78, -0.08, 0], [-0.76, -0.24, 0], [0.4, 0.66, 1], [-0.06, -0.78, 1]],
  [[0.12, -0.24, 2], [-0.08, -0.38, 1], [-0.66, 0.24, 0], [0.4, 0.6, 1, 10], [0.7, -0.1, 1, 160], [-0.2, 0.44, 1], [-0.5, -0.64, 0], [0.48, -0.66, 0], [0, -0.12, 0], [-0.42, 0.72, 0], [0.74, 0.42, 0], [-0.76, -0.16, 1], [0.14, 0.24, 0]],
  [[-0.34, -0.5, 2], [0.56, 0.52, 1], [0.38, 0.66, 0], [-0.62, 0.3, 1, 300], [0.44, -0.16, 1], [0, 0.18, 0], [-0.14, -0.62, 1], [0.7, -0.6, 0, 190], [-0.24, 0.74, 1], [0.74, 0.24, 0], [-0.8, -0.22, 0], [0.16, -0.38, 0], [-0.4, 0.5, 0]],
  [[0.36, 0.12, 2], [0.18, 0.3, 0], [-0.52, -0.42, 1], [-0.28, 0.6, 1, 80], [0.54, 0.28, 0], [0.24, -0.62, 1, 340], [-0.72, 0.16, 0], [0.72, -0.34, 0], [-0.34, -0.26, 0], [0.5, 0.72, 1], [-0.14, -0.04, 1], [-0.1, -0.8, 0], [-0.64, 0.66, 0]],
]

/** O voo: para onde vai (radianos), quanto a luz fica para trás (em raios do miolo) e quanto ela entorta. */
interface Voo {
  readonly rumo: number
  readonly comprido: number
  readonly curva: number
}

interface PontoDeLuz {
  readonly x: number
  readonly y: number
  readonly miolo: number
  readonly halo: number
  /** Quanto o halo cobre, encostado no miolo. */
  readonly forca: number
  /** A luz inteira: quem está se apagando brilha menos. */
  readonly aceso: number
  /** O tom do meio na escada da luz: 3 = quase branco. */
  readonly meio: number
  readonly numero: number
  readonly voo?: Voo
}

/** O miolo claro, a cor viva encostada nele e o halo, que some sem beira. Quem voa se estica em gota para trás. */
function porLuz(c: ContextoDoCarimbo, cena: Cena, luz: Luz, p: PontoDeLuz): void {
  const { x, y, miolo, halo, voo } = p
  const rabo = voo === undefined ? 0 : voo.comprido * miolo
  const alcance = halo + rabo
  const [co, si] = voo === undefined ? [1, 0] : [Math.cos(voo.rumo), Math.sin(voo.rumo)]
  const forma: Forma = { b: [x - alcance, y - alcance, x + alcance, y + alcance], d: () => -1 }
  const textura: Textura = (_u, _v, px, py, _p, s, escala) => {
    const dx = px - x
    const dy = py - y
    const u = dx * co + dy * si
    let v = -dx * si + dy * co
    let atras = 0
    let raio = miolo
    let longe: number
    if (voo !== undefined && u < 0) {
      atras = Math.min(1, -u / rabo)
      v -= voo.curva * rabo * atras * atras
      raio = miolo * (1 - atras) * (1 - 0.3 * atras)
      longe = Math.hypot(v, Math.max(0, -u - rabo))
    } else longe = Math.hypot(u, v)
    const noMiolo = Math.max(0, Math.min(1, (raio - longe) * escala + 0.5))
    const q = Math.max(0, 1 - Math.max(0, longe - raio) / ((halo - miolo) * (1 - 0.55 * atras)))
    pintarDaEscada(luz, noMiolo > 0 ? 1.4 + (p.meio - 1.4) * noMiolo * Math.min(1, 2 - (1.5 * longe) / (raio + 1e-6)) * Math.max(0, 1 - 2.2 * atras) : 1.4 * Math.sqrt(q), s)
    s[4] = 1
    s[5] = (noMiolo + (1 - noMiolo) * p.forca * (0.35 * q + 0.65 * q * q * q)) * p.aceso * (1 - atras) ** 1.3
  }
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: luz[1] }, { textura, bisel: 0, contorno: 0, semente: p.numero + 1 }))
}

interface Bando {
  readonly quantos: number
  /** Muda o arranjo que cai em cada giro: duas cores lado a lado não repetem o mesmo. */
  readonly salto?: number
  /** Todos voam, em roda, e não só os que a lista marca. */
  readonly emRoda?: true
}

/** Quanto a luz de quem voa fica para trás (em raios do miolo): o menor e quanto varia. */
const RABO = [3.6, 1.4] as const
const RABO_EM_RODA = [5, 2.4] as const

function vagaLumes(id: string, nome: string, luz: Luz, b: Bando): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 0,
    sombra: 'nenhuma',
    montar: (c, cena) => {
      const sorte = sorteioDaPeca(c.semente, 7900)
      const co = Math.cos(c.giro)
      const si = Math.sin(c.giro)
      const sentido = c.semente % 2 === 0 ? 1 : -1
      const [menor, varia] = b.emRoda === true ? RABO_EM_RODA : RABO
      LUGARES[(c.semente + (b.salto ?? 0)) % LUGARES.length].slice(0, b.quantos).forEach(([fx, fy, porte, voa], numero) => {
        const [x, y] = [(fx * co - fy * si) * MEIO, (fx * si + fy * co) * MEIO]
        // Em roda, cada um segue a volta do bando, um pouco para dentro ou para fora.
        const rumo = b.emRoda === true ? Math.atan2(y, x) + sentido * (Math.PI / 2 + 0.9 * (sorte(numero, 1) - 0.5)) : voa === undefined ? undefined : (voa * Math.PI) / 180 + c.giro
        const voo: Voo | undefined = rumo === undefined ? undefined : { rumo, comprido: menor + varia * sorte(numero, 3), curva: (b.emRoda === true ? sentido : sorte(numero, 4) < 0.5 ? -1 : 1) * 0.16 }
        porLuz(c, cena, luz, { x, y, ...PORTES[porte], aceso: porte === 2 ? 1 : 0.72 + 0.28 * sorte(numero, 2), meio: 3, numero, voo })
      })
    },
  })
}

// ---------- a poeira ----------

/** A poeira dourada: grãos de beira funda (o que os segura na pedra clara), mais juntos no facho de luz que atravessa o quadro. */
function porPoeira(c: ContextoDoCarimbo, cena: Cena): void {
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const graos = espalharPunhado({
    quantos: 30,
    semente: 8000 + c.semente * 23,
    raioMenor: 0.8,
    raioMaior: 2.5,
    vao: 2.2,
    ninhos: 5,
    alcance: 24,
    lugar: (a, b) => {
      const [x, y] = [(a * 1.5 - 0.75) * MEIO, (b - 0.5) * 0.36 * MEIO]
      return [x * co - y * si, x * si + y * co]
    },
    limite: MEIO * 0.94,
  })
  for (const g of graos) porLuz(c, cena, POEIRA, { x: g.x, y: g.y, miolo: g.raio * 0.55, halo: g.raio * 2.3, forca: 1, aceso: 0.7 + 0.3 * hash(g.numero, c.semente, 8001), meio: 2 + hash(g.numero, c.semente, 8002), numero: g.numero })
}

export const carimbo = vagaLumes('vaga-lumes', 'Vaga-lumes', LIMAO, { quantos: 8 })
export const nuvem = vagaLumes('vaga-lumes-nuvem', 'Nuvem de vaga-lumes', LIMAO, { quantos: 13, salto: 1 })
export const poucos = vagaLumes('vaga-lumes-poucos', 'Poucos vaga-lumes', LIMAO, { quantos: 4, salto: 5 })
export const emVoo = vagaLumes('vaga-lumes-em-voo', 'Vaga-lumes voando', LIMAO, { quantos: 8, salto: 3, emRoda: true })
export const ambar = vagaLumes('vaga-lumes-ambar', 'Vaga-lumes âmbar', AMBAR, { quantos: 8, salto: 2 })
export const ciano = vagaLumes('vaga-lumes-ciano', 'Luzinhas azuis', CIANO, { quantos: 8, salto: 4 })
export const violeta = vagaLumes('vaga-lumes-violeta', 'Luzinhas violetas', VIOLETA, { quantos: 8, salto: 6 })
export const poeira = carimboPintado({ id: 'vaga-lumes-poeira', nome: 'Poeira dourada', casas: CASAS, altura: 0, sombra: 'nenhuma', montar: porPoeira })

export const paleta: readonly Rgb[] = [...LIMAO, ...AMBAR, ...CIANO, ...VIOLETA, ...POEIRA]
