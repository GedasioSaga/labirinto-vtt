/** O formato da ficha de cada peça vista de cima e os três jeitos de ela andar no Traço. Quem usa importa de `../tabela.ts`. */
import type { SombraDoCarimbo, TracoDoCarimbo } from '../../../lib/carimbos'

export interface PecaVistaDeCima {
  readonly nome: string
  readonly casas: number
  readonly altura: number
  readonly sombra: SombraDoCarimbo
  /** Como ela anda no Traço; ausente = o passo comum. */
  readonly traco?: TracoDoCarimbo
  /**
   * Encosta em algo (a parede no alto, a água embaixo, o meio da árvore): nasce sempre no giro 0, e quem gira é o mestre.
   * Ausente = o giro é sorteado no clique.
   */
  readonly ladoCerto?: true
  /** O que está quente no desenho acende e pulsa por cima dele (`brasaDaArte`, em `carimbos/arte.ts`). */
  readonly brasa?: true
}

export interface FamiliaVistaDeCima {
  /** O nome curto, o do azulejo do painel. O nome inteiro é o de cada peça. */
  readonly nome: string
  readonly grupo: GrupoVistoDeCima
  /**
   * A vez dela no desenho e no clique, quando a altura não basta para dizer: `mancha` é do próprio chão, e a folha cai em
   * cima; `plato` tem altura, mas os outros ficam em cima dele; `copa` cobre todos, e o que está no `ar` (a luz que entra, a
   * sombra da nuvem) passa por cima até da copa. Ver `regras/carimbosDeCima.ts`.
   */
  readonly andar?: 'mancha' | 'plato' | 'copa' | 'ar'
  /** Toda de borrão, sem nada miúdo nem quina (o claro de sol): a imagem guarda metade dos texels, em um quarto do tempo. */
  readonly macia?: true
  /** Já tem outra no lugar: segue desenhando o mapa que a usa, e não aparece mais na lista nem na busca. */
  readonly antiga?: true
  readonly busca: string
  readonly pecas: Readonly<Record<string, PecaVistaDeCima>>
}

export type GrupoVistoDeCima = 'copas' | 'moitas' | 'capim' | 'folhas' | 'trepadeiras' | 'pedras' | 'neve' | 'agua' | 'cristais' | 'chao' | 'achados' | 'luz'

/** A peça que vira linha no Traço: uma emenda na outra e segue o rumo da mão. */
export const FITA: TracoDoCarimbo = { espaco: 0.8, emenda: true, rumo: true, preferido: true }
/** A mesma emenda, na peça que também se põe sozinha: escolhê-la não liga o Traço. */
export const FITA_LARGA: TracoDoCarimbo = { espaco: 0.8, emenda: true, rumo: true, preferido: false }
/** A linha fina que segue a mão no ângulo dela, com os desenhos trocando e um tufo em cada quina: o cordão de hera. */
const cordao = (quina: string): TracoDoCarimbo => ({ ...FITA, fio: { meia: 0.39, naCurva: 0.5, desenhos: 4, quina } })
export const CORDAO = cordao('hera-em-cordao-quina')
export const CORDAO_TRES_PONTAS = cordao('hera-em-cordao-quina-tres-pontas')
export const CORDAO_SECO = cordao('hera-em-cordao-quina-seca')
/** O veio de lava: ponta com ponta, e um nó em cada quina. O largo também se põe sozinho. */
export const VEIO: TracoDoCarimbo = { ...cordao('veio-de-lava-no'), espaco: 0.77 }
export const VEIO_LARGO: TracoDoCarimbo = { ...VEIO, preferido: false }
/** Uma atrás da outra, com vão entre elas e no rumo da mão: a folha que desce a corrente. */
export const FILA: TracoDoCarimbo = { espaco: 1.2, rumo: true }
