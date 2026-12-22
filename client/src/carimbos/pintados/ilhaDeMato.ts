/**
 * MATO RASTEIRO (22/12/2026): o retalho de capim baixo solto no chão, visto de cima. Na trilha, o comprido é o miolo que a
 * roda da carroça não pisa; em cima da rocha, o redondo, o feijão e o L são uma tampa; o grande vai por baixo das moitas
 * e quebra a linha da estrada; os respingos desmancham a beira de qualquer um. Como lê a 25% de zoom: uma mancha verde de
 * beira serrilhada, um tom abaixo da grama, clara no meio e escura na beira.
 *
 * É o capim do chão de lâminas, recortado: mechas de lâmina sem risco em volta, com o pé escuro, a ponta clara e uma
 * sombra curta na de baixo. As da beira apontam para fora; as do miolo seguem todas o vento, e é isso que deixa o retalho
 * chato: com as de dentro também apontando para fora, cada lóbulo virava uma roseta. Os furos deixam ver o chão.
 *
 * O que não serviu: folhinha a passo certo em volta de uma almofada (lia como guirlanda de louro) e folha com chanfro e
 * pé à vista em cima de um miolo liso (lia como folha colada em feltro).
 *
 * O comprido tem lado certo, e por isso é carimbo próprio: os oito desenhos dele são os oito rumos.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { PISO_DA_FOLHA, ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { formaDaFolha, LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada, VOLTA } from './_folha'
import { mancha, naBeira, noMiolo, porRente, type JeitoDaMancha, type Lobulo, type Lugar, type Mancha } from './_matoRasteiro'
import { espalharPunhado } from './_punhado'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56

type Escada = readonly Rgb[]

const VERDE: Escada = ['#3b6f3a', '#498541', '#5a994a', '#70ad55', '#8bc067', '#a8d17f'].map(rgb)
const PETROLEO: Escada = ['#13423b', '#1a5047', '#245f52', '#2e7060', '#3d8270', '#549680'].map(rgb)
const PALHA: Escada = ['#5f573c', '#736948', '#877b55', '#9b8f66', '#aea279', '#c2b68d'].map(rgb)

/** Um disco do desenho, antes do giro, em frações do meio lado do quadro. */
type Disco = readonly [x: number, y: number, raio: number]

interface Desenho {
  readonly discos: readonly Disco[]
  readonly furos?: readonly Disco[]
  /** Os tufinhos que ficaram de fora do retalho. */
  readonly soltos?: readonly Disco[]
}

/** Redondo com furo, lua, L, feijão, redondo cheio, S, meia-lua larga e feijão com dois furos. */
const ILHAS: readonly Desenho[] = [
  { discos: [[-0.04, -0.04, 0.4], [-0.28, 0.24, 0.26], [0.26, 0.2, 0.26], [0.2, -0.26, 0.24]], furos: [[0.21, -0.13, 0.21], [0.31, 0.05, 0.15]] },
  { discos: [[-0.52, 0.2, 0.17], [-0.26, -0.06, 0.22], [0.06, -0.16, 0.24], [0.36, -0.04, 0.22], [0.54, 0.24, 0.16]], soltos: [[0.02, 0.4, 0.09], [-0.16, 0.52, 0.05]] },
  { discos: [[-0.4, -0.44, 0.18], [-0.4, -0.1, 0.22], [-0.32, 0.24, 0.26], [0.04, 0.34, 0.22], [0.38, 0.32, 0.18]], soltos: [[0.3, -0.3, 0.07]] },
  { discos: [[-0.3, -0.08, 0.3], [0.1, 0.1, 0.31], [0.4, -0.06, 0.22]] },
  { discos: [[-0.02, 0.02, 0.38], [-0.27, -0.22, 0.23], [0.27, -0.16, 0.25], [0.1, 0.33, 0.21]], soltos: [[-0.62, 0.5, 0.08]] },
  { discos: [[-0.56, 0.24, 0.17], [-0.3, 0.24, 0.21], [-0.08, 0.02, 0.23], [0.16, -0.2, 0.21], [0.44, -0.26, 0.18], [0.64, -0.12, 0.1]] },
  { discos: [[-0.44, -0.12, 0.2], [-0.18, -0.22, 0.25], [0.14, -0.2, 0.27], [0.38, 0.04, 0.24], [0.34, 0.34, 0.17], [0, 0.04, 0.24]], soltos: [[-0.42, 0.42, 0.08], [-0.24, 0.58, 0.05]] },
  { discos: [[-0.44, 0.06, 0.24], [-0.1, -0.08, 0.33], [0.26, 0.04, 0.3], [0.5, 0.24, 0.15]], furos: [[-0.2, 0.04, 0.16], [-0.1, -0.06, 0.12], [0.32, 0.12, 0.14]], soltos: [[-0.3, 0.6, 0.07]] },
]

/** Deitados no eixo do carimbo, finos nas pontas: em fila, um emenda no outro. */
const COMPRIDAS: readonly Desenho[] = [
  { discos: [[-0.78, 0, 0.06], [-0.54, 0.03, 0.13], [-0.28, -0.03, 0.17], [0, 0.03, 0.14], [0.26, -0.03, 0.17], [0.52, 0.03, 0.13], [0.78, 0, 0.06]] },
  { discos: [[-0.78, -0.12, 0.06], [-0.52, -0.12, 0.13], [-0.24, -0.02, 0.16], [0.02, 0.07, 0.15], [0.28, 0.1, 0.16], [0.54, 0.02, 0.13], [0.78, -0.08, 0.06]] },
  { discos: [[-0.76, 0.02, 0.07], [-0.5, 0, 0.15], [-0.22, 0.03, 0.13], [0.22, -0.03, 0.14], [0.48, 0, 0.16], [0.76, 0.03, 0.07]] },
  { discos: [[-0.78, 0.14, 0.06], [-0.52, 0.12, 0.13], [-0.26, 0.02, 0.16], [0, -0.07, 0.14], [0.26, -0.1, 0.16], [0.52, -0.02, 0.13], [0.78, 0.08, 0.06]] },
  { discos: [[-0.78, 0.12, 0.06], [-0.52, 0.12, 0.14], [-0.22, 0.04, 0.16], [0.04, -0.06, 0.17], [0.3, -0.1, 0.14], [0.56, -0.02, 0.13], [0.78, 0.07, 0.06]] },
  { discos: [[-0.78, 0.06, 0.06], [-0.52, 0, 0.14], [-0.26, -0.05, 0.13], [0.02, -0.07, 0.17], [0.3, -0.05, 0.14], [0.56, 0, 0.13], [0.78, 0.07, 0.06]] },
  { discos: [[-0.78, -0.1, 0.06], [-0.54, -0.1, 0.13], [-0.28, -0.03, 0.16], [0, 0.06, 0.15], [0.28, 0.1, 0.16], [0.56, 0.02, 0.13], [0.78, -0.07, 0.05]] },
  { discos: [[-0.78, 0, 0.06], [-0.52, 0.04, 0.13], [-0.24, 0, 0.17], [0.16, 0, 0.16], [0.44, -0.04, 0.14], [0.72, 0, 0.08]] },
]

const GRANDES: readonly Desenho[] = [
  { discos: [[-0.54, 0.06, 0.26], [-0.24, -0.22, 0.28], [0, 0.12, 0.36], [0.32, -0.18, 0.28], [0.56, 0.12, 0.24]], furos: [[0.14, 0.02, 0.13]] },
  { discos: [[-0.58, -0.1, 0.22], [-0.28, 0.14, 0.3], [0.06, -0.08, 0.32], [0.36, 0.16, 0.28], [0.6, -0.08, 0.2]] },
  { discos: [[-0.5, 0.22, 0.26], [-0.32, -0.18, 0.26], [0.04, 0.04, 0.34], [0.38, -0.12, 0.27], [0.5, 0.26, 0.2]] },
  { discos: [[-0.56, 0, 0.24], [-0.22, 0.2, 0.28], [-0.08, -0.2, 0.28], [0.28, 0.06, 0.34], [0.6, -0.06, 0.2]], furos: [[-0.16, 0, 0.12], [0.36, 0.02, 0.1]] },
  { discos: [[-0.52, -0.18, 0.24], [-0.3, 0.16, 0.28], [0.06, -0.1, 0.34], [0.32, 0.22, 0.26], [0.58, -0.04, 0.22]] },
  { discos: [[-0.58, 0.12, 0.22], [-0.24, -0.06, 0.34], [0.08, 0.22, 0.28], [0.3, -0.18, 0.26], [0.58, 0.08, 0.22]] },
  { discos: [[-0.54, -0.06, 0.25], [-0.18, 0.14, 0.34], [0.16, -0.18, 0.28], [0.42, 0.14, 0.28], [0.64, -0.14, 0.15]], furos: [[0.2, 0.06, 0.12]] },
  { discos: [[-0.5, 0.16, 0.26], [-0.22, -0.2, 0.26], [0.1, 0.08, 0.35], [0.44, -0.06, 0.27], [0.42, 0.3, 0.18]] },
]

/** Os discos em px, girados com o carimbo. */
function girados(discos: readonly Disco[], giro: number, meio: number): Lobulo[] {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return discos.map(([x, y, raio]) => ({ x: (x * co - y * si) * meio, y: (x * si + y * co) * meio, raio: raio * meio }))
}

/** Uma mecha: as lâminas saem lado a lado, quase no mesmo rumo e com a mesma curva. */
interface Mecha {
  /** Quantas lâminas: a menor e a maior conta. */
  readonly laminas: readonly [number, number]
  /** Quantos px entre dois pés, e quanto a mecha se abre no total (radianos). */
  readonly lado: number
  readonly abre: number
  readonly comprimento: readonly [number, number]
  readonly largura: number
  /** O degrau da escada de cores no corpo da lâmina: o pé fica um abaixo e a ponta quase um acima. */
  readonly tom: number
  /** A sombra dela nas de baixo e, na fieira de baixo de todas, no chão. */
  readonly sombra: number
  readonly noChao?: number
  /** De quantas em quantas lâminas uma faz sombra: as vizinhas da mecha estão coladas nela, e a sombra é metade do custo. */
  readonly lanca: number
  /** Até onde a lâmina ainda sai do capim (fração do comprimento). */
  readonly nasce: number
}

/** Uma fieira de mechas, a `fundo` px da beira. */
interface Fieira extends Mecha {
  readonly fundo: number
  /** O vão mínimo entre duas mechas (px), e quantos px o pé fica para dentro. */
  readonly vao: number
  readonly pe: number
  /** Quanto as lâminas seguem o vento em vez de sair da beira (0 a 1). */
  readonly vento: number
}

interface Jeito {
  readonly mancha: Omit<JeitoDaMancha, 'semente'>
  /** A de baixo, com o pé debaixo da mancha, e as que vão por cima dela, de fora para dentro. */
  readonly deBaixo: Fieira
  readonly deCima: readonly Fieira[]
  readonly miolo: Fieira
  /** Umas mechas claras soltas no miolo. */
  readonly brotos: Fieira
  /** Se o mato segue o eixo do carimbo: a lâmina se deita nele, e o vento também. */
  readonly noEixo: boolean
}

/** O tom do vão entre as lâminas, na beira e no miolo, e em quantos px se passa de um ao outro. */
const VAO_DA_BEIRA = 1.2
const VAO_DO_MIOLO = 2.6
const ENTRA = 8
/** Lâmina mais curta que isto (px) não se põe: vira pingo. */
const MENOR_LAMINA = 5
/** Até quantos px a ponta entra num furo: todas no mesmo lugar, a beira dele lia como recorte; mais que isso, ele se fecha. */
const DENTRO_DO_FURO = 9
/** O raio (px) do tufinho de lâmina cheia, e quanto a ponta dela passa do pé: ele fica longe da beira do quadro. */
const RAIO_DO_TUFO = 5
const FOLGA_DO_TUFO = 14

/** Quanto a lâmina pode crescer do pé (x, y) naquele rumo, com aquela curva; 0 = nada. */
type Cabe = (x: number, y: number, rumo: number, curva: number, comprimento: number, sorteio: number) => number

const SEMPRE_CABE: Cabe = (_x, _y, _rumo, _curva, comprimento) => comprimento

const preso = (v: number): number => Math.min(1, Math.max(0, v))

function vaoEntreLaminas(m: Mancha, escada: Escada): Textura {
  return (_u, _v, x, y, p, s) => {
    const t = preso(-m.d(x, y) / ENTRA)
    const cor = tomDaEscada(escada, VAO_DA_BEIRA + (VAO_DO_MIOLO - VAO_DA_BEIRA) * t * t * (3 - 2 * t) + ruido(x * 0.11 + p.su, y * 0.11 + p.sv) * 0.8)
    s[0] = cor[0]
    s[1] = cor[1]
    s[2] = cor[2]
  }
}

/** `folego` (0 a 1) diz se a mecha é cheia e comprida ou curta e rala. */
function porMecha(c: ContextoDoCarimbo, cena: Cena, escada: Escada, q: Mecha, x: number, y: number, rumo: number, folego: number, semente: number, cabe: Cabe): void {
  const sorte = sorteioDaPeca(c.semente, 9100 + semente)
  const [poucas, muitas] = q.laminas
  const [curta, longa] = q.comprimento
  const n = Math.round(poucas + (muitas - poucas) * preso(folego + (sorte(0, 1) - 0.5) * 0.5))
  const daMecha = (sorte(0, 7) - 0.5) * 0.9
  for (let i = 0; i < n; i += 1) {
    const lugar = n === 1 ? 0 : i / (n - 1) - 0.5
    const aoLado = lugar * q.lado * (n - 1)
    const px = x - Math.sin(rumo) * aoLado
    const py = y + Math.cos(rumo) * aoLado
    const vira = rumo + lugar * q.abre + (sorte(i, 2) - 0.5) * 0.3
    const curva = daMecha + lugar * 0.3 + (sorte(i, 5) - 0.5) * 0.25
    const comprimento = cabe(px, py, vira, curva, (curta + (longa - curta) * preso(folego + (sorte(i, 3) - 0.5) * 0.7)) * (1 - 0.35 * Math.abs(lugar)), sorte(i, 8))
    if (comprimento < MENOR_LAMINA) continue
    const f = { x: px, y: py, rumo: vira, comprimento, largura: q.largura * (0.84 + 0.32 * sorte(i, 4)), curva, bojo: 0.35, cheia: 0 }
    // A que aponta para a luz é mais clara que a que aponta para a sombra.
    const tom = q.tom + 0.5 * (Math.cos(vira) * LUZ_X + Math.sin(vira) * LUZ_Y) + (sorte(i, 6) - 0.5) * 0.7
    const lanca = i % q.lanca === 0
    if (q.noChao !== undefined && lanca) cena.sombras.push({ forma: formaDaFolha(f), z: 1.8, suave: 1, forca: q.noChao })
    porRente(c, cena, f, { pe: tomDaEscada(escada, tom - 1), corpo: tomDaEscada(escada, tom), ponta: tomDaEscada(escada, tom + 0.8) }, {
      dobra: 0.06,
      nasce: q.nasce,
      semente: 100 + semente + i,
      projeta: lanca ? { dist: 1.2, forca: q.sombra, suave: 0.8 } : undefined,
    })
  }
}

/** O caminho mais curto de um rumo a outro, em radianos com sinal. */
const daquiAte = (de: number, ate: number): number => Math.atan2(Math.sin(ate - de), Math.cos(ate - de))

function porRetalho(c: ContextoDoCarimbo, cena: Cena, escada: Escada, m: Mancha, jeito: Jeito, meio: number): void {
  cena.sombras.push({ forma: m, z: 2.4, suave: 1.6, forca: 0.2 })
  const salto = c.semente * 13.7
  // A lâmina encolhe até a ponta caber: dentro do quadro e sem tapar um furo.
  const cabe: Cabe = (x, y, rumo, curva, comprimento, sorteio) => {
    const entra = DENTRO_DO_FURO * sorteio * sorteio
    for (let L = comprimento; L >= MENOR_LAMINA; L *= 0.8) {
      const px = x + (Math.cos(rumo) - Math.sin(rumo) * curva) * L
      const py = y + (Math.sin(rumo) + Math.cos(rumo) * curva) * L
      if (Math.abs(px) < meio - 1 && Math.abs(py) < meio - 1 && !(m.noFuro(px, py) && m.d(px, py) > entra)) return L
    }
    return 0
  }
  const poe = (f: Fieira, r: number, l: Lugar): void => {
    const folego = 0.5 + ruido(l.x * 0.07 + 31 + r * 5, l.y * 0.07 + salto) * 1.5
    const tomba = ruido(l.x * 0.05 + salto, l.y * 0.05 + 7) * 2
    // No eixo, a lâmina vai para a ponta que já estava mais perto dela.
    const ponta = Math.cos(l.fora - c.giro) >= 0 ? c.giro : c.giro + Math.PI
    const sai = l.fora + (jeito.noEixo ? (tomba + daquiAte(l.fora, ponta)) / 2 : tomba)
    const vento = jeito.noEixo ? c.giro + ruido(l.x * 0.05 + salto, l.y * 0.05 + 19) * 2.6 : c.semente * 2.1 + ruido(l.x * 0.03 + salto, l.y * 0.03 + 19) * 5.5
    porMecha(c, cena, escada, f, l.x - Math.cos(l.fora) * f.pe, l.y - Math.sin(l.fora) * f.pe, sai + daquiAte(l.fora, vento) * f.vento, folego, r * 700 + l.numero * 9, cabe)
  }
  const fieira = (f: Fieira, r: number): void => {
    for (const l of naBeira(m, f.fundo, f.vao, 9000 + r * 10 + c.semente)) poe(f, r, l)
  }
  fieira(jeito.deBaixo, 0)
  cena.partes.push(c.peca(m, { classe: 'folha', rgb: escada[2] }, { bisel: 0, contorno: 0, textura: vaoEntreLaminas(m, escada) }))
  jeito.deCima.forEach((f, i) => fieira(f, i + 1))
  for (const l of noMiolo(m, jeito.miolo.fundo, jeito.miolo.vao, 9500 + c.semente)) poe(jeito.miolo, 6, l)
  for (const l of noMiolo(m, jeito.brotos.fundo, jeito.brotos.vao, 9400 + c.semente)) poe(jeito.brotos, 5, l)
}

const DE_BAIXO: Fieira = { fundo: 0, vao: 5.4, pe: 6, laminas: [3, 5], lado: 2, abre: 0.9, comprimento: [12, 18], largura: 2.8, tom: 0.9, sombra: 0.25, noChao: 0.22, lanca: 2, nasce: 0.02, vento: 0 }
const DE_CIMA: Fieira = { fundo: 1, vao: 5.4, pe: 7, laminas: [3, 5], lado: 2.1, abre: 0.8, comprimento: [12, 16], largura: 2.9, tom: 2.1, sombra: 0.3, lanca: 1, nasce: 0.4, vento: 0.2 }
const DE_DENTRO: Fieira = { ...DE_CIMA, fundo: 6, tom: 2.7, vento: 0.7, sombra: 0.22 }
const MIOLO: Fieira = { ...DE_CIMA, fundo: 5, pe: 6, tom: 3.15, vento: 0.95, sombra: 0.16, nasce: 0.45 }
const BROTOS: Fieira = { ...MIOLO, fundo: 6, vao: 19, laminas: [2, 4], comprimento: [10, 14], largura: 2.5, tom: 4.1, sombra: 0.2 }

const COMUM: Jeito = { mancha: { liga: 8, torta: 7, onda: 11 }, deBaixo: DE_BAIXO, deCima: [DE_CIMA, DE_DENTRO], miolo: MIOLO, brotos: BROTOS, noEixo: false }
const NA_TRILHA: Jeito = {
  mancha: { liga: 8, torta: 5, onda: 9 },
  deBaixo: { ...DE_BAIXO, comprimento: [10, 15] },
  deCima: [{ ...DE_CIMA, comprimento: [10, 14] }],
  miolo: { ...MIOLO, fundo: 3, comprimento: [10, 14] },
  brotos: { ...BROTOS, fundo: 4, vao: 15 },
  noEixo: true,
}
/** O retalho grande é de capim mais alto: a lâmina cresce, e são menos para pintar. */
const alta = (f: Fieira): Fieira => ({ ...f, lanca: 2, sombra: f.sombra * 1.15, vao: f.vao * 1.28, pe: f.pe * 1.2, lado: f.lado * 1.2, largura: f.largura * 1.22, comprimento: [f.comprimento[0] * 1.2, f.comprimento[1] * 1.2] })
const ALTO: Jeito = { mancha: { liga: 12, torta: 15, onda: 16 }, deBaixo: alta(DE_BAIXO), deCima: [alta(DE_CIMA), alta(DE_DENTRO)], miolo: alta(MIOLO), brotos: { ...alta(BROTOS), vao: 26 }, noEixo: false }

/** Um tufinho solto: um punhado de lâminas de um pé só, mais cheio para um lado, com umas claras por cima. */
function porTufinho(c: ContextoDoCarimbo, cena: Cena, escada: Escada, t: Lobulo, numero: number): void {
  const rumo = sorteioDaPeca(c.semente, 9700 + numero)(0, 1) * VOLTA
  const porte = Math.min(1, t.raio / RAIO_DO_TUFO)
  const solta: Mecha = { ...DE_BAIXO, lado: 1.3, abre: 1.5, comprimento: [5 + 3 * porte, 7 + 7 * porte], largura: 2.3, noChao: 0.24, lanca: 1 }
  const mecha = (k: number, para: number, q: Mecha): void => porMecha(c, cena, escada, q, t.x - Math.cos(para) * 1.5, t.y - Math.sin(para) * 1.5, para, porte, 5000 + numero * 40 + k * 9, SEMPRE_CABE)
  mecha(0, rumo + 2.6, { ...solta, laminas: [1, 2], tom: 1 })
  mecha(1, rumo - 1.6, { ...solta, laminas: [1, 3], tom: 1.3 })
  mecha(2, rumo + 0.5, { ...solta, laminas: [3, 5], tom: 1.6 })
  mecha(3, rumo, { ...solta, laminas: [2, 4], tom: 3.1, noChao: undefined, nasce: 0.3 })
}

/** Os respingos: tufinhos em dois ninhos, mais juntos num lado e rareando para o outro. */
function porRespingos(c: ContextoDoCarimbo, cena: Cena, escada: Escada, meio: number): void {
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const tufos = espalharPunhado({
    quantos: 6 + (c.semente % 4),
    semente: 9600 + c.semente,
    raioMenor: 1.6,
    raioMaior: RAIO_DO_TUFO,
    vao: 5,
    ninhos: 2,
    alcance: meio * 0.7,
    lugar: (a, b) => {
      const x = (a - 0.5) * meio * 1.2
      const y = (b - 0.5) * meio * 0.7
      return [x * co - y * si, x * si + y * co]
    },
    limite: meio - FOLGA_DO_TUFO,
  })
  for (const t of tufos) porTufinho(c, cena, escada, t, t.numero)
}

function rasteiro(id: string, nome: string, casas: number, montar: (c: ContextoDoCarimbo, cena: Cena, meio: number) => void): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas,
    altura: 0,
    sombra: 'nenhuma',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_DA_FOLHA
      montar(c, cena, (casas * PX) / 2)
    },
  })
}

function retalho(id: string, nome: string, casas: number, escada: Escada, desenhos: readonly Desenho[], jeito: Jeito): CarimboPintado {
  return rasteiro(id, nome, casas, (c, cena, meio) => {
    const { discos, furos = [], soltos = [] } = desenhos[c.semente % desenhos.length]
    porRetalho(c, cena, escada, mancha(girados(discos, c.giro, meio), girados(furos, c.giro, meio), { ...jeito.mancha, semente: 9000 + c.semente }), jeito, meio)
    girados(soltos, c.giro, meio).forEach((t, i) => porTufinho(c, cena, escada, t, 60 + i))
  })
}

export const carimbo = retalho('ilha-de-mato', 'Mato rasteiro', 1.6, VERDE, ILHAS, COMUM)
export const comprida = retalho('ilha-de-mato-comprida', 'Mato rasteiro comprido', 1.6, VERDE, COMPRIDAS, NA_TRILHA)
export const grande = retalho('ilha-de-mato-grande', 'Mato rasteiro grande', 3, VERDE, GRANDES, ALTO)
export const respingos = rasteiro('ilha-de-mato-respingos', 'Respingos de mato', 1.2, (c, cena, meio) => porRespingos(c, cena, VERDE, meio))
export const petroleo = retalho('ilha-de-mato-petroleo', 'Mato rasteiro na sombra', 1.6, PETROLEO, ILHAS, COMUM)
export const palha = retalho('ilha-de-mato-palha', 'Mato rasteiro seco', 1.6, PALHA, ILHAS, COMUM)

export const paleta: readonly Rgb[] = [VERDE, PETROLEO, PALHA].flat()
