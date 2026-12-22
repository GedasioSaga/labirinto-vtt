/**
 * SACOS EM PILHA (22/12/2026, item 16 do goal, família "Fardos, sacos e vasos"): o monte de saquinhos de pano de
 * armazém, moinho, cais e trincheira, visto de cima, com um lado reto (o de cima da imagem) para encostar na parede.
 *
 * A 25% de zoom ele lê como um punhado de gomos claros empilhados torto. O que faz a pilha é a SOMBRA de cada saco no
 * de baixo e o vão frio e escuro entre os vizinhos: com todos na mesma altura e no mesmo rumo, virava calçamento. O que
 * faz o saco, e não o travesseiro, são as pontas costuradas: as orelhas nos cantos, as pregas que correm para a costura
 * e o fio que passa pelo meio.
 *
 * Aqui ficam o MONTE DE SETE (o desenho de partida) e o saco que as outras versões reusam; elas estão em
 * `versoes/sacosEmPilhaVersoes.ts`. Material: `pano`; a estopa sai dele puxada para o pardo.
 */
import { hash, type Rgb } from '../../ruido'
import { cadeia, caixa, type Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { levada, mancha, porNoLugar, sombraNoChao, type Lugar } from './apoioDosCaixotes'
import { liso, luzNaCoisa, noLugar, noTamanho, tingir, traco } from './apoioDosLivrosEPapeis'
import { almofada, corda, costurar, deEstopa, dobras, ESCURO_DO_PANO, fio, relevo, vala, type Altura } from './apoioDosFardosSacosEVasos'

/** A altura do monte, em casas, e a de um saco deitado. */
export const ALTURA_DO_MONTE = 0.5
export const ALTURA_DE_UM_SACO = 0.2

/** Um saco deitado no lugar dele; o comprido dele corre no eixo x do lugar. */
export interface Saco extends Lugar {
  /** Os meios lados (px do protótipo). */
  readonly a: number
  readonly b: number
  /** A altura do alto dele e o degrau até o que está embaixo (px); degrau 0 = está no chão. */
  readonly topo: number
  readonly degrau: number
  readonly pano: MaterialDaPeca
  readonly tom?: number
  readonly sem: number
  /** A boca franzida e amarrada na ponta da direita, em vez da costura. */
  readonly amarrado?: boolean
  /** O quanto a sombra dele anda no de baixo (px) e a força dela. */
  readonly sombra?: readonly [number, number]
  /** As duas listras tecidas ao comprido (o saco de farinha). */
  readonly listra?: Rgb
}

/** Uma prega a cada tantos px na ponta do saco e o fundo dela. */
const PASSO_DA_PREGA = 3.1
const FUNDO_DA_PREGA = 0.5
/** A sombra de um saco no de baixo: curta e firme, que é ela que diz que ele está por cima. */
const FORCA_NO_DE_BAIXO = 0.5

/** Daqui para cima (meia largura, px) o pano sobra e o saco cede em dobras largas; no pequeno elas viravam sujeira. */
const SACO_GRANDE = 12

interface Amasso {
  readonly x: number
  readonly y: number
  readonly co: number
  readonly si: number
  readonly l: number
}

/** As dobras de um saco grande que assentou: compridas, em diagonal, partindo das beiras para o meio. */
function amassosDoSaco(a: number, b: number, sem: number): Amasso[] {
  return [[-0.62, -0.86, 0.9], [0.1, 0.92, -1.05], [0.5, -0.9, 1.25], [-0.5, 0.88, -0.62]].map(([x, y, ang], i) => {
    const rumo = ang + (hash(i, sem, 993) - 0.5) * 0.5
    return { x: x * a, y: y * b, co: Math.cos(rumo), si: Math.sin(rumo), l: b * (0.75 + 0.5 * hash(i, sem, 994)) }
  })
}

/** O saco costurado nas duas pontas, ou amarrado na da direita. */
export function saco(c: ContextoDoMovel, cena: Cena, q: Saco): void {
  const { a, b, sem, pano } = q
  const amarrado = q.amarrado === true
  // Amarrado, o bojo encolhe para dar lugar ao pescoço e ao franzido da boca.
  const meio = amarrado ? a * 0.83 : a
  const recuo = amarrado ? -a * 0.17 : 0
  const cheia = almofada(meio, b, { quina: amarrado ? 0.42 : 0.62, orelha: amarrado ? 0.02 : 0.09, torta: 0.08, sem })
  const estofo = b * 0.98
  const fase = ruido(sem * 3.3, 7) * 9
  const [caiX, caiY] = [ruido(sem, 3) * 0.5, ruido(3, sem) * 0.5]
  const costura = (px: number): number => b * 0.16 * Math.sin(px * 0.09 + fase) + caiY * 2
  const amassos = b < SACO_GRANDE ? [] : amassosDoSaco(meio, b, sem)
  const altura: Altura = (px, py) => {
    const alto = estofo * cheia.estofo(px, py)
    const ponta = Math.max(0, Math.abs(px) / meio - (amarrado && px > 0 ? 0.3 : 0.52)) / 0.48
    // As pregas correm para a ponta e se juntam nela; no pescoço, todas para um ponto só.
    const naBoca = amarrado && px > 0
    const leque = naBoca ? (py * meio) / Math.max(2.4, meio * 1.16 - px) / 1.9 : py * (1 + 0.12 * ponta)
    // Uma prega funda, outra rasa: todas iguais viravam pente.
    const prega = ponta <= 0 ? 0 : FUNDO_DA_PREGA * (0.65 + 1.5 * ruido(leque * 0.31 + fase, sem)) * (naBoca ? 0.72 : 1) * Math.min(1.3, ponta) * (1 + Math.cos((leque * 6.2832) / PASSO_DA_PREGA + fase + (px > 0 ? 2 : 0)))
    let sobra = 0
    for (const d of amassos) {
      const ao = (px - d.x) * d.co + (py - d.y) * d.si
      if (ao < 0 || ao > d.l) continue
      sobra += 1.5 * Math.min(1, (d.l - ao) / 4, ao / 3) * vala((py - d.y) * d.co - (px - d.x) * d.si + 0.012 * ao * ao, 1.25)
    }
    return alto - prega - sobra - 0.7 * vala(py - costura(px), 0.6) + ruido(px * 0.11 + sem * 7, py * 0.14) * (1.2 + b * 0.1) + caiX * px * 0.08 + caiY * py * 0.1
  }
  const lugar: Lugar = { x: q.x + Math.cos(q.ang) * recuo, y: q.y + Math.sin(q.ang) * recuo, ang: q.ang }
  const luz = luzNaCoisa(c.giro, q.ang)
  const naLuz = relevo(luz, altura, { topo: estofo })
  const trama = fio(sem)
  const por = porNoLugar(c, cena, lugar)
  // A sombra é a de um retângulo de cantos moles: a conta da almofada, repetida por passo de altura, pesava mais que o
  // saco. O amarrado é mais redondo, e com o canto do costurado a sombra dele aparecia do lado da luz.
  const [cabe, canto] = amarrado ? [0.94, 0.9] : [0.97, 0.5]
  const noChao = levada(caixa(-meio * cabe, -b * cabe, meio * cabe, b * cabe, b * canto), lugar)
  sombraNoChao(cena, noChao, q.topo, q.degrau === 0)
  const [dist, forca] = q.sombra ?? [q.degrau > 0 ? 2.8 : 1.6, FORCA_NO_DE_BAIXO]
  const projeta = { dist, forca, suave: 1.5 }
  if (amarrado) {
    const [x, l] = [meio * 0.96, a * 0.33]
    const boca = mancha([[x - 1.5, -b * 0.16], [x + l * 0.5, -b * 0.5], [x + l, -b * 0.36], [x + l * 0.86, -b * 0.02], [x + l * 1.04, b * 0.3], [x + l * 0.52, b * 0.5], [x - 1.5, b * 0.16]])
    por(boca, pano, { tabua: 0, bisel: 0, contorno: 0.2, tom: (q.tom ?? 1) * 0.96, semente: sem + 1, projeta: { dist: 1.2, forca: 0.4, suave: 0.8 }, textura: noLugar(lugar, dobras(luz, 0, 2.9, 0.2, sem + 2)) })
  }
  por(cheia.forma, pano, {
    tabua: 0,
    bisel: 0,
    contorno: 0.2,
    tom: q.tom ?? 1,
    semente: sem,
    projeta,
    textura: noLugar(lugar, (px, py, s, escala) => {
      trama(px, py, s, escala)
      if (q.listra !== undefined) listras(px, py, s, escala, b, q.listra)
      naLuz(px, py, s, escala)
      costurar(s, px, py - costura(px), 1.9, 0.5)
    }),
  })
  if (amarrado) {
    const x = meio * 0.97
    corda(c, por, lugar, [[x - 0.4, -b * 0.27], [x + 0.5, 0], [x - 0.4, b * 0.27]], 0.95)
    corda(c, por, lugar, [[x + 0.2, b * 0.22], [x + 2.6, b * 0.42], [x + 3, b * 0.74]], 0.6)
  }
}

/** As duas listras do saco de farinha, tecidas no pano: gastas, e não pintadas. */
function listras(px: number, py: number, s: Float32Array, escala: number, b: number, cor: Rgb): void {
  const gasta = 0.62 + ruido(px * 0.5, py * 0.5) * 0.4
  tingir(s, cor, gasta * Math.max(traco(Math.abs(py) - b * 0.52, b * 0.075, escala), 0.8 * traco(Math.abs(py) - b * 0.33, 0.3, escala)))
}

/** O escuro frio que aparece nos vãos do monte. */
const VAO: MaterialDaPeca = liso([0x62, 0x5b, 0x54])

/** O fundo escuro de um monte: tapa o chão que apareceria claro entre dois sacos. */
export function vaoDoMonte(c: ContextoDoMovel, cena: Cena, pontos: readonly Ponto[]): void {
  cena.partes.push(c.peca(mancha(pontos), VAO, { tabua: 0, bisel: 0, contorno: 0, semente: 9 }))
}

/** A pegada em que o monte foi desenhado (px do protótipo). */
export const PEGADA_DO_MONTE: Ponto = [72.8, 56]
/** A tinta das listras: anil e garança, os dois tingidos de saco. */
const ANIL: Rgb = [0x5a, 0x70, 0x92]
export const GARANCA: Rgb = [0x9c, 0x58, 0x50]

/** Um grão solto no chão, do lado do saco. */
export function graos(c: ContextoDoMovel, cena: Cena, lugares: readonly Ponto[], cor: Rgb): void {
  for (const [i, [x, y]] of lugares.entries()) cena.partes.push(c.peca(cadeia([[x, y], [x + 0.5, y + (i % 2) * 0.5]], 0.55), liso(cor), { bisel: 0.4, contorno: 0.14, tom: 0.9 + 0.1 * (i % 3), projeta: { dist: 0.5, forca: 0.3, suave: 0.4 } }))
}

export const montarSacosEmPilha: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_PANO
  const claro = c.m.pano
  const [meio, pardo] = [deEstopa(claro, 0.4), deEstopa(claro, 0.95)]
  const camada = c.g * ALTURA_DE_UM_SACO
  noTamanho(c, cena, PEGADA_DO_MONTE, (partida) => {
    vaoDoMonte(c, partida, [[-26, -14], [26, -14], [20, 0], [14, 8], [-12, 7], [-19, 0]])
    const deitado = (x: number, y: number, a: number, b: number, ang: number, andar: 0 | 1 | 2, pano: MaterialDaPeca, sem: number, o: Partial<Saco> = {}): void =>
      saco(c, partida, { x, y, ang, a, b, topo: camada * (andar + 1), degrau: andar === 0 ? 0 : camada, pano, sem, ...o })
    deitado(-23.4, -18.6, 12.6, 9, 0.02, 0, meio, 201)
    deitado(1, -18.8, 12.2, 8.8, -0.03, 0, claro, 202, { tom: 0.96 })
    deitado(24.2, -18.4, 12, 9.1, 0.04, 0, pardo, 203)
    deitado(-14.6, 7.4, 13.8, 9.6, 0.26, 0, pardo, 204)
    deitado(14.2, 9.6, 14, 9.6, -0.16, 0, claro, 205, { listra: ANIL })
    deitado(-10.4, -6.4, 14, 9.6, -0.42, 1, claro, 206)
    deitado(14.2, -5.8, 13.8, 9.4, 0.36, 1, meio, 207, { amarrado: true })
  })
}
