/**
 * O TERRENO EM VOLTA DA CIDADE (P57): deserto ou areia de ferro. Ausente = a grama de sempre. É chão e decoração: não vira objeto da
 * lista, e nenhuma casa sai do lugar quando ele muda. O vento é o da cena (`Ambiente.vento`), e a tempestade é do Ambiente.
 */

export type QualTerreno = 'deserto' | 'ferro'

/** As réguas vão de 0 a 1. */
interface AreiaDaCidade {
  /** Altura das dunas. */
  readonly dunas: number
  /** Quanta areia entra na cidade e se junta nos muros. */
  readonly invade: number
  /** Oásis no deserto, poças de ferrugem na areia de ferro. */
  readonly oasis: number
  readonly plantas: number
  /** Ossadas, ruínas e pedras; na areia de ferro, placas, crateras e destroços. */
  readonly ossadas: number
}

export interface DesertoDaCidade extends AreiaDaCidade {
  readonly qual: 'deserto'
  readonly caravana: boolean
}

export interface FerroDaCidade extends AreiaDaCidade {
  readonly qual: 'ferro'
  readonly espinhos: number
  /** Pedras magnéticas. */
  readonly imas: number
  readonly brilho: number
  readonly ferrugem: number
}

export type TerrenoDaCidade = DesertoDaCidade | FerroDaCidade

/** O que o pintor precisa saber, igual para o mestre e a mesa: sem semente, contagem nem lugar de nada. */
export interface TerrenoVisto {
  readonly qual: QualTerreno
  readonly dunas: number
  readonly invade: number
  /** Em qual dos 64 lugares o mar de dunas começa. São poucos de propósito: por eles não se acha a semente. */
  readonly onde: number
  /** A água do mapa é rio ou canal, e a margem dela fica verde. */
  readonly doce?: true
  readonly brilho?: number
  readonly ferrugem?: number
}
