import { versaoDoEstilo } from '../../lib/estiloDoMapa'
import type { Caixa } from '../../lib/texturas'
import type { AlturaDoPiso, MapData } from '../../types/map'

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
  /** O canto de cima à esquerda da pintura, em px do mundo. */
  readonly origem: { readonly x: number; readonly y: number }
  /** O tamanho dela inteira, em px dela. */
  readonly largura: number
  readonly altura: number
  readonly pedacos: readonly PedacoDaPintura[]
}

/**
 * O lado do pedaço. Cada filtro e cada máscara da cena pedem uma textura do tamanho do alvo, em potência de 2, que o Pixi
 * guarda para sempre: aos pedaços ela fica em 1024 px, e não em 4096 (64 MB cada uma).
 */
export const LADO_DO_PEDACO_PX = 1024
/** O borrado inteiro numa textura só, e mais que isto por casa o borrão come. */
const LADO_DO_BORRADO_PX = 1920
const PX_POR_CASA_NO_BORRADO = 32
/** O teto do nítido inteiro: 6 milhões de px são 24 MB de placa, 32 com as reduções para o zoom afastado. */
const PIXELS_DO_NITIDO = 6_000_000
/** O teto da parte à vista, pintada por cima com a definição da tela: 20 MB. */
const PIXELS_DO_DETALHE = 5_000_000
const PX_POR_CASA_NO_NITIDO = 96
/** Só vale pintar a parte à vista se ela sair com pelo menos isto a mais de definição. */
const GANHO_DO_DETALHE = 1.15
/** Quanto a parte à vista passa da tela de cada lado, em telas: andar um pouco não a refaz. */
const SOBRA_DO_DETALHE = 0.25
/** A definição pronta ainda serve enquanto fica nesta faixa da que se pintaria agora. */
const DEFINICAO_QUE_SERVE = { menor: 0.95, maior: 1.5 } as const

/** O borrão do Borrado, em casas por altura: distância, sem deixar de reconhecer o móvel e a trilha de baixo (com 0,25 o baú virava mancha). */
export const BORRAO_EM_CASAS: Readonly<Record<AlturaDoPiso, number>> = { baixa: 0.05, media: 0.1, alta: 0.16 }

type TamanhoDoMapa = Pick<MapData, 'width' | 'height' | 'grid'>

/**
 * O borrão em px da PINTURA. Num mapa grande ela sai reduzida, e o borrão tem de encolher junto: sem a escala, as 0,2
 * casas viravam 1,25 num mapa de 200x200, e o andar de baixo sumia numa mancha.
 */
export function borraoNaPintura(borraoEmCasas: number, grid: number, { escala }: Pick<PlanoDaPintura, 'escala'>): number {
  return borraoEmCasas * grid * escala
}

function emPedacos(escala: number, area: Caixa): PlanoDaPintura {
  const [largura, altura] = [Math.ceil((area.maxX - area.minX) * escala), Math.ceil((area.maxY - area.minY) * escala)]
  const pedacos: PedacoDaPintura[] = []
  for (let y = 0; y < altura; y += LADO_DO_PEDACO_PX) {
    for (let x = 0; x < largura; x += LADO_DO_PEDACO_PX) {
      pedacos.push({ x, y, largura: Math.min(LADO_DO_PEDACO_PX, largura - x), altura: Math.min(LADO_DO_PEDACO_PX, altura - y) })
    }
  }
  return { escala, origem: { x: area.minX, y: area.minY }, largura, altura, pedacos }
}

/** O andar inteiro. */
export function planoDaPintura(mapa: TamanhoDoMapa, nitido: boolean): PlanoDaPintura {
  const largura = mapa.width * mapa.grid
  const altura = mapa.height * mapa.grid
  if (!(largura > 0 && altura > 0)) return emPedacos(1, { minX: 0, minY: 0, maxX: 0, maxY: 0 })
  const escala = nitido
    ? Math.min(PX_POR_CASA_NO_NITIDO / mapa.grid, Math.sqrt(PIXELS_DO_NITIDO / (largura * altura)))
    : Math.min(PX_POR_CASA_NO_BORRADO / mapa.grid, LADO_DO_BORRADO_PX / Math.max(largura, altura))
  return emPedacos(escala, { minX: 0, minY: 0, maxX: largura, maxY: altura })
}

/** O que da `vista` cai dentro do mapa. */
function dentroDoMapa(mapa: TamanhoDoMapa, vista: Caixa): Caixa {
  return {
    minX: Math.max(0, vista.minX),
    minY: Math.max(0, vista.minY),
    maxX: Math.min(mapa.width * mapa.grid, vista.maxX),
    maxY: Math.min(mapa.height * mapa.grid, vista.maxY),
  }
}

/**
 * A parte à vista, com a definição da tela (`pxNaTela` = px da tela por px do mundo): num mapa grande o andar inteiro sai
 * com poucos px por casa, serrilhado de perto. `null` = a pintura inteira já basta, ou não há mapa à vista.
 */
export function planoDoDetalhe(mapa: TamanhoDoMapa, vista: Caixa, pxNaTela: number): PlanoDaPintura | null {
  const [largura, altura] = [vista.maxX - vista.minX, vista.maxY - vista.minY]
  const queria = Math.min(PX_POR_CASA_NO_NITIDO / mapa.grid, pxNaTela)
  if (!(largura > 0 && altura > 0 && queria > 0)) return null
  const cabe = Math.sqrt(PIXELS_DO_DETALHE / (largura * altura)) / queria
  const sobra = Math.min(SOBRA_DO_DETALHE, Math.max(0, (cabe - 1) / 2))
  const area = dentroDoMapa(mapa, { minX: vista.minX - largura * sobra, minY: vista.minY - altura * sobra, maxX: vista.maxX + largura * sobra, maxY: vista.maxY + altura * sobra })
  if (area.minX >= area.maxX || area.minY >= area.maxY) return null
  const escala = Math.min(queria, Math.sqrt(PIXELS_DO_DETALHE / ((area.maxX - area.minX) * (area.maxY - area.minY))))
  if (escala < planoDaPintura(mapa, true).escala * GANHO_DO_DETALHE) return null
  // O canto em px inteiro da pintura: na mesma definição da tela, cada px dela cai num px da tela, sem amolecer.
  return emPedacos(escala, { ...area, minX: Math.floor(area.minX * escala) / escala, minY: Math.floor(area.minY * escala) / escala })
}

/** O detalhe `pronto` ainda serve para a `vista`, no lugar do `novo`? */
export function detalheServe(pronto: PlanoDaPintura, novo: PlanoDaPintura, mapa: TamanhoDoMapa, vista: Caixa): boolean {
  const { minX, minY, maxX, maxY } = dentroDoMapa(mapa, vista)
  const { escala, origem, largura, altura } = pronto
  const cobre = origem.x <= minX && origem.y <= minY && origem.x + largura / escala >= maxX && origem.y + altura / escala >= maxY
  return cobre && escala >= novo.escala * DEFINICAO_QUE_SERVE.menor && escala <= novo.escala * DEFINICAO_QUE_SERVE.maior
}

/** Tudo do mapa que a pintura do andar de baixo lê. Campo que ela não desenha (fichas, luzes, pinos, telhado) fica de fora. */
const CAMPOS_PINTADOS = [
  'id', 'width', 'height', 'grid', 'floor', 'floorStyle', 'lines', 'markers', 'regions', 'drawings', 'texturas', 'texturasImportadas', 'manchasDoChao',
  'aguas', 'cavernas', 'trilhos', 'bordas', 'pocas', 'plataformas', 'relevo', 'alturas', 'continente', 'worldMap', 'penhascos', 'barranco', 'abismos', 'abismoPintado',
  'carimbos', 'carimbosImportados', 'coberturas', 'walls', 'stairs', 'props', 'vistaDosMoveis', 'hiddenLayers', 'modeloCamadas', 'versaoDasCamadas', 'sombras',
] as const satisfies readonly (keyof MapData)[]

export type ChaveDaPintura = readonly unknown[]

/** O que a pintura leu, para saber se ela ainda vale (`mesmaChave`). `mapa` é o de um `piso` só (`mapaDoPiso`), `borrao` em casas (0 = Nítido). */
export function chaveDaPintura(mapa: MapData, piso: number, borrao: number): ChaveDaPintura {
  return [piso, borrao, versaoDoEstilo(), ...CAMPOS_PINTADOS.map((campo) => mapa[campo])]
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
