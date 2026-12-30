import { AlphaFilter, Container, Sprite, Graphics, Assets, Texture } from 'pixi.js'
import { convertFileSrc } from '@tauri-apps/api/core'
import type { MapData, Prop } from '../types/map'
import { SECRET_ITEM_ALPHA, SELECTION_COLOR } from './constants'
import { isHidden, rotationToRadians } from '../lib/itemTransform'
import { useToastStore } from '../stores/toastStore'
import { ALFA_DA_SOMBRA_DOS_MOVEIS, drawPropSilhouettes } from './drawPropSilhouettes'
import { assinarPeriodoDaSombra, forcaDaSombraAgora, sombrasNovasLigadas, versaoDaSombraPintada } from '../lib/sombra'
import { desenhadoLigado, meioTermoLigado, versaoDoEstilo } from '../lib/estiloDoMapa'
import { fitPropSprite } from './drawPropLooks'
import { idDaRefDeVideo } from '../lib/midia'
import { urlDaMidiaNoMestre, urlDoVideoNoMestre } from '../lib/midiaNoDisco'
import { contornoDaCercaCurva } from '../lib/cercaCurva'
import { propCorners } from '../lib/objectTransform'
import { ficaEmCima, moraNoChao, temParteAnimada } from '../lib/mobilia'
import { emOrdemDasVistas, movelEmTresQuartos } from '../lib/mobilia/vistaTresQuartos'
import { alturasDasCoisas } from '../regras/interior/alturaDoTampo'
import { createChamasDasFogueiras, type OpcoesDasChamas } from './chamasDasFogueiras'
import { createEstrelasDosItens, type EstrelaDoItem, type EstrelasDosItens } from './estrelasDosItens'
import { ehEstrelaDeItem } from '../lib/itemNoMapa'
import { createVideosDosObjetos, type VideoNoMapa, type VideosDosObjetos } from './videosDosObjetos'
import { texturaDaMidiaNoMestre } from './imagemNoMestre'
import {
  criarImagemNaPintura,
  destruirImagemNaPintura,
  encaixarImagemNaPintura,
  imagemMostradaNaPintura,
  trocarMidiaDaPintura,
  type ImagemNaPintura,
} from './imagemDaPintura'

/**
 * Onda 2, item 12 (notificação) — reduz um caminho de arquivo ao nome
 * exibível no toast ("C:\...\barril.png" → "barril.png"). Mesma função de
 * `pixi/tokensRenderer.ts` — não extraída pra lib compartilhada: só 2 usos
 * no projeto inteiro, abaixo do "regra do três" da convenção do projeto.
 */
/** Objeto "Oculto no editor": fantasma bem transparente, mas ainda clicável (igual ao token). */
export const HIDDEN_PROP_GHOST_ALPHA = 0.3
const GHOST_DASH_LENGTH = 8
const GHOST_OUTLINE_WIDTH = 2
const GHOST_OUTLINE_COLOR = 0xffffff

/** Contorno tracejado de retângulo: traço e vão de `GHOST_DASH_LENGTH` em cada lado. */
function strokeDashedRect(graphics: Graphics, x: number, y: number, width: number, height: number): void {
  const corners = [
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height],
  ]
  for (let i = 0; i < corners.length; i++) {
    const [ax, ay] = corners[i]
    const [bx, by] = corners[(i + 1) % corners.length]
    const sideLength = Math.hypot(bx - ax, by - ay)
    if (sideLength === 0) continue
    const ux = (bx - ax) / sideLength
    const uy = (by - ay) / sideLength
    for (let t = 0; t < sideLength; t += GHOST_DASH_LENGTH * 2) {
      const end = Math.min(t + GHOST_DASH_LENGTH, sideLength)
      graphics.moveTo(ax + ux * t, ay + uy * t).lineTo(ax + ux * end, ay + uy * end)
    }
  }
  graphics.stroke({ width: GHOST_OUTLINE_WIDTH, color: GHOST_OUTLINE_COLOR })
}

/**
 * Contorno tracejado de polígono fechado (a cerca curva): o compasso de
 * `GHOST_DASH_LENGTH` corre pelo perímetro inteiro, sem recomeçar em cada
 * vértice — a curva tem dezenas de lados curtos, e recomeçar a cada um viraria
 * linha cheia.
 */
function strokeDashedPolygon(graphics: Graphics, points: readonly { x: number; y: number }[]): void {
  let andado = 0
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i]
    const b = points[(i + 1) % points.length]
    const lado = Math.hypot(b.x - a.x, b.y - a.y)
    if (lado === 0) continue
    const ux = (b.x - a.x) / lado
    const uy = (b.y - a.y) / lado
    const fase = andado % (2 * GHOST_DASH_LENGTH)
    // Traço que vinha do lado anterior e ainda não acabou (com fase 0, é o traço que começa em `a`).
    const resto = GHOST_DASH_LENGTH - fase
    // O próximo começo de traço, medido a partir de `a`.
    let t = 2 * GHOST_DASH_LENGTH - fase
    if (resto > 0) graphics.moveTo(a.x, a.y).lineTo(a.x + ux * Math.min(resto, lado), a.y + uy * Math.min(resto, lado))
    for (; t < lado; t += 2 * GHOST_DASH_LENGTH) {
      const fim = Math.min(t + GHOST_DASH_LENGTH, lado)
      graphics.moveTo(a.x + ux * t, a.y + uy * t).lineTo(a.x + ux * fim, a.y + uy * fim)
    }
    andado += lado
  }
  graphics.stroke({ width: GHOST_OUTLINE_WIDTH, color: GHOST_OUTLINE_COLOR })
}

/** Rótulo do `Graphics` de cada móvel da mobília desenhada (achado pelos testes e pelo inspetor do Pixi). */
export const FURNITURE_LABEL = 'mobilia'
/** Rótulo do `Container` do CHÃO: os tapetes, sempre no índice 0 dos objetos, por baixo de sprite e móvel. */
export const FLOOR_LABEL = 'chao-dos-objetos'
/** Rótulo do `Container` da MESA POSTA: os Pratos, por cima de sprite e móvel, logo abaixo do destaque. */
export const MESA_POSTA_LABEL = 'mesa-posta'
/** Rótulo do `Container` das SOMBRAS dos móveis do Desenhado: logo acima do chão, abaixo de todo móvel. */
export const SOMBRAS_LABEL = 'sombras-dos-moveis'

/** Transparência do objeto no editor: fantasma do "Oculto no editor", meio apagado se "Oculto para jogadores". */
function propAlpha(prop: Prop): number {
  return isHidden(prop) ? HIDDEN_PROP_GHOST_ALPHA : prop.secret ? SECRET_ITEM_ALPHA : 1
}

function fileBaseName(path: string): string {
  const normalized = path.replace(/\\/g, '/')
  const idx = normalized.lastIndexOf('/')
  return idx === -1 ? normalized : normalized.slice(idx + 1)
}

/**
 * Zoom e densidade de pixel do quadro: o fio do móvel desenhado é em px de
 * TELA (como a parede), então a largura em mundo depende dos dois. Obrigatório
 * de propósito: sem ele o fio caía no padrão de 1 px de MUNDO e engrossava e
 * afinava com o zoom.
 */
export interface PropsView {
  cameraScale: number
  rendererResolution: number
  /** VISTA DOS MÓVEIS da cena (`MapData.vistaDosMoveis`, Meio-Termo): segue para `drawPropSilhouettes`, como no jogador. A escolha de cada móvel (`Prop.mobiliaTresQuartos`) vai no próprio objeto. */
  vistaDosMoveis?: MapData['vistaDosMoveis']
  /** A grade do mapa (`MapData.grid`): o Desenhado mede as pontas esticadas em casas dela. */
  gradeDoMapa?: number
}

export interface PropsRenderer {
  draw: (container: Container, props: Prop[], selectedPropId: string | null, view: PropsView) => void
  /**
   * ESTÁTUAS NO MAPA (01/12): o objeto `propId` desenhado a (`dx`, `dy`) px de
   * mundo do lugar dele, sem repintar nada (só a posição do nó). É o deslize da
   * estátua que o jogador empurrou; (0, 0) = no lugar. Objeto que este desenhista
   * não tem: nada. A chama, a pintura e a estrela não andam junto (estátua não as tem).
   */
  deslocar: (propId: string, dx: number, dy: number, giro?: number) => void
  /** Desmonte: as chamas das fogueiras saem do relógio e soltam as formas delas (antes do `app.destroy`). */
  destruir: () => void
}

/**
 * Um móvel desenhado e o que a última pintura dele leu. Mesma pintura =
 * nada a limpar: arrastar UM móvel chamava `draw` com todos a cada passo e
 * limpava cada um (1200 móveis: ~40 mil `GraphicsContext.clear` num arrasto
 * de 30 passos, medido no dev em 01/10/2026). O móvel entra pela REFERÊNCIA
 * (`setPropPosition` conserva a dos outros), o que cobre todo campo que a
 * silhueta lê; zoom e densidade entram porque o fio é em px de TELA.
 */
interface FurnitureEntry {
  drawing: Graphics
  /** A sombra do Desenhado deste móvel, na camada única das sombras (vazia no Atual). */
  sombra: Graphics
  /**
   * `estilo`: o `versaoDoEstilo()` da pintura; trocar o estilo do mapa repinta o móvel (Atual com textura, Simples em linhas).
   * `altura`: a do móvel embaixo desta coisa, na 3/4; trocar o móvel de baixo a repinta.
   */
  painted: { prop: Prop; cameraScale: number; rendererResolution: number; vistaDosMoveis: MapData['vistaDosMoveis']; gradeDoMapa: number | undefined; estilo: string; altura: number | undefined } | null
  /** A chama da fogueira (o nó logo acima do desenho), para a ordem da 3/4 levá-la junto. */
  chama: Container | null
  /** A imagem do mestre na pintura de parede ("Imagem sua"), logo acima do desenho, só na janela da moldura. */
  pintura: ImagemNaPintura | null
}

/**
 * Cria um renderer de props com cache de sprite fechado por closure — mesma
 * lifecycle de backgroundSprite/backgroundLoadToken em PixiCanvas.tsx: deve
 * ser instanciado uma vez dentro do setup() de cada mount do PixiCanvas, nunca
 * em escopo de módulo. Um cache em escopo de módulo sobreviveria ao
 * destroy()/remount do StrictMode e faria drawProps encontrar sprites já
 * destruídos, pulando o addChild e sumindo com os objetos silenciosamente.
 *
 * FOGUEIRA: a chama (`chamasDasFogueiras.ts`) é um nó logo acima do desenho do
 * móvel, posto na mesma repintura; segue o móvel em posição, fantasma, camada
 * oculta e remoção, mas não gira com ele. Sem `chamas.movimento` (testes,
 * exportar imagem) a chama fica parada.
 *
 * TAPETE: o desenho dele mora no `Container` do chão (`FLOOR_LABEL`), no
 * índice 0 dos objetos — todo sprite e todo móvel novo entra com
 * `addChildAt(…, 0)`, então o chão volta ao fundo no fim de cada `draw`. Dentro
 * do chão os tapetes seguem a ordem da lista, como na tela do jogador.
 */
/** A imagem que não abriu vira aviso na tela do mestre. Quem desenha de novo o que ele já viu (o andar de baixo, `andarDeBaixo/`) passa um mudo. */
const avisarNaTela = (texto: string): void => {
  useToastStore.getState().push('error', texto)
}

export function createPropsRenderer(opcoesDasChamas: OpcoesDasChamas = {}, estrelasDaTela?: EstrelasDosItens, videosDaTela?: VideosDosObjetos, avisar = avisarNaTela): PropsRenderer {
  const chamas = createChamasDasFogueiras(opcoesDasChamas)
  // ESTRELA DO ITEM: a da tela (um relógio e uma textura para todas); sem ela (testes), uma própria, parada.
  const estrelas = estrelasDaTela ?? createEstrelasDosItens()
  const estrelaCache = new Map<string, EstrelaDoItem>()
  // VÍDEO NO MAPA (22/12/2026, item 29): os da tela; sem eles (testes, exportar imagem), uma instância própria, que não toca.
  const videos = videosDaTela ?? createVideosDosObjetos()
  const videoCache = new Map<string, { video: VideoNoMapa; midia: string; url: string | null }>()
  const spriteCache = new Map<string, Sprite>()
  // Móveis da mobília desenhada, por id — mesma vida do `spriteCache`.
  const furnitureCache = new Map<string, FurnitureEntry>()
  const highlightGraphics = new Graphics()
  let highlightAttached = false
  const floor = new Container()
  floor.label = FLOOR_LABEL
  // A MESA POSTA (os Pratos): o avesso do chão, por cima de todo objeto e logo abaixo do destaque.
  const mesaPosta = new Container()
  mesaPosta.label = MESA_POSTA_LABEL
  // AS SOMBRAS dos móveis do Desenhado (F3d), numa camada só como a mesa de prova
  // (`ferramentas/mesa_movel.ts`) e os carimbos: cada móvel põe a silhueta opaca e o filtro
  // põe o 0,25 uma vez para a camada inteira, então duas sombras que se cruzam não escurecem
  // em dobro. Só entra no palco com o Desenhado: no Atual e no Simples a lista de filhos é a de sempre.
  const sombras = new Container()
  sombras.label = SOMBRAS_LABEL
  const forcaDasSombras = new AlphaFilter({ alpha: forcaDaSombraAgora(ALFA_DA_SOMBRA_DOS_MOVEIS), resolution: 'inherit' })
  sombras.filters = [forcaDasSombras]
  // A sombra única (`lib/sombra.ts`): mais fraca à tarde e à noite, na troca do período da tela.
  const pararDeOuvirOPeriodo = assinarPeriodoDaSombra(() => {
    forcaDasSombras.alpha = forcaDaSombraAgora(ALFA_DA_SOMBRA_DOS_MOVEIS)
  })
  // Onda 2, item 12 — caminho de imagem já avisado, pra não empilhar o
  // mesmo toast de erro a cada `draw()` (chamado a cada mudança relevante do
  // mapa, não só uma vez). Fechado por closure igual `spriteCache`: nasce
  // vazio a cada mount. Guarda por CAMINHO, não por prop — dois props com a
  // mesma imagem quebrada avisam uma vez só, não duas.
  const warnedSrcPaths = new Set<string>()
  // O objeto como está AGORA, por id: a textura que chega depois do carregamento
  // encaixa no tamanho de agora (o mestre pode ter redimensionado no meio).
  const propsById = new Map<string, Prop>()
  // A grade do último `draw`: a imagem da pintura que chega depois encaixa na janela de agora.
  let ultimaGrade: number | undefined
  let ultimaVista: MapData['vistaDosMoveis']
  // O deslize da estátua empurrada, por id: só existe durante os 240 ms dele.
  const deslocamentos = new Map<string, { dx: number; dy: number; giro: number }>()

  function aplicarDeslocamento(id: string): void {
    const d = deslocamentos.get(id)
    const dx = d?.dx ?? 0
    const dy = d?.dy ?? 0
    const giro = d?.giro ?? 0
    const movel = furnitureCache.get(id)
    if (movel !== undefined) {
      // O móvel é desenhado em coordenadas do mundo, com o nó na origem: a posição do nó é o desvio.
      const meio = giro === 0 ? undefined : propsById.get(id)
      for (const no of [movel.drawing, movel.sombra]) {
        // O canhão que mira vira em volta do meio dele (`lib/canhao/pecaViva.ts`).
        no.pivot.set(meio?.x ?? 0, meio?.y ?? 0)
        no.rotation = giro
        no.position.set((meio?.x ?? 0) + dx, (meio?.y ?? 0) + dy)
      }
      return
    }
    const sprite = spriteCache.get(id)
    const prop = propsById.get(id)
    if (sprite !== undefined && prop !== undefined) sprite.position.set(prop.x + dx, prop.y + dy)
  }

  function draw(container: Container, props: Prop[], selectedPropId: string | null, view: PropsView): void {
    ultimaGrade = view.gradeDoMapa
    ultimaVista = view.vistaDosMoveis
    if (!highlightAttached) {
      container.addChild(highlightGraphics)
      highlightAttached = true
    }

    // Móvel da mobília desenhada não tem imagem: fica fora do cache de sprite
    // (e o sprite de um objeto que virou móvel sai), e vice-versa. A ESTRELA DO
    // ITEM também não tem imagem: a troca imagem ⇄ estrela (mesmo id) tira um e põe o outro.
    const starIds = new Set(props.filter((p) => p.mobilia === undefined && ehEstrelaDeItem(p)).map((p) => p.id))
    const videoIds = new Set(props.filter((p) => p.mobilia === undefined && p.video !== undefined && !starIds.has(p.id)).map((p) => p.id))
    const imageIds = new Set(props.filter((p) => p.mobilia === undefined && !starIds.has(p.id) && !videoIds.has(p.id)).map((p) => p.id))
    const furnitureIds = new Set(props.filter((p) => p.mobilia !== undefined).map((p) => p.id))

    for (const [id, sprite] of spriteCache) {
      if (!imageIds.has(id)) {
        container.removeChild(sprite)
        sprite.destroy()
        spriteCache.delete(id)
        propsById.delete(id)
      }
    }
    for (const [id, estrela] of estrelaCache) {
      if (!starIds.has(id)) {
        estrela.destruir()
        estrelaCache.delete(id)
      }
    }
    for (const [id, { video }] of videoCache) {
      if (!videoIds.has(id)) {
        video.destruir()
        videoCache.delete(id)
      }
    }
    for (const [id, { drawing, sombra, pintura }] of furnitureCache) {
      if (!furnitureIds.has(id)) {
        if (pintura !== null) destruirImagemNaPintura(pintura)
        // Do chão (tapete) ou dos objetos: sai de onde estiver.
        drawing.removeFromParent()
        drawing.destroy()
        sombra.removeFromParent()
        sombra.destroy()
        furnitureCache.delete(id)
      }
    }

    highlightGraphics.clear()

    const alturas = alturasDasCoisas(props, view.vistaDosMoveis)
    const fogueiras = new Set<string>()
    for (const prop of props) {
      propsById.set(prop.id, prop)
      if (prop.mobilia !== undefined) {
        drawFurniture(container, prop, view, alturas)
        // Fogueira, lareira e fornalha (a chama) e o chafariz (a água): a parte animada fica até a poda.
        if (temParteAnimada(prop.mobilia)) fogueiras.add(prop.id)
        markPropState(prop, selectedPropId)
        continue
      }
      if (starIds.has(prop.id)) {
        drawEstrela(container, prop)
        markPropState(prop, selectedPropId)
        continue
      }
      if (prop.video !== undefined) {
        drawVideo(container, prop, prop.video.midia)
        markPropState(prop, selectedPropId)
        continue
      }
      let sprite = spriteCache.get(prop.id)
      if (!sprite) {
        sprite = new Sprite(Texture.EMPTY)
        sprite.anchor.set(0.5)
        spriteCache.set(prop.id, sprite)
        container.addChildAt(sprite, 0)

        // Capturado num `const` separado: dentro do `.then()`/`.catch()`
        // abaixo (fronteira de função nova), o TS não carrega a narrowing
        // que o `if (!sprite)` fez do `let sprite`.
        const criado = sprite
        // ITEM NO CHÃO: a imagem é a mídia do item (`midia:<id>`), lida do
        // disco pela ponte do Tauri — `src` fica vazio. O objeto comum segue
        // pelo caminho de disco dele, como sempre.
        const imagemDoItem = prop.item?.imagem
        const srcPath = imagemDoItem ?? prop.src
        const aviso = imagemDoItem === undefined ? `Imagem do objeto não carregou: ${fileBaseName(srcPath)}` : `Imagem do item não carregou: ${prop.item?.nome ?? ''}`
        const url = imagemDoItem === undefined ? Promise.resolve(convertFileSrc(srcPath)) : urlDaMidiaNoMestre(imagemDoItem)
        url
          .then((endereco) => (endereco === null ? Promise.reject(new Error('sem mídia')) : Assets.load<Texture>(endereco)))
          .then((texture) => {
            // Nó da camada descartado no meio do carregamento (`destruir` + destroy do nó):
            // mexer no sprite destruído lançava TypeError e caía no aviso falso abaixo.
            if (criado.destroyed || spriteCache.get(prop.id) !== criado) return
            criado.texture = texture
            fitPropSprite(criado, propsById.get(prop.id) ?? prop)
          })
          .catch(() => {
            // textura não carregou — sprite fica com Texture.EMPTY
            // (invisível), sem quebrar o resto do mapa. Onda 2, item 12:
            // antes isso era silencioso; agora avisa, uma vez por caminho
            // (warnedSrcPaths), não uma vez por prop nem por frame.
            if (!warnedSrcPaths.has(srcPath)) {
              warnedSrcPaths.add(srcPath)
              avisar(aviso)
            }
          })
      }
      sprite.x = prop.x
      sprite.y = prop.y
      if (deslocamentos.has(prop.id)) aplicarDeslocamento(prop.id)
      fitPropSprite(sprite, prop)
      // Anchor já é 0.5 (linha 45), então a rotação gira em torno do centro
      // do prop, não do canto. `undefined` → 0 radiano: aparência idêntica à
      // de hoje (types/map.ts documenta Prop.rotation undefined === 0).
      sprite.rotation = rotationToRadians(prop.rotation)
      // hidden === "Oculto no editor" (organização de cena do mestre). Antes
      // o objeto sumia e não havia como clicar nele para desfazer; agora fica
      // como fantasma (alpha baixo + contorno tracejado), clicável — mesma
      // regra dos tokens (tokensRenderer.ts).
      sprite.visible = true
      sprite.alpha = propAlpha(prop)
      markPropState(prop, selectedPropId)
    }
    // Fogueira, lareira ou fornalha que sumiu (outro tipo, camada oculta) leva a chama; apagada, `colocar` já a tirou.
    chamas.podar(fogueiras)
    // A lista é a pilha, o último por cima, como no jogador e no clique; os móveis em 3/4, depois, pela base entre si.
    reordenar(container, nosNaOrdemDaLista(container, props))
    if (meioTermoLigado() && props.some((p) => movelEmTresQuartos(p, view.vistaDosMoveis))) ordenarPelaBase(container, props, view.vistaDosMoveis)
    // O chão volta ao fundo: o que entrou agora com `addChildAt(…, 0)` passou por
    // baixo dele. Mapa sem tapete nunca ganha o chão (a lista de filhos fica a de sempre).
    if (floor.children.length > 0) {
      if (floor.parent !== container) container.addChildAt(floor, 0)
      else if (container.getChildIndex(floor) !== 0) container.setChildIndex(floor, 0)
    }
    // As sombras dos móveis: logo acima do chão (a sombra da mesa cai no tapete), abaixo de todo móvel. Com as sombras
    // novas do mapa ligadas elas saem: quem escurece o chão é `pixi/sombra/`.
    if (desenhadoLigado() && !sombrasNovasLigadas() && furnitureCache.size > 0) {
      const lugar = floor.parent === container ? 1 : 0
      if (sombras.parent !== container) container.addChildAt(sombras, lugar)
      else if (container.getChildIndex(sombras) !== lugar) container.setChildIndex(sombras, lugar)
    } else if (sombras.parent === container) container.removeChild(sombras)
    // A mesa posta volta ao topo, logo abaixo do destaque. Mapa sem pratos nunca a ganha.
    if (mesaPosta.children.length > 0) {
      if (mesaPosta.parent !== container) container.addChildAt(mesaPosta, container.getChildIndex(highlightGraphics))
      else if (container.getChildIndex(mesaPosta) !== container.getChildIndex(highlightGraphics) - 1) container.setChildIndex(mesaPosta, container.getChildIndex(highlightGraphics) - 1)
    }
  }

  /**
   * ESTRELA DO ITEM (17/11/2026): o nó da estrela (`estrelasDosItens.ts`) no
   * lugar do sprite, no centro da caixa do objeto, com o mesmo fantasma do
   * "Oculto" e o mesmo lugar na pilha; o destaque de seleção é o da caixa.
   */
  function drawEstrela(container: Container, prop: Prop): void {
    let estrela = estrelaCache.get(prop.id)
    if (estrela === undefined) {
      estrela = estrelas.criar(prop.id)
      estrelaCache.set(prop.id, estrela)
      container.addChildAt(estrela.no, 0)
    } else if (estrela.no.parent !== container) container.addChildAt(estrela.no, 0)
    estrela.posicionar(prop)
    estrela.no.alpha = propAlpha(prop)
  }

  /** VÍDEO NO MAPA (22/12/2026, item 29): o nó do vídeo no lugar do sprite, com o mesmo fantasma do "Oculto". O endereço chega depois, da pasta da mídia. */
  function drawVideo(container: Container, prop: Prop, midia: string): void {
    let entry = videoCache.get(prop.id)
    if (entry === undefined) {
      entry = { video: videos.criar(prop.id), midia, url: null }
      videoCache.set(prop.id, entry)
      container.addChildAt(entry.video.no, 0)
      buscarEnderecoDoVideo(prop.id, entry)
    } else if (entry.midia !== midia) {
      entry.midia = midia
      entry.url = null
      buscarEnderecoDoVideo(prop.id, entry)
    }
    if (entry.video.no.parent !== container) container.addChildAt(entry.video.no, 0)
    entry.video.posicionar(prop, entry.url)
    entry.video.no.alpha = propAlpha(prop)
  }

  function buscarEnderecoDoVideo(id: string, entry: { video: VideoNoMapa; midia: string; url: string | null }): void {
    const { midia } = entry
    urlDoVideoNoMestre(idDaRefDeVideo(midia))
      .then((url) => {
        // Trocou de vídeo, saiu do mapa ou o nó da camada foi descartado no meio: o endereço antigo não vence.
        const prop = propsById.get(id)
        if (videoCache.get(id) !== entry || entry.midia !== midia || prop === undefined) return
        entry.url = url
        entry.video.posicionar(prop, url)
      })
      .catch(() => {
        if (warnedSrcPaths.has(midia)) return
        warnedSrcPaths.add(midia)
        avisar('O vídeo do mapa não abriu. Escolha outro na ficha dele.')
      })
  }

  /**
   * MOBÍLIA DESENHADA no editor: a mesma silhueta chapada com o glifo que o
   * jogador vê (`drawPropSilhouettes`), um `Graphics` por móvel para o
   * fantasma e o "Oculto para jogadores" valerem por móvel, como no sprite.
   * Nada de imagem: nem pedido de arquivo, nem aviso de imagem quebrada.
   * Só repinta quando a pintura mudou (`FurnitureEntry`).
   */
  function drawFurniture(container: Container, prop: Prop, view: PropsView, alturas: ReadonlyMap<string, number>): void {
    let entry = furnitureCache.get(prop.id)
    if (!entry) {
      const drawing = new Graphics()
      drawing.label = FURNITURE_LABEL
      const sombra = new Graphics()
      sombras.addChild(sombra)
      entry = { drawing, sombra, painted: null, chama: null, pintura: null }
      furnitureCache.set(prop.id, entry)
    }
    // O tapete (e o tapete longo, MT5) mora no chão; o resto, nos objetos (o "Tipo" e a "Versão" do painel podem trocar um pelo outro).
    if (moraNoChao(prop)) {
      if (entry.drawing.parent !== floor) floor.addChild(entry.drawing)
    } else if (ficaEmCima(prop)) {
      if (entry.drawing.parent !== mesaPosta) mesaPosta.addChild(entry.drawing)
    } else if (entry.drawing.parent !== container) {
      container.addChildAt(entry.drawing, 0)
    }
    colocarImagemDaPintura(entry, prop)
    const { painted } = entry
    const { cameraScale, rendererResolution, vistaDosMoveis, gradeDoMapa } = view
    const estilo = versaoDoEstilo() + versaoDaSombraPintada()
    const altura = alturas.get(prop.id)
    // Mesma pintura: o desenho de antes continua valendo, nada a limpar.
    if (
      painted !== null &&
      painted.prop === prop &&
      painted.cameraScale === cameraScale &&
      painted.rendererResolution === rendererResolution &&
      painted.vistaDosMoveis === vistaDosMoveis &&
      painted.gradeDoMapa === gradeDoMapa &&
      painted.estilo === estilo &&
      painted.altura === altura
    ) {
      return
    }
    drawPropSilhouettes(entry.drawing, [prop], cameraScale, rendererResolution, vistaDosMoveis, gradeDoMapa, entry.sombra, alturas)
    entry.drawing.alpha = propAlpha(prop)
    entry.sombra.alpha = propAlpha(prop)
    entry.painted = { prop, cameraScale, rendererResolution, vistaDosMoveis, gradeDoMapa, estilo, altura }
    // A chama da fogueira, logo acima do desenho dela (o mesmo fantasma); outro tipo não tem chama.
    const chama = chamas.colocar(prop, view)
    entry.chama = chama
    if (chama === null) return
    porLogoAcima(entry.drawing, chama)
    chama.alpha = propAlpha(prop)
  }

  /**
   * A luz e a imagem moram com o desenho da peça, logo acima dele, no contêiner em que ele estiver: solto, no chão ou na mesa
   * posta. Pedir o lugar dele ao contêiner dos soltos derrubava o mapa com a tela acesa em cima da mesa (28/12/2026).
   */
  function porLogoAcima(drawing: Graphics, no: Container): void {
    const pai = drawing.parent
    if (pai !== null && no.parent !== pai) pai.addChildAt(no, pai.getChildIndex(drawing) + 1)
  }

  /**
   * PINTURA COM A IMAGEM DO MESTRE: o nó da imagem logo acima do desenho, na janela da moldura
   * (`imagemDaPintura.ts`). A imagem sai da mídia da mesa pela ponte do Tauri, como a do item no chão; a que não
   * abre avisa uma vez e deixa a tela escura do desenho. Outra versão (ou outro tipo) tira o sprite.
   */
  function colocarImagemDaPintura(entry: FurnitureEntry, prop: Prop): void {
    const imagem = imagemMostradaNaPintura(prop)
    if (imagem === undefined) {
      if (entry.pintura !== null) destruirImagemNaPintura(entry.pintura)
      entry.pintura = null
      return
    }
    let no = entry.pintura
    if (no === null) {
      no = criarImagemNaPintura(imagem.midia)
      entry.pintura = no
      carregarImagemDaPintura(no, prop.id)
    } else if (no.midia !== imagem.midia) {
      trocarMidiaDaPintura(no, imagem.midia)
      carregarImagemDaPintura(no, prop.id)
    }
    porLogoAcima(entry.drawing, no.raiz)
    no.raiz.alpha = propAlpha(prop)
    encaixarImagemNaPintura(no, prop, imagem, ultimaGrade, ultimaVista)
  }

  function carregarImagemDaPintura(no: ImagemNaPintura, id: string): void {
    const midia = no.midia
    texturaDaMidiaNoMestre(midia)
      .then((textura) => {
        // Trocou de imagem, saiu do mapa ou o nó da camada foi descartado no meio: a antiga não vence.
        if (no.raiz.destroyed || furnitureCache.get(id)?.pintura !== no || no.midia !== midia) return
        no.base = textura
        const prop = propsById.get(id)
        const imagem = prop === undefined ? undefined : imagemMostradaNaPintura(prop)
        if (prop !== undefined && imagem !== undefined) encaixarImagemNaPintura(no, prop, imagem, ultimaGrade, ultimaVista)
      })
      .catch(() => {
        if (warnedSrcPaths.has(midia)) return
        warnedSrcPaths.add(midia)
        avisar('A imagem da pintura não carregou. Encaixe outra no painel do objeto.')
      })
  }

  /**
   * VISTA 3/4 (MT11, por objeto desde 15/11/2026): entre os móveis dos objetos
   * (o chão fica como está), os que estão em 3/4 trocam de lugar entre si pela
   * BASE, o mais ao sul por cima; o móvel de cima fica onde a lista manda
   * (`emOrdemDasVistas`). Cada chama segue logo acima da sua fogueira. As
   * imagens de objeto e o destaque não saem do lugar: os móveis só ocupam, na
   * nova ordem, os mesmos índices que já tinham.
   */
  function ordenarPelaBase(container: Container, props: readonly Prop[], vistaDoMapa: MapData['vistaDosMoveis']): void {
    const nos: Container[] = []
    for (const prop of emOrdemDasVistas(props.filter((p) => p.mobilia !== undefined && !moraNoChao(p)), vistaDoMapa)) {
      const entry = furnitureCache.get(prop.id)
      if (entry === undefined || entry.drawing.parent !== container) continue
      nos.push(...nosDoMovel(container, entry))
    }
    reordenar(container, nos)
  }

  /**
   * A PILHA É A LISTA (pedido de 12/11/2026, "a caixa menor fica por baixo da
   * grande"): as imagens e os móveis soltos no contêiner (o chão e a mesa posta
   * têm contêiner próprio, já na ordem da lista), cada chama logo acima da sua
   * fogueira, o último da lista por cima — como no jogador (`emOrdemDeDesenho`)
   * e no clique (`findPropAt`). Todo nó novo entra com `addChildAt(…, 0)`, e sem
   * isto o objeto posto por último ficava por baixo dos outros só no editor.
   */
  function nosNaOrdemDaLista(container: Container, props: readonly Prop[]): Container[] {
    const nos: Container[] = []
    for (const prop of props) {
      if (prop.mobilia === undefined) {
        const no = spriteCache.get(prop.id) ?? estrelaCache.get(prop.id)?.no ?? videoCache.get(prop.id)?.video.no
        if (no !== undefined && no.parent === container) nos.push(no)
        continue
      }
      const entry = furnitureCache.get(prop.id)
      if (entry === undefined || entry.drawing.parent !== container) continue
      nos.push(...nosDoMovel(container, entry))
    }
    return nos
  }

  /** Os nós de um móvel solto no contêiner, de baixo para cima: o desenho, a chama da fogueira e a imagem da pintura. */
  function nosDoMovel(container: Container, entry: FurnitureEntry): Container[] {
    const nos: Container[] = [entry.drawing]
    if (entry.chama !== null && !entry.chama.destroyed && entry.chama.parent === container) nos.push(entry.chama)
    if (entry.pintura !== null && !entry.pintura.raiz.destroyed && entry.pintura.raiz.parent === container) nos.push(entry.pintura.raiz)
    return nos
  }

  /** Os `nos` trocam de lugar entre si, nos mesmos índices que já ocupavam; os outros filhos não saem do lugar. */
  function reordenar(container: Container, nos: readonly Container[]): void {
    if (nos.length < 2) return
    const doConjunto = new Set<Container>(nos)
    const filhos = container.children
    const alvo: Container[] = []
    let proximo = 0
    for (const filho of filhos) alvo.push(doConjunto.has(filho) ? nos[proximo++] : filho)
    if (alvo.every((no, i) => filhos[i] === no)) return
    alvo.forEach((no, i) => container.setChildIndex(no, i))
  }

  /** Fantasma do "Oculto no editor" e destaque de seleção, iguais para imagem e móvel. */
  function markPropState(prop: Prop, selectedPropId: string | null): void {
    // CERCA CURVA: fantasma e destaque contornam a faixa dobrada no arco, não a caixa reta (`lib/cercaCurva.ts`).
    const curva = contornoDaCercaCurva(prop)
    if (curva !== null) {
      if (isHidden(prop)) strokeDashedPolygon(highlightGraphics, curva)
      if (prop.id === selectedPropId) highlightGraphics.poly(curva.flatMap((p) => [p.x, p.y]), true).stroke({ width: 3, color: SELECTION_COLOR })
      return
    }
    // OBJETO GIRADO: fantasma e destaque seguem o desenho, nos cantos girados (`propCorners`).
    if (prop.rotation) {
      const cantos = propCorners(prop)
      if (isHidden(prop)) strokeDashedPolygon(highlightGraphics, cantos)
      if (prop.id === selectedPropId) highlightGraphics.poly(cantos.flatMap((p) => [p.x, p.y]), true).stroke({ width: 3, color: SELECTION_COLOR })
      return
    }
    const left = prop.x - prop.width / 2
    const top = prop.y - prop.height / 2
    if (isHidden(prop)) strokeDashedRect(highlightGraphics, left, top, prop.width, prop.height)
    if (prop.id === selectedPropId) {
      highlightGraphics.rect(left, top, prop.width, prop.height).stroke({ width: 3, color: SELECTION_COLOR })
    }
  }

  /** Desmonte (ou nó da camada descartado): as chamas saem do relógio e nenhum carregamento pendente encontra mais o sprite. */
  function destruir(): void {
    // Fora do Desenhado a camada das sombras nunca entra no palco, e ninguém a destruiria: a lista do período
    // (`lib/sombra.ts`, uma por janela) seguraria este desenhista e o editor inteiro atrás dele.
    pararDeOuvirOPeriodo()
    sombras.destroy({ children: true })
    forcaDasSombras.destroy()
    chamas.destruir()
    for (const estrela of estrelaCache.values()) estrela.destruir()
    estrelaCache.clear()
    // A instância própria (sem a da tela) solta as texturas dela; a da tela é de quem a criou.
    if (estrelasDaTela === undefined) estrelas.destruir()
    for (const { video } of videoCache.values()) video.destruir()
    videoCache.clear()
    if (videosDaTela === undefined) videos.destruir()
    spriteCache.clear()
    for (const entry of furnitureCache.values()) if (entry.pintura !== null) destruirImagemNaPintura(entry.pintura)
    furnitureCache.clear()
    propsById.clear()
    deslocamentos.clear()
  }

  function deslocar(propId: string, dx: number, dy: number, giro = 0): void {
    if (dx === 0 && dy === 0 && giro === 0) {
      if (!deslocamentos.delete(propId)) return
    } else deslocamentos.set(propId, { dx, dy, giro })
    aplicarDeslocamento(propId)
  }

  return { draw, deslocar, destruir }
}
