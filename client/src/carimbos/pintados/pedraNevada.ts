/**
 * PEDRA COM NEVE (22/12/2026): a pedra solta no inverno, para espalhar na estrada, na clareira e no pé do rochedo. Como lê
 * a 25% de zoom: um ponto branco com a meia-lua escura embaixo e à direita.
 *
 * Quatro versões: sozinha, trio, um punhado de miúdas e só a ponta que desponta da neve. A capa escorre pelo lado da luz
 * até o chão e para na quina do outro lado, onde a face escura aparece. O risco em Y é a quina em que três faces da pedra
 * se encontram por baixo: cada uma cai para um lado, e a neve muda de tom com elas.
 *
 * O que não deu certo: o fio de neve em volta da pedra toda (beira de adesivo; na miúda, rosquinha), os três braços do Y
 * iguais (marca de fábrica) e a ponta no meio do monte, com neve subindo dos dois lados (buraco, ou um olho).
 */
import type { Rgb } from '../../texturas/ruido'
import { uniao, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, ruido, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, sorteioDaPeca } from './_folha'
import { ARDOSIA_FRIA, fazerNeve, pincelada, porNeve, porRisco, TONS_DA_NEVE, type Campo, type Neve, type PedidoDeNeve } from './_pedrasComNeve'
import { fazerPedra, girarPonto, texturaDaPedraSolta, type Canto, type PedraPronta } from './_pedrasSoltas'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 1.2
const GRAU = Math.PI / 180

/** Os feitios, de raio 1: os cantos no sentido do relógio na tela, e quanto a saia de cada lado é mais larga. */
const FEITIOS = {
  quebrada: [[1, -0.1, 0.9], [0.78, 0.5, 1.2], [0.1, 0.82, 0.8], [-0.66, 0.66, 1.2], [-1, 0.04, 0.8], [-0.72, -0.6, 1.1], [-0.02, -0.86, 0.8], [0.68, -0.66, 1.1]],
  cunha: [[1.04, 0.22, 1], [0.3, 0.78, 1.2], [-0.6, 0.7, 0.8], [-1, 0.1, 1.2], [-0.6, -0.62, 0.8], [0.24, -0.78, 1.1], [0.86, -0.34, 0.8]],
  losango: [[1.04, -0.06, 0.9], [0.46, 0.6, 1.2], [-0.2, 0.86, 0.8], [-0.92, 0.34, 1.2], [-1, -0.26, 0.8], [-0.3, -0.82, 1.1], [0.5, -0.66, 0.8]],
  quadrada: [[0.9, -0.48, 0.8], [0.94, 0.36, 1.2], [0.5, 0.8, 0.8], [-0.36, 0.84, 1.2], [-0.9, 0.48, 0.8], [-0.94, -0.32, 1.1], [-0.42, -0.8, 0.8], [0.44, -0.84, 1.1]],
  comprida: [[1.04, 0.02, 0.9], [0.76, 0.46, 1.2], [0.06, 0.6, 0.8], [-0.7, 0.58, 1.2], [-1.04, 0.12, 0.8], [-0.8, -0.42, 1.1], [-0.04, -0.64, 0.8], [0.7, -0.52, 1.1]],
  triangular: [[1, 0.36, 0.9], [0.44, 0.78, 1.2], [-0.4, 0.82, 0.8], [-0.92, 0.46, 1.2], [-0.7, -0.18, 0.9], [-0.16, -0.88, 1.1], [0.38, -0.72, 0.8], [0.82, -0.12, 1.1]],
  mordida: [[1, 0.06, 0.9], [0.74, 0.62, 1.2], [0.06, 0.86, 0.8], [-0.6, 0.68, 1.2], [-1, 0.12, 0.8], [-0.82, -0.5, 1.1], [-0.26, -0.78, 0.8], [0.12, -0.5, 1], [0.6, -0.7, 1.1]],
  chata: [[1.02, -0.26, 0.9], [0.9, 0.3, 1.2], [0.34, 0.7, 0.8], [-0.3, 0.6, 1], [-0.82, 0.66, 0.9], [-1, 0.06, 1.1], [-0.62, -0.62, 0.8], [0.2, -0.76, 1.1], [0.7, -0.68, 0.8]],
  /** As duas pontas que despontam da neve. */
  lamina: [[1, 0.06, 0.8], [0.36, 0.46, 1.2], [-0.46, 0.44, 1], [-0.96, 0.08, 0.8], [-0.44, -0.36, 1], [0.36, -0.38, 1.1]],
  dente: [[0.9, 0.3, 0.9], [0.14, 0.72, 1.2], [-0.7, 0.54, 1], [-0.92, -0.08, 0.9], [-0.28, -0.66, 1], [0.5, -0.5, 1.1]],
} as const satisfies Record<string, readonly Canto[]>

/** Uma pedra do desenho: o feitio, o lugar e o raio (px), quanto ela vira (graus) e a capa (px, na pedra de raio 30, que ela avança; ausente = sem). */
type Posta = readonly [feitio: keyof typeof FEITIOS, x: number, y: number, raio: number, vira: number, capa?: number]

const SOZINHAS: readonly Posta[] = [
  ['quebrada', 0, 0, 29.5, 0, 1],
  ['cunha', 0, 0, 28.5, 20, 0],
  ['losango', 0, 0, 29, -10, 2],
  ['quadrada', 0, 0, 29, 0, 0],
  ['comprida', 0, 0, 29.5, 15, 3],
  ['triangular', 0, 0, 29, 0, 1],
  ['mordida', 0, 0, 29.5, 35, 1],
  ['chata', 0, 0, 29.5, 10, 0],
]

/** De trás para a frente. */
const TRIOS: readonly (readonly Posta[])[] = [
  [['losango', 14, -15, 12, 20, 1], ['quadrada', 16, 11, 13, 0, 0], ['quebrada', -10, 1, 19, 0, 2]],
  [['cunha', -16, -11, 13, 0, 2], ['triangular', -12, 16, 11, 40, 0], ['quadrada', 11, 0, 19, 10, 2]],
  [['quadrada', -2, -20, 11, 30, 1], ['mordida', -13, 7, 17, 0, 2], ['losango', 15, 8, 15, 60, 1]],
  [['chata', 18, -8, 13, 0, 1], ['cunha', 2, 19, 12, 10, 0], ['comprida', -10, -5, 20, -30, 3]],
  [['quebrada', -20, 8, 11, 0, 0], ['losango', 16, 12, 12, 0, 1], ['triangular', 0, -7, 20, 0, 2]],
  [['quadrada', 9, -18, 13, 20, 2], ['chata', -17, -5, 14, 90, 1], ['cunha', 6, 11, 17, 0, 2]],
  [['triangular', -4, 20, 11, 0, 0], ['quebrada', 17, -4, 14, 30, 1], ['mordida', -11, -6, 18, 40, 2]],
  [['losango', -15, 14, 11, 0, 0], ['comprida', 8, 14, 15, 10, 1], ['quadrada', 1, -11, 18, -15, 3]],
]

/** Um punhado de miúdas: um monte de três ou quatro encostadas e as que rolaram para longe. Só as maiores seguram a capa. */
const PUNHADOS: readonly (readonly Posta[])[] = [
  [['losango', -8, 12, 8, 0, 1], ['quadrada', -7, -6, 12, 0, 1], ['cunha', 11, 3, 9.5, 20, 1], ['triangular', 5, 15, 5, 0], ['quebrada', 13, 18, 3.8, 10], ['quadrada', 24, -7, 4, 30], ['losango', 29, -1, 3, 0], ['cunha', -25, 9, 3.4, 60]],
  [['cunha', -10, -12, 6, 0], ['quadrada', 9, 10, 7.5, 20, 0], ['mordida', -11, 2, 10, 0, 1], ['triangular', 7, -6, 12, 0, 1], ['losango', -4, 15, 5, 10], ['quebrada', -13, 20, 4, 0], ['quadrada', 24, 14, 3.6, 0], ['cunha', 5, -27, 3.2, 90]],
  [['cunha', -13, -12, 5.6, 0], ['quadrada', 5, -10, 10, 40, 1], ['losango', -10, 5, 11.5, 0, 1], ['triangular', 9, 8, 8, 0, 1], ['quebrada', -21, -18, 3.6, 0], ['losango', 20, 1, 4.6, 30], ['quadrada', 26, 8, 3.2, 0], ['triangular', -3, 26, 3.6, 0]],
  [['losango', 9, -12, 7.5, 60, 0], ['quebrada', -10, -4, 10, 0, 1], ['cunha', 7, 5, 12, 0, 1], ['quadrada', -7, 12, 6, 0], ['triangular', -16, 17, 4, 20], ['cunha', 25, 1, 4, 0], ['losango', 14, 25, 3.4, 0], ['quebrada', -20, -21, 3.4, 0]],
  [['quadrada', 13, -9, 5.5, 0], ['cunha', -11, 8, 8, 0, 1], ['quebrada', -3, -7, 12.5, 20, 1], ['losango', 10, 7, 9.5, 0, 1], ['triangular', 21, -14, 3.8, 60], ['losango', -2, 19, 4.6, 0], ['quadrada', 5, 25, 3.2, 0], ['cunha', -27, -4, 3.6, 0]],
  [['quadrada', 6, -16, 5.4, 20], ['triangular', -9, -8, 10, 30, 1], ['cunha', -6, 9, 8.5, 0, 0], ['quadrada', 9, -1, 11.5, 0, 1], ['losango', 6, 16, 5.2, 0], ['quebrada', 14, 21, 3.8, 0], ['triangular', -21, 14, 3.4, 0], ['losango', 20, -21, 3.2, 0]],
  [['losango', -11, -13, 5.6, 0], ['quadrada', 9, -9, 9.5, 15, 1], ['mordida', -7, 3, 12, 0, 1], ['cunha', 9, 9, 7.5, 0, 1], ['quebrada', -19, -19, 3.8, 0], ['triangular', 21, 1, 4.6, 0], ['quadrada', 1, 21, 4, 45], ['cunha', -21, 20, 3.4, 0]],
  [['quebrada', 10, -11, 8, 0, 1], ['cunha', -10, -6, 9.5, 0, 1], ['losango', 4, 5, 12, 20, 1], ['triangular', -12, 10, 6, 0], ['quadrada', -20, 15, 4, 0], ['losango', 20, 5, 4.4, 0], ['cunha', 25, 13, 3.2, 30], ['quadrada', -8, -25, 3.6, 0]],
]

/** A ponta que desponta da neve. O lugar dela não gira: fica sempre do lado da sombra, onde a neve que encosta não a tapa. */
const CUNHAS: readonly Posta[] = [
  ['lamina', 6, 8, 21, 20],
  ['dente', 8, 6, 18.5, 0],
  ['lamina', 9, 5, 21, 70],
  ['dente', 5, 9, 19, 200],
  ['lamina', 8, 8, 22, -65],
  ['dente', 9, 4, 18, 110],
  ['lamina', 7, 8, 21, 140],
  ['dente', 6, 7, 19, 60],
]

/** O raio para o qual as medidas da neve foram escritas: na pedra menor elas encolhem junto. */
const RAIO_DA_MEDIDA = 30
/** Na miúda a onda não encolhe tanto quanto a pedra: em 3 px a beira virava serrilha. */
const MENOR_ONDA = 0.5

/** Para que lado a pincelada corre, em graus na tela: o mesmo do rochedo. */
const RUMO_DA_PINCELADA = -50

type Sorte = (i: number, k: number) => number

// ---------- as três faces e o Y ----------

/** As três faces da pedra embaixo da neve: onde elas se encontram e para onde cada uma cai (radianos). */
interface Faces {
  readonly x: number
  readonly y: number
  readonly caem: readonly [number, number, number]
}

/** Quanto cada face cai, por px. */
const QUEDA_DA_FACE = 0.19
/** Um braço do Y comprido e dois curtos: os três iguais liam como marca de fábrica. */
const BRACOS_DO_Y = [1.35, 0.85, 0.6] as const

function facesDa(x: number, y: number, q: number, sorte: Sorte): Faces {
  const primeira = sorte(2, 1) * 360
  return {
    x: x + LUZ_X * 4 * q + (sorte(2, 2) - 0.5) * 8 * q,
    y: y + LUZ_Y * 4 * q + (sorte(2, 3) - 0.5) * 8 * q,
    caem: [primeira * GRAU, (primeira + 120 + (sorte(2, 4) - 0.5) * 56) * GRAU, (primeira + 240 + (sorte(2, 5) - 0.5) * 56) * GRAU],
  }
}

function ondaDasFaces(f: Faces, salto: number): Campo {
  const lados = f.caem.map((a) => [Math.cos(a), Math.sin(a)] as const)
  return (x, y) => -QUEDA_DA_FACE * Math.max(...lados.map(([co, si]) => (x - f.x) * co + (y - f.y) * si)) + ruido(x * 0.09 + salto, y * 0.09) * 1.6
}

/** O Y: a quina em que as três faces se encontram, que a neve deixa ver. */
function porY(c: ContextoDoCarimbo, cena: Cena, neve: Neve, f: Faces, q: number, sorte: Sorte, semente: number): void {
  for (let k = 0; k < 3; k += 1) {
    const a = f.caem[k]
    const b = f.caem[(k + 1) % 3]
    const rumo = Math.atan2(Math.sin(a) + Math.sin(b), Math.cos(a) + Math.cos(b))
    const L = 9 * q * BRACOS_DO_Y[k] * (0.85 + 0.3 * sorte(k, 31))
    const torto = (sorte(k, 32) - 0.5) * 0.7
    const linha = [0, 0.35, 0.7, 1].map((t): Ponto => [f.x + Math.cos(rumo + torto * t) * L * t, f.y + Math.sin(rumo + torto * t) * L * t])
    porRisco(c, cena, neve.forma, linha, 0.75 * Math.sqrt(q), semente + k * 2)
  }
}

// ---------- a neve do pé ----------

/** Quantos px a neve do pé pode sair da pedra, e o campo dela (o `pe` de `PedidoDeNeve`). */
interface Pe {
  readonly folga: number
  readonly campo: PedidoDeNeve['pe']
}

/** Quantos px o fio sai da pedra de raio 30 e quantos sobe nela, no lugar mais farto. */
const FIO = { sai: 2.4, sobe: 3.2 } as const
/** Quantas vezes isso ele tem, no máximo. */
const MAIS_FARTO = 1.25
const SEM_NEVE = -9

/**
 * O fio de neve em que a base some: em trechos, uns fartos e outros nenhum. A volta inteira lia como beira de adesivo.
 * `falha`: 0 = a volta inteira, 0,5 = metade dela.
 */
function fioDoPe(tamanho: number, falha: number, salto: number): Pe {
  const sai = FIO.sai * tamanho
  const sobe = FIO.sobe * tamanho
  return {
    folga: sai + 3,
    campo: (x, y, fora) => {
      // Longe da beira nem sorteia: é o sorteio que pesa.
      if (fora > sai * MAIS_FARTO || fora < -sobe * MAIS_FARTO) return SEM_NEVE
      const farto = Math.min(MAIS_FARTO, (ruido(x * 0.06 + salto, y * 0.06 + salto) + ruido(x * 0.16, y * 0.16 + salto) * 0.35 + 0.5 - falha) * 2.1)
      return Math.min(sai * farto - fora, fora + sobe * farto)
    },
  }
}

/** O monte de neve de onde a ponta sai: quantos px o meio dele se afasta para o lado da luz, os dois raios e até onde ele vai, dentro do quadro. */
const MONTE = { sai: 4, longo: 30, curto: 21, ate: 32.6 } as const

/**
 * O monte da ponta, sem giro do lugar: a neve encosta do lado da luz e sobe na pedra; do outro ela para no pé, e a face
 * escura cai limpa até a sombra. Com a neve subindo dos dois lados e a pedra no meio, a ponta lia como um buraco no monte.
 */
function monteDaPonta(naLuz: Campo, rumo: number, salto: number, sorte: Sorte): PedidoDeNeve['capa'] {
  const co = Math.cos(rumo)
  const si = Math.sin(rumo)
  const daLuz = Math.atan2(LUZ_Y, LUZ_X) + (sorte(3, 2) - 0.5) * 100 * GRAU
  const mx = Math.cos(daLuz) * MONTE.sai
  const my = Math.sin(daLuz) * MONTE.sai
  const lobos = pincelada(rumo, 30, 16, salto + 43)
  const rasgo = pincelada(rumo + 0.6, 15, 7, salto + 19)
  return (x, y, _quina, fora) => {
    const u = ((x - mx) * co + (y - my) * si) / MONTE.longo
    const v = ((y - my) * co - (x - mx) * si) / MONTE.curto
    const monte = Math.min((1 - Math.hypot(u, v)) * MONTE.curto + lobos(x, y) * 15 + rasgo(x, y) * 7, MONTE.ate - Math.hypot(x, y))
    return Math.min(monte, fora + Math.max(0.5, naLuz(x, y) * 8 + 1 + rasgo(x, y) * 8))
  }
}

/** O risco que o vento deixou no monte, em vírgula como as do rochedo. */
function porVento(c: ContextoDoCarimbo, cena: Cena, neve: Neve, sorte: Sorte): void {
  const rumo = (RUMO_DA_PINCELADA + (sorte(4, 1) > 0.5 ? 180 : 0) + (sorte(4, 2) - 0.5) * 50) * GRAU
  const curva = sorte(4, 3) > 0.5 ? 0.9 : -0.9
  for (let i = 0; i < 40; i += 1) {
    const x = (sorte(i, 5) - 0.5) * 44
    const y = (sorte(i, 6) - 0.5) * 44
    const linha = [0, 0.25, 0.5, 0.75, 1].map((t): Ponto => [x + Math.cos(rumo + curva * (t - 0.3)) * 9 * t, y + Math.sin(rumo + curva * (t - 0.3)) * 9 * t])
    if (linha.some(([a, b]) => neve.forma.d(a, b) > -4.5)) continue
    porRisco(c, cena, neve.forma, linha, 0.85, 40)
    return
  }
}

// ---------- a pedra ----------

type Versao = 'sozinha' | 'trio' | 'punhado' | 'cunha'

/** Quanto o fio do pé falha em cada versão. */
const FALHA = { sozinha: 0.42, trio: 0.46, punhado: 0.5 } as const
/** A ponta não tem fio: tem o monte, que passa da pedra este tanto de px. */
const SO_O_MONTE: Pe = { folga: 24, campo: () => SEM_NEVE }

/** Quantos px a capa passa da beira da pedra, onde escorre até o chão. */
const ESCORRE = 1.8

/** Quantos px a sombra da pedra corre no chão. */
const SOMBRA_NO_CHAO: Readonly<Record<Versao, number>> = { sozinha: 6, trio: 5, punhado: 2, cunha: 8 }

function neveDaPedra(c: ContextoDoCarimbo, pronta: PedraPronta, raio: number, avanca: number, faces: Faces, versao: Versao, k: number, sorte: Sorte): Neve {
  const q = raio / RAIO_DA_MEDIDA
  const deOnda = Math.max(q, MENOR_ONDA)
  const salto = c.semente * 7.3 + k * 3.1 + 5
  const rumo = (RUMO_DA_PINCELADA + (sorte(1, 1) - 0.5) * 50) * GRAU
  const lobos = pincelada(rumo, 26 * deOnda, 13 * deOnda, salto)
  const rasgo = pincelada(rumo + 0.6, 15 * deOnda, 7 * deOnda, salto + 19)
  const { x: px, y: py } = pronta.pedra
  const naLuz: Campo = (x, y) => ((x - px) * LUZ_X + (y - py) * LUZ_Y) / raio
  const daPonta = versao === 'cunha'
  const pe = versao === 'cunha' ? SO_O_MONTE : fioDoPe(Math.sqrt(q), FALHA[versao], salto)
  return fazerNeve({
    pedra: pronta,
    folga: pe.folga,
    rolo: daPonta ? 4.2 : 3.4 * q ** 0.6,
    roloDoPe: daPonta ? 3.4 : Math.min(1.8, 1.8 * q ** 0.4),
    // O monte da ponta é alto no meio: chapado, lia como tinta derramada.
    estufa: daPonta ? [20, 7] : [13 * q, 2.2 * q],
    sombra: SOMBRA_NO_CHAO[versao],
    daPedra: 6 * q,
    ilha: daPonta ? 70 : 30 * q * q,
    furo: 0.28 * raio * raio,
    onda: ondaDasFaces(faces, salto),
    redonda: daPonta ? 1.8 : 2.1 * q,
    capa: daPonta
      ? monteDaPonta(naLuz, c.giro + (sorte(3, 1) - 0.5) * 60 * GRAU, salto, sorte)
      : // A capa escorre pelo lado da luz até o chão, e para ali.
        (x, y, quina, fora) => Math.min(quina + (avanca + naLuz(x, y) * 9 + lobos(x, y) * 12 + rasgo(x, y) * 8) * q, (ESCORRE + lobos(x, y) * 4) * q - fora),
    pe: pe.campo,
  })
}

/** O contato com o chão e, nas duas versões rentes, a sombra curta que o programa não faz. */
function porSombra(cena: Cena, forma: Forma, versao: Versao, raio: number): void {
  cena.sombras.push(contato(forma, 0.24))
  if (versao === 'punhado') cena.sombras.push({ forma, z: raio * 0.34, forca: 0.27, suave: 0.9 + raio * 0.08 })
  if (versao === 'cunha') cena.sombras.push({ forma, z: 3.2, forca: 0.26, suave: 2.4 })
}

function porPedra(c: ContextoDoCarimbo, cena: Cena, posta: Posta, k: number, versao: Versao, comY: boolean): void {
  const [feitio, lx, ly, raio, vira, avanca] = posta
  const sorte = sorteioDaPeca(c.semente, 9700 + k * 41)
  const [x, y] = versao === 'cunha' ? [lx, ly] : girarPonto(c.giro, lx, ly)
  const q = raio / RAIO_DA_MEDIDA
  const pronta = fazerPedra(
    {
      x,
      y,
      cantos: FEITIOS[feitio].map(([a, b, s]): Canto => [a * raio, b * raio, s]),
      giro: c.giro + vira * GRAU,
      alto: raio * 0.8,
      saia: raio * 0.44,
      redondo: 0.24,
      macio: raio * 0.02,
      pende: [0.04, 0.03],
      treme: Math.min(0.9, raio * 0.04),
      numero: c.semente * 9 + k + 31,
    },
    raio > 20 ? 0.6 : raio > 8 ? 0.45 : 0.35,
  )
  cena.partes.push(
    c.peca(pronta.forma, { classe: 'pedra', pedra: 'granito', rgb: ARDOSIA_FRIA[2] }, {
      bisel: Math.min(1.2, raio * 0.12),
      contorno: 0.16,
      tom: 0.96 + 0.08 * sorte(0, 1),
      semente: 1 + k * 11,
      textura: texturaDaPedraSolta(pronta, ARDOSIA_FRIA, { grao: raio < 8 ? 0.2 : 0.4, fio: 0.2, pe: 0.1 }),
      projeta: { dist: 1 + raio * 0.1, forca: 0.3, suave: 1.2 },
    }),
  )
  // A miúda do punhado fica sem neve: com um fio em volta, lia como rosquinha.
  if (avanca === undefined && versao !== 'cunha') {
    porSombra(cena, pronta.forma, versao, raio)
    return
  }
  const faces = facesDa(x, y, q, sorte)
  const neve = neveDaPedra(c, pronta, raio, avanca ?? 0, faces, versao, k, sorte)
  porSombra(cena, uniao(pronta.forma, neve.forma), versao, raio)
  porNeve(c, cena, neve, versao === 'cunha' ? 0.8 : 1.1 + q, 2 + k * 11)
  if (versao === 'cunha') porVento(c, cena, neve, sorte)
  else if (comY) porY(c, cena, neve, faces, q, sorte, 3 + k * 11)
}

function pedra(id: string, nome: string, versao: Versao, desenhos: readonly (readonly Posta[])[], altura: number): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = [0x3e, 0x45, 0x4d]
    const postas = desenhos[c.semente % desenhos.length]
    const maior = Math.max(...postas.map((p) => p[3]))
    postas.forEach((posta, k) => porPedra(c, cena, posta, k, versao, versao !== 'cunha' && posta[3] === maior))
  }
  return carimboPintado({ id, nome, casas: CASAS, altura, sombra: altura > 0 ? 'deitada' : 'nenhuma', montar })
}

export const carimbo = pedra('pedra-nevada', 'Pedra com neve', 'sozinha', SOZINHAS.map((p) => [p]), 0.4)
export const trio = pedra('pedra-nevada-trio', 'Três pedras com neve', 'trio', TRIOS, 0.4)
export const punhado = pedra('pedra-nevada-punhado', 'Punhado de pedras com neve', 'punhado', PUNHADOS, 0)
export const cunha = pedra('pedra-nevada-cunha', 'Ponta de pedra na neve', 'cunha', CUNHAS.map((p) => [p]), 0)

export const paleta: readonly Rgb[] = [...ARDOSIA_FRIA, ...TONS_DA_NEVE]
