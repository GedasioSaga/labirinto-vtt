/**
 * FOLHAGEM NA SOMBRA (22/12/2026): o mato de folha larga que cresce por baixo das copas e no vão entre duas árvores. Fecha a
 * passagem da mata sem precisar de parede e faz a copa parecer alta. Como lê a 25% de zoom: um verde bem fundo, o do lado
 * de sombra da copa redonda, com umas folhas mais claras do lado da luz e a beira toda em folha.
 *
 * É escura, mas feita folha por folha, em RAMINHOS: a haste com folhas dos dois lados. De baixo para cima: os raminhos da
 * beira, que saem para o chão; a cama, quase preta de verde, com folhas do fundo para todo lado; os raminhos do meio, um
 * por cima do outro, com o escuro aparecendo entre eles; e três ou quatro raminhos claros do lado da luz. Quem separa uma
 * folha da outra é o pé escuro e a sombra curta na de baixo.
 *
 * A do vão e a franja têm lado certo, e por isso são carimbos próprios: os oito desenhos são os oito rumos. A franja é para
 * riscar no modo Traço, como a de grama: sem giro, o lado cheio fica em cima, debaixo das árvores, e as folhas caem para
 * baixo; quem risca para a direita põe a mata à esquerda da mão. Nela a luz não junta as claras num canto: no traço o
 * desenho se repete, e o canto claro virava estampa.
 *
 * A rala é a mesma folha, opaca e um tom abaixo da grama, em moitinhas soltas com o chão no meio.
 *
 * O que não serviu: a silhueta transparente, com a folha só no recorte (lia como tinta derramada no chão claro); o verde de
 * petróleo, que não era o de nenhuma copa; tom mais fundo que o primeiro da escada, que o piso de luz do pintor clareia e
 * iguala ao vizinho; e todas as folhas para fora do meio, que virava roseta.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import type { Forma } from '../../texturas/meioTermo/moveis/formas'
import { PISO_DA_FOLHA, ruido, type Cena, type Projecao } from '../../texturas/meioTermo/moveis/motor'
import type { DefinicaoDeCarimbo } from '../embutidos'
import { formaDaFolha, LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada, VOLTA, type Folha } from './_folha'
import { mancha, naBeira, noMiolo, type Lobulo, type Mancha } from './_matoRasteiro'
import { porFolhinha, type Escada } from './_moitas'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56
/** O que sobra entre a mancha e o fim do quadro (px): é o lugar das folhas da beira. */
const FOLGA = 17
/** O que a sombra da folha ainda anda depois da ponta dela (px). */
const RESGUARDO = 4
/** A folha que teria de encolher mais que isto para caber no quadro não entra (px). */
const MENOR_FOLHA = 4

/** Da cama à folha clara: os tons do lado de sombra da copa redonda. */
const FUNDA: Escada = ['#23482f', '#2d5a3c', '#386c49', '#457f52', '#569360', '#6ca870'].map(rgb)
/** Entre a folhagem funda e a grama. */
const RALA: Escada = ['#2f6038', '#3a7244', '#47834e', '#579356', '#69a360', '#7ab06d'].map(rgb)

type Sorte = (i: number, k: number) => number

/** Com que se pinta: os tons, o tamanho das folhas e até onde uma ponta pode chegar, do centro do quadro (px). */
interface Pincel {
  readonly c: ContextoDoCarimbo
  readonly cena: Cena
  readonly escada: Escada
  readonly porte: number
  readonly meio: number
}

interface Pousada {
  /** A sombra na folha de baixo. */
  readonly projeta?: Projecao
  /** A sombra no chão: só a das folhas que saem da mancha. */
  readonly noChao?: boolean
}
const NA_BEIRA: Pousada = { projeta: { dist: 1.5, forca: 0.2, suave: 1.1 }, noChao: true }
const NO_FUNDO: Pousada = { projeta: { dist: 1.4, forca: 0.16, suave: 1.1 } }
const NO_MEIO: Pousada = { projeta: { dist: 1.9, forca: 0.28, suave: 1.3 } }
const POR_CIMA: Pousada = { projeta: { dist: 2.4, forca: 0.32, suave: 1.6 } }

/** Põe uma folha, encolhida até a ponta caber no quadro. */
function porNoQuadro({ c, cena, escada, meio }: Pincel, f: Folha, tom: number, o: Pousada): void {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  let comprimento = f.comprimento
  while (comprimento > MENOR_FOLHA && Math.max(Math.abs(f.x + (co - si * f.curva) * comprimento), Math.abs(f.y + (si + co * f.curva) * comprimento)) > meio) comprimento *= 0.86
  if (comprimento <= MENOR_FOLHA) return
  // A largura encolhe menos que o comprimento: em proporção, a folha curta virava farpa.
  const posta: Folha = { ...f, comprimento, largura: f.largura * (0.4 + (0.6 * comprimento) / f.comprimento) }
  if (o.noChao === true) cena.sombras.push({ forma: formaDaFolha(posta), z: 2.4, suave: 1.3, forca: 0.24 })
  const cor = tomDaEscada(escada, tom + 0.35 * (co * LUZ_X + si * LUZ_Y))
  porFolhinha(c, cena, posta, cor, { dobra: 0.1, nervura: 0.045, pe: 0.2 }, { bisel: Math.min(1.1, posta.largura * 0.3), contorno: 0.09, semente: cena.partes.length, projeta: o.projeta })
}

/** Os raminhos nascem em (`x`, `y`); as medidas são em px, já no porte da peça. */
interface Raminho {
  readonly x: number
  readonly y: number
  readonly rumo: number
  readonly haste: number
  readonly folhas: number
  /** O comprimento da folha. */
  readonly folha: number
  /** Quanto a haste entorta, em frações do comprimento dela. */
  readonly curva: number
  readonly tom: number
  /** O número dele no sorteio. */
  readonly numero: number
}

/** A haste com folhas dos dois lados, mais abertas no pé, e uma na ponta. */
function porRaminho(p: Pincel, r: Raminho, o: Pousada): void {
  const sorte = sorteioDaPeca(p.c.semente, 9300 + r.numero)
  const co = Math.cos(r.rumo)
  const si = Math.sin(r.rumo)
  // Só a do chão aparece: no meio das outras a haste some debaixo das folhas.
  if (o.noChao === true) porNoQuadro(p, { x: r.x, y: r.y, rumo: r.rumo, comprimento: r.haste, largura: 1.7 * p.porte, curva: r.curva, bojo: 0, cheia: 0 }, r.tom - 0.8, o)
  const primeiro = sorte(0, 1) < 0.5 ? 1 : -1
  for (let i = 0; i < r.folhas; i += 1) {
    const t = (i + 0.35) / (r.folhas - 0.65)
    const naPonta = i === r.folhas - 1
    const lado = naPonta ? 0 : i % 2 === 0 ? primeiro : -primeiro
    const deLado = r.curva * r.haste * t * t
    // As do meio da haste são as maiores.
    const comprimento = r.folha * (naPonta ? 1.05 : 0.74 + 0.3 * Math.sin(Math.PI * (0.25 + 0.55 * t))) * (0.86 + 0.28 * sorte(i, 3))
    porNoQuadro(
      p,
      {
        x: r.x + co * r.haste * t - si * deLado,
        y: r.y + si * r.haste * t + co * deLado,
        rumo: r.rumo + Math.atan(2 * r.curva * t) + lado * (0.98 - 0.3 * t + (sorte(i, 2) - 0.5) * 0.4),
        comprimento,
        largura: comprimento * (0.45 + 0.09 * sorte(i, 4)),
        curva: -lado * 0.14 + (sorte(i, 5) - 0.5) * 0.2,
        bojo: 0.15,
        cheia: 0.2,
      },
      r.tom + (sorte(i, 6) - 0.5) * 0.35,
      o,
    )
  }
}

/** Como a mancha é e para onde as folhas dela vão, no desenho sem giro. */
interface Feitio {
  readonly lobulos: (sorte: Sorte, alcance: number) => Lobulo[]
  /** Quanto a folha está adiante (as de trás passam por cima do pé dela) e para onde ela aponta. */
  readonly adiante: (u: number, v: number) => number
  readonly rumo: (u: number, v: number) => number
  /** Até quantos px um lóbulo puxa o outro, e quanto a beira anda para dentro e para fora. */
  readonly liga: number
  readonly torta: number
  /** O vão entre dois raminhos da beira (px). */
  readonly vao: number
  /** Quanto da beira é de raminho; o resto, duas folhas juntas. */
  readonly raminhos: number
  /** O escuro inteiriço por baixo das folhas; sem ele, o chão aparece entre elas. */
  readonly cama: boolean
  /** Se a luz junta as folhas claras de um lado. */
  readonly clareiaDeUmLado: boolean
}

/** Um retalho pronto para receber as folhas. */
interface Retalho {
  readonly m: Mancha
  readonly alcance: number
  readonly feitio: Feitio
}

/** Do desenho girado de volta para o sem giro. */
function semGiro(giro: number, x: number, y: number): readonly [number, number] {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return [x * co + y * si, y * co - x * si]
}

const recuada = (m: Mancha, fundo: number): Forma => ({ b: m.b, d: (x, y) => m.d(x, y) + fundo })

/** A beira: aqui um raminho que sai para o chão, ali duas folhas juntas, de fôlego desigual. */
function porBeira(p: Pincel, { m, feitio }: Retalho): void {
  const { porte } = p
  const s = p.c.semente
  for (const l of naBeira(m, porte, feitio.vao * porte, 9900 + s)) {
    const sorte = sorteioDaPeca(s, 300 + l.numero * 3)
    const rumo = l.fora + ruido(l.x * 0.05 + 40, l.y * 0.05 + s * 7.3) * 2.4
    const folego = Math.min(1, Math.max(0, 0.5 + ruido(l.x * 0.08 + 11, l.y * 0.08 + s * 7.3) * 1.6))
    const x = l.x - Math.cos(l.fora) * 6 * porte
    const y = l.y - Math.sin(l.fora) * 6 * porte
    const tom = 1.15 + 0.75 * (Math.cos(l.fora) * LUZ_X + Math.sin(l.fora) * LUZ_Y)
    if (sorte(0, 1) < feitio.raminhos) {
      porRaminho(p, { x, y, rumo, haste: (9 + 9 * folego) * porte, folhas: 3 + Math.round(2 * folego), folha: (11 + 2 * folego) * porte, curva: (sorte(0, 2) - 0.5) * 0.6, tom, numero: l.numero }, NA_BEIRA)
      continue
    }
    for (let i = 0; i < 2; i += 1) {
      const comprimento = (13 + 7 * folego) * (0.85 + 0.3 * sorte(i, 3)) * porte
      porNoQuadro(p, { x, y, rumo: rumo + (i - 0.5) * 0.9, comprimento, largura: (6.6 + sorte(i, 4)) * porte, curva: (sorte(i, 5) - 0.5) * 0.5, bojo: 0.15, cheia: 0.2 }, tom + (sorte(i, 6) - 0.5) * 0.4, NA_BEIRA)
    }
  }
}

/** A cama escura e as folhas do fundo, para todo lado: é o que se vê nos vãos. */
function porCama(p: Pincel, { m, feitio }: Retalho): void {
  const { c, cena, escada, porte } = p
  if (feitio.cama) cena.partes.push(c.peca(recuada(m, 4 * porte), { classe: 'folha', rgb: escada[0] }, { bisel: 0, contorno: 0, semente: 1 }))
  for (const l of noMiolo(m, 4 * porte, 7.6 * porte, 9500 + c.semente)) {
    const sorte = sorteioDaPeca(c.semente, 2000 + l.numero * 3)
    const comprimento = (11 + 4 * sorte(0, 1)) * porte
    porNoQuadro(p, { x: l.x - Math.cos(l.fora) * comprimento * 0.5, y: l.y - Math.sin(l.fora) * comprimento * 0.5, rumo: l.fora, comprimento, largura: comprimento * 0.48, curva: (sorte(0, 2) - 0.5) * 0.4, bojo: 0.15, cheia: 0.2 }, 0.75 + sorte(0, 3), NO_FUNDO)
  }
}

/** Os raminhos do meio, de fora para dentro, e por cima deles os claros. */
function porRamagem(p: Pincel, { m, alcance, feitio }: Retalho): void {
  const { porte } = p
  const s = p.c.semente
  const praLuz = (x: number, y: number): number => (feitio.clareiaDeUmLado ? (x * LUZ_X + y * LUZ_Y) / alcance : 0)
  const rumoEm = (x: number, y: number, torce: number): number => p.c.giro + feitio.rumo(...semGiro(p.c.giro, x, y)) + ruido(x * 0.06 + s * 3.1, y * 0.06 + 9) * torce
  // O tom anda em grupos: sorteado folha por folha, de longe virava chuvisco.
  const grupo = (x: number, y: number): number => 1.5 * ruido(x * 0.045 + s * 5.7, y * 0.045 + 21)
  const meio = noMiolo(m, 6 * porte, 14.5 * porte, 9600 + s)
    .map((l) => ({ ...l, adiante: feitio.adiante(...semGiro(p.c.giro, l.x, l.y)) }))
    .sort((a, b) => b.adiante - a.adiante)
  for (const l of meio) {
    const sorte = sorteioDaPeca(s, 4000 + l.numero * 7)
    const rumo = rumoEm(l.x, l.y, 4)
    const haste = (14 + 6 * sorte(0, 1)) * porte
    porRaminho(p, { x: l.x - Math.cos(rumo) * haste * 0.5, y: l.y - Math.sin(rumo) * haste * 0.5, rumo, haste, folhas: 5 + Math.round(2 * sorte(0, 2)), folha: (12 + 2 * sorte(0, 3)) * porte, curva: (sorte(0, 4) - 0.5) * 0.5, tom: 2.15 + 0.5 * praLuz(l.x, l.y) + grupo(l.x, l.y) + (sorte(0, 5) - 0.5) * 0.4, numero: 500 + l.numero }, NO_MEIO)
  }
  const daPeca = sorteioDaPeca(s, 9800)
  const claros = noMiolo(m, 8 * porte, 19 * porte, 9700 + s)
    .map((l) => ({ ...l, luz: praLuz(l.x, l.y) + (daPeca(l.numero, 1) - 0.5) * 0.25 }))
    .sort((a, b) => b.luz - a.luz)
    .slice(0, 3 + (s % 2))
  for (const l of claros) {
    const rumo = rumoEm(l.x, l.y, 0) + (daPeca(l.numero, 2) - 0.5) * 1.6
    porRaminho(p, { x: l.x - Math.cos(rumo) * 5 * porte, y: l.y - Math.sin(rumo) * 5 * porte, rumo, haste: 9 * porte, folhas: 3, folha: 13.5 * porte, curva: (daPeca(l.numero, 3) - 0.5) * 0.5, tom: 4.5, numero: 800 + l.numero }, POR_CIMA)
  }
}

/** Um lóbulo no meio e os outros em volta, desiguais; umas saem mais redondas, outras mais compridas. */
const REDONDA: Feitio = {
  lobulos: (sorte, alcance) => {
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
  },
  adiante: Math.hypot,
  rumo: (u, v) => Math.atan2(v, u),
  liga: 12,
  torta: 11,
  vao: 9.5,
  raminhos: 0.55,
  cama: true,
  clareiaDeUmLado: true,
}

/** Aberta nas pontas e fina no meio: o vão entre duas copas redondas. */
const AMPULHETA: Feitio = {
  ...REDONDA,
  lobulos: (sorte, alcance) => {
    const cintura = 0.16 + 0.1 * sorte(0, 1)
    return Array.from({ length: 9 }, (_, i) => {
      const t = i / 4 - 1
      const raio = (cintura + (0.36 - cintura) * Math.abs(t) ** 1.4) * (0.85 + 0.3 * sorte(i, 2)) * (Math.abs(t) > 0.9 ? 0.72 : 1)
      return { x: t * (1 - raio) * alcance, y: (sorte(i, 3) - 0.5) * 0.16 * alcance, raio: raio * alcance }
    })
  },
}

/**
 * A beira da mata: cheia em cima; embaixo, uma ou duas barrigas e o recuo entre elas. As duas pontas são retas e da mesma
 * altura, para o módulo seguinte emendar sem cintura.
 */
const FILEIRA: Feitio = {
  ...REDONDA,
  lobulos: (sorte, alcance) => {
    const passo = 0.6 + 0.4 * sorte(0, 3)
    const fase = sorte(0, 4) * VOLTA
    const discos = Array.from({ length: 11 }, (_, i): Lobulo => {
      const raio = 0.3 + 0.14 * Math.sin(i * passo + fase) + 0.04 * (sorte(i, 2) - 0.5)
      return { x: (i / 5 - 1) * 0.68 * alcance, y: (raio - 0.42 + 0.12 * (sorte(i >> 1, 5) - 0.5)) * alcance, raio: raio * alcance }
    })
    for (const lado of [-1, 1]) for (const y of [-0.25, 0]) discos.push({ x: lado * 0.79 * alcance, y: y * alcance, raio: 0.17 * alcance })
    return discos
  },
  adiante: (_u, v) => v,
  rumo: () => Math.PI / 2,
  clareiaDeUmLado: false,
}

/** As moitinhas da rala, da mais cheia à mais miúda: o lugar em volta (em voltas), a distância do meio e o raio (em frações do alcance). */
const MOITINHAS = [
  { volta: 0, longe: 0.48, raio: 0.23 },
  { volta: 0.42, longe: 0.62, raio: 0.18 },
  { volta: 0.68, longe: 0.8, raio: 0.12 },
  { volta: 0.2, longe: 0.88, raio: 0.11 },
  { volta: 0.85, longe: 0.95, raio: 0.1 },
] as const

/**
 * Quatro ou cinco moitinhas de tamanhos diferentes, com o chão entre elas. O lugar é quase certo: sorteado de todo, umas
 * vezes elas se colavam numa guirlanda e outras sobrava uma só.
 */
const ESPALHADA: Feitio = {
  ...REDONDA,
  lobulos: (sorte, alcance) => {
    const volta = sorte(0, 1) * VOLTA
    return MOITINHAS.slice(0, sorte(0, 4) < 0.5 ? 4 : 5).map((q, i) => {
      const a = volta + (q.volta + 0.1 * (sorte(i, 2) - 0.5)) * VOLTA
      return { x: Math.cos(a) * q.longe * alcance, y: Math.sin(a) * q.longe * alcance, raio: q.raio * alcance * (0.85 + 0.4 * sorte(i, 3)) }
    })
  },
  liga: 3,
  torta: 3,
  vao: 10,
  raminhos: 1,
  cama: false,
  clareiaDeUmLado: false,
}

function folhagem(id: string, nome: string, casas: number, feitio: Feitio, porte: number, escada: Escada): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = PISO_DA_FOLHA
    const alcance = (casas * PX) / 2 - FOLGA * porte
    const co = Math.cos(c.giro)
    const si = Math.sin(c.giro)
    const lobulos = feitio.lobulos(sorteioDaPeca(c.semente, 9800), alcance).map((l) => ({ x: l.x * co - l.y * si, y: l.x * si + l.y * co, raio: l.raio }))
    const m = mancha(lobulos, [], { semente: 9850 + c.semente, liga: feitio.liga * porte, torta: feitio.torta * porte, onda: 14 * porte })
    const p: Pincel = { c, cena, escada, porte, meio: (casas * PX) / 2 - RESGUARDO }
    const r: Retalho = { m, alcance, feitio }
    if (feitio.cama) cena.sombras.push({ forma: recuada(m, 1), z: 3, suave: 4.5, forca: 0.2 })
    porBeira(p, r)
    porCama(p, r)
    porRamagem(p, r)
  }
  return carimboPintado({ id, nome, casas, altura: 0, sombra: 'nenhuma', montar })
}

export const carimbo = folhagem('folhagem-na-sombra', 'Folhagem escura', 2.5, REDONDA, 1, FUNDA)
export const miuda = folhagem('folhagem-na-sombra-miuda', 'Folhagem escura miúda', 1.2, REDONDA, 0.8, FUNDA)
export const comprida = folhagem('folhagem-na-sombra-comprida', 'Folhagem escura do vão', 2.5, AMPULHETA, 0.95, FUNDA)
/** O módulo emenda no vizinho e segue o rumo da mão: escolher a franja liga o Traço. */
export const franja: CarimboPintado & Pick<DefinicaoDeCarimbo, 'traco'> = {
  ...folhagem('folhagem-na-sombra-franja', 'Franja de folhagem escura', 3, FILEIRA, 1, FUNDA),
  traco: { espaco: 0.8, emenda: true, rumo: true, preferido: true },
}
export const rala = folhagem('folhagem-na-sombra-rala', 'Folhagem rala', 2, ESPALHADA, 0.9, RALA)

export const paleta: readonly Rgb[] = [...FUNDA, ...RALA]
