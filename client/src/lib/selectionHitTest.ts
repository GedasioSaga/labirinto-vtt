import type { PinosNoToque } from './marcadorDeContinente'
import type { Wall, Light, Region, RegionPoint, Drawing, DrawingPoint, Stair, MapData, CamadaId, Pin, ConcealZone } from '../types/map'
import { findConcealZoneAt } from './concealZones'
import type { Selection } from '../types/tools'
import { findTokenAt } from '../pixi/tokenInteraction'
import { findPropAt } from '../pixi/propInteraction'
import {
  visibleWalls, visibleRegions, visibleStairs, visibleLights, visibleDrawings, visibleTokens, visibleProps, visiblePins,
} from './layers'
import { contextoDeCamadas } from './camadas/consulta'
import { camadaTravada } from './camadas/trava'
import { canInteract, isHidden } from './itemTransform'
import { findPinAt, findPinsAt } from './pins'
import { circuloDaEscada } from './escadaDeBueiro'
import { stairCenterline } from './stairCurve'
import { desenhoFicaSobAsSalas } from './desenhoSobAsSalas'
import { ehPinturaDeBalde } from './baldeDeTinta'
import { carimboNoPonto } from './carimbos'
import { idDaParedeInteira } from '../regras/paredeCurva/noMapa'

export interface Point {
  x: number
  y: number
}

const WALL_HIT_TOLERANCE = 8
export const LIGHT_HIT_RADIUS = 14

function distanceToSegment(point: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lengthSquared = dx * dx + dy * dy
  if (lengthSquared === 0) return Math.hypot(point.x - a.x, point.y - a.y)
  let t = ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared
  t = Math.max(0, Math.min(1, t))
  const closestX = a.x + t * dx
  const closestY = a.y + t * dy
  return Math.hypot(point.x - closestX, point.y - closestY)
}

export function findWallAt(walls: Wall[], point: Point, tolerance = WALL_HIT_TOLERANCE): Wall | null {
  for (let i = walls.length - 1; i >= 0; i -= 1) {
    const wall = walls[i]
    if (distanceToSegment(point, { x: wall.x1, y: wall.y1 }, { x: wall.x2, y: wall.y2 }) <= tolerance) {
      return wall
    }
  }
  return null
}

/**
 * A porta na divisa de duas salas divide a linha com a parede da outra sala, que segue inteira no mapa. O clique no vão
 * pega a porta, que é o que se vê ali; ao lado dela, a parede. A folga cobre a divisa que ficou a quase 1 px.
 */
const FOLGA_DA_PORTA_NA_DIVISA = 2

function portaEmCimaDaParede(walls: Wall[], parede: Wall, point: Point): Wall | null {
  if (parede.door !== null) return null
  const ate = distanceToSegment(point, { x: parede.x1, y: parede.y1 }, { x: parede.x2, y: parede.y2 }) + FOLGA_DA_PORTA_NA_DIVISA
  return findWallAt(walls.filter((w) => w.door !== null), point, ate)
}

const STAIR_HIT_TOLERANCE = 8 // mesma tolerância de WALL_HIT_TOLERANCE — lance tem espessura de interação equivalente à de uma parede

/**
 * Acerta se `point` está perto de QUALQUER segmento do lance (hoje só 1,
 * shape 'straight' — 'l'/'double' terão mais de um segmento quando a
 * ferramenta de criação deles existir, e este loop já cobre isso de graça).
 *
 * O alcance é o MAIOR entre `tolerance` e meia largura do degrau: o lance é
 * desenhado como uma faixa de `stepWidth` de largura (`pixi/drawStairs.ts`),
 * e clicar dentro do que está desenhado tem de selecionar. Com o alcance fixo
 * de 8 px, uma escada de 64 px de largura só respondia numa tira central de
 * 16 px — o passeio cego de 16/09/2026 mediu 0 de 4 tentativas de selecionar
 * uma escada clicando em cima dela. A ordem de prioridade não muda: escada
 * continua sendo testada DEPOIS de parede (não rouba clique de parede) e
 * ANTES de região, em `findSelectableAt`.
 */
export function findStairAt(stairs: Stair[], point: Point, tolerance = STAIR_HIT_TOLERANCE): Stair | null {
  for (let i = stairs.length - 1; i >= 0; i -= 1) {
    const stair = stairs[i]
    // Espiral e bueiro: o que está desenhado é o círculo inteiro (`circuloDaEscada`), não a faixa do lance.
    const circle = circuloDaEscada(stair)
    if (circle !== null) {
      if (Math.hypot(point.x - circle.center.x, point.y - circle.center.y) <= circle.radius + tolerance) return stair
      continue
    }
    const reach = Math.max(tolerance, stair.stepWidth / 2)
    // Escada curva: a linha do meio é o arco desenhado, em cordas (`lib/stairCurve.ts`).
    for (const segment of stairCenterline(stair)) {
      if (distanceToSegment(point, { x: segment.x1, y: segment.y1 }, { x: segment.x2, y: segment.y2 }) <= reach) {
        return stair
      }
    }
  }
  return null
}

/**
 * Toque do JOGADOR numa escada que leva a outro andar: o pino invisível dela
 * (`Pin.escadaId`, `lib/stairTravel.ts`), ou `null` se ali não tem escada ou a
 * escada não leva a lugar nenhum. O lance inteiro responde, com a mesma folga
 * de `findStairAt` — a escada é o alvo, não um ponto escondido na boca dela.
 * Só olha escada em camada visível: a que o jogador não enxerga não se toca.
 */
export function findStairPinAt(map: Pick<MapData, 'stairs' | 'pins' | 'hiddenLayers'>, point: Point, tolerance = STAIR_HIT_TOLERANCE): Pin | null {
  const linked = visibleStairs(map.stairs, map.hiddenLayers).filter((stair) => map.pins.some((p) => p.escadaId === stair.id))
  const stair = findStairAt(linked, point, tolerance)
  if (stair === null) return null
  return map.pins.find((p) => p.escadaId === stair.id) ?? null
}

/**
 * O que o toque do JOGADOR abre no mapa do recorte: o pino que se desenha ali
 * (ele fica por cima) ou, no lance de uma escada que leva a outro andar, o pino
 * invisível dela. É a única chamada do `PlayerView` para "tocou em quê?" — a
 * escada não depende de alguém lembrar de perguntar por ela à parte.
 */
export function findPlayerPinAt(map: Pick<MapData, 'stairs' | 'pins' | 'hiddenLayers'>, point: Point, tolerance: number): Pin | null {
  return findPinAt(visiblePins(map.pins, map.hiddenLayers), point, tolerance) ?? findStairPinAt(map, point, tolerance)
}

/**
 * TUDO o que o toque do JOGADOR alcança no mapa do recorte: os pinos à vista
 * sob o dedo, do mais perto ao mais longe, e depois o pino da escada cujo
 * lance está ali. Com mais de um, o jogador escolhe ("Aqui há 2 coisas").
 * Só lê o recorte: pino secreto, oculto ou sob a névoa não chega aqui, então
 * nem conta na lista.
 */
export function findPlayerPinsAt(map: Pick<MapData, 'stairs' | 'pins' | 'hiddenLayers'>, point: Point, tolerance: number): Pin[] {
  const pins = findPinsAt(visiblePins(map.pins, map.hiddenLayers), point, tolerance)
  const stairPin = findStairPinAt(map, point, tolerance)
  return stairPin === null || pins.includes(stairPin) ? pins : [...pins, stairPin]
}

export function findLightAt(lights: Light[], point: Point, handleRadius = LIGHT_HIT_RADIUS): Light | null {
  for (let i = lights.length - 1; i >= 0; i -= 1) {
    const light = lights[i]
    if (Math.hypot(point.x - light.x, point.y - light.y) <= handleRadius) {
      return light
    }
  }
  return null
}

/** Luz que o clique não alcança por causa da ficha: presa nela, ou com o centro sob ela. */
export interface LightOnToken {
  id: string
  attached: boolean
}

/**
 * As luzes que o painel da ficha oferece. Em `findSelectableAt` a ficha vence
 * a luz, e o alvo da luz (`LIGHT_HIT_RADIUS`) é menor que o da ficha: a tocha
 * presa fica no centro da ficha, então nenhum clique a seleciona de novo —
 * nem depois de soltar, porque soltar a deixa ali. Sem este caminho, Cor,
 * Intensidade, raio e "Soltar" ficavam fora de alcance. Luz em camada oculta
 * não entra, como no hit-test.
 */
export function lightsOnToken(map: MapData, tokenId: string): LightOnToken[] {
  const token = map.tokens.find((t) => t.id === tokenId)
  if (!token) return []
  return visibleLights(map.lights, map.hiddenLayers)
    .filter((l) => l.attachedTokenId === tokenId || findTokenAt([token], { x: l.x, y: l.y }, map.grid) !== null)
    .map((l) => ({ id: l.id, attached: l.attachedTokenId === tokenId }))
}

export function isPointInPolygon(point: Point, points: RegionPoint[]): boolean {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const xi = points[i].x
    const yi = points[i].y
    const xj = points[j].x
    const yj = points[j].y
    const intersects = yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi
    if (intersects) inside = !inside
  }
  return inside
}

export function findRegionAt(regions: Region[], point: Point): Region | null {
  for (let i = regions.length - 1; i >= 0; i -= 1) {
    const region = regions[i]
    if (region.points.length >= 3 && isPointInPolygon(point, region.points)) {
      return region
    }
  }
  return null
}

const DRAWING_HIT_TOLERANCE = 8

function distanceToPolyline(point: Point, points: Point[]): number {
  let min = Infinity
  for (let i = 0; i < points.length - 1; i += 1) {
    min = Math.min(min, distanceToSegment(point, points[i], points[i + 1]))
  }
  return min
}

/** Aproximação de largura de texto pra hit-test — não é medida real de glyph
 * (isso só existe depois do Pixi renderizar), é heurística: `0.55 * fontSize`
 * por caractere, suficiente pra clicar em cima do rótulo com folga. */
export function estimateTextWidth(text: string, fontSize: number): number {
  return text.length * fontSize * 0.55
}

export function findDrawingAt(drawings: Drawing[], point: Point, tolerance = DRAWING_HIT_TOLERANCE): Drawing | null {
  for (let i = drawings.length - 1; i >= 0; i -= 1) {
    const drawing = drawings[i]

    if (drawing.kind === 'text') {
      const width = estimateTextWidth(drawing.text, drawing.fontSize)
      const withinX = point.x >= drawing.x - 4 && point.x <= drawing.x + width + 4
      const withinY = point.y >= drawing.y - 4 && point.y <= drawing.y + drawing.fontSize + 4
      if (withinX && withinY) return drawing
      continue
    }

    const reach = tolerance + drawing.width / 2

    if (drawing.kind === 'freehand' || drawing.kind === 'curve' || drawing.kind === 'path') {
      // O Caminho entra aqui pela MESMA conta dos outros traços abertos, e o
      // `reach` (metade da espessura + tolerância) faz o clique valer em
      // qualquer ponto da faixa, não só na linha do meio: uma trilha de uma
      // célula de largura tem de ser clicável onde ela é pintada.
      if (drawing.points.length >= 2 && distanceToPolyline(point, drawing.points) <= reach) return drawing
    } else if (drawing.kind === 'line') {
      if (distanceToSegment(point, { x: drawing.x1, y: drawing.y1 }, { x: drawing.x2, y: drawing.y2 }) <= reach) return drawing
    } else if (drawing.kind === 'circle') {
      const distanceToCenter = Math.hypot(point.x - drawing.cx, point.y - drawing.cy)
      const hit = drawing.filled ? distanceToCenter <= drawing.radius : Math.abs(distanceToCenter - drawing.radius) <= reach
      if (hit) return drawing
    } else if (drawing.kind === 'rect') {
      // Preenchido: contido no retângulo já basta (a borda cai dentro do
      // intervalo inclusivo). Vazado: só perto de uma das 4 arestas — mesma
      // ideia de findWallAt, um distanceToSegment por lado.
      const withinFill =
        point.x >= drawing.x && point.x <= drawing.x + drawing.w && point.y >= drawing.y && point.y <= drawing.y + drawing.h
      if (drawing.filled && withinFill) return drawing
      if (!drawing.filled) {
        const corners: Point[] = [
          { x: drawing.x, y: drawing.y },
          { x: drawing.x + drawing.w, y: drawing.y },
          { x: drawing.x + drawing.w, y: drawing.y + drawing.h },
          { x: drawing.x, y: drawing.y + drawing.h },
        ]
        for (let i = 0; i < corners.length; i += 1) {
          if (distanceToSegment(point, corners[i], corners[(i + 1) % corners.length]) <= reach) return drawing
        }
      }
    } else if (drawing.kind === 'ellipse') {
      // Distância normalizada ao contorno (nx,ny em unidades de raio): 0 no
      // centro, 1 exatamente na borda. Preenchido: <=1 já é "dentro". Vazado:
      // heurística — converte a folga em px (reach) numa folga na distância
      // normalizada usando o MENOR raio como escala local; não é a distância
      // geométrica exata ao contorno de uma elipse não-circular (não existe
      // fórmula fechada simples), mas erra pouco pra elipses razoavelmente
      // "redondas" e nunca deixa de achar clique bem em cima do traço — mesmo
      // espírito de aproximação de estimateTextWidth, acima.
      const nx = drawing.rx === 0 ? point.x - drawing.cx : (point.x - drawing.cx) / drawing.rx
      const ny = drawing.ry === 0 ? point.y - drawing.cy : (point.y - drawing.cy) / drawing.ry
      const normalizedDistance = Math.hypot(nx, ny)
      if (drawing.filled) {
        if (normalizedDistance <= 1) return drawing
      } else {
        const effectiveRadius = Math.max(Math.min(drawing.rx, drawing.ry), 1)
        if (Math.abs(normalizedDistance - 1) * effectiveRadius <= reach) return drawing
      }
    } else if (drawing.kind === 'polygon') {
      if (drawing.points.length >= 3) {
        if (drawing.filled && isPointInPolygon(point, drawing.points)) return drawing
        const n = drawing.points.length
        for (let i = 0; i < n; i += 1) {
          if (distanceToSegment(point, drawing.points[i], drawing.points[(i + 1) % n]) <= reach) return drawing
        }
      }
    }
  }
  return null
}

const VERTEX_MAGNET_TOLERANCE = 12

/**
 * Varre todos os pontos "grudáveis" já existentes no mapa — as 2 pontas de
 * cada Wall, todo RegionPoint de cada Region, e os pontos de todo Drawing do
 * tipo 'line' (as 2 pontas) ou 'curve' (todos os pontos) — e retorna o mais
 * próximo de `point` que esteja dentro de `tolerance` pixels, ou `null` se
 * nenhum estiver perto o bastante.
 *
 * Usado pelo "ímã" de vértice ao desenhar Parede/Linha (PixiCanvas): grudar
 * no vértice exato evita ponta solta boiando perto de uma estrutura já
 * desenhada sem tocar nela de verdade. 'freehand' fica de fora de propósito —
 * um traço à mão livre não tem vértice estrutural pra conectar.
 *
 * Varre só entidades em camada VISÍVEL (map.hiddenLayers) — sem isso o ímã
 * gruda em vértice de parede/região/desenho que o usuário acabou de esconder,
 * e a feature parece meio quebrada (grudar em algo que não se vê na tela).
 *
 * `excludeWallId` — bug G4 (fechamento de canto): ao ARRASTAR a ponta de uma
 * Wall já existente (não uma em criação), a própria wall sendo arrastada
 * também está em `map.walls`, e sua OUTRA ponta é um candidato geometricamente
 * válido mas espúrio (a parede pode grudar na própria outra ponta em vez da
 * parede vizinha que o usuário está tentando alcançar). Passe o `id` da wall
 * em arrasto para excluí-la da varredura — mesmo padrão que PixiCanvas já usa
 * pro fallback `computeAlignment` (filtro `wall.id !== draggingWallPointId`).
 */
export function findNearestExistingVertex(
  map: MapData,
  point: Point,
  tolerance = VERTEX_MAGNET_TOLERANCE,
  excludeWallId?: string,
): Point | null {
  let nearest: Point | null = null
  let nearestDistance = Infinity

  const consider = (candidate: Point) => {
    const distance = Math.hypot(point.x - candidate.x, point.y - candidate.y)
    if (distance <= tolerance && distance < nearestDistance) {
      nearestDistance = distance
      nearest = candidate
    }
  }

  for (const wall of visibleWalls(map.walls, map.hiddenLayers)) {
    if (wall.id === excludeWallId) continue
    consider({ x: wall.x1, y: wall.y1 })
    consider({ x: wall.x2, y: wall.y2 })
  }

  for (const region of visibleRegions(map.regions, map.hiddenLayers)) {
    for (const vertex of region.points) {
      consider(vertex)
    }
  }

  for (const drawing of visibleDrawings(map.drawings, map.hiddenLayers)) {
    if (drawing.kind === 'line') {
      consider({ x: drawing.x1, y: drawing.y1 })
      consider({ x: drawing.x2, y: drawing.y2 })
    } else if (drawing.kind === 'curve') {
      for (const vertex of drawing.points) {
        consider(vertex)
      }
    }
  }

  return nearest
}

export function findCurveControlPointAt(points: DrawingPoint[], point: Point, handleRadius = 8): number | null {
  for (let i = 0; i < points.length; i += 1) {
    if (Math.hypot(point.x - points[i].x, point.y - points[i].y) <= handleRadius) {
      return i
    }
  }
  return null
}

export interface SelectableHit extends Selection {
  draggable: boolean
}

/**
 * Ficha, objeto e luz: pequenos e em primeiro plano, ganham de tudo. `pinos`:
 * MAPA DE CONTINENTE — a ficha desenhada como pino responde no pino inteiro
 * (`findTokenAt`); ausente = o disco de sempre.
 */
function findForegroundAt(map: MapData, point: Point, pinos?: PinosNoToque): SelectableHit | null {
  const token = findTokenAt(visibleTokens(map.tokens, map.hiddenLayers), point, map.grid, pinos)
  if (token) return { kind: 'token', id: token.id, draggable: true }

  // `map`: o de cima NA TELA, na ordem da pilha (Decoração por cima de Objetos), não só a da lista.
  const prop = findPropAt(visibleProps(map.props, map.hiddenLayers), point, map)
  if (prop) return { kind: 'prop', id: prop.id, draggable: true }

  const light = findLightAt(visibleLights(map.lights, map.hiddenLayers), point)
  if (light) return { kind: 'light', id: light.id, draggable: false }

  return null
}

/**
 * Agente B3 (dossiê F4, bug3): TODO kind de Drawing agora move o corpo
 * inteiro (mapFactory.moveDrawing cobre os 7 kinds — ver CONTRATO), por isso
 * `draggable` é sempre true aqui. 'curve' continua arrastando vértice por um
 * caminho separado, direto no PixiCanvas, que não passa por este campo — mas
 * o CORPO da curva também é `moveDrawing`-compatível.
 */
function drawingHitAt(drawings: Drawing[], point: Point): SelectableHit | null {
  const drawing = findDrawingAt(drawings, point)
  return drawing ? { kind: 'drawing', id: drawing.id, draggable: true } : null
}

/**
 * Parede (porta inclusive: é parede com `door`) e escada.
 *
 * PAREDE PRESA A UM DESENHO (`Wall.desenhoId`, "Paredes ao redor"): ela é
 * parte do desenho, então o clique nela pega o DESENHO dono — é nele que se
 * liga, troca e solta as paredes todas de uma vez. Ela nunca sai selecionada
 * sozinha. Com o desenho escondido (camada oculta), a presa não responde: o
 * clique passa para o que está embaixo.
 */
function findStructureAt(map: MapData, point: Point): SelectableHit | null {
  const visiveis = visibleWalls(map.walls, map.hiddenLayers)
  const donos = visiveis.some((parede) => parede.desenhoId !== undefined)
    ? new Set(visibleDrawings(map.drawings, map.hiddenLayers).map((drawing) => drawing.id))
    : null
  const clicaveis = donos === null ? visiveis : visiveis.filter((parede) => parede.desenhoId === undefined || donos.has(parede.desenhoId))
  const acertada = findWallAt(clicaveis, point)
  const wall = acertada === null ? null : (portaEmCimaDaParede(clicaveis, acertada, point) ?? acertada)
  if (wall) return wall.desenhoId === undefined ? { kind: 'wall', id: idDaParedeInteira(map.walls, wall.id), draggable: false } : { kind: 'drawing', id: wall.desenhoId, draggable: true }

  // DEPOIS de wall, ANTES de region: escada encostada em parede não pode
  // roubar o clique da parede (testado antes: se viesse antes de wall, o
  // hit-test de escada, com a mesma tolerância, venceria por estar mais no
  // topo da pilha de prioridade). Escada não é arrastável nesta versão —
  // arrasto de ponta/corpo é território do integrador (updateStairPoint/
  // moveStair, ver CONTRATO), mesmo padrão de wall (draggable: false aqui,
  // drag tratado à parte em PixiCanvas.tsx).
  const stair = findStairAt(visibleStairs(map.stairs, map.hiddenLayers), point)
  if (stair) return { kind: 'stair', id: stair.id, draggable: false }

  return null
}

/**
 * CARIMBO (Fase 2, 15/11/2026): o objeto da ferramenta Carimbos debaixo do
 * ponto, o de cima na tela (`carimboNoPonto`). Só o que o mestre vê: a camada
 * dele (Terreno, pelo ponto único) com o olho aberto. Anda pelo arrasto da
 * seleção (`moveSelectionLive`), por isso `draggable`.
 */
function carimboHitAt(map: MapData, point: Point): SelectableHit | null {
  if (map.carimbos === undefined || map.carimbos.length === 0) return null
  const camadas = contextoDeCamadas(map)
  const carimbo = carimboNoPonto(map.carimbos, point, (c) => camadas.mestreVe(camadas.camadaDe('carimbo', c)))
  return carimbo === null ? null : { kind: 'carimbo', id: carimbo.id, draggable: true }
}

function regionHitAt(map: MapData, point: Point): SelectableHit | null {
  const region = findRegionAt(visibleRegions(map.regions, map.hiddenLayers), point)
  return region ? { kind: 'region', id: region.id, draggable: false } : null
}

/**
 * Cadeia de prioridade única de hit-test, usada pela ferramenta "Selecionar"
 * (e pelo cursor de hover, que precisa prometer o mesmo alvo do clique):
 * 1. ficha, objeto, luz — pequenos, em primeiro plano;
 * 2. Texto e Caminho — por cima da planta, ganham da parede como sempre;
 * 3. parede (e porta) e escada;
 * 4. desenhos do botão Desenho (traço do Pincel, Linha, Curva, Círculo,
 *    Elipse, Retângulo, Polígono — `desenhoFicaSobAsSalas`), menos a pintura
 *    do balde;
 * 5. sala (área grande, não deve "engolir" clique destinado a algo menor por
 *    cima);
 * 6. a pintura do balde do Pincel (`ehPinturaDeBalde`), por último.
 *
 * PAREDE > DESENHO > SALA (pedido de 08/10/2026): a pintura do balde é um
 * polígono CHEIO uma célula maior que a sala, então acertava qualquer ponto em
 * cima da parede e a parede ficava impossível de selecionar. Agora o desenho
 * mora sob a parede na tela (`pixi/PixiCanvas.tsx`) e no clique também.
 *
 * SALA > PINTURA DO BALDE (pedido de 11/11/2026: "eu pintei e coloquei a
 * textura por cima, agora não consigo selecionar as salas"): a pintura do
 * balde é chão, área grande como a sala, e cobria o miolo dela inteiro — o
 * clique na sala pegava sempre a tinta. Agora ela só responde onde não há sala
 * (nem nada menor por cima). Dentro da sala ela ainda se alcança escondendo a
 * camada Salas, e a borracha (`findErasableAt`) continua achando a tinta antes
 * da sala.
 *
 * Cada array é filtrado pela camada visível (map.hiddenLayers) ANTES do
 * hit-test — item em camada oculta não é selecionável, mesmo que geometricamente
 * o ponto caia em cima dele. Esse é o filtro de hit-test; o filtro de RENDER
 * (o que de fato desenha na tela) é território do integrador em
 * pixi/PixiCanvas.tsx (redrawShapes) e usa as mesmas funções `visible*` de
 * lib/layers.ts — os dois precisam concordar, senão dá pra clicar em algo
 * invisível ou ver algo que não clica.
 */
export function findSelectableAt(map: MapData, point: Point, pinos?: PinosNoToque): SelectableHit | null {
  const drawings = visibleDrawings(map.drawings, map.hiddenLayers)
  const sobAsSalas = drawings.filter(desenhoFicaSobAsSalas)
  return (
    findForegroundAt(map, point, pinos) ??
    drawingHitAt(drawings.filter((drawing) => !desenhoFicaSobAsSalas(drawing)), point) ??
    findStructureAt(map, point) ??
    // O carimbo logo abaixo da parede, que é onde ele está na tela: a mata
    // densa não engole o clique da parede nem o do objeto por cima.
    carimboHitAt(map, point) ??
    drawingHitAt(sobAsSalas.filter((drawing) => !ehPinturaDeBalde(drawing)), point) ??
    regionHitAt(map, point) ??
    drawingHitAt(sobAsSalas.filter(ehPinturaDeBalde), point)
  )
}

/**
 * A cadeia da BORRACHA: todo desenho antes da parede, como sempre foi. A
 * borracha é ferramenta própria e serve justamente para tirar tinta — com a
 * ordem do clique, passar a borracha sobre a pintura rente à parede apagaria
 * a PAREDE (no modo "Objeto inteiro", de uma vez) em vez da tinta. Apagar a
 * parede continua possível onde não há desenho por cima.
 */
export function findErasableAt(map: MapData, point: Point, pinos?: PinosNoToque): SelectableHit | null {
  return (
    findForegroundAt(map, point, pinos) ??
    drawingHitAt(visibleDrawings(map.drawings, map.hiddenLayers), point) ??
    findStructureAt(map, point) ??
    regionHitAt(map, point)
  )
}

/**
 * A porta sob o ponteiro, para o clique direito (Abrir/Fechar,
 * Trancar/Destrancar sem trocar de ferramenta). Só parede que É porta: a
 * parede lisa ao lado do vão nunca abre o menu. Porta em camada oculta não
 * responde — o que não se vê não se clica. Camada TRAVADA não barra: travar
 * impede mover a porta, não abri-la no meio da sessão.
 */
export function findDoorAt(map: Pick<MapData, 'walls' | 'hiddenLayers'>, point: Point): Wall | null {
  const doors = visibleWalls(map.walls, map.hiddenLayers).filter((wall) => wall.door !== null)
  return findWallAt(doors, point)
}

/**
 * Selecionar dentro de uma zona oculta abre a ZONA, não a sala embaixo dela.
 * A zona é o "tapete" por cima do chão da sala: antes o clique pegava a sala e
 * a zona só se editava trocando para a ferramenta Zona oculta. Só passa na
 * frente de sala e de chão (o fim da cadeia de `findSelectableAt`): ficha,
 * objeto, luz, desenho, parede e escada dentro da zona continuam ganhando o
 * clique, porque são menores e estão por cima.
 */
export function findConcealZoneForSelect(map: MapData, point: Point, pinos?: PinosNoToque): ConcealZone | null {
  const zone = findConcealZoneAt(map.concealZones, point)
  if (zone === null) return null
  // Com os pinos: a cabeça do pino de um jogador dentro da zona é a ficha,
  // não o "tapete" da zona — a mesma área que o clique da ficha usa.
  const hit = findSelectableAt(map, point, pinos)
  return hit === null || hit.kind === 'region' ? zone : null
}

/**
 * A camada de um item já ACERTADO por `findSelectableAt`/`findErasableAt` —
 * a do ponto único (`lib/camadas/consulta.ts`: a escolhida do item ou a do
 * tipo), nunca uma segunda derivação. `null` quando o id não está mais no
 * mapa (o hit veio de um snapshot anterior) e para 'floor', que tem a camada
 * própria de `lib/floorTool.ts` e nunca sai dessas cadeias — o chão é testado
 * à parte, depois delas.
 */
function camadaDoAcerto(map: MapData, hit: Selection): CamadaId | null {
  const camadas = contextoDeCamadas(map)
  switch (hit.kind) {
    case 'token': {
      const token = map.tokens.find((item) => item.id === hit.id)
      return token ? camadas.camadaDe('ficha', token) : null
    }
    case 'prop': {
      const prop = map.props.find((item) => item.id === hit.id)
      return prop ? camadas.camadaDe('objeto', prop) : null
    }
    case 'light': {
      const light = map.lights.find((item) => item.id === hit.id)
      return light ? camadas.camadaDe('luz', light) : null
    }
    case 'drawing': {
      const drawing = map.drawings.find((item) => item.id === hit.id)
      return drawing ? camadas.camadaDe('desenho', drawing) : null
    }
    case 'wall': {
      const wall = map.walls.find((item) => item.id === hit.id)
      return wall ? camadas.camadaDe('parede', wall) : null
    }
    case 'stair': {
      const stair = map.stairs.find((item) => item.id === hit.id)
      return stair ? camadas.camadaDe('escada', stair) : null
    }
    case 'region': {
      const region = map.regions.find((item) => item.id === hit.id)
      return region ? camadas.camadaDe('regiao', region) : null
    }
    case 'carimbo': {
      const carimbo = map.carimbos?.find((item) => item.id === hit.id)
      return carimbo ? camadas.camadaDe('carimbo', carimbo) : null
    }
    // Fase 4: o pino tem camada; a água mora em Chão e o risco do Barranco em Terreno; a zona não mora em camada.
    case 'pin': {
      const pin = map.pins.find((item) => item.id === hit.id)
      return pin ? camadas.camadaDe('pino', pin) : null
    }
    case 'agua':
    case 'poca':
    case 'plataforma':
    case 'gente':
      return 'chao'
    case 'barranco':
    case 'abismo':
    case 'trilho':
      return 'terreno'
    case 'zone':
    case 'floor':
      return null
  }
}

/** A camada travada do item acertado (a que guarda o cadeado), ou `null`. */
function travaDoAcerto(map: MapData, hit: Selection | null): CamadaId | null {
  const camada = hit === null ? null : camadaDoAcerto(map, hit)
  return camada === null ? null : camadaTravada(map, camada)
}

/**
 * "O gesto esbarra numa camada TRAVADA neste ponto?" — devolve a camada que
 * barra, ou `null` quando o caminho está livre.
 *
 * Camada travada significa "o gesto NÃO PASSA por aqui", não "este item não é
 * selecionável". A diferença não é acadêmica: filtrar o item travado do array
 * ANTES do hit-test deixa a cadeia de prioridade seguir em frente e acertar o
 * que está EMBAIXO dele — quem travou a camada Tokens para não esbarrar num
 * token arrastava a SALA inteira por baixo dele, sem aviso nenhum (jornada
 * `e2e/task-jornada-camada-travada.spec.ts`). Travar virava um jeito novo de
 * estragar o mapa.
 *
 * Por isso o teste roda sobre o mapa CRU: a mesma cadeia de prioridade de
 * `findSelectableAt` decide quem está por cima no ponto, e só então se
 * pergunta se a camada DESSE item está travada. Item em camada OCULTA não
 * barra nada — `findSelectableAt` já o descarta, e o que não se vê não pode
 * segurar o gesto. Trava por ITEM (`Lockable.locked`) também não entra aqui:
 * é outro eixo, com outra regra (item travado é clicável de propósito, para
 * chegar ao botão que o destrava em ItemTransformControls).
 */
export function findLockedLayerAt(map: MapData, point: Point, pinos?: PinosNoToque): CamadaId | null {
  if (map.lockedLayers.length === 0) return null
  // Os pinos têm de ser os MESMOS do clique: medir a ficha pelo disco aqui e
  // pelo pino inteiro lá deixaria a cabeça do pino (fora do disco) passar pela
  // trava e o clique pegar a sala de baixo.
  return travaDoAcerto(map, findSelectableAt(map, point, pinos))
}

/**
 * A mesma barreira de `findLockedLayerAt`, na cadeia da BORRACHA
 * (`findErasableAt`: todo desenho antes da parede). Rodar sobre o mapa CRU do
 * piso em edição: o item de camada travada por cima segura a borracha, que
 * não pode seguir em frente e apagar o destravado de baixo (`eraseAt`,
 * PixiCanvas). Camada oculta não barra; trava por item é outro eixo.
 */
export function camadaTravadaNaBorracha(map: MapData, point: Point, pinos?: PinosNoToque): CamadaId | null {
  if (map.lockedLayers.length === 0) return null
  return travaDoAcerto(map, findErasableAt(semOsTiradosPorItem(map), point, pinos))
}

/**
 * O mapa sem o que a borracha já tira UM A UM antes de olhar a camada
 * (`interagiveis`, PixiCanvas): o item travado por ITEM (`locked`) e a ficha
 * ou o objeto oculto no editor (`hidden`). Aqui esses não são alvo nem barreira:
 * quem para a borracha no travado é `travadoPorCima` (`pixi/canvas/ponteiro/borracha.ts`).
 * Sem tirá-los aqui, uma ficha travada (camada livre) por cima de um texto de
 * camada travada respondia "livre", o hit-test pulava os dois e a borracha
 * apagava a sala de baixo.
 */
function semOsTiradosPorItem(map: MapData): MapData {
  return {
    ...map,
    walls: map.walls.filter(canInteract),
    lights: map.lights.filter(canInteract),
    regions: map.regions.filter(canInteract),
    stairs: map.stairs.filter(canInteract),
    // Desenho travado (caça 12/11, E2): a borracha também o tira um a um.
    drawings: map.drawings.filter(canInteract),
    tokens: map.tokens.filter((token) => canInteract(token) && !isHidden(token)),
    props: map.props.filter((prop) => canInteract(prop) && !isHidden(prop)),
  }
}
