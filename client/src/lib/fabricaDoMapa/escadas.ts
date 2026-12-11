/**
 * Escadas: pôr, tirar, mover, mexer nos lances, direção, forma, largura do
 * degrau, comprimento, curva, giro e a transição de quem sobe ou desce.
 *
 * Saiu de `lib/mapFactory.ts` (Fase 3 da arrumação, docs/planos/arrumacao-2026-12/PLANO.md)
 * sem mudar uma linha das funções. Quem chama continua importando de `mapFactory`,
 * que reexporta daqui.
 */
import type { MapData, Stair, StairDirection, StairShape } from '../../types/map'
import { sameTransicao, type TransicaoEscolhida } from '../../transicoes/catalogo'
import { seatStairPins, withoutStairPins } from '../stairTravel'
import { clampStairLength, withStairLength } from '../stairCurve'
import { segmentosDaForma, trechosDaUAjustados } from '../stairs'
import { rotateStairBy } from '../stairRotation'

// ─────────────────────────────────────────────────────────────
// STAIR (F2) — espelhos puros de addWall/removeWall/moveWall/updateWallPoint,
// com `segmentIndex` a mais porque `Stair.segments` é array (shape
// 'straight' desta fase usa sempre segmentIndex 0; 'l'/'double' futuros usam
// índices >0 sem precisar mudar a assinatura). Contrato do agente B2.
// ─────────────────────────────────────────────────────────────
export function addStair(map: MapData, stair: Stair): MapData {
  return { ...map, stairs: [...map.stairs, stair] }
}

/** Apagar a escada apaga o pino dela (`lib/stairTravel.ts`); o guardião da mão dupla desliga o par do outro andar. */
export function removeStair(map: MapData, stairId: string): MapData {
  return withoutStairPins({ ...map, stairs: map.stairs.filter((s) => s.id !== stairId) }, stairId)
}

/** Arrastar a escada leva a ligação: o pino dela anda junto (`seatStairPins`). */
export function moveStair(map: MapData, stairId: string, dx: number, dy: number): MapData {
  const moved: MapData = {
    ...map,
    stairs: map.stairs.map((s) =>
      s.id === stairId
        ? { ...s, segments: s.segments.map((seg) => ({ x1: seg.x1 + dx, y1: seg.y1 + dy, x2: seg.x2 + dx, y2: seg.y2 + dy })) }
        : s,
    ),
  }
  return seatStairPins(moved, [stairId])
}

export function updateStairPoint(map: MapData, stairId: string, segmentIndex: number, endpoint: 0 | 1, x: number, y: number): MapData {
  const edited: MapData = {
    ...map,
    stairs: map.stairs.map((s) => {
      if (s.id !== stairId) return s
      return {
        ...s,
        segments: s.segments.map((seg, i) =>
          i === segmentIndex ? (endpoint === 0 ? { ...seg, x1: x, y1: y } : { ...seg, x2: x, y2: y }) : seg,
        ),
      }
    }),
  }
  // A boca da escada pode ter mudado de lugar: o pino dela vai junto.
  return seatStairPins(edited, [stairId])
}

export function setStairDirection(map: MapData, stairId: string, direction: StairDirection): MapData {
  return { ...map, stairs: map.stairs.map((s) => (s.id === stairId ? { ...s, direction } : s)) }
}

/** Troca a forma ("Reta", "Em L", "Em U", "Espiral") de uma escada JÁ CRIADA —
 *  mesmo espelho de `setStairDirection`. Entre a reta e a espiral os lances
 *  ficam onde estão (a espiral usa o primeiro como diâmetro); a L e a U dobram
 *  o caminho com o mesmo comprimento (`segmentosDaForma`, `lib/stairs.ts`).
 *  Nos dois casos a boca (e o pino da escada) não sai do lugar. */
export function setStairShape(map: MapData, stairId: string, shape: StairShape): MapData {
  return {
    ...map,
    stairs: map.stairs.map((s) => (s.id === stairId ? { ...s, shape, segments: segmentosDaForma(s, shape) } : s)),
  }
}

/** Troca `stepWidth` (largura do lance) de uma escada JÁ CRIADA — mesmo
 *  espelho de `setStairDirection` (F4, N1 "escada pequena/média/grande").
 *  Na U, a travessa acompanha a largura para os dois lances seguirem
 *  encostados (`trechosDaUAjustados`). Escada inexistente: `map` sem mudança
 *  (o `.map` abaixo é no-op). */
export function setStairStepWidth(map: MapData, stairId: string, stepWidth: number): MapData {
  return {
    ...map,
    stairs: map.stairs.map((s) => (s.id === stairId ? { ...s, stepWidth, segments: trechosDaUAjustados({ ...s, stepWidth }) } : s)),
  }
}

/** O desenho da escada que as alças e a ficha mudam: lances, largura e curva (ausente = reta). */
export type StairGeometry = Pick<Stair, 'segments' | 'stepWidth' | 'curva'>

/**
 * Troca o desenho de uma escada JÁ CRIADA (alças do mapa e campos da ficha,
 * pedido de 10/10/2026). `curva` ausente ou 0 tira o campo: a escada volta a
 * ser a reta de sempre, sem número sobrando no arquivo. A boca pode ter
 * andado (a ponta de baixo da reta, o diâmetro da espiral): o pino da escada
 * que leva a outro andar vai junto (`seatStairPins`). Nada mudou, ou escada
 * inexistente: o MESMO mapa.
 */
export function setStairGeometry(map: MapData, stairId: string, geometry: StairGeometry): MapData {
  const stair = map.stairs.find((s) => s.id === stairId)
  if (stair === undefined) return map
  const curva = geometry.curva === undefined || geometry.curva === 0 ? undefined : geometry.curva
  // Na U, a travessa volta a ter uma largura depois de a alça mudar a largura ou escalar a escada.
  const segments = trechosDaUAjustados({ shape: stair.shape, segments: geometry.segments, stepWidth: geometry.stepWidth })
  if (stair.segments === segments && stair.stepWidth === geometry.stepWidth && stair.curva === curva) return map
  const { curva: _curvaAntiga, ...semCurva } = stair
  const next: Stair = { ...semCurva, segments, stepWidth: geometry.stepWidth, ...(curva === undefined ? {} : { curva }) }
  return seatStairPins({ ...map, stairs: map.stairs.map((s) => (s.id === stairId ? next : s)) }, [stairId])
}

/**
 * Comprimento de ponta a ponta pela ficha, com o começo (x1, y1) parado — a
 * boca, onde mora o pino da escada que leva a outro andar. Limitado a
 * `clampStairLength` casas; a curva escala junto (`withStairLength`).
 */
export function setStairLength(map: MapData, stairId: string, length: number): MapData {
  const stair = map.stairs.find((s) => s.id === stairId)
  if (stair === undefined) return map
  const clamped = clampStairLength(length, map.grid)
  // Na U só os braços crescem: a travessa fica com uma largura (escalar a escada inteira a esticaria).
  const emU = trechosDaUAjustados(stair, clamped)
  if (emU !== stair.segments) return setStairGeometry(map, stairId, { segments: emU, stepWidth: stair.stepWidth, curva: stair.curva })
  const next = withStairLength(stair, clamped, 'start')
  return next === stair ? map : setStairGeometry(map, stairId, next)
}

/** Curva pela ficha (flecha em px de mundo); 0 = reta. O limite é do desenho (`stairCurveOf`). */
export function setStairCurve(map: MapData, stairId: string, curva: number): MapData {
  const stair = map.stairs.find((s) => s.id === stairId)
  if (stair === undefined || !Number.isFinite(curva)) return map
  return setStairGeometry(map, stairId, { segments: stair.segments, stepWidth: stair.stepWidth, curva })
}

/**
 * Gira a escada `degrees` (horário) em volta do centro dela, pela ficha
 * (`lib/stairRotation.ts`): os lances giram, a curva fica, e o pino da escada
 * que leva a outro andar vai junto com a boca. Nada a girar: o MESMO mapa.
 */
export function rotateStair(map: MapData, stairId: string, degrees: number): MapData {
  const stair = map.stairs.find((s) => s.id === stairId)
  if (stair === undefined) return map
  const next = rotateStairBy(stair, degrees)
  return next === stair ? map : setStairGeometry(map, stairId, next)
}

// ─────────────────────────────────────────────────────────────
// SALA: identidade + resize (F2) — contrato do agente B3. `resizeRoomDimensions`
// e `resizeRoomCornerLive` sincronizam as paredes vinculadas via `regionId`
// (ferramenta Sala cria as 4 paredes do contorno já vinculadas, ver
// buildRoomFromDraft/drawingFactory.ts), reusando `syncLinkedWallsToPoints`
// (lib/roomLink.ts) — mesma função que `updateRegionPoint` já usa; porta e
// pedaços da aresta ficam na mesma posição relativa. Sem essa
// sincronização a Sala "redimensiona" visualmente mas as paredes ficam para
// trás, desalinhadas do contorno novo.
// ─────────────────────────────────────────────────────────────

/**
 * TRANSIÇÃO ESPECIAL da escada. `undefined` tira. Escada inexistente ou a
 * mesma escolha devolve o mesmo `map` (nada vai para o histórico).
 */
export function updateStairTransicao(map: MapData, stairId: string, transicao: TransicaoEscolhida | undefined): MapData {
  const stair = map.stairs.find((s) => s.id === stairId)
  if (!stair || sameTransicao(stair.transicao, transicao)) return map
  return { ...map, stairs: map.stairs.map((s) => (s.id === stairId ? { ...s, transicao } : s)) }
}
