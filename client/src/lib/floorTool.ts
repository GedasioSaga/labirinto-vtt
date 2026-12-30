import type { FloorPiece, FloorShape, MapData } from '../types/map'
import {
  areaFechadaAPartirDe,
  blocoNoPonto,
  buildBlocosShape,
  centroDoBloco,
  passagensCortadas,
  tirarBlocosDasPecas,
  type Barreira,
  type Bloco,
} from './floorBlocks'
import { compileFloor, pieceDistance } from './floorSdf'
import { contextoDeCamadas, type CamposDeCamadas } from './camadas/consulta'
import { ehChaoDeFundo } from './terrenoDoChao'
import { wallWorldWidth } from '../pixi/drawWalls'

/**
 * Ferramenta "Chão" — a parte PURA do gesto: de "pressionou aqui, soltou ali"
 * (ou "clicou nestes pontos") para a `FloorShape` que a peça guarda, mais o
 * hit-test de seleção. Fora de `pixi/PixiCanvas.tsx` pelo mesmo motivo de
 * `lib/shapeConstraint.ts`/`lib/dimensionText.ts`: testável sem Pixi nem DOM.
 */

interface Point {
  x: number
  y: number
}

/**
 * Forma que nasce de UM arrasto de dois pontos (canto a canto ou centro a
 * borda). Separada de `FloorShapeKind` porque só estas três passam por
 * `buildFloorShapeFromDrag` — e o tipo é o que impede o corredor, o pincel e o
 * balde de chegarem lá por engano.
 */
export type FloorDragShapeKind = 'rect' | 'ellipse' | 'polygon' | 'emL' | 'anel'

/**
 * O que a ferramenta "Chão" pode ter na mão. `blocos` é o pincel preso à grade e `balde`
 * enche a área fechada de uma vez; os dois desenham a mesma `FloorShape`
 * (`kind: 'blocos'`), a diferença está no gesto. O L, o anel e a livre vieram
 * com as plataformas no ar (30/12/2026): o L e a livre são `poly`, o anel é um
 * corredor fechado.
 */
export type FloorShapeKind = FloorDragShapeKind | 'livre' | 'corridor' | 'caminho' | 'blocos' | 'balde'

/** Estreita para as formas de arrasto — usado onde o corredor/pincel/balde não cabem. */
export function isFloorDragShape(kind: FloorShapeKind): kind is FloorDragShapeKind {
  return kind === 'rect' || kind === 'ellipse' || kind === 'polygon' || kind === 'emL' || kind === 'anel'
}

/**
 * Abaixo disso (px de mundo, em qualquer eixo) o gesto conta como clique
 * parado, não arrasto — sem este piso, um clique vira uma peça de 0 px que
 * ninguém enxerga nem consegue selecionar.
 */
export const MIN_FLOOR_DRAG_SIZE = 2

/** O braço do L, em partes do arrasto. O canto fica onde a mão apertou; o recorte, onde ela solta. */
const BRACO_DO_L = 0.45
/** A faixa do anel, em partes do raio menor, e em quantos pontos a volta é feita. */
const FAIXA_DO_ANEL = 0.36
const PONTOS_DO_ANEL = 32

export const FLOOR_POLYGON_SIDES_MIN = 3
export const FLOOR_POLYGON_SIDES_MAX = 12

export interface FloorDragResult {
  shape: FloorShape
  /** Graus; só o polígono gira (para o primeiro vértice cair sob o cursor). */
  rotation: number
}

export function clampFloorPolygonSides(sides: number): number {
  return Math.min(FLOOR_POLYGON_SIDES_MAX, Math.max(FLOOR_POLYGON_SIDES_MIN, Math.round(sides)))
}

function normalizeDegrees(degrees: number): number {
  const wrapped = ((degrees % 360) + 360) % 360
  // 2 casas bastam para o vértice cair sob o cursor e deixam o campo do painel legível.
  return Math.round(wrapped * 100) / 100
}

/**
 * Retângulo: de canto a canto (mesmo gesto da Sala e do Retângulo).
 * Elipse, anel e polígono: centro no `start`, borda no `end` (mesmo gesto da
 * Elipse e do Polígono Regular). O L vai de canto a canto. `null` = arrasto pequeno demais para virar peça.
 */
export function buildFloorShapeFromDrag(
  kind: FloorDragShapeKind,
  start: Point,
  end: Point,
  sides: number,
): FloorDragResult | null {
  const dx = end.x - start.x
  const dy = end.y - start.y

  if (kind === 'rect') {
    const w = Math.abs(dx)
    const h = Math.abs(dy)
    if (w < MIN_FLOOR_DRAG_SIZE || h < MIN_FLOOR_DRAG_SIZE) return null
    return { shape: { kind: 'rect', cx: (start.x + end.x) / 2, cy: (start.y + end.y) / 2, w, h }, rotation: 0 }
  }

  if (kind === 'ellipse') {
    const rx = Math.abs(dx)
    const ry = Math.abs(dy)
    if (rx < MIN_FLOOR_DRAG_SIZE || ry < MIN_FLOOR_DRAG_SIZE) return null
    return { shape: { kind: 'ellipse', cx: start.x, cy: start.y, rx, ry }, rotation: 0 }
  }

  if (kind === 'emL') {
    if (Math.abs(dx) < MIN_FLOOR_DRAG_SIZE || Math.abs(dy) < MIN_FLOOR_DRAG_SIZE) return null
    const [a, b] = [start.x + dx * BRACO_DO_L, start.y + dy * BRACO_DO_L]
    return {
      shape: { kind: 'poly', points: [{ ...start }, { x: end.x, y: start.y }, { x: end.x, y: b }, { x: a, y: b }, { x: a, y: end.y }, { x: start.x, y: end.y }] },
      rotation: 0,
    }
  }

  if (kind === 'anel') {
    const menor = Math.min(Math.abs(dx), Math.abs(dy))
    if (menor < MIN_FLOOR_DRAG_SIZE) return null
    // A volta do anel é um corredor fechado: o meio da faixa anda por dentro da borda que a mão marcou.
    const width = menor * FAIXA_DO_ANEL
    const [rx, ry] = [Math.abs(dx) - width / 2, Math.abs(dy) - width / 2]
    const points = Array.from({ length: PONTOS_DO_ANEL + 1 }, (_, i) => {
      const a = ((i % PONTOS_DO_ANEL) * 2 * Math.PI) / PONTOS_DO_ANEL
      return { x: start.x + Math.cos(a) * rx, y: start.y + Math.sin(a) * ry, width }
    })
    return { shape: { kind: 'corridor', points }, rotation: 0 }
  }

  const radius = Math.hypot(dx, dy)
  if (radius < MIN_FLOOR_DRAG_SIZE) return null
  // O motor desenha o primeiro vértice para cima (-90°, `regularPolygonVertices`);
  // girar por ângulo+90 põe esse vértice sob o cursor, igual ao Polígono Regular.
  const rotation = normalizeDegrees((Math.atan2(dy, dx) * 180) / Math.PI + 90)
  return {
    shape: { kind: 'polygon', cx: start.x, cy: start.y, radius, sides: clampFloorPolygonSides(sides) },
    rotation,
  }
}

/**
 * Corredor a partir dos cliques. Duplo clique entrega o último ponto duas
 * vezes (dois pointerdown antes do dblclick) — repetição consecutiva é
 * descartada. Menos de 2 pontos distintos não é corredor.
 */
export function buildCorridorShape(points: readonly Point[], width: number): FloorShape | null {
  if (!(width > 0)) return null
  const distinct = semRepetir(points)
  if (distinct.length < 2) return null
  return { kind: 'corridor', points: distinct.map((p) => ({ x: p.x, y: p.y, width })) }
}

function semRepetir(points: readonly Point[]): Point[] {
  const distinct: Point[] = []
  for (const point of points) {
    const last = distinct[distinct.length - 1]
    if (!last || last.x !== point.x || last.y !== point.y) distinct.push(point)
  }
  return distinct
}

/** Quantos cantos distintos a forma ponto a ponto pede para virar peça. */
export function minimoDePontos(kind: FloorShapeKind): number {
  return kind === 'livre' ? 3 : 2
}

/** Forma livre a partir dos cantos clicados. Clicar de novo no primeiro canto fecha a volta sem repetir o ponto. */
export function buildFormaLivre(points: readonly Point[]): FloorShape | null {
  const cantos = semRepetir(points)
  const [primeiro, ultimo] = [cantos[0], cantos[cantos.length - 1]]
  if (cantos.length > 1 && primeiro.x === ultimo.x && primeiro.y === ultimo.y) cantos.pop()
  return cantos.length < minimoDePontos('livre') ? null : { kind: 'poly', points: cantos.map((p) => ({ x: p.x, y: p.y })) }
}

/**
 * O que fazer com o traço de Corredor ABERTO quando a pessoa troca de forma
 * no menu do Chão (achado 7 do passeio de 20/09/2026: o traço sumia calado).
 *
 * - `finalizar`: 2 pontos distintos ou mais já são corredor — vira chão como
 *   está, igual ao Enter. Os pontos foram clicados de propósito; jogá-los fora
 *   por um clique no menu é punir o gesto errado.
 * - `descartar`: 1 ponto só não tem comprimento; não há o que salvar, mas quem
 *   chama AVISA, porque o rascunho estava na tela e vai sumir.
 * - `nada`: não havia traço aberto.
 *
 * "Distinto" é a mesma conta de `buildCorridorShape` (repetição consecutiva,
 * como o duplo clique, não conta), para a decisão nunca prometer um corredor
 * que a construção recusaria.
 */
export function corridorDraftOnShapeChange(points: readonly Point[], kind: FloorShapeKind = 'corridor'): 'finalizar' | 'descartar' | 'nada' {
  if (points.length === 0) return 'nada'
  if (kind === 'livre') return buildFormaLivre(points) !== null ? 'finalizar' : 'descartar'
  return semRepetir(points).length >= minimoDePontos(kind) ? 'finalizar' : 'descartar'
}

export function buildFloorPiece(id: string, shape: FloorShape, op: FloorPiece['op'], rotation = 0): FloorPiece {
  // `rotation` ausente === 0 (types/map.ts) — não grava o campo à toa.
  return rotation === 0 ? { id, shape, op, modifiers: {} } : { id, shape, op, rotation, modifiers: {} }
}

/** `PointerEvent.button` do botão direito do mouse. */
const BOTAO_DIREITO = 2

/**
 * O traço do Pincel de blocos apaga (em vez de pintar)?
 *
 * Duas portas de entrada para apagar, e qualquer uma basta:
 *  - o botão DIREITO apaga em qualquer operação — decisão do usuário de
 *    15/09/2026, é o atalho que a descrição do pincel ensina;
 *  - a OPERAÇÃO "Subtrair" apaga também com o botão esquerdo. Antes o pincel
 *    olhava só o botão e Subtrair pintava igual a Somar, contrariando a
 *    promessa da própria opção ("abre um buraco no chão desenhado antes
 *    dela") — achado 8 do passeio de 20/09/2026.
 *
 * Apagar reaproveita `apagarBlocosDoChao`, que só abre buraco onde HÁ chão:
 * Subtrair no vazio não cria nada.
 */
export function pincelDeBlocosApaga(op: FloorPiece['op'], botao: number): boolean {
  return botao === BOTAO_DIREITO || op === 'subtract'
}

/**
 * Aviso da borracha ao cair num chão sem nada por cima. A borracha não apaga
 * chão de propósito (decisão de 22/09/2026): a pessoa passaria a borracha para
 * limpar um risco e levaria o piso junto. Mas calar fazia ela achar que errou
 * o alvo — então a frase diz os dois caminhos que de fato apagam chão. Numa
 * linha só: o card do aviso mostra o texto inteiro num bloco.
 */
export const AVISO_BORRACHA_NAO_APAGA_CHAO =
  'A borracha não apaga chão. Para abrir um buraco no chão, use a ferramenta Chão com o Pincel de blocos e o botão direito (ou a operação Subtrair), ou selecione a peça de chão e apague.'

/**
 * Peça sob o ponto: a MAIS RECENTE (fim da lista) cujo interior contém o
 * ponto — é a que foi aplicada por último, logo a que o usuário vê "por
 * cima". Uma peça 'subtract' é achada dentro do próprio buraco, que é o
 * único lugar onde dá para clicar nela. Peça de camada oculta ou travada
 * (Chão, ou a escolhida; no mapa de antes Chão segue Salas — o ponto único,
 * `lib/camadas/consulta.ts`), e peça `hidden`/`locked`, não são selecionáveis
 * — mesma regra de `hitTestMap` em PixiCanvas.tsx para as outras entidades.
 * O chão de fundo também não: ele cobre o mapa inteiro, e o arrasto num canto
 * vazio levaria o terreno todo na mão em vez de abrir o laço. Quem o escolhe é
 * a lista "Camadas do chão".
 */
export function findFloorPieceAt(map: Pick<MapData, 'floor'> & CamposDeCamadas, point: Point): FloorPiece | null {
  const camadas = contextoDeCamadas(map)
  for (let i = map.floor.length - 1; i >= 0; i -= 1) {
    const piece = map.floor[i]
    if (piece.hidden || piece.locked || ehChaoDeFundo(piece)) continue
    const camada = camadas.camadaDe('peca', piece)
    if (!camadas.mestreVe(camada) || camadas.travada(camada)) continue
    if (pieceDistance(piece, point.x, point.y) < 0) return piece
  }
  return null
}

/**
 * Lista de peças depois de apagar `blocos` com o botão direito do pincel.
 *
 * Dois passos, nessa ordem, porque nem todo chão nasceu do pincel:
 *  1. as células saem de toda peça de blocos (o caso comum — apagar o que você
 *     acabou de pintar não deixa lixo na lista);
 *  2. a célula que AINDA tem chão depois disso veio de peça de outra forma
 *     (retângulo, corredor, imagem convertida): só um buraco a tira, então
 *     entra numa peça `blocos` 'subtract' no fim da lista.
 *
 * `pieces` de volta sem mudança nenhuma devolve `null` — quem chama não gasta
 * uma entrada de Ctrl+Z por um gesto que não apagou nada.
 */
export function apagarBlocosDoChao(
  pieces: readonly FloorPiece[],
  blocos: readonly Bloco[],
  cell: number,
  novoId: () => string,
): FloorPiece[] | null {
  const semBlocos = tirarBlocosDasPecas(pieces, blocos, cell)
  const base = semBlocos ?? [...pieces]
  // Peça TRAVADA que soma chão fica de fora da conta: abrir um buraco por cima
  // dela seria apagá-la por outro caminho, que é exatamente o que a trava
  // proíbe. Peça travada que SUBTRAI continua contando — ela só tira chão, e
  // ignorá-la faria nascer um buraco em cima de vazio.
  const compilado = compileFloor(base.filter((p) => !(p.locked && p.op === 'add')))
  const aindaComChao = blocos.filter((bloco) => {
    const centro = centroDoBloco(bloco, cell)
    return compilado.sample(centro.x, centro.y) < 0
  })
  if (aindaComChao.length === 0) return semBlocos
  const shape = buildBlocosShape(cell, aindaComChao)
  if (!shape) return semBlocos
  return [...base, buildFloorPiece(novoId(), shape, 'subtract')]
}

/**
 * Barreira com a meia espessura do traço DESENHADO, em px de mundo. O balde
 * do Chão ignora a largura (corta por passagem de célula); o balde do Pincel
 * usa para a tinta parar onde o traço aparece e não vazar por uma fresta que
 * a espessura fecha na tela.
 */
export interface BarreiraDoBalde extends Barreira {
  meiaLargura: number
}

/** O que o render já usa quando a sala não tem `strokeWidth` (`pixi/drawRegions.ts`). */
const LARGURA_PADRAO_DA_BORDA_DE_SALA = 2

function meiaLarguraValida(largura: unknown, padrao: number): number {
  return (typeof largura === 'number' && Number.isFinite(largura) && largura > 0 ? largura : padrao) / 2
}

/**
 * Traços que o balde não atravessa: cada parede, cada trecho de linha do mapa
 * (fechando a volta na linha fechada) e cada lado de sala ou região. A parede
 * de degrau nomeado (fina/média/grossa) tem espessura fixa na TELA; aqui entra
 * o equivalente dela a 100% de zoom (`wallWorldWidth`), a muralha entra em px
 * de mundo como está.
 */
export function barreirasDoBalde(map: Partial<Pick<MapData, 'walls' | 'lines' | 'regions'>>): BarreiraDoBalde[] {
  const barreiras: BarreiraDoBalde[] = (map.walls ?? []).map((w) => ({
    x1: w.x1,
    y1: w.y1,
    x2: w.x2,
    y2: w.y2,
    meiaLargura: wallWorldWidth(w.thickness) / 2,
  }))
  const contorno = (pontos: readonly Point[], fechado: boolean, meiaLargura: number) => {
    const total = fechado ? pontos.length : pontos.length - 1
    for (let i = 0; i < total; i += 1) {
      const a = pontos[i]
      const b = pontos[(i + 1) % pontos.length]
      barreiras.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, meiaLargura })
    }
  }
  for (const linha of map.lines ?? []) contorno(linha.points, linha.closed, meiaLarguraValida(linha.width, 0))
  for (const regiao of map.regions ?? []) {
    contorno(regiao.points, true, meiaLarguraValida(regiao.strokeWidth, LARGURA_PADRAO_DA_BORDA_DE_SALA))
  }
  return barreiras
}

/**
 * Peça de chão que o balde cria ao clicar em `point`: enche a área até o chão
 * que já existe, as paredes, as linhas do mapa, a borda das salas e a borda do
 * mapa. `null` quando não há o que encher: clique fora do mapa, em cima de
 * chão, ou área grande demais (ver `areaFechadaAPartirDe`).
 */
export function baldeNoPonto(
  map: Pick<MapData, 'floor' | 'grid' | 'width' | 'height'> & Partial<Pick<MapData, 'walls' | 'lines' | 'regions'>>,
  point: Point,
  novoId: () => string,
): FloorPiece | null {
  const cell = map.grid
  if (!(cell > 0)) return null
  const compilado = compileFloor(map.floor)
  const temChao = (col: number, row: number): boolean => {
    const centro = centroDoBloco({ col, row }, cell)
    return compilado.sample(centro.x, centro.y) < 0
  }
  const cortada = passagensCortadas(barreirasDoBalde(map), cell, map.width, map.height)
  const area = areaFechadaAPartirDe(temChao, blocoNoPonto(point.x, point.y, cell), map.width, map.height, cortada)
  if (area === null) return null
  const shape = buildBlocosShape(cell, area)
  return shape ? buildFloorPiece(novoId(), shape, 'add') : null
}
