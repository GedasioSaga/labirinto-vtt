/**
 * LASCAS DE ROCHA (22/12/2026): a pedra comprida e pontuda, deitada no chão ou aberta em leque. Como lê a 25% de zoom:
 * riscos grossos de pedra, todos com ponta, cada um com um lado claro e outro escuro.
 *
 * Quebra a repetição das pedras redondas e serve de mureta. São arranjos escritos à mão, oito por versão; as lascas saem
 * dos moldes de `_rochaPontuda.ts`. A sombra jogada no chão é do programa; aqui só o contato do pé e a sombra de uma
 * lasca na outra.
 *
 * O que não deu certo no leque: pedras redondas tapando o pé liam como pipoca. Hoje quem tapa são lascas curtas, que
 * abrem do mesmo ponto que as compridas.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { contato, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { ARDOSIA, GRANITO, type EscadaDaPedra } from './_pedrasSoltas'
import { escuroDaRocha } from './_rochaGrande'
import { fazerLasca, texturaDaLasca, type LascaEscrita } from './_rochaPontuda'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

/** A pedra cor de terra, mais funda e mais cinza que a das pedras redondas: comprida e clara, ela lia como lenha rachada. */
const TERRA: EscadaDaPedra = [rgb('#40362e'), rgb('#5a4a3c'), rgb('#7d6853'), rgb('#a08b71'), rgb('#c4b39b')]

// ---------- deitadas ----------

/** [x do pé, y do pé, rumo em graus, comprimento, largura, molde, espelhada]. */
type Linha = readonly [number, number, number, number, number, number, boolean?]

/** Da que fica embaixo à que fica em cima, com as lasquinhas soltas em volta. */
interface Deitadas {
  readonly lascas: readonly Linha[]
  readonly cacos: readonly Linha[]
}

const UMA: readonly Deitadas[] = [
  { lascas: [[-58, 4, -3, 118, 42, 0]], cacos: [[-30, 30, 160, 13, 8, 1], [22, -24, 20, 10, 6, 6]] },
  { lascas: [[-57, -6, 5, 116, 40, 5, true]], cacos: [[10, 30, 30, 14, 8, 1]] },
  { lascas: [[-58, 0, 1, 117, 40, 2]], cacos: [[-40, -26, 200, 12, 7, 6], [30, 24, 40, 11, 7, 1]] },
  { lascas: [[-57, 6, -6, 114, 44, 3, true]], cacos: [[-10, 34, 100, 13, 8, 1], [44, 22, 10, 9, 6, 6]] },
  { lascas: [[-58, -3, 3, 118, 40, 1]], cacos: [[-46, 28, 150, 12, 8, 1]] },
  { lascas: [[-56, -10, 6, 114, 38, 4]], cacos: [[-4, -32, 250, 12, 7, 6], [-36, 24, 140, 10, 7, 1]] },
  { lascas: [[-58, 5, -4, 116, 42, 7]], cacos: [[4, -30, 330, 13, 8, 1]] },
  { lascas: [[-57, -4, 4, 117, 42, 0, true]], cacos: [[-18, -32, 220, 12, 7, 1], [36, -20, 300, 9, 6, 6]] },
]

const PAR: readonly Deitadas[] = [
  { lascas: [[-20, 32, -14, 62, 24, 1], [-56, -8, 5, 110, 40, 0]], cacos: [[-38, 26, 170, 11, 7, 6]] },
  { lascas: [[-34, -30, 10, 60, 24, 5], [-54, 14, -9, 110, 38, 3, true]], cacos: [[34, 26, 40, 12, 7, 1]] },
  { lascas: [[-56, 2, 0, 112, 38, 2], [22, 40, -74, 62, 24, 6]], cacos: [[-30, 28, 150, 11, 7, 1]] },
  { lascas: [[-40, 32, -24, 66, 26, 0, true], [-55, -12, 7, 112, 38, 1]], cacos: [[-52, 18, 120, 10, 7, 6]] },
  { lascas: [[-54, 10, -4, 108, 40, 7], [-8, -36, 22, 58, 24, 1, true]], cacos: [[-30, -22, 230, 12, 7, 6]] },
  { lascas: [[54, -30, 158, 58, 24, 4], [-56, 8, -2, 112, 40, 5]], cacos: [[16, 36, 60, 11, 7, 1]] },
  { lascas: [[-10, 34, -4, 60, 22, 6, true], [-55, 4, -7, 112, 42, 0]], cacos: [[-34, 34, 170, 12, 8, 1]] },
  { lascas: [[-52, -26, 20, 62, 26, 3], [-52, 18, -12, 108, 38, 1, true]], cacos: [[36, 20, 20, 11, 7, 6]] },
]

const TRIO: readonly Deitadas[] = [
  // Em escada, quase paralelas.
  { lascas: [[6, -30, 12, 56, 22, 1], [-40, 26, -5, 86, 30, 5, true], [-60, -6, 2, 124, 42, 0]], cacos: [[-52, 30, 200, 13, 8, 6], [56, 18, 40, 10, 6, 1]] },
  // Uma atravessada por cima.
  { lascas: [[2, -38, 6, 50, 22, 6, true], [-58, -10, 8, 118, 40, 5], [-46, 38, -30, 90, 28, 1]], cacos: [[34, 32, 20, 14, 8, 1], [-46, 18, 150, 10, 7, 6]] },
  // Ponta com ponta.
  { lascas: [[62, 26, 184, 88, 30, 3], [-4, -32, -8, 56, 20, 6], [-62, 0, -4, 118, 38, 2]], cacos: [[-40, 32, 160, 12, 7, 1]] },
  // A maior partida em duas.
  { lascas: [[-34, -30, -12, 62, 22, 6, true], [12, 12, 12, 54, 32, 5], [-62, 2, 4, 78, 42, 3]], cacos: [[14, 34, 60, 12, 8, 1], [22, -10, -40, 9, 6, 6]] },
  // Em V.
  { lascas: [[-20, 36, 6, 64, 22, 4, true], [-54, 12, 26, 90, 30, 0, true], [-58, -8, -14, 122, 38, 1]], cacos: [[-48, 20, 150, 11, 8, 6]] },
  // A média apoiada na maior.
  { lascas: [[-60, 14, -10, 122, 42, 3, true], [-38, -34, 18, 58, 22, 1], [-10, -38, 62, 82, 28, 0]], cacos: [[-26, 36, 170, 13, 8, 1], [48, 24, 30, 10, 6, 6]] },
  // Feixe apertado.
  { lascas: [[-34, 26, -2, 88, 28, 6], [-20, -26, 5, 66, 24, 5, true], [-60, 0, 0, 122, 36, 4]], cacos: [[-50, -20, 210, 12, 8, 1]] },
  // Soltas, cada uma para um lado.
  { lascas: [[-58, 32, -18, 88, 30, 7], [50, 36, -128, 60, 24, 1, true], [-50, -22, 8, 114, 36, 0, true]], cacos: [[6, 40, 80, 12, 7, 6], [-20, -40, 250, 10, 7, 1]] },
]

// ---------- em leque ----------

/** [rumo em graus, comprimento, largura, molde, espelhada]. */
type Haste = readonly [number, number, number, number, boolean?]

interface Leque {
  /** O ponto de onde todas abrem. */
  readonly x: number
  readonly y: number
  /** Da que fica embaixo à que fica em cima. */
  readonly hastes: readonly Haste[]
  /** As lascas curtas que tapam o pé das compridas. */
  readonly cepo: readonly Haste[]
}

const LEQUE: readonly Leque[] = [
  { x: -46, y: 2, hastes: [[-37, 84, 32, 1], [34, 70, 30, 6, true], [-4, 110, 42, 5]], cepo: [[-78, 26, 18, 1], [70, 24, 18, 6], [16, 34, 22, 1, true]] },
  { x: -46, y: -4, hastes: [[-50, 60, 28, 6], [31, 96, 34, 1, true], [-9, 108, 38, 3]], cepo: [[62, 28, 20, 1], [-28, 32, 20, 0], [172, 14, 16, 6]] },
  { x: -46, y: 0, hastes: [[46, 62, 28, 1], [-32, 90, 32, 7, true], [6, 110, 40, 6, true]], cepo: [[-66, 26, 18, 1], [24, 36, 20, 1], [80, 20, 16, 6]] },
  { x: -46, y: 2, hastes: [[-46, 74, 30, 5, true], [-10, 94, 36, 3], [24, 98, 36, 1]], cepo: [[-76, 24, 18, 6], [58, 30, 20, 1, true], [6, 30, 20, 0]] },
  { x: -46, y: -2, hastes: [[44, 78, 30, 7, true], [-35, 96, 36, 1, true], [4, 88, 34, 3]], cepo: [[74, 24, 18, 1], [-62, 28, 18, 6], [-14, 34, 22, 1]] },
  { x: -46, y: 0, hastes: [[52, 58, 28, 1], [-28, 86, 34, 5], [13, 110, 38, 1, true]], cepo: [[-58, 28, 20, 1, true], [32, 34, 20, 6], [176, 14, 16, 1]] },
  { x: -46, y: 2, hastes: [[-56, 60, 28, 6], [28, 82, 32, 1, true], [-14, 108, 38, 7]], cepo: [[60, 28, 18, 1], [-36, 32, 22, 1], [-86, 20, 16, 6]] },
  { x: -46, y: 0, hastes: [[-34, 86, 32, 3, true], [35, 88, 32, 6], [1, 104, 38, 5, true]], cepo: [[72, 24, 18, 1], [-70, 26, 18, 1, true], [18, 32, 20, 0]] },
]

const LEQUE_CHEIO: readonly Leque[] = [
  { x: -36, y: 2, hastes: [[-84, 58, 26, 6], [76, 56, 26, 1], [-56, 80, 28, 1], [48, 78, 28, 5, true], [-28, 94, 32, 7], [22, 92, 32, 0], [-4, 98, 34, 1, true]], cepo: [[-68, 32, 20, 1], [60, 30, 20, 6], [-14, 40, 22, 1], [34, 34, 20, 1, true]] },
  { x: -36, y: -2, hastes: [[70, 62, 28, 1, true], [-72, 64, 26, 0], [-40, 88, 32, 1], [38, 88, 32, 6], [0, 99, 38, 5]], cepo: [[-56, 34, 20, 6], [54, 32, 20, 1], [18, 40, 22, 1, true], [-22, 36, 20, 1]] },
  { x: -36, y: 0, hastes: [[-78, 60, 26, 1, true], [82, 54, 24, 6], [54, 74, 28, 1], [-50, 84, 30, 6, true], [26, 94, 34, 3], [-14, 98, 36, 1]], cepo: [[-64, 32, 20, 1], [68, 30, 20, 1, true], [40, 36, 20, 6], [6, 38, 22, 1]] },
  { x: -36, y: 2, hastes: [[-62, 74, 28, 5], [66, 62, 28, 1], [40, 84, 30, 1, true], [-34, 92, 32, 6], [-8, 98, 34, 3], [16, 96, 32, 1]], cepo: [[-80, 28, 18, 1], [54, 34, 20, 6], [-22, 38, 22, 1, true], [28, 36, 20, 1]] },
  { x: -36, y: 0, hastes: [[80, 58, 26, 6, true], [-80, 56, 26, 1], [-54, 80, 28, 7], [52, 78, 30, 1], [-24, 96, 34, 1, true], [24, 94, 32, 5, true], [2, 96, 32, 6]], cepo: [[64, 32, 20, 1], [-66, 32, 20, 1, true], [12, 40, 22, 1], [-38, 34, 20, 6]] },
  { x: -36, y: -2, hastes: [[-70, 66, 28, 1], [74, 60, 26, 0, true], [-42, 88, 32, 3], [44, 84, 30, 1], [2, 99, 38, 1, true]], cepo: [[-56, 34, 20, 1], [60, 32, 20, 6], [-18, 40, 22, 6], [24, 36, 22, 1]] },
  { x: -36, y: 2, hastes: [[78, 56, 26, 1], [-76, 62, 26, 6], [50, 78, 28, 6, true], [-46, 86, 32, 1, true], [20, 95, 34, 1], [-14, 98, 34, 5]], cepo: [[62, 32, 20, 1, true], [-62, 32, 20, 1], [4, 40, 22, 1], [36, 34, 18, 6]] },
  { x: -36, y: 0, hastes: [[-66, 70, 28, 0, true], [62, 68, 28, 1], [-38, 88, 30, 1], [34, 90, 32, 7, true], [-10, 98, 34, 6], [12, 96, 32, 1, true]], cepo: [[-52, 34, 20, 1], [50, 34, 20, 1, true], [-24, 38, 20, 6], [22, 38, 22, 1]] },
]

// ---------- a pintura ----------

/** Quantos px a beira de baixo de uma lasca projeta na de baixo dela. */
const SOMBRA_DA_LASCA = 4.5
/** Até este comprimento (px) a lasca é um caco: sem sombra comprida nem o grão da pedra. */
const COMPRIMENTO_DO_CACO = 18
/** Quanto a haste do leque sobe do pé à ponta. */
const HASTE_SOBE = 0.35
const CEPO_SOBE = 0.7

function porLasca(c: ContextoDoCarimbo, cena: Cena, escrita: LascaEscrita, escada: EscadaDaPedra, numero: number): void {
  const caco = escrita.comprimento <= COMPRIMENTO_DO_CACO
  const pronta = fazerLasca(escrita, c.giro, numero)
  cena.sombras.push(contato(pronta.forma, 0.3))
  cena.partes.push(
    c.peca(pronta.forma, caco ? { classe: 'liso', rgb: escada[2] } : { classe: 'pedra', pedra: 'granito', rgb: escada[2] }, {
      bisel: caco ? 0.9 : 1.4,
      contorno: 0.16,
      semente: 1 + numero * 3,
      textura: texturaDaLasca(pronta, escada, escada === TERRA ? 0.3 : 1),
      projeta: { dist: caco ? 1.6 : SOMBRA_DA_LASCA, forca: 0.36, suave: caco ? 1 : 2.2 },
    }),
  )
}

const deitada = ([x, y, rumo, comprimento, largura, molde, vira]: Linha): LascaEscrita => ({ x, y, rumo, comprimento, largura, molde, vira })

function porDeitadas(c: ContextoDoCarimbo, cena: Cena, { lascas, cacos }: Deitadas, escada: EscadaDaPedra): void {
  cacos.forEach((l, k) => porLasca(c, cena, deitada(l), escada, c.semente * 40 + 20 + k))
  lascas.forEach((l, k) => porLasca(c, cena, deitada(l), escada, c.semente * 40 + k))
}

function porLeque(c: ContextoDoCarimbo, cena: Cena, leque: Leque, escada: EscadaDaPedra): void {
  /** A haste sai a `anda` px do ponto comum, no rumo dela. */
  const haste = ([rumo, comprimento, largura, molde, vira]: Haste, anda: number, sobe: number): LascaEscrita => {
    const r = (rumo * Math.PI) / 180
    return { x: leque.x + Math.cos(r) * anda, y: leque.y + Math.sin(r) * anda, rumo, comprimento, largura, molde, vira, sobe }
  }
  leque.hastes.forEach((h, k) => porLasca(c, cena, haste(h, 3, HASTE_SOBE), escada, c.semente * 40 + k))
  leque.cepo.forEach((h, k) => porLasca(c, cena, haste(h, -7, CEPO_SOBE), escada, c.semente * 40 + 20 + k))
}

// ---------- os carimbos ----------

function versao(id: string, nome: string, casas: number, escada: EscadaDaPedra, por: (c: ContextoDoCarimbo, cena: Cena) => void): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = escuroDaRocha(escada)
    por(c, cena)
  }
  return carimboPintado({ id, nome, casas, altura: 0.7, sombra: 'deitada', montar })
}

const deitadas = (id: string, nome: string, casas: number, arranjos: readonly Deitadas[], escada: EscadaDaPedra): CarimboPintado =>
  versao(id, nome, casas, escada, (c, cena) => porDeitadas(c, cena, arranjos[c.semente % arranjos.length], escada))
const emLeque = (id: string, nome: string, arranjos: readonly Leque[], escada: EscadaDaPedra): CarimboPintado =>
  versao(id, nome, 2.4, escada, (c, cena) => porLeque(c, cena, arranjos[c.semente % arranjos.length], escada))

export const carimbo = deitadas('lascas-de-rocha', 'Lascas de rocha', 2.4, TRIO, GRANITO)
export const uma = deitadas('lascas-de-rocha-uma', 'Lasca de rocha sozinha', 2.2, UMA, GRANITO)
export const par = deitadas('lascas-de-rocha-par', 'Par de lascas de rocha', 2.2, PAR, GRANITO)
export const leque = emLeque('lascas-de-rocha-leque', 'Leque de três lascas', LEQUE, GRANITO)
export const lequeCheio = emLeque('lascas-de-rocha-leque-cheio', 'Leque cheio de lascas', LEQUE_CHEIO, GRANITO)

export const ardosia = deitadas('lascas-de-rocha-ardosia', 'Lascas de ardósia', 2.4, TRIO, ARDOSIA)
export const umaDeArdosia = deitadas('lascas-de-rocha-uma-ardosia', 'Lasca de ardósia sozinha', 2.2, UMA, ARDOSIA)
export const lequeDeArdosia = emLeque('lascas-de-rocha-leque-cheio-ardosia', 'Leque cheio de ardósia', LEQUE_CHEIO, ARDOSIA)

export const terra = deitadas('lascas-de-rocha-terra', 'Lascas de rocha de terra', 2.4, TRIO, TERRA)
export const umaDeTerra = deitadas('lascas-de-rocha-uma-terra', 'Lasca de rocha de terra sozinha', 2.2, UMA, TERRA)
export const lequeDeTerra = emLeque('lascas-de-rocha-leque-cheio-terra', 'Leque cheio de rocha de terra', LEQUE_CHEIO, TERRA)

export const paleta: readonly Rgb[] = [...GRANITO, ...ARDOSIA, ...TERRA]
