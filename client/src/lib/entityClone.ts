import type { CassinoDaCena } from '../types/mapa/cassino'
import type { Wall, Light, Region, Token, Prop, Stair, Drawing, RegionPoint, StairSegment, FloorPiece, FloorShape, MapData, Pin, Carimbo, ConcealZone, Agua, RiscoDeBarranco, Abismo, Trilho } from '../types/map'
import type { MundoDaCena } from '../types/mapa/mundo'
import type { Trem } from '../types/mapa/trens'
import type { SelectionKind } from '../types/tools'
import { colheitaReposta } from '../regras/colheita/registro'
import { comCurvaNova } from '../regras/paredeCurva/noMapa'
import { pecaDeUsoDeCopia } from '../regras/pecaDeUsoDeCopia'
import { pinoDeCopia } from '../regras/pinos/mesa'
import type { DadosDaCidade } from '../regras/construtor/tiposDoArquivo'
import { bancosMovidos } from './agua/bancos'
import { novoIdDeCarimbo } from './carimbos'
import { moverCelulas } from './terrenoNaSelecao'
import { moveBlocos } from './floorBlocks'
import { isStairPin } from './stairTravel'
import { veiculoDaPorta } from './veiculo/mapaDeDentro'
import { withoutCarrier } from './carry'
import { trilhoMovido } from './trilhosNaSelecao'
import { cloneGente, clonePlataforma, clonePoca } from './noChaoDaSelecao'
import { presaNaCopiaDaCena } from './paredesPresas'
import { withoutAttachment } from './lightAttachment'
import { comIdsNovos } from './idsDaCopia'
import { descendantsDoPiso } from './roomNesting'
import type { EntidadePorTipo } from './tiposDoEditor'

/**
 * FRENTE A (ONDA 3, item 13 do PLANO-REFINAMENTO.md) — clonagem PURA por
 * tipo de entidade. Masmorra é repetição (porta, tocha, móvel, coluna); hoje
 * a única forma de repetir um objeto é recriar do zero e reconfigurar o
 * estilo toda vez. Este módulo é só a GEOMETRIA da cópia — decidir QUANDO
 * clonar (Ctrl+D, Alt+arrastar) e onde inserir o resultado no `MapData` é do
 * integrador (`stores/mapStore.ts`, `pixi/PixiCanvas.tsx`), fora desta
 * entrega.
 *
 * Três cuidados que uma clonagem ingênua (spread raso) erraria — cada um
 * coberto por teste em `entityClone.test.ts`:
 *
 * 1. **Id novo em toda entidade clonada.** Id repetido corrompe o mapa em
 *    silêncio (duas entidades competindo pelo mesmo id em buscas por `.find`
 *    espalhadas por `mapFactory.ts`/`selectionHitTest.ts`).
 * 2. **Clone PROFUNDO de array de pontos.** `Region.points`,
 *    `Drawing.points` (freehand/curve/polygon) e `Stair.segments` viram
 *    array E objetos novos — um spread raso compartilharia a referência do
 *    array, e arrastar um vértice do clone moveria o original junto (o bug
 *    clássico desta feature).
 * 3. **`Wall.regionId` não sobrevive à clonagem de UMA parede solta.** Ver
 *    `cloneWall` abaixo para a justificativa completa.
 */

export interface Offset {
  dx: number
  dy: number
}

// ─────────────────────────────────────────────────────────────
// pontos — clone profundo compartilhado por Region.points e os 3 kinds de
// Drawing com array de pontos (freehand/curve/polygon). RegionPoint e
// DrawingPoint são estruturalmente o mesmo shape ({x,y}), então uma função
// só cobre os dois sem precisar de generic nem de `as`.
// ─────────────────────────────────────────────────────────────
function offsetPoints(points: readonly RegionPoint[], offset: Offset): RegionPoint[] {
  return points.map((p) => ({ x: p.x + offset.dx, y: p.y + offset.dy }))
}

// ─────────────────────────────────────────────────────────────
// Wall
// ─────────────────────────────────────────────────────────────

/**
 * Clona uma Parede. `regionId`/`regionEdgeIndex` NÃO são copiados —
 * DECISÃO: soltar o vínculo, nunca mantê-lo.
 *
 * Por quê: `types/map.ts` documenta a invariante de `Wall.regionId` — uma
 * aresta pode ter vários pedaços colineares, cada um cobrindo um TRECHO dela
 * (a porta parte a parede sem soltar o vínculo). Uma cópia solta de uma
 * parede vinculada, se herdasse `regionId`+`regionEdgeIndex`, viraria um
 * pedaço SOBREPOSTO ao original na mesma aresta: `syncLinkedWallsToPoints`
 * e `translateLinkedWalls` (`lib/roomLink.ts`, usados por
 * `updateRegionPoint`/`moveRegion` em `mapFactory.ts`) moveriam as duas juntas
 * com a Sala, e a cópia deixaria de ser uma entidade independente — o oposto
 * do que "duplicar" promete.
 * Clonar a Região INTEIRA (com suas paredes) é uma operação diferente,
 * fora do escopo de "clonar uma Wall" — cabe ao integrador decidir se
 * duplicar uma Sala duplica as 4 paredes junto, compondo `cloneRegion` +
 * `cloneWall` (sem o vínculo) para cada uma.
 *
 * `door` é copiado por um objeto NOVO (não a mesma referência) pela mesma
 * lógica do cuidado nº2 do cabeçalho do arquivo — mesmo que nenhum código
 * hoje mute `Wall.door` in-place (todo setter em `mapFactory.ts` já troca o
 * objeto inteiro), aliasing num clone é o tipo de coisa que vira bug quando
 * alguém adiciona um setter novo sem saber que dois `Wall.id` diferentes
 * apontavam para o mesmo objeto `door`.
 *
 * PAREDES AO REDOR: a cópia também sai sem `desenhoId`. Uma parede presa
 * copiada sozinha vira parede comum; presa com o vínculo de outro desenho
 * seria refeita (apagada) pela store no passo seguinte. A cópia da cena
 * inteira religa as presas aos desenhos copiados (`cloneSceneMap`).
 *
 * A PLANTA DA CASA: a cópia também sai sem `planta`. A parede copiada é do dono, e o
 * "Tirar a planta" nunca a leva. A cópia da cena inteira põe a marca de volta,
 * com a casa nova (`cloneSceneMap`).
 */
export function cloneWall(wall: Wall, offset: Offset): Wall {
  const { desenhoId: _dono, planta: _planta, ...semDono } = wall
  return {
    ...semDono,
    id: crypto.randomUUID(),
    x1: wall.x1 + offset.dx,
    y1: wall.y1 + offset.dy,
    x2: wall.x2 + offset.dx,
    y2: wall.y2 + offset.dy,
    door: wall.door ? { ...wall.door } : null,
    regionId: undefined,
    regionEdgeIndex: undefined,
  }
}

// ─────────────────────────────────────────────────────────────
// Light
// ─────────────────────────────────────────────────────────────

/**
 * Clona uma Luz. A cópia nasce SOLTA (sem `attachedTokenId`), pela mesma regra
 * da parede sem a Sala e do pino sem a ficha: a tocha copiada sozinha
 * continuava presa à ficha ORIGINAL, que passava a levar duas luzes, e colada
 * em outra cena apontava para um id que não existe lá (análise de 18/11/2026).
 * Copiada JUNTO com a ficha dela, quem prende é `cloneLightComAFicha`.
 */
export function cloneLight(light: Light, offset: Offset): Light {
  return { ...withoutAttachment(light), id: crypto.randomUUID(), x: light.x + offset.dx, y: light.y + offset.dy }
}

/**
 * A tocha copiada no mesmo lote da ficha dela: presa à CÓPIA da ficha.
 * `fichas`: id da ficha original → id da cópia. Ficha fora do lote: solta.
 */
export function cloneLightComAFicha(light: Light, offset: Offset, fichas: ReadonlyMap<string, string>): Light {
  const copia = cloneLight(light, offset)
  const ficha = light.attachedTokenId === undefined ? undefined : fichas.get(light.attachedTokenId)
  return ficha === undefined ? copia : { ...copia, attachedTokenId: ficha }
}

// ─────────────────────────────────────────────────────────────
// Region
// ─────────────────────────────────────────────────────────────

/** Sufixo aplicado ao nome de uma Sala clonada (`Region.room.name`) — sem
 *  ele, duas Salas ficam com o MESMO nome depois de duplicar e o usuário não
 *  sabe qual é qual no painel (`RoomControls`). Esta função só enxerga a
 *  Região sendo clonada, não o mapa inteiro — não tenta evitar colisão com o
 *  nome de OUTRAS salas já existentes (isso exigiria conhecer `MapData`
 *  inteiro, fora do alcance de uma função pura "clona UMA entidade"); só
 *  garante que a cópia seja visivelmente diferente do original imediato. */
const ROOM_CLONE_SUFFIX = ' (cópia)'

function duplicateRoomName(name: string): string {
  // Sala sem nome continua sem nome: "(cópia)" solto no meio do chão parecia rótulo quebrado.
  return name.trim() === '' ? name : `${name}${ROOM_CLONE_SUFFIX}`
}

/**
 * A PLANTA DA CASA: a Sala copiada sai sem `planta`. As paredes de dentro, copiadas junto, também saem sem a marca
 * (`cloneWall`): a peça copiada sozinha é do dono. A casa inteira leva a planta com ela (`comODentroDaSala`,
 * `stores/mapa/copias.ts`), como a cópia da cena (`cloneSceneMap`).
 */
export function cloneRegion(region: Region, offset: Offset): Region {
  // O ESTADO DA SALA (22/12/2026) também fica na original: as peças que ele guarda para a volta são as de lá. Só a Sala
  // recortada, que é a mesma em outro lugar, o recebe de volta (`comOEstadoDasSalas`, `stores/mapa/copias.ts`).
  const { planta: _planta, estadoDoInterior: _estado, ...semPlanta } = region
  return {
    ...semPlanta,
    id: crypto.randomUUID(),
    points: offsetPoints(region.points, offset),
    data: { ...region.data },
    ...(region.room ? { room: { ...region.room, name: duplicateRoomName(region.room.name) } } : {}),
  }
}

/**
 * Paredes de uma Sala duplicada: cada parede vinculada a `sourceRegionId` vira
 * cópia vinculada a `targetRegionId`, na MESMA aresta (`regionEdgeIndex`), com
 * porta copiada. Sem isto a cópia da Sala saía só com o chão (bug visto em
 * 15/09/2026: "a cópia não tem as linhas brancas"). Não fere a invariante de
 * `cloneWall` (uma parede por aresta): as cópias apontam para a Região NOVA.
 */
export function cloneLinkedWalls(walls: readonly Wall[], sourceRegionId: string, targetRegionId: string, offset: Offset): Wall[] {
  // O lado curvo da cópia é outra curva (`comCurvaNova`): com o id da original, mexer numa mexeria na outra.
  return comCurvaNova(walls
    .filter((wall) => wall.regionId === sourceRegionId)
    .map((wall) => ({
      ...cloneWall(wall, offset),
      regionId: targetRegionId,
      regionEdgeIndex: wall.regionEdgeIndex,
      // A porta que a planta abriu na parede de fora continua sendo da planta, na casa copiada.
      ...(wall.planta?.deFora === true ? { planta: { ...wall.planta, casa: targetRegionId } } : {}),
    })))
}

/**
 * Sub-salas de uma Sala duplicada: cada descendente de `sourceRegionId` vira
 * cópia com id novo, `parentId` apontando para a cópia da mãe e paredes
 * vinculadas copiadas (`cloneLinkedWalls`). Mantém a ordem do array (a mãe
 * vem antes das filhas). As de dentro mantêm o nome: só a sala copiada ganha
 * "(cópia)".
 */
export function cloneRoomDescendants(
  regions: readonly Region[],
  walls: readonly Wall[],
  sourceRegionId: string,
  targetRegionId: string,
  offset: Offset,
): { regions: Region[]; walls: Wall[] } {
  // Id novo de cada descendente. Só as do piso da sala: a de outro piso presa a ela (mapa antigo) não é copiada para cá.
  const dentro = descendantsDoPiso(regions, sourceRegionId)
  const idMap = new Map<string, string>([[sourceRegionId, targetRegionId]])
  for (const r of dentro) idMap.set(r.id, crypto.randomUUID())
  const outRegions: Region[] = []
  const outWalls: Wall[] = []
  for (const r of dentro) {
    const copyId = idMap.get(r.id)
    if (copyId === undefined || r.parentId === undefined) continue
    // A sub-sala copiada também sai sem a planta da casa e sem o estado da sala, como a Sala de fora (`cloneRegion`).
    const { planta: _planta, estadoDoInterior: _estado, ...semPlanta } = r
    outRegions.push({
      ...semPlanta,
      id: copyId,
      parentId: idMap.get(r.parentId),
      points: offsetPoints(r.points, offset),
      data: { ...r.data },
      ...(r.room ? { room: { ...r.room } } : {}),
    })
    outWalls.push(...cloneLinkedWalls(walls, r.id, copyId, offset))
  }
  return { regions: outRegions, walls: outWalls }
}

// ─────────────────────────────────────────────────────────────
// Token
// ─────────────────────────────────────────────────────────────

/**
 * Clona um Token. `image` é copiado como está (mesma string de caminho) —
 * DECISÃO: o clone reusa o MESMO arquivo de imagem em disco, nunca duplica o
 * arquivo. `Token.image` é só um caminho (`lib/imageImport.ts` já copia o
 * arquivo para a pasta do mapa UMA vez, no import); duplicar o arquivo por
 * trás de um Ctrl+D multiplicaria espaço em disco sem motivo — dois Tokens
 * apontando pro mesmo arquivo é seguro porque a imagem é só LIDA no render
 * (`pixi/tokensRenderer.ts`), nunca escrita a partir do editor.
 *
 * VEÍCULO: a cópia leva o que é dele (os lugares, "Só anda na água", contar a
 * tripulação) e sai VAZIA — quem está a bordo e o volante continuam só no
 * original, senão a mesma ficha ocuparia lugar em dois cestos; a porta do mapa
 * de dentro também, que é um pino preso ao original. As melhorias do puzzle do
 * barco vão junto dos lugares que elas somaram: só a conta, sem a lista,
 * deixaria pôr tudo de novo por cima (25/12/2026).
 */
export function cloneToken(token: Token, offset: Offset): Token {
  // A cópia nasce solta: dois feridos presos à mesma ficha seria um vínculo
  // que o mestre não pediu (LEVAR FICHA JUNTO, `lib/carry.ts`).
  const clone: Token = { ...withoutCarrier(token), id: crypto.randomUUID(), x: token.x + offset.dx, y: token.y + offset.dy }
  if (token.corpo !== undefined) clone.corpo = structuredClone(token.corpo)
  if (token.veiculo !== undefined) {
    // Pelo que FICA, e não pelo que vai: o ajuste novo do veículo vai para a cópia sem ninguém lembrar de o pôr aqui.
    const { passageiros: _aBordo, motorista: _aoVolante, motoristaVeioDe: _deOnde, entrada: _porta, melhorias, ...doVeiculo } = token.veiculo
    clone.veiculo = { ...doVeiculo, ...(melhorias === undefined ? {} : { melhorias: melhorias.map((melhoria) => ({ ...melhoria })) }) }
  }
  return clone
}

// ─────────────────────────────────────────────────────────────
// Prop
// ─────────────────────────────────────────────────────────────

/**
 * Clona um Prop. `linkedMapPath` (portal para outro mapa) é copiado como
 * está — DECISÃO: o clone aponta para o MESMO mapa-alvo.
 *
 * Por quê: ao contrário de `Wall.regionId` (que é um vínculo DENTRO do mesmo
 * mapa, com uma invariante de unicidade por aresta — ver `cloneWall`),
 * `linkedMapPath` é só uma referência de LEITURA a um arquivo externo
 * (`lib/mapFileIO.ts`, `PixiCanvas.tsx` navega ao clicar). Duplicar o Prop
 * não cria conflito nenhum em ter duas portas/escadas apontando para a
 * mesma sala vizinha — é exatamente o que se espera ao copiar, por exemplo,
 * uma segunda porta que leva ao mesmo corredor.
 *
 * A PLANTA DA CASA: a cópia sai sem `planta`. O móvel copiado é do dono, e o
 * "Tirar a planta" nunca o leva. A cópia da cena inteira põe a marca de volta,
 * com a casa nova (`cloneSceneMap`).
 */
export function cloneProp(prop: Prop, offset: Offset): Prop {
  const { planta: _planta, ...semPlanta } = prop
  return { ...semPlanta, id: crypto.randomUUID(), x: prop.x + offset.dx, y: prop.y + offset.dy }
}

// ─────────────────────────────────────────────────────────────
// Stair
// ─────────────────────────────────────────────────────────────

function offsetSegments(segments: readonly StairSegment[], offset: Offset): StairSegment[] {
  return segments.map((s) => ({ x1: s.x1 + offset.dx, y1: s.y1 + offset.dy, x2: s.x2 + offset.dx, y2: s.y2 + offset.dy }))
}

export function cloneStair(stair: Stair, offset: Offset): Stair {
  return { ...stair, id: crypto.randomUUID(), segments: offsetSegments(stair.segments, offset) }
}

// ─────────────────────────────────────────────────────────────
// Drawing — 8 kinds. Switch exaustivo: se um kind novo aparecer em
// types/map.ts sem entrar aqui, o `default` abaixo vira erro em RUNTIME
// (não em compile-time, porque TS já provaria a exaustão dos 8 casos
// conhecidos) — mesmo padrão de `assertNeverKind` em `pixi/drawHover.ts`.
// ─────────────────────────────────────────────────────────────

function assertNeverDrawingKind(value: never): never {
  throw new Error(`cloneDrawing: Drawing.kind sem regra de clonagem definida: ${JSON.stringify(value)}`)
}

export function cloneDrawing(drawing: Drawing, offset: Offset): Drawing {
  const id = crypto.randomUUID()
  switch (drawing.kind) {
    case 'freehand':
      return { ...drawing, id, points: offsetPoints(drawing.points, offset) }
    case 'line':
      return { ...drawing, id, x1: drawing.x1 + offset.dx, y1: drawing.y1 + offset.dy, x2: drawing.x2 + offset.dx, y2: drawing.y2 + offset.dy }
    case 'circle':
      return { ...drawing, id, cx: drawing.cx + offset.dx, cy: drawing.cy + offset.dy }
    case 'curve':
      return { ...drawing, id, points: offsetPoints(drawing.points, offset) }
    case 'text':
      return { ...drawing, id, x: drawing.x + offset.dx, y: drawing.y + offset.dy }
    case 'rect':
      return { ...drawing, id, x: drawing.x + offset.dx, y: drawing.y + offset.dy }
    case 'ellipse':
      return { ...drawing, id, cx: drawing.cx + offset.dx, cy: drawing.cy + offset.dy }
    case 'polygon':
    case 'path':
      return { ...drawing, id, points: offsetPoints(drawing.points, offset) }
    default:
      return assertNeverDrawingKind(drawing)
  }
}

// ─────────────────────────────────────────────────────────────
// FloorPiece
// ─────────────────────────────────────────────────────────────

/** Peça de chão: pontos (corredor/poly) e `noise` viram objetos novos, mesmo cuidado nº2 do cabeçalho. */
export function cloneFloorPiece(piece: FloorPiece, offset: Offset): FloorPiece {
  const { shape } = piece
  const moved: FloorShape =
    shape.kind === 'corridor'
      ? { ...shape, points: shape.points.map((p) => ({ x: p.x + offset.dx, y: p.y + offset.dy, width: p.width })) }
      : shape.kind === 'poly'
        ? { ...shape, points: offsetPoints(shape.points, offset) }
        : // Blocos: a cópia também anda em célula inteira, e `cells` vira lista
          // nova (mesmo cuidado nº2 do cabeçalho).
          shape.kind === 'blocos'
          ? moveBlocos({ ...shape, cells: shape.cells.map((c) => ({ col: c.col, row: c.row })) }, offset.dx, offset.dy)
          : { ...shape, cx: shape.cx + offset.dx, cy: shape.cy + offset.dy }
  const { noise } = piece.modifiers
  return {
    ...piece,
    id: crypto.randomUUID(),
    shape: moved,
    modifiers: noise ? { ...piece.modifiers, noise: { ...noise } } : { ...piece.modifiers },
  }
}

// ─────────────────────────────────────────────────────────────
// Dispatcher — cobre os 8 `SelectionKind` (types/tools.ts), o mesmo
// discriminante que `stores/mapStore.ts`/`pixi/PixiCanvas.tsx` já usam para
// os `Record<SelectionKind, ...>` de remoção/desenho. Pensado para o
// integrador montar `cloneEntity({ kind: selection.kind, entity }, offset)`
// a partir de uma `Selection` já resolvida, sem precisar de um `switch`
// próprio — ver CONTRATO no relatório da tarefa.
// ─────────────────────────────────────────────────────────────

/**
 * Pino (Fase 4): id novo, deslocado e SOLTO pela mesma regra da cena copiada
 * (`cloneLoosePin`: sem a passagem de viagem) e sem a ficha a que estava
 * preso (duas cópias presas à mesma ficha andariam juntas, uma sobre a outra).
 */
export function clonePin(pin: Pin, offset: Offset): Pin {
  const { presoA: _presoA, ...solto } = cloneLoosePin(pin)
  return { ...solto, x: pin.x + offset.dx, y: pin.y + offset.dy }
}

/** Zona oculta (Fase 4): id novo e deslocada, com o que o pincel já revelou nela no mesmo canto (`moverCelulas`). */
export function cloneZone(zone: ConcealZone, offset: Offset): ConcealZone {
  const copia: ConcealZone = { ...zone, id: crypto.randomUUID(), points: zone.points.map((p) => ({ x: p.x + offset.dx, y: p.y + offset.dy })) }
  const referencia = zone.points[0]
  if (zone.unveiledCells === undefined || referencia === undefined) return copia
  return { ...copia, unveiledCells: moverCelulas(zone.unveiledCells, referencia, offset.dx, offset.dy) }
}

/** Água ou lava (Fase 4): id novo; o contorno (ou o traço) e a areia pintada andam juntos. */
export function cloneAgua(agua: Agua, offset: Offset): Agua {
  const mover = (pontos: readonly RegionPoint[]): RegionPoint[] => pontos.map((p) => ({ x: p.x + offset.dx, y: p.y + offset.dy }))
  const copia: Agua = { ...agua, id: crypto.randomUUID(), pontos: mover(agua.pontos), ...(agua.bancos === undefined ? {} : { bancos: bancosMovidos(agua.bancos, offset.dx, offset.dy) }), ...(agua.ilhas === undefined ? {} : { ilhas: bancosMovidos(agua.ilhas, offset.dx, offset.dy) }) }
  return agua.areia === undefined ? copia : { ...copia, areia: agua.areia.map((traco) => ({ ...traco, pontos: mover(traco.pontos) })) }
}

/** Risco do Barranco (Fase 4): id novo e deslocado, com o mesmo lado alto e a mesma altura. */
export function cloneRiscoDeBarranco(risco: RiscoDeBarranco, offset: Offset): RiscoDeBarranco {
  return { ...risco, id: crypto.randomUUID(), pontos: risco.pontos.map((p) => ({ x: p.x + offset.dx, y: p.y + offset.dy })) }
}

/** Trilho: id novo e a linha deslocada, com as mesmas pontes e túneis. */
export function cloneTrilho(trilho: Trilho, offset: Offset): Trilho {
  return { ...trilhoMovido(trilho, offset.dx, offset.dy), id: crypto.randomUUID() }
}

/** Abismo: id novo e a boca deslocada, com o mesmo brilho. */
export function cloneAbismo(abismo: Abismo, offset: Offset): Abismo {
  return { ...abismo, id: crypto.randomUUID(), pontos: abismo.pontos.map((p) => ({ x: p.x + offset.dx, y: p.y + offset.dy })) }
}

/** Carimbo (Fase 2): id curto de carimbo (`novoIdDeCarimbo`), que vai ao jogador a cada mensagem. */
export function cloneCarimbo(carimbo: Carimbo, offset: Offset): Carimbo {
  return { ...carimbo, id: novoIdDeCarimbo(), x: carimbo.x + offset.dx, y: carimbo.y + offset.dy }
}

/**
 * Construída a partir de `SelectionKind` (`types/tools.ts`), não de uma
 * lista literal solta, com a entidade de cada tipo vinda da tabela dos tipos
 * do editor (`EntidadePorTipo`, lib/tiposDoEditor.ts) — se `SelectionKind`
 * ganhar um membro novo sem linha na tabela, o erro aparece em COMPILE-TIME,
 * não só quando `assertNeverSelectionKind` disparar em runtime.
 */
export type CloneableEntity = { [K in SelectionKind]: { kind: K; entity: EntidadePorTipo[K] } }[SelectionKind]

function assertNeverSelectionKind(value: never): never {
  throw new Error(`cloneEntity: SelectionKind sem regra de clonagem definida: ${JSON.stringify(value)}`)
}

export function cloneEntity(input: CloneableEntity, offset: Offset): CloneableEntity {
  switch (input.kind) {
    case 'wall':
      return { kind: 'wall', entity: cloneWall(input.entity, offset) }
    case 'light':
      return { kind: 'light', entity: cloneLight(input.entity, offset) }
    case 'region':
      return { kind: 'region', entity: cloneRegion(input.entity, offset) }
    case 'token':
      return { kind: 'token', entity: cloneToken(input.entity, offset) }
    case 'prop':
      return { kind: 'prop', entity: cloneProp(input.entity, offset) }
    case 'stair':
      return { kind: 'stair', entity: cloneStair(input.entity, offset) }
    case 'drawing':
      return { kind: 'drawing', entity: cloneDrawing(input.entity, offset) }
    case 'floor':
      return { kind: 'floor', entity: cloneFloorPiece(input.entity, offset) }
    case 'carimbo':
      return { kind: 'carimbo', entity: cloneCarimbo(input.entity, offset) }
    case 'pin':
      return { kind: 'pin', entity: clonePin(input.entity, offset) }
    case 'zone':
      return { kind: 'zone', entity: cloneZone(input.entity, offset) }
    case 'agua':
      return { kind: 'agua', entity: cloneAgua(input.entity, offset) }
    case 'barranco':
      return { kind: 'barranco', entity: cloneRiscoDeBarranco(input.entity, offset) }
    case 'abismo':
      return { kind: 'abismo', entity: cloneAbismo(input.entity, offset) }
    case 'trilho':
      return { kind: 'trilho', entity: cloneTrilho(input.entity, offset) }
    case 'poca':
      return { kind: 'poca', entity: clonePoca(input.entity, offset.dx, offset.dy) }
    case 'plataforma':
      return { kind: 'plataforma', entity: clonePlataforma(input.entity, offset.dx, offset.dy) }
    case 'gente':
      return { kind: 'gente', entity: cloneGente(input.entity, offset.dx, offset.dy) }
    default:
      return assertNeverSelectionKind(input)
  }
}

// ─────────────────────────────────────────────────────────────
// Cena inteira — "Duplicar" do menu da lista Cenas
// ─────────────────────────────────────────────────────────────

const NO_OFFSET: Offset = { dx: 0, dy: 0 }

/** O CASSINO na cópia: só os ajustes do mestre. As fichas de cada um e o pote ficam na original: a conta é achada pelo personagem, e a cópia dobraria o que ele comprou com moedas. */
function ajustesDoCassino(cassino: CassinoDaCena | undefined): Pick<MapData, 'cassino'> {
  if (cassino === undefined) return {}
  const { contas: _contas, pote: _pote, ...ajustes } = cassino
  return Object.keys(ajustes).length === 0 ? {} : { cassino: ajustes }
}

/**
 * Pino da cena copiada: id novo e SOLTO. Um pino de viagem ligado leva a um
 * par que só volta para o ORIGINAL (mão dupla, `lib/pinTravel.ts`); a cópia
 * herdando `destino` teria uma ida sem volta, e a chegada oculta sem origem
 * ficaria escondida do jogador para sempre. O pino novo nasce sem ter sido achado, lido nem usado.
 */
function cloneLoosePin(pin: Pin): Pin {
  const { destino: _destino, saidas: _saidas, soChegada: _soChegada, escolhas: _escolhas, ...rest } = pinoDeCopia(pin)
  return { ...rest, id: crypto.randomUUID() }
}

/**
 * A PLANTA DA CASA na cópia da cena: a parede e o móvel copiados (que `cloneWall` e `cloneProp` soltam) voltam a ser
 * da planta, com a casa trocada pelo id novo da Sala, no molde do `regionId`. Casa que não está no mapa: a cópia
 * fica solta. A assinatura da parede não muda: ela não leva o id.
 */
function comPlantaNaCasaNova<T extends Wall | Prop>(copia: T, marca: T['planta'], regionIds: ReadonlyMap<string, string>): T {
  const casa = marca === undefined ? undefined : regionIds.get(marca.casa)
  return marca === undefined || casa === undefined ? copia : { ...copia, planta: { ...marca, casa } }
}

/** Id original -> id da cópia, pela ordem das duas listas. */
function idsTrocados(antes: readonly { id: string }[], depois: readonly { id: string }[]): ReadonlyMap<string, string> {
  return new Map(antes.map((item, i) => [item.id, depois[i].id]))
}

/** Os registros do Construtor que apontam para uma peça do mapa: o canhão do muro, a loja na porta da casa e a ficha do NPC. */
function comAsPecasDaCopia(dados: DadosDaCidade, novo: (id: string) => string): DadosDaCidade {
  const { muros, casas, npcs } = dados.tabelas
  return {
    ...dados,
    tabelas: {
      ...dados.tabelas,
      muros: muros.map((m) => (m.canhoes === undefined ? m : { ...m, canhoes: m.canhoes.map((canhao) => ({ ...canhao, peca: novo(canhao.peca) })) })),
      casas: casas.map((c) => (c.ponto === undefined ? c : { ...c, ponto: novo(c.ponto) })),
      npcs: npcs.map((n) => (n.ficha === undefined ? n : { ...n, ficha: novo(n.ficha) })),
    },
  }
}

/** Na cópia, a casa aberta da cidade aponta para a sala dela e para o que já estava em cima do telhado (a água e a textura guardam o id), a muralha, para os portões dela, e o Construtor, para as ruas da cópia. */
function comAsCasasDaCopia(copia: MapData, trocados: ReadonlyMap<string, string>): MapData {
  const { cidade } = copia
  if (cidade === undefined || (cidade.abertas === undefined && cidade.muralhas === undefined && cidade.construtor === undefined)) return copia
  const novo = (id: string): string => trocados.get(id) ?? id
  const abertas = cidade.abertas?.map((a) => ({ ...a, sala: novo(a.sala), ...(a.jaEstavam === undefined ? {} : { jaEstavam: a.jaEstavam.map(novo) }) }))
  const muralhas = cidade.muralhas?.map((m) => ({ ...m, portoes: m.portoes.map(([parede, ...lugar]) => [novo(parede), ...lugar] as const) })) // as const: o portão como tupla
  // O Construtor sabe que rua é cada peça de chão pelo id dela.
  const elo = cidade.construtor?.elo
  const construtor = cidade.construtor === undefined || elo === undefined ? undefined : { ...cidade.construtor, dados: comAsPecasDaCopia(cidade.construtor.dados, novo), elo: { ...elo, pecas: elo.pecas.map(([id, peca, marca]) => [id, novo(peca), marca] as const), aguas: elo.aguas.map(([id, agua, anel, marca]) => [id, novo(agua), anel, marca] as const) } } // as const: cada linha do elo como tupla
  return { ...copia, cidade: { ...cidade, ...(abertas === undefined ? {} : { abertas }), ...(muralhas === undefined ? {} : { muralhas }), ...(construtor === undefined ? {} : { construtor }) } }
}

/** O trem como nasce numa cena copiada. */
function tremSemMapaDeDentro({ dentro: _cena, ...trem }: Trem): Trem {
  return trem.vagoes.some((v) => v.sala !== undefined) ? { ...trem, vagoes: trem.vagoes.map(({ sala: _sala, ...v }) => v) } : trem
}

/** O grupo esteve no mapa original; na cópia, ainda não. */
function mundoNaoVisitado({ visitado: _visitado, ...mundo }: MundoDaCena): MundoDaCena {
  return mundo
}

/**
 * Cópia de um mapa inteiro para ser OUTRA cena da aventura: toda entidade
 * ganha id novo (dois ids iguais em cenas diferentes confundem a travessia de
 * ficha, que procura pelo id), o vínculo sala-parede e a sub-sala continuam
 * apontando para as cópias, os pinos de viagem saem soltos (`cloneLoosePin`)
 * e as fichas cujo id está em `dropTokenIds` (as dos jogadores) ficam de
 * fora — cada jogador tem UMA ficha, na cena onde ele está.
 *
 * As salas mantêm o nome: a cena inteira é a cópia, não cada sala dela.
 *
 * O que aponta para uma peça pelo id (o fogo e a gente na sala, a rotina do guarda, a alavanca que abre a porta) aponta
 * para a da cópia (`comIdsNovos`, 22/12/2026). A água, o gás e o papel guardam o id da original, e seguem valendo.
 */
export function cloneSceneMap(map: MapData, mapId: string, name: string, dropTokenIds: ReadonlySet<string>): MapData {
  const regionIds = new Map(map.regions.map((region) => [region.id, crypto.randomUUID()]))
  const regions = map.regions.map((region) => {
    // O ESTADO DA SALA guarda ids das peças da cena original, e as da cópia ganham ids novos: a cópia fica como está, sem a volta.
    const { estadoDoInterior: _estado, ...semEstado } = region
    const copy: Region = {
      ...semEstado,
      id: regionIds.get(region.id) ?? crypto.randomUUID(),
      points: offsetPoints(region.points, NO_OFFSET),
      data: { ...region.data },
      ...(region.room ? { room: { ...region.room } } : {}),
    }
    if (region.parentId === undefined) return copy
    // Mãe que não existe mais no mapa já era "sala de topo" (types/map.ts): continua sendo.
    const parentId = regionIds.get(region.parentId)
    if (parentId !== undefined) return { ...copy, parentId }
    const { parentId: _orfao, ...topo } = copy
    return topo
  })
  // PAREDES AO REDOR: as presas da cópia passam a ser dos desenhos copiados,
  // com os ids deles — a cena copiada abre (ou chega ao jogador) com as
  // paredes no lugar, sem esperar o editor refazê-las.
  const drawings = map.drawings.map((drawing) => cloneDrawing(drawing, NO_OFFSET))
  const drawingIds = new Map(map.drawings.map((drawing, i) => [drawing.id, drawings[i].id]))
  const presasPorDesenho = new Map<string, number>()
  const walls = map.walls.map((wall) => {
    const copy = comPlantaNaCasaNova(cloneWall(wall, NO_OFFSET), wall.planta, regionIds)
    const regionId = wall.regionId === undefined ? undefined : regionIds.get(wall.regionId)
    const comSala = regionId === undefined ? copy : { ...copy, regionId, regionEdgeIndex: wall.regionEdgeIndex }
    return wall.desenhoId === undefined ? comSala : presaNaCopiaDaCena(comSala, wall.desenhoId, drawingIds, presasPorDesenho)
  })
  // A tocha presa segue a cópia da ficha dela (`cloneLightComAFicha`); a da ficha que não veio fica solta.
  const fichasQueVem = map.tokens.filter((token) => !dropTokenIds.has(token.id))
  const tokens = fichasQueVem.map((token) => cloneToken(token, NO_OFFSET))
  const copiaDaFicha = new Map(fichasQueVem.map((token, i) => [token.id, tokens[i].id]))
  const lights = map.lights.map((light) => cloneLightComAFicha(light, NO_OFFSET, copiaDaFicha))
  // O que se colhe vem como no Ctrl+D (`objetoDeCopia`): a lista e as regras, e ninguém colheu na cópia ainda.
  const props = map.props.map((prop) => {
    const copy = comPlantaNaCasaNova(cloneProp(prop, NO_OFFSET), prop.planta, regionIds)
    return pecaDeUsoDeCopia(copy.colheita === undefined ? copy : { ...copy, colheita: colheitaReposta(copy.colheita) })
  })
  // O pino de uma escada que leva a outro andar NÃO vem: solto, ele não leva a
  // lugar nenhum, e com o `escadaId` da escada original (a cópia ganhou id
  // novo) ficaria órfão — invisível ao mestre e impossível de apagar. A escada
  // copiada sai como a escada de sempre; o "Leva a…" dela liga de novo.
  // A porta de um veículo também não: a cópia dele nasce sem mapa de dentro, como no Ctrl+D, e a "Entrada" ficaria sem destino.
  const pinosQueVem = map.pins.filter((pin) => !isStairPin(pin) && veiculoDaPorta(map, pin) === null)
  const pins = pinosQueVem.map(cloneLoosePin)
  // GRUPOS SALVOS: todo id da cópia é novo, e os grupos apontariam para os ids da cena original. A cópia sai sem grupo.
  const { grupos: _gruposDaOriginal, cassino, trens, mundo, ...semGrupos } = map
  const copia: MapData = {
    ...semGrupos,
    ...ajustesDoCassino(cassino),
    ...(mundo === undefined ? {} : { mundo: mundoNaoVisitado(mundo) }),
    // O metrô da cópia nasce sem mapa de dentro, como o veículo: dois trens não podem ter a mesma cena por dentro.
    ...(trens === undefined ? {} : { trens: trens.map(tremSemMapaDeDentro) }),
    id: mapId,
    name,
    ...(map.gridOffset ? { gridOffset: { ...map.gridOffset } } : {}),
    gridSettings: { ...map.gridSettings },
    background: { ...map.background },
    walls,
    lights,
    regions,
    tokens,
    props,
    stairs: map.stairs.map((stair) => cloneStair(stair, NO_OFFSET)),
    drawings,
    floor: map.floor.map((piece) => cloneFloorPiece(piece, NO_OFFSET)),
    floorStyle: { ...map.floorStyle },
    lines: map.lines.map((line) => ({ ...line, id: crypto.randomUUID(), points: line.points.map((p) => ({ x: p.x, y: p.y })) })),
    markers: map.markers.map((marker) => ({ ...marker, id: crypto.randomUUID() })),
    concealZones: map.concealZones.map((zone) => ({ ...zone, id: crypto.randomUUID(), points: offsetPoints(zone.points, NO_OFFSET) })),
    pins,
    frame: map.frame ? { ...map.frame } : null,
    fog: { mode: map.fog.mode, revealed: [...map.fog.revealed] },
    hiddenLayers: [...map.hiddenLayers],
    lockedLayers: [...map.lockedLayers],
    scale: { ...map.scale },
  }
  const tabelas = {
    region: regionIds,
    wall: idsTrocados(map.walls, walls),
    // Os objetos que a feira e a festa desligadas guardam também são outros na cópia.
    prop: new Map([...idsTrocados(map.props, props), ...(map.arrumacoesGuardadas ?? []).flatMap((g) => g.props.map(({ id }) => [id, crypto.randomUUID()] as const))]),
    light: idsTrocados(map.lights, lights),
    token: copiaDaFicha,
    drawing: drawingIds,
    pin: idsTrocados(pinosQueVem, pins),
    // O lugar pronto sabe que escada e que pedaço de chão são dele.
    stair: idsTrocados(map.stairs, copia.stairs),
    floor: idsTrocados(map.floor, copia.floor),
  }
  const soDaCena = [idsTrocados(map.lines, copia.lines), idsTrocados(map.markers, copia.markers), idsTrocados(map.concealZones, copia.concealZones)]
  return comAsCasasDaCopia(comIdsNovos(copia, tabelas), new Map([...Object.values(tabelas), ...soDaCena].flatMap((tabela) => [...tabela])))
}
