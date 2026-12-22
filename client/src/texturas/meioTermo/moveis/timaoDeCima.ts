/**
 * TIMÃO VISTO DE CIMA (22/12/2026, item 16 do goal; Porto e navio, qualquer época): a roda do leme como se vê do alto, em
 * pé no convés da popa, com o pedestal atrás e o estrado do timoneiro na frente. O timão de antes (`timao.ts`) é a roda
 * inteira, de frente, para pendurar.
 *
 * COMO LÊ A 25%: um aro achatado e comprido, com botões claros saindo em volta, um miolo de latão e o bloco do pedestal
 * atrás.
 *
 * A RODA É INCLINADA (decisão do Claude, 22/12/2026). Em pé de verdade, vista bem de cima, ela é só uma barra com pinos, e
 * a barra lia como banco ou corrimão. Tombada uns vinte graus para trás, a barra abre num aro achatado, os raios aparecem e
 * ela lê como roda sem perder a medida: 1 casa de comprido por pouco mais de 0,3. O alto dela é o lado do pedestal: os
 * pinos dali são mais claros, e os de baixo ficam na sombra do aro.
 *
 * As versões (`versoes/timaoDeCimaVersoes.ts`) usam a roda daqui.
 */
import { hash, passoSuave } from '../../ruido'
import { caixa, capsula, elipse, menos, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type OpcoesDaPeca } from './motor'
import { G, QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { levada, type Lugar } from './apoioDosCaixotes'
import { luzNaCoisa, noTamanho, tingir } from './apoioDosLivrosEPapeis'
import { dentro, ESCURO_DO_MAR, levarPonto, limitar, liso, madeiraDeMar, paraSombra, pintarNoLugar, porTabua, porTom, veio, type TonsDaMadeira } from './apoioDoBarcoENavio'

/** A altura da roda, em casas. */
export const ALTURA_DO_TIMAO_DE_CIMA = 0.6

// ---------- as medidas (px do protótipo) ----------

const PEGADA: Ponto = [1.1 * G, 0.7 * G]
/** O meio da roda, um pouco para o lado do pedestal. */
const MEIO = -1.2
const RAIO = 21.6
/** Quanto a roda tombada mostra da altura dela. */
const TOMBO = 0.31
const PINOS = 10
const PINO = { sai: 5.6, grosso: 2.05, fino: 1.2 } as const

export interface Roda extends Lugar {
  readonly luz: Ponto
  readonly madeira: TonsDaMadeira
  readonly latao: MaterialDaPeca
}

type Pintor = (x: number, y: number, s: Float32Array, escala: number) => void

export function porNaRoda(c: ContextoDoMovel, cena: Cena, l: Lugar, forma: Forma, mat: MaterialDaPeca, o: OpcoesDaPeca, pintar?: Pintor): void {
  cena.partes.push(c.peca(levada(forma, l), mat, { ...o, textura: pintar === undefined ? undefined : pintarNoLugar(l, pintar) }))
}

/** Monta no tamanho de partida e aumenta depois. Quem estica a pegada para o alto quer a roda de pé: gira um quarto. */
export function noTimao(c: ContextoDoMovel, cena: Cena, montar: (cena: Cena, r: Roda) => void): void {
  const deitado = c.w >= c.h
  const l: Lugar = { x: 0, y: 0, ang: deitado ? 0 : QUARTO }
  const r: Roda = { ...l, luz: luzNaCoisa(c.giro, l.ang), madeira: madeiraDeMar(c.m.madeira, 0.1), latao: c.m.ferragens }
  noTamanho(c, cena, deitado ? PEGADA : [PEGADA[1], PEGADA[0]], (partida) => {
    partida.corDoPiso = ESCURO_DO_MAR
    montar(partida, r)
  })
}

// ---------- o pedestal e o estrado ----------

export function porPedestal(c: ContextoDoMovel, cena: Cena, r: Roda): void {
  const { escada } = r.madeira
  const corpo = caixa(-9.6, -19.2, 9.6, -3.4, 1.6)
  const noChao = levada(corpo, r)
  cena.sombras.push(contato(noChao, 0.32), { forma: noChao, z: 0.45 * G })
  porNaRoda(c, cena, r, corpo, liso(escada[2]), { bisel: 1.8, contorno: 0.24, semente: 3 }, (x, y, s) => porTom(s, escada, 2.55 + 0.7 * veio(x, y, 11)))
  // O tampo, menor e mais claro: duas tábuas e a moldura em volta.
  porNaRoda(c, cena, r, caixa(-7.5, -17.2, 7.5, -5, 1), liso(escada[4]), { bisel: 1.2, contorno: 0.2, semente: 4, projeta: { dist: 1.4, forca: 0.3, suave: 0.8 } }, (x, y, s) => {
    porTom(s, escada, 3.75 + 0.8 * veio(y, x, 13) - 1.3 * passoSuave(0.9, 0.2, Math.abs(x + 0.6)))
  })
}

/** O estrado: duas tábuas gastas no meio, onde o timoneiro pisa. */
export function porEstrado(c: ContextoDoMovel, cena: Cena, r: Roda, quebrada = false): void {
  const tabuas = [
    { y: 9.6, a: 25.6, x: -0.4, sem: 21 },
    { y: 16, a: 25.2, x: 0.6, sem: 27 },
  ] as const
  for (const { y, a, x, sem } of tabuas) {
    const partida = quebrada && sem === 27
    porTabua(c, cena, r.madeira, {
      ...dentro(r, partida ? x - 4.4 : x, y),
      a: partida ? a - 4.4 : a,
      b: 2.95,
      sem,
      tom: 3.5,
      quebra: partida ? [0, 9] : undefined,
      alto: 3,
      pregos: [[-a + 3.4, -1.1], [-a + 3.4, 1.2], ...(partida ? [] : [[a - 3.4, -1.1], [a - 3.4, 1.2]] as const)],
    })
  }
  // O gasto do pé: uma mancha clara que passa de uma tábua para a outra.
  porNaRoda(c, cena, r, elipse(0, 12.8, 15, 5.6), liso(r.madeira.quebra), { bisel: 0, contorno: 0, suave: 6, alfa: 0.36 })
}

// ---------- a roda ----------

/** O ângulo do pino `i`: cinco para o alto e cinco para baixo, nenhum deitado de todo. */
const anguloDo = (i: number): number => ((i + 0.5) * Math.PI * 2) / PINOS

/** Um ponto da roda a `raio` px do eixo, visto de cima: o alto da roda (o seno positivo) vai para o lado do pedestal. */
export const naRoda = (ang: number, raio: number): Ponto => [raio * Math.cos(ang), MEIO - raio * TOMBO * Math.sin(ang)]

/** De 0 (a parte de baixo da roda) a 1 (o alto dela): o que está mais alto pega mais luz. */
const alturaEm = (ang: number): number => 0.5 + 0.5 * Math.sin(ang)

/** O pino torneado: sai fino do aro, engrossa e acaba redondo. No alto e embaixo ele vem na direção do olho, e encurta. */
function porPino(c: ContextoDoMovel, cena: Cena, r: Roda, i: number): void {
  const ang = anguloDo(i)
  const [x, y] = [(RAIO + 1.6) * Math.cos(ang), MEIO - (RAIO * TOMBO + 1.7) * Math.sin(ang)]
  const [dx, dy] = [Math.cos(ang), -0.7 * Math.sin(ang)]
  porPinoEm(c, cena, r, { x, y, ang: Math.atan2(dy, dx) }, PINO.sai * Math.hypot(dx, dy), 2.45 + 2.25 * alturaEm(ang), i)
}

/** O pino num lugar qualquer: o do pedaço que caiu usa o mesmo. */
export function porPinoEm(c: ContextoDoMovel, cena: Cena, r: Roda, lugar: Lugar, comprido: number, tom: number, sem: number): void {
  const { escada } = r.madeira
  const l = dentro(r, lugar.x, lugar.y, lugar.ang)
  const meia = (u: number): number => PINO.fino + (PINO.grosso - PINO.fino) * passoSuave(0.12, 0.62, u / comprido)
  const forma: Forma = { b: [-1, -PINO.grosso, comprido + PINO.grosso, PINO.grosso], d: (u, v) => (u > comprido ? Math.hypot(u - comprido, v) - PINO.grosso : Math.max(Math.abs(v) - meia(Math.max(0, u)), -1 - u)) }
  porNaRoda(c, cena, l, forma, liso(escada[4]), { bisel: 1, contorno: 0.22, semente: 31 + sem, projeta: { dist: 3, forca: 0.34, suave: 1.2 } }, (u, v, s) => porTom(s, escada, tom + 0.6 * veio(u, v, 31 + sem)))
}

/** O pedaço do aro que se perdeu, com os pinos dele: de um ângulo ao outro (rad, de -PI a PI). */
export type Falta = Ponto

/** O ângulo na roda do ponto (x, y) da vista de cima, de -PI a PI. */
const anguloEm = (x: number, y: number): number => Math.atan2(-(y - MEIO) / TOMBO, x)

/** Quantos px o ponto está para dentro do pedaço que falta (negativo: ainda há aro ali). As duas pontas são lascadas. */
function dentroDaFalta([de, ate]: Falta, x: number, y: number): number {
  const ang = anguloEm(x, y)
  const pxPorRad = RAIO * Math.hypot(Math.sin(ang), TOMBO * Math.cos(ang))
  return Math.min(ang - de, ate - ang) * pxPorRad + 2.6 * ruido(x * 0.9 + 3, y * 0.9)
}

/** O aro, os raios, os pinos e o cubo de latão. */
export function porRoda(c: ContextoDoMovel, cena: Cena, r: Roda, falta?: Falta): void {
  const { escada, quebra } = r.madeira
  const caiu = (i: number): boolean => falta !== undefined && dentroDaFalta(falta, ...naRoda(anguloDo(i), RAIO)) > 0
  const todos = Array.from({ length: PINOS }, (_, i) => i)
  const deBaixo = todos.filter((i) => Math.sin(anguloDo(i)) < 0)
  const doAlto = todos.filter((i) => Math.sin(anguloDo(i)) >= 0)

  const inteiro = menos(elipse(0, MEIO, RAIO + 2.7, RAIO * TOMBO + 2.9), elipse(0, MEIO, RAIO - 2.5, RAIO * TOMBO - 1.9))
  const aro: Forma = falta === undefined ? inteiro : { b: inteiro.b, d: (x, y) => Math.max(inteiro.d(x, y), dentroDaFalta(falta, x, y)) }
  cena.sombras.push({ forma: paraSombra([levada(aro, r)]), z: 0.42 * G, solta: true, suave: 2.6, forca: 0.24 })

  // O eixo, da roda ao pedestal.
  porNaRoda(c, cena, r, capsula(0, -9.5, 0, MEIO, 2.5), r.latao, { bisel: 1.6, contorno: 0.24, metal: 0.16, tom: 0.86, semente: 5 })
  for (const i of deBaixo) if (!caiu(i)) porPino(c, cena, r, i)
  for (const i of [...deBaixo, ...doAlto]) {
    const ang = anguloDo(i)
    // Onde o aro caiu, o raio sobrou pela metade, com a ponta clara.
    const ate = caiu(i) ? RAIO * (0.5 + 0.22 * hash(i, 3, 3201)) : RAIO - 1
    const [x0, y0] = naRoda(ang, 3)
    const [x1, y1] = naRoda(ang, ate)
    porNaRoda(c, cena, r, capsula(x0, y0, x1, y1, 1.15), liso(escada[3]), { bisel: 0.9, contorno: 0.2, semente: 51 + i, projeta: { dist: 2.6, forca: 0.3, suave: 1 } }, (x, y, s) => {
      porTom(s, escada, 2.9 + 1.2 * alturaEm(ang) + 0.6 * veio(x, y, 51 + i))
      if (caiu(i)) tingir(s, quebra, passoSuave(2.6, 1, Math.hypot(x - x1, y - y1)))
    })
  }
  porNaRoda(c, cena, r, aro, liso(escada[3]), { bisel: 1.5, contorno: 0.24, semente: 6, projeta: { dist: 3.6, forca: 0.4, suave: 1.4 } }, (x, y, s) => {
    const ang = anguloEm(x, y)
    const u = (ang + Math.PI) * RAIO
    // Cinco cambotas emendadas: o risco cai entre dois pinos.
    const daEmenda = Math.abs(Math.sin((ang * 5) / 2)) * RAIO * 0.4 * Math.hypot(Math.sin(ang), TOMBO * Math.cos(ang))
    porTom(s, escada, 3.05 + 1.25 * alturaEm(ang) + 0.7 * veio(u, y, 7) - 1.3 * passoSuave(0.75, 0.2, daEmenda))
    if (falta !== undefined) tingir(s, quebra, 0.9 * passoSuave(-3, -1, dentroDaFalta(falta, x, y)))
  })
  for (const i of doAlto) if (!caiu(i)) porPino(c, cena, r, i)
  porCubo(c, cena, r)
}

/** O cubo de latão: o tambor curto atrás e, virada para o timoneiro, a calota abaulada com o botão do eixo. */
function porCubo(c: ContextoDoMovel, cena: Cena, r: Roda): void {
  porNaRoda(c, cena, r, elipse(0, MEIO - 2, 4.7, 3.6), r.latao, { bisel: 1.8, contorno: 0.26, metal: 0.08, tom: 0.74, semente: 8, projeta: { dist: 2.4, forca: 0.36, suave: 1.2 } })
  porNaRoda(c, cena, r, elipse(0, MEIO + 0.9, 6.3, 4.3), r.latao, { bisel: 3, contorno: 0.26, metal: 0.08, tom: 0.88, semente: 9, projeta: { dist: 2.8, forca: 0.42, suave: 1.3 } })
  porNaRoda(c, cena, r, elipse(0, MEIO + 1.5, 2.3, 1.7), r.latao, { bisel: 1.4, contorno: 0.3, metal: 0.08, tom: 1, semente: 10, projeta: { dist: 1, forca: 0.36, suave: 0.6 } })
}

export const montarTimaoDeCima: MontarMovel = (c, cena) => {
  noTimao(c, cena, (partida, r) => {
    porPedestal(c, partida, r)
    porEstrado(c, partida, r)
    porRoda(c, partida, r)
  })
}

/** Um ponto da pegada levado para o lugar da roda (as cordas das versões). */
export const noConves = (r: Roda, x: number, y: number): Ponto => levarPonto(r, limitar(x, -PEGADA[0] / 2, PEGADA[0] / 2), limitar(y, -PEGADA[1] / 2, PEGADA[1] / 2))
