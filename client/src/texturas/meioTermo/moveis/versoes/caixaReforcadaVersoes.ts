/**
 * As VERSÕES da caixa reforçada (22/12/2026, item 16 do goal): a 1ª, fechada, é o desenho de `../caixaReforcada.ts`.
 *
 * - ABERTA: a mesma cinta de ferro sem a tampa; dentro, as paredes, o fundo de tábuas na sombra e um tufo de palha.
 * - COM CARGA: na mesma boca, dois sacos de grão amarrados, uma manta vinho enrolada e um barrilete, na palha.
 * - PILHA: duas caixas lado a lado, desencontradas, e uma em cima da emenda, com a tampa das três à mostra. A pegada é
 *   própria (`tamanho` da versão, 1,6 x 1,3 casas). Refeita em 23/12, depois do conselho: três caixas no mesmo centro,
 *   cada uma num giro, viravam uma roda de bicos de ferro, e a 64 px por casa lia como armadilha.
 *
 * Os lugares de material são os da fechada (`madeira`, `ferragens`); o linho, a manta, a corda e a palha são fixos.
 */
import { hash } from '../../../ruido'
import { caixa, capsula, type Ponto } from '../formas'
import type { Cena, MaterialDaPeca } from '../motor'
import { QUARTO, type ContextoDoMovel } from '../contexto'
import { barrilDeCima, camaDePalha, corpoDoCaixote, dentroDoCaixote, ferroAzulado, madeiraCrua, mancha, porNoLugar, tufoDePalha, type Por } from '../apoioDosCaixotes'
import { caixaFechada, caixaInteira, cintaDe, ESCURO_DO_FERRO, ferragensDaCaixa, type Cinta } from '../caixaReforcada'
import type { VersoesDesenhadas } from '.'

/** O quanto o fundo fica para dentro da boca, visto do alto (px do protótipo). */
const FUNDURA = 5

const LINHO: MaterialDaPeca = { classe: 'tecido', fio: 'linho', rgb: [0xc3, 0xb1, 0x8a] }
const LINHO_CRU: MaterialDaPeca = { classe: 'tecido', fio: 'linho', rgb: [0xac, 0x93, 0x6b] }
const MANTA: MaterialDaPeca = { classe: 'tecido', fio: 'la', rgb: [0x8f, 0x4c, 0x48] }
const ATILHO: MaterialDaPeca = { classe: 'liso', rgb: [0x74, 0x59, 0x3a] }
const PREGA: MaterialDaPeca = { classe: 'liso', rgb: [0x55, 0x43, 0x33] }

/** A caixa sem a tampa: o corpo e o lado de dentro. Devolve quem põe peça nela e a cinta (o ferro entra depois da carga). */
function caixaAberta(c: ContextoDoMovel, cena: Cena): { readonly por: Por; readonly cinta: Cinta } {
  cena.corDoPiso = ESCURO_DO_FERRO
  const q = caixaInteira(c)
  const cinta = cintaDe(q)
  const por = corpoDoCaixote(c, cena, q, cinta.fora)
  dentroDoCaixote(por, cinta.ia + 0.5, cinta.ib + 0.5, FUNDURA, q.mad, 1, q.sem + 10, 0)
  return { por, cinta }
}

/** Um saco de grão deitado, visto de cima: o bojo de pano, as pregas que vão para a boca, a boca franzida e o atilho. */
function saco(c: ContextoDoMovel, cena: Cena, x: number, y: number, rx: number, ry: number, ang: number, pano: MaterialDaPeca, sem: number): void {
  const por = porNoLugar(c, cena, { x, y, ang })
  const volta = 14
  const bojo = mancha(
    Array.from({ length: volta }, (_, i): Ponto => {
      const a = (i / volta) * Math.PI * 2
      // Saco cheio é quase um retângulo de cantos moles, mais estreito do lado da boca.
      const k = 1 + 0.16 * Math.sin(2 * a) ** 2 + (hash(i, sem, 941) - 0.5) * 0.1
      return [Math.cos(a) * rx * k, Math.sin(a) * ry * k * (1 - 0.1 * Math.cos(a))]
    }),
  )
  const boca = mancha([[rx * 0.84, -ry * 0.2], [rx * 1.22, -ry * 0.52], [rx * 1.36, -ry * 0.12], [rx * 1.3, ry * 0.44], [rx * 0.84, ry * 0.2]])
  por(boca, pano, { bisel: 0.9, contorno: 0.16, tom: 0.9, semente: sem + 1, projeta: { dist: 1, forca: 0.32, suave: 0.8 } })
  por(bojo, pano, { bisel: ry * 0.4, ruga: 1.7, contorno: 0.12, semente: sem, projeta: { dist: 1.9, forca: 0.42, suave: 1.1 } })
  for (const [dy, ate] of [[-0.62, 0.3], [-0.26, 0.02], [0.14, 0.3], [0.5, 0.1]]) {
    por(capsula(rx * ate, ry * dy, rx * 0.84, ry * dy * 0.24, 0.42), PREGA, { bisel: 0, contorno: 0, alfa: 0.22, suave: 0.6 })
  }
  por(capsula(rx * 0.9, -ry * 0.22, rx * 0.9, ry * 0.22, 0.9), ATILHO, { bisel: 0.8, contorno: 0.2, projeta: { dist: 0.6, forca: 0.3, suave: 0.5 } })
}

/** A manta enrolada: o rolo de pano ao comprido, a beira solta que corre por ele e as duas correias. */
function mantaEnrolada(c: ContextoDoMovel, cena: Cena, x: number, y: number, meio: number, raio: number, ang: number, sem: number): void {
  const por = porNoLugar(c, cena, { x, y, ang })
  por(caixa(-meio, -raio, meio, raio, 1.6), MANTA, { bisel: raio * 0.72, ruga: 0.8, contorno: 0.14, semente: sem, projeta: { dist: 1.9, forca: 0.42, suave: 1.1 } })
  por(capsula(-meio + 0.8, raio * 0.34, meio - 0.8, raio * 0.3, 0.42), PREGA, { bisel: 0, contorno: 0, alfa: 0.5, suave: 0.5 })
  for (const lado of [-1, 1]) {
    por(caixa(lado * meio * 0.52 - 0.95, -raio - 0.2, lado * meio * 0.52 + 0.95, raio + 0.2, 0.4), ATILHO, { bisel: 0.7, contorno: 0.2, semente: sem + 1, projeta: { dist: 0.6, forca: 0.3, suave: 0.5 } })
  }
}

/** Uma caixa da pilha: o meio e os meios lados em frações da meia pegada, o giro (rad, até 10 graus) e o tom. */
interface NaPilha {
  readonly x: number
  readonly y: number
  readonly a: number
  readonly b: number
  readonly ang: number
  readonly tom: number
}
/** As duas do chão, na sombra da de cima: quase no esquadro e desencontradas, como carga largada, e não parede de ferro. */
const AS_DE_BAIXO: readonly NaPilha[] = [
  { x: -0.5, y: -0.165, a: 0.465, b: 0.7, ang: -0.035, tom: 0.9 },
  { x: 0.5, y: 0.165, a: 0.465, b: 0.7, ang: 0.05, tom: 0.86 },
]
/** A de cima pousa na emenda das duas, com o meio apoiado nas duas. */
const A_DE_CIMA: NaPilha = { x: -0.06, y: -0.235, a: 0.385, b: 0.475, ang: 0.13, tom: 1.1 }
/** O lado das de baixo quase reto: com o bico inteiro, as oito cantoneiras do chão espetavam a de cima. */
const FLECHA_DE_BAIXO = 0.03
/** A pegada de fábrica da pilha, em casas, e a altura de cada andar dela, em casas do mapa. */
const PILHA = { largura: 1.6, altura: 1.3 }
const ALTURA_DO_ANDAR = 0.3

export const versoesDaCaixaReforcada: VersoesDesenhadas = {
  aberta: (c, cena) => {
    const { por, cinta } = caixaAberta(c, cena)
    const [fa, fb] = [cinta.ia - FUNDURA, cinta.ib - FUNDURA]
    const f = Math.min(fa, fb)
    tufoDePalha(por, fa * 0.4, fb * 0.5, f * 0.5, f * 0.36, 14, 760, 0.86)
    ferragensDaCaixa(c, por, caixaInteira(c), cinta, false)
  },
  comCarga: (c, cena) => {
    const { por, cinta } = caixaAberta(c, cena)
    const { ia, ib } = cinta
    camaDePalha(por, [-ia, -ib, ia, ib], 780, 0.94)
    barrilDeCima(c, cena, { x: ia * 0.64, y: ib * 0.62, ang: 0.7, raio: ia * 0.35, topo: 0, degrau: 4, mad: madeiraCrua(c.m.madeira), aro: ferroAzulado(c.m.ferragens), tom: 0.96, sem: 790 })
    mantaEnrolada(c, cena, ia * 0.62, -ib * 0.34, ib * 0.58, ia * 0.28, QUARTO + 0.06, 800)
    saco(c, cena, -ia * 0.38, ib * 0.5, ia * 0.52, ib * 0.42, 0.06, LINHO_CRU, 810)
    saco(c, cena, -ia * 0.36, -ib * 0.44, ia * 0.54, ib * 0.46, -0.16, LINHO, 820)
    ferragensDaCaixa(c, por, caixaInteira(c), cinta, false)
  },
  pilha: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_FERRO
    const andar = Math.min(c.w / PILHA.largura, c.h / PILHA.altura) * ALTURA_DO_ANDAR
    const mad = madeiraCrua(c.m.madeira)
    const por = ({ x, y, a, b, ang, tom }: NaPilha, degrau: number, sem: number, flecha?: number): void =>
      caixaFechada(c, cena, { x: x * c.hw, y: y * c.hh, ang, a: a * c.hw, b: b * c.hh, topo: andar + degrau, degrau, mad, tom, sem }, flecha)
    AS_DE_BAIXO.forEach((q, i) => por(q, 0, 700 + i * 60, FLECHA_DE_BAIXO))
    por(A_DE_CIMA, andar, 820)
  },
}
