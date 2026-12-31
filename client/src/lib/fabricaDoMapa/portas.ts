/**
 * Portas e vãos na parede: virar pedaço em porta, tamanho e pontas do vão,
 * tirar a porta, trancar, secreta, lado de abrir e a passagem secreta.
 *
 * Saiu de `lib/mapFactory.ts` (Fase 3 da arrumação, docs/planos/arrumacao-2026-12/PLANO.md)
 * sem mudar uma linha das funções. Quem chama continua importando de `mapFactory`,
 * que reexporta daqui.
 */
import type { MapData, Wall, Region, DoorState, DoorSide, DoorKind } from '../../types/map'
import { abrirVaoNaCurva, comOutraPortaNaCurva, comPontaDaPortaNaCurva, porPortaNaCurva, semPortaNaCurva } from '../../regras/paredeCurva/noMapa'
import { pisoDe } from '../pisoDaEntidade'
import { pointOnPolygonBorder } from '../roomNesting'
import { closeIfLocked } from '../doorLock'

/**
 * Troca o `DoorState` da parede inteira (ou volta a parede sólida com `null`).
 * O botão "Virar porta" do painel NÃO usa mais isto: ele cria porta de tamanho
 * padrão no meio da parede (`mapStore.turnWallIntoDoor` → `addDoorOnWall`),
 * porque virar o lado inteiro da sala em porta era o bug P10.
 *
 * Invariante "aberta+trancada não existe" (decisão 15/09/2026): abrir uma
 * porta trancada DESTRANCA — é o caminho óbvio para o mestre que liga
 * "Aberta" numa porta trancada. Trancar fecha (ver `setDoorLocked`).
 */
export function setWallDoor(map: MapData, wallId: string, door: DoorState | null): MapData {
  const normalized = door !== null && door.open && door.locked ? { ...door, locked: false } : door
  return {
    ...map,
    walls: map.walls.map((w) => (w.id === wallId ? { ...w, door: normalized } : w)),
  }
}

/**
 * A porta selecionada SOZINHA (um item, parede com `door`), ou `null`. É o caso
 * em que o Delete TIRA a porta em vez de apagar o pedaço (pedido de 12/11/2026:
 * "uma vez que eu coloco uma porta eu não consigo tirar"): apagar o pedaço da
 * porta deixava um buraco na parede. Com mais itens na seleção, o Delete apaga
 * tudo como sempre.
 */
export function portaSozinhaNaSelecao(map: MapData, selection: readonly { kind: string; id: string }[]): Wall | null {
  const [item] = selection
  if (selection.length !== 1 || item === undefined || item.kind !== 'wall') return null
  const wall = map.walls.find((w) => w.id === item.id)
  return wall !== undefined && wall.door !== null ? wall : null
}

/**
 * Folga, em px de mundo, para decidir "este pedaço está na MESMA RETA do vão" e
 * "estes dois pedaços se ENCOSTAM". Os pedaços de uma aresta nascem do mesmo
 * vetor unitário (`addDoorOnWall`), então o erro real aqui é de arredondamento
 * de ponto flutuante — inclusive depois de um `syncLinkedWallsToPoints`. 1e-4 é
 * 320.000x menor que o menor vão de porta (32px), então nunca confunde pedaço
 * vizinho com pedaço distante.
 */
export const EDGE_PIECE_EPSILON = 1e-4

/** Reta orientada de uma aresta: origem `(ox, oy)` e vetor unitário `(ux, uy)`. */
interface EdgeAxis {
  ox: number
  oy: number
  ux: number
  uy: number
}

/** Distância ao longo do eixo (negativa antes da origem). */
function axisParam(axis: EdgeAxis, x: number, y: number): number {
  return (x - axis.ox) * axis.ux + (y - axis.oy) * axis.uy
}

/** Distância PERPENDICULAR ao eixo — é o que mede "está na mesma reta". */
function axisOffset(axis: EdgeAxis, x: number, y: number): number {
  return Math.abs((x - axis.ox) * -axis.uy + (y - axis.oy) * axis.ux)
}

/** Trecho `[from, to]` que um pedaço ocupa no eixo, já ordenado. */
interface EdgePieceSpan {
  wall: Wall
  from: number
  to: number
}

/** Trecho de `wall` no eixo, ou `null` quando `wall` não está na mesma reta. */
function spanOnAxis(axis: EdgeAxis, wall: Wall): EdgePieceSpan | null {
  if (axisOffset(axis, wall.x1, wall.y1) > EDGE_PIECE_EPSILON) return null
  if (axisOffset(axis, wall.x2, wall.y2) > EDGE_PIECE_EPSILON) return null
  const a = axisParam(axis, wall.x1, wall.y1)
  const b = axisParam(axis, wall.x2, wall.y2)
  return { wall, from: Math.min(a, b), to: Math.max(a, b) }
}

/**
 * `other` é irmão de `piece` na MESMA aresta? Parede vinculada a Sala tem
 * identidade explícita (`regionId` + `regionEdgeIndex`, ver `lib/roomLink.ts`):
 * sem ela, duas Salas encostadas — que têm paredes colineares e sobrepostas —
 * seriam tratadas como a mesma aresta e uma comeria a outra.
 *
 * Parede SOLTA não tem esse vínculo, então a identidade é a origem comum: os
 * pedaços que `addDoorOnWall` cria são clones do mesmo original e carregam os
 * mesmos atributos. Exigir todos evita juntar duas paredes desenhadas
 * separadamente que só por acaso ficaram colineares e encostadas.
 */
function sameEdgeIdentity(piece: Wall, other: Wall): boolean {
  if (piece.regionId !== undefined || other.regionId !== undefined) {
    return piece.regionId === other.regionId && piece.regionEdgeIndex === other.regionEdgeIndex
  }
  return (
    piece.wallKind === other.wallKind &&
    piece.thickness === other.thickness &&
    piece.lineStyle === other.lineStyle &&
    piece.color === other.color &&
    piece.blocksLight === other.blocksLight &&
    piece.blocksMove === other.blocksMove
  )
}

/**
 * Limites da aresta da Sala a que `wall` pertence, projetados no eixo — é o que
 * impede uma porta perto do canto de crescer PARA FORA da sala. `null` para
 * parede solta (sem aresta que a limite: o vão cresce livre, como antes).
 */
function regionEdgeBoundsOnAxis(map: MapData, wall: Wall, axis: EdgeAxis): { low: number; high: number } | null {
  const { regionId, regionEdgeIndex } = wall
  if (regionId === undefined || regionEdgeIndex === undefined) return null
  const region = map.regions.find((r) => r.id === regionId)
  if (!region) return null
  const n = region.points.length
  if (n === 0 || regionEdgeIndex >= n) return null
  const from = region.points[regionEdgeIndex]
  const to = region.points[(regionEdgeIndex + 1) % n]
  const a = axisParam(axis, from.x, from.y)
  const b = axisParam(axis, to.x, to.y)
  return { low: Math.min(a, b), high: Math.max(a, b) }
}

/**
 * Troca o `DoorKind` de uma porta JÁ EXISTENTE (parede com `door !== null`) e
 * REDIMENSIONA o vão pra `doorLength` (= `DOOR_LENGTH_BY_KIND[kind]`,
 * calculado pelo chamador em mapStore.ts), centrado no meio do vão ATUAL —
 * troca de tipo não desloca a porta, só estica/encolhe pros dois lados do
 * mesmo centro. Direção herdada do vetor unitário da própria `Wall`, nunca
 * recalculada como horizontal/vertical (mesma convenção de `addDoorOnWall`).
 *
 * A ARESTA CONTINUA INTEIRA (conserto de 17/09/2026). Antes esta função mexia
 * SÓ no pedaço-porta e deixava os pedaços sólidos irmãos onde estavam
 * (`addDoorOnWall` parte a parede em até 3), o que dava:
 *  - vão que ENCOLHE (Portão 96 → Normal 32): duas faixas de 32px da aresta sem
 *    parede nenhuma — buraco invisível por onde o token atravessava e a luz
 *    vazava, mesmo com a porta trancada;
 *  - vão que CRESCE (Normal 32 → Portão 96): a porta desenhada por cima dos
 *    sólidos, abrindo 96px na tela e só 32px na colisão;
 *  - vão sem limite de aresta: porta perto do canto saindo para fora da sala.
 *
 * Agora o vizinho sólido de cada lado é REDIMENSIONADO junto (mantendo id,
 * estilo e vínculo), some quando o vão o cobre inteiro, e nasce um pedaço novo
 * quando o vão encolhe e não havia vizinho daquele lado. O vão fica preso ao
 * trecho que a porta pode ocupar: até a ponta do vizinho sólido, e nunca além
 * da aresta da Sala. Vizinho que é OUTRA porta bloqueia o crescimento — uma
 * porta nunca engole a outra.
 *
 * Parede inexistente, sem porta (`door === null`), de comprimento zero, ou cujo
 * trecho disponível é degenerado (não deveria existir, mas defensivo): devolve
 * `map` pela mesma referência.
 */
export function setWallDoorKind(map: MapData, wallId: string, kind: DoorKind, doorLength: number): MapData {
  const wall = map.walls.find((w) => w.id === wallId)
  if (!wall || !wall.door) return map
  const door = wall.door // narrowed não-nulo aqui; capturado antes do .map porque o
  // callback abaixo itera sobre `w` (outra referência), que o TS não re-narrowa.

  if (wall.curva !== undefined) return comOutraPortaNaCurva(map, wallId, doorLength, { ...door, kind })

  const vao = vaoDaPorta(map, wall)
  if (vao === null) return map
  const { length, siblings, leftSolid, rightSolid, bounds, encostaEm } = vao
  const center = length / 2
  const half = doorLength / 2

  // Até onde o vão pode crescer para cada lado: a ponta de fora do vizinho
  // sólido; se o vizinho é outra porta, não cresce nada; sem vizinho nenhum, o
  // limite é a aresta da Sala (parede solta: livre, como era antes).
  const lowLimit =
    leftSolid !== undefined ? leftSolid.from
    : siblings.some((s) => encostaEm(s.to, 0)) ? 0
    : bounds !== null ? bounds.low
    : Number.NEGATIVE_INFINITY
  const highLimit =
    rightSolid !== undefined ? rightSolid.to
    : siblings.some((s) => encostaEm(s.from, length)) ? length
    : bounds !== null ? bounds.high
    : Number.POSITIVE_INFINITY
  const low = bounds !== null ? Math.max(lowLimit, bounds.low) : lowLimit
  const high = bounds !== null ? Math.min(highLimit, bounds.high) : highLimit

  const newFrom = Math.max(center - half, low)
  const newTo = Math.min(center + half, high)
  if (newTo - newFrom <= EDGE_PIECE_EPSILON) return map

  return aplicarVaoDaPorta(map, wall, vao, newFrom, newTo, { ...door, kind })
}

/** O vão de uma porta no eixo dela (origem no início do vão: ele ocupa `0..length`) e os vizinhos da mesma aresta. */
interface VaoDaPorta {
  axis: EdgeAxis
  length: number
  siblings: EdgePieceSpan[]
  /** O pedaço sólido encostado antes do vão (`to` = 0), se houver. */
  leftSolid: EdgePieceSpan | undefined
  /** O pedaço sólido encostado depois do vão (`from` = length), se houver. */
  rightSolid: EdgePieceSpan | undefined
  bounds: { low: number; high: number } | null
  encostaEm: (a: number, b: number) => boolean
}

/** O vão da porta `wall` e os vizinhos dela, ou `null` para parede de comprimento zero. */
function vaoDaPorta(map: MapData, wall: Wall): VaoDaPorta | null {
  const dx = wall.x2 - wall.x1
  const dy = wall.y2 - wall.y1
  const length = Math.hypot(dx, dy)
  if (length === 0) return null

  // Eixo com origem no início do vão atual: o vão ocupa 0..length nesse eixo, e
  // pedaço antes da porta tem parâmetro negativo.
  const axis: EdgeAxis = { ox: wall.x1, oy: wall.y1, ux: dx / length, uy: dy / length }

  const siblings: EdgePieceSpan[] = []
  for (const other of map.walls) {
    if (other.id === wall.id) continue
    if (!sameEdgeIdentity(wall, other)) continue
    const span = spanOnAxis(axis, other)
    if (span) siblings.push(span)
  }

  const encostaEm = (a: number, b: number): boolean => Math.abs(a - b) <= EDGE_PIECE_EPSILON
  const leftSolid = siblings.find((s) => s.wall.door === null && encostaEm(s.to, 0))
  const rightSolid = siblings.find((s) => s.wall.door === null && encostaEm(s.from, length))
  const bounds = regionEdgeBoundsOnAxis(map, wall, axis)
  return { axis, length, siblings, leftSolid, rightSolid, bounds, encostaEm }
}

/**
 * Põe o vão da porta em `newFrom..newTo` (no eixo de `vaoDaPorta`): o vizinho
 * sólido de cada lado é redimensionado junto (mantendo id, estilo e vínculo),
 * some quando o vão o cobre inteiro, e nasce um pedaço novo quando o vão
 * encolhe e não havia vizinho daquele lado. Quem chama já prendeu o trecho.
 */
function aplicarVaoDaPorta(map: MapData, wall: Wall, vao: VaoDaPorta, newFrom: number, newTo: number, door: DoorState): MapData {
  const { axis, length, leftSolid, rightSolid } = vao
  const pieceAt = (template: Wall, id: string, from: number, to: number): Wall => ({
    ...template,
    id,
    x1: axis.ox + axis.ux * from,
    y1: axis.oy + axis.uy * from,
    x2: axis.ox + axis.ux * to,
    y2: axis.oy + axis.uy * to,
    door: null,
  })

  const replacements = new Map<string, Wall>()
  const removed = new Set<string>()
  const created: Wall[] = []

  // Trecho que cada lado precisa manter coberto: o vizinho sólido inteiro, ou —
  // quando não há vizinho — o pedaço do vão antigo que deixou de ser porta.
  const leftCoverFrom = leftSolid !== undefined ? leftSolid.from : 0
  if (newFrom - leftCoverFrom > EDGE_PIECE_EPSILON) {
    const template = leftSolid !== undefined ? leftSolid.wall : wall
    const id = leftSolid !== undefined ? leftSolid.wall.id : crypto.randomUUID()
    const piece = pieceAt(template, id, leftCoverFrom, newFrom)
    if (leftSolid !== undefined) replacements.set(id, piece)
    else created.push(piece)
  } else if (leftSolid !== undefined) {
    removed.add(leftSolid.wall.id) // o vão novo cobre o vizinho inteiro
  }

  const rightCoverTo = rightSolid !== undefined ? rightSolid.to : length
  if (rightCoverTo - newTo > EDGE_PIECE_EPSILON) {
    const template = rightSolid !== undefined ? rightSolid.wall : wall
    const id = rightSolid !== undefined ? rightSolid.wall.id : crypto.randomUUID()
    const piece = pieceAt(template, id, newTo, rightCoverTo)
    if (rightSolid !== undefined) replacements.set(id, piece)
    else created.push(piece)
  } else if (rightSolid !== undefined) {
    removed.add(rightSolid.wall.id)
  }

  replacements.set(wall.id, {
    ...wall,
    x1: axis.ox + axis.ux * newFrom,
    y1: axis.oy + axis.uy * newFrom,
    x2: axis.ox + axis.ux * newTo,
    y2: axis.oy + axis.uy * newTo,
    door,
  })

  const walls = map.walls.filter((w) => !removed.has(w.id)).map((w) => replacements.get(w.id) ?? w)

  return { ...map, walls: [...walls, ...created] }
}

/** Menor vão que a alça de ponta deixa a porta ter, em px de mundo: metade da porta Normal. */
export const MIN_DOOR_LENGTH = 16

/**
 * ALARGAR OU ESTREITAR A PORTA pela alça de uma ponta (pedido de 12/11/2026:
 * "uma vez que eu coloco uma porta eu não consigo tirar ou expandir"). A ponta
 * `ponta` (0 = `x1,y1`, 1 = `x2,y2`) vai até o ponto PROJETADO na reta da
 * parede; a outra fica parada, e o vizinho sólido acompanha
 * (`aplicarVaoDaPorta`, a mesma conta do Tipo de porta).
 *
 * Limites: a ponta de fora do vizinho sólido (o fim da parede) e a quina da
 * Sala; do lado sem vizinho sólido (outra porta, vão aberto, a ponta da
 * parede) a porta não cresce. Nunca menor que `MIN_DOOR_LENGTH`. `passo`: o
 * encaixe no eixo da parede, a partir da ponta parada (quem chama o usa na
 * parede inclinada; na reta, já pôs o ponteiro na grade). O tipo e o estado da
 * porta não mudam. Sem mudança, ou parede que não é porta: o mesmo `map`.
 */
export function resizeDoorEnd(map: MapData, wallId: string, ponta: 0 | 1, x: number, y: number, passo?: number): MapData {
  const wall = map.walls.find((w) => w.id === wallId)
  if (!wall || !wall.door) return map
  if (wall.curva !== undefined) return comPontaDaPortaNaCurva(map, wallId, ponta, { x, y }, passo)
  const vao = vaoDaPorta(map, wall)
  if (vao === null) return map
  const { axis, length, leftSolid, rightSolid, bounds } = vao
  const minimo = Math.min(MIN_DOOR_LENGTH, length)
  const low = Math.max(leftSolid !== undefined ? leftSolid.from : 0, bounds?.low ?? Number.NEGATIVE_INFINITY)
  const high = Math.min(rightSolid !== undefined ? rightSolid.to : length, bounds?.high ?? Number.POSITIVE_INFINITY)
  const parada = ponta === 0 ? length : 0
  const projetado = axisParam(axis, x, y)
  const s = passo !== undefined && Number.isFinite(passo) && passo > 0 ? parada + Math.round((projetado - parada) / passo) * passo : projetado
  if (!Number.isFinite(s)) return map
  const newFrom = ponta === 0 ? Math.min(Math.max(s, low), length - minimo) : 0
  const newTo = ponta === 1 ? Math.max(Math.min(s, high), minimo) : length
  if (Math.abs(newFrom) <= EDGE_PIECE_EPSILON && Math.abs(newTo - length) <= EDGE_PIECE_EPSILON) return map
  return aplicarVaoDaPorta(map, wall, vao, newFrom, newTo, wall.door)
}

/** O que faz duas paredes serem "a mesma parede" além da posição: todo campo menos o id e as pontas. */
function mesmasPropriedades(a: Wall, b: Wall): boolean {
  const { id: _idA, x1: _ax1, y1: _ay1, x2: _ax2, y2: _ay2, ...restoA } = a
  const { id: _idB, x1: _bx1, y1: _by1, x2: _bx2, y2: _by2, ...restoB } = b
  const chaves = new Set([...Object.keys(restoA), ...Object.keys(restoB)])
  const valorEm = (resto: object, chave: string): unknown => (resto as Record<string, unknown>)[chave]
  return [...chaves].every((chave) => Object.is(valorEm(restoA, chave), valorEm(restoB, chave)))
}

/**
 * TIRAR A PORTA (pedido de 12/11/2026, e a prova de 11/11/2026: a parede ficava
 * em 3 pedaços e o clique onde estava a porta pegava só o de 32 px). O trecho
 * da porta volta a ser parede e JUNTA com o vizinho sólido encostado de cada
 * lado, na mesma reta, do mesmo dono (solto, ou a mesma aresta da mesma sala,
 * `sameEdgeIdentity`) e com as mesmas propriedades (`mesmasPropriedades`):
 * vira um pedaço só, com o id do trecho da porta. Só os dois vizinhos que a
 * retirada deixou encostados; parede de desenho (`desenhoId`, sincronizada
 * pelo contorno do desenho) não junta. Parede inexistente ou sem porta: `map`.
 */
export function tirarPorta(map: MapData, wallId: string): MapData {
  const wall = map.walls.find((w) => w.id === wallId)
  if (!wall || !wall.door) return map
  if (wall.curva !== undefined) return semPortaNaCurva(map, wallId)
  const solida: Wall = { ...wall, door: null }
  const semPorta = { ...map, walls: map.walls.map((w) => (w.id === wallId ? solida : w)) }
  if (solida.desenhoId !== undefined) return semPorta
  const vao = vaoDaPorta(semPorta, solida)
  if (vao === null) return semPorta
  const { axis, leftSolid, rightSolid } = vao
  const junta = (lado: EdgePieceSpan | undefined): EdgePieceSpan | undefined =>
    lado !== undefined && lado.wall.desenhoId === undefined && mesmasPropriedades(lado.wall, solida) ? lado : undefined
  const esquerda = junta(leftSolid)
  const direita = junta(rightSolid)
  if (esquerda === undefined && direita === undefined) return semPorta
  // As pontas de fora são as do próprio vizinho, sem refazer a conta: a quina continua no mesmo ponto exato.
  const pontaDeFora = (lado: EdgePieceSpan, menor: boolean): { x: number; y: number } => {
    const a = axisParam(axis, lado.wall.x1, lado.wall.y1)
    const b = axisParam(axis, lado.wall.x2, lado.wall.y2)
    return (a < b) === menor ? { x: lado.wall.x1, y: lado.wall.y1 } : { x: lado.wall.x2, y: lado.wall.y2 }
  }
  const inicio = esquerda !== undefined ? pontaDeFora(esquerda, true) : { x: solida.x1, y: solida.y1 }
  const fim = direita !== undefined ? pontaDeFora(direita, false) : { x: solida.x2, y: solida.y2 }
  const inteira: Wall = { ...solida, x1: inicio.x, y1: inicio.y, x2: fim.x, y2: fim.y }
  const absorvidas = new Set([esquerda?.wall.id, direita?.wall.id])
  return { ...semPorta, walls: semPorta.walls.filter((w) => !absorvidas.has(w.id)).map((w) => (w.id === wallId ? inteira : w)) }
}

/**
 * Alterna `DoorState.locked` de uma porta já existente. Campo no schema desde
 * sempre (types/map.ts), sem UI até a fase F2. Parede inexistente ou sem
 * porta: devolve `map` pela mesma referência.
 *
 * TRANCAR FECHA a porta (decisão 15/09/2026): porta trancada sempre barra
 * movimento e visão (`lib/collision.ts`), então "aberta e trancada" não é um
 * estado que o mestre possa ver na tela. Destrancar não abre.
 */
export function setDoorLocked(map: MapData, wallId: string, locked: boolean): MapData {
  const wall = map.walls.find((w) => w.id === wallId)
  if (!wall || !wall.door) return map

  return {
    ...map,
    walls: map.walls.map((w) =>
      w.id === wallId && w.door ? { ...w, door: closeIfLocked({ ...w.door, locked }) } : w,
    ),
  }
}

/**
 * Liga ou desliga `DoorState.secret` (porta secreta). Ligar FECHA a porta: a
 * secreta é parede para o jogador, e uma porta aberta que não deixa passar
 * seria um estado que o mestre não consegue ler na tela. Desligar tira o campo
 * (`undefined` === porta comum). Parede inexistente ou sem porta: mesma referência.
 */
export function setDoorSecret(map: MapData, wallId: string, secret: boolean): MapData {
  const wall = map.walls.find((w) => w.id === wallId)
  if (!wall || !wall.door) return map
  const { secret: _anterior, ...plain } = wall.door
  const door: DoorState = secret ? { ...plain, open: false, secret: true } : plain
  return { ...map, walls: map.walls.map((w) => (w.id === wallId ? { ...w, door } : w)) }
}

/**
 * PORTA DE UM LADO: 'left'/'right' liga `DoorState.opensFrom` (só abre de
 * lá); `null` tira o campo (abre dos dois lados, `undefined` === como sempre).
 * O resto da porta não muda. Parede inexistente ou sem porta: mesma referência.
 */
export function setDoorOpensFrom(map: MapData, wallId: string, side: DoorSide | null): MapData {
  const wall = map.walls.find((w) => w.id === wallId)
  if (!wall || !wall.door) return map
  const { opensFrom: _anterior, ...plain } = wall.door
  const door: DoorState = side === null ? plain : { ...plain, opensFrom: side }
  return { ...map, walls: map.walls.map((w) => (w.id === wallId ? { ...w, door } : w)) }
}

/**
 * "Jogador pode espiar" desligado: `true` liga `DoorState.semEspiar` (o host
 * recusa espiar por esta porta); `false` tira o campo (`undefined` === dá para
 * espiar, como sempre). O resto da porta não muda — nem aberta, nem trancada.
 * Parede inexistente ou sem porta: mesma referência.
 */
export function setDoorSemEspiar(map: MapData, wallId: string, semEspiar: boolean): MapData {
  const wall = map.walls.find((w) => w.id === wallId)
  if (!wall || !wall.door) return map
  const { semEspiar: _anterior, ...plain } = wall.door
  const door: DoorState = semEspiar ? { ...plain, semEspiar: true } : plain
  return { ...map, walls: map.walls.map((w) => (w.id === wallId ? { ...w, door } : w)) }
}

/**
 * "Revelar passagem" — um clique desliga o segredo da porta E o oculto
 * ("Oculto para jogadores", `Region.secret`) da sala ligada a ela: a sala a
 * que a porta pertence (`regionId`) e toda sala oculta cujo contorno passa
 * pelo meio da porta (a do outro lado), as duas no piso da porta: a do andar de
 * cima, na mesma planta, não é o outro lado. Sala oculta que não encosta na
 * porta continua oculta. O estado da porta (fechada, trancada) não muda: é o mestre
 * mostrando que ali TEM uma porta, não abrindo. Parede inexistente ou porta
 * que não é secreta: mesma referência.
 */
export function revealSecretPassage(map: MapData, wallId: string): MapData {
  const wall = map.walls.find((w) => w.id === wallId)
  if (!wall || wall.door?.secret !== true) return map
  const middle = { x: (wall.x1 + wall.x2) / 2, y: (wall.y1 + wall.y2) / 2 }
  const linked = (r: Region): boolean =>
    r.secret === true && pisoDe(r) === pisoDe(wall) && (r.id === wall.regionId || pointOnPolygonBorder(middle, r.points))
  const revealed = setDoorSecret(map, wallId, false)
  return { ...revealed, regions: map.regions.map((r) => (linked(r) ? { ...r, secret: false } : r)) }
}

/**
 * Cria uma porta EM CIMA de uma parede já existente, no ponto clicado — usado
 * pela ferramenta dedicada "Porta" (distinta de `setWallDoor`, que vira a
 * parede INTEIRA em porta via botão no painel, e continua existindo à parte).
 *
 * `point` (o clique bruto) nunca é usado como coordenada final: ele só serve
 * pra achar o parâmetro `t` (0 a 1) do ponto mais próximo NA PRÓPRIA LINHA da
 * parede (projeção escalar, mesma conta de `distanceToSegment` em
 * selectionHitTest.ts). A porta nasce a partir desse ponto projetado, nunca do
 * clique bruto — é isso que garante alinhamento perfeito por construção,
 * mesmo com um clique um pouco fora da linha.
 *
 * A janela da porta (metade de `doorLength` pra cada lado do ponto projetado)
 * é clampada pra caber dentro do segmento original: se a parede for mais
 * curta que `doorLength`, a porta ocupa a parede inteira (só 1 pedaço nasce,
 * nenhum "antes"/"depois"). Perto de uma ponta, só o pedaço do outro lado
 * sobra. No total nascem de 1 a 3 Wall novas, todas com o MESMO vetor unitário
 * (mesmo ângulo) da parede original — herdado por construção, nunca recalculado
 * como horizontal/vertical.
 *
 * Se a parede original estava vinculada a uma Sala (`regionId`/
 * `regionEdgeIndex`), TODOS os pedaços herdam o vínculo e a mesma aresta: uma
 * aresta pode ter vários pedaços colineares (`lib/roomLink.ts`). Assim mover,
 * redimensionar, duplicar e apagar a Sala levam a porta junto. Antes os
 * pedaços viravam paredes soltas e ficavam para trás ao mover a Sala.
 *
 * `kind` (F2) é o tipo estrutural da porta a nascer (`normal | double | gate`
 * — preferência de ferramenta `doorKind`, lida pelo store no momento do
 * clique). `doorLength` já vem pronto do chamador como
 * `DOOR_LENGTH_BY_KIND[kind]` (mapStore.ts) — esta função não conhece a
 * tabela, só usa o número que recebeu, mesma separação de responsabilidade
 * de `addWall`/`buildWallFromDraft` com `wallKind`.
 *
 * Parede inexistente ou de comprimento zero: devolve `map` pela mesma
 * referência (sem mudança).
 */
export function addDoorOnWall(map: MapData, wallId: string, point: { x: number; y: number }, doorLength: number, kind: DoorKind): MapData {
  const wall = map.walls.find((w) => w.id === wallId)
  if (!wall) return map
  if (wall.curva !== undefined) return porPortaNaCurva(map, wallId, point, doorLength, { open: false, locked: false, kind })
  const split = splitWallAround(wall, point, doorLength)
  if (split === null) return map

  // A distância da janela de perto (item 24) é da janela: fica nos pedaços do lado e não vai para a porta.
  const { janelaDePerto: _daJanela, ...trecho } = split.middle
  const door: Wall = { ...trecho, door: { open: false, locked: false, kind } }
  return replaceWallWithPieces(map, wallId, [split.before, door, split.after])
}

/** Os até 3 pedaços colineares em que uma parede se parte em volta de um trecho. */
interface WallSplit {
  /** Antes do trecho, ou `null` quando o trecho começa na ponta da parede. */
  before: Wall | null
  /** O trecho em si: vira porta em `addDoorOnWall`, some em `addOpeningOnWall`. */
  middle: Wall
  /** Depois do trecho, ou `null` quando o trecho termina na ponta da parede. */
  after: Wall | null
}

/**
 * Geometria compartilhada por `addDoorOnWall` e `addOpeningOnWall`: parte
 * `wall` num trecho de `length` px centrado no ponto do clique PROJETADO na
 * linha da parede. Todos os pedaços nascem com o mesmo vetor unitário da
 * original (herdado por construção, nunca recalculado como horizontal/
 * vertical) e com `door: null` — quem quiser porta sobrescreve o `middle`.
 *
 * `null` quando a parede tem comprimento zero (não dá para projetar nada
 * numa linha que não existe).
 */
function splitWallAround(wall: Wall, point: { x: number; y: number }, length: number): WallSplit | null {
  const dx = wall.x2 - wall.x1
  const dy = wall.y2 - wall.y1
  const total = Math.hypot(dx, dy)
  if (total === 0) return null

  const ux = dx / total
  const uy = dy / total

  // Parâmetro t (0..1) do ponto mais próximo do clique NA PRÓPRIA LINHA da
  // parede — mesma projeção escalar de distanceToSegment (selectionHitTest.ts).
  const t = Math.max(0, Math.min(1, ((point.x - wall.x1) * dx + (point.y - wall.y1) * dy) / (total * total)))
  const projectedDistance = t * total

  const half = length / 2
  const start = Math.max(0, projectedDistance - half)
  const end = Math.min(total, projectedDistance + half)

  const pieceAt = (fromDistance: number, toDistance: number): Wall => ({
    ...wall,
    id: crypto.randomUUID(),
    x1: wall.x1 + ux * fromDistance,
    y1: wall.y1 + uy * fromDistance,
    x2: wall.x1 + ux * toDistance,
    y2: wall.y1 + uy * toDistance,
    door: null,
  })

  return {
    before: start > 0 ? pieceAt(0, start) : null,
    middle: pieceAt(start, end),
    after: end < total ? pieceAt(end, total) : null,
  }
}

/** Troca a parede `wallId` pelos pedaços dados, descartando os ausentes. */
function replaceWallWithPieces(map: MapData, wallId: string, pieces: ReadonlyArray<Wall | null>): MapData {
  const kept = pieces.filter((piece): piece is Wall => piece !== null)
  return { ...map, walls: [...map.walls.filter((w) => w.id !== wallId), ...kept] }
}

/**
 * VÃO ABERTO — a abertura livre na parede: nem parede, nem porta. É o buraco
 * de corredor/arco por onde se entra e se sai sem nada no caminho.
 *
 * Parte a parede exatamente como `addDoorOnWall` (mesma projeção do clique,
 * mesmos pedaços colineares, mesmo vínculo `regionId`/`regionEdgeIndex`
 * herdado por todos eles) e simplesmente NÃO devolve o pedaço do meio: o vão
 * é AUSÊNCIA de parede naquele trecho, nunca uma entidade nova desenhada por
 * cima. É por isso que ele não precisa de campo novo no schema nem de linha
 * em renderer nenhum — onde não há `Wall`, nada é desenhado, nada bloqueia
 * movimento (`lib/collision.ts`) e nada corta a visão (`lib/visibility.ts`),
 * no editor e na tela do jogador pelo mesmo caminho.
 *
 * O trecho vizinho continua parede: abrir o vão num ponto NÃO fura a aresta
 * inteira da Sala. `types/map.ts` (`Wall.regionId`) já previa essa aresta com
 * buraco — "uma parede vinculada continua apagável individualmente, deixando
 * um buraco (aresta sem parede) nesse conjunto".
 *
 * Casos de borda, todos com comportamento definido:
 *  - clique perto de uma ponta: só sobra o pedaço do outro lado;
 *  - `openingLength` ≥ comprimento da parede: a parede inteira vira vão e
 *    desaparece (o lado todo ficou aberto);
 *  - clique num pedaço que JÁ é porta: a porta é substituída pelo vão — o
 *    mestre trocou o objeto pelo buraco;
 *  - parede inexistente ou de comprimento zero: devolve `map` pela mesma
 *    referência (sem mudança), igual a `addDoorOnWall`.
 */
export function addOpeningOnWall(map: MapData, wallId: string, point: { x: number; y: number }, openingLength: number): MapData {
  const wall = map.walls.find((w) => w.id === wallId)
  if (!wall) return map
  if (wall.curva !== undefined) return abrirVaoNaCurva(map, wallId, point, openingLength)
  const split = splitWallAround(wall, point, openingLength)
  if (split === null) return map

  return replaceWallWithPieces(map, wallId, [split.before, split.after])
}
