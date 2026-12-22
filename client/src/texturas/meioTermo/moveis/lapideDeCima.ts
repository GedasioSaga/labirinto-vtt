/**
 * LÁPIDE VISTA DE CIMA (22/12/2026, item 16, família Lápides e túmulos): a pedra de túmulo vista do alto, deitada para trás só
 * o bastante para a face aparecer. É a peça de encher cemitério: vai às dezenas, cada uma num giro.
 *
 * Usa-se: no cemitério, no pátio da igreja, na beira da estrada, na cripta, na aldeia abandonada.
 *
 * Como lê a 25% de zoom: uma FAIXA CLARA em cima de uma FACE ESCURA, com a silhueta do topo, em cima de uma laje chata. O sinal
 * riscado (o olho, o trevo, o losango, as linhas) é um só, grande e cavado com luz de um lado: dá para ler a 64 px por casa, e
 * quem não chega perto vê "tem alguma coisa escrita".
 *
 * Oito desenhos, e o que muda entre eles é a SILHUETA (o arco, os ombros, o trapézio, a cintura, a cruz, o pedestal, a quebrada
 * e a tombada), porque a sessenta px ninguém distingue duas lápides pelo que está escrito nelas. Uma em cada três tem racha e
 * algumas têm um raminho deixado no pé.
 *
 * Material: `pedra`.
 */
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import type { Ponto } from './formas'
import type { Cena } from './motor'
import { luzNaCoisa, noTamanho } from './apoioDosLivrosEPapeis'
import { bloco, porPedraCaida, tonsDaRuina } from './apoioDaRuinaDePedra'
import { ESCURO_DA_PEDRA } from './apoioDasReferencias'
import type { TonsDaPedra } from './pedraPartida'
import { arco, gravado, musgo, porPedraEmPe, type Sinal } from './apoioDasLapidesETumulos'

/** O tamanho em que tudo aqui foi desenhado (px): 0,8 x 0,6 casa. */
const PEGADA_DA_LAPIDE: Ponto = [44.8, 33.6]
/** A altura da pedra (px): meia casa. */
export const ALTURA_DA_LAPIDE = 0.5 * G
/** Quanto da grossura aparece atrás do topo (px). */
export const GROSSURA_DA_LAPIDE = 6.4
/** A sombra que a pedra em pé faz na laje do pé. */
export const NA_LAJE = { dist: 3, forca: 0.4, suave: 1.1 } as const
/** Meia largura do sinal cavado (px): a 64 px por casa são quase dois pixels. */
export const VALA_DO_SINAL = 0.8

/** A laje chata do pé: o meio dela, os meios lados e a semente. */
export function porLajeDoPe(c: ContextoDoMovel, cena: Cena, tons: TonsDaPedra, [x, y]: Ponto, a: number, b: number, sem: number): void {
  porPedraCaida(c, cena, { x, y, ang: 0, pontos: bloco(a, b, sem, 0.55), tons, mat: c.m.pedra, sem, tom: 1, luz: 0.22, chanfro: 1.5, canto: 1, alto: 5 })
}

/** A pálpebra: um arco baixo de canto a canto, que sobe `sobe` px no meio. */
const palpebra = (cx: number, cy: number, a: number, sobe: number): Ponto[] => Array.from({ length: 11 }, (_, i): Ponto => [cx + (-1 + i / 5) * a, cy - sobe * (1 - (-1 + i / 5) ** 2)])

/** O olho aberto: as duas pálpebras e a pupila cheia. */
const olho = (cx: number, cy: number, a: number): Sinal => [palpebra(cx, cy, a, a * 0.5), palpebra(cx, cy, a, -a * 0.4), arco(cx, cy - a * 0.04, a * 0.13, a * 0.11, 0, Math.PI * 2, 8)]

/** Todo desenho da lápide sai na medida de partida e vai inteiro para o tamanho da pegada. */
export const naPegadaDaLapide = (desenhar: (c: ContextoDoMovel, cena: Cena, tons: TonsDaPedra, luz: Ponto) => void): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_DA_PEDRA
  noTamanho(c, cena, PEGADA_DA_LAPIDE, (alvo) => desenhar(c, alvo, tonsDaRuina(c.m.pedra), luzNaCoisa(c.giro, 0)))
}

/** Em arco: a lápide de sempre, com o olho aberto. */
export const montarLapideDeCima: MontarMovel = naPegadaDaLapide((c, cena, tons, luz) => {
  porLajeDoPe(c, cena, tons, [0, 9.6], 18, 4.1, 11)
  porPedraEmPe(c, cena, {
    contorno: [[-13.4, 8], [-14.2, 1], ...arco(0, -0.6, 14.2, 9.6, Math.PI, Math.PI * 2, 14), [14.2, 1], [13.4, 8]],
    grossura: GROSSURA_DA_LAPIDE,
    tons,
    sem: 12,
    altura: ALTURA_DA_LAPIDE,
    projeta: NA_LAJE,
    mordidas: [[[5.2, -13], [6.4, -7.4], [8.6, -6], [12, -8.6], [12, -13]]],
    riscos: [gravado(olho(0, -0.2, 8.6), VALA_DO_SINAL, luz, tons), musgo((x, y) => (y - 6.6) * 0.3 - Math.abs(x + 9) * 0.12, 13)],
  })
})
