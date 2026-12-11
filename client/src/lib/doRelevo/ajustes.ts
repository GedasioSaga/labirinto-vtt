import type { TracoDePenhasco } from '../../types/map'
import { alturaDoTraco } from '../penhasco'
import { COR_DA_SOMBRA_RGB } from '../sombra'

/**
 * Os números do relevo (luz, sombra, divisas e a parede do penhasco), a cor da
 * parede por profundidade e a mistura de cor. Saiu de `lib/relevo.ts` na Fase
 * 3 do plano, sem mudar um número.
 */

/** Largura do protótipo aprovado, em px: os números de `AJUSTE_DO_RELEVO` são px dele. */
export const LADO_DO_PROTOTIPO = 1242

/**
 * Teto do lado da textura do relevo, em texels. Os efeitos são de baixa
 * frequência (borrões de 14 a 18 px do protótipo), então aguentam resolução
 * bem menor que a do mapa: 2048² RGBA = 16 MB de GPU, uma textura só.
 */
export const TETO_DA_TEXTURA = 2048

/** Nunca mais de 1 texel por px de mundo: além disso a textura só gasta memória. */
export const ESCALA_MAXIMA = 1

/**
 * Todos os números do relevo num lugar só. Distâncias em px do PROTÓTIPO
 * (`LADO_DO_PROTOTIPO`), convertidas pela `unidade` de cada mapa. Cor em RGB
 * e alfa à parte. Ponto de partida: os números do protótipo; o degradê e a
 * sombra da fronteira foram recalculados porque o app compõe em mistura
 * normal (o protótipo usava "luz suave" do canvas, que no Pixi custaria um
 * filtro por quadro) — ver os comentários de cada um.
 */
export const AJUSTE_DO_RELEVO = {
  // A cor da sombra única (`lib/sombra.ts`, Fase 6; era [0, 9, 20]); a força é a do rochedo, e a direção (7, 11) é a de todo o mapa.
  sombra: { cor: [COR_DA_SOMBRA_RGB[0], COR_DA_SOMBRA_RGB[1], COR_DA_SOMBRA_RGB[2]], alfa: 0.55, borrao: 18, dx: 7, dy: 11 },
  /**
   * Fronteira: uma faixa de `largura` px sobre a divisa, borrada. No protótipo
   * era a vizinha inteira borrada (meio-plano, 0,34 × 50% = 0,17 na divisa); a
   * faixa de 6 px borrada com 14 px chega a ~33% do alfa no meio, então 0,5
   * dá os mesmos ~0,17 na divisa.
   */
  oclusao: { cor: [10, 16, 12], alfa: 0.5, borrao: 14, largura: 6 },
  luz: {
    /**
     * Degradê em mistura normal. "Luz suave" a 0,55 (branco) e 0,5 (preto)
     * clareia/escurece uns 13% um tom médio; branco a 0,16 e preto a 0,2 em
     * mistura normal dão perto disso sem lavar as cores escuras.
     */
    claro: 0.16,
    escuro: 0.2,
    friso: { cor: [255, 249, 232], alfa: 0.5, borrao: 2 },
    sombraBorda: { cor: [28, 16, 6], alfa: 0.3, borrao: 3 },
    /** Quanto a terra é deslocada para achar a beira virada para a luz (e a oposta). */
    bisel: 2.5,
  },
} as const

/**
 * Quando a borda de um desenho preenchido vira DIVISA (fatia 1b). A sombra é a
 * mesma da fronteira entre regiões (`AJUSTE_DO_RELEVO.oclusao`): o que muda é
 * só quem conta.
 */
export const AJUSTE_DAS_DIVISAS = {
  /**
   * Opacidade mínima do fundo para a BORDA do desenho virar divisa. Abaixo
   * disso é tinta de anotação (o chão de baixo ainda aparece através dela): a
   * cor dela conta para o que a tela mostra, a borda não escurece. 0,5 é o
   * padrão da ferramenta, então a forma desenhada sem mexer em nada conta.
   */
  alfaMinimo: 0.5,
  /**
   * Diferença mínima de cor, em distância RGB (0 a 441), entre os dois lados da
   * borda. Dois tons quase iguais (os marrons de uma montanha, um desenho
   * repetido por cima de si mesmo) não são divisa: escurecer ali desenharia um
   * contorno que o mapa não tem.
   */
  diferencaDeCor: 14,
  /**
   * Espessura mínima do desenho (2 × área ÷ perímetro), em px do protótipo. A
   * faixa da sombra tem 6 px e borra 14: num desenho mais fino que isto ela
   * cobriria a forma inteira e viraria um borrão escuro (ou uma listra, num
   * traço fechado e fino). Na escala do protótipo, 4 px é um pontinho.
   */
  espessuraMinima: 4,
  /**
   * Tamanho mínimo do desenho (o lado maior da caixa dele), em px do protótipo.
   * Menor que isto é DETALHE (o ícone de montanha em dois tons, o oásis, uma
   * pedra), não bioma: a sombra da divisa alcança ~24 px de cada lado (faixa de
   * 6 px borrada 14) e cobriria a forma inteira, borrando o desenho. No mapa
   * real os cones têm 38 a 55 px e o menor bioma 115; a cratera (anel de 83 px)
   * continua bioma. O detalhe ainda PINTA (a cor dele conta para o vizinho), só
   * a borda dele não escurece.
   */
  tamanhoMinimo: 64,
  /**
   * Borda de desenho a menos disto do mar (px do protótipo, olhando para os
   * dois lados) é COSTA, não divisa: a costa já tem friso e sombra próprios.
   * No mapa real o balde não entra nos cantos estreitos da costa, e o pedaço
   * de borda que sobra ali, curto e rente ao mar, borrava numa bolha escura.
   */
  longeDoMar: 4,
} as const

/**
 * A PAREDE DO PENHASCO (fatia 3, `lib/penhasco.ts`): a terra debaixo dos riscos
 * repetida para baixo, uma cor por profundidade abaixo da costa. As faixas são
 * as do protótipo "Diorama vivo" (lábio iluminado, terra, veio escuro, terra
 * clara, terra, base molhada); o pé escurecendo até a água vem do "Relevo
 * sutil". Distâncias em px do protótipo, cores em RGB.
 */
export const AJUSTE_DO_PENHASCO = {
  /** Altura da parede abaixo da costa. */
  altura: 18,
  /** De cima para baixo: [até que profundidade, cor]. A última vai até o pé. */
  faixas: [
    [2.2, [224, 192, 136]],
    [6, [188, 144, 92]],
    [7.6, [146, 104, 64]],
    [11.8, [198, 154, 102]],
    [14.6, [158, 114, 72]],
    [18, [112, 78, 50]],
  ],
  /**
   * Meia largura da passagem de uma faixa para a seguinte. Sem ela a troca é um
   * degrau seco de um texel, e a faixa fina (o veio tem 1,6 px) leria como
   * listra desenhada, o que o estilo do usuário não quer.
   */
  transicao: 0.6,
  /** Quanto a parede escurece do lábio ao pé: o pé está molhado. */
  escurecePe: 0.2,
  /**
   * Quanto, além do conhecido do jogador, a costa ainda conta como vista para
   * a parede nascer (`perfilDoPenhasco`): de dentro do mar ele conhece a água
   * até a beira, e a parede sai da terra logo acima dela.
   */
  alcanceDoConhecido: 2,
  /**
   * ALTURA POR RISCO (pedido de 10/10/2026): a parede de cada risco é a
   * `altura` acima vezes o fator da altura dele, e as faixas esticam na mesma
   * proporção (`corDaParede`), então lábio, veio e base molhada continuam lá.
   * O Médio é 1: o meio da parede do mapa de antes da altura abre igual (as
   * pontas abertas ganharam a rampa, `rampa`). O Baixo ainda passa do
   * dobro do lábio e lê como rochedo; o Alto (36 px do protótipo, ~6 células
   * no mapa real) fica abaixo do tamanho de uma ilha pequena.
   */
  fator: { baixo: 0.5, medio: 1, alto: 2 },
  /**
   * A RAMPA (pedido de 15/10/2026): px de costa, medidos NA HORIZONTAL, por px
   * de altura que a parede sobe ou desce (`perfilDoPenhasco`). Vale na emenda
   * entre duas alturas (o lado mais baixo fica inteiro, o mais alto desce até
   * ele) e na ponta aberta (a praia segue sem penhasco: a parede desce a 0
   * DENTRO do risco). Na horizontal porque a parede desce em pé: numa costa
   * íngreme a rampa medida ao longo dela ficaria espremida em poucas colunas.
   * 2 (a "média" que o usuário escolheu): Grande↔Médio e Médio→0 em ~6 células
   * do mapa real, Pequeno→0 em ~3, Grande→0 em ~12.
   */
  rampa: 2,
} as const

/** Altura da parede do risco, em px do protótipo (ausente = Médio). */
export function alturaDaParede(traco: Pick<TracoDePenhasco, 'altura'>): number {
  return AJUSTE_DO_PENHASCO.altura * AJUSTE_DO_PENHASCO.fator[alturaDoTraco(traco)]
}

/**
 * A cor da parede do penhasco a `profundidade` px do protótipo abaixo da
 * costa: a faixa daquela altura, misturada com a vizinha perto da divisa, e
 * mais escura quanto mais perto da água. Numa parede de outra `altura`
 * (`alturaDaParede`), as faixas esticam na proporção: a profundidade vira a da
 * parede Média de mesma fração.
 */
export function corDaParede(profundidade: number, alturaDaParede: number = AJUSTE_DO_PENHASCO.altura): [number, number, number] {
  const { faixas, transicao, escurecePe, altura } = AJUSTE_DO_PENHASCO
  // Na Média a conta é a de sempre (sem multiplicar), para a cor não mudar nem no arredondamento.
  if (alturaDaParede !== altura) return corDaParede((profundidade * altura) / alturaDaParede)
  let indice = faixas.findIndex(([ate]) => profundidade < ate)
  if (indice < 0) indice = faixas.length - 1
  let cor: Rgb = faixas[indice][1]
  const ate = faixas[indice][0]
  const de = indice === 0 ? -Infinity : faixas[indice - 1][0]
  // Perto da divisa de baixo, puxa para a próxima; perto da de cima, para a anterior.
  if (indice < faixas.length - 1 && ate - profundidade < transicao) {
    cor = misturar(cor, faixas[indice + 1][1], suave((transicao - (ate - profundidade)) / (2 * transicao)))
  } else if (indice > 0 && profundidade - de < transicao) {
    cor = misturar(cor, faixas[indice - 1][1], suave((transicao - (profundidade - de)) / (2 * transicao)))
  }
  const luz = 1 - escurecePe * Math.min(1, Math.max(0, profundidade / altura))
  return [Math.round(cor[0] * luz), Math.round(cor[1] * luz), Math.round(cor[2] * luz)]
}

/** Curva suave de 0 a 1 (`smoothstep`). */
export function suave(t: number): number {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}

export type Rgb = readonly [number, number, number]

/** Tinta `por` sobre `base` com opacidade `alfa` (mistura normal, como o Pixi pinta). */
export function misturar(base: Rgb, por: Rgb, alfa: number): Rgb {
  return [base[0] + (por[0] - base[0]) * alfa, base[1] + (por[1] - base[1]) * alfa, base[2] + (por[2] - base[2]) * alfa]
}
