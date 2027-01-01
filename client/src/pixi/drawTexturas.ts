import { CanvasSource, Container, Sprite, Texture, TilingSprite, type Renderer, type Ticker } from 'pixi.js'
import type { Drawing, MapData, PinceladaDeTextura, Region, TexturaImportada } from '../types/map'
import { planoDasTexturas, pixelsDoPlano, type PlanoDasTexturas } from '../lib/planoDasTexturas'
import { assinaturaDasTexturas, type Caixa } from '../lib/texturas'
import { unidadeDoRelevo } from '../lib/relevo'
import type { Camera } from './world'
import { assinarTexturas, texturaDoCatalogo } from '../texturas/catalogo'
import { FATIA_DO_LADRILHO_MS, LADO_DO_LADRILHO, pixelsEmFatias } from '../texturas/ladrilhos'
import { ladrilhoNoWorker } from '../texturas/ladrilhosNoWorker'
import { rasterizarTexturas } from './texturasRaster'
import { desenhadoLigado, meioTermoLigado, versaoDoEstilo } from '../lib/estiloDoMapa'
import { assinarDesenhado, chaoParaPintar, pedirChaoDesenhado, versaoDoDesenhado, type ChaoCarregado } from '../texturas/desenhado/carregador'
import { chaoDesenhadoDoApp } from '../texturas/desenhado/chao'
import { mipDoLadrilho, sementeDoChao, torcaoDaTextura, vidaDaTextura, type ChaoDaTextura, type ImagemDoLadrilho } from '../texturas/meioTermo/chaoNoMundo'
import { pedacoNoWorker } from '../texturas/meioTermo/pedacosNoWorker'
import { CacheDoChao, chaoDoGrupo, montarChaoEmPedacos, type ChaoDoPedaco, type ChaoEmPedacos } from './pedacosDoChao'
import { chaoLeveLigado, useChaoLeveStore } from '../stores/chaoLeveStore'
import { criarVitrine, type Vitrine } from './vitrineDasTexturas'

/**
 * TEXTURAS no palco (`lib/texturas.ts`): acima do chão das regiões e dos
 * desenhos, abaixo do relevo (a luz e a sombra caem por cima da textura), da
 * borda das regiões e de tudo o que se lê (paredes, nomes, pinos, fichas).
 *
 * Cada camada do plano (`lib/planoDasTexturas.ts`) é uma textura repetida
 * (`TilingSprite`, ladrilho em potência de 2 com mipmap: sem emenda nem
 * cintilação ao afastar) vista pela máscara dela (`texturasRaster.ts`).
 *
 * NADA é redesenhado por quadro: a máscara nasce quando os passos mudam e
 * fica parada. A pintura espera a mão parar (`ESPERA_DAS_TEXTURAS_MS`) e a de
 * antes fica na tela até a nova ficar pronta (sem piscar). Troca de cena
 * solta a da cena anterior na hora.
 */

export const ESPERA_DAS_TEXTURAS_MS = 250
/** Com a mão parada a pintura começa na tarefa seguinte, e não dentro do soltar: as duas contas juntas davam uma travada só. */
export const LOGO_DEPOIS_MS = 0

/** Lado mínimo do ladrilho no mapa, em células: num mapa pequeno de masmorra a copa não vira grão. */
const LADRILHO_MINIMO_EM_CELULAS = 3
/** Escala da textura importada (o mestre não diz o tamanho; a mesma da Floresta). */
export const ESCALA_DA_IMPORTADA = 40

/**
 * O mapa para o carregador do Desenhado. A `cena` leva o piso (`id|piso`): trocar
 * de piso não é trocar de mapa, e com ela o carregador soltava os chãos do próprio
 * mapa e pedia de novo os recusados a cada pintura.
 */
function mapaDoCarregador(entrada: EntradaDasTexturas): string {
  return entrada.mapa.id ?? entrada.cena
}

export interface EntradaDasTexturas {
  /** Id da cena (`MapData.id`): cena nova solta a pintura da anterior na hora. */
  cena: string
  /** O tamanho e a chave "Manchas do chão" (`manchasDoChao`, Meio-Termo) do mapa desta tela. */
  /**
   * `id` é o do mapa (`MapData.id`), sem o piso que a `cena` leva: o teto de
   * memória do Desenhado é por mapa (`texturas/desenhado/carregador.ts`), e as
   * outras camadas pedem o mesmo chão pelo id do mapa. Sem ele, vale a `cena`.
   */
  mapa: Pick<MapData, 'width' | 'height' | 'grid' | 'manchasDoChao'> & { readonly id?: string }
  /** Os passos que ESTA tela recebeu (no jogador, os do recorte dele). */
  passos: readonly PinceladaDeTextura[] | undefined
  importadas: readonly TexturaImportada[] | undefined
  /** As regiões e os desenhos que ESTA tela desenha: o balde enche a forma deles. */
  regioes: readonly Region[]
  desenhos: readonly Drawing[]
  /** Os passos que são peças do Chão (`planoDasTexturas`), e não tinta. */
  doChao?: ReadonlySet<string>
}

export interface MedidaDasTexturas {
  ms: number
  camadas: number
  pixels: number
}

export interface OpcoesDasTexturas {
  esperaMs?: number
  aoGerar?: (medida: MedidaDasTexturas) => void
  /** Avisado quando a camada passa a ter algo (ou nada): o jogador esconde junto o contêiner com a máscara do conhecido. */
  aoMudarVisibilidade?: (visivel: boolean) => void
  /**
   * O que está no palco já é a última entrada pedida, nova ou igual à de antes. `faltam`: as texturas dela cujo ladrilho
   * ainda está sendo feito (a pintura entrou sem elas, e este aviso volta quando chegarem).
   */
  aoAssentar?: (faltam: ReadonlySet<string>) => void
  /** O editor: a mudança que chega com a mão parada (o que se soltou, o clique) pinta logo; só as seguidas esperam. */
  naHora?: boolean
  /** Os testes trocam a pintura das máscaras e o ladrilho (não há canvas no jsdom). */
  rasterizar?: (plano: PlanoDasTexturas, cancelado: () => boolean) => Promise<HTMLCanvasElement[] | null>
  ladrilho?: (id: string, importada: TexturaImportada | undefined, cancelado: () => boolean) => Promise<Texture | null>
  mascara?: (tela: HTMLCanvasElement) => Texture
  /** Meio-Termo (MT7): os pixels de um ladrilho pronto (padrão: lidos da tela dele); `null` = a camada fica só com o ladrilho repetido. */
  pixelsDoLadrilho?: (ladrilho: Texture) => ImagemDoLadrilho | null
  /** Meio-Termo (MT7): o cache dos pedaços do chão (os testes passam um com fila e teto controlados). */
  cacheDoChao?: CacheDoChao
  /**
   * O palco que desenha a camada (F7): com ele, a pilha de camadas é composta
   * numa textura só (`vitrineDasTexturas.ts`) e o quadro desenha um sprite, em
   * vez de uma passada de máscara por camada a cada quadro. Sem ele (testes,
   * a imagem exportada), as camadas ficam direto na `camada`, como antes.
   */
  palco?: { renderer: Renderer; ticker: Ticker }
}

export interface OpcoesPorPartes {
  /** Só o ladrilho repetido, sem os pedaços do Meio-Termo: borrada, a diferença some, e nada passa pelo worker. */
  leve: boolean
  /** O mundo inteiro que vai ser desenhado: dá o nível dos pedaços, o mesmo em todas as partes. */
  mundo: Caixa
}

/**
 * Uma pintura que se mostra uma parte do mundo por vez. A `pintarAParte` pede o mapa inteiro de uma vez, e num mapa
 * grande são centenas de MB de pedaços vivos no mesmo instante: aqui só ficam vivos os da parte de agora.
 */
export interface PinturaPorPartes {
  readonly camada: Container
  /** Prende a pintura a `parte` do mundo; resolve quando ela está pronta para desenhar. */
  preparar: (parte: Caixa) => Promise<void>
  /** Solta os pedaços, as máscaras e a camada (o ladrilho fica no cache). */
  soltar: () => void
}

/** Vista vazia: a pintura por partes nasce sem pedir pedaço nenhum. */
const NADA_A_VISTA: Caixa = { minX: 0, minY: 0, maxX: 0, maxY: 0 }

export interface TexturasRenderer {
  readonly camada: Container
  /**
   * O ladrilho de uma textura para a PRÉVIA do pincel, se já está pronto;
   * senão começa a fazê-lo e devolve `null` (a prévia sai na cor neutra).
   */
  ladrilhoParaPrevia: (id: string, importadas: readonly TexturaImportada[] | undefined) => Texture | null
  atualizar: (entrada: EntradaDasTexturas | null) => void
  /**
   * A pintura desta entrada num contêiner NOVO, sem mexer no palco: a imagem
   * exportada pinta a do mapa dela (sem os itens do mestre) antes de trocar a
   * cena. `null` = nada a pintar (ou o palco desmontou). Quem pede solta com
   * `soltarPintura`.
   */
  pintarAParte: (entrada: EntradaDasTexturas) => Promise<Container | null>
  /** A pintura desta entrada para desenhar aos pedaços do mundo (o andar de baixo do editor, `andarDeBaixo/`). `null` = nada a pintar. */
  pintarPorPartes: (entrada: EntradaDasTexturas, opcoes: OpcoesPorPartes) => Promise<PinturaPorPartes | null>
  /**
   * O pedaço do mundo à vista (`vistaDaCamera`); `null` = sem recorte. A
   * textura repetida do palco cobre só o que está na tela: o Pixi passa a
   * área mascarada por uma textura do tamanho dela NA TELA, sem recortar na
   * janela (`MaskFilter`, `clipToViewport: false`), e um balde num continente
   * a 100% pedia 16384 x 8192 px — a placa recusa e a tela do mestre fica
   * vazia. Quem move a câmera chama a cada mudança.
   */
  ajustarAVista: (vista: Caixa | null) => void
  /**
   * O cache dos pedaços do chão deste palco. O piso Desenhado do Chão e das
   * salas (`pisoDesenhado.ts`) pinta no MESMO cache: o teto de 64 MB de placa
   * é um só (CONTRATO.md seção 5).
   */
  cacheDoChao: () => CacheDoChao
  destruir: () => void
}

/** O pedaço do mundo que a tela mostra com esta câmera (sem giro: o mundo só anda e escala). */
export function vistaDaCamera(camera: Camera, tela: { width: number; height: number }): Caixa {
  return {
    minX: -camera.x / camera.scale,
    minY: -camera.y / camera.scale,
    maxX: (tela.width - camera.x) / camera.scale,
    maxY: (tela.height - camera.y) / camera.scale,
  }
}

/**
 * Leva a área repetida para o pedaço da caixa da pintura que está à vista. A
 * máscara continua do tamanho da pintura (só recorta quem é mascarado), e o
 * ladrilho segue preso à origem do mundo: mover a vista não desliza o desenho.
 */
function recortarNaVista(repetida: TilingSprite, caixa: Caixa, vista: Caixa | null): void {
  // Pixel inteiro para fora: a borda da tela nunca cai meio pixel antes do fim da textura.
  const minX = vista === null ? caixa.minX : Math.max(caixa.minX, Math.floor(vista.minX))
  const minY = vista === null ? caixa.minY : Math.max(caixa.minY, Math.floor(vista.minY))
  const maxX = vista === null ? caixa.maxX : Math.min(caixa.maxX, Math.ceil(vista.maxX))
  const maxY = vista === null ? caixa.maxY : Math.min(caixa.maxY, Math.ceil(vista.maxY))
  repetida.visible = maxX > minX && maxY > minY
  if (!repetida.visible) return
  repetida.position.set(minX, minY)
  repetida.setSize(maxX - minX, maxY - minY)
  repetida.tilePosition.set(-minX, -minY)
}

/**
 * Solta uma pintura: a repetição sai (o ladrilho fica no cache) e a máscara,
 * que é só desta pintura, vai com a tela dela. Os filhos saem do contêiner.
 */
export function soltarPintura(alvo: Container): void {
  for (const filho of alvo.removeChildren()) {
    if (filho instanceof TilingSprite) {
      filho.mask = null
      filho.destroy()
    } else if (filho instanceof Sprite && !filho.destroyed) {
      filho.texture.destroy(true)
      filho.destroy()
    } else {
      // Meio-Termo (MT7): o chão em pedaços solta os pedaços (o cache os guarda) e o ladrilho por baixo.
      chaoDoGrupo(filho)?.soltar()
    }
  }
}

/** Os pixels de um ladrilho pronto, lidos da tela dele (o do catálogo e o importado nascem numa tela 2D). */
/** Os pixels de que o ladrilho foi feito: ler de volta a tela dele custava uns 330 ms ao abrir um mapa. */
const deOndeVeio = new WeakMap<Texture, ImagemDoLadrilho>()

function pixelsDaTelaDoLadrilho(ladrilho: Texture): ImagemDoLadrilho | null {
  const feitoDe = deOndeVeio.get(ladrilho)
  if (feitoDe !== undefined) return feitoDe
  const tela: unknown = ladrilho.source.resource
  if (typeof HTMLCanvasElement === 'undefined' || !(tela instanceof HTMLCanvasElement) || tela.width !== tela.height || tela.width === 0) return null
  const g = tela.getContext('2d')
  if (g === null) return null
  return { lado: tela.width, pixels: g.getImageData(0, 0, tela.width, tela.height).data }
}

/** Marca no relógio da página (o e2e mede a primeira pintura e o chão pronto por elas). */
function marcar(nome: string): void {
  if (typeof performance !== 'undefined' && typeof performance.mark === 'function') performance.mark(nome)
}

/**
 * A medida do ladrilho de uma textura: px do protótipo do relevo (o número,
 * as de continente) ou casas da grade (`{ casas }`, as de chão de masmorra:
 * a tábua do convés tem de ter a largura certa contra a casa em qualquer mapa).
 */
export type MedidaDoLadrilho = number | { readonly casas: number }

/** Lado do ladrilho no mundo: a escala da textura no metro do relevo (nunca menor que umas células), ou as casas dela. */
export function ladoDoLadrilhoNoMundo(mapa: Pick<MapData, 'width' | 'height' | 'grid'>, medida: MedidaDoLadrilho): number {
  if (typeof medida !== 'number') return medida.casas * mapa.grid
  return Math.max(medida * unidadeDoRelevo(mapa), LADRILHO_MINIMO_EM_CELULAS * mapa.grid)
}

/** A medida do ladrilho de uma textura: as casas dela, a escala do catálogo, ou a fixa da importada. */
export function escalaDaTextura(id: string): MedidaDoLadrilho {
  const textura = texturaDoCatalogo(id)
  if (textura?.casas !== undefined) return { casas: textura.casas }
  return textura?.escala ?? ESCALA_DA_IMPORTADA
}

/** A textura de pixels já prontos, repetível e com mipmap. */
function texturaDoLadrilho(tela: HTMLCanvasElement): Texture {
  return new Texture({ source: new CanvasSource({ resource: tela, autoGenerateMipmaps: true, addressMode: 'repeat', scaleMode: 'linear' }) })
}

function telaComPixels(pixels: Uint8ClampedArray, lado: number): HTMLCanvasElement | null {
  const tela = document.createElement('canvas')
  tela.width = lado
  tela.height = lado
  const g = tela.getContext('2d')
  if (g === null) return null
  g.putImageData(new ImageData(new Uint8ClampedArray(pixels), lado, lado), 0, 0)
  return tela
}

function carregarImagem(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolver) => {
    const img = new Image()
    img.onload = () => resolver(img)
    img.onerror = () => resolver(null)
    img.src = src
  })
}

/** O ladrilho de uma textura do catálogo (gerado em fatias) ou importada (a imagem dela). */
async function ladrilhoPadrao(id: string, importada: TexturaImportada | undefined, cancelado: () => boolean): Promise<Texture | null> {
  if (importada !== undefined) {
    const img = await carregarImagem(importada.imagem)
    if (img === null || cancelado()) return null
    const tela = document.createElement('canvas')
    tela.width = LADO_DO_LADRILHO
    tela.height = LADO_DO_LADRILHO
    const g = tela.getContext('2d')
    if (g === null) return null
    g.drawImage(img, 0, 0, LADO_DO_LADRILHO, LADO_DO_LADRILHO)
    return texturaDoLadrilho(tela)
  }
  const textura = texturaDoCatalogo(id)
  if (textura === null) return null
  // O lado em pixels é o da textura (as de período longo têm ladrilho maior);
  // a repetida acerta o tamanho no mundo pela largura do ladrilho (`montarPlano`).
  const lado = textura.lado ?? LADO_DO_LADRILHO
  // A embutida é pintada no worker (caça 12/11, O3: o calçamento tomava ~880 ms da thread ao abrir o Reino de Goa);
  // a do pacote, ou sem worker, em fatias aqui. O ladrilho é o mesmo, byte a byte.
  const fora = textura.origem === 'embutida' ? () => ladrilhoNoWorker(id, lado) : undefined
  const pixels = await pixelsEmFatias(textura.cor, lado, cancelado, FATIA_DO_LADRILHO_MS, 1, fora)
  if (pixels === null) return null
  const tela = telaComPixels(pixels, lado)
  if (tela === null) return null
  const pronto = texturaDoLadrilho(tela)
  // Só o ladrilho opaco: no transparente a tela arredonda a cor pela opacidade, e o pedaço sairia outro.
  if (ehOpaco(pixels)) deOndeVeio.set(pronto, { lado, pixels })
  return pronto
}

function ehOpaco(pixels: Uint8ClampedArray): boolean {
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i] !== 255) return false
  return true
}

const SEM_ITENS: readonly never[] = []
const NADA_FALTA: ReadonlySet<string> = new Set()

const usadasNoPlano = (plano: PlanoDasTexturas): string[] => [...new Set(plano.camadas.map((c) => c.textura))]

function mesmosItens<T>(a: readonly T[], b: readonly T[]): boolean {
  return a === b || (a.length === b.length && a.every((item, i) => item === b[i]))
}

/** Uma textura repetida do palco e a caixa inteira da pintura dela (o recorte na vista sai dessa caixa). */
interface Recortavel {
  repetida: TilingSprite
  caixa: Caixa
  /** Meio-Termo: os pedaços do chão por cima da repetida (que vira o placeholder). */
  chao?: ChaoEmPedacos
}

/** O que está no palco (ou saindo): a entrada, a versão do catálogo, o estilo e, quando preciso, a assinatura das formas. */
interface Pedida {
  entrada: EntradaDasTexturas
  versao: number
  /** `estiloDaPintura()`: ligar ou desligar o Meio-Termo, ou o chão leve, pinta de novo. */
  estilo: string
  formas?: string
}

/** O estilo da pintura do palco: o do mapa e, por cima, o "Chão leve" deste aparelho (`stores/chaoLeveStore.ts`). */
function estiloDaPintura(): string {
  // Desenhado: cada chão que fica pronto (`versaoDoDesenhado`) pinta de novo, agora com ele no lugar do Atual.
  const estilo = desenhadoLigado() ? `${versaoDoEstilo()}#d${versaoDoDesenhado()}` : versaoDoEstilo()
  return chaoLeveLigado() ? `${estilo}#chao-leve` : estilo
}

/** Assinatura das formas que o balde enche: o conteúdo, para quando as referências mudam sem mudar nada (o jogador). */
function assinaturaDasFormas(e: EntradaDasTexturas): string {
  return JSON.stringify([e.regioes.map((r) => [r.id, r.filled, r.points]), e.desenhos])
}

function mesmasImportadas(a: readonly TexturaImportada[], b: readonly TexturaImportada[]): boolean {
  return a.length === b.length && a.every((t, i) => t === b[i] || (t.id === b[i].id && t.imagem === b[i].imagem))
}

/**
 * Mesma pintura? Passos e importadas pelo conteúdo. Regiões e desenhos (só
 * com balde) item a item pela referência — o editor guarda a mesma referência
 * do que não mudou —, e pelo conteúdo quando ela muda: o mapa do jogador chega
 * novo a cada mensagem, e cada passo da ficha repintaria tudo à toa.
 */
function mesmaPintura(pedida: Pedida, b: EntradaDasTexturas, versaoB: number): boolean {
  const a = pedida.entrada
  if (a.cena !== b.cena || pedida.versao !== versaoB || pedida.estilo !== estiloDaPintura()) return false
  if (a.mapa.width !== b.mapa.width || a.mapa.height !== b.mapa.height || a.mapa.grid !== b.mapa.grid) return false
  // Trocar "Manchas do chão" pinta de novo (os pedaços do chão mudam de chave).
  if ((a.mapa.manchasDoChao === true) !== (b.mapa.manchasDoChao === true)) return false
  if (!mesmasImportadas(a.importadas ?? SEM_ITENS, b.importadas ?? SEM_ITENS)) return false
  if (a.passos !== b.passos && assinaturaDasTexturas(a.passos) !== assinaturaDasTexturas(b.passos)) return false
  // A sala por cima da textura (passo `sala`) segue a forma da sala, como o balde.
  const temBalde = (b.passos ?? []).some((p) => p.tipo === 'balde' || p.tipo === 'sala' || p.tipo === 'esvaziar')
  if (!temBalde || (mesmosItens(a.regioes, b.regioes) && mesmosItens(a.desenhos, b.desenhos))) return true
  pedida.formas ??= assinaturaDasFormas(a)
  const formas = assinaturaDasFormas(b)
  if (formas !== pedida.formas) return false
  // O mesmo conteúdo em referências novas: guarda as novas, e a próxima conferência sai barata.
  pedida.entrada = b
  return true
}

/**
 * O palco dá para a vitrine? Renderer com tela e o que ela chama, e ticker que aceita
 * a passada. Sem isso (renderer falso dos testes de componente, Pixi que não iniciou),
 * as camadas ficam direto na `camada`, como antes da F7, em vez de derrubar o canvas.
 */
function palcoUsavel(palco: OpcoesDasTexturas['palco']): palco is NonNullable<OpcoesDasTexturas['palco']> {
  if (palco === undefined) return false
  const r = palco.renderer as Partial<Renderer> | undefined
  return r?.screen !== undefined && typeof r.render === 'function' && typeof palco.ticker?.add === 'function'
}

export function createTexturasRenderer(opcoes: OpcoesDasTexturas = {}): TexturasRenderer {
  /** Onde as camadas são montadas: a própria `camada` (sem palco) ou a pilha que a vitrine compõe. */
  const pilha = new Container()
  pilha.eventMode = 'none'
  pilha.label = 'texturas'
  /** Pedaço da tela à vista e a área composta da última composição (a vitrine recorta a pilha nelas). */
  const recortarPilha = (vistaDaTela: Caixa, mundo: Caixa) => {
    for (const { repetida, caixa, chao } of noPalco) {
      recortarNaVista(repetida, caixa, mundo)
      chao?.ajustar(vistaDaTela, mundo)
    }
  }
  /** Um ladrilho da vitrine: a repetida e a área das máscaras ficam presas a ele (a textura do filtro fica do tamanho do ladrilho). */
  const limitarPilha = (mundo: Caixa) => {
    for (const { repetida, caixa, chao } of noPalco) {
      recortarNaVista(repetida, caixa, mundo)
      chao?.limitarFiltro(mundo)
    }
  }
  const vitrine: Vitrine | null = palcoUsavel(opcoes.palco) ? criarVitrine({ ...opcoes.palco, fonte: pilha, recortar: recortarPilha, limitar: limitarPilha }) : null
  const camada = vitrine?.camada ?? pilha
  const esperaMs = opcoes.esperaMs ?? ESPERA_DAS_TEXTURAS_MS
  const rasterizar = opcoes.rasterizar ?? rasterizarTexturas
  const ladrilho = opcoes.ladrilho ?? ladrilhoPadrao
  const mascaraDe = opcoes.mascara ?? ((tela: HTMLCanvasElement) => Texture.from(tela, true))
  const pixelsDoLadrilho = opcoes.pixelsDoLadrilho ?? pixelsDaTelaDoLadrilho
  /** Meio-Termo: os pedaços do chão, criados na primeira pintura com a chave ligada. */
  let cacheDoChao: CacheDoChao | null = opcoes.cacheDoChao ?? null
  /** Os pixels lidos de cada ladrilho pronto (uma leitura por ladrilho). */
  const pixelsLidos = new WeakMap<Texture, ImagemDoLadrilho | null>()

  /** Ladrilhos já feitos, por id (a importada pelo id, que é único por imagem). */
  const ladrilhos = new Map<string, Promise<Texture | null>>()
  /** Os que já ficaram prontos (a prévia precisa deles na hora, sem esperar). */
  const prontos = new Map<string, Texture>()
  /** Muda quando o catálogo muda (pacote novo): a pintura sai de novo com as texturas que chegaram. */
  let versaoDoCatalogo = 0
  let destruido = false
  let geracao = 0
  let espera: ReturnType<typeof setTimeout> | null = null
  /** O que está no palco agora (ou sendo pintado), para não pintar de novo o mesmo. */
  let pedida: Pedida | null = null
  let cenaNoPalco: string | null = null
  let visivel = false
  /** A geração que está no palco. */
  let assentada = 0
  /** As texturas que o palco usa agora. */
  let texturasNoPalco: readonly string[] = []
  /** Quando foi o último pedido (`naHora`). */
  let ultimoPedido = -Infinity
  let ultimaEntrada: EntradaDasTexturas | null = null
  /**
   * Ladrilhos que saíram do cache (pacote novo) mas ainda podem estar no
   * palco: o TilingSprite segue apontando para eles até a repintura, e o
   * Pixi lê a fonte do ladrilho a cada quadro (destruído = erro no laço de
   * render, e a tela congela). Só são destruídos quando `limparPalco` tira as
   * camadas que os usavam.
   */
  const descartados: Promise<Texture | null>[] = []
  /** O último ladrilho entregue à prévia do pincel: o traço em curso pode estar desenhando com ele. */
  let ladrilhoDaPrevia: Texture | null = null
  /** O pedaço do mundo à vista (`ajustarAVista`) e as repetidas do palco que se recortam nele. */
  let vista: Caixa | null = null
  let noPalco: Recortavel[] = []

  const pararDeOuvir = assinarTexturas(() => {
    // As do pacote saem do cache (a cor pode ter mudado); as embutidas ficam.
    for (const [id, promessa] of [...ladrilhos]) {
      if (texturaDoCatalogo(id)?.origem !== 'embutida' && !id.startsWith('importada:')) {
        descartados.push(promessa)
        ladrilhos.delete(id)
        prontos.delete(id)
      }
    }
    versaoDoCatalogo += 1
    if (ultimaEntrada !== null) atualizar(ultimaEntrada)
  })
  /** Trocar o "Chão leve" repinta o chão na hora, sem recarregar (`estiloDaPintura` muda). */
  const pararDeOuvirChaoLeve = useChaoLeveStore.subscribe((agora, antes) => {
    if (agora.ligado !== antes.ligado && ultimaEntrada !== null) atualizar(ultimaEntrada)
  })
  /** Desenhado: um chão chegou; quem estava no Atual no lugar dele pinta de novo (`estiloDaPintura` mudou). */
  const pararDeOuvirDesenhado = assinarDesenhado(() => {
    if (desenhadoLigado() && ultimaEntrada !== null) atualizar(ultimaEntrada)
  })
  /** Desenhado com "Chão leve": a base-1 reduzida a 256 px, repetida (CONTRATO.md seção 5, o ladrilho de espera). */
  const ladrilhosLeves = new Map<ChaoCarregado, Texture>()

  function ladrilhoLeve(c: ChaoCarregado): Texture | null {
    const pronto = ladrilhosLeves.get(c)
    if (pronto !== undefined) return pronto
    const base = mipDoLadrilho(c.bases[0], 1)
    const tela = typeof document === 'undefined' ? null : telaComPixels(base.pixels, base.lado)
    if (tela === null) return null
    const textura = texturaDoLadrilho(tela)
    ladrilhosLeves.set(c, textura)
    return textura
  }

  /** Destrói os ladrilhos descartados, menos o da prévia (fica para a próxima vez, ou para o `destruir`). */
  function soltarDescartados(): void {
    for (const promessa of descartados.splice(0)) {
      void promessa.then((t) => {
        if (t === null || t.destroyed) return
        if (t === ladrilhoDaPrevia && !destruido) descartados.push(promessa)
        else t.destroy(true)
      })
    }
  }

  function assentar(): void {
    assentada = geracao
    opcoes.aoAssentar?.(NADA_FALTA)
  }

  function mudarVisibilidade(agora: boolean): void {
    if (agora === visivel) return
    visivel = agora
    opcoes.aoMudarVisibilidade?.(agora)
  }

  function limparPalco(): void {
    noPalco = []
    texturasNoPalco = []
    soltarPintura(pilha)
    vitrine?.sujar('ja')
    // Nenhuma camada usa mais os ladrilhos que o pacote novo aposentou.
    soltarDescartados()
    mudarVisibilidade(false)
  }

  function obterLadrilho(id: string, importadas: readonly TexturaImportada[] | undefined, cancelado: () => boolean): Promise<Texture | null> {
    const existente = ladrilhos.get(id)
    if (existente !== undefined) return existente
    const importada = importadas?.find((t) => t.id === id)
    const promessa = ladrilho(id, importada, cancelado).then(
      (t) => {
        // Falhou (imagem quebrada, palco desmontado): sai do cache para a próxima pintura tentar de novo.
        if (t === null) ladrilhos.delete(id)
        else if (ladrilhos.get(id) === promessa) prontos.set(id, t)
        return t
      },
      (erro: unknown) => {
        // Lançou (cor de fora que lança): a promessa rejeitada também sai do cache, senão toda pintura seguinte falharia igual.
        if (ladrilhos.get(id) === promessa) ladrilhos.delete(id)
        throw erro
      },
    )
    ladrilhos.set(id, promessa)
    return promessa
  }

  function escalaDe(id: string): MedidaDoLadrilho {
    return escalaDaTextura(id)
  }

  /** `sangria`: a imagem exportada, em que o chão da beira do mapa passa um pouco dela (`planoDasTexturas.ts`). */
  function planoDe(entrada: EntradaDasTexturas, sangria?: Caixa): PlanoDasTexturas | null {
    const importadas = new Set((entrada.importadas ?? []).map((t) => t.id))
    return planoDasTexturas(entrada.passos, entrada.regioes, entrada.desenhos, (id) => importadas.has(id) || texturaDoCatalogo(id) !== null, { sangria, doChao: entrada.doChao })
  }

  /** Ladrilhos e máscaras do plano, prontos para montar; `null` = cancelado no meio. */
  async function prepararPlano(
    plano: PlanoDasTexturas,
    entrada: EntradaDasTexturas,
    cancelado: () => boolean,
  ): Promise<{ ladrilhoDe: Map<string, Texture | null>; mascaras: HTMLCanvasElement[] } | null> {
    const ladrilhoDe = await ladrilhosDoPlano(plano, entrada)
    if (cancelado()) return null
    const mascaras = await rasterizar(plano, cancelado)
    if (cancelado() || mascaras === null) return null
    return { ladrilhoDe, mascaras }
  }

  async function ladrilhosDoPlano(plano: PlanoDasTexturas, entrada: EntradaDasTexturas): Promise<Map<string, Texture | null>> {
    const usadas = usadasNoPlano(plano)
    // O ladrilho só desiste com o palco desmontado: a edição seguinte reaproveita o que já está saindo.
    const feitos = await Promise.all(usadas.map((id) => obterLadrilho(id, entrada.importadas, () => destruido)))
    return new Map(usadas.map((id, i) => [id, feitos[i]]))
  }

  /**
   * As texturas do plano que ainda não têm ladrilho, quando vale entrar sem elas: há pintura desta cena na tela, e nada do que ela mostra
   * sumiria. Sem isto, levar um lugar com o chão dele ainda chegando deixava a grama pronta no canto velho até a última textura sair.
   */
  function faltamNoPalco(plano: PlanoDasTexturas, entrada: EntradaDasTexturas): ReadonlySet<string> {
    if (pilha.children.length === 0 || cenaNoPalco !== entrada.cena) return NADA_FALTA
    const faltam = new Set(usadasNoPlano(plano).filter((id) => !prontos.has(id)))
    return texturasNoPalco.some((id) => faltam.has(id)) ? NADA_FALTA : faltam
  }

  /**
   * Meio-Termo (MT7): o chão de uma textura neste mapa, lido dos pixels do
   * ladrilho pronto. `null` = sem pixels (ladrilho de teste, tela sem 2D): a
   * camada fica só com o ladrilho repetido, como hoje. `manchas` (a chave
   * "Manchas do chão" do mapa) entra na chave dos pedaços: o pedaço pintado
   * com manchas nunca serve ao mapa sem elas, e vice-versa.
   */
  function chaoDaCamada(id: string, ladrilho: Texture, lado: number, manchas: boolean, cena: string, grid: number): { chave: string; chao: ChaoDoPedaco } | null {
    // Desenhado: o chão do pacote, se já chegou; senão o Meio-Termo de hoje até o aviso do carregador.
    const desenhado = desenhadoLigado() ? chaoDesenhadoDoApp(id) : null
    const carregado = desenhado === null ? null : pedirChaoDesenhado(desenhado, cena)
    if (desenhado !== null && carregado !== null) {
      return { chave: `desenhado:${desenhado}#${grid}#${versaoDoEstilo()}`, chao: chaoParaPintar(carregado, grid, null) }
    }
    let pixels = pixelsLidos.get(ladrilho)
    if (pixels === undefined) {
      pixels = pixelsDoLadrilho(ladrilho)
      pixelsLidos.set(ladrilho, pixels)
    }
    if (pixels === null) return null
    const textura = texturaDoCatalogo(id)
    // A vida (tom largo, moitas e touceiras por posição) é da textura: a chave do pedaço não muda, o catálogo embutido é fixo.
    const chao: ChaoDaTextura = { ladrilho: pixels, ladoNoMundo: lado, semente: sementeDoChao(id), torcao: torcaoDaTextura(textura), manchas, vida: vidaDaTextura(textura) }
    return { chave: `${id}#${versaoDoCatalogo}#${lado}#${versaoDoEstilo()}#${manchas ? 'manchas' : 'liso'}`, chao }
  }

  /**
   * Cada camada do plano (a textura repetida vista pela máscara dela) dentro
   * de `alvo`, recortada em `vista` (`null` = a pintura inteira, a do PNG).
   * Devolve cada repetida com a caixa da pintura dela, para recortar de novo.
   */
  function montarPlano(
    alvo: Container,
    plano: PlanoDasTexturas,
    entrada: EntradaDasTexturas,
    { ladrilhoDe, mascaras }: { ladrilhoDe: Map<string, Texture | null>; mascaras: HTMLCanvasElement[] },
    vista: Caixa | null,
    meioTermo = false,
    leveDesenhado = false,
    noPalco = true,
  ): Recortavel[] {
    const montadas: Recortavel[] = []
    plano.camadas.forEach((c, i) => {
      const doCatalogo = ladrilhoDe.get(c.textura)
      const tela = mascaras[i]
      // Onde a textura existe: com sangria, a máscara passa do mapa e ela não.
      const caixa = c.noMapa ?? c.caixa
      if (doCatalogo === null || doCatalogo === undefined || tela === undefined) return
      let tile = doCatalogo
      let lado = ladoDoLadrilhoNoMundo(entrada.mapa, escalaDe(c.textura))
      // Desenhado + "Chão leve": o ladrilho base-1 do pacote, repetido (8 casas), sem pedaços.
      const idLeve = leveDesenhado ? chaoDesenhadoDoApp(c.textura) : null
      const leve = idLeve === null ? null : pedirChaoDesenhado(idLeve, mapaDoCarregador(entrada))
      const tileLeve = leve === null ? null : ladrilhoLeve(leve)
      if (leve !== null && tileLeve !== null) {
        tile = tileLeve
        lado = leve.textura.base.periodoCasas * entrada.mapa.grid
      }
      const repetida = new TilingSprite({ texture: tile })
      repetida.tileScale.set(lado / tile.width)
      // A grade dos ladrilhos parte da origem do mundo (`recortarNaVista`):
      // pintar mais (a caixa cresce) não desliza a floresta que já estava lá.
      recortarNaVista(repetida, caixa, vista)
      const mascara = new Sprite(mascaraDe(tela))
      mascara.position.set(c.caixa.minX, c.caixa.minY)
      mascara.scale.set(1 / plano.escala)
      const doChao = meioTermo ? chaoDaCamada(c.textura, tile, lado, entrada.mapa.manchasDoChao === true, mapaDoCarregador(entrada), entrada.mapa.grid) : null
      if (doChao !== null) {
        // Meio-Termo: os pedaços por posição por cima da repetida, os dois pela mesma máscara.
        cacheDoChao ??= new CacheDoChao({ fora: pedacoNoWorker })
        // A máscara entra como filtro com a área presa à vista (`mascaraNaVista`, pedacosDoChao.ts), não por
        // `setMask`: os pedaços passam da vista, e a textura do filtro chegava a 8192 px por camada a cada quadro.
        const chao = montarChaoEmPedacos({ cache: cacheDoChao, chaveDoChao: doChao.chave, chao: doChao.chao, caixa, repetida, vista, mascara, aoFicarPronto: () => marcar('chao:pronto'), aoMudar: () => { if (noPalco) vitrine?.sujar('aos-poucos') } })
        alvo.addChild(chao.grupo, mascara)
        montadas.push({ repetida, caixa, chao })
        return
      }
      alvo.addChild(repetida, mascara)
      repetida.setMask({ mask: mascara, channel: 'alpha' })
      montadas.push({ repetida, caixa })
    })
    return montadas
  }

  /** A pintura pronta toma o lugar da que está no palco. */
  function porNoPalco(plano: PlanoDasTexturas, entrada: EntradaDasTexturas, pronto: { ladrilhoDe: Map<string, Texture | null>; mascaras: HTMLCanvasElement[] }): void {
    limparPalco()
    // "Chão leve" (deste aparelho): o chão sai no ladrilho repetido do desenho de linhas, sem os pedaços.
    noPalco = montarPlano(pilha, plano, entrada, pronto, vista, meioTermoLigado() && !chaoLeveLigado(), desenhadoLigado() && chaoLeveLigado())
    texturasNoPalco = usadasNoPlano(plano).filter((id) => (pronto.ladrilhoDe.get(id) ?? null) !== null)
    vitrine?.sujar('ja')
    cenaNoPalco = entrada.cena
    marcar('texturas:no-palco')
    mudarVisibilidade(pilha.children.length > 0)
  }

  async function pintar(entrada: EntradaDasTexturas, minha: number): Promise<void> {
    const cancelado = () => destruido || minha !== geracao
    const inicio = performance.now()
    const plano = planoDe(entrada)
    if (plano === null) {
      limparPalco()
      cenaNoPalco = entrada.cena
      assentar()
      return
    }
    const faltam = faltamNoPalco(plano, entrada)
    if (faltam.size === 0) {
      const pronto = await prepararPlano(plano, entrada, cancelado)
      if (pronto === null) return
      porNoPalco(plano, entrada, pronto)
    } else {
      const mascaras = await rasterizar(plano, cancelado)
      if (cancelado() || mascaras === null) return
      porNoPalco(plano, entrada, { ladrilhoDe: new Map(prontos), mascaras })
      opcoes.aoAssentar?.(faltam)
      const ladrilhoDe = await ladrilhosDoPlano(plano, entrada)
      if (cancelado()) return
      porNoPalco(plano, entrada, { ladrilhoDe, mascaras })
    }
    opcoes.aoGerar?.({ ms: performance.now() - inicio, camadas: plano.camadas.length, pixels: pixelsDoPlano(plano) })
    assentar()
  }

  function cancelarEspera(): void {
    if (espera !== null) clearTimeout(espera)
    espera = null
  }

  function atualizar(entrada: EntradaDasTexturas | null): void {
    if (destruido) return
    ultimaEntrada = entrada
    if (entrada === null || entrada.passos === undefined || entrada.passos.length === 0) {
      cancelarEspera()
      geracao += 1
      pedida = null
      limparPalco()
      cenaNoPalco = entrada?.cena ?? null
      assentar()
      return
    }
    if (pedida !== null && mesmaPintura(pedida, entrada, versaoDoCatalogo)) {
      if (assentada === geracao) opcoes.aoAssentar?.(NADA_FALTA)
      return
    }
    const maoParada = opcoes.naHora === true && performance.now() - ultimoPedido > ESPERA_DAS_TEXTURAS_MS
    ultimoPedido = performance.now()
    const cenaNova = cenaNoPalco !== entrada.cena
    // Cena nova: a pintura da anterior sai NA HORA (não fica por cima do mapa novo).
    if (cenaNova) limparPalco()
    pedida = { entrada, versao: versaoDoCatalogo, estilo: estiloDaPintura() }
    cancelarEspera()
    geracao += 1
    const minha = geracao
    const comecar = () => {
      espera = null
      pintar(entrada, minha).catch((erro: unknown) => {
        // Pintura que quebrou no meio não pode travar as próximas: a mesma entrada tenta de novo.
        if (minha === geracao) pedida = null
        console.warn('[texturas] a pintura falhou', erro)
      })
    }
    // Sem nada no palco (abriu a cena) não há o que esperar; na edição, espera a mão parar.
    if (cenaNova || pilha.children.length === 0) comecar()
    else espera = setTimeout(comecar, maoParada ? LOGO_DEPOIS_MS : esperaMs)
  }

  async function pintarAParte(entrada: EntradaDasTexturas): Promise<Container | null> {
    if (destruido || entrada.passos === undefined || entrada.passos.length === 0) return null
    const { width, height, grid } = entrada.mapa
    const plano = planoDe(entrada, { minX: 0, minY: 0, maxX: width * grid, maxY: height * grid })
    if (plano === null) return null
    const parado = () => destruido
    const alvo = new Container()
    alvo.eventMode = 'none'
    alvo.label = 'texturas-a-parte'
    try {
      const pronto = await prepararPlano(plano, entrada, parado)
      if (pronto === null) {
        alvo.destroy()
        return null
      }
      const montadas = montarPlano(alvo, plano, entrada, pronto, null, meioTermoLigado())
      // Meio-Termo: a imagem só sai com os pedaços da pintura inteira prontos (desligado, nada a esperar).
      if (montadas.some((m) => m.chao !== undefined)) {
        await Promise.all(montadas.map((m) => m.chao?.pronto()))
        if (destruido) {
          soltarPintura(alvo)
          alvo.destroy()
          return null
        }
      }
      return alvo
    } catch (erro: unknown) {
      // Como o `gerarAParte` do relevo: o PNG sai sem a textura em vez de não sair (o palco faz o mesmo no `.catch` do `pintar`).
      soltarPintura(alvo)
      alvo.destroy()
      console.warn('[texturas] a pintura da imagem falhou', erro)
      return null
    }
  }

  async function pintarPorPartes(entrada: EntradaDasTexturas, { leve, mundo }: OpcoesPorPartes): Promise<PinturaPorPartes | null> {
    if (destruido) return null
    const plano = planoDe(entrada)
    const pronto = plano === null ? null : await prepararPlano(plano, entrada, () => destruido)
    if (plano === null || pronto === null) return null
    const alvo = new Container()
    alvo.eventMode = 'none'
    alvo.label = 'texturas-por-partes'
    // Fora do palco: os pedaços que chegam aqui não mandam a vitrine do andar em edição compor de novo.
    const montadas = montarPlano(alvo, plano, entrada, pronto, NADA_A_VISTA, meioTermoLigado() && !leve, desenhadoLigado() && leve, false)
    return {
      camada: alvo,
      preparar: async (parte) => {
        for (const { repetida, caixa, chao } of montadas) {
          recortarNaVista(repetida, caixa, parte)
          chao?.ajustar(mundo, parte)
        }
        await Promise.all(montadas.map((m) => m.chao?.pronto()))
      },
      soltar: () => {
        soltarPintura(alvo)
        alvo.destroy()
      },
    }
  }

  return {
    camada,
    atualizar,
    pintarAParte,
    pintarPorPartes,
    ajustarAVista: (agora) => {
      vista = agora
      // Com a vitrine, quem recorta é ela, na hora de compor (tela + margem, `recortarPilha`).
      if (vitrine !== null) return
      for (const { repetida, caixa, chao } of noPalco) {
        recortarNaVista(repetida, caixa, vista)
        chao?.ajustar(vista)
      }
    },
    cacheDoChao: () => {
      cacheDoChao ??= new CacheDoChao({ fora: pedacoNoWorker })
      return cacheDoChao
    },
    ladrilhoParaPrevia: (id, importadas) => {
      if (destruido) return null
      const pronto = prontos.get(id)
      ladrilhoDaPrevia = pronto ?? null
      if (pronto !== undefined) return pronto
      if (importadas?.some((t) => t.id === id) || texturaDoCatalogo(id) !== null) void obterLadrilho(id, importadas, () => destruido)
      return null
    },
    destruir: () => {
      destruido = true
      cancelarEspera()
      pararDeOuvir()
      pararDeOuvirChaoLeve()
      pararDeOuvirDesenhado()
      limparPalco()
      for (const t of ladrilhosLeves.values()) t.destroy(true)
      ladrilhosLeves.clear()
      // `destruido` já está ligado: o `limparPalco` acima soltou também o da prévia.
      for (const promessa of ladrilhos.values()) void promessa.then((t) => t?.destroy(true))
      ladrilhos.clear()
      prontos.clear()
      // Os pedaços do chão já foram soltos pelo `limparPalco`: o cache destrói todos.
      cacheDoChao?.destruir()
      vitrine?.destruir()
      pilha.destroy()
    },
  }
}

