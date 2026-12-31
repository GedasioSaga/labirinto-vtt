/**
 * O TERRENO EM VOLTA DA CIDADE (P57, P66): deserto, areia de ferro, neve, mata fechada, pântano ou terra seca. Ausente = a grama de sempre. É chão e decoração: não vira objeto da
 * lista, e nenhuma casa sai do lugar quando ele muda. O vento é o da cena (`Ambiente.vento`), e a tempestade é do Ambiente.
 */

export type QualAreia = 'deserto' | 'ferro'
/** Os campos: a grama de sempre com outra roupa, sem dunas nem nada que não seja planta. */
export type QualCampo = 'neve' | 'mata' | 'pantano' | 'seca'
export type QualTerreno = QualAreia | QualCampo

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

/** Cada campo guarda só as réguas dele. `mata` = quantas árvores. */
export interface CampoDaCidade {
  readonly qual: QualCampo
  readonly mata: number
  readonly camada?: number
  readonly telhados?: number
  readonly clareiras?: number
  readonly pocas?: number
  readonly bruma?: number
  readonly rachado?: number
  readonly capim?: number
}

export type TerrenoDaCidade = DesertoDaCidade | FerroDaCidade | CampoDaCidade

/** O que o pintor precisa saber, igual para o mestre e a mesa: sem semente, contagem nem lugar de nada. */
export interface AreiaVista {
  readonly qual: QualAreia
  readonly dunas: number
  readonly invade: number
  /** Em qual dos 64 lugares o mar de dunas começa. São poucos de propósito: por eles não se acha a semente. */
  readonly onde: number
  /** A água do mapa é rio ou canal, e a margem dela fica verde. */
  readonly doce?: true
  readonly brilho?: number
  readonly ferrugem?: number
}

/** O campo como se vê: só o que é pintura. Quantas árvores e clareiras há não vai, porque isso contaria o que ainda não se viu. */
export interface CampoVisto extends Pick<CampoDaCidade, 'camada' | 'telhados' | 'pocas' | 'bruma' | 'rachado' | 'capim'> {
  readonly qual: QualCampo
  readonly onde: number
}

export type TerrenoVisto = AreiaVista | CampoVisto
