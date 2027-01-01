/**
 * FRENTE B (ONDA 2, item #15 do PLANO-REFINAMENTO.md) — desenho do destaque
 * de hover. Metade "desenho" da entrega; a metade "detecção" é
 * `lib/hoverHitTest.ts` (`resolveHoverHit`), que decide QUAL entidade (se
 * alguma) está sob o ponteiro em `mode === 'idle'`. Este módulo só sabe
 * transformar esse `HoverTarget` num contorno na tela — nenhuma decisão de
 * prioridade, nenhuma leitura de `activeTool`/`selection` aqui.
 *
 * PROBLEMA (CONTRATO da tarefa): sem hover o usuário clica no escuro — não
 * sabe o que vai pegar antes de gastar o clique. O contorno abaixo antecipa
 * exatamente isso: a MESMA forma que `findSelectableAt` (`lib/
 * selectionHitTest.ts`) usaria para decidir "o quê" no próximo `pointerdown`.
 *
 * ## Por que este estilo visual (cor/peso), e não o de SELECIONADO
 *
 * `SELECTION_COLOR` (0xffdd55, `pixi/constants.ts`) é amarelo quente e já
 * significa "isto ESTÁ selecionado" em `drawWalls.ts`/`drawRegions.ts`/
 * `drawEditHandles.ts`/etc. — reusar a mesma cor aqui faria o usuário
 * confundir "vou pegar isto se eu clicar" com "isto já está pego" (o próprio
 * CONTRATO da tarefa pede pra evitar essa confusão). `HOVER_COLOR` é um azul
 * frio — oposto de temperatura, não só de matiz, o par mais fácil de
 * distinguir num relance — com metade da opacidade (`HOVER_ALPHA`) e, para
 * formas fechadas/delimitadas, o peso fino da escala do app
 * (`STROKE_WEIGHT.thin` — "contorno discreto", pedido deste CONTRATO).
 *
 * ## Espessura em px de TELA, não de mundo
 *
 * Os dois pesos abaixo são de TELA e viram px de mundo na hora de desenhar
 * (`/ cameraScale`), como o contorno de seleção da parede
 * (`selectionOutlineWidth`, `drawWalls.ts`). Em px de mundo o anel quase
 * sumia com o mapa afastado (1 px a 25% = 0,25 px na tela) e virava um traço
 * gordo de 4 px a 400% — justo o anel que diz "é isto que você vai pegar".
 *
 * Duas famílias de forma, porque uma largura só não serve pras duas:
 *  - `'circle'`/`'rect'`/`'ellipse'`/`'polygon'` (Token, Prop, Luz, Região,
 *    Drawing rect/ellipse/circle/polygon) já são áreas DELIMITADAS — o
 *    contorno fino (`HOVER_OUTLINE_SCREEN_PX`) já é visível porque traça uma
 *    borda que existe de verdade.
 *  - `'segments'` (Parede, Escada, Drawing line/freehand/curve) são
 *    ENTIDADES FINAS — a própria parede pode ter 0.5px de espessura
 *    (`drawWalls.ts`, preset 'thin'); um contorno na mesma largura ficaria
 *    imperceptível. `HOVER_LINE_HALO_SCREEN_PX` (6) desenha um halo translúcido
 *    ao REDOR do traço, na mesma ordem de grandeza da tolerância de clique
 *    real (`WALL_HIT_TOLERANCE`/`DRAWING_HIT_TOLERANCE` = 8,
 *    `lib/selectionHitTest.ts`) — o halo comunica o CORREDOR clicável, não só
 *    o traço de 1px.
 *
 * ## Custo
 *
 * `drawHover` é chamado no MESMO `pointermove` ocioso que já roda
 * `resolveHoverHit` (custo ~0 adicional, ver docstring daquele módulo) — o
 * trabalho novo aqui é só `graphics.clear()` + no máximo 1 forma. Nunca mais
 * de 1 entidade destacada por vez (`HoverTarget` é singular), então não há
 * crescimento com o tamanho do mapa.
 */
import type { Graphics } from 'pixi.js'
import type { MapData } from '../types/map'
import type { Point } from './world'
import type { HoverTarget } from '../lib/hoverHitTest'
import { alcasDaFicha, tokenBoundingBox, propBoundingBox, propCorners } from '../lib/objectTransform'
import { pedacosDaEscolha } from '../regras/paredeCurva/noMapa'
import { temCorpo } from '../regras/veiculo/corpo'
import { contornoDaCercaCurva } from '../lib/cercaCurva'
import { LIGHT_HIT_RADIUS, estimateTextWidth } from '../lib/selectionHitTest'
import { STROKE_WEIGHT } from './constants'
import { pieceBounds } from '../lib/floorSdf'
import { caixaDoCarimbo } from '../lib/carimbos'
import { curvaDoTrilho } from '../lib/trilhosNaSelecao'
import { contornoNoChao } from '../lib/noChaoDaSelecao'
import { circuloDaEscada } from '../lib/escadaDeBueiro'
import { resolveCameraScale } from './drawWalls'
import { areaDoPino, type PinosNoToque } from '../lib/marcadorDeContinente'

/** Azul frio — ver docstring do módulo para a justificativa de não reusar
 *  `SELECTION_COLOR`. */
const HOVER_COLOR = 0x6fc3ff
/** Translúcido de propósito — "contorno FRACO", pedido literal do CONTRATO. */
const HOVER_ALPHA = 0.55
/** Peso do contorno em forma fechada/delimitada, em px de TELA: o traço fino
 *  da escala do app (`pixi/constants.ts`). */
const HOVER_OUTLINE_SCREEN_PX = STROKE_WEIGHT.thin
/** Largura do halo sobre entidade fina (segmento), em px de TELA — ver docstring do módulo. */
const HOVER_LINE_HALO_SCREEN_PX = 6

export type HoverGeometry =
  | { shape: 'circle'; cx: number; cy: number; radius: number }
  | { shape: 'rect'; x: number; y: number; w: number; h: number }
  | { shape: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { shape: 'polygon'; points: Point[] }
  | { shape: 'segments'; segments: Array<{ a: Point; b: Point }> }
  /** Traço comprido e curvo (trilho): um risco só. Em segmentos, a ponta redonda de cada um se somaria à vizinha, em contas. */
  | { shape: 'polyline'; points: Point[] }

function assertNeverKind(value: never): never {
  throw new Error(`drawHover: SelectionKind sem geometria de hover definida: ${JSON.stringify(value)}`)
}

/** Os trechos de um traço aberto (rio, risco do Barranco), ponto a ponto. */
function segmentosDoTraco(pontos: readonly Point[]): Array<{ a: Point; b: Point }> {
  const segmentos: Array<{ a: Point; b: Point }> = []
  for (let i = 0; i + 1 < pontos.length; i += 1) segmentos.push({ a: pontos[i], b: pontos[i + 1] })
  return segmentos
}

function assertNeverDrawingKind(value: never): never {
  throw new Error(`drawHover: Drawing.kind sem geometria de hover definida: ${JSON.stringify(value)}`)
}

function assertNeverShape(value: never): never {
  throw new Error(`drawHover: HoverGeometry.shape sem instrução de desenho definida: ${JSON.stringify(value)}`)
}

/**
 * Geometria pura (sem PixiJS) do contorno de hover para `target` — busca a
 * entidade em `map` pelo `kind`+`id` e devolve a forma que `findSelectableAt`
 * usaria para acertar um clique nela. `null` quando a entidade não existe
 * mais em `map` (janela de corrida: o hover foi calculado num frame, a
 * entidade foi apagada antes do próximo `drawHover`) ou quando a geometria é
 * degenerada demais para desenhar (região/polígono com menos de 3 pontos,
 * traço com menos de 2 pontos) — mesma convenção defensiva de
 * `lib/objectTransform.ts` (`pointsBoundingBox` devolve `null` para lista
 * vazia) e `pixi/drawRegions.ts` (`isDegenerateRegion`).
 */
export function resolveHoverGeometry(map: MapData, target: HoverTarget, pinos?: PinosNoToque): HoverGeometry | null {
  switch (target.kind) {
    case 'token': {
      const token = map.tokens.find((t) => t.id === target.id)
      if (!token) return null
      // MAPA DE CONTINENTE: a ficha-pino responde na área do pino (`tocaNoPino`), e é ela que o contorno mostra.
      if (pinos !== undefined && pinos.ids.has(token.id)) {
        const area = areaDoPino(token, pinos.cameraScale)
        return { shape: 'rect', x: area.minX, y: area.minY, w: area.maxX - area.minX, h: area.maxY - area.minY }
      }
      // VEÍCULO COM CORPO: o contorno é o do casco girado, onde o clique pega.
      if (temCorpo(token)) return { shape: 'polygon', points: alcasDaFicha(token, map.grid).cantos }
      const box = tokenBoundingBox(token, map.grid)
      return { shape: 'circle', cx: token.x, cy: token.y, radius: (box.maxX - box.minX) / 2 }
    }
    case 'prop': {
      const prop = map.props.find((p) => p.id === target.id)
      if (!prop) return null
      // CERCA CURVA: o contorno do pairar é a faixa dobrada no arco, a mesma que o clique pega (`lib/cercaCurva.ts`).
      const curva = contornoDaCercaCurva(prop)
      if (curva !== null) return { shape: 'polygon', points: curva }
      // OBJETO GIRADO: o contorno nos cantos do desenho (`propCorners`), onde o clique pega.
      if (prop.rotation) return { shape: 'polygon', points: propCorners(prop) }
      const box = propBoundingBox(prop)
      return { shape: 'rect', x: box.minX, y: box.minY, w: box.maxX - box.minX, h: box.maxY - box.minY }
    }
    case 'light': {
      const light = map.lights.find((l) => l.id === target.id)
      if (!light) return null
      return { shape: 'circle', cx: light.x, cy: light.y, radius: LIGHT_HIT_RADIUS }
    }
    case 'wall': {
      const wall = map.walls.find((w) => w.id === target.id)
      if (!wall) return null
      return { shape: 'segments', segments: pedacosDaEscolha(map.walls, wall.id).map((w) => ({ a: { x: w.x1, y: w.y1 }, b: { x: w.x2, y: w.y2 } })) }
    }
    case 'stair': {
      const stair = map.stairs.find((s) => s.id === target.id)
      if (!stair) return null
      // Espiral e bueiro: o realce é o círculo desenhado, não o eixo da reta por baixo.
      const circle = circuloDaEscada(stair)
      if (circle !== null) return { shape: 'circle', cx: circle.center.x, cy: circle.center.y, radius: circle.radius }
      return {
        shape: 'segments',
        segments: stair.segments.map((seg) => ({ a: { x: seg.x1, y: seg.y1 }, b: { x: seg.x2, y: seg.y2 } })),
      }
    }
    case 'region': {
      const region = map.regions.find((r) => r.id === target.id)
      if (!region || region.points.length < 3) return null
      return { shape: 'polygon', points: region.points }
    }
    case 'drawing': {
      const drawing = map.drawings.find((d) => d.id === target.id)
      if (!drawing) return null
      switch (drawing.kind) {
        case 'rect':
          return { shape: 'rect', x: drawing.x, y: drawing.y, w: drawing.w, h: drawing.h }
        case 'ellipse':
          return { shape: 'ellipse', cx: drawing.cx, cy: drawing.cy, rx: drawing.rx, ry: drawing.ry }
        case 'circle':
          return { shape: 'circle', cx: drawing.cx, cy: drawing.cy, radius: drawing.radius }
        case 'polygon':
          if (drawing.points.length < 3) return null
          return { shape: 'polygon', points: drawing.points }
        case 'line':
          return { shape: 'segments', segments: [{ a: { x: drawing.x1, y: drawing.y1 }, b: { x: drawing.x2, y: drawing.y2 } }] }
        case 'freehand':
        case 'curve':
        case 'path': {
          if (drawing.points.length < 2) return null
          const segments: Array<{ a: Point; b: Point }> = []
          for (let i = 0; i < drawing.points.length - 1; i += 1) {
            segments.push({ a: drawing.points[i], b: drawing.points[i + 1] })
          }
          return { shape: 'segments', segments }
        }
        case 'text': {
          const width = estimateTextWidth(drawing.text, drawing.fontSize)
          return { shape: 'rect', x: drawing.x, y: drawing.y, w: width, h: drawing.fontSize }
        }
        default:
          return assertNeverDrawingKind(drawing)
      }
    }
    case 'floor': {
      // Retângulo envolvente: contornar a peça exata exigiria amostrar o
      // campo de distância a cada pointermove ocioso.
      const piece = map.floor.find((p) => p.id === target.id)
      if (!piece) return null
      const b = pieceBounds(piece)
      return { shape: 'rect', x: b.minX, y: b.minY, w: b.maxX - b.minX, h: b.maxY - b.minY }
    }
    case 'carimbo': {
      // A caixa do corpo: a mesma que o clique acha (`caixaDoCarimbo`).
      const carimbo = map.carimbos?.find((c) => c.id === target.id)
      if (!carimbo) return null
      const b = caixaDoCarimbo(carimbo)
      return { shape: 'rect', x: b.minX, y: b.minY, w: b.maxX - b.minX, h: b.maxY - b.minY }
    }
    // Fase 4: a zona e o lago pelo contorno, o rio e o risco do Barranco pelo traço; o pino tem o anel dele.
    case 'zone': {
      const zona = map.concealZones.find((z) => z.id === target.id)
      return zona === undefined || zona.points.length < 3 ? null : { shape: 'polygon', points: zona.points }
    }
    case 'agua': {
      const agua = map.aguas?.find((a) => a.id === target.id)
      if (agua === undefined || agua.pontos.length < 2) return null
      return agua.tipo === 'rio' || agua.pontos.length < 3 ? { shape: 'segments', segments: segmentosDoTraco(agua.pontos) } : { shape: 'polygon', points: agua.pontos }
    }
    case 'barranco': {
      const risco = map.barranco?.riscos.find((r) => r.id === target.id)
      return risco === undefined || risco.pontos.length < 2 ? null : { shape: 'segments', segments: segmentosDoTraco(risco.pontos) }
    }
    // ABISMO: pela boca, como o lago.
    case 'abismo': {
      const abismo = map.abismos?.find((a) => a.id === target.id)
      return abismo === undefined || abismo.pontos.length < 3 ? null : { shape: 'polygon', points: abismo.pontos }
    }
    case 'trilho': {
      const trilho = map.trilhos?.find((t) => t.id === target.id)
      return trilho === undefined || trilho.pontos.length < 2 ? null : { shape: 'polyline', points: curvaDoTrilho(trilho, map.grid) }
    }
    case 'poca':
    case 'plataforma':
    case 'gente': {
      const points = contornoNoChao(map, target)
      return points === null ? null : { shape: 'polygon', points }
    }
    case 'pin':
      return null
    default:
      // `target` (HoverTarget) não é união discriminada — só `target.kind` é
      // o union exaustivo; passar `target` inteiro aqui não narrowia pra
      // `never` (TS2345), diferente do `drawing.kind` logo acima, onde
      // `Drawing` É discriminada por `kind` e o `switch` narrowia o objeto
      // inteiro.
      return assertNeverKind(target.kind)
  }
}

/** As duas larguras de hover são de tela: divididas pela escala, viram px de mundo. */
function drawShape(graphics: Graphics, geometry: HoverGeometry, cameraScale: number): void {
  const outline = HOVER_OUTLINE_SCREEN_PX / cameraScale
  switch (geometry.shape) {
    case 'circle':
      graphics.circle(geometry.cx, geometry.cy, geometry.radius)
      graphics.stroke({ width: outline, color: HOVER_COLOR, alpha: HOVER_ALPHA })
      return
    case 'rect':
      graphics.rect(geometry.x, geometry.y, geometry.w, geometry.h)
      graphics.stroke({ width: outline, color: HOVER_COLOR, alpha: HOVER_ALPHA })
      return
    case 'ellipse':
      graphics.ellipse(geometry.cx, geometry.cy, geometry.rx, geometry.ry)
      graphics.stroke({ width: outline, color: HOVER_COLOR, alpha: HOVER_ALPHA })
      return
    case 'polygon':
      graphics.poly(geometry.points)
      graphics.stroke({ width: outline, color: HOVER_COLOR, alpha: HOVER_ALPHA })
      return
    case 'segments':
      for (const segment of geometry.segments) {
        graphics.moveTo(segment.a.x, segment.a.y).lineTo(segment.b.x, segment.b.y)
      }
      graphics.stroke({ width: HOVER_LINE_HALO_SCREEN_PX / cameraScale, color: HOVER_COLOR, alpha: HOVER_ALPHA, cap: 'round' })
      return
    case 'polyline':
      geometry.points.forEach((p, i) => (i === 0 ? graphics.moveTo(p.x, p.y) : graphics.lineTo(p.x, p.y)))
      graphics.stroke({ width: HOVER_LINE_HALO_SCREEN_PX / cameraScale, color: HOVER_COLOR, alpha: HOVER_ALPHA, cap: 'round' })
      return
    default:
      assertNeverShape(geometry)
  }
}

/**
 * Redesenha o contorno de hover em `graphics` — chamar a cada `pointermove`
 * ocioso, logo depois de `resolveHoverHit` (`lib/hoverHitTest.ts`), com o
 * `target` que ele devolveu, e de novo quando o zoom muda (a espessura é de
 * tela). `target: null` (nada sob o cursor, algo já selecionado, ou fora de
 * `mode === 'idle'`) limpa o gráfico e não desenha nada — mesmo padrão de
 * `pixi/drawSmartGuides.ts` (`graphics.clear()` incondicional no topo, sem
 * branch "já estava vazio").
 *
 * `cameraScale` omitida ou inválida (0, NaN) cai na escala de mundo do
 * próprio nó, como o contorno de seleção (`resolveCameraScale`): dentro do
 * `world` é a do último render, fora da cena (teste) é 1. O editor passa a
 * escala de agora, que vale já no quadro do zoom.
 */
export function drawHover(graphics: Graphics, map: MapData, target: HoverTarget | null, cameraScale?: number, pinos?: PinosNoToque): void {
  graphics.clear()
  if (!target) return
  const geometry = resolveHoverGeometry(map, target, pinos)
  if (!geometry) return
  drawShape(graphics, geometry, resolveCameraScale(graphics, cameraScale))
}
