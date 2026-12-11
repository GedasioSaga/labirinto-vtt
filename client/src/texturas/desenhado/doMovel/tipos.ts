/**
 * Os TIPOS do móvel desenhado (`../movel.ts`): o que o pacote entrega por móvel (as vistas, as formas, a rampa, a
 * sombra, as peças da cerca), o pedido do app e a camada pintada. Saíram de `movel.ts` na Fase 3 da arrumação
 * (11/12/2026); `movel.ts` os reexporta.
 */

export const PX_POR_CASA = 128

export type Rgb = readonly [number, number, number]
export type Vista = 'frente' | 'lado'

export interface Esticar {
  readonly eixo: 'x' | 'xy'
  readonly pontasCasas: readonly [number, number]
  readonly pontasCasasY: readonly [number, number] | null
  readonly ladoMaior: boolean
  readonly periodoCasas?: number
  readonly centroCasas?: number
  readonly centroCasasY?: number
}

export interface VistaDoMovel {
  readonly casas: readonly [number, number]
  readonly viradas: 1 | 2 | 4
  readonly esticar?: Esticar
}

export interface FormaDoMovel {
  readonly nome: string
  readonly vista: Vista
  readonly variante: string
  readonly virada: number
  readonly casas: readonly [number, number]
  readonly valor: string
  readonly partes: string
  readonly cor?: string
  readonly larguraPx: number
  readonly alturaPx: number
}

export interface Rampa {
  readonly escuro: readonly (readonly [number, number])[]
  readonly claro: readonly (readonly [number, number])[]
  readonly cromaNaSombra: number
  readonly amareloNaLuz: number
  readonly cromaNaLuz: number
  readonly escuroAte: number
  readonly claroDesde: number
}

/** A cerca por peças (só a cerca; CONTRATO 10.12). */
export interface PecasDaCerca {
  readonly mouraoCasas: readonly [number, number]
  readonly raioCasas: number
  readonly colunaCasas: number
  readonly viradaDaLuz: number
}

export interface VarianteDoMovel {
  readonly nome: string
  readonly quando: Readonly<Record<string, string>>
  readonly vistas?: Readonly<Partial<Record<Vista, VistaDoMovel>>>
}

export interface SombraDoMovel {
  readonly jeito: 'deslocada' | 'nenhuma'
  readonly direcao: readonly [number, number]
  readonly deslocamentoCasas: number
  readonly borraoCasas: number
  readonly alfa: number
  readonly cor: Rgb
}

export interface ParamsDoMovel {
  readonly id: string
  readonly idDoApp: string
  readonly margemCasas: number
  readonly lugares: readonly string[]
  readonly variantes: readonly VarianteDoMovel[]
  readonly vistas: Readonly<Partial<Record<Vista, VistaDoMovel>>>
  readonly formas: readonly FormaDoMovel[]
  readonly sombra: SombraDoMovel
  readonly tingir: Rampa
  readonly pecas?: PecasDaCerca
  /** Teto de memória decodificada de uma vista (CONTRATO 10.1, item 6). */
  readonly tetoPorVista: number
}

/** Uma imagem do pacote em RGBA, alfa reto (como a tela 2D devolve). */
export interface ImagemDoPacote {
  readonly w: number
  readonly h: number
  readonly px: Uint8ClampedArray
}

export interface MovelCarregado {
  readonly p: ParamsDoMovel
  /** Pelo nome do arquivo; só as formas da vista que o mapa usa. */
  readonly imagens: ReadonlyMap<string, ImagemDoPacote>
}

/** A geometria da cerca do app (`geometriaDaCerca`), em casas, no referencial do objeto, sem o giro. */
export interface GeometriaDaCercaEmCasas {
  readonly mouroes: readonly { readonly x: number; readonly y: number }[]
  readonly arco: { readonly center: { readonly x: number; readonly y: number }; readonly radius: number; readonly startAngle: number; readonly sweep: number } | null
}

export interface Pedido {
  readonly vista: Vista
  /** A opção de cada lugar, na ordem de `p.lugares`. */
  readonly opcoes: readonly string[]
  /** O tom (RGB 0..255) de cada lugar; "mesma" e "varas" já resolvidas para a madeira. */
  readonly tons: readonly Rgb[]
  /** A pegada SEM giro, em casas. */
  readonly casasW: number
  readonly casasH: number
  /** O giro do objeto, em graus. */
  readonly giro: number
  readonly forma?: string
  readonly variacao?: number
  readonly cerca?: GeometriaDaCercaEmCasas
}

/** RGBA pré-multiplicado, 0..255, em float. */
export interface Camada {
  readonly w: number
  readonly h: number
  readonly px: Float32Array
}
