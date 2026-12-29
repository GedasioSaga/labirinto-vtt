/**
 * A PLACA DE PRESSÃO DE METAL e a RENTE AO PISO (29/12/2026), nas mesmas medidas da de pedra (`placaDePressao.ts`), para a placa afundar
 * no mesmo lugar em todos os feitios.
 *
 * - METAL: chapa de aço com ressaltos cruzados, num caixilho de ferro com um parafuso em cada canto. Afundada, a beira do caixilho faz
 *   sombra nela.
 * - RENTE: só a junta fina de uma laje que não encosta nas vizinhas. O miolo é o próprio piso do mapa, sem tinta nenhuma: é o que a
 *   esconde de quem olha depressa. Afundada, a junta abre, o miolo escurece e a parede de baixo e da direita pega luz.
 */
import { hash } from '../../ruido'
import { elipse, poligono, type Forma, type Ponto } from './formas'
import { contato, type Cena, type MaterialDaPeca } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'

const FERRO: MaterialDaPeca = { classe: 'metal', rgb: [0x58, 0x5c, 0x62] }
const CHAPA: MaterialDaPeca = { classe: 'metal', rgb: [0x8b, 0x91, 0x97] }
const ESCURO_DA_FRESTA: MaterialDaPeca = { classe: 'liso', rgb: [0x2e, 0x2f, 0x31] }
const JUNTA: MaterialDaPeca = { classe: 'liso', rgb: [0x3a, 0x35, 0x2f] }
const LUZ_DA_BEIRA: MaterialDaPeca = { classe: 'liso', rgb: [0xd8, 0xd0, 0xc2] }

/** As mesmas frações do menor lado da pegada que a de pedra usa: a meia placa, a fresta e a moldura. */
const MEIA_PLACA = 0.31
const FRESTA = 0.026
const CAIXILHO = 0.06
/** Quanto a chapa encolhe afundada (px): a fresta abre. */
const FRESTA_A_MAIS = 0.7
/** Os ressaltos da chapa: quantos por lado, e o meio comprimento e a meia grossura de cada um (px). */
const RESSALTOS = 5
const MEIO_RESSALTO = [1.5, 0.42] as const
const RAIO_DO_PARAFUSO = 1
/** A junta da rente (px): solta, um risco; afundada, uma vala. */
const LARGURA_DA_JUNTA = { solta: 0.55, afundada: 1.5 } as const
const MIOLO_NA_SOMBRA = 0.2

const CANTOS: readonly Ponto[] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
]
const quadrado = (r: number): Forma => poligono(CANTOS.map(([x, y]): Ponto => [x * r, y * r]))
/** A faixa entre dois quadrados num dos quatro lados, em meia-esquadria. */
function ripa(i: number, fora: number, dentro: number): Forma {
  const [ax, ay] = CANTOS[i]
  const [bx, by] = CANTOS[(i + 1) % CANTOS.length]
  return poligono([[ax * fora, ay * fora], [bx * fora, by * fora], [bx * dentro, by * dentro], [ax * dentro, ay * dentro]])
}

function deMetal(c: ContextoDoMovel, cena: Cena, afundada: boolean): void {
  const P = c.peca
  const L = cena.partes
  const lado = Math.min(c.w, c.h)
  const rf = (MEIA_PLACA + FRESTA) * lado
  const rp = MEIA_PLACA * lado - (afundada ? FRESTA_A_MAIS : 0)
  const ro = rf + CAIXILHO * lado
  cena.sombras.push(contato(quadrado(ro), 0.18))
  CANTOS.forEach((_, i) => {
    L.push(P(ripa(i, ro, rf), FERRO, { eixo: i % 2 === 0 ? 0 : Math.PI / 2, tabua: 0, bisel: 1, tom: 0.9 + 0.08 * hash(i, 1, 3102), contorno: 0.28, semente: 3103 + i }))
  })
  L.push(P(quadrado(rf), ESCURO_DA_FRESTA, { bisel: 0, contorno: 0.14, semente: 3110 }))
  L.push(
    P(quadrado(rp), CHAPA, afundada
      ? { tabua: 0, bisel: 1, tom: 0.78, contorno: 0.26, recesso: { k: 3.2, forca: 0.5 }, semente: 3112 }
      : { tabua: 0, bisel: 1.3, tom: 1, contorno: 0.28, projeta: { dist: 1.1, forca: 0.42 }, semente: 3112 }),
  )
  // Os ressaltos cruzados da chapa: um para cada lado, alternados.
  const passo = (rp * 1.6) / RESSALTOS
  const [comprido, grosso] = MEIO_RESSALTO
  for (let i = 0; i < RESSALTOS; i += 1) {
    for (let j = 0; j < RESSALTOS; j += 1) {
      const [x, y] = [(i - (RESSALTOS - 1) / 2) * passo, (j - (RESSALTOS - 1) / 2) * passo]
      const s = (i + j) % 2 === 0 ? 1 : -1
      const d = Math.SQRT1_2
      const canto = (a: number, b: number): Ponto => [x + (a * comprido - b * grosso) * d, y + s * (a * comprido + b * grosso) * d]
      L.push(P(poligono([canto(-1, -1), canto(1, -1), canto(1, 1), canto(-1, 1)]), CHAPA, { tabua: 0, bisel: 0.5, tom: afundada ? 0.92 : 1.16, contorno: 0.2, semente: 3120 + i * RESSALTOS + j }))
    }
  }
  const rc = (ro + rf) / 2
  CANTOS.forEach(([x, y], i) => {
    L.push(P(elipse(x * rc, y * rc, RAIO_DO_PARAFUSO, RAIO_DO_PARAFUSO), CHAPA, { tabua: 0, bisel: 0.7, tom: 0.86 + 0.1 * hash(i, 2, 3102), contorno: 0.3, semente: 3150 + i }))
  })
}

function rente(c: ContextoDoMovel, cena: Cena, afundada: boolean): void {
  const P = c.peca
  const L = cena.partes
  const r = (MEIA_PLACA + FRESTA) * Math.min(c.w, c.h)
  const largura = afundada ? LARGURA_DA_JUNTA.afundada : LARGURA_DA_JUNTA.solta
  if (afundada) L.push(P(quadrado(r - largura / 2), JUNTA, { bisel: 0, contorno: 0, alfa: MIOLO_NA_SOMBRA, semente: 3160 }))
  CANTOS.forEach((_, i) => {
    // Afundada, os dois lados que recebem a luz (o da direita e o de baixo) mostram a parede da cova.
    const naLuz = afundada && (i === 1 || i === 2)
    L.push(P(ripa(i, r, r - largura), JUNTA, { tabua: 0, bisel: 0, contorno: 0, alfa: (afundada ? 0.78 : 0.42) + 0.1 * hash(i, 3, 3102), suave: 0.3, semente: 3161 + i }))
    if (naLuz) L.push(P(ripa(i, r, r - largura * 0.45), LUZ_DA_BEIRA, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.4, suave: 0.3, semente: 3165 + i }))
  })
}

export const montarPlacaDeMetal: MontarMovel = (c, cena) => deMetal(c, cena, false)
export const montarPlacaDeMetalAfundada: MontarMovel = (c, cena) => deMetal(c, cena, true)
export const montarPlacaRente: MontarMovel = (c, cena) => rente(c, cena, false)
export const montarPlacaRenteAfundada: MontarMovel = (c, cena) => rente(c, cena, true)
