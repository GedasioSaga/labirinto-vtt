import type { RegionPoint, TracoDePenhasco } from '../../types/map'
import type { Exploration } from '../exploration'

/**
 * Os tipos do relevo: o plano que o rasterizador recebe, o que o jogador já
 * conhece e a cadeia da costa. Saiu de `lib/relevo.ts` na Fase 3 do plano.
 */

/** Ponto em px de mundo. */
export interface Segmento {
  a: RegionPoint
  b: RegionPoint
}

export interface RetanguloDeMundo {
  x: number
  y: number
  largura: number
  altura: number
}

/** Tudo o que o rasterizador precisa. Só sai daqui o que as regiões recebidas desenham. */
export interface PlanoDoRelevo {
  /** Polígonos da terra (preenchidos um a um, viram a união). */
  terras: RegionPoint[][]
  /** Trechos de lado de região com terra dos dois lados: onde a fronteira escurece. */
  fronteiras: Segmento[]
  /**
   * Trechos de borda de desenho preenchido entre duas cores diferentes, com
   * terra dos dois lados (`divisasPintadas`): escurecem como a fronteira, mas
   * NÃO fecham fresta na união (desenho não é terra).
   */
  divisas: Segmento[]
  /**
   * Ids dos desenhos cuja borda deu alguma divisa: o formato deles está na
   * textura. Só a saída de um DESTES tira o relevo do palco na hora
   * (`drawRelevo`); detalhe, tinta fraca e desenho no mar não estão na textura.
   */
  divisores: string[]
  /**
   * A COSTA (beira da união com mar de um lado), em cadeias de pontos já
   * emendadas, inclusive de uma região para a vizinha (`cadeiasDaCosta`): a
   * parede do penhasco corre ao longo dela (`perfilDoPenhasco`).
   */
  costa: CadeiaDaCosta[]
  /**
   * Riscos do pincel de penhasco, na ordem (`lib/penhasco.ts`): a parede nasce
   * na costa debaixo deles. Vazio quando nenhum risco põe penhasco (só
   * borracha não desenha nada).
   */
  penhascos: readonly TracoDePenhasco[]
  /** Pedaço do mundo que a textura cobre: a terra mais a folga da sombra (e da parede do penhasco, embaixo). */
  retangulo: RetanguloDeMundo
  /** Texels por px de mundo (≤ 1, e o lado maior da textura ≤ o teto). */
  escala: number
  /** Px de mundo por px do protótipo. */
  unidade: number
  /** Tamanho do mapa em px de mundo: o degradê da luz vai do canto de cima à esquerda ao de baixo à direita dele. */
  mapa: { largura: number; altura: number }
  /**
   * Px de mundo que a classificação de `bordasDaTerra` olha para cada lado: a
   * fresta (ou costura) que ela chamou de fronteira. O rasterizador fecha essa
   * mesma fresta na união, senão a fronteira ganharia friso e sombra de costa.
   */
  folgaDaFronteira: number
  /** O que esta tela já conhece (só o jogador). Ausente: tudo (o mestre). */
  conhecido?: ConhecidoDoRelevo
  /**
   * A parede do penhasco sai por outra camada, a do estilo Desenhado
   * (`pixi/penhascoDoContinente.ts`): a textura leva só a sombra dela no mar,
   * não as faixas. Ausente: a textura pinta a parede, como sempre.
   */
  paredeNaMalha?: boolean
}

/**
 * O que o jogador já conhece: a mesma geometria da máscara do conhecido da
 * névoa (`redrawFog` em PlayerView): o que ele vê agora e o explorado.
 *
 * Por que o relevo precisa disto além da máscara: o recorte manda a região
 * INTEIRA assim que um pedaço dela é visto, e os efeitos se espalham (a sombra
 * no mar anda e borra centenas de px de mundo). A máscara só esconde o PIXEL
 * fora do conhecido; a sombra de uma costa ainda na névoa cairia no mar já
 * visto e desenharia o formato dela. Então a ORIGEM de cada efeito também é
 * cortada pelo conhecido.
 */
export interface ConhecidoDoRelevo {
  visao: readonly (readonly RegionPoint[])[]
  explorado?: Exploration
}

/** Um trecho contínuo da costa, em px de mundo. Na fechada (a ilha inteira), o último ponto liga de volta ao primeiro. */
export interface CadeiaDaCosta {
  pontos: RegionPoint[]
  fechada: boolean
}
