/**
 * OS TRENS QUE ANDAM NOS TRILHOS (28/12/2026). O mapa guarda só onde a frente está e de que carros ele é feito: o lugar e o giro de cada
 * carro são conta (`regras/ferrovia/composicao.ts`), e a viagem em curso mora em `stores/trensStore.ts`.
 */

/**
 * `diesel` é a locomotiva, sempre a primeira do trem de carga. O metrô tem uma ponta com cabine na frente e outra atrás (`metroCauda`, a
 * mesma virada para trás), com os carros do meio entre elas.
 */
export type TipoDeVagao = 'diesel' | 'fechado' | 'minerio' | 'tanque' | 'metroPonta' | 'metro' | 'metroCauda'

/** As linhas em que anda trem (`TipoDoTrilho`): na de mina, não. */
export type LinhaComTrem = 'carga' | 'metro'

/** O que vai no vagão de minério. */
export type CargaDoMinerio = 'carvao' | 'ferro' | 'areia' | 'vazio'

export interface Vagao {
  id: string
  tipo: TipoDeVagao
  /** `#rrggbb`. Ausente = a cor de fábrica do tipo. */
  cor?: string
  /** Só no vagão de minério. Ausente = carvão. */
  carga?: CargaDoMinerio
}

/** De 0 a 100; 0 desliga. Ausente = a força de fábrica (`FORCA_DE_FABRICA`). */
export interface EfeitosDoTrem {
  fumaca?: number
  balanco?: number
  som?: number
  apito?: number
}

/** O aviso a quem está no trilho. */
export interface AvisoNoTrilho {
  /** Quantos segundos antes de o trem chegar. */
  antesS: number
  /** De 0 a 100; 0 = a tela não treme. */
  tremor: number
}

export interface Trem {
  id: string
  nome?: string
  /** A linha em que a frente está, e o lugar dela na lista de pontos (índice e fração, a régua dos trechos). */
  trilho: string
  pos: number
  /** Para onde a locomotiva aponta: 1 = no sentido de ida desta linha. */
  sentido: 1 | -1
  /** Da locomotiva para trás. */
  vagoes: Vagao[]
  /** Casas por segundo na marcha cheia. */
  velocidade: number
  /** Anda sozinho; na ponta da linha aberta espera estes segundos e volta. Ausente = só anda pela mão do mestre. */
  sozinho?: { esperaS: number }
  /** Oculto dos jogadores. */
  secret?: true
  /** Passa por cima de quem estiver no trilho. Ausente = para antes e avisa o mestre. */
  passa?: true
  /** Não para nas estações. Ausente = para em todas do caminho. */
  passaDireto?: true
  /** Avisa a jogadora que está no trilho, com o apito, o tremor e o lado de onde ele vem. Ausente = não avisa. */
  aviso?: AvisoNoTrilho
  efeitos?: EfeitosDoTrem
}
