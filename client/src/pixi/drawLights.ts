import { Color, Container, FillGradient, Graphics, type Texture } from 'pixi.js'
import type { Light, RegionPoint } from '../types/map'
import { SELECTION_COLOR } from './constants'
import { LIGHT_HIT_RADIUS } from '../lib/selectionHitTest'
import { computeVisibility, type Segment } from '../lib/visibility'
import { agoraDosRitmos, comAForca, ehAnimacaoNova, forcaDoRitmo, minimoDoRitmo } from '../lib/ritmoDaLuz'
import { nivelDaMusicaAgora } from '../lib/sons/nivelDaMusica'
import { quadroDaAnimacao } from '../regras/luz/animacoes'
import { areaDaLuz } from '../regras/luz/formaDaLuz'
import { criarClaroVivo, criarTexturasDosDesenhos, type ClaroVivo } from './luz/claroVivo'
import { matrizRedonda, texturaPintada } from './luz/quedas'
import { criarQuedasDaForma } from './luz/quedasDaForma'

/** De quanto em quanto tempo o halo com ritmo troca de força, em ms (o passo do mapa de luz). */
const PASSO_DO_RITMO_MS = 50

/** Marcador da origem da luz, em px de TELA (critério 6 do passo 3). */
export const LIGHT_MARKER_SCREEN_RADIUS = 6
const LIGHT_MARKER_OUTLINE_SCREEN_PX = 1.5
const LIGHT_MARKER_OUTLINE_COLOR = 0x1f1b16

/**
 * Paradas do gradiente radial (offset → fração da intensidade). Sem anel duro:
 * o alpha cai de forma contínua até 0 na borda. Blend "normal": "add" estoura
 * para branco sobre o pergaminho e "multiply" escurece.
 *
 * 17/09/2026 — o halo antigo (0,35 no centro, 0,12 em 60% do raio) lia como um
 * véu: a meio raio entregava alpha 0,158. O perfil de hoje entrega 0,38 a meio
 * raio, ~2,4x, que é o "parece luz" pedido pelo usuário.
 */
export const LIGHT_GRADIENT_STOPS: readonly { offset: number; alphaPerIntensity: number }[] = [
  { offset: 0, alphaPerIntensity: 0.6 },
  { offset: 0.5, alphaPerIntensity: 0.38 },
  { offset: 1, alphaPerIntensity: 0 },
]

/** O halo do dia em `t` (0 = centro, 1 = alcance), de 0 a 1: as paradas acima, na força do centro. */
function quedaDoHalo(t: number): number {
  const [centro, meio] = LIGHT_GRADIENT_STOPS
  const noMeio = meio.alphaPerIntensity / centro.alphaPerIntensity
  return t <= meio.offset ? 1 + ((noMeio - 1) * t) / meio.offset : (noMeio * (1 - t)) / (1 - meio.offset)
}

function clamp01(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0
}

/** Chave do cache: 1 FillGradient (1 textura) por cor + intensidade. */
export function lightGradientKey(light: Pick<Light, 'color' | 'intensity'>): string {
  return `${new Color(light.color).toHex()}|${clamp01(light.intensity)}`
}

/** Gradiente em espaço LOCAL (0..1 do contorno do círculo): serve para qualquer raio. */
export function createLightGradient(light: Pick<Light, 'color' | 'intensity'>): FillGradient {
  const [r, g, b] = new Color(light.color).toUint8RgbArray()
  const intensity = clamp01(light.intensity)
  return new FillGradient({
    type: 'radial',
    center: { x: 0.5, y: 0.5 },
    innerRadius: 0,
    outerCenter: { x: 0.5, y: 0.5 },
    outerRadius: 0.5,
    textureSpace: 'local',
    colorStops: LIGHT_GRADIENT_STOPS.map((stop) => ({ offset: stop.offset, color: { r, g, b, a: intensity * stop.alphaPerIntensity } })),
  })
}

export interface LightsDrawOptions {
  /** Anel de seleção do editor; o jogador nunca seleciona luz. */
  selectedLightId?: string | null
  /** Mantém o marcador com tamanho fixo na tela; redesenhar no zoom. */
  cameraScale?: number
  /**
   * Obstáculos que barram a luz (`lib/visibility.ts:visionSegments`). Lista
   * vazia = luz sem parede nenhuma, o halo sai círculo cheio.
   */
  occluders?: Segment[]
  /** Marcador da origem é ferramenta de edição: `false` na tela do jogador. */
  showMarkers?: boolean
  /**
   * Tarde e noite com tinta (Luz L4b): quem acende o mapa é o mapa de luz
   * (`pixi/mapaDeLuz.ts`), em blend aditivo sob o multiply. O halo de sempre
   * por cima somaria um segundo claro laranja; some, e o marcador fica.
   */
  semHalo?: boolean
  /** A luz que não é do mapa (a do item que ilumina, `lib/luzDoItem.ts`): halo sem marcador — não se seleciona. */
  semMarcador?: (light: Light) => boolean
}

export interface LightsRenderer {
  draw: (container: Container, lights: Light[], options?: LightsDrawOptions) => void
  /**
   * RITMO DA LUZ: o halo das luzes com `ritmo` na força deste instante. Chamado a cada quadro pelo tique
   * da luz; sem luz com ritmo à mostra não faz nada. `reduzido` = "menos movimento": um brilho só.
   */
  bater: (reduzido: boolean) => void
  /** Quantos FillGradient estão vivos (para o e2e contar vazamento). */
  liveGradients: () => number
  /** Libera todos os gradientes (desmonte do canvas). */
  destroy: () => void
}

/** Um halo por luz: a máscara do recorte é por objeto, não por instrução de desenho. */
interface Halo {
  halo: Graphics
  /** Polígono de alcance da luz; vazia quando não há parede recortando. */
  sombra: Graphics
  /** TINGE O OBJETO: o disco que pinta o próprio objeto da cor do brilho; vazio quando a luz não tinge. */
  nucleo: Graphics
  /** O claro da luz animada (`luz/claroVivo.ts`), no lugar do `halo`; `null` na luz parada e nos quatro ritmos de antes. */
  vivo: ClaroVivo | null
}

/** O núcleo que tinge: cheio no meio do objeto, apagando até a beira dele. */
const PARADAS_DO_NUCLEO: readonly { offset: number; alpha: number }[] = [
  { offset: 0, alpha: 1 },
  { offset: 0.55, alpha: 0.85 },
  { offset: 1, alpha: 0 },
]

function criarGradienteDoNucleo(cor: string): FillGradient {
  const [r, g, b] = new Color(cor).toUint8RgbArray()
  return new FillGradient({
    type: 'radial',
    center: { x: 0.5, y: 0.5 },
    innerRadius: 0,
    outerCenter: { x: 0.5, y: 0.5 },
    outerRadius: 0.5,
    textureSpace: 'local',
    colorStops: PARADAS_DO_NUCLEO.map(({ offset, alpha }) => ({ offset, color: { r, g, b, a: alpha } })),
  })
}

interface PolygonCache {
  occluders: Segment[]
  polygon: RegionPoint[]
}

/** Chave do recorte: luz na mesma pose com os mesmos obstáculos reaproveita o raycast. */
function lightShapeKey(light: Light): string {
  return `${light.id}|${light.x}|${light.y}|${light.radius}`
}

/**
 * Renderer de luzes com cache de FillGradient por cor + intensidade. Cada
 * gradiente cria uma textura (FillGradient.d.ts: "important to destroy"):
 * gradiente que sai de uso é destruído no fim do draw, e `destroy()` limpa
 * tudo no teardown. Instanciar no setup() de cada canvas, nunca em módulo.
 *
 * A luz PARA NA PAREDE: o alcance de cada luz é o mesmo raycast da visão
 * (`computeVisibility`), e o polígono resultante entra como máscara do halo.
 * Máscara em vez de desenhar o polígono direto porque o gradiente é em espaço
 * LOCAL — preenchendo o polígono, ele seria esticado para a caixa do polígono
 * e o centro da luz sairia do lugar (pixi.js generateTextureFillMatrix.js).
 */
export function createLightsRenderer(): LightsRenderer {
  const cache = new Map<string, FillGradient>()
  const polygons = new Map<string, PolygonCache>()
  const quedasDaForma = criarQuedasDaForma(quedaDoHalo)
  // Só nascem com uma luz animada: a queda do halo numa textura (o gradiente não gira nem encolhe) e os desenhos.
  const texturasDosDesenhos = criarTexturasDosDesenhos()
  let texturaDoHalo: Texture | null = null
  const halos: Halo[] = []
  let markers: Graphics | null = null

  /** Cresce o pool de halos até `count` e mantém os marcadores como último filho. */
  function ensureHalos(container: Container, count: number): Graphics {
    while (halos.length < count) {
      const sombra = new Graphics()
      const halo = new Graphics()
      // Multiplica: o objeto embaixo fica da cor do brilho sem perder o desenho (madeira, ferragem, sombra).
      const nucleo = new Graphics({ blendMode: 'multiply', visible: false })
      halos.push({ halo, sombra, nucleo, vivo: null })
      container.addChild(sombra, halo, nucleo)
    }
    if (markers === null) markers = new Graphics({ label: 'marcasDasLuzes' })
    // addChild de quem já é filho re-empilha no topo: marcador de uma luz nunca
    // fica sob o halo de outra.
    container.addChild(markers)
    return markers
  }

  function clipPolygon(light: Light, occluders: Segment[]): RegionPoint[] {
    const key = lightShapeKey(light)
    const cached = polygons.get(key)
    if (cached && cached.occluders === occluders) return cached.polygon
    const polygon = computeVisibility({ x: light.x, y: light.y }, occluders, light.radius, 'luz')
    polygons.set(key, { occluders, polygon })
    return polygon
  }

  /**
   * TINGE O OBJETO (0.6.41): o disco do tamanho do objeto que brilha, por cima dele. Sem ritmo, fica na força escolhida;
   * com ritmo, quem acerta a força a cada passo é o `bater`.
   */
  function pintarNucleo(nucleo: Graphics, light: Light, usados: Set<string>): void {
    const tinge = light.tingeDoObjeto
    if (tinge === undefined || !(tinge.raio > 0) || !(tinge.forca > 0)) return
    // A luz animada pode trocar de cor: o disco é branco, e a cor de agora entra por cima dele.
    const cor = ehAnimacaoNova(light.ritmo) ? '#ffffff' : light.color
    const chave = `nucleo|${new Color(cor).toHex()}`
    let gradiente = cache.get(chave)
    if (!gradiente) {
      gradiente = criarGradienteDoNucleo(cor)
      cache.set(chave, gradiente)
    }
    usados.add(chave)
    nucleo.circle(light.x, light.y, tinge.raio).fill(gradiente)
    nucleo.visible = true
    nucleo.tint = 0xffffff
    nucleo.alpha = light.ritmo === undefined ? tinge.forca : 0
  }

  /** O claro de uma luz animada, no lugar do halo dela: a mesma queda e a mesma força no centro. */
  function animarHalo(light: Light, occluders: Segment[]): ClaroVivo {
    const inteiro = clipPolygon(light, occluders)
    const { forma } = light
    const claro = criarClaroVivo(
      { x: light.x, y: light.y, raio: light.radius, poligono: areaDaLuz(light, inteiro), poligonoInteiro: inteiro, ...(forma !== undefined ? { forma } : {}) },
      {
        queda(x, y, raio) {
          if (forma !== undefined) return quedasDaForma.deitar({ x, y, forma }, raio, 0)
          texturaDoHalo ??= texturaPintada((t) => {
            const queda = t < 1 ? quedaDoHalo(t) : 0
            return [queda, queda]
          })
          return { texture: texturaDoHalo, matrix: matrizRedonda(x, y, raio) }
        },
        desenho: (figura) => texturasDosDesenhos.de(figura, 0),
        cor: (cor) => cor,
        mistura: 'normal',
      },
    )
    return claro
  }

  /** Luzes e obstáculos da última pintura dos halos; `null` = nada pintado ainda. */
  let lastHalos: { lights: Light[]; occluders: Segment[] } | null = null

  function sameHalos(lights: Light[], occluders: Segment[]): boolean {
    if (lastHalos === null || lastHalos.occluders !== occluders || lastHalos.lights.length !== lights.length) return false
    const previous = lastHalos.lights
    return lights.every((light, i) => light === previous[i])
  }

  /** Halos (gradiente + recorte por parede) e a coleta de gradientes e recortes fora de uso. */
  function drawHalos(container: Container, lights: Light[], occluders: Segment[]): void {
    const usedGradients = new Set<string>()
    const usedPolygons = new Set<string>()
    quedasDaForma.comecar()

    for (let i = 0; i < halos.length; i += 1) {
      const { halo, sombra, nucleo } = halos[i]
      halo.clear()
      sombra.clear()
      nucleo.clear()
      nucleo.visible = false
      halo.mask = null
      halos[i].vivo?.destruir()
      halos[i].vivo = null
      const light: Light | undefined = lights[i]
      // ESTADO DO MUNDO: apagada pelo estado ("energia desligada") não ilumina.
      if (light === undefined || !(light.radius > 0) || light.apagada === true) {
        halo.visible = false
        continue
      }
      if (ehAnimacaoNova(light.ritmo)) {
        halo.visible = false
        usedPolygons.add(lightShapeKey(light))
        const vivo = animarHalo(light, occluders)
        halos[i].vivo = vivo
        container.addChildAt(vivo.no, container.getChildIndex(halo))
        pintarNucleo(nucleo, light, usedGradients)
        continue
      }
      halo.visible = true
      halo.alpha = 1
      // RAIO CLARO e CONE (`Light.forma`): a queda é uma textura no espaço do mapa, e o polígono já sai cortado, sem máscara.
      if (light.forma !== undefined) {
        usedPolygons.add(lightShapeKey(light))
        const area = areaDaLuz(light, clipPolygon(light, occluders))
        const queda = quedasDaForma.deitar({ x: light.x, y: light.y, forma: light.forma }, light.radius, 0)
        if (area.length >= 3) halo.poly(area, true).fill({ ...queda, textureSpace: 'global', color: light.color, alpha: clamp01(light.intensity) * LIGHT_GRADIENT_STOPS[0].alphaPerIntensity })
        pintarNucleo(nucleo, light, usedGradients)
        continue
      }
      const key = lightGradientKey(light)
      let gradient = cache.get(key)
      if (!gradient) {
        gradient = createLightGradient(light)
        cache.set(key, gradient)
      }
      usedGradients.add(key)
      halo.circle(light.x, light.y, light.radius).fill(gradient)
      pintarNucleo(nucleo, light, usedGradients)
      if (occluders.length === 0) continue
      usedPolygons.add(lightShapeKey(light))
      const polygon = clipPolygon(light, occluders)
      if (polygon.length < 3) continue
      sombra.poly(polygon, true).fill({ color: 0xffffff })
      halo.mask = sombra
    }

    for (const [key, gradient] of cache) {
      if (!usedGradients.has(key)) {
        cache.delete(key)
        gradient.destroy()
      }
    }
    for (const key of polygons.keys()) {
      if (!usedPolygons.has(key)) polygons.delete(key)
    }
    quedasDaForma.varrer()
  }

  /** O passo do último `bater`; `null` = os halos foram repintados e a força de cada um está por escrever. */
  let passoDoRitmo: number | null = null

  function bater(reduzido: boolean): void {
    if (lastHalos === null || !lastHalos.lights.some((light) => light.ritmo !== undefined)) return
    const passo = reduzido ? -1 : Math.floor(agoraDosRitmos() / PASSO_DO_RITMO_MS)
    if (passo === passoDoRitmo) return
    passoDoRitmo = passo
    const nivel = !reduzido && lastHalos.lights.some((light) => light.ritmo?.tipo === 'musica') ? nivelDaMusicaAgora() : null
    lastHalos.lights.forEach((light, i) => {
      if (light.ritmo === undefined) return
      const { halo, nucleo, vivo } = halos[i]
      let forca: number
      if (vivo === null) {
        forca = forcaDoRitmo(light.ritmo, passo * PASSO_DO_RITMO_MS, light.id, reduzido)
        const alfa = Math.round(forca * 100) / 100
        if (halo.visible && halo.alpha !== alfa) halo.alpha = alfa
      } else {
        const cor = new Color(light.color).toNumber()
        const quadro = quadroDaAnimacao(light.ritmo, passo * PASSO_DO_RITMO_MS, light.id, cor, reduzido, nivel)
        forca = quadro.forca
        vivo.por(quadro, cor, clamp01(light.intensity) * LIGHT_GRADIENT_STOPS[0].alphaPerIntensity)
        nucleo.tint = quadro.cor ?? cor
      }
      if (!nucleo.visible || light.tingeDoObjeto === undefined) return
      // O objeto toma a cor só no que o brilho sobe acima do mínimo: no vale ele fica com a cor dele.
      const minimo = comAForca(light.ritmo, minimoDoRitmo(light.ritmo) / 100)
      const subida = minimo >= 1 ? 1 : comAForca(light.ritmo, (forca - minimo) / (1 - minimo))
      const tom = Math.round(light.tingeDoObjeto.forca * subida * 100) / 100
      if (nucleo.alpha !== tom) nucleo.alpha = tom
    })
  }

  function draw(container: Container, lights: Light[], options: LightsDrawOptions = {}): void {
    const { selectedLightId = null, cameraScale = 1, occluders = [], showMarkers = true, semHalo = false, semMarcador } = options
    const scale = Number.isFinite(cameraScale) && cameraScale > 0 ? cameraScale : 1
    const markersGraphics = ensureHalos(container, lights.length)
    if (semHalo) {
      // À noite o mapa de luz já tinge o objeto: o núcleo sai junto do halo.
      for (const { halo, nucleo, vivo } of halos) {
        halo.visible = false
        nucleo.visible = false
        if (vivo !== null) vivo.no.visible = false
      }
      // A volta do halo repinta tudo (`drawHalos` refaz o `visible` de cada um).
      lastHalos = null
    } else {
      // Halo e recorte não dependem do zoom nem da seleção: com as mesmas luzes
      // (item a item — o filtro de camada devolve lista nova a cada redesenho)
      // e os mesmos obstáculos, só o marcador em px de tela é refeito.
      if (!sameHalos(lights, occluders)) {
        drawHalos(container, lights, occluders)
        passoDoRitmo = null
      }
      lastHalos = { lights: [...lights], occluders }
    }

    markersGraphics.clear()
    markersGraphics.visible = showMarkers
    if (showMarkers) {
      for (const light of lights) {
        if (semMarcador?.(light) === true) continue
        const color = new Color(light.color).toNumber()
        const marker = markersGraphics.circle(light.x, light.y, LIGHT_MARKER_SCREEN_RADIUS / scale)
        // Apagada: o marcador fica vazado, na cor da luz — o mestre acha e sabe que está desligada.
        if (light.apagada === true) marker.stroke({ width: LIGHT_MARKER_OUTLINE_SCREEN_PX / scale, color })
        else marker.fill({ color }).stroke({ width: LIGHT_MARKER_OUTLINE_SCREEN_PX / scale, color: LIGHT_MARKER_OUTLINE_COLOR })
        if (light.id === selectedLightId) {
          markersGraphics.circle(light.x, light.y, LIGHT_HIT_RADIUS).stroke({ width: 3, color: SELECTION_COLOR })
        }
      }
    }
  }

  function destroy(): void {
    for (const gradient of cache.values()) gradient.destroy()
    cache.clear()
    polygons.clear()
    for (const entrada of halos) {
      entrada.vivo?.destruir()
      entrada.vivo = null
    }
    quedasDaForma.destruir()
    texturasDosDesenhos.destruir()
    texturaDoHalo?.destroy(true)
    texturaDoHalo = null
    // Gradientes destruídos: o próximo draw precisa repintar os halos.
    lastHalos = null
  }

  return { draw, bater, liveGradients: () => cache.size, destroy }
}
