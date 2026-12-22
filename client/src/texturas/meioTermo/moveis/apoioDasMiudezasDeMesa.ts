/**
 * APOIO DAS MIUDEZAS DE MESA (22/12/2026, família "Miudezas de mesa" do item 16 do goal): o que o lampião de mesa, as
 * ferramentas soltas e as moedas em pilha dividem: o posto de cada coisa no tampo, os metais e as ferramentas de uso
 * comum (martelo, tenaz, serrote, formão e prego).
 *
 * São as peças mais miúdas do catálogo: a 64 px por casa um martelo tem 18 px de comprido. Por isso cada ferramenta é
 * uma SILHUETA só, com a parte que a denuncia maior do que na vida (a cabeça do martelo, o cabo vazado do serrote, a
 * boca redonda da tenaz), o cabo claro e o ferro escuro, e a sombra firme que a descola da mesa. O detalhe (a cunha, o
 * rebite, os dentes) só existe para quem chega perto.
 *
 * Cada coisa é desenhada deitada em volta da origem (x ao comprido) e levada para o posto dela: a luz vem sempre de
 * cima à esquerda da imagem, em qualquer giro.
 */
import type { Rgb } from '../../ruido'
import type { ContextoDoMovel } from './contexto'
import { cadeia, caixa, capsula, elipse, elipseGirada, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, type Cena, type MaterialDaPeca, type Projecao, type Textura } from './motor'
import { levada, mancha, porNoLugar, type Lugar, type Por } from './apoioDosCaixotes'
import { luzNaCoisa, noLugar, traco, type Risco } from './apoioDosLivrosEPapeis'

// ---------- os metais ----------

/** O ferro batido das cabeças e das hastes, e o aço limpo das lâminas. */
export const FERRO: MaterialDaPeca = { classe: 'metal', rgb: [0x62, 0x66, 0x69] }
export const ACO: MaterialDaPeca = { classe: 'metal', rgb: [0xa3, 0xa7, 0xa4] }
export const LATAO: MaterialDaPeca = { classe: 'metal', rgb: [0xb8, 0x95, 0x52] }
/** O escuro levantado destas peças: quase neutro, para o ferro não virar chocolate na sombra. */
export const ESCURO_DO_FERRO: Rgb = [0x45, 0x42, 0x40]

// ---------- o posto ----------

/** Onde a coisa fica (o meio e o giro) e o tamanho dela: 1 = a medida em que foi desenhada. */
export interface Posto extends Lugar {
  readonly k?: number
}

export interface Coisa {
  /** Põe uma peça da coisa na cena. */
  readonly por: Por
  /** A sombra dela no tampo: o pé firme e o passo curto de uma coisa de `altura` px. */
  readonly sombra: (forma: Forma, altura: number, forca?: number) => void
  /** De onde vem a luz, no referencial da coisa. */
  readonly luz: Ponto
  /** Uma textura desenhada no referencial da coisa. */
  readonly pintada: (pintar: Risco) => Textura
}

function ampliada(f: Forma, k: number): Forma {
  return k === 1 ? f : { b: [f.b[0] * k, f.b[1] * k, f.b[2] * k, f.b[3] * k], d: (x, y) => f.d(x / k, y / k) * k }
}

export function coisaEm(c: ContextoDoMovel, cena: Cena, posto: Posto): Coisa {
  const k = posto.k ?? 1
  const doLugar = porNoLugar(c, cena, posto)
  return {
    por: (forma, mat, o) => doLugar(ampliada(forma, k), mat, o),
    sombra(forma, altura, forca = 0.32) {
      const noTampo = levada(ampliada(forma, k), posto)
      cena.sombras.push(contato(noTampo, 0.32), { forma: noTampo, z: altura, forca, suave: 0.9 })
    },
    luz: luzNaCoisa(c.giro, posto.ang),
    pintada: (pintar) => noLugar(posto, (px, py, s, escala) => pintar(px / k, py / k, s, escala * k)),
  }
}

/** A sombra que uma ferramenta faz na que está embaixo dela. */
export const SOMBRA_DA_FERRAMENTA: Projecao = { dist: 1.3, forca: 0.4, suave: 0.7 }

// ---------- o que se repete ----------

/** O cabo torneado: a tábua sem emenda, redonda de beira a beira. */
export function torneado(por: Por, forma: Forma, madeira: MaterialDaPeca, meia: number, sem: number, tom = 1): void {
  por(forma, madeira, { tabua: 0, bisel: meia, contorno: 0.26, tom, semente: sem, projeta: SOMBRA_DA_FERRAMENTA })
}

/** Um rebite de latão ou de ferro: o ponto claro que prende duas partes. */
export function cravo(por: Por, x: number, y: number, r: number, metal: MaterialDaPeca, sem: number, tom = 1.15): void {
  por(elipse(x, y, r, r), metal, { tabua: 0, bisel: r * 0.8, contorno: 0.32, metal: 0.14, tom, semente: sem, projeta: { dist: 0.4, forca: 0.3, suave: 0.4 } })
}

// ---------- as ferramentas de uso comum ----------

/** O martelo, do pé do cabo (-9) ao alto da cabeça (8,4): a face chata de um lado e a pena do outro. */
export function martelo(c: ContextoDoMovel, cena: Cena, posto: Posto, cabo: MaterialDaPeca, sem: number): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const haste = poligono([[-9, -1.2], [-8.2, -1.6], [-4.6, -1.45], [0.5, -0.95], [6, -0.95], [6, 0.95], [0.5, 0.95], [-4.6, 1.45], [-8.2, 1.6], [-9, 1.2]])
  const cabeca = poligono([[4.2, 5.2], [8.9, 5.2], [8.9, 3.4], [8.4, 2.7], [8.6, 1.4], [8.5, -1.6], [7.8, -3.7], [6.8, -5.6], [5.9, -5.4], [5.3, -3.6], [4.6, -1.6], [4.5, 1.4], [4.7, 2.7], [4.2, 3.4]])
  sombra(uniao(haste, cabeca), 4)
  torneado(por, haste, cabo, 1.3, sem)
  por(cabeca, FERRO, { tabua: 0, bisel: 1.2, contorno: 0.3, metal: 0.3, semente: sem + 1, projeta: { dist: 1.8, forca: 0.42, suave: 0.8 } })
  // A face de bater, polida de uso, e a cunha de madeira no olho.
  por(caixa(4.4, 3.8, 8.7, 5.1, 0.3), ACO, { tabua: 0, bisel: 0.4, contorno: 0.1, metal: 0.08, tom: 0.94, semente: sem + 2 })
  por(caixa(5.9, -0.7, 7.3, 0.8, 0.3), cabo, { tabua: 0, bisel: 0.4, contorno: 0.24, tom: 1.12, semente: sem + 3 })
}

/** A meia grossura das hastes e da boca da tenaz. */
const HASTE_DA_TENAZ = 0.82
const BOCA_DA_TENAZ = 1.05

/** A tenaz (torquês), das pontas das hastes (-9) à boca (8,8): a boca redonda, com o vão no meio, é o que a diz. */
export function tenaz(c: ContextoDoMovel, cena: Cena, posto: Posto, sem: number): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const lado = (q: 1 | -1): { haste: Forma; boca: Forma } => ({
    haste: cadeia([[-9, 3.1 * q], [-5, 2.7 * q], [-0.6, 1.2 * q], [2.2, 0]], HASTE_DA_TENAZ),
    boca: cadeia([[2.2, 0], [3.6, -1.9 * q], [5.6, -2.7 * q], [7.6, -2 * q], [8.5, -0.55 * q]], BOCA_DA_TENAZ),
  })
  const [de, para] = [lado(1), lado(-1)]
  sombra([de.haste, de.boca, para.haste, para.boca].reduce(uniao), 3.4)
  for (const [i, { haste, boca }] of [de, para].entries()) {
    por(uniao(haste, boca), FERRO, { tabua: 0, bisel: 0.9, contorno: 0.3, metal: 0.34, tom: 1 + 0.12 * i, semente: sem + i, projeta: SOMBRA_DA_FERRAMENTA })
  }
  cravo(por, 2.2, 0, 1.35, FERRO, sem + 2, 1.4)
}

/** Os dentes do serrote: um a cada tanto, com este fundo (px). */
const PASSO_DO_DENTE = 1.45
const FUNDO_DO_DENTE = 0.75

/** O fio de dentes de (x0, y0) a (x1, y1), para fora (y para baixo). */
export function dentes(x0: number, y0: number, x1: number, y1: number, passo = PASSO_DO_DENTE, fundo = FUNDO_DO_DENTE): Ponto[] {
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / passo))
  const pontos: Ponto[] = []
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [i / n, (i + 0.72) / n]
    pontos.push([x0 + (x1 - x0) * a, y0 + (y1 - y0) * a], [x0 + (x1 - x0) * b, y0 + (y1 - y0) * b + fundo])
  }
  pontos.push([x1, y1])
  return pontos
}

/** O aço de uma lâmina: a faixa de luz ao comprido, os riscos finos do uso e o fio mais claro na beira de baixo. */
export function texDaLamina(coisa: Coisa, de: number, ate: number, fio: number): Textura {
  return coisa.pintada((px, py, s, escala) => {
    const t = (py - de) / (ate - de)
    s[3] += 0.14 * Math.cos((t - 0.3) * 4.4) - 0.05 + 0.03 * Math.sin(px * 2.3 + py * 5.1)
    if (fio > 0) s[3] += 0.16 * traco(py - ate, fio, escala)
  })
}

/** O serrote, do cabo (-12) à ponta da folha (11,6): a folha de aço em cunha e o cabo de madeira vazado. */
export function serrote(c: ContextoDoMovel, cena: Cena, posto: Posto, cabo: MaterialDaPeca, sem: number): void {
  const coisa = coisaEm(c, cena, posto)
  const { por, sombra } = coisa
  const folha = poligono([[-5, -2.9], [11, -2], [11.6, -1.4], ...dentes(11.6, 0.2, -5, 3.2)])
  const pega = menos(
    mancha([[-11.6, -3.2], [-9.4, -4], [-6.4, -3.6], [-3.6, -3.4], [-3.2, -1.4], [-3.9, 0.6], [-3.4, 3.2], [-5.4, 4.1], [-8.6, 4.2], [-11.4, 4.4], [-11.6, 2.4], [-11, 0.4], [-12, -1.4]]),
    elipseGirada(-8, 0.1, 1.5, 2.4, 0.12),
  )
  sombra(uniao(folha, pega), 2.6)
  por(folha, ACO, { tabua: 0, bisel: 0.4, contorno: 0.24, metal: 0.06, textura: texDaLamina(coisa, -2.9, 3, 0), semente: sem, projeta: SOMBRA_DA_FERRAMENTA })
  por(pega, cabo, { tabua: 0, bisel: 1.1, contorno: 0.28, tom: 0.88, semente: sem + 1, projeta: { dist: 1.2, forca: 0.4, suave: 0.7 } })
  cravo(por, -4.7, -1.9, 0.55, LATAO, sem + 2)
  cravo(por, -4.9, 2.2, 0.55, LATAO, sem + 3)
}

/** O formão, do pé do cabo (-7,6) ao corte (7): o cabo torneado, a virola de latão e a folha com o chanfro claro. */
export function formao(c: ContextoDoMovel, cena: Cena, posto: Posto, cabo: MaterialDaPeca, sem: number): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const folha = poligono([[-1, -0.7], [1, -0.8], [2, -1.35], [7, -1.5], [7, 1.5], [2, 1.35], [1, 0.8], [-1, 0.7]])
  const pega = poligono([[-7.6, -1.1], [-7, -1.7], [-5.4, -1.85], [-2.6, -1.5], [-1, -1.15], [-1, 1.15], [-2.6, 1.5], [-5.4, 1.85], [-7, 1.7], [-7.6, 1.1]])
  sombra(uniao(folha, pega), 3)
  por(folha, ACO, { tabua: 0, bisel: 0.5, contorno: 0.24, metal: 0.08, tom: 0.92, semente: sem, projeta: SOMBRA_DA_FERRAMENTA })
  por(caixa(5.4, -1.35, 6.85, 1.35, 0.1), ACO, { tabua: 0, bisel: 0, contorno: 0, metal: 0, tom: 1.22, semente: sem + 1 })
  torneado(por, pega, cabo, 1.6, sem + 2, 1.02)
  por(caixa(-1.7, -1.25, -0.5, 1.25, 0.2), LATAO, { tabua: 0, bisel: 0.7, contorno: 0.24, metal: 0.1, tom: 0.92, semente: sem + 3 })
}

/** Um prego solto, da cabeça (-1,9) à ponta: um traço de ferro com a cabeça de través. */
export function prego(c: ContextoDoMovel, cena: Cena, posto: Posto, sem: number): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const haste = capsula(-1.7, 0, 1.9, 0, 0.42)
  const cabeca = caixa(-2.1, -0.95, -1.4, 0.95, 0.3)
  sombra(uniao(haste, cabeca), 1.6, 0.3)
  por(uniao(haste, cabeca), ACO, { tabua: 0, bisel: 0.4, contorno: 0.26, metal: 0.3, tom: 0.78, semente: sem })
}
