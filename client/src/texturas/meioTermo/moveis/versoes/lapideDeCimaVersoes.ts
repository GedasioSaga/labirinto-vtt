/**
 * As VERSÕES da lápide vista de cima (22/12/2026, item 16, família Lápides e túmulos): a 1ª, em arco com o olho, é o desenho de
 * `../lapideDeCima.ts`. Cada uma tem a SILHUETA dela, porque a pedra vai às dezenas no mapa:
 *
 * - `ombros`: o arco mais estreito que a pedra, com um ombro de cada lado; o trevo e um raminho no pé.
 * - `trapezio`: mais larga em cima, de topo reto e torto; linhas de texto e a racha que desce da beira.
 * - `cintura`: cabeça larga, cintura fina e pé aberto; o losango na cabeça.
 * - `cruz`: braços curtos que abrem para a ponta; o anel no encontro e um raminho.
 * - `pedestal`: dois degraus e a estela estreita de topo em bico.
 * - `quebrada`: o toco com o texto cortado e a cabeça caída na frente, de cara para cima.
 * - `tombada`: caída inteira de costas, sem inscrição, partida em duas e tomada de musgo.
 */
import { gravado, arco, curva, levarPontos, linhasDeTexto, musgo, porPedraEmPe, porRaminho, VOLTA, type Sinal } from '../apoioDasLapidesETumulos'
import type { Ponto } from '../formas'
import { luzNaCoisa } from '../apoioDosLivrosEPapeis'
import { porPedraCaida, porPedrisco, racha } from '../apoioDaRuinaDePedra'
import { ALTURA_DA_LAPIDE, GROSSURA_DA_LAPIDE, naPegadaDaLapide, NA_LAJE, porLajeDoPe, VALA_DO_SINAL } from '../lapideDeCima'
import type { VersoesDesenhadas } from '.'

const PI = Math.PI

/** O trevo: três folhas quase cheias e o cabo. */
const trevo = (x: number, y: number, r: number): Sinal => [
  ...([[0, -1.12], [-1.1, 0.34], [1.1, 0.34]] as const).flatMap(([u, v]): Sinal => [arco(x + u * r, y + v * r, r * 0.46, r * 0.4, 0, VOLTA, 8), [[x + u * r, y + v * r], [x + u * r * 0.4, y + v * r * 0.4]]]),
  [[x, y], [x + r * 0.12, y + r * 1.1], [x - r * 0.3, y + r * 1.9]],
]

const losango = (x: number, y: number, a: number, b: number): Sinal => [[[x, y - b], [x + a, y], [x, y + b], [x - a, y], [x, y - b]]]

// ---------- de ombros ----------

const deOmbros = naPegadaDaLapide((c, cena, tons, luz) => {
  porLajeDoPe(c, cena, tons, [0.4, 9.6], 19, 4.1, 21)
  porPedraEmPe(c, cena, {
    contorno: [[-14.4, 8], [-15.2, 0.4], [-14.6, -1.2], [-10.2, -1.7], [-9.5, -3.6], ...arco(0, -3.8, 9.3, 6.4, PI, PI * 2, 12), [9.5, -3.6], [10.2, -1.7], [14.6, -1.2], [15.2, 0.4], [14.4, 8]],
    grossura: GROSSURA_DA_LAPIDE,
    tons,
    sem: 22,
    canto: 0.6,
    altura: ALTURA_DA_LAPIDE,
    projeta: NA_LAJE,
    mordidas: [[[-17, -3], [-13.6, -3], [-12.6, 0.6], [-14.4, 2], [-17, 1.6]]],
    riscos: [gravado(trevo(0, -1.8, 3), VALA_DO_SINAL, luz, tons), musgo((x, y) => (y - 6.4) * 0.3 - Math.abs(x - 10) * 0.12, 23)],
  })
  porRaminho(c, cena, { x: -18.6, y: 12, ang: -0.24 }, 1.02, 24)
})

// ---------- em trapézio ----------

const emTrapezio = naPegadaDaLapide((c, cena, tons, luz) => {
  porLajeDoPe(c, cena, tons, [-0.4, 9.6], 17, 4.1, 31)
  porPedraEmPe(c, cena, {
    contorno: [[-11.8, 8], [-17.2, -6.4], [-15.4, -8.6], [13.8, -10.1], [17, -7.6], [12.6, 8]],
    grossura: GROSSURA_DA_LAPIDE,
    tons,
    sem: 32,
    altura: ALTURA_DA_LAPIDE,
    projeta: NA_LAJE,
    mordidas: [[[4.6, -14], [5.6, -8.4], [8.4, -7.2], [10.6, -14]]],
    riscos: [
      gravado(linhasDeTexto(-11, 10.8, [-4.4, -0.9, 2.6], 33), 0.72, luz, tons),
      racha([[-9.6, -9], [-7.4, -5.2], [-9, -2.4], [-6, 1.6], [-6.8, 5]], luz, tons, 0.6, 0.18),
      musgo((x, y) => (y - 7) * 0.3 - Math.abs(x - 6) * 0.1, 34),
    ],
  })
})

// ---------- de cintura fina ----------

const deCintura = naPegadaDaLapide((c, cena, tons, luz) => {
  porLajeDoPe(c, cena, tons, [0, 9.6], 15.2, 4.1, 41)
  const lado = curva([[-11.2, 8], [-9.6, 5.2], [-7, 2.4], [-8.4, -0.4], [-13, -3.2], [-13.8, -6.6], [-9.8, -9.2], [0, -10.2]], 2)
  const outro = lado.slice(0, -1).reverse().map(([x, y]): Ponto => [-x, y])
  porPedraEmPe(c, cena, {
    contorno: [...lado, ...outro],
    grossura: GROSSURA_DA_LAPIDE,
    tons,
    sem: 42,
    canto: 0.4,
    altura: ALTURA_DA_LAPIDE,
    projeta: NA_LAJE,
    mordidas: [[[-9.4, -12], [-8.4, -8.4], [-6, -8.2], [-4.6, -12]]],
    riscos: [
      gravado([...losango(0, -4.7, 6.6, 3.7), ...losango(0, -4.7, 0.9, 0.6), [[0, 1.8], [0, 5.6]]], VALA_DO_SINAL, luz, tons),
      musgo((x, y) => (y - 6.4) * 0.34 - Math.abs(x + 4) * 0.12, 43),
    ],
  })
})

// ---------- em cruz curta ----------

const emCruz = naPegadaDaLapide((c, cena, tons, luz) => {
  porLajeDoPe(c, cena, tons, [0, 9.6], 12.6, 4.2, 51)
  porPedraEmPe(c, cena, {
    contorno: [[-5.8, 8.2], [-4.5, 2], [-4.7, 0.9], [-14.6, 1.9], [-15, -6], [-4.7, -4.9], [-6.2, -12], [6, -12.3], [4.7, -4.9], [14.8, -6.2], [15.2, 1.7], [4.7, 0.9], [4.5, 2], [5.8, 8.2]],
    grossura: 4.3,
    tons,
    sem: 52,
    canto: 0.5,
    roida: 0.35,
    altura: ALTURA_DA_LAPIDE,
    projeta: { dist: 3.6, forca: 0.42, suave: 1.2 },
    riscos: [
      gravado([arco(0, -2, 2.7, 2.2, 0, VOLTA, 12), [[-11.4, -2], [-5.8, -2]], [[5.8, -2], [11.4, -2]], [[0, -9.4], [0, -6.6]], [[0, 2.6], [0, 6]]], 0.72, luz, tons),
      racha([[13.4, -6], [11.4, -4], [12.2, -2], [9.6, 1.2]], luz, tons, 0.5, 0.16),
    ],
  })
  porRaminho(c, cena, { x: 16.8, y: 12.6, ang: PI + 0.36 }, 0.98, 53)
})

// ---------- em pedestal ----------

const emPedestal = naPegadaDaLapide((c, cena, tons, luz) => {
  porLajeDoPe(c, cena, tons, [0, 9.8], 18.6, 4.2, 61)
  porPedraEmPe(c, cena, {
    contorno: [[-12.6, 8.6], [-12.8, 3.4], [12.6, 3.2], [12.8, 8.6]],
    grossura: 6.2,
    tons,
    sem: 62,
    altura: 12,
    projeta: NA_LAJE,
    riscos: [gravado(linhasDeTexto(-8.8, 9, [5.8], 63), 0.66, luz, tons)],
  })
  porPedraEmPe(c, cena, {
    contorno: [[-6.6, 1.4], [-5, -7.2], [0, -11.4], [5, -7.2], [6.6, 1.4]],
    grossura: 5,
    tons,
    sem: 65,
    tom: 1.03,
    altura: ALTURA_DA_LAPIDE,
    projeta: { dist: 5, forca: 0.44, suave: 1.3 },
    riscos: [gravado([...losango(0, -4, 2.5, 2.7)], 0.72, luz, tons), musgo((x, y) => (y + 0.4) * 0.36 - Math.abs(x + 5) * 0.16, 66)],
  })
})

// ---------- quebrada ao meio ----------

/** Quanto a cabeça caída encolhe para caber na pegada ao lado do toco. */
const CABECA_CAIDA = 0.92

const quebrada = naPegadaDaLapide((c, cena, tons, luz) => {
  const [x, y] = [-7.2, -3.2]
  porLajeDoPe(c, cena, tons, [x, y + 9.4], 15, 4, 71)
  porPedraEmPe(c, cena, {
    // A quebra desce de um lado ao outro em três degraus tortos: com dentes iguais o toco lia como coroa, e com muitos, como serra.
    contorno: levarPontos([[-13.2, 8], [-13.9, -5.2], [-11, -6.4], [-7.4, -5.2], [-6, -1.6], [-1.4, -2.4], [1.6, -1.2], [2.6, 1.6], [8.4, 1], [10.6, 3.6], [13.7, 4], [13.2, 8]], x, y),
    grossura: 6,
    tons,
    sem: 72,
    canto: 0.3,
    roida: 0.7,
    partida: true,
    altura: 14,
    projeta: { dist: 3, forca: 0.42, suave: 1.1 },
    riscos: [gravado(linhasDeTexto(x - 10.6, x + 9.4, [y + 1.9, y + 5.2], 73), 0.7, luz, tons)],
  })
  porPedrisco(c, cena, [[-15.4, 11.6, 6, 4], [6.4, -2.4, 5, 4]], tons, 740)
  const ang = 0.3
  const daCabeca = luzNaCoisa(c.giro, ang)
  const k = CABECA_CAIDA
  porPedraCaida(c, cena, {
    x: 8.6,
    y: 5.8,
    ang,
    pontos: levarPontos([[-13.2, 5], [-13.6, -1], ...arco(0, -1.4, 13.6, 8.4, PI, PI * 2, 12), [13.6, -1], [13.2, 5.4], [9.6, 3.4], [6.2, 6.6], [2.4, 4.6], [-1, 6.8], [-5.2, 3.6], [-8, 5.6]], 0, 0, 0, k),
    tons,
    mat: c.m.pedra,
    sem: 75,
    chanfro: 1.9,
    canto: 0.3,
    alto: 6.4,
    // Do 16º ponto em diante o contorno é a quebra.
    partidos: [16, 17, 18, 19, 20, 21, 22],
    larguraDaQuebra: 2.2,
    projeta: { dist: 2.6, forca: 0.44, suave: 1 },
    riscos: [gravado(losango(0, -1.8, 6 * k, 4.6 * k), VALA_DO_SINAL, daCabeca, tons), gravado(losango(0, -1.8, 1, 0.8), 0.7, daCabeca, tons)],
  })
})

// ---------- tombada ----------

const tombada = naPegadaDaLapide((c, cena, tons) => {
  const lugar = { x: -0.2, y: -1, ang: -0.15 }
  const luz = luzNaCoisa(c.giro, lugar.ang)
  const borda = [[-15.6, -7.6] as const, ...arco(5.6, 0, 10.8, 7.8, -PI / 2, PI / 2, 10), [-15.6, 7.6] as const, [-15.6, -7.6] as const]
  porPedraCaida(c, cena, {
    ...lugar,
    pontos: [[-19.4, -10.4], [5.6, -11.2], ...arco(5.6, 0, 14.4, 11.2, -PI / 2 + 0.22, PI / 2 - 0.22, 10), [5.6, 11.2], [-19.2, 10.6]],
    tons,
    mat: c.m.pedra,
    sem: 82,
    chanfro: 2.2,
    canto: 0.7,
    alto: 8,
    // Deitada, a face olha para o céu: mais clara que a das que ficaram em pé.
    luz: 0.1,
    lascas: [{ x: -19.4, y: 5.6, rumo: PI, meia: 3.4, fundo: 3 }, { x: 0.6, y: -11, rumo: -PI / 2, meia: 2.6, fundo: 2 }],
    riscos: [
      gravado([borda], 0.42, luz, tons),
      racha([[-4.6, -11], [-3, -6.2], [-5.6, -2.4], [-2.2, 2.4], [-3.8, 6], [-1.6, 11]], luz, tons, 0.95, 0.24),
      racha([[-3.2, 3.4], [2.4, 5.2], [5, 9.4]], luz, tons, 0.55, 0.16),
      musgo((x, y) => 0.5 - Math.hypot((x + 16) / 8, (y + 6) / 6), 83),
      musgo((x, y) => 0.42 - Math.hypot((x - 13) / 7, (y - 7) / 5), 84),
    ],
  })
})

export const versoesDaLapideDeCima: VersoesDesenhadas = {
  ombros: deOmbros,
  trapezio: emTrapezio,
  cintura: deCintura,
  cruz: emCruz,
  pedestal: emPedestal,
  quebrada,
  tombada,
}
