/**
 * A CIDADE COM MAR (P46): a costeira e o arquipélago. O mar é uma `Agua` comum (`Agua.ilhas` guarda a terra), e a ponte, o
 * píer, o cais e a balsa são ruas da cidade com os trechos de obra anotados (`FloorPiece.obra`).
 */

export type TipoComMar = 'costeira' | 'arquipelago'
/** Ausente na cidade = murada, a de sempre. */
export type TipoDaCidade = TipoComMar | 'imperio'

/** O que o mestre pôs na água: a rua que é cais, píer ou quebra-mar inteira. `costao` = as pedras do penhasco; `canal` = a parede de pedra do canal da capital. */
export type FeitioDaObra = 'cais' | 'pier' | 'quebramar' | FeitioDaBeira
/** Estes nascem com a água e ficam na margem dela: não são rua, e o mestre não os puxa. */
export type FeitioDaBeira = 'costao' | 'canal'
export type FeitioDoMestre = Exclude<FeitioDaObra, FeitioDaBeira>

/** Como a rua passa por cima da água. `nada` = ela para numa beira e continua na outra. */
/** `torres` = a ponte comprida de pedra, com ameias e uma torre em cada ponta. */
export type TravessiaDaRua = 'madeira' | 'pedra' | 'casas' | 'torres' | 'balsa' | 'barco' | 'nada'

export type TipoDaObra = FeitioDaObra | TravessiaDaRua

/** Um trecho da rua que não é chão comum: o que ele é e de onde até onde, em px andados na linha dela. */
export type TrechoDaObra = readonly [tipo: TipoDaObra, de: number, ate: number]

export interface ObraDaRua {
  feitio?: FeitioDaObra
  /** A escolha do mestre. Só dele. Ausente = a largura da água decide. */
  travessia?: TravessiaDaRua
  /** A que ela tinha antes de "De uma ilha à outra" mudar todas. Só do mestre. */
  deAntes?: TravessiaDaRua | 'auto'
  trechos: readonly TrechoDaObra[]
  /** No cais: de que lado da linha fica a água. */
  mar?: 1 | -1
  /** Só no pedaço que vai para a jogadora: onde estão as lanternas dele, em px. Ausente = quem desenha acha o lugar pela linha inteira. */
  lanternas?: readonly (readonly [x: number, y: number])[]
}

export type FormaDaCosta = 'baia' | 'reta' | 'cabo' | 'foz'
export type BeiraDoMar = 'mistura' | 'praia' | 'falesia'
export type FormaDaIlha = 'natural' | 'redonda' | 'comprida' | 'recortada' | 'lua' | 'atol'
export type LigacaoDasIlhas = 'pontes' | 'algumas' | 'barco'
export type ArrumacaoDasIlhas = 'volta' | 'fila' | 'soltas'

/** As escolhas da costeira. `null` = a semente decide. */
export interface EscolhasDaCosta {
  costa: FormaDaCosta
  /** 0 = embaixo, 1 = à direita, 2 = em cima, 3 = à esquerda. */
  lado: 0 | 1 | 2 | 3 | null
  beira: BeiraDoMar
  pieres: number | null
  armazens: number | null
  pierEmL: boolean
  navio: boolean
  quebraMar: boolean
  farol: boolean
}

/** As escolhas do arquipélago, em casas da grade da cidade. `null` = o de fábrica, que é outro na cidade cheia. */
export interface EscolhasDasIlhas {
  ligacao: LigacaoDasIlhas
  quantas: number | null
  arruma: ArrumacaoDasIlhas
  forma: FormaDaIlha | 'sortidas'
  principal: number
  outras: number
  /** 0 = todas iguais, 1 = bem diferentes. */
  varia: number
  distancia: number | null
  semCasa: number | null
  beira: BeiraDoMar
  farol: boolean
}

/** O que enfeita o mar. */
export interface EscolhasDoMar {
  barcos: number
  /** 0 = rala, 1 = fechada. */
  mata: number
  /** 0 = poucas, 1 = muitas. */
  rochas: number
}

/** O que há numa ilha, como o cartão dela oferece. */
export type ConteudoDaIlha = 'murada' | 'vila' | 'farol' | 'ruina' | 'moinho' | 'mata' | 'nada'

/**
 * O que o cartão da ilha lembra dela, em casas da grade da cidade: o centro e o raio do desenho, a forma, o giro e o que se pediu para haver
 * nela. A terra de verdade é o anel em `Agua.ilhas`; a ilha sem anotação é natural e do tamanho que se mede.
 */
export interface TerraDoMar {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly forma: FormaDaIlha
  readonly giro: number
  /** Semeia a forma: a mesma ilha de outro tamanho é a mesma ilha. */
  readonly k: number
  readonly tem?: ConteudoDaIlha
}

/** O mar da cidade que está no mapa. Só do mestre. */
export interface MarDaCidade extends EscolhasDoMar {
  /** O id da `Agua`. */
  readonly agua: string
  /** O maior navio fica sempre encostado. */
  readonly navio: boolean
  readonly terras?: readonly TerraDoMar[]
  /** É o canal da capital: a beira toda é de pedra, e a terra dos lados não é ilha. Ausente = o mar. */
  readonly canal?: true
  /** A água por dentro da cidade é de rio e de lago, e não o mar. Ausente = o mar. */
  readonly doce?: true
  /** A água é o fundo escuro entre dois degraus da cidade: nenhum barco anda nela. */
  readonly abismo?: true
}
