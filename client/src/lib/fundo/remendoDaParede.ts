/**
 * O REMENDO DE PAREDE (23/12/2026, item 27): em cima da porta secreta que a imagem desenha vai um trecho liso da mesma parede,
 * trazido ao longo dela: a pedra continua na linha, e o piso de cada lado continua do lado dele. As faixas vêm de
 * `paredesTapadas.ts`; aqui se escolhe, pela imagem, o trecho que melhor continua o que está em volta. Pura.
 */
import type { AparenciaDosQuartos } from './aparencia'
import { type Chao, descreverOMaisComum, estranheza, type QuartosEmVolta } from './chaoEmVolta'
import { type FaixaDaParede, FOLGA, type LadoDaFaixa, type ParedesTapadas, type QuartoNaFaixa } from './paredesTapadas'
import { type BuscaDoPasso, diferenca, fonteLivre, type Passo, pxDosQuartos, quartosEmVolta } from './passoDoRemendo'
import { type GradeDeQuartos, QUARTOS_POR_CASA } from './quartosDeCasa'

export interface PedidoDeParede {
  readonly grade: GradeDeQuartos
  readonly aparencia: AparenciaDosQuartos
  readonly quartos: QuartosEmVolta
  /** 1 = tem segredo ou teto fechado: não se copia daqui nem para tapar uma porta. */
  readonly proibidos: Uint8Array
  readonly tapadas: ParedesTapadas
  /** Os quartos por tapar agora. */
  readonly alvos: readonly number[]
}

/** Até onde se procura, em quartos. */
const ALCANCE = 12 * QUARTOS_POR_CASA
const PX_EM_VOLTA = 220
/** Com menos quartos que isto não dá para dizer como a parede é. */
const AMOSTRA_MINIMA = 4
/** A parte da parede que diz como ela é: o que está encostado nela fica de fora da conta. */
const PARTE_LISA = 0.65
/**
 * O que pesa na escolha, na medida da diferença de cor (0 a 255). `estranho`: a tocha, o barril ou o quadro encostado na
 * parede, que copiado apareceria duas vezes. `desconhecido`: a parede que ela ainda não viu só serve quando não há outra; é
 * parede lisa sem segredo, e a alternativa seria um buraco no lugar exato da porta.
 */
const PESO = { semTapar: 90, desconhecido: 60, estranho: 25, outroComodo: 8, foraDaGrade: 1.5, longe: 0.04 }
const ESTRANHO_DEMAIS = 3

/** A que distância da parede este quarto está, em meios quartos: os da mesma fileira mostram a mesma parte dela. */
const fileiraDe = ({ longe }: QuartoNaFaixa): number => Math.round(longe * QUARTOS_POR_CASA * 2)

/** Como cada fileira da parede costuma ser, pelo que ela já conhece. */
function comoSaoAsFileiras(lado: LadoDaFaixa, { aparencia, quartos }: PedidoDeParede): Map<number, Chao> {
  const amostras = new Map<number, number[]>()
  for (const liso of lado.lisos) {
    if (quartos.emprestam[liso.quarto] === 0) continue
    const fileira = fileiraDe(liso)
    amostras.set(fileira, [...(amostras.get(fileira) ?? []), liso.quarto])
  }
  return new Map([...amostras].filter(([, amostra]) => amostra.length >= AMOSTRA_MINIMA).map(([fileira, amostra]) => [fileira, descreverOMaisComum(aparencia, amostra, PARTE_LISA, () => true)]))
}

interface PorTapar extends QuartoNaFaixa, Pick<LadoDaFaixa, 'livres' | 'comodo'> {
  readonly comoE: Chao | undefined
}

/**
 * O trecho que melhor tapa estes quartos e continua o que está em volta deles; `null` = nenhum tapa quarto algum. Os dois lados
 * da parede concorrem juntos, para a mesma pedra não sair cortada ao meio na linha dela.
 */
function melhorTrecho({ ux, uy }: FaixaDaParede['rumo'], porTapar: readonly PorTapar[], pedido: PedidoDeParede): { readonly passo: Passo; readonly tapa: readonly PorTapar[] } | null {
  const { grade, aparencia, quartos, proibidos, tapadas } = pedido
  const conhecido = (quarto: number): boolean => quartos.emprestam[quarto] === 1
  const busca: BuscaDoPasso = {
    grade,
    aparencia,
    bloco: porTapar.map(({ quarto }) => quarto),
    livre: (quarto) => conhecido(quarto) && (quartos.paredes[quarto] === 0 || tapadas.lisos[quarto] === 1),
    chaoDe: () => null,
  }
  const px = pxDosQuartos(quartosEmVolta(busca), PX_EM_VOLTA, grade, aparencia.copia)
  const pxPorQuarto = grade.lado * aparencia.copia.escala

  let melhor: { passo: Passo; tapa: readonly PorTapar[]; nota: number } | null = null
  for (let andado = -ALCANCE; andado <= ALCANCE; andado += 1 / pxPorQuarto) {
    const s = andado / QUARTOS_POR_CASA
    const passo = { dx: andado * ux, dy: andado * uy }
    const tapa = porTapar.filter(
      ({ quarto, de, ate, livres }) => livres.some(([comeco, fim]) => de + s >= comeco - FOLGA && ate + s <= fim + FOLGA) && fonteLivre(quarto, passo, grade, (fonte) => proibidos[fonte] === 0),
    )
    if (tapa.length === 0) continue
    const semVer = tapa.filter(({ quarto }) => !fonteLivre(quarto, passo, grade, conhecido)).length
    const aFonte = Math.round(passo.dy) * grade.colunas + Math.round(passo.dx)
    const estranhos = tapa.map(({ quarto, comoE }) => (comoE === undefined ? 0 : estranheza(aparencia, quarto + aFonte, comoE)))
    const daqui = tapa.every(({ de, ate, comodo }) => de + s >= comodo[0] - FOLGA && ate + s <= comodo[1] + FOLGA)
    const emCasas = Math.abs(passo.dx - Math.round(passo.dx / QUARTOS_POR_CASA) * QUARTOS_POR_CASA) + Math.abs(passo.dy - Math.round(passo.dy / QUARTOS_POR_CASA) * QUARTOS_POR_CASA) < 1 / pxPorQuarto
    const doTrecho =
      PESO.semTapar * (1 - tapa.length / porTapar.length) +
      (PESO.desconhecido * semVer) / tapa.length +
      PESO.estranho * Math.min(ESTRANHO_DEMAIS, Math.max(0, Math.max(...estranhos) - 1)) +
      (daqui ? 0 : PESO.outroComodo) +
      PESO.longe * Math.abs(andado) +
      (emCasas ? 0 : PESO.foraDaGrade)
    if (melhor !== null && doTrecho >= melhor.nota) continue
    const nota = doTrecho + diferenca(px, Math.round(passo.dx * pxPorQuarto), Math.round(passo.dy * pxPorQuarto), busca)
    if (melhor === null || nota < melhor.nota) melhor = { passo, tapa, nota }
  }
  return melhor
}

/**
 * De onde vem o desenho de cada quarto das faixas que ela vê agora. A faixa sai inteira de uma vez, também o que ela ainda não
 * viu: o resto dela chega depois com o mesmo trecho.
 */
export function remendosDeParede(pedido: PedidoDeParede, jaTapados: ReadonlyMap<number, Passo>): Map<number, Passo> {
  const alvos = new Set(pedido.alvos)
  const escolhidos = new Map<number, Passo>()
  for (const { rumo, lados } of pedido.tapadas.faixas) {
    if (!lados.some(({ quartos }) => quartos.some(({ quarto }) => alvos.has(quarto)))) continue
    let faltam = lados.flatMap((lado): PorTapar[] => {
      const fileiras = comoSaoAsFileiras(lado, pedido)
      return lado.quartos
        .filter(({ quarto }) => !jaTapados.has(quarto) && !escolhidos.has(quarto))
        .map((alvo) => ({ ...alvo, livres: lado.livres, comodo: lado.comodo, comoE: fileiras.get(fileiraDe(alvo)) }))
    })
    // A faixa que não cabe num trecho só ganha outros, até acabar.
    while (faltam.length > 0) {
      const achado = melhorTrecho(rumo, faltam, pedido)
      if (achado === null) break
      for (const { quarto } of achado.tapa) escolhidos.set(quarto, achado.passo)
      faltam = faltam.filter(({ quarto }) => !escolhidos.has(quarto))
    }
  }
  return escolhidos
}
