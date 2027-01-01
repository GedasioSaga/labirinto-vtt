/**
 * O ESTILO DAS CASAS (P46): "Branca e azul" veste a cidade de qualquer tipo com cal, cúpulas e terraços. A casa continua a mesma
 * tupla: a forma e a altura saem do lugar dela (`regras/cidade/estilo.ts`), e trocar de estilo não move nada.
 */
import type { ImperioVisto } from './imperio'
import type { TerrenoVisto } from './terrenoDaCidade'

export type ParedeBranca = 'branca' | 'creme' | 'areia'
/** Um dos três prontos, ou a cor que o mestre escolheu, em `#rrggbb`. */
export type CorDoDetalhe = 'azul' | 'agua' | 'terracota' | `#${string}`
export type PierDoEstilo = 'pedra' | 'madeira'

/** O que se vê do estilo em qualquer lugar da cidade. É só isto que a mesa recebe. */
export interface TintasDoEstilo {
  readonly parede: ParedeBranca
  readonly cor: CorDoDetalhe
  readonly pier: PierDoEstilo
}

/** De `cupulas` a `palmeiras`, de 0 a 1. */
export interface EstiloBranco extends TintasDoEstilo {
  readonly cupulas: number
  readonly cones: number
  readonly abobadas: number
  readonly terracos: number
  readonly flores: number
  readonly palmeiras: number
  /** A torre do sino num canto da praça. */
  readonly sino: boolean
}

/**
 * `[id, x, y, tamanho]`, em casas da grade da cidade. O tamanho 1 é o do protótipo: 13 casas de pá. O que o mestre mexeu leva mais dois: o
 * `rumo`, para que lado as pás olham, em radianos (0 = para baixo na tela), e as marcas dele (`MARCAS_DO_MOINHO`, em `regras/cidade/estilo.ts`).
 */
export type MoinhoDaCidade = readonly [id: number, x: number, y: number, tamanho: number] | readonly [id: number, x: number, y: number, tamanho: number, rumo: number, marcas: number]

export interface MoinhosDaCidade {
  /** Quanto as pás giram, de 0 (paradas) a 1. */
  readonly vento: number
  /** O tamanho pedido: onde não cabe um tão grande, aquele é menor. */
  readonly tamanho: number
  readonly lugares: readonly MoinhoDaCidade[]
}

/** O que o cartão pede para a próxima cidade. */
export interface EscolhasDosMoinhos {
  readonly quantos: number
  readonly tamanho: number
  readonly vento: number
}

/**
 * SÓ NO RECORTE DO JOGADOR: as tintas, quando ele já viu alguma coisa da cidade branca, o vento, quando já viu um moinho, e a força das
 * luzes, quando já viu qualquer coisa da cidade.
 */
export interface EstiloVisto {
  readonly tintas?: TintasDoEstilo
  readonly vento?: number
  readonly luz?: number
  /** A força das ruas acesas, quando já viu alguma rua da cidade. */
  readonly ruas?: number
  /** A cor da hora da cena (`regras/luz/corDaHora.ts`): vai com o mesmo cuidado da luz. A tinta já pronta vai em `snapshot.luz`. */
  readonly corDaHora?: number
  /** O estilo e a riqueza da capital: é o que qualquer casa dela mostra. */
  readonly imperio?: ImperioVisto
  /** As dunas em volta, com a areia que ela já viu. Ausente = grama, ou nenhuma areia à vista ainda. */
  readonly terreno?: TerrenoVisto
}
