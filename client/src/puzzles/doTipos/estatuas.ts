/**
 * EMPURRAR ESTÁTUAS no contrato dos puzzles: os tipos e as constantes que
 * moravam em `puzzles/tipos.ts`, tirados dele na Fase 3 da arrumação
 * (`docs/planos/arrumacao-2026-12/PLANO.md`). O `tipos.ts` os reexporta: quem
 * chama não muda. Só tipos e constantes; do app, só `import type`.
 */
import type { QuemMexe } from '../tipos'

// ------------------------------------------------------------------ empurrar estátuas (29/11, 2ª leva)

/**
 * EMPURRAR ESTÁTUAS: uma galeria vista de cima, numa grade de 5 a 7 casas, com
 * pilares, 1 a 3 estátuas iguais e o mesmo número de marcas no chão. A porta
 * abre quando toda marca tem estátua. A sala inteira (pilares, marcas e o
 * começo) sai da `semente`. Mora no `futuro`.
 */
export interface EstatuasDoPuzzle {
  tipo: 'estatuas'
  /** O lado da grade, de 5 a 7 casas. */
  lado: number
  /** Quantas estátuas (e marcas), de 1 a 3. */
  estatuas: number
  pilares: PilaresDasEstatuas
  material: MaterialDasEstatuas
  /** Também dá para puxar (mais fácil); desligado = só empurrar, como no RE. */
  puxar: boolean
  semente: number
  /** O castigo a cada N empurrões (29/11); ausente = sem castigo. */
  castigoACada?: number
  /**
   * A sala montada à mão (29/11, 4ª leva): pilares, marcas e onde as estátuas
   * começam, casa por casa (`linha * lado + coluna`). Ausente = a sala sai da
   * semente. Sala que não vale (contas diferentes, já resolvida ou sem solução
   * pela busca) = o jogo usa a sorteada, e a ficha avisa.
   */
  mao?: SalaAMaoDasEstatuas
  /**
   * NO MAPA (pedido de 19/11, feito em 01/12): as estátuas são objetos do mapa
   * e as marcas, outros objetos no chão (a placa de pressão, por exemplo). A
   * jogadora empurra no mapa, com a colisão do mapa, e a porta ligada abre
   * quando toda marca tem estátua. Com isto, a sala da tela (lado, pilares,
   * semente) não vale. Ausente = a galeria na tela, como antes.
   */
  noMapa?: EstatuasNoMapa
}

/** Uma estátua do mapa que anda: o objeto e onde ela começa (o centro, em px), para o "Pôr no começo" do mestre. */
export interface EstatuaNoMapa {
  propId: string
  x: number
  y: number
}

/** Uma marca no chão do mapa: o objeto e, se o mestre quiser, a estátua que ela pede (ausente = qualquer uma). */
export interface MarcaNoMapa {
  propId: string
  estatua?: string
}

/** As estátuas e as marcas no mapa (até `ESTATUAS_NO_MAPA_MAX` de cada). */
export interface EstatuasNoMapa {
  estatuas: EstatuaNoMapa[]
  marcas: MarcaNoMapa[]
}

/** O teto de estátuas (e de marcas) no mapa: a busca do mínimo fica pequena. */
export const ESTATUAS_NO_MAPA_MAX = 4

/** As casas da sala montada à mão; as estátuas e as marcas vão de 1 a 3, em número igual. */
export interface SalaAMaoDasEstatuas {
  pilares: number[]
  marcas: number[]
  comeco: number[]
}

export type MaterialDasEstatuas = 'marmore' | 'bronze'
export const MATERIAIS_DAS_ESTATUAS: readonly MaterialDasEstatuas[] = ['marmore', 'bronze']
export type PilaresDasEstatuas = 'nenhum' | 'poucos' | 'muitos'
export const PILARES_DAS_ESTATUAS: readonly PilaresDasEstatuas[] = ['nenhum', 'poucos', 'muitos']
export const LADO_DAS_ESTATUAS_MIN = 5
export const LADO_DAS_ESTATUAS_MAX = 7
export const ESTATUAS_MAX = 3
/** O teto dos empurrões contados (o leitor corta o que passar). */
export const EMPURROES_MAX = 99_999

/** Na sala: a forma dela quando as estátuas foram postas (`lado|estatuas|pilares|semente`), as casas das estátuas (em ordem) e os empurrões. */
export interface EstatuasNoProgresso {
  sala: string
  casas: number[]
  empurroes: number
  /** O último empurrão (ou puxão): de onde a estátua saiu, para onde foi e quem foi. Ausente = ninguém ainda, ou depois do Recomeçar. */
  ultima?: { de: number; para: number; por: QuemMexe; puxou?: true }
}

/**
 * A sala como o jogador a vê (lista branca do recorte): a grade, os pilares, as
 * marcas e as estátuas de agora. Nunca vai a semente. `presa` = daqui nenhum
 * caminho leva as estátuas às marcas (o host confere pela busca).
 */
export interface EstatuasNaVista {
  lado: number
  material: MaterialDasEstatuas
  pilares: number[]
  marcas: number[]
  casas: number[]
  puxar: boolean
  empurroes: number
  presa: boolean
  ultima: { de: number; para: number; por: string; puxou: boolean } | null
}
