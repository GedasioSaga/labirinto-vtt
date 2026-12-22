/**
 * CONTRAFORTE ENCOSTADO NO MURO (22/12/2026, item 16 do goal, família Muro de castelo): o bloco de pedra que escora por fora o
 * muro do castelo ou da igreja, visto de cima. Um a cada duas ou três casas, e a planta deixa de ser um retângulo.
 *
 * ONDE VAI: a linha da parede é o lado de CIMA da pegada; o bloco sai dela para baixo, sempre atravessado ao muro.
 *
 * O topo é uma RAMPA de quatro fiadas de blocos, cada uma um dedo por cima da de fora: junto do muro ela fica na sombra dele, e
 * clareia até a ponta. A última é a pingadeira, que sai dos lados. A sombra é larga no muro e fina na ponta, a face de fora é
 * escura, e a quina da ponta, que apanha mais, lascou.
 *
 * Como lê a 25% de zoom: um dente claro de pedra saindo do muro, com o pé escuro. As outras quatro versões
 * (`versoes/contraforteVersoes.ts`) trocam a silhueta: em cunha, de canto, em meia torre e de espinhos.
 */
import { hash } from '../../ruido'
import type { Ponto } from './formas'
import type { MontarMovel } from './contexto'
import { luzNaCoisa } from './apoioDosLivrosEPapeis'
import { ESCURO_DA_PEDRA } from './apoioDasReferencias'
import { bloco, porPedraTalhada, tomDoPlano, tonsDaRuina, TOM_DO_TAMPO, type Lasca } from './apoioDaRuinaDePedra'
import { gastoDaPedra } from './apoioDosArcosDePedra'
import { descida, FACE, porCorpo, vagas, type CantoAlto } from './apoioDoMuroDeCastelo'

/** Meia largura do bloco, em fração da pegada. */
const MEIA = 0.4
/** A altura do topo junto do muro e na ponta (casas): é dela que sai a sombra. */
export const NO_MURO = 0.82
export const NA_PONTA = 0.34
/** O bloco de uma fiada (px). */
const ALTO = 12.4
const LARGO = 22
/** Quanto a última fiada sai dos lados e o tamanho da quina que partiu (px). */
const PINGADEIRA = 1.5
const QUEBRA = 6.4
/** Meia folga entre dois blocos (px): junta fina. */
export const MEIA_JUNTA = 0.5
/** Quanto a rampa desce por px, para a luz, e o tom de uma pedra dela junto do muro e na ponta. */
const QUEDA = 0.12
const TOM_NO_MURO = -0.32
const TOM_NA_PONTA = 0.46
/** A sombra que cada fiada faz na de fora, um dedo mais baixa. */
export const NA_DE_FORA = { dist: 1.7, forca: 0.4, suave: 0.8 } as const

/** O tom do topo de uma rampa em `t` (0 no muro, 1 na ponta). */
export function tomDaRampa(giro: number): (t: number) => number {
  const cai = tomDoPlano(luzNaCoisa(giro, 0), 0, -QUEDA) - TOM_DO_TAMPO
  return (t) => cai + TOM_NO_MURO + (TOM_NA_PONTA - TOM_NO_MURO) * t
}

/** Os quatro cantos de um bloco de meia largura `a0` no muro e `a1` na ponta, com a altura de cada um (px). */
export function rampa(a0: number, a1: number, y0: number, y1: number, g: number): CantoAlto[] {
  return [[-a0, y0, NO_MURO * g], [a0, y0, NO_MURO * g], [a1, y1, NA_PONTA * g], [-a1, y1, NA_PONTA * g]]
}

export const montarContraforte: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const tons = tonsDaRuina(c.m.pedra)
  const a = c.w * MEIA
  const [y0, y1] = [-c.hh, c.hh - FACE]
  const lugares = vagas(a, y0, y1, ALTO, LARGO, 5)
  const ultima = lugares[lugares.length - 1].fiada
  porCorpo(c, cena, { cantos: rampa(a, a, y0, y1, c.g), tons, sem: 2, naPonta: lugares.filter((q) => q.fiada === ultima).map((q) => q.x0).slice(1), nosLados: lugares.filter((q) => q.k === 0).map((q) => q.y0).slice(1) })
  const tom = tomDaRampa(c.giro)
  const luz = luzNaCoisa(c.giro, 0)
  // Da ponta para o muro: a de dentro fica por cima e faz sombra na de fora.
  for (const q of [...lugares].reverse()) {
    const naPonta = q.fiada === ultima
    const sai = naPonta ? PINGADEIRA : 0
    const [x0, x1] = [q.x0 - (q.k === 0 ? sai : 0), q.x1 + (q.k === q.quantas - 1 ? sai : 0)]
    const [ma, mb] = [(x1 - x0) / 2 - MEIA_JUNTA, (q.y1 - q.y0) / 2 - MEIA_JUNTA]
    const sem = 40 + q.fiada * 9 + q.k
    const gasto = gastoDaPedra(ma, mb, sem, luz, tons, 0.4)
    // A quina da ponta, do lado da sombra, é a que as carroças pegam: partiu, e a quebra é clara na beira.
    const partida = naPonta && q.k === q.quantas - 1
    const quina: Lasca[] = partida ? [{ x: ma - QUEBRA * 0.5, y: mb - QUEBRA * 0.4, rumo: Math.PI / 4, meia: 5.6, fundo: 3.4 }] : []
    const y = (q.y0 + q.y1) / 2
    const inteiro = bloco(ma, mb, sem, 0.45)
    const pontos: Ponto[] = partida ? [inteiro[0], inteiro[1], [ma, mb - QUEBRA * 0.8], [ma - QUEBRA, mb], inteiro[3]] : inteiro
    porPedraTalhada(c, cena, {
      x: (x0 + x1) / 2,
      y,
      ang: 0,
      pontos,
      tons,
      mat: c.m.pedra,
      sem,
      tom: 0.93 + 0.12 * hash(q.k, q.fiada, 4821),
      luz: tom(q.t),
      chanfro: naPonta ? 1.9 : 1.35,
      canto: 0.9,
      roida: 0.4,
      lascas: quina.length > 0 ? quina : gasto.lascas,
      riscos: [...gasto.riscos, descida(c.giro, y, y0, y1)],
      projeta: NA_DE_FORA,
    })
  }
}
