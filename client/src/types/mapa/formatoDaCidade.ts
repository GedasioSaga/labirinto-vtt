/**
 * O FORMATO DA CIDADE (P66): oito plantas para a cidade murada (seis delas também para a capital), com a água por dentro, os bairros de
 * cara própria e o que há fora dos muros. Tudo aqui é escolha de quem ergue a cidade: nada disto chega à mesa.
 */
import type { PaletaDoBairro } from './cidade'
import type { TravessiaDaRua } from './cidadeDoMar'
import type { ClasseDoBairro } from './imperio'

export type FormatoDaCidade = 'centro' | 'rio' | 'volta' | 'circulos' | 'degraus' | 'fortaleza' | 'peninsula' | 'separados'
/** De onde a água vem. */
export type EntradaDaAgua = 'lado' | 'cima' | 'diagonal'
export type MargemDaCidade = 'areia' | 'pedra' | 'cais'
export type PontesDaCidade = 'mistas' | Extract<TravessiaDaRua, 'pedra' | 'madeira' | 'casas' | 'torres'>
export type TracadoDoBairro = 'redondo' | 'grade' | 'torto'

/** A cara que o mestre escolheu para um bairro. `null` = o sorteio decide. Na capital a cor é a de quem mora ali. */
export interface CaraDoBairro {
  readonly cor: Exclude<PaletaDoBairro, `imperio-${string}`> | ClasseDoBairro | null
  /** Em por cento: 0 = casas espaçadas, 100 = juntas. */
  readonly aperto: number | null
  /** `null` = o do formato, ou o que o sorteio das caras der. */
  readonly traca: TracadoDoBairro | null
  /** As ruas e o muro ficam; casa nenhuma nasce nele. */
  readonly semCasas?: true
}

/** Réguas de 0 a 1 quando o nome não diz outra coisa. `null` = o de fábrica do formato, ou o que couber. */
export interface EscolhasDoFormato {
  readonly qual: FormatoDaCidade
  readonly circulos: number
  readonly degraus: number
  readonly pedacos: number
  readonly alturaDegrau: number
  readonly divisas: boolean
  readonly abismo: boolean
  readonly castelo: boolean | null
  readonly rios: number | null
  readonly largRio: number
  readonly serpente: number
  readonly entra: EntradaDaAgua | null
  readonly afluente: boolean
  readonly anel: boolean | null
  readonly lago: boolean
  readonly margem: MargemDaCidade
  readonly pontes: number | null
  readonly ponte: PontesDaCidade
  readonly bairros: number
  /** 0 = cada bairro com o traçado do formato; outro número é outro sorteio de cores e traçados. */
  readonly sorteioDasCaras: number
  /** Uma por bairro, na ordem do quadro. A que falta é toda do sorteio. */
  readonly caras: readonly (CaraDoBairro | null)[]
  readonly parque: boolean
  readonly parqueTam: number
  readonly pracas: number | null
  readonly aldeias: number | null
  readonly favela: number
  /** Em por cento. Na cidade cheia quem decide são as casas. */
  readonly tamanho: number
  /** O tamanho das praças, em por cento. */
  readonly pracaTam: number
  /** Uma torre a cada tantas casas de muro. */
  readonly torres: number
  /** Casas de campo a mais em volta. */
  readonly folga: number
}

/** `praca` e `parque` = a rua que dá a volta nele; `miolo` = o chão de dentro: a laje da praça ou uma trilha do parque. */
export type LargoDaCidade = 'praca' | 'parque' | 'miolo'

/** O meio de cada bairro do quadro e a cor que ele ganhou: por aqui o cartão os mostra. */
export type ManchaDaCidade = readonly [x: number, y: number, paleta: PaletaDoBairro]
