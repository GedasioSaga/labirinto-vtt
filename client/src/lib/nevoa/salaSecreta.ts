/**
 * SALA SECRETA, ZONA OCULTA E TETO: quais anéis o jogador não vê nem lembra, e quais Salas podem ser dadas a ele.
 * Saiu do recorte do jogador (`lib/fogFilter.ts`) sem mudar comportamento
 * (Fase 3 do plano de arrumação).
 */
import type { ConcealZone, MapData, Region, RegionPoint, Token } from '../../types/map'
import type { BoxedRing } from './caixas'
import { roomHasRoof } from '../roomOps'
import type { SalaSecreta } from './tiposDaVista'
import { pointInPolygonInclusive, pointOnPolygonBorder, subtreeIds } from '../roomNesting'

/** Zonas ocultas ativas (`?? []`: mapa montado fora do deserializeMap pode vir sem o campo). */
export function activeConcealZones(map: MapData): ConcealZone[] {
  return (map.concealZones ?? []).filter((z) => !z.revealed && z.points.length >= 3)
}

/**
 * Polígonos INTEIROS das zonas ocultas ativas — inclusive o pedaço que o
 * pincel revelou. É o que a memória respeita (`blocked`, "Revelar planta"): o
 * pincel mostra o corredor enquanto o jogador o vê, mas não vira explorado.
 */
export function activeConcealRings(map: MapData): RegionPoint[][] {
  return activeConcealZones(map).map((z) => z.points.map((p) => ({ x: p.x, y: p.y })))
}

/** Zona ativa pronta para o teste de ponto: anel com caixa e as células que o pincel revelou. */
export interface ActiveZone extends BoxedRing {
  unveiled: ReadonlySet<string>
}

/**
 * Área "Oculta para jogadores": TODA região secret, Sala ou região comum
 * (levantamento de 25/11/2026, Nº 7). A região comum marcada escondia só o
 * desenho, e as fichas, objetos, chão e luzes de dentro iam ao jogador; agora
 * segue o caminho da Sala secreta inteiro (some com o que tem dentro e abre
 * para quem entra ou já descobriu).
 */
export function secretRoomsOf(map: MapData): MapData['regions'] {
  return map.regions.filter((r) => r.secret === true)
}

/** Todo vértice com coordenada finita e polígono com área: sem isso não dá para decidir nada. */
export function isUsablePolygon(points: readonly RegionPoint[]): boolean {
  return points.length >= 3 && points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
}

/**
 * Sala com TETO DE CONSTRUÇÃO ligado (`RoomMeta.roof`). Ligado é do mapa; se o
 * teto está aberto ou fechado é por JOGADOR, e isso se decide em
 * `filterMapForPlayer` (token dele dentro do polígono).
 *
 * `regions` vem de fora (e não de `map.regions`) porque o recorte do jogador
 * respeita `hiddenLayers`: com a camada Salas escondida NENHUMA região sai, e
 * um teto ali viraria buraco — interior apagado e silhueta nenhuma no lugar.
 */
export function roofRoomsOf(regions: readonly Region[]): Region[] {
  return regions.filter((r) => roomHasRoof(r.room))
}

/**
 * Áreas que nunca viram exploradas para o jogador: zonas ocultas ativas, salas
 * secretas e salas com teto.
 *
 * O teto entra aqui inteiro (sem olhar token) porque esta função não é do
 * recorte por jogador — é o que "Revelar planta" respeita e o que decide se um
 * sinal pode ser repassado. Revelar a planta não pode ABRIR teto nenhum: o teto
 * abre andando para dentro, e só para quem andou.
 */
export function playerBlockedRings(map: MapData): RegionPoint[][] {
  return [
    ...playerHiddenRings(map),
    ...roofRoomsOf(map.regions).filter((r) => isUsablePolygon(r.points)).map((r) => r.points),
  ]
}

/**
 * O que a memória de um jogador não pode guardar, seja quem for: zonas ocultas
 * ativas — o mesmo `blocked` de `filterMapForPlayer`. O teto fica de fora de
 * propósito: ele é por jogador (abre para quem está dentro) e quem o apaga da
 * memória é o próprio snapshot (`roofs`). A sala secreta também (caça de
 * 12/11/2026, N3): a memória a lembra como o chão vazio que a visão mostrou, e
 * o recorte responde "não explorado" lá dentro enquanto ela está fechada.
 * Apagá-la aqui trazia de volta, a cada mesa retomada, o retângulo preto com o
 * formato dela.
 *
 * É o que a mesa retomada apaga da memória guardada antes de usá-la: o mestre
 * pode ter escondido, entre um dia e outro, algo que o jogador já tinha visto.
 */
export function memoryBlockedRings(map: MapData): RegionPoint[][] {
  return activeConcealRings(map)
}

/**
 * O veto das SOMAS à memória de um jogador (caça de 12/11/2026, N3): a planta
 * revelada (`markAll`), a memória da ficha que é olho dele, o "Dar o que o
 * grupo viu", o mapa de papel. Zonas ocultas ativas e salas com teto, como em
 * `playerBlockedRings`, e as salas secretas que já ABRIRAM para ele (uma ficha
 * `olhos` estritamente dentro, ou `descobertas`): o que vem de outra memória
 * ou da planta não pode lembrá-lo de um interior que ele nunca viu. A sala
 * secreta FECHADA não entra: lá a memória é chão vazio e o recorte responde
 * "não explorado" (sem ela o lugar virava um buraco preto com o formato dela).
 * O lugar da que abre é apagado pelo chamador no recorte em que ela abre.
 */
export function memoryVetoRings(map: MapData, olhos: readonly Token[], descobertas?: ReadonlySet<string>): RegionPoint[][] {
  return [
    ...activeConcealRings(map),
    ...roofRoomsOf(map.regions).filter((r) => isUsablePolygon(r.points)).map((r) => r.points),
    ...salasSecretasPara(map, olhos, descobertas).abertas.map((r) => r.points),
  ]
}

/**
 * As salas secretas deste mapa (já o do piso) para quem tem estes `olhos`:
 * ABERTAS (uma ficha estritamente dentro, em cima do muro ainda é fora, ou a
 * sala já `descobertas`) e FECHADAS (o resto). A mesma conta de
 * `filterMapForPlayer` (`openSecretIds`, `closedSecretRooms`).
 */
export function salasSecretasPara(
  map: MapData,
  olhos: readonly Token[],
  descobertas?: ReadonlySet<string>,
): { abertas: SalaSecreta[]; fechadas: SalaSecreta[] } {
  const abertas: SalaSecreta[] = []
  const fechadas: SalaSecreta[] = []
  for (const r of secretRoomsOf(map)) {
    const aberta = isUsablePolygon(r.points) && (descobertas?.has(r.id) === true || olhos.some((t) => strictlyInside(r.points, { x: t.x, y: t.y })))
    if (aberta) abertas.push({ id: r.id, points: r.points })
    else fechadas.push({ id: r.id, points: r.points })
  }
  return { abertas, fechadas }
}

/**
 * Áreas que o mestre ESCONDE do jogador: zonas ocultas ativas e salas
 * secretas. Sem o teto de propósito: sala com teto é lugar onde a ficha pode
 * entrar andando (é entrando que o teto abre), e quem decide para onde a ficha
 * vai (`lib/moveValidation.ts`) precisa tratá-la como o movimento normal trata.
 */
export function playerHiddenRings(map: MapData): RegionPoint[][] {
  return [...activeConcealRings(map), ...secretRoomsOf(map).map((r) => r.points)]
}

/**
 * MAPA DE PAPEL — as Salas que o mestre pode gravar na memória de um jogador.
 * Fica de fora tudo o que o recorte nunca entrega: Sala secreta ou oculta (e o
 * que está dentro dela, mesma regra de `filterMapForPlayer`), Sala com teto e o
 * que está sob ele (o interior do prédio só abre andando para dentro) e
 * polígono que não dá para julgar. Região comum não é Sala: não entra.
 */
export function giftableRoomsOf(map: MapData): Region[] {
  const barred = new Set(
    map.regions.filter((r) => r.secret || r.hidden || roomHasRoof(r.room)).flatMap((r) => [...subtreeIds(map.regions, r.id)]),
  )
  return map.regions.filter((r) => r.room !== undefined && !barred.has(r.id) && isUsablePolygon(r.points))
}

/** O marcador de "Oculta para jogadores" é do editor do mestre: a sala aberta sai sem ele. */
export function withoutSecretMark(region: Region): Region {
  if (region.secret !== true) return region
  const copy = { ...region }
  delete copy.secret
  return copy
}

/** Ponto estritamente dentro do polígono: em cima do muro conta como fora (mesma regra do teto). */
export function strictlyInside(points: readonly RegionPoint[], p: RegionPoint): boolean {
  return pointInPolygonInclusive(p, points) && !pointOnPolygonBorder(p, points)
}
