/**
 * O IMPÉRIO (P57): a capital com muralha dentro de muralha, avenida e monumentos. No mapa só ficam o tipo, o lugar, o giro e o
 * tamanho de cada monumento; o desenho por partes sai da conta de `regras/cidade/imperio/obras.ts`.
 */

export type EstiloDoImperio = 'classico' | 'oriental' | 'deserto'
/** Quem mora no bairro: muda o telhado, o tamanho e o aperto das casas dele. */
export type ClasseDoBairro = 'nobres' | 'comerciantes' | 'artesaos' | 'povo' | 'estrangeiros'
export type AvenidaDoImperio = 'uma' | 'cruz' | 'estrela'
export type TipoDoMonumento =
  | 'palacio' | 'forum' | 'templo' | 'termas' | 'arena' | 'circo' | 'mercado' | 'quartel' | 'biblioteca' | 'jardim' | 'porto' | 'cemiterio' | 'acampamento'
  /** O da cidade murada: fora da capital, e por isso nunca entre os que o mestre escolhe para ela. */
  | 'castelo'
/** Uma das prontas, ou a cor que o mestre escolheu, em `#rrggbb`. */
export type CorDaBandeira = 'vermelha' | 'azul' | 'verde' | 'ouro' | 'roxa' | 'branca' | `#${string}`

/** O que se mexe sem mover pedra: vale na hora. */
export interface EnfeitesDoImperio {
  /** Quanto verde há na avenida e nos pátios, de 0 a 1. */
  readonly mata: number
  /** De 0 (abandonada, com partes caídas) a 1 (dourada). */
  readonly riqueza: number
  readonly bandeiras: number
  readonly bandeira: CorDaBandeira
}

export interface EscolhasDoImperio extends EnfeitesDoImperio {
  readonly estilo: EstiloDoImperio
  /** 0 = nenhuma, 1 = a da cidade, 2 = mais a do palácio, 3 = mais a interna. */
  readonly muralhas: 0 | 1 | 2 | 3
  readonly avenida: AvenidaDoImperio
  /** `null` = o de fábrica, que na cidade cheia cresce com as casas. */
  readonly monumentos: number | null
  /** Os tipos ligados, fora o palácio, que há sempre. Juntos por `+`, como vão na receita. */
  readonly quais: string
  /** Em por cento. Na cidade cheia quem decide o tamanho são as casas. */
  readonly tamanho: number
  readonly aqueduto: boolean
  readonly canal: boolean
}

export type PaletaDoImperio = `imperio-${EstiloDoImperio}-${ClasseDoBairro}`

/** `[id da parede da porta, x, y]`, em casas do mapa: por onde se acha a porta deste monumento. */
export type PortaDoMonumento = readonly [parede: string, x: number, y: number]

/** `x, y, w, d` em casas da grade da cidade; `giro` em radianos. `w` é a frente, `d` o fundo. */
export interface MonumentoDoMapa {
  readonly id: number
  readonly tipo: TipoDoMonumento
  readonly x: number
  readonly y: number
  readonly giro: number
  readonly w: number
  readonly d: number
  readonly nome?: string
  /** Presente = o nome é só do mestre. */
  readonly nomeEscondido?: true
  readonly portas?: readonly PortaDoMonumento[]
}

export interface AquedutoDoMapa {
  readonly id: number
  readonly p: readonly (readonly [number, number])[]
  readonly largura: number
}

/** Só isto do Império chega à mesa: é o que se vê em qualquer casa. */
export interface ImperioVisto {
  readonly estilo: EstiloDoImperio
  readonly riqueza: number
}
