/**
 * FARDO AMARRADO (22/12/2026, item 16 do goal, família "Fardos, sacos e vasos"): a carga embrulhada em lona, vista de
 * cima. É a peça de porto, feira, carroça e porão que mais se repete num mapa, e o ponto claro da cena: diz onde está a
 * carga.
 *
 * A 25% de zoom ele lê como um quadrado creme gordo com uma cruz escura. Por isso a lona é um tom só, sem listra nem
 * estampa, e o que a parte em quatro é a cinta AFUNDADA: o sulco faz os gomos, e cada gomo tem o clarão dele. Cinta só
 * desenhada por cima, sem o sulco, virava laço de presente. As dobras de embrulho nos cantos é que o separam de uma
 * almofada.
 *
 * Aqui ficam o fardo de CINTAS EM CRUZ (o desenho de partida) e as partes que as outras versões reusam; elas estão em
 * `versoes/fardoAmarradoVersoes.ts`. Material: `pano`.
 */
import { hash, type Rgb } from '../../ruido'
import { caixa, dentroDe, menos, type Forma } from './formas'
import { ruido, type Cena, type MaterialDaPeca } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { levada, porNoLugar, sombraNoChao, sombraNoDeBaixo, type Lugar, type Por } from './apoioDosCaixotes'
import { claridade, liso, luzNaCoisa, noLugar, traco } from './apoioDosLivrosEPapeis'
import { almofada, ESCURO_DO_PANO, fio, relevo, vala, type Altura, type FormaCheia } from './apoioDosFardosSacosEVasos'

/** A altura do fardo, em casas. */
export const ALTURA_DO_FARDO = 0.3
export const COURO_DA_CINTA: Rgb = [0x6e, 0x57, 0x45]
const FERRO_DA_FIVELA: Rgb = [0x9a, 0x97, 0x90]

/** Um fardo no lugar dele. */
export interface Fardo extends Lugar {
  /** Os meios lados (px do protótipo). */
  readonly a: number
  readonly b: number
  /** A altura do alto dele e o degrau até o que está embaixo (px); degrau 0 = está no chão. */
  readonly topo: number
  readonly degrau: number
  readonly pano: MaterialDaPeca
  readonly tom?: number
  readonly sem: number
  /** Onde passam as amarras (px do fardo): em x as que vão de cima a baixo, em y as deitadas. */
  readonly emX: readonly number[]
  readonly emY: readonly number[]
}

export interface CorpoDoFardo {
  readonly q: Fardo
  readonly por: Por
  readonly cheia: FormaCheia
  /** O alto da lona sem os sulcos: por onde a cinta passa. */
  readonly cume: Altura
}

/** O estofo do fardo (px), o fundo do sulco da amarra e a largura dele. */
const ESTOFO = 9.5
const FUNDO_DO_SULCO = 4.6
const MEIO_SULCO = 6

/** Uma ruga: de onde sai (na amarra), para que lado corre, o comprimento e o fundo. */
interface Ruga {
  readonly x: number
  readonly y: number
  readonly deitada: boolean
  readonly lado: -1 | 1
  readonly tomba: number
  readonly l: number
  readonly f: number
}

/** Um palmo de lona entre uma ruga e outra (px) e a folga em volta do nó da cruz. */
const ENTRE_RUGAS = 4.6
const LONGE_DA_CRUZ = 4.2

/** As rugas que saem de uma amarra: curtas, tortas e mais fundas junto dela, como pano franzido por um cinto. */
function rugasDaAmarra(em: number, dePe: boolean, meio: number, cruzes: readonly number[], sem: number): Ruga[] {
  const saida: Ruga[] = []
  const n = Math.floor((2 * meio) / ENTRE_RUGAS)
  for (const lado of [-1, 1] as const) {
    for (let i = 0; i < n; i += 1) {
      const sorte = (k: number): number => hash(i * 2 + (lado > 0 ? 1 : 0), sem + k, 951)
      const ao = -meio + (i + 0.5 + (sorte(1) - 0.5) * 0.7) * ((2 * meio) / n)
      if (sorte(2) < 0.2 || cruzes.some((z) => Math.abs(ao - z) < LONGE_DA_CRUZ)) continue
      // Longe da cruz a ruga abre para fora: acompanha o gomo.
      const tomba = (ao / meio) * 0.42 + (sorte(3) - 0.5) * 0.5
      saida.push({ x: dePe ? em : ao, y: dePe ? ao : em, deitada: dePe, lado, tomba, l: 5 + 5.5 * sorte(4), f: 0.9 + 0.8 * sorte(5) })
    }
  }
  return saida
}

/** A altura das rugas no ponto. */
function fundoDasRugas(rugas: readonly Ruga[]): Altura {
  return (px, py) => {
    let h = 0
    for (const r of rugas) {
      const u = (r.deitada ? px - r.x : py - r.y) * r.lado
      if (u < 0 || u > r.l) continue
      const v = (r.deitada ? py - r.y : px - r.x) - r.tomba * u
      if (v > 1.9 || v < -1.9) continue
      h += r.f * (1 - u / r.l) * vala(v, 0.72)
    }
    return h
  }
}

/** Até onde a dobra do embrulho entra pelo canto (px), e de onde ela parte. */
const FIM_DA_DOBRA = 11.5
const INICIO_DA_DOBRA = 3.4

/** A dobra de embrulho em cada canto: um V de vincos que abre para a beira. */
function dobrasDosCantos(a: number, b: number, sem: number): Altura {
  return (px, py) => {
    const ax = a - Math.abs(px)
    const ay = b - Math.abs(py)
    const ate = (ax + ay) * 0.707
    if (ate > FIM_DA_DOBRA || ate < INICIO_DA_DOBRA) return 0
    const canto = (px > 0 ? 1 : 0) + (py > 0 ? 2 : 0)
    const lado = (ax - ay) * 0.707 - (hash(canto, sem, 961) - 0.5) * 2.4
    const abre = 0.4 * (FIM_DA_DOBRA - ate)
    const forca = Math.min(1, (FIM_DA_DOBRA - ate) / 4)
    return forca * (0.7 * vala(lado - abre, 0.7) + 0.5 * vala(lado + abre, 0.7))
  }
}

/** O corpo do fardo: a sombra, a lona estofada com os sulcos das amarras, as rugas e as dobras dos cantos. */
export function corpoDoFardo(c: ContextoDoMovel, cena: Cena, q: Fardo): CorpoDoFardo {
  const { a, b, sem, emX, emY } = q
  const cheia = almofada(a, b, { quina: 1, torta: 0.05, apertaEmX: emX, apertaEmY: emY, sem })
  const por = porNoLugar(c, cena, q)
  sombraNoChao(cena, levada(cheia.forma, q), q.topo, q.degrau === 0)
  const rugas = fundoDasRugas([
    ...emX.flatMap((x, i) => rugasDaAmarra(x, true, b * 0.92, emY, sem + 10 + i * 7)),
    ...emY.flatMap((y, i) => rugasDaAmarra(y, false, a * 0.92, emX, sem + 40 + i * 7)),
  ])
  const dobras = dobrasDosCantos(a, b, sem)
  const cume: Altura = (px, py) => ESTOFO * cheia.estofo(px, py)
  const altura: Altura = (px, py) => {
    const alto = cume(px, py)
    // Os sulcos se juntam na cruz sem quina: com o maior dos dois, cada gomo ganhava uma aresta na diagonal.
    let livre = 1
    for (const x of emX) livre *= 1 - vala(px - x, MEIO_SULCO)
    for (const y of emY) livre *= 1 - vala(py - y, MEIO_SULCO)
    // A lona nunca enche por igual: um calombo largo e fraco por baixo de tudo.
    return alto - FUNDO_DO_SULCO * (1 - livre) * Math.min(1, alto / 3) - rugas(px, py) - dobras(px, py) + ruido(px * 0.12 + sem * 5, py * 0.12) * 1.5
  }
  const luz = relevo(luzNaCoisa(c.giro, q.ang), altura, { topo: ESTOFO })
  const pano = fio(sem)
  por(cheia.forma, q.pano, {
    tabua: 0,
    bisel: 0,
    contorno: 0.2,
    tom: q.tom ?? 1,
    semente: sem,
    projeta: q.degrau > 0 ? sombraNoDeBaixo(q.degrau) : undefined,
    textura: noLugar(q, (px, py, s, escala) => {
      pano(px, py, s, escala)
      luz(px, py, s, escala)
    }),
  })
  return { q, por, cheia, cume }
}

/** A cinta sai este tanto da lona na beira (px): ela passa por cima do pano, e não some debaixo dele. */
const SOBRA_DA_CINTA = 0.35

/** Uma cinta de couro de meia largura `m`, até `ate` ou de beira a beira: afundada no sulco, com a luz do morro que ela atravessa e as duas costuras. */
export function cinta(c: ContextoDoMovel, corpo: CorpoDoFardo, dePe: boolean, em: number, m: number, sem: number, ate?: number): void {
  const { q, por, cheia, cume } = corpo
  const { a, b } = q
  const luz = luzNaCoisa(c.giro, q.ang)
  const beira: Forma = { b: [-a - 1, -b - 1, a + 1, b + 1], d: (x, y) => cheia.forma.d(x, y) - SOBRA_DA_CINTA }
  const tira = dePe ? caixa(em - m, -b - 1, em + m, ate ?? b + 1) : caixa(-a - 1, em - m, ate ?? a + 1, em + m)
  por(dentroDe(tira, beira), liso(COURO_DA_CINTA), {
    tabua: 0,
    bisel: 0.7,
    contorno: 0.24,
    semente: sem,
    recesso: { k: 0.9, forca: 0.2 },
    projeta: { dist: 0.6, forca: 0.32, suave: 0.6 },
    textura: noLugar(q, (px, py, s, escala) => {
      const h = cume(px, py)
      const ladeira = (dePe ? cume(px, py + 0.4) : cume(px + 0.4, py)) - h
      s[3] += claridade(luz, dePe ? 0 : ladeira / 0.4, dePe ? ladeira / 0.4 : 0) * 0.62 + ruido(px * 0.5 + sem, py * 0.5) * 0.14
      const [ao, fora] = dePe ? [py, px - em] : [px, py - em]
      const f = ao / 1.9 - Math.floor(ao / 1.9)
      if (f < 0.62) s[3] += 0.22 * traco(Math.abs(fora) - m * 0.62, 0.2, escala)
    }),
  })
}

/** A fivela de ferro num braço da cinta: a moldura, o pino e a ponta da correia que sobra. */
export function fivela(por: Por, x: number, y: number, m: number, sem: number): void {
  const ferro: MaterialDaPeca = { classe: 'metal', rgb: FERRO_DA_FIVELA }
  // A ponta que passou pela fivela: um degrau de couro mais claro, cortado em bico.
  por(caixa(x - m * 0.86, y + 1, x + m * 0.86, y + 8.4, 1.1), liso(COURO_DA_CINTA), { tabua: 0, bisel: 0.7, contorno: 0.26, tom: 1.16, semente: sem, projeta: { dist: 0.8, forca: 0.4, suave: 0.5 } })
  por(menos(caixa(x - m - 1.2, y - 2.3, x + m + 1.2, y + 2.3, 1), caixa(x - m + 0.1, y - 1.15, x + m - 0.1, y + 1.15, 0.4)), ferro, { bisel: 0.7, contorno: 0.24, metal: 0.24, semente: sem + 1, projeta: { dist: 0.9, forca: 0.42, suave: 0.6 } })
  por(caixa(x - 0.45, y - 2.1, x + 0.45, y + 2.7, 0.4), ferro, { bisel: 0.4, contorno: 0.2, metal: 0.2, tom: 1.08, semente: sem + 2, projeta: { dist: 0.5, forca: 0.3, suave: 0.4 } })
}

/** Meia largura da cinta (px do protótipo). */
export const MEIA_CINTA = 1.75
/** O fardo fica este tanto para dentro da pegada: a beira bojuda não encosta na linha da casa. */
const FOLGA_DO_FARDO = 1.4

export const montarFardoAmarrado: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_PANO
  const [a, b] = [c.hw - FOLGA_DO_FARDO, c.hh - FOLGA_DO_FARDO]
  // A cruz não cai bem no meio: gomo igual nos quatro lados lia como almofada de botão.
  const [emX, emY] = [-a * 0.05, b * 0.04]
  const corpo = corpoDoFardo(c, cena, { x: 0, y: 0, ang: 0, a, b, topo: c.g * ALTURA_DO_FARDO, degrau: 0, pano: c.m.pano, sem: 400, emX: [emX], emY: [emY] })
  cinta(c, corpo, false, emY, MEIA_CINTA, 420)
  cinta(c, corpo, true, emX, MEIA_CINTA, 430)
  fivela(corpo.por, emX, -b * 0.56, MEIA_CINTA, 440)
}
