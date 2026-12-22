/**
 * As outras versões do CUBO DE GOSMA (22/12/2026): com os ossos de quem ele já comeu, com a espada e as moedas do
 * aventureiro, e esparramado, virando poça. O corpo e a luz são os de `cuboDeGosma.ts`.
 *
 * O que está lá dentro é desenhado inteiro e forte: a folha translúcida do corpo passa por cima e o apaga. Desenhado já
 * apagado, sumia.
 */
import { rgb } from '../../../ruido'
import type { MontarMovel } from '../contexto'
import { caixa, capsula, cadeia, elipse, uniao, type Forma, type Ponto } from '../formas'
import { coisaEm, LATAO, type Posto } from '../apoioDasMiudezasDeMesa'
import { espada, ESPADA_LARGA } from '../apoioDasArmas'
import { norma } from '../apoioDaGosmaECarne'
import { noTamanho } from '../apoioDosLivrosEPapeis'
import { liso } from '../apoioDoMarBravo'
import { contato, type Cena, type MaterialDaPeca } from '../motor'
import type { ContextoDoMovel } from '../contexto'
import { almofada, cuboCom, PEGADA_DO_CUBO, porCorpo, porHalo, porSombraDaGosma, riscosNaTela, tintaDaGosma, type Corpo } from '../cuboDeGosma'
import type { VersoesDesenhadas } from '.'

const OSSO: MaterialDaPeca = liso(rgb('#efe6cd'))
const VAO_DO_OSSO: MaterialDaPeca = liso(rgb('#5a4f3e'))
/** A sombra do que boia: larga e fraca, porque o piso está longe. */
const BOIA = { dist: 2.2, forca: 0.34, suave: 1.6 }

/** Um osso comprido, com as duas cabeças em cada ponta. */
function ossoLongo(c: ContextoDoMovel, cena: Cena, posto: Posto, meio: number, grosso: number, sem: number): void {
  const { por } = coisaEm(c, cena, posto)
  const cabeca = (lado: 1 | -1): Forma => uniao(elipse(lado * meio, -grosso * 0.95, grosso * 1.25, grosso * 1.1), elipse(lado * meio, grosso * 0.95, grosso * 1.25, grosso * 1.1))
  por(uniao(capsula(-meio, 0, meio, 0, grosso * 0.72), uniao(cabeca(1), cabeca(-1))), OSSO, { bisel: 1.1, contorno: 0.34, semente: sem, projeta: BOIA })
}

/** A caveira, de rosto para cima: o crânio, a mandíbula, os dois olhos, o nariz e a fila de dentes. */
function caveira(c: ContextoDoMovel, cena: Cena, posto: Posto, sem: number): void {
  const { por } = coisaEm(c, cena, posto)
  por(uniao(elipse(0, -1.6, 7.4, 7), caixa(-4.4, 2, 4.4, 8.4, 2)), OSSO, { bisel: 1.5, contorno: 0.34, semente: sem, projeta: BOIA })
  por(uniao(elipse(-3, 0, 2.1, 2.3), elipse(3, 0, 2.1, 2.3)), VAO_DO_OSSO, { bisel: 0.4, contorno: 0.1, semente: sem + 1 })
  por(elipse(0, 3.5, 0.9, 1.2), VAO_DO_OSSO, { bisel: 0.2, contorno: 0.1, semente: sem + 2 })
  por([-2.1, 0, 2.1].map((x) => capsula(x, 5.6, x, 7.4, 0.32)).reduce<Forma>(uniao, capsula(-3.4, 5.6, 3.4, 5.6, 0.3)), VAO_DO_OSSO, { bisel: 0, contorno: 0, alfa: 0.8, semente: sem + 3 })
}

const comOssos: MontarMovel = cuboCom((c, cena) => {
  const costela = (x: number, y: number, ang: number, raio: number, sem: number): void => {
    const pontos = Array.from({ length: 7 }, (_, i): Ponto => [Math.cos(-1.2 + i * 0.4) * raio - raio, Math.sin(-1.2 + i * 0.4) * raio])
    coisaEm(c, cena, { x, y, ang }).por(cadeia(pontos, 0.95), OSSO, { bisel: 0.7, contorno: 0.34, semente: sem, projeta: BOIA })
  }
  costela(15, -12, -0.5, 7, 31)
  costela(18.5, -8.6, -0.35, 6, 32)
  ossoLongo(c, cena, { x: 5, y: 9.5, ang: 0.42 }, 12, 2, 33)
  ossoLongo(c, cena, { x: 7, y: 4, ang: -0.72 }, 10, 1.8, 34)
  ossoLongo(c, cena, { x: -14.5, y: 11, ang: 1.25 }, 5.6, 1.3, 35)
  caveira(c, cena, { x: -7, y: -5, ang: -0.34 }, 36)
})

const comEspada: MontarMovel = cuboCom((c, cena) => {
  const moeda = (x: number, y: number, ovo: number, sem: number): void => {
    const { por } = coisaEm(c, cena, { x, y, ang: sem * 0.7 })
    por(elipse(0, 0, 3, 3 * ovo), LATAO, { bisel: 0.8, contorno: 0.32, metal: 0.12, tom: 1.1, semente: sem, projeta: BOIA })
    por(elipse(0, 0, 1.7, 1.7 * ovo), LATAO, { bisel: 0.4, contorno: 0.18, metal: 0.1, tom: 0.86, semente: sem + 20 })
  }
  moeda(12, 9, 0.9, 41)
  moeda(6, 14.5, 0.72, 42)
  moeda(15.5, 3, 0.62, 43)
  moeda(-13, 12, 0.94, 44)
  moeda(-14.5, -1.5, 0.7, 45)
  espada({ c, cena, emCima: true, metal: LATAO, cabo: liso(rgb('#7c5a42')) }, { x: -0.5, y: -1, ang: -0.72, k: 0.98 }, ESPADA_LARGA, 46)
})

type Bolota = readonly [x: number, y: number, raio: number]

/** Onde a poça chegou, e por onde o que sobrou do cubo ainda escorre, em px. */
const DA_POCA: readonly Bolota[] = [[3, 4, 16], [-13, 11, 9], [14, -9, 9.4], [15.4, 14, 7], [-3, 19.4, 5.4]]
const DO_RESTO: readonly Bolota[] = [[8.5, 9.5, 5.4], [11.6, -5, 4.6], [-7, 12.4, 4.8]]

/** As bolotas que se puxam a até `liga` px uma da outra, somadas ou não a um corpo. */
function fundida(bolotas: readonly Bolota[], liga: number, corpo?: Forma): Forma {
  return {
    b: [-28, -28, 28, 28],
    d(x, y) {
      let d = corpo === undefined ? 99 : corpo.d(x, y)
      // Por número, e não por desmonte: esta conta roda milhões de vezes, e o laço bonito custava 100 ms a mais.
      for (let i = 0; i < bolotas.length; i += 1) {
        const bolota = bolotas[i]
        const e = norma(x - bolota[0], y - bolota[1]) - bolota[2]
        const h = Math.max(0, liga - Math.abs(d - e)) / liga
        d = Math.min(d, e) - (h * h * liga) / 4
      }
      return d
    },
  }
}

/** O cubo que se desmanchou: a poça rasa por baixo e, em cima, o que ainda está de pé, já sem quina. */
const esparramado: MontarMovel = (c, cena) =>
  noTamanho(c, cena, PEGADA_DO_CUBO, (alvo) => {
    const tinta = tintaDaGosma(c.m.gosma)
    const poca: Corpo = {
      forma: fundida(DA_POCA, 15),
      alto: 0.12,
      meio: [0, 0],
      riscos: riscosNaTela(c.giro, [
        { sx: 1, sy: -1, fundo: 3.6, longo: 6, meia: 0.95, desvia: 4, forca: 0.85 },
        { sx: -1, sy: 1, fundo: 3.6, longo: 6, meia: 0.95, desvia: 2, forca: 0.85 },
        { sx: 1, sy: 1, fundo: 3.4, longo: 5, meia: 0.8, desvia: 2, forca: 0.6 },
      ]),
      bolhas: [[17, 14.5, 1.8], [-15.5, 12.5, 1.5]],
    }
    const resto: Corpo = {
      forma: fundida(DO_RESTO, 9, almofada([-4.5, -4.5], 15.4, 0.9, 2.6)),
      alto: 0.6,
      meio: [-4.5, -4.5],
      riscos: riscosNaTela(c.giro, [
        { sx: -1, sy: -1, fundo: 6.6, longo: 11, meia: 1.5, desvia: 2, forca: 0.95 },
        { sx: -1, sy: -1, fundo: 6.6, longo: 2, meia: 1.2, desvia: 16.5, forca: 0.85 },
      ]),
      bolhas: [[3.5, 0.5, 2.4], [-5.5, 5, 1.5]],
    }
    const gotas: readonly (readonly [number, number, number])[] = [[24.6, -13, 1.7], [-25, 9, 1.4], [11, 24.8, 1.6]]
    porSombraDaGosma(alvo, poca.forma, 3)
    porHalo(c, alvo, poca, tinta)
    for (const [x, y, raio] of gotas) {
      const gota = elipse(x, y, raio, raio)
      alvo.sombras.push(contato(gota, 0.24))
      porCorpo(c, alvo, { forma: gota, alto: 0, meio: [x, y], riscos: [], bolhas: [] }, tinta)
    }
    porCorpo(c, alvo, poca, tinta)
    porCorpo(c, alvo, resto, tinta)
  })

export const versoesDoCuboDeGosma: VersoesDesenhadas = { comOssos, comEspada, esparramado }
