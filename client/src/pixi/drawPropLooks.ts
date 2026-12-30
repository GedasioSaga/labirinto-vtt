import { Container, Sprite, Text, Texture } from 'pixi.js'
import type { MapData, Prop } from '../types/map'
import { propPlayerImage, propPlayerLabel } from '../lib/propPlayerLook'
import { ehRefDeMidia, type ResolverDeImagem } from '../lib/midia'
import { rotationToRadians } from '../lib/itemTransform'
import { screenLabelSizing } from './screenLabel'
import { textureFromDataUrl } from './tokenPhotoSprite'
import { WALL_COLOR } from './drawWalls'
import { createEstrelasDosItens, type EstrelaDoItem, type EstrelasDosItens } from './estrelasDosItens'
import { ehEstrelaDeItem } from '../lib/itemNoMapa'
import { createVideosDosObjetos, type VideoNoMapa, type VideosDosObjetos } from './videosDosObjetos'
import {
  criarImagemNaPintura,
  destruirImagemNaPintura,
  encaixarImagemNaPintura,
  imagemMostradaNaPintura,
  trocarMidiaDaPintura,
  type ImagemNaPintura,
} from './imagemDaPintura'

/**
 * OBJETO COM RÓTULO OU IMAGEM — o que a silhueta sozinha não diz, na tela do
 * JOGADOR. A silhueta chapada (`drawPropSilhouettes.ts`) continua sendo a forma
 * do móvel; por cima dela:
 * - o RÓTULO ("Guarda-roupa"), escrito no centro, reto (não gira com o móvel:
 *   é texto para ler), no mesmo fio claro da parede com contorno escuro, e com
 *   a mesma regra de zoom do nome da sala (`screenLabel.ts`);
 * - a IMAGEM, quando o mestre ligou "Mostrar imagem ao jogador": a cópia
 *   pequena que viajou, esticada ao tamanho e girada na rotação do editor —
 *   exatamente onde o sprite do mestre está;
 * - a IMAGEM DO ITEM NO CHÃO (entrega 5), buscada por referência de mídia
 *   (`imagemDaMesa`), inteira dentro da caixa do objeto (`fitPropSprite`);
 * - o VÍDEO posto no mapa (22/12/2026, item 29, `videosDosObjetos.ts`), no lugar da imagem.
 *
 * O recorte (`lib/fogFilter.ts`) já tirou o que o jogador não pode ver; aqui
 * a imagem ainda passa pela regra de `propPlayerLook.ts`, para que nada que não
 * seja a cópia auto-contida vire endereço carregado pelo navegador dele.
 */

export interface PropLooksCount {
  images: number
  labels: number
}

/** O nó em que a imagem do mestre deste objeto entra; `null` = no das imagens, por cima dos móveis. */
export type LugarDaImagem = (id: string) => Container | null

export interface PropLooksRenderer {
  /**
   * Redesenha rótulos e imagens dos objetos recebidos; o que saiu da lista sai
   * da tela. `imagemDaMesa` diz de onde vem a imagem do ITEM NO CHÃO (a URL da
   * sala no jogador, a ponte de arquivos na janela de teste); sem ele, o item
   * no chão fica só no toque, sem desenho. `lugarDaImagem`: o nó da imagem do mestre logo acima da peça dela, no meio dos móveis. `vistaDosMoveis`: na 3/4 a imagem sobe com o alto da peça.
   */
  draw: (images: Container, labels: Container, props: readonly Prop[], grid: number, cameraScale: number, imagemDaMesa?: ResolverDeImagem, lugarDaImagem?: LugarDaImagem, vistaDosMoveis?: MapData['vistaDosMoveis']) => PropLooksCount
  /** Só o zoom mudou: reescala e mostra/esconde os rótulos, sem refazer nada. */
  setCameraScale: (cameraScale: number) => void
  /** Nó da camada descartado (ou a tela desmontada): as estrelas e os vídeos deste desenhista saem do relógio. */
  destruir: () => void
}

/** Carrega a textura da cópia auto-contida; trocável no teste. */
export type PropTextureLoader = (dataUrl: string) => Promise<Texture>

/** Fonte do rótulo em fração da célula: menor que o nome da sala (0,3), é o nome de um móvel. */
const LABEL_FONT_PER_GRID = 0.25
const LABEL_MIN_FONT = 10
const LABEL_MAX_FONT = 20
/** Contorno escuro da letra: separa o fio claro de um chão claro. */
const LABEL_STROKE_COLOR = 0x000000
const LABEL_STROKE_WIDTH = 3

interface ImageView {
  sprite: Sprite
  /** A cópia que está (ou vai estar) no sprite: outra cópia pede carregamento novo. */
  data: string
  /** Geometria atual do objeto: a textura que chega depois se encaixa nela, não na do pedido. */
  prop: Prop
}

interface LabelView {
  text: Text
  fontSize: number
}

function labelFontSize(grid: number): number {
  const size = Number.isFinite(grid) && grid > 0 ? grid * LABEL_FONT_PER_GRID : LABEL_MIN_FONT
  return Math.min(LABEL_MAX_FONT, Math.max(LABEL_MIN_FONT, size))
}

/**
 * O tamanho do sprite na caixa do objeto, igual no editor (`drawProps.ts`) e
 * na tela do jogador: o objeto comum estica até a caixa, como sempre; o ITEM
 * NO CHÃO cabe INTEIRO nela, sem deformar — a espada comprida numa caixa
 * quadrada continua espada. Textura ainda vazia estica (não há proporção).
 */
export function fitPropSprite(sprite: Sprite, prop: Pick<Prop, 'width' | 'height' | 'item'>): void {
  const { width, height } = sprite.texture
  if (prop.item === undefined || width <= 1 || height <= 1) {
    sprite.width = prop.width
    sprite.height = prop.height
    return
  }
  sprite.scale.set(Math.min(prop.width / width, prop.height / height))
}

/** Tamanho e rotação do editor: âncora no centro, igual ao sprite do mestre (`drawProps.ts`). */
function placeImage(view: ImageView): void {
  const { sprite, prop } = view
  sprite.x = prop.x
  sprite.y = prop.y
  sprite.rotation = rotationToRadians(prop.rotation)
  fitPropSprite(sprite, prop)
}

/**
 * A imagem que o jogador vê no objeto: a do ITEM NO CHÃO (referência de mídia
 * resolvida pela tela, só a da forma `midia:<id>`) ou a cópia auto-contida do
 * "Mostrar imagem ao jogador". `undefined` = só a silhueta.
 */
function imagemDoObjeto(prop: Prop, imagemDaMesa: ResolverDeImagem | undefined): string | undefined {
  if (prop.item !== undefined) {
    const ref = prop.item.imagem
    return ehRefDeMidia(ref) && imagemDaMesa !== undefined ? (imagemDaMesa(ref) ?? undefined) : undefined
  }
  return propPlayerImage(prop.playerImage)
}

function sizeLabel(view: LabelView, cameraScale: number): void {
  const sizing = screenLabelSizing(view.fontSize, cameraScale)
  view.text.scale.set(sizing.scale)
  view.text.visible = sizing.visible
}

export function createPropLooksRenderer(loadTexture: PropTextureLoader = textureFromDataUrl, estrelasDaTela?: EstrelasDosItens, videosDaTela?: VideosDosObjetos): PropLooksRenderer {
  const imageViews = new Map<string, ImageView>()
  const labelViews = new Map<string, LabelView>()
  // ESTRELA DO ITEM: a da tela (um relógio para todas); sem ela (testes), uma própria, parada.
  const estrelas = estrelasDaTela ?? createEstrelasDosItens()
  const estrelaViews = new Map<string, EstrelaDoItem>()
  // VÍDEO NO MAPA: os da tela; sem eles (testes), uma instância própria, que não toca.
  const videos = videosDaTela ?? createVideosDosObjetos()
  const videoViews = new Map<string, VideoNoMapa>()
  // A PINTURA COM A IMAGEM DO MESTRE ("Imagem sua"): o recorte na janela da moldura, por id (`imagemDaPintura.ts`).
  const pinturaViews = new Map<string, { no: ImagemNaPintura; prop: Prop }>()
  let lastCameraScale = 1
  let lastGrid = 0
  let ultimaVista: MapData['vistaDosMoveis']

  function dropImage(id: string, view: ImageView): void {
    view.sprite.destroy()
    imageViews.delete(id)
  }

  function loadInto(view: ImageView): void {
    const { data } = view
    loadTexture(data)
      .then((texture) => {
        // Trocou de cópia, ou o objeto saiu da tela, durante o carregamento: a antiga não vence.
        if (view.sprite.destroyed || view.data !== data) return
        view.sprite.texture = texture
        placeImage(view)
      })
      .catch(() => {
        // Cópia que não decodifica deixa só a silhueta embaixo: a mesa não cai por uma imagem ruim.
      })
  }

  /**
   * ESTRELA DO ITEM (17/11/2026): o item que o mestre mostra como estrela
   * chega no recorte só com a marca e um nome (`itemDoBrilho`): a
   * estrela brilhando no lugar da imagem, na mesma camada, sem silhueta embaixo.
   */
  function drawEstrelas(container: Container, props: readonly Prop[]): void {
    const wanted = new Map<string, Prop>()
    for (const prop of props) if (ehEstrelaDeItem(prop)) wanted.set(prop.id, prop)
    for (const [id, estrela] of estrelaViews) {
      if (wanted.has(id)) continue
      estrela.destruir()
      estrelaViews.delete(id)
    }
    for (const [id, prop] of wanted) {
      let estrela = estrelaViews.get(id)
      if (estrela === undefined) {
        estrela = estrelas.criar(id)
        estrelaViews.set(id, estrela)
      }
      if (estrela.no.parent !== container) container.addChild(estrela.no)
      estrela.posicionar(prop)
    }
  }

  /** VÍDEO NO MAPA (22/12/2026, item 29): o nó do vídeo no lugar da imagem, no molde da estrela. Sem endereço, só o lugar. */
  function drawVideos(container: Container, props: readonly Prop[], imagemDaMesa: ResolverDeImagem | undefined): void {
    const wanted = new Map<string, { prop: Prop; url: string | null }>()
    for (const prop of props) {
      if (prop.video !== undefined && !ehEstrelaDeItem(prop)) wanted.set(prop.id, { prop, url: imagemDaMesa === undefined ? null : imagemDaMesa(prop.video.midia) })
    }
    for (const [id, video] of videoViews) {
      if (wanted.has(id)) continue
      video.destruir()
      videoViews.delete(id)
    }
    for (const [id, { prop, url }] of wanted) {
      let video = videoViews.get(id)
      if (video === undefined) {
        video = videos.criar(id)
        videoViews.set(id, video)
      }
      if (video.no.parent !== container) container.addChild(video.no)
      video.posicionar(prop, url)
    }
  }

  function drawImages(container: Container, props: readonly Prop[], imagemDaMesa: ResolverDeImagem | undefined): number {
    drawEstrelas(container, props)
    drawVideos(container, props, imagemDaMesa)
    const wanted = new Map<string, { prop: Prop; data: string }>()
    for (const prop of props) {
      if (ehEstrelaDeItem(prop) || prop.video !== undefined) continue
      const data = imagemDoObjeto(prop, imagemDaMesa)
      if (data !== undefined) wanted.set(prop.id, { prop, data })
    }
    for (const [id, view] of imageViews) if (!wanted.has(id)) dropImage(id, view)
    for (const [id, { prop, data }] of wanted) {
      let view = imageViews.get(id)
      if (view === undefined) {
        const sprite = new Sprite(Texture.EMPTY)
        sprite.anchor.set(0.5)
        container.addChild(sprite)
        view = { sprite, data, prop }
        imageViews.set(id, view)
        loadInto(view)
      } else if (view.data !== data) {
        view.data = data
        view.sprite.texture = Texture.EMPTY
        loadInto(view)
      }
      view.prop = prop
      placeImage(view)
    }
    return wanted.size
  }

  /**
   * PINTURA COM A IMAGEM DO MESTRE (28/11/2026): a referência `midia:<id>` resolvida pela tela (a URL da sala
   * no jogador, como os retratos), recortada na janela da moldura. Sem o resolvedor, só o desenho da moldura. Ela vai logo acima da
   * peça, no meio dos móveis (`lugarDaImagem`, de `sombra/moveisComTapete.ts`): o que está por cima da peça a cobre, como no editor.
   */
  function drawPinturas(container: Container, props: readonly Prop[], imagemDaMesa: ResolverDeImagem | undefined, lugarDaImagem: LugarDaImagem | undefined): number {
    const wanted = new Map<string, { prop: Prop; url: string }>()
    for (const prop of props) {
      const imagem = imagemMostradaNaPintura(prop)
      const url = imagem === undefined || imagemDaMesa === undefined ? null : imagemDaMesa(imagem.midia)
      if (url !== null) wanted.set(prop.id, { prop, url })
    }
    for (const [id, view] of pinturaViews) {
      if (wanted.has(id)) continue
      destruirImagemNaPintura(view.no)
      pinturaViews.delete(id)
    }
    for (const [id, { prop, url }] of wanted) {
      let view = pinturaViews.get(id)
      // O nó dos móveis saiu da cena com a imagem do tapete dentro: faz outra.
      if (view === undefined || view.no.raiz.destroyed) {
        if (view !== undefined) destruirImagemNaPintura(view.no)
        view = { no: criarImagemNaPintura(url), prop }
        pinturaViews.set(id, view)
        carregarPintura(id, view.no)
      } else if (view.no.midia !== url) {
        trocarMidiaDaPintura(view.no, url)
        carregarPintura(id, view.no)
      }
      view.prop = prop
      const lugar = lugarDaImagem?.(id) ?? container
      if (view.no.raiz.parent !== lugar) lugar.addChild(view.no.raiz)
      const imagem = imagemMostradaNaPintura(prop)
      if (imagem !== undefined) encaixarImagemNaPintura(view.no, prop, imagem, lastGrid, ultimaVista)
    }
    return wanted.size
  }

  function carregarPintura(id: string, no: ImagemNaPintura): void {
    const url = no.midia
    loadTexture(url)
      .then((texture) => {
        const view = pinturaViews.get(id)
        // Trocou de imagem ou saiu da tela no meio do carregamento: a antiga não vence.
        if (no.raiz.destroyed || view?.no !== no || no.midia !== url) return
        no.base = texture
        const imagem = imagemMostradaNaPintura(view.prop)
        if (imagem !== undefined) encaixarImagemNaPintura(no, view.prop, imagem, lastGrid, ultimaVista)
      })
      .catch(() => {
        // Imagem que não abre deixa a tela escura da moldura: a mesa não cai por uma imagem ruim.
      })
  }

  function drawLabels(container: Container, props: readonly Prop[], grid: number): number {
    const fontSize = labelFontSize(grid)
    const wanted = new Map<string, { prop: Prop; label: string }>()
    for (const prop of props) {
      const label = propPlayerLabel(prop.playerLabel)
      if (label !== undefined) wanted.set(prop.id, { prop, label })
    }
    for (const [id, view] of labelViews) {
      if (wanted.has(id)) continue
      view.text.destroy()
      labelViews.delete(id)
    }
    for (const [id, { prop, label }] of wanted) {
      let view = labelViews.get(id)
      if (view === undefined) {
        const text = new Text({
          text: label,
          style: { fontSize, fill: WALL_COLOR, stroke: { color: LABEL_STROKE_COLOR, width: LABEL_STROKE_WIDTH } },
        })
        text.anchor.set(0.5)
        container.addChild(text)
        view = { text, fontSize }
        labelViews.set(id, view)
      }
      if (view.text.text !== label) view.text.text = label
      if (view.fontSize !== fontSize) {
        view.fontSize = fontSize
        view.text.style.fontSize = fontSize
      }
      view.text.x = prop.x
      view.text.y = prop.y
      sizeLabel(view, lastCameraScale)
    }
    return wanted.size
  }

  return {
    draw(images, labels, props, grid, cameraScale, imagemDaMesa, lugarDaImagem, vistaDosMoveis) {
      lastCameraScale = cameraScale
      lastGrid = grid
      ultimaVista = vistaDosMoveis
      const pinturas = drawPinturas(images, props, imagemDaMesa, lugarDaImagem)
      return { images: drawImages(images, props, imagemDaMesa) + pinturas, labels: drawLabels(labels, props, grid) }
    },
    setCameraScale(cameraScale) {
      lastCameraScale = cameraScale
      for (const view of labelViews.values()) sizeLabel(view, cameraScale)
    },
    destruir() {
      for (const estrela of estrelaViews.values()) estrela.destruir()
      estrelaViews.clear()
      for (const video of videoViews.values()) video.destruir()
      videoViews.clear()
      if (videosDaTela === undefined) videos.destruir()
      for (const view of pinturaViews.values()) destruirImagemNaPintura(view.no)
      pinturaViews.clear()
      // A instância própria (sem a da tela) solta as texturas dela; a da tela é de quem a criou.
      if (estrelasDaTela === undefined) estrelas.destruir()
    },
  }
}
