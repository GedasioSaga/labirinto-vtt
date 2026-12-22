/**
 * As versões do CAVALETE DE MADEIRA (22/12/2026, item 16 do goal, família "Madeira de obra"). A 1ª, o comprido de barreira, é
 * `montarCavaleteDeMadeira`; aqui ficam as outras três:
 *
 * - CURTO: o de apoio, para a tábua, a sela e o barril. A barra é mais grossa e não passa de uma casa, por maior que seja a
 *   pegada; ela tem as marcas da serra no alto e a serragem no chão;
 * - COM TÁBUA: dois cavaletes de través e uma tábua comprida em cima: a bancada de obra. É a tábua que estica;
 * - CAÍDO: um pé partiu e a barra desceu de um lado até o chão. O pau partido ficou longe, com as lascas claras, e a corda
 *   se soltou.
 */
import type { VersoesDesenhadas } from '.'
import { hash, misturar } from '../../../ruido'
import { elipse, type Ponto } from '../formas'
import { contato } from '../motor'
import { aoComprido, porCavacos } from '../apoioDasCercas'
import { porPrancha, rachaAoComprido, vezes } from '../apoioDasPontes'
import { comTeto, formaDoCordao, porCordao, porFarpas } from '../apoioDaMadeiraDeObra'
import { abrirOficina, encontros, PASSA_DO_PE, PE, porBarra, porJunta, porPau, porPeEmX, RAIO_DA_BARRA, RAIO_DA_CORDA, TETO_DO_PAU } from '../cavaleteDeMadeira'

// ---------- o curto ----------

/** A meia barra do curto (px): ele não cresce com a pegada. */
const MEIA_BARRA_CURTA = 28
/** Onde a serra já passou, no alto da barra. */
const CORTES_DA_SERRA = [-3.4, 0.4, 2.6]

const curto = aoComprido((c, cena) => {
  const o = abrirOficina(c, cena, 183)
  const meio = Math.min(MEIA_BARRA_CURTA, c.hw - 1.6)
  const pe = Math.max(7, meio - 12)
  const r = (RAIO_DA_BARRA + 1.5) * o.k
  porCavacos(c, cena, o.tons, [[1, 10.4 * o.k, 5.6 * o.k, 9], [-3, -10.8 * o.k, 5 * o.k, 4]], o.sem + 200)
  porPeEmX(o, { a: -pe, fora: -1, abre: 7.6, sem: 10 })
  porPeEmX(o, { a: pe, fora: 1, abre: 7.6, sem: 30 })
  porBarra(o, { de: [-meio + 3, 0.2], ate: [meio - 3, -0.2], r, z: [23, 23], sem: 50, corte: [3.7, 3.7] })
  // As marcas da serra: riscos fundos e claros no fundo, atravessados.
  CORTES_DA_SERRA.forEach((a, i) => {
    const fora = r * (0.62 - 0.12 * i)
    o.P.por(elipse(a, -r * 0.18, 0.75, fora), { classe: 'liso', rgb: vezes(o.tons.escada[0], 0.82) }, { bisel: 0, contorno: 0, suave: 0.5 })
    o.P.por(elipse(a + 0.95, -r * 0.16, 0.42, fora * 0.86), { classe: 'liso', rgb: o.tons.topo }, { bisel: 0, contorno: 0, suave: 0.5, alfa: 0.8 })
  })
  porJunta(o, { x: [-pe, 0.1], rumo: 0, r, sem: 60, voltas: [-5.2, -3.6, 3.6, 5.2] })
  porJunta(o, { x: [pe, -0.1], rumo: 0, r, sem: 70, voltas: [-5.2, -3.6, 3.6, 5.2], sobra: [[4.6, r], [6.4, r + 3.4 * o.k], [3.4, r + 6.4 * o.k]] })
})

// ---------- os dois com uma tábua em cima ----------

/** De que fração da meia pegada cada cavalete fica do meio, o raio da barra dele e a meia largura da tábua (px). */
const ONDE_O_CAVALETE = 0.58
const RAIO_DE_TRAVES = 4
const MEIA_TABUA = 6.8
/**
 * O pé de través (px): quanto abre para os lados no chão e no alto, e a que distância do eixo ele pisa e acaba. Só o que sai
 * de baixo da tábua aparece: a meio ângulo ele lê como pé aberto; mais deitado, lia como tufo de palha.
 */
const DE_TRAVES = { noChao: 12.4, noAlto: 3.4, pisa: 14, acaba: 1.6 } as const

const comTabua = aoComprido((c, cena) => {
  const o = abrirOficina(c, cena, 283)
  const { P, mad, k } = o
  const longe = Math.min(c.hw * ONDE_O_CAVALETE, c.hw - DE_TRAVES.noChao - 4)
  for (const lado of [-1, 1]) {
    const x = lado * longe
    const torto = (hash(lado + 2, o.sem, 5731) - 0.5) * 1.6
    // Os pés de cada ponta abrem para os lados e pisam fora da tábua: é a parte deles que se vê.
    for (const ponta of [-1, 1]) {
      for (const abre of [-1, 1]) {
        const pe: Ponto = [x + abre * DE_TRAVES.noChao + torto, ponta * DE_TRAVES.pisa * k]
        cena.sombras.push(contato(elipse(pe[0], pe[1], 3, 2.7), 0.36))
        const alto: Ponto = [x - abre * DE_TRAVES.noAlto + torto, ponta * DE_TRAVES.acaba * k]
        porPau(o, { pe, alto, meia: 2.8 * k, z: [0, 24], sem: 10 + lado * 7 + ponta * 3 + abre, tom: 1.12, projeta: { dist: 1.7, forca: 0.42, suave: 1.1 } })
      }
    }
    porBarra(o, { de: [x + torto, -c.hh + 3.2], ate: [x - torto, c.hh - 3.2], r: RAIO_DE_TRAVES * k, z: [22, 22], sem: 50 + lado, corte: [2.3, 2.3] })
    const fora = (RAIO_DE_TRAVES + 0.4) * k
    for (const ponta of [-1, 1]) {
      const b = ponta * 9.2 * k
      porCordao(P, { pontos: [[x - fora, b - 0.4], [x + fora, b + 0.4]], r: RAIO_DA_CORDA, sem: o.sem + 90 + ponta })
    }
  }
  const forma = porPrancha(P, {
    a: 0,
    b: -0.3,
    ang: 0.012,
    meio: c.hw - 1.6,
    meia: MEIA_TABUA * k,
    cor: comTeto(misturar(mad.nova, mad.velha, 0.3), TETO_DO_PAU),
    sem: o.sem + 110,
    pontas: ['serrada', 'serrada'],
    pregos: [[-longe, -3.2], [-longe + 1, 3], [longe, 3], [longe - 1, -3]],
    bisel: 1.7,
    roida: 0.7,
    porCima: rachaAoComprido(-c.hw * 0.9, -c.hw * 0.42, 1.6, 0.8, o.sem),
    projeta: { dist: 4.4, forca: 0.46, suave: 2 },
  })
  cena.sombras.push({ forma, z: 29, solta: true, suave: 1.9, forca: 0.32 })
})

// ---------- o caído ----------

const caido = aoComprido((c, cena) => {
  const o = abrirOficina(c, cena, 383)
  const { P, k, tons, mad } = o
  const [xa, xb] = encontros(c)
  const r = RAIO_DA_BARRA * k
  const meia = PE.meia * k
  const [de, ate]: readonly [Ponto, Ponto] = [[xa - PASSA_DO_PE + 3, -5.4 * k], [xb + PASSA_DO_PE - 4.4, 8.2 * k]]
  const rumo = Math.atan2(ate[1] - de[1], ate[0] - de[0])
  const naBarra = (x: number): Ponto => [x, de[1] + ((x - de[0]) * (ate[1] - de[1])) / (ate[0] - de[0])]
  const partiu = naBarra(xb - 4)
  porCavacos(c, cena, tons, [[xb + 2, -9 * k, 7, 6], [xb - 15, -8 * k, 6, 5]], o.sem + 200)

  // O pé que aguentou; do outro, um pau inteiro deitou de vez.
  porPeEmX(o, { a: xa, b: naBarra(xa)[1], fora: -1, alcanca: PE.alcanca - 3.8, sem: 10 })
  const deitado: readonly [Ponto, Ponto] = [[xb + 11, -13.2 * k], [xb - 13.5, 13 * k]]
  cena.sombras.push(contato(elipse(deitado[0][0], deitado[0][1], 3.4, 3), 0.34))
  porPau(o, { pe: deitado[0], alto: deitado[1], meia, z: [2.4, 5], sem: 30, tom: 1.04, corte: true, projeta: { dist: 1.6, forca: 0.4, suave: 1.1 } })
  // O pau que partiu: o toco preso na junta, e o resto caído do outro lado da barra.
  porFarpas(P, { a: xb - 6.6, b: -5.4 * k, rumo: -2.2, meia: meia * 0.9, comprida: 8, cor: mad.nova, sem: o.sem + 41 })
  porPau(o, { pe: [xb + 6.6, 12.6 * k], alto: [xb - 8, -7.4 * k], meia, z: [3, 8], sem: 35, pontas: ['serrada', 'lascada'], tom: 1, projeta: { dist: 1.6, forca: 0.4, suave: 1.1 } })
  porBarra(o, { de, ate, r, z: [21, 5], sem: 50 })
  const [longe, perto]: readonly [Ponto, Ponto] = [[xb - 39, -13 * k], [xb - 19, -10.6 * k]]
  porFarpas(P, { a: perto[0] - 3, b: perto[1] - 0.4, rumo: 0.12, meia: meia * 0.9, comprida: 8, cor: mad.nova, sem: o.sem + 42 })
  porPau(o, { pe: longe, alto: perto, meia, z: [2.8, 2.8], sem: 45, pontas: ['serrada', 'lascada'], tom: 0.98, projeta: { dist: 1.4, forca: 0.36, suave: 1 } })

  porJunta(o, { x: naBarra(xa), rumo, r, sem: 60 })
  // Do lado que cedeu a corda afrouxou: uma volta ainda presa, e o resto em laços no chão.
  const [px, py] = [partiu[0], partiu[1] + r]
  const laco = ([[-6, -1], [-9, 2.4], [-16, 2.8], [-20.5, -0.6], [-17.5, -3.4], [-13.6, -0.4], [-16, 3.6], [-25, 2.8], [-29, 4]] as const).map(([x, y]): Ponto => [px + x, py + y * k])
  cena.sombras.push({ forma: formaDoCordao(laco, RAIO_DA_CORDA), z: 2.4, suave: 1, forca: 0.32 })
  porCordao(P, { pontos: laco, r: RAIO_DA_CORDA, sem: o.sem + 80 })
  porJunta(o, { x: partiu, rumo, r, sem: 70, voltas: [-4.6, 4] })
})

export const versoesDoCavaleteDeMadeira: VersoesDesenhadas = { curto, comTabua, caido }
