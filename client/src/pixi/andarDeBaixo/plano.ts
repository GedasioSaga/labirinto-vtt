import { versaoDoEstilo } from '../../lib/estiloDoMapa'
import type { MapData } from '../../types/map'

/**
 * O TAMANHO E A CHAVE da pintura do andar de baixo (`pinturaDoAndar.ts`). Só contas, sem Pixi.
 */

/** Um pedaço da pintura, em px dela. */
export interface PedacoDaPintura {
  readonly x: number
  readonly y: number
  readonly largura: number
  readonly altura: number
}

export interface PlanoDaPintura {
  /** px da pintura por px do mundo. */
  readonly escala: number
  readonly pedacos: readonly PedacoDaPintura[]
}

/**
 * O lado do pedaço. Cada filtro e cada máscara da cena pedem uma textura do tamanho do alvo, em potência de 2: aos
 * pedaços ela fica em 1024 px, e não em 4096 (64 MB cada uma).
 */
export const LADO_DO_PEDACO_PX = 1024
/** O borrado inteiro cabe, com a folga do borrão, numa textura de 2048 px, e mais que isto por casa o borrão come. */
const LADO_DO_BORRADO_PX = 1920
const PX_POR_CASA_NO_BORRADO = 32
/** O teto do nítido: 9 milhões de px são 36 MB de placa, 48 com as reduções para o zoom afastado. */
const PIXELS_DO_NITIDO = 9_000_000
const PX_POR_CASA_NO_NITIDO = 96

export function planoDaPintura(mapa: Pick<MapData, 'width' | 'height' | 'grid'>, nitido: boolean): PlanoDaPintura {
  const largura = mapa.width * mapa.grid
  const altura = mapa.height * mapa.grid
  if (!(largura > 0 && altura > 0)) return { escala: 1, pedacos: [] }
  const escala = nitido
    ? Math.min(PX_POR_CASA_NO_NITIDO / mapa.grid, Math.sqrt(PIXELS_DO_NITIDO / (largura * altura)))
    : Math.min(PX_POR_CASA_NO_BORRADO / mapa.grid, LADO_DO_BORRADO_PX / Math.max(largura, altura))
  const [w, h] = [Math.ceil(largura * escala), Math.ceil(altura * escala)]
  const pedacos: PedacoDaPintura[] = []
  for (let y = 0; y < h; y += LADO_DO_PEDACO_PX) {
    for (let x = 0; x < w; x += LADO_DO_PEDACO_PX) {
      pedacos.push({ x, y, largura: Math.min(LADO_DO_PEDACO_PX, w - x), altura: Math.min(LADO_DO_PEDACO_PX, h - y) })
    }
  }
  return { escala, pedacos }
}

/** Tudo do mapa que a pintura do andar de baixo lê. Campo que ela não desenha (fichas, luzes, pinos, telhado) fica de fora. */
const CAMPOS_PINTADOS = [
  'id', 'width', 'height', 'grid', 'floor', 'floorStyle', 'lines', 'markers', 'regions', 'drawings', 'texturas', 'texturasImportadas', 'manchasDoChao',
  'aguas', 'bordas', 'pocas', 'plataformas', 'relevo', 'continente', 'worldMap', 'penhascos', 'barranco', 'abismos', 'abismoPintado',
  'carimbos', 'carimbosImportados', 'coberturas', 'walls', 'stairs', 'props', 'vistaDosMoveis', 'hiddenLayers', 'modeloCamadas', 'versaoDasCamadas', 'sombras',
] as const satisfies readonly (keyof MapData)[]

export type ChaveDaPintura = readonly unknown[]

/** O que a pintura leu, para saber se ela ainda vale (`mesmaChave`). `mapa` é o de um `piso` só (`mapaDoPiso`). */
export function chaveDaPintura(mapa: MapData, piso: number, nitido: boolean): ChaveDaPintura {
  return [piso, nitido, versaoDoEstilo(), ...CAMPOS_PINTADOS.map((campo) => mapa[campo])]
}

/**
 * Item por item, e não pela lista: mexer num móvel do andar DE CIMA troca a lista do mapa inteiro, e a do andar de baixo
 * volta como outro array com os mesmos objetos. Refazer a pintura a cada arrasto lá em cima seria à toa.
 */
export function mesmaChave(a: ChaveDaPintura, b: ChaveDaPintura): boolean {
  return a.length === b.length && a.every((valor, i) => valor === b[i] || mesmosItens(valor, b[i]))
}

function mesmosItens(a: unknown, b: unknown): boolean {
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, i) => item === b[i])
}
