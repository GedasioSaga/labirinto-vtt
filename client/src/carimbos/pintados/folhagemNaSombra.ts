/**
 * FOLHAGEM NA SOMBRA (22/12/2026): a mancha de folhas em silhueta que vai por baixo das copas e no vão entre duas árvores.
 * Fecha a passagem da mata sem precisar de parede e faz a copa parecer alta. Como lê a 25% de zoom: um verde de petróleo
 * bem fundo, com a beira toda recortada em folha.
 *
 * Não tem volume nem luz: quem conta a folha é só o recorte. São duas silhuetas, uma para dentro da outra, um escuro sem
 * beira no meio e um raminho ou dois um tom acima. A beira muda de folha por trechos (capim, raminho, ponta de folha
 * gorda), para não repetir em volta. Cada silhueta é UMA forma: a peça é transparente, e feita folha por folha ela
 * mostrava cada cruzamento, como pétala de vidro.
 *
 * A do vão e a franja têm lado certo, e por isso são carimbos próprios: os oito desenhos são os oito rumos. A franja, sem
 * giro, corre de cima a baixo com o capim virado para a direita, como a fileira do leque de capim.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import type { Forma } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { formaDaFolha, sorteioDaPeca, VOLTA, type Folha } from './_folha'
import { mancha, naBeira, noMiolo, type Lobulo, type Lugar, type Mancha } from './_matoRasteiro'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56
/** O verde do piso de luz: o do motor é verde de folha, e clareava o petróleo do meio. */
const PISO: Rgb = rgb('#164840')
/** Quantos px a segunda silhueta fica para dentro da primeira. */
const DEGRAU = 11
/** Até onde o chão escurece em volta (px): sem isso a silhueta lia como adesivo. */
const HALO = 7
/** Quantos px o pé da folha entra na mancha, e a menor folha que se põe. */
const PE_NA_MANCHA = 5
const MENOR_FOLHA = 4

interface Tons {
  /** As duas silhuetas, a de fora e a de dentro: a cor e quanto cada uma cobre. */
  readonly camadas: readonly { readonly cor: Rgb; readonly alfa: number }[]
  /** O escuro do meio, sem beira: quem olha não vê onde ele começa. */
  readonly miolo: { readonly cor: Rgb; readonly alfa: number }
  readonly caco: Rgb
  readonly alfaDoCaco: number
  readonly halo: number
}

const FUNDA: Tons = {
  camadas: [
    { cor: rgb('#1c5345'), alfa: 0.74 },
    { cor: rgb('#15483e'), alfa: 0.44 },
  ],
  miolo: { cor: rgb('#12433c'), alfa: 0.31 },
  caco: rgb('#2f6f57'),
  alfaDoCaco: 0.6,
  halo: 0.2,
}
const RALA: Tons = {
  camadas: [
    { cor: rgb('#4a8c51'), alfa: 0.6 },
    { cor: rgb('#417e4c'), alfa: 0.42 },
  ],
  miolo: { cor: rgb('#3c7749'), alfa: 0.3 },
  caco: rgb('#66a75e'),
  alfaDoCaco: 0.5,
  halo: 0.08,
}

/** Lado da casa da grade que diz quais folhas passam por ali (px). */
const CASA = 6

/** O corpo e todas as folhas numa forma só: uma por cima da outra, com transparência, cada cruzamento escurecia. */
function silhueta(folhas: readonly Folha[], corpo: Forma): Forma {
  const formas = folhas.map(formaDaFolha)
  let [x0, y0, x1, y1] = corpo.b
  for (const { b } of formas) {
    x0 = Math.min(x0, b[0])
    y0 = Math.min(y0, b[1])
    x1 = Math.max(x1, b[2])
    y1 = Math.max(y1, b[3])
  }
  const nx = Math.ceil((x1 - x0) / CASA) + 1
  const ny = Math.ceil((y1 - y0) / CASA) + 1
  const casas: Forma[][] = Array.from({ length: nx * ny }, () => [])
  for (const f of formas) {
    for (let j = Math.floor((f.b[1] - y0) / CASA); j <= Math.floor((f.b[3] - y0) / CASA); j += 1) {
      for (let i = Math.floor((f.b[0] - x0) / CASA); i <= Math.floor((f.b[2] - x0) / CASA); i += 1) casas[j * nx + i].push(f)
    }
  }
  return {
    b: [x0, y0, x1, y1],
    d(x, y) {
      let d = corpo.d(x, y)
      if (d < -1.5) return d
      const i = Math.floor((x - x0) / CASA)
      const j = Math.floor((y - y0) / CASA)
      if (i < 0 || j < 0 || i >= nx || j >= ny) return d
      for (const f of casas[j * nx + i]) d = Math.min(d, f.d(x, y))
      return d
    },
  }
}

type Poe = (x: number, y: number, rumo: number, comprimento: number, largura: number, curva: number, cheia: number) => void

/** Quem recebe as folhas: encolhe cada uma até a ponta caber no quadro. */
function noQuadro(folhas: Folha[], meio: number): Poe {
  return (x, y, rumo, comprimento, largura, curva, cheia) => {
    for (let L = comprimento; L > MENOR_FOLHA; L *= 0.85) {
      const px = x + (Math.cos(rumo) - Math.sin(rumo) * curva) * L
      const py = y + (Math.sin(rumo) + Math.cos(rumo) * curva) * L
      if (Math.abs(px) > meio || Math.abs(py) > meio) continue
      folhas.push({ x, y, rumo, comprimento: L, largura, curva, bojo: cheia > 0 ? 0.1 : 0.35, cheia })
      return
    }
  }
}

/** A haste fina com folhas dos dois lados, encolhendo para a ponta. */
function raminho(poe: Poe, x: number, y: number, rumo: number, haste: number, folhas: number, porte: number, sorte: (i: number, k: number) => number): void {
  poe(x, y, rumo, haste, 2.2, 0, 0)
  for (let i = 0; i < folhas; i += 1) {
    const t = (i + 1) / folhas
    const lado = i === folhas - 1 ? 0 : i % 2 === 0 ? 1 : -1
    poe(x + Math.cos(rumo) * haste * t * 0.85, y + Math.sin(rumo) * haste * t * 0.85, rumo + lado * (0.75 + 0.3 * sorte(i, 5)), (10 - 3 * t) * porte, 4.6 - t, lado * 0.15, 0.3)
  }
}

/** As folhas da beira, em zonas: aqui um trecho de capim, ali uns raminhos, ali umas pontas de folha gorda. */
function folhasDaBeira(lugares: readonly Lugar[], semente: number, porte: number, meio: number): Folha[] {
  const folhas: Folha[] = []
  const poe = noQuadro(folhas, meio)
  const sx = semente * 7.3
  for (const l of lugares) {
    const sorte = sorteioDaPeca(semente, 300 + l.numero * 3)
    const zona = ruido(l.x * 0.04 + sx, l.y * 0.04 + 5)
    const folego = Math.min(1, Math.max(0, 0.5 + ruido(l.x * 0.08 + 11, l.y * 0.08 + sx) * 1.5))
    const rumo = l.fora + ruido(l.x * 0.05 + 40, l.y * 0.05 + sx) * 2.2
    const x = l.x - Math.cos(l.fora) * PE_NA_MANCHA
    const y = l.y - Math.sin(l.fora) * PE_NA_MANCHA
    if (zona > -0.02) {
      const n = 2 + Math.round(folego + sorte(0, 1) * 1.4)
      const curva = (sorte(0, 2) - 0.5) * 0.9
      for (let i = 0; i < n; i += 1) {
        const lugar = i / (n - 1) - 0.5
        poe(x - Math.sin(rumo) * lugar * 3 * n, y + Math.cos(rumo) * lugar * 3 * n, rumo + lugar * 0.8, (12 + 13 * folego * (0.5 + 0.5 * sorte(i, 3))) * porte, 2.8 + sorte(i, 4), curva + lugar * 0.3, 0)
      }
    } else if (zona > -0.17) {
      raminho(poe, x, y, rumo, (12 + 7 * folego) * porte, 3 + Math.round(folego * 2), porte, sorte)
    } else {
      poe(x, y, rumo, (15 + 8 * folego) * porte, 6 + 2 * sorte(0, 6), (sorte(0, 7) - 0.5) * 0.5, 0.15)
    }
  }
  return folhas
}

const chapada = (cor: Rgb): Textura => (_u, _v, x, y, p, s) => {
  const k = 1 + ruido(x * 0.06 + p.su, y * 0.06 + p.sv) * 0.16
  s[0] = cor[0] * k
  s[1] = cor[1] * k
  s[2] = cor[2] * k
}

/** A mancha encolhida `fundo` px, sem passar de `meio` px do centro. */
const recuada = (m: Mancha, fundo: number, meio: number): Forma => ({ b: m.b, d: (x, y) => Math.max(m.d(x, y) + fundo, Math.abs(x) - meio, Math.abs(y) - meio) })

function porFolhagem(c: ContextoDoCarimbo, cena: Cena, m: Mancha, tons: Tons, porte: number, casas: number): void {
  cena.corDoPiso = PISO
  const meio = (casas * PX) / 2 - 1
  cena.sombras.push({ forma: recuada(m, 0, meio - HALO), z: 0, suave: HALO, forca: tons.halo })
  const poe = (forma: Forma, cor: Rgb, alfa: number, suave = 0): void => {
    cena.partes.push(c.peca(forma, { classe: 'folha', rgb: cor }, { bisel: 0, contorno: 0, alfa, suave, textura: chapada(cor) }))
  }
  // Na miúda o degrau encolhe mais que ela: a silhueta de dentro se partia em pingos.
  const degrau = DEGRAU * porte * porte
  tons.camadas.forEach(({ cor, alfa }, k) => {
    const fundo = k * degrau
    const lugares = naBeira(m, fundo, 6.5 * porte, 9900 + k * 10 + c.semente)
    poe(silhueta(folhasDaBeira(lugares, c.semente * 10 + k, porte * (1 - 0.1 * k), meio), recuada(m, fundo, meio)), cor, alfa)
  })
  poe(recuada(m, 2.4 * degrau, meio), tons.miolo.cor, tons.miolo.alfa, 9 * porte)
  noMiolo(m, 1.1 * degrau, 34 * porte, 9950 + c.semente).slice(0, 2).forEach((l) => {
    const sorte = sorteioDaPeca(c.semente, 9960 + l.numero)
    const folhas: Folha[] = []
    raminho(noQuadro(folhas, meio), l.x, l.y, l.fora, (13 + 5 * sorte(0, 1)) * porte, 4 + Math.round(sorte(0, 2)), porte, sorte)
    poe(silhueta(folhas.slice(1), formaDaFolha(folhas[0])), tons.caco, tons.alfaDoCaco)
  })
}

/** Os lóbulos de cada feitio, em px, já girados. `alcance` é o meio tamanho da mancha sem as folhas. */
type Feitio = (sorte: (i: number, k: number) => number, alcance: number) => Lobulo[]

/** Um lóbulo no meio e os outros em volta, desiguais; umas saem mais redondas, outras mais compridas. */
const redonda: Feitio = (sorte, alcance) => {
  const fino = 0.68 + 0.28 * sorte(0, 5)
  const n = 4 + Math.floor(sorte(0, 0) * 3)
  const volta = sorte(0, 1) * VOLTA
  const discos: Lobulo[] = [{ x: 0, y: 0, raio: 0.6 * alcance * fino }]
  for (let i = 0; i < n; i += 1) {
    const a = volta + ((i + (sorte(i, 2) - 0.5) * 0.7) * VOLTA) / n
    const raio = 0.3 + 0.2 * sorte(i, 3)
    const longe = (1 - raio) * (0.78 + 0.22 * sorte(i, 4))
    discos.push({ x: Math.cos(a) * longe * alcance, y: Math.sin(a) * longe * alcance * fino, raio: raio * alcance * Math.sqrt(fino) })
  }
  return discos
}

/** Aberta nas pontas e fina no meio: o vão entre duas copas redondas. */
const ampulheta: Feitio = (sorte, alcance) => {
  const cintura = 0.16 + 0.1 * sorte(0, 1)
  return Array.from({ length: 9 }, (_, i) => {
    const t = i / 4 - 1
    const raio = (cintura + (0.36 - cintura) * Math.abs(t) ** 1.4) * (0.85 + 0.3 * sorte(i, 2)) * (Math.abs(t) > 0.9 ? 0.72 : 1)
    return { x: t * (1 - raio) * alcance, y: (sorte(i, 3) - 0.5) * 0.16 * alcance, raio: raio * alcance }
  })
}

/** A beira da mata: corre de cima a baixo, cheia do lado de lá e desigual do lado de cá, e vai até quase o fim do quadro. */
const reta: Feitio = (sorte, alcance) =>
  Array.from({ length: 13 }, (_, i) => {
    const t = i / 6 - 1
    const raio = 0.25 + 0.1 * sorte(i, 2)
    return { x: (raio - 0.42) * alcance, y: t * (1.06 - raio) * alcance, raio: raio * alcance }
  })

/** Moitinhas soltas, com o chão no meio delas. */
const espalhada: Feitio = (sorte, alcance) => {
  const discos: Lobulo[] = []
  for (let i = 0; i < 60 && discos.length < 9; i += 1) {
    const a = sorte(i, 1) * VOLTA
    const longe = Math.sqrt(sorte(i, 2)) * 0.85 * alcance
    const raio = (0.09 + 0.2 * sorte(i, 3) ** 1.6) * alcance
    const x = Math.cos(a) * longe
    const y = Math.sin(a) * longe * 0.84
    if (discos.every((d) => Math.hypot(d.x - x, d.y - y) > d.raio + raio + 7)) discos.push({ x, y, raio })
  }
  return discos
}

function folhagem(id: string, nome: string, casas: number, feitio: Feitio, porte: number, tons: Tons): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    const alcance = (casas * PX) / 2 - 17 * porte
    const co = Math.cos(c.giro)
    const si = Math.sin(c.giro)
    const lobulos = feitio(sorteioDaPeca(c.semente, 9800), alcance).map((l) => ({ x: l.x * co - l.y * si, y: l.x * si + l.y * co, raio: l.raio }))
    porFolhagem(c, cena, mancha(lobulos, [], { semente: 9850 + c.semente, liga: 12 * porte, torta: 11 * porte, onda: 14 * porte }), tons, porte, casas)
  }
  return carimboPintado({ id, nome, casas, altura: 0, sombra: 'nenhuma', montar })
}

export const carimbo = folhagem('folhagem-na-sombra', 'Folhagem escura', 2.5, redonda, 1, FUNDA)
export const miuda = folhagem('folhagem-na-sombra-miuda', 'Folhagem escura miúda', 1.2, redonda, 0.72, FUNDA)
export const comprida = folhagem('folhagem-na-sombra-comprida', 'Folhagem escura do vão', 2.5, ampulheta, 0.9, FUNDA)
export const franja = folhagem('folhagem-na-sombra-franja', 'Franja de folhagem escura', 3, reta, 1, FUNDA)
export const rala = folhagem('folhagem-na-sombra-rala', 'Folhagem rala', 2, espalhada, 0.9, RALA)

export const paleta: readonly Rgb[] = [FUNDA, RALA].flatMap((t) => [...t.camadas.map((k) => k.cor), t.caco])
