/**
 * QUE CHÃO DEVIA ESTAR EM CADA QUARTO TAPADO (23/12/2026, item 27): cada um responde pelo chão conhecido mais perto DELE,
 * andando por dentro do segredo e sem atravessar parede. Com um chão só para o mapa todo, o segredo na tábua era tapado com
 * a pedra do salão ao lado, e o quadrado de piso errado dizia onde ele estava. Pura.
 */
import type { AparenciaDosQuartos } from './aparencia'
import type { GradeDeQuartos } from './quartosDeCasa'

export interface Chao {
  readonly r: number
  readonly g: number
  readonly b: number
  /** Até quanto a cor pode fugir da do meio, e o tom variar dentro do quarto, e ainda ser este chão. */
  readonly tetoDaCor: number
  readonly tetoDaAspereza: number
  /** Até quanto ele pode diferir do quarto encostado: mais que isto é a beira de um móvel. */
  readonly tetoDoSalto: number
}

/** O que se sabe de cada quarto, em máscaras de 0 e 1. */
export interface QuartosEmVolta {
  /** O desenho dele contaria um segredo. */
  readonly tapados: Uint8Array
  /** Conhecido e longe de todo segredo. */
  readonly emprestam: Uint8Array
  /** Com parede em cima ou encostada. */
  readonly paredes: Uint8Array
}

/** Até quantos quartos em volta se olha para dizer como é um chão. */
const JANELA = 4
/** A diferença de cor, de 0 a 441 (do preto ao branco), que passa por igual em qualquer chão. */
const COR_PARECIDA = 22
const ASPEREZA_LIVRE = 3
const SALTO_LIVRE = 45
/** O desenho que se repete (o risco do ladrilho, a marca da casa) é do chão: o teto fica bem acima de nove de cada dez quartos. */
const DO_CHAO = 0.9
const FOLGA_DO_TETO = 1.6
/** A mesa que caiu na janela tem muita beira: o salto comum do chão se lê mais no meio. */
const SALTO_DO_CHAO = 0.7

export const chaoLivre = ({ emprestam, paredes }: QuartosEmVolta, quarto: number): boolean => emprestam[quarto] === 1 && paredes[quarto] === 0

/** Os vizinhos de lado, dentro do mapa. */
export function vizinhosDe(quarto: number, { colunas, linhas }: GradeDeQuartos): number[] {
  const [coluna, linha] = [quarto % colunas, Math.floor(quarto / colunas)]
  return [
    ...(coluna > 0 ? [quarto - 1] : []),
    ...(coluna < colunas - 1 ? [quarto + 1] : []),
    ...(linha > 0 ? [quarto - colunas] : []),
    ...(linha < linhas - 1 ? [quarto + colunas] : []),
  ]
}

/**
 * De que quarto de chão conhecido cada quarto tapado está mais perto; -1 = de nenhum. Primeiro anda só pelo que não tem
 * parede e depois pelo resto: assim cada lado da parede fica com o piso do lado dele.
 */
function chaoMaisPerto(grade: GradeDeQuartos, quartos: QuartosEmVolta): Int32Array {
  const { tapados, emprestam, paredes } = quartos
  const origem = new Int32Array(tapados.length).fill(-1)
  const porAndar = (q: number): boolean => origem[q] === -1 && (tapados[q] === 1 || (emprestam[q] === 1 && paredes[q] === 1))
  let frente: number[] = []
  const naParede: number[] = []
  const chegar = (q: number, de: number): void => {
    if (!porAndar(q)) return
    origem[q] = de
    if (paredes[q] === 1) naParede.push(q)
    else frente.push(q)
  }
  for (let q = 0; q < origem.length; q += 1) if (chaoLivre(quartos, q)) for (const vizinho of vizinhosDe(q, grade)) chegar(vizinho, q)
  while (frente.length > 0 || naParede.length > 0) {
    if (frente.length === 0) frente = naParede.splice(0)
    const agora = frente
    frente = []
    for (const q of agora) for (const vizinho of vizinhosDe(q, grade)) chegar(vizinho, origem[q])
  }
  return origem
}

const noPonto = (valores: number[], parte: number): number => valores.sort((a, b) => a - b)[Math.min(valores.length - 1, Math.floor(valores.length * parte))]

const longeDaCor = ({ cor }: AparenciaDosQuartos, quarto: number, { r, g, b }: Pick<Chao, 'r' | 'g' | 'b'>): number =>
  Math.hypot(cor[quarto * 3] - r, cor[quarto * 3 + 1] - g, cor[quarto * 3 + 2] - b)

/** Como é o chão ligado a este quarto, na janela em volta dele. */
function descreverChao(aparencia: AparenciaDosQuartos, grade: GradeDeQuartos, quartos: QuartosEmVolta, centro: number): Chao {
  const perto = (q: number): boolean =>
    Math.abs((q % grade.colunas) - (centro % grade.colunas)) <= JANELA && Math.abs(Math.floor(q / grade.colunas) - Math.floor(centro / grade.colunas)) <= JANELA
  const janela = new Set([centro])
  for (const q of janela) for (const vizinho of vizinhosDe(q, grade)) if (chaoLivre(quartos, vizinho) && perto(vizinho)) janela.add(vizinho)
  const amostra = [...janela]
  const [r, g, b] = [0, 1, 2].map((canal) => noPonto(amostra.map((q) => aparencia.cor[q * 3 + canal]), 0.5))
  const doMeio = { r, g, b }
  return {
    ...doMeio,
    tetoDaCor: Math.max(COR_PARECIDA, noPonto(amostra.map((q) => longeDaCor(aparencia, q, doMeio)), DO_CHAO) * FOLGA_DO_TETO),
    tetoDaAspereza: Math.max(ASPEREZA_LIVRE, noPonto(amostra.map((q) => aparencia.aspereza[q]), DO_CHAO) * FOLGA_DO_TETO),
    tetoDoSalto: Math.max(SALTO_LIVRE, noPonto(amostra.map((q) => aparencia.salto[q]), SALTO_DO_CHAO) * FOLGA_DO_TETO),
  }
}

/** Diz o chão esperado em cada quarto tapado; `null` = não há chão conhecido por perto para dizer. */
export function chaoDeCadaQuarto(aparencia: AparenciaDosQuartos, grade: GradeDeQuartos, quartos: QuartosEmVolta): (quarto: number) => Chao | null {
  const origem = chaoMaisPerto(grade, quartos)
  const descritos = new Map<number, Chao>()
  return (quarto) => {
    const de = origem[quarto]
    if (de === -1) return null
    const pronto = descritos.get(de)
    if (pronto !== undefined) return pronto
    const chao = descreverChao(aparencia, grade, quartos, de)
    descritos.set(de, chao)
    return chao
  }
}

/** O quanto um quarto foge de um chão: até 1 ele passa por esse chão. */
export const estranheza = (aparencia: AparenciaDosQuartos, quarto: number, chao: Chao): number =>
  Math.max(longeDaCor(aparencia, quarto, chao) / chao.tetoDaCor, aparencia.aspereza[quarto] / chao.tetoDaAspereza, aparencia.salto[quarto] / chao.tetoDoSalto)
