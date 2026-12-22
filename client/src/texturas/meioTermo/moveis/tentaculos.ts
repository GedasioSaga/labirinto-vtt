/**
 * TENTÁCULOS (22/12/2026, família "Tentáculos e mar bravo" do item 16 do goal): o braço do monstro do mar que sai da água
 * para agarrar o navio, a ponte ou a ficha. Vai no mar, no porto, no esgoto alagado e, na versão do piso, na masmorra.
 *
 * COMO LÊ DE LONGE (25%): uma massa vermelho-tijolo que afina e se enrola, com a fila de pintas claras por dentro da volta.
 * As ventosas é que dizem "tentáculo"; sem elas a mesma curva lia como cobra. Por isso elas são poucas, grandes, e passam
 * um pouco da silhueta.
 *
 * COMO É FEITO: um corpo roliço ao longo de uma curva (`apoioDosTentaculos.ts`), que torce nas voltas e mostra o lado de
 * baixo. O pé some num anel de espuma, com a água turva que o braço traz junto: a peça pousa no mar, no rio ou no convés.
 *
 * A curva acompanha a pegada; a grossura cresce com o menor lado, para o braço nunca ficar achatado. Esticada para o alto,
 * a peça é a mesma, girada um quarto de volta.
 *
 * As outras versões (em S, em laço, o nó de oito, a ponta na água e a ponta no piso) estão em
 * `versoes/tentaculosVersoes.ts`. Material: `pele`.
 */
import type { Caixa, Ponto } from './formas'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caminhoComPonta, novoBraco, peleDe, porBocaNaAgua, porBraco } from './apoioDosTentaculos'

/** A altura das voltas, em casas: a sombra e a ficha da peça usam esta. */
export const ALTURA_DOS_TENTACULOS = 0.8
/** A pegada em que os números foram desenhados (px): 5 x 3 casas. */
const LARGO = 280
const ALTO = 168

export interface PegadaDoTentaculo {
  /** Quanto a grossura cresce. */
  readonly k: number
  /** Leva um ponto do desenho para a pegada. */
  readonly em: (x: number, y: number) => Ponto
  readonly limite: Caixa
}

/** Deitada ou em pé, a pegada recebe o mesmo desenho. */
export function naPegada(c: ContextoDoMovel): PegadaDoTentaculo {
  const emPe = c.h > c.w
  const [ex, ey] = emPe ? [c.h / LARGO, c.w / ALTO] : [c.w / LARGO, c.h / ALTO]
  return {
    k: Math.min(ex, ey),
    em: (x, y) => (emPe ? [-y * ey, x * ex] : [x * ex, y * ey]),
    limite: [-c.hw, -c.hh, c.hw, c.hh],
  }
}

/** A grossura que afina do pé à ponta: `pe` e `ponta` em px, e o quanto ela segura a grossura no começo. */
export const afinando = (pe: number, ponta: number, segura = 0.92): ((t: number) => number) => (t) => ponta + (pe - ponta) * Math.pow(Math.max(0, 1 - t), segura)

/** Em C: sai da água no alto à direita, dá a volta pela esquerda e fecha a ponta por dentro, como quem abraça. */
export const montarTentaculos: MontarMovel = (c, cena) => {
  const { k, em, limite } = naPegada(c)
  const pele = peleDe(c.m.pele)
  const pontos = [em(94, -34), em(56, -51), em(6, -57), em(-48, -52), em(-94, -30), em(-112, 8), em(-92, 44), em(-46, 63), em(8, 64), em(52, 54), em(80, 34)]
  const braco = novoBraco({ pontos: caminhoComPonta(pontos, -1, 1.15, 25 * k, 8 * k), grossura: afinando(27 * k, 2.6 * k), sem: 31 })
  const [x, y] = pontos[0]
  porBocaNaAgua(c, cena, x, y, 27 * k, k, limite, 410)
  porBraco(c, cena, braco, pele, { saida: 'agua', alto: ALTURA_DOS_TENTACULOS * c.g * k })
  cena.corDoPiso = pele.fundo
}
