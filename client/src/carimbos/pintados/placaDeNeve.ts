/**
 * PLACA DE NEVE (22/12/2026): o retalho raso de neve, visto de cima, que põe inverno em qualquer coisa sem redesenhar nada.
 *
 * Onde se usa: no piso, no degrau, no pé da parede, na rocha, na telha, na laje. Por cima de móvel ou de muro, com "É copa"
 * ligado no carimbo (o campo `copa`) e as copas ligadas na cena. O monte de neve que já existia é um volume visto de frente:
 * este não tem altura, só os 0,05 casa de grossura que a beira mostra.
 *
 * Como lê a 25% de zoom: mancha branca de beira recortada, com um lado azul (o de baixo, à direita). No piso claro é esse
 * lado azul, e a sombra curta junto dele, que a separam da pedra.
 *
 * Por que é assim: a neve é quase branca, e o que a faz neve é a luz. Então o desenho é um relevo (o rolo da beira, a
 * segunda camada que aparece e some, os lombos do vento) e o tom sai dele em degraus, nas cores da neve das nossas copas.
 * O furo é comprido e torto, e nenhum lóbulo da beira é do tamanho do vizinho.
 *
 * O que foi tentado e não serviu: lóbulos todos iguais (lia como nuvem de desenho), furo redondo com a camada em volta
 * (lia como olho), migalha redonda (conta de colar), camada inteira em volta da beira (curva de nível).
 *
 * As versões, cada uma com id próprio porque muda o uso: redonda (uma casa), comprida (topo do muro, degrau; emenda no
 * Traço), com furos (o degelo), angulosa (rocha e telha: cortes retos e a quina da pedra por baixo), encostada (um lado
 * reto, que vai na parede) e varrida pelo vento (o pincel seco).
 */
import type { Rgb } from '../../texturas/ruido'
import { poligono, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { sorteioDaPeca } from './_folha'
import { bolasNoGiro, cadaCelula, campoVazio, girar, novaGrade, picotarABeira, pincelSeco, porBola, porMigalhas, porPlaca, TONS_DA_NEVE, vao, type Bola, type Grade, type Picote, type Placa, type Sorte } from './_neveSolta'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const GRAU = Math.PI / 180
/** O que sobra entre a neve e a beira do quadro, para a sombra dela (px). */
const FOLGA = 2.5
const raioDe = (casas: number): number => (casas * 56) / 2 - FOLGA

/** Um furo escrito: onde começa, para que rumo (graus), o comprimento e a grossura, em px. */
type Furo = readonly [x: number, y: number, rumo: number, comprimento: number, grossura: number]

interface Retalho {
  readonly massa: readonly Bola[]
  readonly furos?: readonly Furo[]
}

/** Como a beira se quebra: os lóbulos grandes e, em trechos, os miúdos. */
interface Beira {
  readonly grandes: Picote
  readonly miudos: Picote
  readonly migalhas: number
}

const BEIRA: Beira = {
  grandes: { menor: 5, maior: 11, tentativas: 34, baias: 0.42 },
  miudos: { menor: 1.5, maior: 4, tentativas: 70, baias: 0.5 },
  migalhas: 5,
}

const NEVE: Omit<Placa, 'raio'> = { altura: 4.6, rolo: 5.6, camada: { recuo: 8, varia: 16, altura: 1.5 }, lombos: 4.4 }

/** Quebra a beira e solta as migalhas. */
function gastarABeira(c: ContextoDoCarimbo, g: Grade, campo: Float32Array, b: Beira, sorte: Sorte, raio: number): void {
  picotarABeira(g, campo, b.grandes, sorte)
  // Os miúdos vêm em trechos: picotada por igual, a beira lia como renda.
  const emTurma = (x: number, y: number): boolean => ruido(x * 0.06 + c.semente * 9, y * 0.06 + 70) > -0.03
  picotarABeira(g, campo, b.miudos, (i, k) => sorte(i + 200, k), emTurma)
  porMigalhas(g, campo, b.migalhas, sorte, raio)
}

const furosNoGiro = (c: ContextoDoCarimbo, furos: readonly Furo[] | undefined, sorte: Sorte): readonly Bola[] | undefined =>
  furos?.flatMap(([x, y, rumo, comprimento, grossura], k) => vao(...girar(c.giro, x, y), rumo * GRAU + c.giro, comprimento, grossura, sorte, k + 1))

interface JeitoDoRetalho {
  readonly casas: number
  readonly retalhos: readonly Retalho[]
  readonly beira: Beira
  readonly salto: number
  readonly neve?: Partial<Placa>
}

/** O retalho comum: a massa escrita, a beira quebrada e os furos. */
function retalho(id: string, nome: string, j: JeitoDoRetalho): CarimboPintado {
  const raio = raioDe(j.casas)
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    const sorte = sorteioDaPeca(c.semente, j.salto)
    const { massa, furos } = j.retalhos[c.semente % j.retalhos.length]
    const g = novaGrade(raio)
    const campo = campoVazio(g)
    for (const bola of bolasNoGiro(c.giro, massa)) porBola(g, campo, bola, 7)
    gastarABeira(c, g, campo, j.beira, sorte, raio)
    porPlaca(c, cena, g, campo, { ...NEVE, ...j.neve, raio, furos: furosNoGiro(c, furos, sorte) })
  }
  return carimboPintado({ id, nome, casas: j.casas, altura: 0, sombra: 'nenhuma', montar })
}

// ---------- a placa ----------

export const carimbo = retalho('placa-de-neve', 'Placa de neve', {
  casas: 1.8,
  salto: 21000,
  beira: BEIRA,
  retalhos: [
    { massa: [[-31, 5, 14], [-14, -7, 20], [6, 2, 23], [25, 8, 16], [38, 11, 8]], furos: [[-20, 8, 20, 14, 4]] },
    { massa: [[-35, -5, 10], [-19, 5, 18], [0, 4, 21], [17, -9, 17], [31, -11, 12], [12, 17, 13]], furos: [[10, -2, -30, 13, 3.8]] },
    { massa: [[-28, -8, 17], [-9, 7, 20], [13, -1, 20], [31, 8, 14]], furos: [[28, 6, 160, 9, 3.4]] },
    { massa: [[-37, 4, 9], [-21, 2, 17], [-3, -8, 20], [16, 3, 21], [18, 20, 10], [37, -4, 9]], furos: [[18, 4, 80, 12, 4.2]] },
    { massa: [[-27, -10, 16], [-10, 7, 21], [13, 9, 17], [28, -6, 16], [6, -16, 11]], furos: [[-14, 5, 10, 17, 3.8]] },
    { massa: [[-37, 9, 9], [-20, 2, 19], [2, -6, 21], [20, 5, 17], [36, 10, 10]], furos: [[-20, 3, -70, 9, 3.6]] },
    { massa: [[-31, 6, 15], [-11, -4, 21], [8, 10, 19], [28, -4, 17], [39, -9, 7]], furos: [[20, 0, 150, 14, 4]] },
    { massa: [[-33, -9, 11], [-16, 3, 20], [6, 7, 20], [23, -7, 18], [6, -18, 10]], furos: [[-4, 1, -40, 11, 3.8]] },
  ],
})

/** A de uma casa. */
export const redonda = retalho('placa-de-neve-redonda', 'Placa de neve redonda', {
  casas: 1,
  salto: 21300,
  beira: { grandes: { menor: 5, maior: 9, tentativas: 12, baias: 0.3 }, miudos: { menor: 1.4, maior: 3, tentativas: 26, baias: 0.5 }, migalhas: 3 },
  neve: { altura: 4.2, rolo: 5, camada: { recuo: 6, varia: 11, altura: 1.4 } },
  retalhos: [
    { massa: [[-4, 1, 17], [7, -3, 14]] },
    { massa: [[0, -5, 15], [3, 6, 14], [-7, 3, 11]] },
    { massa: [[-6, -4, 14], [5, 4, 16]] },
    { massa: [[-7, 3, 13], [4, -2, 17]] },
    { massa: [[0, 0, 18], [-8, 6, 10]] },
    { massa: [[5, 3, 15], [-5, -3, 15]] },
    { massa: [[-2, -6, 14], [0, 4, 17]] },
    { massa: [[8, 0, 13], [-4, 1, 17]] },
  ],
})

/**
 * A que corre no topo do muro, no degrau e no pé da cerca. No Traço uma emenda na outra; como também se põe sozinha,
 * escolhê-la não liga o Traço.
 */
export const comprida: CarimboPintado = {
  ...retalho('placa-de-neve-comprida', 'Placa de neve comprida', {
    casas: 2,
    salto: 21600,
    beira: { grandes: { menor: 4, maior: 8.5, tentativas: 22, baias: 0.4 }, miudos: { menor: 1.4, maior: 3.2, tentativas: 26, baias: 0.4 }, migalhas: 1 },
    neve: { camada: { recuo: 4.5, varia: 9, altura: 1.3 } },
    // As pontas têm quase a largura do meio: afinadas, uma placa emendada na outra fazia um pescoço a cada emenda.
    retalhos: [
      { massa: [[-43, 1, 9], [-31, -1, 10], [-16, 1, 11], [0, -1, 10], [17, 1, 12], [33, 0, 10], [43, -1, 9]] },
      { massa: [[-43, -1, 8], [-29, 1, 11], [-13, 2, 9], [5, 0, 12], [22, -2, 10], [42, 0, 10]] },
      { massa: [[-44, 1, 8], [-34, 1, 9], [-20, -1, 12], [-3, 1, 10], [13, 0, 9], [30, -1, 11], [43, 0, 9]] },
      { massa: [[-42, 0, 10], [-26, -2, 10], [-9, 1, 12], [9, 2, 9], [25, 0, 11], [43, -1, 8]] },
      { massa: [[-43, -1, 9], [-32, 1, 10], [-15, 0, 9], [1, -2, 12], [18, 1, 10], [32, 2, 10], [44, 0, 8]] },
      { massa: [[-42, 1, 10], [-23, 0, 12], [-6, -1, 9], [11, 1, 11], [28, 0, 9], [43, 0, 9]] },
      { massa: [[-44, 0, 8], [-33, -2, 10], [-17, 1, 10], [-1, 2, 11], [16, -1, 12], [32, 0, 9], [43, 1, 9]] },
      { massa: [[-43, 1, 9], [-28, 0, 11], [-10, -1, 10], [7, 0, 9], [23, 2, 12], [42, 0, 9]] },
    ],
  }),
  traco: { espaco: 0.8, emenda: true, rumo: true, preferido: false },
}

/** O degelo: dois rombos grandes e a beira toda comida. */
export const furada = retalho('placa-de-neve-furada', 'Placa de neve com furos', {
  casas: 1.8,
  salto: 21900,
  beira: { grandes: { menor: 4, maior: 10, tentativas: 46, baias: 0.56 }, miudos: { menor: 1.5, maior: 4, tentativas: 90, baias: 0.55 }, migalhas: 8 },
  neve: { altura: 3.8, rolo: 4.6 },
  retalhos: [
    { massa: [[-32, 4, 14], [-13, -9, 19], [-6, 10, 16], [12, -1, 22], [31, 7, 15]], furos: [[-26, 4, -24, 24, 6.4], [21, 6, 60, 8, 3.4]] },
    { massa: [[-33, -6, 13], [-16, 6, 19], [5, -4, 21], [10, 14, 14], [29, -5, 16]], furos: [[-24, 0, 30, 9, 3.6], [2, -8, 32, 25, 6]] },
    { massa: [[-30, 6, 16], [-11, -6, 20], [9, 8, 19], [28, -4, 17]], furos: [[-10, -10, 74, 20, 6.2], [24, -4, 10, 9, 3.4]] },
    { massa: [[-34, 0, 12], [-17, -8, 17], [-10, 10, 16], [10, 0, 22], [31, -8, 14]], furos: [[-24, 2, -10, 10, 3.6], [4, 6, -36, 25, 6]] },
    { massa: [[-31, -7, 15], [-12, 4, 21], [8, -10, 17], [14, 10, 17], [32, 0, 14]], furos: [[-24, -4, 38, 23, 6.4], [22, -8, 80, 9, 3.4]] },
    { massa: [[-33, 8, 13], [-15, -2, 20], [6, 9, 18], [10, -10, 16], [30, 3, 16]], furos: [[-22, 2, 100, 8, 3.6], [0, 2, -14, 26, 6.2]] },
    { massa: [[-30, -4, 17], [-9, 8, 20], [11, -6, 20], [30, 6, 15]], furos: [[-20, 6, -50, 21, 6.2], [20, 4, 20, 9, 3.6]] },
    { massa: [[-34, 5, 13], [-17, -7, 18], [-8, 11, 15], [10, 2, 22], [31, -4, 14]], furos: [[-26, 0, 60, 9, 3.4], [-2, -2, 18, 26, 6.4]] },
  ],
})

// ---------- a angulosa ----------

interface Lasca {
  readonly contorno: readonly Ponto[]
  /** As quinas da pedra debaixo: por onde passam, para que rumo correm (graus) e quanto a neve cai para os dois lados. */
  readonly vincos: ReadonlyArray<readonly [x: number, y: number, rumo: number, queda: number]>
}

const CASAS_DA_ANGULOSA = 1.6
const LASCAS: readonly Lasca[] = [
  { contorno: [[-38, -6], [-22, -22], [2, -20], [10, -26], [32, -12], [38, 4], [20, 12], [16, 24], [-8, 18], [-14, 8], [-30, 14]], vincos: [[-14, 0, 106, 0.2], [16, 0, 74, 0.2]] },
  { contorno: [[-36, 10], [-30, -12], [-10, -16], [-4, -26], [18, -20], [38, -14], [34, 8], [14, 10], [6, 22], [-18, 20]], vincos: [[6, -4, 64, 0.24], [-18, 0, 96, 0.09]] },
  { contorno: [[-39, 0], [-26, -18], [-4, -14], [8, -24], [26, -16], [37, 0], [28, 16], [6, 14], [-2, 25], [-24, 18]], vincos: [[2, 0, 28, 0.24], [-20, 4, 66, 0.1]] },
  { contorno: [[-34, -16], [-12, -22], [4, -12], [24, -20], [38, -4], [30, 14], [12, 12], [2, 22], [-22, 16], [-28, 2]], vincos: [[4, 0, -30, 0.24], [-18, 4, -4, 0.09]] },
  { contorno: [[-38, 8], [-34, -10], [-14, -24], [8, -18], [20, -22], [37, -6], [26, 6], [24, 20], [0, 14], [-16, 22]], vincos: [[8, 0, 118, 0.2], [-16, 0, 80, 0.16]] },
  { contorno: [[-36, -8], [-18, -14], [-10, -26], [14, -22], [34, -10], [39, 6], [16, 8], [10, 22], [-12, 20], [-20, 6], [-34, 10]], vincos: [[-4, 0, 40, 0.24], [20, 0, 10, 0.1]] },
  { contorno: [[-39, 4], [-28, -14], [-6, -12], [0, -24], [22, -18], [36, -2], [32, 16], [12, 22], [-4, 12], [-26, 20]], vincos: [[4, 2, 8, 0.24], [-20, 0, -22, 0.09]] },
  { contorno: [[-35, -12], [-16, -24], [6, -16], [28, -18], [38, 2], [20, 8], [18, 22], [-6, 24], [-14, 10], [-36, 12]], vincos: [[-2, 0, 166, 0.22], [2, -16, 196, 0.1]] },
]

/** Para rocha e telha: cortes retos, como a pedra manda, e o vinco dela por baixo. */
export const angulosa = carimboPintado({
  id: 'placa-de-neve-angulosa',
  nome: 'Placa de neve angulosa',
  casas: CASAS_DA_ANGULOSA,
  altura: 0,
  sombra: 'nenhuma',
  montar(c, cena) {
    const raio = raioDe(CASAS_DA_ANGULOSA)
    const sorte = sorteioDaPeca(c.semente, 22200)
    const { contorno, vincos } = LASCAS[c.semente % LASCAS.length]
    const g = novaGrade(raio)
    const campo = campoVazio(g)
    const forma = poligono(contorno.map(([x, y]) => girar(c.giro, x, y)))
    cadaCelula(g, (o, x, y) => {
      campo[o] = forma.d(x, y)
    })
    picotarABeira(g, campo, { menor: 1.6, maior: 5, tentativas: 18, baias: 0.7 }, sorte)
    porMigalhas(g, campo, 3, sorte, raio)
    const planos = vincos.map(([x, y, rumo, queda]) => {
      const a = rumo * GRAU + c.giro
      const [px, py] = girar(c.giro, x, y)
      return { px, py, nx: -Math.sin(a), ny: Math.cos(a), queda }
    })
    porPlaca(c, cena, g, campo, {
      ...NEVE, raio, treme: 0.45, camada: undefined, lombos: 3.4,
      relevo: (x, y) => planos.reduce((h, v) => h - v.queda * Math.abs((x - v.px) * v.nx + (y - v.py) * v.ny), 0),
    })
  },
})

// ---------- a de lado reto ----------

const CASAS_DO_LADO_RETO = 1.8
/** A que distância do meio do quadro fica a parede ou o degrau, em casas: no alto do desenho 0, e vira com o giro. */
export const LADO_DA_PAREDE = 0.36
const PAREDE = -LADO_DA_PAREDE * 56

const ENCOSTADAS: readonly Retalho[] = [
  { massa: [[-34, -21, 6], [-22, -17, 13], [-4, -13, 21], [15, -16, 18], [30, -20, 9]] },
  { massa: [[-33, -20, 8], [-20, -18, 12], [-4, -18, 14], [13, -11, 22], [31, -20, 10]] },
  { massa: [[-31, -19, 10], [-14, -11, 22], [6, -18, 14], [20, -17, 14], [35, -21, 6]] },
  { massa: [[-35, -21, 6], [-20, -14, 18], [-2, -19, 13], [16, -11, 21], [32, -20, 9]] },
  { massa: [[-33, -20, 8], [-18, -18, 13], [-2, -9, 25], [16, -18, 13], [31, -18, 11]] },
  { massa: [[-30, -17, 13], [-12, -18, 14], [6, -10, 23], [22, -18, 13], [36, -21, 6]] },
  { massa: [[-34, -20, 7], [-19, -13, 19], [0, -18, 14], [15, -15, 18], [32, -20, 9]] },
  { massa: [[-32, -19, 10], [-16, -16, 16], [2, -18, 13], [18, -10, 22], [35, -21, 6]] },
]

/** A que se junta no pé da parede e no canto do degrau: reta de um lado, solta do outro. */
export const ladoReto = carimboPintado({
  id: 'placa-de-neve-lado-reto',
  nome: 'Placa de neve encostada',
  casas: CASAS_DO_LADO_RETO,
  altura: 0,
  sombra: 'nenhuma',
  montar(c, cena) {
    const raio = raioDe(CASAS_DO_LADO_RETO)
    const sorte = sorteioDaPeca(c.semente, 22500)
    const g = novaGrade(raio)
    const campo = campoVazio(g)
    const co = Math.cos(c.giro)
    const si = Math.sin(c.giro)
    const daParede = (x: number, y: number): number => y * co - x * si - PAREDE
    for (const bola of bolasNoGiro(c.giro, ENCOSTADAS[c.semente % ENCOSTADAS.length].massa)) porBola(g, campo, bola, 7)
    gastarABeira(c, g, campo, { ...BEIRA, migalhas: 4 }, sorte, raio)
    porPlaca(c, cena, g, campo, {
      ...NEVE, raio,
      relevo: (x, y) => 3.4 * Math.max(0, 1 - Math.max(0, daParede(x, y)) / 24) ** 2,
      corte: (x, y) => -daParede(x, y),
    })
  },
})

// ---------- a raspada ----------

const CASAS_DA_RASPADA = 1.8

/** A neve que o vento varreu: quase só fios, no rumo dele. */
export const raspada = carimboPintado({
  id: 'placa-de-neve-raspada',
  nome: 'Neve varrida pelo vento',
  casas: CASAS_DA_RASPADA,
  altura: 0,
  sombra: 'nenhuma',
  montar(c, cena) {
    const raio = raioDe(CASAS_DA_RASPADA)
    const sorte = sorteioDaPeca(c.semente, 22800)
    const g = novaGrade(raio)
    const campo = pincelSeco(g, c.giro, { meia: raio - 1, larga: 25 + 5 * sorte(0, 1), curva: (sorte(0, 2) - 0.5) * 0.7, cheia: 0.46, semente: c.semente + 1 })
    porPlaca(c, cena, g, campo, { raio, altura: 1.6, rolo: 2.2, lombos: 3, treme: 0.3 })
  },
})

/** As cores de partida, para o teste do catálogo: canal até 245, saturação até 0,72. */
export const paleta: readonly Rgb[] = TONS_DA_NEVE
