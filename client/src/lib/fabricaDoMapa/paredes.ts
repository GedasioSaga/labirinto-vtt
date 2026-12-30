/**
 * Paredes: pôr, tirar, mover e esticar a parede solta, e o que muda o jeito da
 * parede (tipo, espessura, traço, janela, grade, feitio, material, passagem e cor).
 *
 * Saiu de `lib/mapFactory.ts` (Fase 3 da arrumação, docs/planos/arrumacao-2026-12/PLANO.md)
 * sem mudar uma linha das funções. Quem chama continua importando de `mapFactory`,
 * que reexporta daqui.
 */
import type { MapData, Wall, FeitioDaParede, MaterialDaParede } from '../../types/map'
import { alturaLida } from '../../regras/sombra/leitura'
import { ehMaterialDaParede, materialDoCatalogo } from '../../texturas/paredes/catalogo'
import type { PontaQueCresce } from '../encostarParede'
import { canInteract } from '../itemTransform'
import { lerJanelaDePerto } from '../luzViva'
import { EDGE_PIECE_EPSILON } from './portas'
import { moveRegion } from './salas'

export function addWall(map: MapData, wall: Wall): MapData {
  return { ...map, walls: [...map.walls, wall] }
}

export function removeWall(map: MapData, wallId: string): MapData {
  return { ...map, walls: map.walls.filter((w) => w.id !== wallId) }
}

export function updateWallPoint(map: MapData, wallId: string, endpoint: 0 | 1, x: number, y: number): MapData {
  const wall = map.walls.find((w) => w.id === wallId)
  if (!wall || wall.regionId !== undefined) return map

  return {
    ...map,
    walls: map.walls.map((w) =>
      w.id === wallId ? (endpoint === 0 ? { ...w, x1: x, y1: y } : { ...w, x2: x, y2: y }) : w,
    ),
  }
}

/** As pontas que crescem até a vizinha (`lib/encostarParede.ts`), numa passada só pelo mapa. Sem nenhuma, o MESMO mapa. */
export function comPontasMovidas(map: MapData, pontas: readonly PontaQueCresce[]): MapData {
  if (pontas.length === 0) return map
  const porParede = new Map<string, PontaQueCresce[]>()
  for (const p of pontas) porParede.set(p.id, [...(porParede.get(p.id) ?? []), p])
  return {
    ...map,
    walls: map.walls.map((w) => {
      const dela = w.regionId === undefined ? porParede.get(w.id) : undefined
      if (dela === undefined) return w
      return dela.reduce<Wall>((atual, { ponta, ate }) => (ponta === 0 ? { ...atual, x1: ate.x, y1: ate.y } : { ...atual, x2: ate.x, y2: ate.y }), w)
    }),
  }
}

/** Mover a parede de uma Sala move a Sala inteira. Sala com o cadeado não anda pela parede: o MESMO mapa. */
export function moveWall(map: MapData, wallId: string, dx: number, dy: number): MapData {
  const wall = map.walls.find((w) => w.id === wallId)
  if (!wall) return map
  if (wall.regionId !== undefined) {
    const sala = map.regions.find((r) => r.id === wall.regionId)
    return sala !== undefined && !canInteract(sala) ? map : moveRegion(map, wall.regionId, dx, dy)
  }

  return {
    ...map,
    walls: map.walls.map((w) =>
      w.id === wallId ? { ...w, x1: w.x1 + dx, y1: w.y1 + dy, x2: w.x2 + dx, y2: w.y2 + dy } : w,
    ),
  }
}

/**
 * Quem recebe a cor, a espessura, o tipo e a ponta. A parede lisa: só ela. A PORTA: a parede em volta dela, os pedaços da
 * mesma parede (27/12/2026) — a folha da porta não os mostra (só a espessura, quando passa da dela), e a ficha se chama "Parede em volta".
 */
function idsDoAjuste(walls: readonly Wall[], wallId: string): ReadonlySet<string> {
  const alvo = walls.find((w) => w.id === wallId)
  return alvo === undefined || alvo.door === null ? new Set([wallId]) : pedacosDaMesmaParede(walls, alvo)
}

function comOAjuste(walls: readonly Wall[], wallId: string, mudar: (w: Wall) => Wall): Wall[] {
  const ids = idsDoAjuste(walls, wallId)
  return walls.map((w) => (ids.has(w.id) ? mudar(w) : w))
}

/** A porta tem parede encostada na mesma reta? Solta (num vão entre desenhos), a "Parede em volta" não tem o que mudar. */
export function portaTemParedeEmVolta(walls: readonly Wall[], porta: Wall): boolean {
  return pedacosDaMesmaParede(walls, porta).size > 1
}

export function setWallKindForWall(map: MapData, wallId: string, wallKind: Wall['wallKind']): MapData {
  return {
    ...map,
    walls: comOAjuste(map.walls, wallId, (w) => ({ ...w, wallKind })),
  }
}

/** Espelho exato de `setWallKindForWall`, para `Wall.thickness` (Fase 6,
 *  pedido "poligono finos ou medios ou gordos" aplicado a Parede). */
export function setWallThicknessForWall(map: MapData, wallId: string, thickness: Wall['thickness']): MapData {
  return {
    ...map,
    walls: comOAjuste(map.walls, wallId, (w) => ({ ...w, thickness })),
  }
}

/** Espelho exato de `setWallKindForWall`, para `Wall.lineStyle` (Fase 6,
 *  pedido "ponta reta ou redonda"). */
export function setWallLineStyleForWall(map: MapData, wallId: string, lineStyle: Wall['lineStyle']): MapData {
  return {
    ...map,
    walls: comOAjuste(map.walls, wallId, (w) => ({ ...w, lineStyle })),
  }
}

/**
 * Liga/desliga 'Janela' (`Wall.janela`): a visão atravessa, a ficha não. Só em
 * parede sem porta — porta tem as regras dela, e a janela nela seria ignorada.
 * Desligar TIRA o campo: a parede volta idêntica à comum, sem `janela: false`
 * sobrando no arquivo.
 */
export function setWallJanela(map: MapData, wallId: string, janela: boolean): MapData {
  const target = map.walls.find((w) => w.id === wallId)
  if (target === undefined || target.door !== null || (target.janela === true) === janela) return map
  return {
    ...map,
    walls: map.walls.map((w) => {
      if (w.id !== wallId) return w
      if (janela) return { ...w, janela: true }
      const { janela: _janela, janelaDePerto: _dePerto, ...comum } = w
      return comum
    }),
  }
}

/**
 * GRADE DE PRISÃO (`Wall.grade`, Meio-Termo, MT10): a janela desenhada como
 * barras. Só numa parede `janela` sem porta (a regra da MT9: fora disso o
 * campo nem atravessa o arquivo nem o recorte). Ligar grava `true`; desligar
 * TIRA o campo. Parede comum, porta, id inexistente ou o mesmo valor devolvem
 * o MESMO `map` (sem entrada inútil no histórico).
 */
export function definirGrade(map: MapData, wallId: string, ligada: boolean): MapData {
  const alvo = map.walls.find((w) => w.id === wallId)
  if (alvo === undefined || alvo.door !== null || alvo.janela !== true || (alvo.grade === true) === ligada) return map
  return {
    ...map,
    walls: map.walls.map((w) => {
      if (w.id !== wallId) return w
      if (ligada) return { ...w, grade: true }
      const { grade: _grade, ...semGrade } = w
      return semGrade
    }),
  }
}

/** JANELA SÓ DE PERTO (`Wall.janelaDePerto`, 22/12/2026): até quantas casas ela mostra o outro lado; `undefined` = de qualquer distância. */
export function definirJanelaDePerto(map: MapData, wallId: string, casas: number | undefined): MapData {
  const alvo = map.walls.find((w) => w.id === wallId)
  const lidas = lerJanelaDePerto(casas)
  if (alvo === undefined || alvo.door !== null || alvo.janela !== true || alvo.janelaDePerto === lidas) return map
  return {
    ...map,
    walls: map.walls.map((w) => {
      if (w.id !== wallId) return w
      const { janelaDePerto: _antes, ...semLimite } = w
      return lidas === undefined ? semLimite : { ...semLimite, janelaDePerto: lidas }
    }),
  }
}

/** ALTURA DA SOMBRA da parede (`Wall.alturaDaSombra`, 22/12/2026), em todos os pedaços da mesma parede; `null` = a do tipo. Travada não muda. */
export function comAlturaDaParede(map: MapData, wallId: string, altura: number | null): MapData {
  const alvo = map.walls.find((w) => w.id === wallId)
  if (alvo === undefined || alvo.locked === true) return map
  const { alturaDaSombra: lida } = alturaLida(altura)
  const ids = pedacosDaMesmaParede(map.walls, alvo)
  const muda = (w: Wall): boolean => ids.has(w.id) && w.alturaDaSombra !== lida
  if (!map.walls.some(muda)) return map
  return {
    ...map,
    walls: map.walls.map((w) => {
      if (!muda(w)) return w
      const { alturaDaSombra: _antes, ...semAltura } = w
      return lida === undefined ? semAltura : { ...semAltura, alturaDaSombra: lida }
    }),
  }
}

/** As pontas de `a` e de `b` se tocam (qualquer ponta com qualquer ponta). */
function pontasSeTocam(a: Wall, b: Wall): boolean {
  const perto = (x1: number, y1: number, x2: number, y2: number) => Math.abs(x1 - x2) < EDGE_PIECE_EPSILON && Math.abs(y1 - y2) < EDGE_PIECE_EPSILON
  return perto(a.x1, a.y1, b.x1, b.y1) || perto(a.x1, a.y1, b.x2, b.y2) || perto(a.x2, a.y2, b.x1, b.y1) || perto(a.x2, a.y2, b.x2, b.y2)
}

/** As duas pontas de `b` estão na reta de `a`. */
function naMesmaReta(a: Wall, b: Wall): boolean {
  const dx = a.x2 - a.x1
  const dy = a.y2 - a.y1
  const comprimento = Math.hypot(dx, dy)
  if (comprimento === 0) return false
  const distancia = (x: number, y: number) => Math.abs((x - a.x1) * dy - (y - a.y1) * dx) / comprimento
  return distancia(b.x1, b.y1) < EDGE_PIECE_EPSILON && distancia(b.x2, b.y2) < EDGE_PIECE_EPSILON
}

/**
 * Os pedaços da MESMA parede partida por porta (`addDoorOnWall` parte em antes,
 * porta e depois): a parede e, de pedaço em pedaço, quem encosta nela na mesma
 * reta com uma porta no par. Duas paredes comuns que só se encostam não entram:
 * a escolha é por parede. Parede presa a um desenho fica de fora (é do desenho).
 */
function pedacosDaMesmaParede(walls: readonly Wall[], alvo: Wall): Set<string> {
  const ids = new Set([alvo.id])
  const fila = [alvo]
  for (let i = 0; i < fila.length; i += 1) {
    const w = fila[i]
    for (const outra of walls) {
      if (ids.has(outra.id) || outra.desenhoId !== undefined) continue
      if (w.door === null && outra.door === null) continue
      if (!pontasSeTocam(w, outra) || !naMesmaReta(w, outra)) continue
      ids.add(outra.id)
      fila.push(outra)
    }
  }
  return ids
}

/**
 * FEITIO DA PAREDE (`Wall.feitio`, Desenhado, pedido de 29/10/2026): Pedra
 * (o campo sai) ou Linha (grava `'linha'`). Vale para a parede e para os
 * pedaços dela partidos por porta, para a porta numa parede de linha ser a
 * porta de hoje sem o mestre trocar pedaço por pedaço. Id inexistente ou nada
 * a mudar devolvem o MESMO `map` (sem entrada inútil no histórico).
 */
export function definirFeitioDaParede(map: MapData, wallId: string, feitio: FeitioDaParede): MapData {
  const alvo = map.walls.find((w) => w.id === wallId)
  if (alvo === undefined) return map
  const emLinha = feitio === 'linha'
  const ids = pedacosDaMesmaParede(map.walls, alvo)
  const muda = (w: Wall) => ids.has(w.id) && (w.feitio === 'linha') !== emLinha
  if (!map.walls.some(muda)) return map
  return {
    ...map,
    walls: map.walls.map((w) => {
      if (!muda(w)) return w
      if (emLinha) return { ...w, feitio: 'linha' }
      const { feitio: _feitio, ...dePedra } = w
      return dePedra
    }),
  }
}

/**
 * PAREDE COM TEXTURA (`Wall.material`, pedido de 07/11/2026): o material grava o
 * campo; `null` (Só linhas) o tira. Vale para a parede e para os pedaços dela
 * partidos por porta, como o feitio: a porta numa parede de castelo não deixa um
 * pedaço de linha. Id inexistente ou nada a mudar devolvem o MESMO `map` (sem
 * entrada inútil no histórico).
 */
export function definirMaterialDaParede(map: MapData, wallId: string, material: MaterialDaParede | null): MapData {
  const alvo = map.walls.find((w) => w.id === wallId)
  if (alvo === undefined) return map
  const ids = pedacosDaMesmaParede(map.walls, alvo)
  const muda = (w: Wall) => ids.has(w.id) && (w.material ?? null) !== material
  if (!map.walls.some(muda)) return map
  return {
    ...map,
    walls: map.walls.map((w) => {
      if (!muda(w)) return w
      if (material !== null) return { ...w, material }
      const { material: _material, ...soLinhas } = w
      return soLinhas
    }),
  }
}

/**
 * "Deixa passar" / "Deixa ver" de uma parede (pedido de 07/10/2026): a parede
 * continua desenhada, mas o passo (`blocksMove`) ou a visão (`blocksLight`)
 * atravessa. Mesmo valor = o mesmo mapa, sem entrada inútil no histórico.
 */
export function setWallPassagem(map: MapData, wallId: string, patch: { blocksMove?: boolean; blocksLight?: boolean }): MapData {
  const target = map.walls.find((w) => w.id === wallId)
  if (target === undefined) return map
  const blocksMove = patch.blocksMove ?? target.blocksMove
  const blocksLight = patch.blocksLight ?? target.blocksLight
  if (blocksMove === target.blocksMove && blocksLight === target.blocksLight) return map
  return { ...map, walls: map.walls.map((w) => (w.id === wallId ? { ...w, blocksMove, blocksLight } : w)) }
}

/** A parede com textura que leva uma faixa pintada (`texturas/paredes/catalogo.ts`): nela, a cor da parede é a da faixa. */
const temFaixa = (w: Wall): boolean => ehMaterialDaParede(w.material) && materialDoCatalogo(w.material).faixa !== undefined

/** As outras paredes que podem ser do mesmo muro: do mesmo material e do mesmo piso. */
const doMesmoMuro = (a: Wall, b: Wall): boolean => a.id !== b.id && a.material === b.material && (a.piso ?? 0) === (b.piso ?? 0)

/**
 * Há a quem levar a cor da faixa? É a pergunta que a ficha faz a CADA redesenho, então para na 1ª vizinha, e na parede sem faixa nem procura:
 * o muro inteiro (`paredesLigadas`) só é percorrido no clique.
 */
export const temParedeLigada = (walls: readonly Wall[], parede: Wall): boolean => temFaixa(parede) && walls.some((outra) => doMesmoMuro(parede, outra) && pontasSeTocam(parede, outra))

/**
 * As paredes LIGADAS a esta (30/12/2026): do mesmo piso e do mesmo material, de ponta em ponta, o muro inteiro. É a quem "Usar nas paredes
 * ligadas" leva a cor da faixa.
 */
function paredesLigadas(walls: readonly Wall[], alvo: Wall): ReadonlySet<string> {
  const fila = [alvo]
  let soltas = walls.filter((w) => doMesmoMuro(alvo, w))
  for (let i = 0; i < fila.length; i += 1) {
    const ficam: Wall[] = []
    for (const outra of soltas) (pontasSeTocam(fila[i], outra) ? fila : ficam).push(outra)
    soltas = ficam
  }
  return new Set(fila.map((w) => w.id))
}

/** Cor da parede (`#rrggbb`); `null` volta à cor padrão e tira o campo. Na parede com faixa ela é a da faixa, e `noMuroInteiro` a leva às ligadas. */
export function setWallColor(map: MapData, wallId: string, color: string | null, noMuroInteiro = false): MapData {
  const alvo = map.walls.find((w) => w.id === wallId)
  if (alvo === undefined) return map
  const ids = !temFaixa(alvo) ? idsDoAjuste(map.walls, wallId) : noMuroInteiro ? paredesLigadas(map.walls, alvo) : pedacosDaMesmaParede(map.walls, alvo)
  const muda = (w: Wall): boolean => ids.has(w.id) && (w.color ?? null) !== color
  if (!map.walls.some(muda)) return map
  return {
    ...map,
    walls: map.walls.map((w) => {
      if (!muda(w)) return w
      if (color !== null) return { ...w, color }
      const { color: _color, ...padrao } = w
      return padrao
    }),
  }
}
