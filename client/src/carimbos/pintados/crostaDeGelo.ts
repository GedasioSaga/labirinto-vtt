/**
 * GELO QUEBRADO (22/12/2026): a casca fina de gelo que se partiu, vista de cima.
 *
 * Onde se usa: na neve pisada, na poça e no lago gelado, no piso de pedra de uma caverna fria; a que boia, na água.
 *
 * Como lê a 25% de zoom: chapa azul-cinza de beira em dentes, riscada de branco, com o chão aparecendo nos rombos.
 *
 * Por que é assim: as placas, os dentes, os rombos e os cacos saem da mesma quebra (`_geloPartido.ts`), então casam entre
 * si. O meio é mais azul e deixa ver o chão, a beira é geada, e o reflexo do céu pula de uma placa para a outra.
 *
 * O que foi tentado e não serviu: cada placa com a sua beira e a sua sombra (lia como piso de ardósia), a casca redonda
 * partida em fatias (medalhão), a placa graúda até a beira (vidraça quebrada) e, no raspão, a raspa cheia (tinta branca).
 *
 * As versões, cada uma com id próprio porque muda o uso: quebrada de um lado só (a beira de um buraco ou de uma pisada),
 * os cacos soltos, o raspão (algo pesado arrastado no gelo) e as placas que boiam.
 */
import type { Rgb } from '../../texturas/ruido'
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'
import type { Cena } from '../../texturas/meioTermo/moveis/motor'
import { sorteioDaPeca } from './_folha'
import { medirPlaca, mover, partir, placaInteira, porGelo, porRaspao, TONS_DO_GELO, type Cantos, type JeitoDoGelo, type Medida, type PlacaDeGelo, type Sulco } from './_geloPartido'
import { girar, type Bola, type Sorte } from './_neveSolta'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 1.8
/** Nada passa deste raio, em nenhum giro (px do motor, 56 por casa): sobra a beira do quadro para a sombra. */
const raioDe = (casas: number): number => (casas * 56) / 2 - 2.5
const RAIO = raioDe(CASAS)

const cabe = (cantos: readonly Ponto[], raio: number): boolean => cantos.every(([x, y]) => Math.hypot(x, y) < raio)

/** Leva a peça montada no desenho 0 para o giro do desenho. */
const noGiro = (giro: number, placas: readonly PlacaDeGelo[]): PlacaDeGelo[] =>
  placas.map((p) => ({
    ...p,
    cantos: p.cantos.map(([x, y]) => girar(giro, x, y)),
    racha: p.racha === undefined ? undefined : [girar(giro, ...p.racha[0]), girar(giro, ...p.racha[1]), girar(giro, ...p.racha[2])],
  }))

/** O risco que entra na placa graúda a partir do meio de um lado e morre perto do meio dela. */
function rachaDe(cantos: readonly Ponto[], sorte: Sorte, k: number): readonly [Ponto, Ponto, Ponto] {
  const { x, y } = medirPlaca(cantos)
  const i = Math.floor(sorte(k, 51) * cantos.length)
  const [ax, ay] = cantos[i]
  const [bx, by] = cantos[(i + 1) % cantos.length]
  const comeco: Ponto = [(ax + bx) / 2, (ay + by) / 2]
  const joelho: Ponto = [comeco[0] + (x - comeco[0]) * 0.55 + (sorte(k, 52) - 0.5) * 5, comeco[1] + (y - comeco[1]) * 0.55 + (sorte(k, 53) - 0.5) * 5]
  return [comeco, joelho, [x + (sorte(k, 54) - 0.5) * 10, y + (sorte(k, 55) - 0.5) * 10]]
}

interface Casca {
  /** A mancha que a casca cobre. */
  readonly massa: readonly Bola[]
  /** Os rombos, por onde se vê o chão. */
  readonly rombos: readonly Bola[]
}

/** A distância até a beira da mancha (negativa = dentro), com os rombos tirados. */
const dentroDaCasca = ({ massa, rombos }: Casca, x: number, y: number): number =>
  Math.max(Math.min(...massa.map(([bx, by, r]) => Math.hypot(x - bx, y - by) - r)), ...rombos.map(([bx, by, r]) => r - Math.hypot(x - bx, y - by)))

const CHAPA: readonly Ponto[] = [[-50, -40], [50, -40], [50, 40], [-50, 40]]

/** A área que a placa pode ter: `dentro` se ela está toda na mancha, e a de dente se algum canto dela sai. */
function alvoNaCasca(casca: Casca, dentro: number, dente: number): (cantos: Cantos, medida: Medida) => number {
  return (cantos, { x, y }) => {
    if (dentroDaCasca(casca, x, y) > 12) return 400
    return cantos.some(([px, py]) => dentroDaCasca(casca, px, py) > 2.5) ? dente : dentro
  }
}

/** Racha a chapa, fica com as placas que caem na mancha e solta as da beira. */
function placasDaCasca(casca: Casca, sorte: Sorte): PlacaDeGelo[] {
  return partir(CHAPA, alvoNaCasca(casca, 420, 40), sorte).flatMap((cantos, k): PlacaDeGelo[] => {
    const { x, y, area } = medirPlaca(cantos)
    const d = dentroDaCasca(casca, x, y)
    if (d > 6) return []
    const geada = 0.2 + 0.6 * sorte(k, 61)
    const rumo = Math.atan2(y, x)
    if (d > 0) {
      // As de fora viraram caco: só umas poucas, menores e andadas.
      if (area > 120 || sorte(k, 62) > 0.26) return []
      const anda = 1 + 5 * sorte(k, 63)
      const caco = mover(cantos, Math.cos(rumo) * anda, Math.sin(rumo) * anda, (sorte(k, 64) - 0.5) * 1.4, 0.45 + 0.35 * sorte(k, 65))
      return cabe(caco, RAIO) ? [{ cantos: caco, geada: 0.8, solta: true }] : []
    }
    const solta = d > -5 && area < 90 && sorte(k, 66) < 0.22
    const anda = solta ? 0.8 + 1.8 * sorte(k, 67) : 0
    const levada = solta ? mover(cantos, Math.cos(rumo) * anda, Math.sin(rumo) * anda, (sorte(k, 68) - 0.5) * 0.4, 0.92) : cantos
    return cabe(levada, RAIO) ? [{ cantos: levada, geada, solta, racha: area > 200 ? rachaDe(cantos, sorte, k) : undefined }] : []
  })
}

const SECO: Omit<JeitoDoGelo, 'raio'> = { grossura: 1.05, alfa: 0.78, sombra: 0.22 }

function deGelo(id: string, nome: string, casas: number, salto: number, montar: (c: ContextoDoCarimbo, sorte: Sorte) => PlacaDeGelo[], jeito = SECO): CarimboPintado {
  return carimboPintado({
    id, nome, casas, altura: 0, sombra: 'nenhuma',
    montar: (c: ContextoDoCarimbo, cena: Cena) => porGelo(c, cena, noGiro(c.giro, montar(c, sorteioDaPeca(c.semente, salto))), { ...jeito, raio: (casas * 56) / 2 }),
  })
}

// ---------- a crosta inteira, furada ----------

const CASCAS: readonly Casca[] = [
  { massa: [[-26, 2, 15], [-6, -6, 20], [14, 2, 20], [32, 8, 10]], rombos: [[10, 5, 8]] },
  { massa: [[-32, -6, 10], [-14, 4, 18], [8, -4, 20], [28, 4, 14]], rombos: [[-13, 6, 7], [22, -4, 4.5]] },
  { massa: [[-22, -8, 18], [0, 8, 20], [22, -2, 18]], rombos: [[-2, -2, 8]] },
  { massa: [[-34, 4, 9], [-16, -2, 18], [6, 4, 20], [27, -8, 15]], rombos: [[-10, -2, 7.5], [16, 10, 5]] },
  { massa: [[-24, 6, 17], [-2, -6, 21], [22, 6, 17]], rombos: [[-18, 4, 8]] },
  { massa: [[-33, 6, 9], [-18, 0, 17], [2, -4, 19], [22, 4, 16], [36, 9, 7]], rombos: [[4, -2, 7.5], [-22, 4, 4.5]] },
  { massa: [[-24, -4, 18], [2, 4, 22], [26, -6, 15]], rombos: [[8, 8, 8], [-16, -10, 5]] },
  { massa: [[-28, -8, 14], [-8, 4, 20], [14, -2, 19], [31, 6, 11]], rombos: [[16, 2, 8.5]] },
]

export const carimbo = deGelo('crosta-de-gelo', 'Gelo quebrado', CASAS, 23000, (c, sorte) => placasDaCasca(CASCAS[c.semente % CASCAS.length], sorte))

// ---------- quebrada de um lado só ----------

const LADOS_INTEIROS: readonly Casca[] = [
  { massa: [[-24, 0, 21], [-6, -4, 20], [8, 4, 18], [26, 0, 14]], rombos: [] },
  { massa: [[-22, -5, 20], [-8, 7, 20], [10, -2, 19], [28, 4, 12]], rombos: [] },
  { massa: [[-26, 4, 19], [-8, -4, 22], [10, 5, 17], [26, -4, 14]], rombos: [] },
  { massa: [[-21, 2, 23], [0, -7, 17], [8, 8, 17], [27, 2, 13]], rombos: [] },
  { massa: [[-25, -3, 20], [-9, 5, 21], [9, -6, 17], [25, 5, 14]], rombos: [] },
  { massa: [[-23, 5, 20], [-10, -6, 20], [8, 3, 19], [28, -3, 12]], rombos: [] },
  { massa: [[-24, 0, 22], [-4, 7, 18], [6, -8, 17], [26, 0, 14]], rombos: [] },
  { massa: [[-27, -4, 18], [-10, 4, 22], [10, -1, 18], [27, 6, 12]], rombos: [] },
]

/** Um lado inteiro, em poucas placas graúdas; o outro estilhaçado e espalhado. */
export const quebrada = deGelo('crosta-de-gelo-quebrada', 'Gelo quebrado de um lado', CASAS, 23300, (c, sorte) => {
  const casca = LADOS_INTEIROS[c.semente % LADOS_INTEIROS.length]
  const quebra = (x: number): number => Math.min(1, Math.max(0, (x + 4) / 40))
  const naCasca = alvoNaCasca(casca, 900, 44)
  const alvo = (cantos: Cantos, m: Medida): number => Math.min(naCasca(cantos, m), 60 + 1000 * (1 - quebra(m.x)) ** 2.4)
  return partir(CHAPA, alvo, sorte).flatMap((cantos, k): PlacaDeGelo[] => {
    const { x, y, area } = medirPlaca(cantos)
    const t = quebra(x)
    if (dentroDaCasca(casca, x, y) > 0 || sorte(k, 73) < 0.3 * t) return []
    const solta = t > 0.1
    const anda = t * (1.5 + 13 * t * sorte(k, 74))
    const levada = solta ? mover(cantos, anda, y * 0.03 * anda, (sorte(k, 75) - 0.5) * t * 1.3, 1 - 0.36 * t * sorte(k, 76)) : cantos
    if (!cabe(levada, RAIO)) return []
    return [{ cantos: levada, geada: 0.2 + 0.4 * sorte(k, 77) + 0.35 * t, solta, racha: area > 300 ? rachaDe(levada, sorte, k) : undefined }]
  })
})

// ---------- os cacos soltos ----------

const CASAS_DOS_CACOS = 1.2

/** Os cacos que sobraram: um ninho de maiores que ainda quase casam, e o farelo junto de alguns deles. */
export const cacos = deGelo('crosta-de-gelo-cacos', 'Cacos de gelo', CASAS_DOS_CACOS, 23600, (_c, sorte) => {
  const raio = raioDe(CASAS_DOS_CACOS)
  const maiores = partir(placaInteira(0, 0, 17, 14, 7, sorte, 1), (_cantos, { x, y }) => 42 + 10 * Math.max(0, 14 - Math.hypot(x, y)), sorte).flatMap((cantos, k): Ponto[][] => {
    if (sorte(k, 81) < 0.12) return []
    const { x, y } = medirPlaca(cantos)
    const abre = 0.08 + 0.42 * sorte(k, 82)
    return [mover(cantos, x * abre + (sorte(k, 83) - 0.5) * 4, y * abre + (sorte(k, 84) - 0.5) * 4, (sorte(k, 85) - 0.5) * 1.3, 0.92)]
  })
  const farelo = maiores.flatMap((cantos, k): Ponto[][] => {
    if (sorte(k, 90) < 0.45) return []
    const { x, y } = medirPlaca(cantos)
    const rumo = Math.atan2(y, x) + (sorte(k, 92) - 0.5) * 1.4
    return Array.from({ length: 1 + Math.floor(sorte(k, 93) * 3) }, (_, i): Ponto[] => {
      const longe = 7 + 5 * sorte(k * 5 + i, 94)
      const abre = rumo + (i - 1) * 0.5
      return placaInteira(x + Math.cos(abre) * longe, y + Math.sin(abre) * longe, 1.6 + 1.2 * sorte(k * 5 + i, 86), 1.2 + 0.8 * sorte(k * 5 + i, 88), 4, sorte, 40 + k * 5 + i)
    })
  })
  return [...maiores, ...farelo].filter((cantos) => cabe(cantos, raio)).map((cantos, k): PlacaDeGelo => ({ cantos, geada: 0.45 + 0.5 * sorte(k, 87), solta: true }))
})

// ---------- as placas que boiam ----------

/** Cada placa: [x, y, meio eixo, meio eixo, lados], em px do desenho 0. */
type Boiante = readonly [x: number, y: number, a: number, b: number, lados: number]
const BOIANTES: ReadonlyArray<readonly Boiante[]> = [
  [[-18, -3, 25, 20, 6], [19, -13, 15, 12, 5], [20, 13, 14, 11, 4], [-3, 24, 5, 4, 4], [40, -1, 4, 4, 4], [3, 3, 4, 3, 4]],
  [[9, 2, 26, 21, 7], [-29, -9, 12, 15, 5], [-25, 17, 9, 7, 5], [37, -15, 5, 4, 4], [-14, 24, 3, 3, 4]],
  [[-24, -9, 18, 16, 5], [10, -14, 16, 12, 6], [1, 16, 19, 12, 5], [32, 9, 11, 14, 5], [-26, 17, 5, 4, 4], [-6, 0, 4, 3, 4]],
  [[-5, 0, 27, 22, 6], [32, 9, 12, 11, 5], [-37, 13, 5, 5, 4], [28, -15, 6, 5, 5], [18, 24, 3, 3, 4]],
  [[-28, 4, 16, 18, 6], [1, -16, 14, 10, 4], [10, 11, 18, 14, 6], [35, -9, 10, 12, 5], [-9, 26, 4, 4, 4], [18, -9, 3, 3, 4]],
  [[19, -2, 23, 19, 5], [-19, -12, 15, 12, 6], [-20, 15, 16, 11, 5], [41, 17, 4, 4, 4], [-1, 3, 3, 3, 4]],
  [[-15, -5, 22, 21, 7], [21, 11, 19, 14, 5], [19, -18, 11, 8, 4], [-35, 18, 5, 5, 5], [0, 25, 4, 3, 4]],
  [[0, -12, 20, 13, 5], [-28, 6, 14, 15, 5], [0, 17, 14, 10, 6], [30, 6, 15, 15, 6], [31, -19, 6, 5, 4], [-15, 27, 4, 3, 4]],
]

/** Puxa a placa para o meio até caber: a que passava do quadro saía cortada. */
function paraDentro(cantos: Cantos, raio: number): Cantos {
  const sobra = Math.max(...cantos.map(([x, y]) => Math.hypot(x, y))) - raio
  if (sobra <= 0) return cantos
  const { x, y } = medirPlaca(cantos)
  const longe = Math.hypot(x, y) || 1
  // O canto que sobra não está bem no rumo do meio: anda um pouco mais do que ele sobra.
  return mover(cantos, (-x / longe) * sobra * 1.25, (-y / longe) * sobra * 1.25, 0)
}

/** Na água: de duas a seis placas de quatro a sete lados, meio transparentes, com as miúdas nos vãos. */
export const boiando = deGelo('crosta-de-gelo-boiando', 'Gelo boiando', CASAS, 23900, (c, sorte) =>
  BOIANTES[c.semente % BOIANTES.length].map(([x, y, a, b, lados], k): PlacaDeGelo => {
    const cantos = paraDentro(placaInteira(x, y, a, b, lados, sorte, k + 1), RAIO - 2)
    return { cantos, geada: 0.35 + 0.4 * sorte(k, 91), solta: true, racha: medirPlaca(cantos).area > 260 ? rachaDe(cantos, sorte, k) : undefined }
  }), { grossura: 1.4, alfa: 0.56, sombra: 0.2, naAgua: true })

// ---------- o raspão ----------

/** A marca do que foi arrastado no gelo: sulcos que correm juntos, e a raspa branca que saiu deles. */
export const raspada = carimboPintado({
  id: 'crosta-de-gelo-raspada',
  nome: 'Gelo raspado',
  casas: CASAS,
  altura: 0,
  sombra: 'nenhuma',
  montar(c, cena) {
    const sorte = sorteioDaPeca(c.semente, 24200)
    const arco = (sorte(0, 95) - 0.5) * 0.012
    const sulcos = Array.from({ length: 5 + Math.floor(sorte(0, 96) * 4) }, (_, k): Sulco => {
      const lugar = (sorte(k, 97) - 0.5) * 30
      return {
        de: -43 + 34 * sorte(k, 98) ** 1.6,
        ate: 43 - 38 * sorte(k, 99) ** 1.6,
        lugar,
        abre: lugar * 0.006 + (sorte(k, 102) - 0.5) * 0.06,
        arco: arco * (0.8 + 0.4 * sorte(k, 103)),
        meia: 0.5 + 0.9 * sorte(k, 100) ** 2,
      }
    })
    porRaspao(c, cena, sulcos)
  },
})

/** As cores de partida, para o teste do catálogo: canal até 245, saturação até 0,72. */
export const paleta: readonly Rgb[] = TONS_DO_GELO
