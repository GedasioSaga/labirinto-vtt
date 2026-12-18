import type { LadoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import type { TipoMobilia } from '../../lib/mobilia/tipos'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { BANHEIRO, COZINHA, QUARTO, SALA_DE_ESTAR } from './modelos/casa'
import { DEPOSITO, LOJA, TAVERNA } from './modelos/comercio'
import { CELA, DELEGACIA } from './modelos/misterio'
import { ESCRITORIO, FERRARIA, TEMPLO } from './modelos/trabalho'

/**
 * O MODELO DE INTERIOR (Cidade viva, parte 4, decisões 4 e 5): o modelo é dado, a colocação é regra. Um modelo é uma
 * lista de peças; cada peça diz o papel, onde fica, quantas, se é obrigatória e os candidatos do catálogo por época e
 * padrão. Quem põe as peças na sala, com uma semente, é o arranjo (`arranjo.ts`). O modelo não vai ao arquivo do mapa
 * nem à rede: os móveis postos viram `Prop` com `mobilia`, como os postos à mão.
 */

/** A época de um modelo ou de um candidato: a da cena, ou `ambas` (serve nas duas; a etiqueta da parte 3). */
export type EpocaDoModelo = Epoca | 'ambas'

/**
 * Para que a peça serve no cômodo. `mesaComCadeiras` põe a mesa e as cadeiras em volta (`conjunto.ts`); `enfeite`
 * (tapete, quadro, vaso) sai quando a opção Enfeites está desligada.
 */
export type PapelDaPeca =
  | 'cama'
  | 'armario'
  | 'estante'
  | 'guarda'
  | 'mesaComCadeiras'
  | 'assento'
  | 'balcao'
  | 'bancada'
  | 'fogo'
  | 'altar'
  | 'banheiro'
  | 'enfeite'

/**
 * Onde a peça fica no cômodo.
 * - `parede`: as costas encostadas numa parede (`costas` é o lado da peça, sem giro, que encosta; ausente = `norte`, o
 *   fundo do desenho). `canto`: encostada em duas paredes. `meio`: longe das paredes. `fileira`: em fileiras viradas
 *   para a peça principal, com o corredor do meio livre (os bancos do templo).
 *   A `porta` é a preferência: `longe` (o balcão da taverna, o altar no fundo), `perto` (o balcão da loja); ausente =
 *   tanto faz.
 * - `junto`: ao lado de outra peça do modelo (`de` é o `id` dela): o criado-mudo da cama, os barris atrás do balcão.
 *   O `lado` é o da outra peça, sem giro (ausente = qualquer um).
 */
export type OndeFica =
  | {
      readonly em: 'parede' | 'canto' | 'meio' | 'fileira'
      readonly porta?: 'longe' | 'perto'
      readonly costas?: LadoDoObjeto
      /**
       * Na parede oposta: à da porta (`porta`) ou à parede de outra peça do modelo (o `id` dela), e de frente para ela
       * (a pia diante do fogão, a lareira diante da cama, a estante diante do sofá). É preferência, não obrigação.
       */
      readonly oposta?: string
    }
  /**
   * Frente a frente com outra peça (`de`): na frente dela, a `folga` casas (ausente = 1), virada para ela e no eixo
   * dela (o sofá diante da lareira, a poltrona diante do fogo, a família diante do caixão).
   */
  | { readonly em: 'defronte'; readonly de: string; readonly folga?: number }
  | {
      readonly em: 'junto'
      readonly de: string
      readonly lado?: LadoDoObjeto
      /** Um de cada lado da outra (os dois criados-mudos da cama): leste e oeste dela, o lado vazio primeiro. */
      readonly cadaLado?: boolean
    }

/**
 * Quantas peças entram por cômodo: `min` sempre (se couberem), mais uma a cada `porCasas` casas de chão do cômodo, até
 * `max`. Ausente `porCasas` = só o `min`. A quantidade da escolha (Pouca, Média, Cheia) e o padrão escalam por cima.
 */
export interface QuantasDaPeca {
  readonly min: number
  readonly max: number
  readonly porCasas?: number
}

/**
 * Um tipo do catálogo que serve à peça. `epoca` ausente = `ambas`; `padroes` ausente = os três. O arranjo escolhe o
 * candidato da época e do padrão pedidos; falta o da época, vale o `ambas`; falta tudo, a peça sai e entra em
 * `faltou`.
 */
export interface CandidatoDaPeca {
  readonly tipo: TipoMobilia
  readonly epoca?: EpocaDoModelo
  readonly padroes?: readonly PadraoDaZona[]
}

/** As cadeiras em volta da mesa (só do papel `mesaComCadeiras`): de `min` a `max`, pelo tamanho da mesa e o espaço. */
export interface CadeirasDaMesa {
  readonly candidatos: readonly CandidatoDaPeca[]
  readonly min: number
  readonly max: number
}

/** Uma peça do modelo. */
export interface PecaDoModelo {
  /** O nome da peça dentro do modelo, único nele: o `junto` e o `faltou` falam por ele. */
  readonly id: string
  readonly papel: PapelDaPeca
  readonly onde: OndeFica
  readonly quantas: QuantasDaPeca
  /** Obrigatória entra primeiro (das maiores para as menores); a que não couber vai ao `faltou`. */
  readonly obrigatoria: boolean
  /** Os padrões em que a peça entra; ausente = os três. Fora deles ela não entra e não conta como falta. */
  readonly padroes?: readonly PadraoDaZona[]
  readonly candidatos: readonly CandidatoDaPeca[]
  /** Só do papel `mesaComCadeiras`. */
  readonly cadeiras?: CadeirasDaMesa
  /**
   * Os candidatos na ordem do modelo, sem sorteio: o primeiro da época (ou `ambas`) que cabe. Para quando um é o certo e
   * o outro só tapa buraco (o banco de capela antes do banco corrido; o balcão de taverna antes do de loja).
   */
  readonly ordem?: boolean
}

/** Um tamanho de sala em casas, um lado e o outro (a sala vale girada também). */
export type TamanhoEmCasas = readonly [number, number]

/**
 * Uma variante do modelo (a pesquisa de 17-18/12, `docs/planos/cidade-viva/variacoes/`): um arranjo com conceito
 * próprio (a taverna de porto, a estalagem de fogo central). O arranjo escolhe a variante pela semente, entre as que
 * servem à época, ao padrão e ao tamanho da sala (`variantes.ts`).
 */
export interface VarianteDoInterior {
  readonly id: string
  /** O código da pesquisa (Q1, T1, R2...). */
  readonly codigo: string
  readonly nome: string
  readonly epoca: EpocaDoModelo
  /** Os padrões em que a variante serve; ausente = os três. */
  readonly padroes?: readonly PadraoDaZona[]
  /** A menor sala em que a principal e as obrigatórias cabem, e a sala em que ela fica melhor. */
  readonly minimo: TamanhoEmCasas
  readonly ideal: TamanhoEmCasas
  readonly principal: string
  readonly pecas: readonly PecaDoModelo[]
  /** O meio vazio: nenhuma peça que barra pisa casa a esta folga da parede ou mais (a nave da capela sem bancos). */
  readonly meioLivre?: number
}

/** Um modelo de interior pronto (Quarto, Taverna, Templo...). */
export interface ModeloDeInterior {
  readonly id: string
  readonly nome: string
  /** O nome quando a época é a moderna e ele muda (a Taverna vira Bar; o Templo, Capela). */
  readonly nomeNoModerno?: string
  /** `medieval` só serve à cena medieval; `ambas`, às duas (a Ferraria vira Oficina no moderno, pela variante F6). */
  readonly epoca: EpocaDoModelo
  /** O `id` da peça que diz o que o cômodo é (a cama, o balcão, a bigorna, o altar): sai ou é nomeada em `faltou`. */
  readonly principal: string
  readonly pecas: readonly PecaDoModelo[]
  /** O `id` do modelo das sub-salas, quando o modelo tem um (a cela da delegacia, o quarto da estalagem). */
  readonly subSala?: string
  /** As variantes da pesquisa (`modelos/variantes/`). As `pecas` e a `principal` daqui são a variante de base. */
  readonly variantes?: readonly VarianteDoInterior[]
}

/** Os 12 modelos da primeira leva (I2), na ordem dos cartões. Os dados moram em `modelos/`. */
export const MODELOS_DE_INTERIOR: readonly ModeloDeInterior[] = [
  QUARTO,
  SALA_DE_ESTAR,
  COZINHA,
  BANHEIRO,
  TAVERNA,
  LOJA,
  FERRARIA,
  ESCRITORIO,
  DELEGACIA,
  CELA,
  TEMPLO,
  DEPOSITO,
]

/** O modelo pelo `id`, ou `undefined`. */
export function modeloDeInterior(id: string): ModeloDeInterior | undefined {
  return MODELOS_DE_INTERIOR.find((m) => m.id === id)
}

/** O nome do modelo na época (a Taverna vira Bar no moderno). */
export function nomeDoModelo(modelo: ModeloDeInterior, epoca: Epoca): string {
  return epoca === 'moderno' && modelo.nomeNoModerno !== undefined ? modelo.nomeNoModerno : modelo.nome
}
