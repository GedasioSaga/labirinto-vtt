/**
 * Desenhos do mestre: pôr, tirar e trocar por vários, mexer nas pontas da linha
 * e nos pontos da curva, mover, e o redimensionar ao vivo (canto do desenho,
 * canto do objeto e raio do círculo).
 *
 * Saiu de `lib/mapFactory.ts` (Fase 3 da arrumação, docs/planos/arrumacao-2026-12/PLANO.md)
 * sem mudar uma linha das funções. Quem chama continua importando de `mapFactory`,
 * que reexporta daqui.
 */
import type { MapData, Drawing } from '../../types/map'
import {
  resizeRectDrawing, resizeEllipseDrawing, resizePolygonDrawing, resizePropBox, resizeCircleDrawingRadius, type Corner, type ResizeModifiers,
} from '../objectTransform'

export function addDrawing(map: MapData, drawing: Drawing): MapData {
  return { ...map, drawings: [...map.drawings, drawing] }
}

export function removeDrawing(map: MapData, drawingId: string): MapData {
  return { ...map, drawings: map.drawings.filter((d) => d.id !== drawingId) }
}

/**
 * Substitui 1 Drawing por N (0, 1 ou vários) — resultado de `eraseFromDrawing`
 * (lib/eraseGeometry.ts, agente D, F4 N1 "borracha: apagar parte"). Sem
 * precedente 1-pra-N em mapFactory.ts até este contrato (tudo aqui era
 * 1-pra-1 ou N-fixo); nasce ao lado de addDrawing/removeDrawing porque é a
 * mesma mutação de fundo (`map.drawings`), só com aridade diferente.
 */
export function replaceDrawingWithMany(map: MapData, drawingId: string, replacements: Drawing[]): MapData {
  return { ...map, drawings: [...map.drawings.filter((d) => d.id !== drawingId), ...replacements] }
}

export function updateLinePoint(map: MapData, drawingId: string, endpoint: 0 | 1, x: number, y: number): MapData {
  const drawing = map.drawings.find((d) => d.id === drawingId)
  if (!drawing || drawing.kind !== 'line') return map

  return {
    ...map,
    drawings: map.drawings.map((d) =>
      d.id === drawingId && d.kind === 'line' ? (endpoint === 0 ? { ...d, x1: x, y1: y } : { ...d, x2: x, y2: y }) : d,
    ),
  }
}

/**
 * Insere um ponto novo em `(x, y)` logo depois do índice `afterIndex` do
 * array `points` de uma Curva — mesma ideia de `insertRegionPoint`, mas sem
 * parede vinculada pra remapear (Curva é só um array de pontos solto).
 */
export function insertCurvePoint(map: MapData, drawingId: string, afterIndex: number, x: number, y: number): MapData {
  const drawing = map.drawings.find((d) => d.id === drawingId)
  if (!drawing || drawing.kind !== 'curve') return map

  return {
    ...map,
    drawings: map.drawings.map((d) => {
      if (d.id !== drawingId || d.kind !== 'curve') return d
      const points = [...d.points.slice(0, afterIndex + 1), { x, y }, ...d.points.slice(afterIndex + 1)]
      return { ...d, points }
    }),
  }
}

/**
 * Remove o ponto `index` de uma Curva. GUARDA: uma curva precisa de pelo
 * menos 2 pontos pra existir, então recusa (devolve `map` pela mesma
 * referência) quando `points.length <= 2`.
 */
export function removeCurvePoint(map: MapData, drawingId: string, index: number): MapData {
  const drawing = map.drawings.find((d) => d.id === drawingId)
  if (!drawing || drawing.kind !== 'curve') return map
  if (drawing.points.length <= 2) return map

  return {
    ...map,
    drawings: map.drawings.map((d) =>
      d.id === drawingId && d.kind === 'curve' ? { ...d, points: d.points.filter((_, i) => i !== index) } : d,
    ),
  }
}

/**
 * Move o corpo inteiro de uma Curva por delta (dx, dy), sem mudar formato —
 * desloca todos os pontos igualmente. Equivalente a `moveDrawing` restrito
 * ao kind 'curve', mas como função própria porque o corpo/handle de Curva no
 * PixiCanvas tem seu próprio mecanismo de arrasto, separado do genérico.
 */
export function moveCurve(map: MapData, drawingId: string, dx: number, dy: number): MapData {
  const drawing = map.drawings.find((d) => d.id === drawingId)
  if (!drawing || drawing.kind !== 'curve') return map

  return {
    ...map,
    drawings: map.drawings.map((d) =>
      d.id === drawingId && d.kind === 'curve' ? { ...d, points: d.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) } : d,
    ),
  }
}

/**
 * Move o corpo inteiro de um Drawing por delta (dx, dy) — genérica sobre
 * `kind` porque toda variante de Drawing é só uma coleção de pontos ou de um
 * ponto+propriedades, então "mover" é sempre "somar o delta em cada
 * coordenada". Cobre os 5 kinds hoje existentes; `default` fica como rede de
 * segurança caso um kind novo apareça sem entrar aqui.
 */
export function moveDrawing(map: MapData, drawingId: string, dx: number, dy: number): MapData {
  const drawing = map.drawings.find((d) => d.id === drawingId)
  if (!drawing) return map

  return {
    ...map,
    drawings: map.drawings.map((d) => {
      if (d.id !== drawingId) return d
      switch (d.kind) {
        case 'freehand':
        case 'curve':
          return { ...d, points: d.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) }
        case 'line':
          return { ...d, x1: d.x1 + dx, y1: d.y1 + dy, x2: d.x2 + dx, y2: d.y2 + dy }
        case 'circle':
          return { ...d, cx: d.cx + dx, cy: d.cy + dy }
        case 'text':
          return { ...d, x: d.x + dx, y: d.y + dy }
        // rect/ellipse/polygon (Fase 1) caíam no `default` abaixo e não se
        // moviam — bug real B3 (dossiê F4, contrato do agente B3): hit-test
        // desses 3 kinds só passou a existir nesta fase, então até aqui
        // ninguém tinha reparado que moveDrawing também os ignorava.
        case 'rect':
          return { ...d, x: d.x + dx, y: d.y + dy }
        case 'ellipse':
          return { ...d, cx: d.cx + dx, cy: d.cy + dy }
        case 'polygon':
        // `path` entra junto pelo mesmo motivo do comentário acima: ele JÁ
        // nasce clicável (`selectionHitTest.findDrawingAt`), então cair no
        // `default` faria a pessoa arrastar o caminho selecionado e nada se
        // mexer, em silêncio.
        case 'path':
          return { ...d, points: d.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) }
        default:
          return d
      }
    }),
  }
}

/**
 * Variante "live" de resize por canto de Drawing rect/ellipse/polygon — SEM
 * histórico, pensada pro pointermove do arrasto (par de `commitDragHistory`
 * no pointerup, mesmo padrão de `resizeRoomCornerLive`). Delega a geometria
 * pura para `objectTransform.ts` (agente B3) — esta função só localiza o
 * Drawing no map e substitui pelo resultado. Drawing inexistente, ou de um
 * kind sem resize por canto (freehand/line/circle/curve/text): devolve `map`
 * pela mesma referência.
 *
 * `modifiers` (Onda 3, item 17, Frente B): Shift preserva a proporção
 * original, Alt redimensiona a partir do centro — repassado direto pra
 * `resizeXxxDrawing`, que já tem o default `{shift:false,alt:false}` pra
 * quem não passa nada.
 */
export function resizeDrawingCornerLive(map: MapData, drawingId: string, corner: Corner, x: number, y: number, modifiers: ResizeModifiers): MapData {
  const drawing = map.drawings.find((d) => d.id === drawingId)
  if (!drawing) return map

  let updated: Drawing
  if (drawing.kind === 'rect') updated = resizeRectDrawing(drawing, corner, x, y, modifiers)
  else if (drawing.kind === 'ellipse') updated = resizeEllipseDrawing(drawing, corner, x, y, modifiers)
  else if (drawing.kind === 'polygon') updated = resizePolygonDrawing(drawing, corner, x, y, modifiers)
  else return map

  return { ...map, drawings: map.drawings.map((d) => (d.id === drawingId ? updated : d)) }
}

/** Mesmo padrão de `resizeDrawingCornerLive`, para Prop — `resizePropBox`
 *  (objectTransform.ts) devolve o novo x/y/width/height já no formato que
 *  `Prop` usa (centro + dimensões). Prop inexistente: `map` sem mudança.
 *  `modifiers` (Onda 3, item 17): mesma regra de `resizeDrawingCornerLive`. */
export function resizePropCornerLive(map: MapData, propId: string, corner: Corner, x: number, y: number, modifiers: ResizeModifiers): MapData {
  const prop = map.props.find((p) => p.id === propId)
  if (!prop) return map
  const box = resizePropBox(prop, corner, x, y, modifiers)
  return { ...map, props: map.props.map((p) => (p.id === propId ? { ...p, ...box } : p)) }
}

/**
 * Onda 3, item 18 (Frente B) — variante "live" do raio de um Drawing
 * 'circle', par de `resizeDrawingCornerLive` acima: mesmo padrão SEM
 * histórico (pointerup fecha com `commitDragHistory`). Drawing inexistente
 * ou de outro kind: `map` sem mudança.
 */
export function resizeCircleDrawingRadiusLive(map: MapData, drawingId: string, x: number, y: number): MapData {
  const drawing = map.drawings.find((d) => d.id === drawingId)
  if (!drawing || drawing.kind !== 'circle') return map
  return { ...map, drawings: map.drawings.map((d) => (d.id === drawingId ? { ...drawing, radius: resizeCircleDrawingRadius(drawing, x, y) } : d)) }
}
