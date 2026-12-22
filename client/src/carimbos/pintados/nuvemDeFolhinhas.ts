/**
 * NUVEM DE FOLHINHAS (22/12/2026): o punhado de folha miúda que prende a árvore, a pedra e a parede na grama, cheio no pé
 * delas e cada vez mais ralo para o campo. Como lê a 25% de zoom: um escuro salpicado que amacia a beira da peça alta.
 *
 * São raminhos de uma a quatro folhas ovais, de 0,06 a 0,18 casa, dois tons abaixo da grama, sem talo e sem sombra no chão;
 * os de cima são mais claros, e um em cada quatro tem a folha com um cortezinho. O chão aparece entre eles até no lado
 * cheio. O que não serviu: folha avulsa espalhada por igual (lia como semente) e o lado cheio fechado (virava sebe).
 *
 * A nuvem, a de roda e a rala vão em qualquer giro. A meia-lua e a faixa têm lado certo, e os oito desenhos delas são os
 * oito rumos:
 * - MEIA-LUA, no giro 0: a pedra (ou a copa) fica à esquerda, com a beira a 0,2 casa do meio do carimbo;
 * - FAIXA, no giro 0: a parede fica em cima, a 0,4 casa do meio do carimbo. Em Traço, uma emenda na outra.
 * O lado cheio passa um pouco para baixo da peça alta: ponha a nuvem antes dela.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { PISO_DA_FOLHA, ruido } from '../../texturas/meioTermo/moveis/motor'
import { sorteioDaPeca } from './_folha'
import { porCama } from './_folhinhasEFlores'
import type { DefinicaoDeCarimbo } from '../embutidos'
import { carimboPintado, type CarimboPintado } from './pintura'

const PX = 56

const ESCADA: readonly Rgb[] = ['#2d5d3a', '#386e3f', '#498645', '#629b4e', '#80b05c'].map(rgb)
/** O escuro por baixo do lado cheio: sem ele o chão aparecia entre as folhas e o punhado lia como semente. */
const FUNDO = rgb('#2a5637')

/** Quão cheia é a nuvem em cada ponto do quadro, de -1 a 1 nos dois eixos, antes do giro. */
type Campo = (x: number, y: number, semente: number) => number

const manchada = (x: number, y: number, semente: number, forca: number): number => ruido(x * 2.6 + semente * 5.7, y * 2.6 + 3.1) * forca
/** Cheio na beira de dentro e rareando sem parar de repente, até sumir a `alcance` dela. */
const rareia = (fora: number, alcance: number): number => (fora >= alcance ? 0 : fora <= 0 ? 1 : (1 - fora / alcance) ** 1.25)

/** Cheia à esquerda e rala à direita, até sumir. */
const deLado: Campo = (x, y, s) => {
  const curva = 0.3 * Math.sin(s * 2.1)
  const r = Math.hypot((x + 0.44) / (x > -0.44 ? 1.7 : 1), (y - curva * (x + 0.44)) / 0.9)
  return rareia(r - 0.12 - manchada(x, y, s, 0.34), 0.74)
}
const redondaFechada: Campo = (x, y, s) => rareia(Math.hypot(x, y / 0.88) - 0.42 - manchada(x, y, s, 0.24), 0.52)
const poucas: Campo = (x, y, s) => 0.4 - 0.36 * Math.hypot(x, y / 0.8) + manchada(x, y, s, 0.6)
/** Onde fica o meio da pedra (ou da copa), à esquerda do quadro, e até onde vai o lado cheio, em casas. */
const MEIO_DA_PEDRA = 0.78
const POR_DENTRO = 0.55
const CHEIO_ATE = 0.68
/** O arco em volta de uma pedra ou do pé de uma copa: firme por dentro, ralo para fora. */
const lua: Campo = (x, y, s) => {
  const px = x * 0.75 + MEIO_DA_PEDRA
  const py = y * 0.75
  const r = Math.hypot(px, py)
  const a = Math.abs(Math.atan2(py, px))
  if (r < POR_DENTRO) return 0
  return rareia(r - CHEIO_ATE - manchada(x, y, s, 0.16), 0.5) * Math.max(0, 1 - (a / 1.12) ** 4)
}
/** A parede fica em cima: cheia junto dela, em tufos desiguais, e rala para baixo. */
const faixa: Campo = (x, y, s) => {
  const v = y + 0.4
  if (v < 0) return 0
  const beira = 0.1 + 0.5 * ruido(x * 2.2 + s * 7.3, 11.7) + 0.12 * ruido(x * 6 + s * 3.1, 4.2)
  return rareia(v - beira, 0.6) * (1 - Math.abs(x) ** 8)
}

interface Feitio {
  readonly casas: number
  /** Quantos raminhos: o desenho mais ralo e o mais cheio. */
  readonly raminhos: readonly [number, number]
  readonly campo: Campo
}

/** O raio da folha: a menor, na ponta rala, e a maior, no lado cheio (px). */
const FOLHA_MENOR = 1.7
const FOLHA_MAIOR = 4.1

function folhinhas(id: string, nome: string, f: Feitio): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: f.casas,
    altura: 0,
    sombra: 'nenhuma',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_DA_FOLHA
      const [menos, mais] = f.raminhos
      porCama(c, cena, {
        raminhos: Math.round(menos + (mais - menos) * sorteioDaPeca(c.semente, 2900)(0, 1)),
        semente: 2800 + c.semente * 13,
        giro: c.giro,
        meio: (f.casas * PX) / 2,
        folhaMenor: FOLHA_MENOR,
        folhaMaior: FOLHA_MAIOR,
        cheio: (x, y) => f.campo(x, y, c.semente),
        escada: ESCADA,
        fundo: FUNDO,
        massa: 0.42,
      })
    },
  })
}

export const carimbo = folhinhas('nuvem-de-folhinhas', 'Nuvem de folhinhas', { casas: 1.5, raminhos: [34, 42], campo: deLado })
export const redonda = folhinhas('nuvem-de-folhinhas-redonda', 'Folhinhas em roda', { casas: 1.5, raminhos: [42, 50], campo: redondaFechada })
export const rala = folhinhas('nuvem-de-folhinhas-rala', 'Folhinhas ralas', { casas: 1.5, raminhos: [14, 19], campo: poucas })
export const meiaLua = folhinhas('nuvem-de-folhinhas-meia-lua', 'Folhinhas em meia-lua', { casas: 1.5, raminhos: [34, 42], campo: lua })
export const emFaixa: CarimboPintado & Pick<DefinicaoDeCarimbo, 'traco'> = {
  ...folhinhas('nuvem-de-folhinhas-faixa', 'Faixa de folhinhas', { casas: 2, raminhos: [56, 66], campo: faixa }),
  traco: { espaco: 0.8, emenda: true, rumo: true, preferido: true },
}

/** As cores de partida, para o teste do catálogo: canal até 245, saturação até 0,72. */
export const paleta: readonly Rgb[] = [...ESCADA, FUNDO]
