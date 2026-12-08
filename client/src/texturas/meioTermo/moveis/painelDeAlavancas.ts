/**
 * PAINEL DE ALAVANCAS (pedido do mestre de 07/12/2026; só enfeite, como a alavanca de parede). A chapa de ferro
 * rebitada na parede com TRÊS ALAVANCAS lado a lado, cada uma na sua FENDA de pé: o cabo sai da fenda na direção de
 * quem olha e a bola fica no alto ou embaixo, conforme a alavanca está levantada ou abaixada. As três não estão
 * iguais (a do meio abaixada, as duas de fora levantadas): é o enigma de masmorra dos jogos de terror. Debaixo de cada
 * fenda, a PLAQUINHA de latão com o número riscado (I, II e III).
 *
 * DESENHADO DE FRENTE, como a alavanca de parede (o mesmo ferro gasto e a mesma sombra na parede): nenhuma sombra tem
 * altura, e a 3/4 sai igual (perfil derivado sem estrutura).
 *
 * O desenho é feito em 84 x 42 px (1,5 x 0,75 casa) e escala inteiro com o menor lado, centrado. Materiais: `placa` (a
 * chapa e os rebites) e `alavancas` (os colares, os cabos e as bolas). O latão das plaquinhas é fixo.
 */
import { caixa, capsula, elipse, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import type { Cena, MaterialDaPeca, OpcoesDaPeca } from './motor'
import { materialDaPeca, type ContextoDoMovel, type MontarMovel } from './contexto'
import { ESCURO_DO_FERRO, sombraNaParede, texFerroGasto } from './alavancaDeParede'

const LARGURA_DO_DESENHO = 84
const ALTURA_DO_DESENHO = 42

/** A chapa (px do desenho), o x de cada alavanca e se ela está levantada (-1) ou abaixada (1). */
const CHAPA = { oeste: -39, leste: 39, norte: -18, sul: 17.5 } as const
const ALAVANCAS: readonly (readonly [number, -1 | 1])[] = [[-22, -1], [0, 1], [22, -1]]
/** A fenda de cada alavanca (o alto e o pé do centro das pontas redondas), o colar no meio dela e o cabo. */
const ALTO_DA_FENDA = -11.5
const PE_DA_FENDA = 7.5
const MEIO_DA_FENDA = (ALTO_DA_FENDA + PE_DA_FENDA) / 2
const COMPRIMENTO_DO_CABO = 9.4
const RAIO_DA_BOLA = 3.3
/** As plaquinhas de latão: o alto e o pé, e a meia largura. */
const PLAQUINHA = { norte: 11.4, sul: 15.2, meia: 4.6 } as const
/** A sombra na parede: a da chapa e a dos cabos (mais longe dela), em px do desenho, e a força. */
const SOMBRA_DA_CHAPA: Ponto = [2.2, 2]
const SOMBRA_DO_CABO: Ponto = [3, 2.8]
const FORCA_DA_SOMBRA = 0.4
/** O tom do latão das plaquinhas: abaixo do latão cheio, para não ser o ponto mais vivo do ferro escuro. */
const TOM_DO_LATAO = 0.86

const LATAO = materialDaPeca('latao')
const FUNDO_DA_FENDA: MaterialDaPeca = { classe: 'liso', rgb: [0x24, 0x21, 0x1f] }
const RISCO: MaterialDaPeca = { classe: 'liso', rgb: [0x3a, 0x30, 0x24] }

const reguaDe = (c: ContextoDoMovel): number => Math.min(c.w / LARGURA_DO_DESENHO, c.h / ALTURA_DO_DESENHO)

function peca(c: ContextoDoMovel, cena: Cena, forma: Forma, mat: MaterialDaPeca, semente: number, extra: Partial<OpcoesDaPeca> = {}): void {
  const k = reguaDe(c)
  cena.partes.push(c.peca(forma, mat, { tabua: 0, bisel: 0.7 * k, tom: 1, metal: 0.5, contorno: 0.3, semente, ...extra }))
}

/** A chapa com os rebites da beira (os cantos e, em cima e embaixo, entre as alavancas). */
function chapa(c: ContextoDoMovel, cena: Cena, k: number): void {
  const { oeste, leste, norte, sul } = CHAPA
  const forma = caixa(oeste * k, norte * k, leste * k, sul * k, 2 * k)
  sombraNaParede(c, cena, forma, [SOMBRA_DA_CHAPA[0] * k, SOMBRA_DA_CHAPA[1] * k], FORCA_DA_SOMBRA, 1.4 * k, 52000)
  peca(c, cena, forma, c.m.placa, 52001, { bisel: 1.5 * k, tom: 0.9, metal: 0.4, textura: texFerroGasto(0.06, norte * k, sul * k) })
  const rebites: Ponto[] = []
  for (const x of [oeste + 2.6, -11, 11, leste - 2.6]) for (const y of [norte + 2.6, sul - 2.6]) rebites.push([x, y])
  for (const [i, [x, y]] of rebites.entries()) {
    peca(c, cena, elipse(x * k, y * k, 1.05 * k, 1.05 * k), c.m.placa, 52010 + i, { bisel: 0.8 * k, tom: 1.18, metal: 0.45, contorno: 0.26 })
  }
}

/** A plaquinha de latão debaixo da fenda, com dois pregos e `numero` riscos de pé (I, II, III). */
function plaquinha(c: ContextoDoMovel, cena: Cena, k: number, x: number, numero: number, semente: number): void {
  const { norte, sul, meia } = PLAQUINHA
  peca(c, cena, caixa((x - meia) * k, norte * k, (x + meia) * k, sul * k, 0.6 * k), LATAO, semente, { bisel: 0.5 * k, tom: TOM_DO_LATAO, metal: 0.55, projeta: { dist: 0.5 * k, forca: 0.3 } })
  for (const lado of [-1, 1]) peca(c, cena, elipse((x + lado * (meia - 1.1)) * k, ((norte + sul) / 2) * k, 0.5 * k, 0.5 * k), LATAO, semente + 1 + lado, { bisel: 0.35 * k, tom: TOM_DO_LATAO * 0.82 })
  let riscos: Forma | null = null
  for (let i = 0; i < numero; i += 1) {
    const rx = x + (i - (numero - 1) / 2) * 1.2
    const risco = caixa((rx - 0.28) * k, (norte + 0.9) * k, (rx + 0.28) * k, (sul - 0.9) * k)
    riscos = riscos === null ? risco : uniao(riscos, risco)
  }
  if (riscos !== null) cena.partes.push(c.peca(riscos, RISCO, { bisel: 0, contorno: 0, alfa: 0.7, semente: semente + 3 }))
}

/**
 * Uma alavanca na fenda: o fundo escuro da fenda, o colar no meio dela e o cabo que vem na direção de quem olha, mais
 * largo perto da bola (mais perto do olho), levantado (`sentido` -1) ou abaixado (1).
 */
function alavanca(c: ContextoDoMovel, cena: Cena, k: number, x: number, sentido: -1 | 1, semente: number): void {
  cena.partes.push(c.peca(capsula(x * k, ALTO_DA_FENDA * k, x * k, PE_DA_FENDA * k, 1.7 * k), FUNDO_DA_FENDA, { tabua: 0, bisel: 0, contorno: 0.2, recesso: { k: 0.8 * k, forca: 0.3 }, semente }))
  const [bx, by] = [(x + 0.5) * k, (MEIO_DA_FENDA + sentido * COMPRIMENTO_DO_CABO) * k]
  const y0 = MEIO_DA_FENDA * k
  const cabo = poligono([[(x - 1) * k, y0], [(x + 1) * k, y0], [bx + 1.5 * k, by], [bx - 1.5 * k, by]])
  const bola = elipse(bx, by, RAIO_DA_BOLA * k, RAIO_DA_BOLA * k)
  sombraNaParede(c, cena, uniao(cabo, bola), [SOMBRA_DO_CABO[0] * k, SOMBRA_DO_CABO[1] * k], FORCA_DA_SOMBRA * 0.85, 1 * k, semente + 1)
  peca(c, cena, elipse(x * k, y0, 2.4 * k, 2.4 * k), c.m.alavancas, semente + 2, { bisel: 0.9 * k, tom: 0.9, metal: 0.5, projeta: { dist: 0.5 * k, forca: 0.3 } })
  peca(c, cena, cabo, c.m.alavancas, semente + 3, { bisel: 0.8 * k, tom: sentido < 0 ? 1.02 : 0.92, metal: 0.55, textura: texFerroGasto(0.02, Math.min(y0, by), Math.max(y0, by)), projeta: { dist: 0.9 * k, forca: 0.32 } })
  peca(c, cena, bola, c.m.alavancas, semente + 4, { bisel: RAIO_DA_BOLA * 0.8 * k, tom: 0.86, metal: 0.62, projeta: { dist: 1.1 * k, forca: 0.36, suave: 0.6 * k } })
  const brilho = menos(elipse(bx - 1 * k, by - 1.1 * k, 1.3 * k, 0.95 * k), elipse(bx + 1.7 * k, by + 1.7 * k, RAIO_DA_BOLA * k, RAIO_DA_BOLA * k))
  peca(c, cena, brilho, c.m.alavancas, semente + 5, { bisel: 0, contorno: 0, tom: 1.5, metal: 0.3, alfa: 0.35, suave: 0.5 * k })
}

/** O painel inteiro (sem versões). */
export const montarPainelDeAlavancas: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  cena.corDoPiso = ESCURO_DO_FERRO
  chapa(c, cena, k)
  for (const [i, [x, sentido]] of ALAVANCAS.entries()) {
    plaquinha(c, cena, k, x, i + 1, 52100 + i * 10)
    alavanca(c, cena, k, x, sentido, 52200 + i * 10)
  }
}
