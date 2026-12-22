/**
 * PILAR DE TAMPA LISA (22/12/2026, item 16 do goal, família "Ruína de pedra"): o topo de um pilar, visto de cima, para
 * pôr na quina, no encontro, na ponta e no meio da parede. A tampa quadrada é um nada mais larga que a parede e mais lisa
 * que os blocos dela: cobre a emenda e dá ritmo ao muro.
 *
 * Como lê a 25% de zoom: um quadrado claro com a sombra comprida para baixo à direita. De perto quem diz "tampa de pilar"
 * são três degraus: o filete largo da beira (claro em cima e à esquerda, escuro embaixo e à direita, com lascas), o tampo
 * de um tom só e o colarinho escuro que sai por baixo dela. Sem o colarinho a tampa lia como laje solta no chão.
 *
 * Aqui ficam a tampa LISA e as peças que as outras cinco usam; elas estão em `versoes/pilarComTampaVersoes.ts`. A tampa
 * acompanha a pegada: o mestre a deixa do tamanho da parede dele. Material: `pedra`.
 */
import { caixa, type Ponto } from './formas'
import { contato, type Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { ESCURO_DA_PEDRA } from './apoioDasReferencias'
import { luzNaCoisa } from './apoioDosLivrosEPapeis'
import type { Lugar } from './apoioDosCaixotes'
import type { TonsDaPedra } from './pedraPartida'
import { bloco, porPedraTalhada, racha, tonsDaRuina, type Lasca, type PedraTalhada } from './apoioDaRuinaDePedra'

/** A altura do pilar, em casas: a sombra sai dela. */
export const ALTURA_DO_PILAR = 1.5
/** O colarinho em fração da meia pegada; o resto é a folga da beira roída. */
const NA_PEGADA = 0.955
/** O lado (px) em que o filete e as lascas têm a medida cheia: na tampa pequena eles encolhem junto. */
const LADO_CHEIO = 41
/** Quanto o colarinho sai de baixo da tampa (px). */
const COLARINHO = 1.4
export const NO_MEIO: Lugar = { x: 0, y: 0, ang: 0 }

export interface Tampa {
  /** Os meios lados (px). */
  readonly a: number
  readonly b: number
  /** Quanto as medidas miúdas encolhem ou crescem com a tampa. */
  readonly k: number
  readonly tons: TonsDaPedra
}

/** O chão, a sombra e o colarinho do pilar: o que toda versão tem por baixo. Devolve a medida da tampa. */
export function porPilar(c: ContextoDoMovel, cena: Cena): Tampa {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const [a, b] = [c.hw * NA_PEGADA, c.hh * NA_PEGADA]
  const k = Math.max(0.6, Math.min(1.5, Math.min(a, b) / (LADO_CHEIO / 2)))
  const tons = tonsDaRuina(c.m.pedra)
  const corpo = caixa(-a, -b, a, b, 1.4 * k)
  cena.sombras.push(contato(corpo), { forma: corpo, z: ALTURA_DO_PILAR * c.g })
  porPedraTalhada(c, cena, { ...NO_MEIO, pontos: bloco(a, b, 5, 0.2), tons, mat: c.m.pedra, sem: 5, tom: 0.7, chanfro: 1.7 * k, canto: 1.2 * k, roida: 0.3 })
  return { a: a - COLARINHO * k, b: b - COLARINHO * k, k, tons }
}

/** Para onde olha cada beira da tampa (rad). */
export const RUMO = { cima: -Math.PI / 2, esquerda: Math.PI, baixo: Math.PI / 2, direita: 0, deBaixoADireita: Math.PI / 4, deCimaADireita: -Math.PI / 4 } as const

/** Uma lasca do filete: onde (em fração dos meios lados), para onde a beira olha, a meia boca e o fundo (px). */
export type LascaDoFilete = readonly [number, number, number, number, number]

export function lascasDoFilete({ a, b, k }: Pick<Tampa, 'a' | 'b' | 'k'>, quais: readonly LascaDoFilete[]): Lasca[] {
  return quais.map(([x, y, rumo, meia, fundo]) => ({ x: x * a, y: y * b, rumo, meia: meia * k, fundo: fundo * k }))
}

/** Um traço em fração dos meios lados da tampa. */
export function naTampa({ a, b }: Pick<Tampa, 'a' | 'b'>, pontos: readonly Ponto[]): Ponto[] {
  return pontos.map(([x, y]): Ponto => [x * a, y * b])
}

/** O gasto de sempre: duas lascas no filete claro, uma no escuro e o canto de baixo quebrado. */
const GASTO: readonly LascaDoFilete[] = [
  [0.36, -1, RUMO.cima, 5.4, 4.6],
  [-0.62, -1, RUMO.cima, 2.4, 2.2],
  [-1, 0.42, RUMO.esquerda, 4.2, 3.8],
  [1, -0.34, RUMO.direita, 3.4, 2.8],
  [0.94, 0.94, RUMO.deBaixoADireita, 7, 5],
]
/** A racha curta: entra pela lasca de cima e morre antes do meio. */
const RACHA_CURTA: readonly Ponto[] = [[0.34, -0.84], [0.25, -0.62], [0.34, -0.44], [0.2, -0.16]]

/** A tampa inteira: o filete largo, o tampo liso, as lascas e a racha. */
export function porTampa(c: ContextoDoMovel, cena: Cena, t: Tampa, o: Partial<PedraTalhada> = {}): void {
  porPedraTalhada(c, cena, {
    ...NO_MEIO,
    pontos: bloco(t.a, t.b, 11, 0.5),
    tons: t.tons,
    mat: c.m.pedra,
    sem: 11,
    chanfro: 3 * t.k,
    canto: 1.3 * t.k,
    lascas: lascasDoFilete(t, GASTO),
    riscos: [racha(naTampa(t, RACHA_CURTA), luzNaCoisa(c.giro, 0), t.tons, 0.5 * t.k)],
    luz: 0.05,
    projeta: { dist: 1.6 * t.k, forca: 0.45, suave: 1 },
    ...o,
  })
}

export const montarPilarComTampa: MontarMovel = (c, cena) => porTampa(c, cena, porPilar(c, cena))
