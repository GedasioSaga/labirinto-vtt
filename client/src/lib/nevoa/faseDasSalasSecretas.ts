import { isUsablePolygon, secretRoomsOf, strictlyInside } from './salaSecreta'
import type { MapData, Region, RegionPoint, Token } from '../../types/map'
import { ancestorsOf, subtreeIds } from '../roomNesting'
import { boxRings, inAnyRing } from './caixas'
import { type RadiusRoom, roomVisionRadiusAt, roomVisionRadiusOf } from './raioDaSala'
import { signedArea } from '../floorContour'
import { visionRadiusAt } from '../hazards'
import type { faseDasCamadasEDosOlhos } from './faseDasCamadasEDosOlhos'
import type { PlayerOnlyView } from './tiposDaVista'
import { contornoAntesDaZona } from './salasForaDaZona'
import { veMaisLonge } from '../../regras/relevo/altura'
import { comOVoo, fichasNoCasco } from '../../regras/veiculo/noAr'
import { amostrasDoCorpo, temCorpo } from '../../regras/veiculo/corpo'
import { cavernasSemASecreta } from './cavernaEscondida'
import { contextoDeCamadas } from '../camadas/consulta'
import { alturasSemASecreta } from './relevoEscondido'

const NINGUEM_NO_AR: ReadonlySet<string> = new Set()

/**
 * SALAS SECRETAS: quais abrem para este jogador (ficha dentro ou já descoberta), quais seguem fechadas com as sub-salas, e o raio de visão de cada ficha.
 *
 * Fase de `recorteDoGrupo` (`lib/fogFilter.ts`): roda no mesmo ponto e na
 * mesma ordem de antes, recebe o que as fases anteriores calcularam e devolve
 * o que as próximas usam. Saiu do fogFilter sem mudar comportamento (Fase 3).
 */
export function faseDasSalasSecretas(ctx: {
  cegas: ReturnType<typeof faseDasCamadasEDosOlhos>['cegas']
  discoveredSecretRooms: PlayerOnlyView['discoveredSecretRooms']
  limitesDaVisao: ReturnType<typeof faseDasCamadasEDosOlhos>['limitesDaVisao']
  map: MapData
  noite: boolean
  olhoDeCima: boolean
  /** Quem está no ar não está na sala que passa embaixo. Ausente = ninguém. */
  noAr?: ReadonlySet<string>
  /** O mapa que diz quem vai no casco do que voa: pousado, ele está em cima da sala, e não dentro dela. Ausente = o `map`. */
  mapaDaCena?: MapData
  ownTokens: ReturnType<typeof faseDasCamadasEDosOlhos>['ownTokens']
  radiusByToken: ReturnType<typeof faseDasCamadasEDosOlhos>['radiusByToken']
}) {
  const { cegas, discoveredSecretRooms, limitesDaVisao, map, mapaDaCena = map, noAr = NINGUEM_NO_AR, noite, olhoDeCima, ownTokens, radiusByToken } = ctx


  // Sala "Oculta para jogadores" leva junto as paredes dela e o que está dentro dela.
  const allSecretRooms = secretRoomsOf(map)
  /**
   * DENTRO DA SALA SECRETA — a sala abre PARA ESTE JOGADOR quando uma ficha
   * dele está estritamente dentro (em cima do muro ainda é fora: na dúvida,
   * fecha) ou quando ele já a descobriu (`discoveredSecretRooms`). Aberta, ela é
   * uma Sala comum para ele: paredes, portas, nome, chão e pinos NÃO secretos.
   * Geometria indecidível nunca abre. Os outros jogadores continuam sem ela.
   */
  const noCasco = allSecretRooms.length === 0 ? noAr : fichasNoCasco(mapaDaCena)
  const occupiedSecretIds = allSecretRooms
    .filter((r) => !olhoDeCima && isUsablePolygon(r.points) && ownTokens.some((t) => !noCasco.has(t.id) && strictlyInside(r.points, { x: t.x, y: t.y })))
    .map((r) => r.id)
  const openSecretIds = new Set([
    ...occupiedSecretIds,
    ...allSecretRooms.filter((r) => discoveredSecretRooms?.has(r.id) === true && isUsablePolygon(r.points)).map((r) => r.id),
  ])
  const secretRooms = allSecretRooms.filter((r) => !openSecretIds.has(r.id))
  /** Secreta e ainda FECHADA para este jogador. */
  const isClosedSecret = (r: Region): boolean => r.secret === true && !openSecretIds.has(r.id)
  // Sub-sala de sala secreta ou oculta some junto, com as paredes dela. O nome
  // oculto da sala de fora NÃO passa para a de dentro. Sala secreta aberta para
  // o jogador leva junto as sub-salas comuns; sub-sala secreta continua fechada.
  const hiddenByAncestorIds = new Set(
    map.regions.filter((r) => r.parentId !== undefined && ancestorsOf(map.regions, r.id).some((a) => isClosedSecret(a) || a.hidden)).map((r) => r.id),
  )
  /** A sala secreta FECHADA e as salas dentro dela (por `parentId`). */
  const closedSecretSubtreeIds = new Set(secretRooms.flatMap((r) => [...subtreeIds(map.regions, r.id)]))
  const secretRoomIds = new Set([...closedSecretSubtreeIds, ...hiddenByAncestorIds])
  // Aberta dentro de uma sala que continua fechada (sub-sala de secreta) não conta: segue sumida.
  const occupiedSecretRooms = occupiedSecretIds.filter((id) => !secretRoomIds.has(id))
  const secretRoomRings = boxRings(secretRooms.map((r) => r.points))
  const inSecretRoom = (point: RegionPoint): boolean => secretRoomRings.length > 0 && inAnyRing(secretRoomRings, point)
  /** Quem não está no lugar que fica embaixo: quem está no ar e, em cima do que ela ainda não achou, também quem está no casco pousado. */
  const pousados = secretRoomRings.length === 0 ? [] : map.tokens.filter((t) => noCasco.has(t.id) && !noAr.has(t.id) && (inSecretRoom(t) || (temCorpo(t) && amostrasDoCorpo(t, map.grid).some(inSecretRoom))))
  const emCima: ReadonlySet<string> = pousados.length === 0 ? noAr : new Set([...noAr, ...pousados.map((t) => t.id)])
  // Sala do jogador = toda região que não some por ser secreta ou oculta. Não
  // passa por `hiddenLayers`: com a camada Salas escondida a Biblioteca não sai,
  // mas a parede dela continua saindo — e o vão também saía.
  const playerRegions = map.regions.filter((r) => !r.hidden && !isClosedSecret(r) && !secretRoomIds.has(r.id) && isUsablePolygon(r.points))
  // RAIO DE VISÃO DA SALA: só Sala que o jogador pode conhecer (`playerRegions`)
  // — secreta ou oculta não muda o raio, senão a visão denunciaria a sala.
  // TERRENO ALTO: quem olha de outro piso não está na Sala que fica embaixo (ou em cima) dela.
  const radiusRooms: RadiusRoom[] = (olhoDeCima ? [] : playerRegions).flatMap((r) => {
    const radius = roomVisionRadiusOf(r)
    return radius === null ? [] : [{ points: contornoAntesDaZona(r), radius, area: Math.abs(signedArea(contornoAntesDaZona(r))) }]
  })
  // Raio de cada ficha: o do dono (`radiusByToken`; `ownTokens` só tem id que
  // está lá, o 0 nunca é usado), trocado pelo da Sala mais de dentro com "Raio
  // de visão aqui" (`roomVisionRadiusAt`) e, por cima, a ZONA DE PERIGO: dentro
  // da fumaça o raio cai para o teto dela (`visionRadiusAt`, nunca aumenta).
  // CEGUEIRA: o raio NORMAL (o do dono ou o da Sala) é até onde a ficha cega sente;
  // ela vê a metade dele, e a fumaça ainda corta por cima.
  // LIMITE DA VISÃO: a Sala com raio próprio não aumenta a visão de quem uma condição cegou.
  // NO AR ela não está em Sala nenhuma: o raio é o dela, e a fumaça de baixo não o corta.
  const raioNormalDe = (token: Token): number => (noAr.has(token.id) ? (radiusByToken.get(token.id) ?? 0) : roomVisionRadiusAt({ x: token.x, y: token.y }, radiusRooms, radiusByToken.get(token.id) ?? 0))
  // O que a sala secreta fechada ergueu ou encheu de fumaça, e o que o rio secreto cavou, não muda até onde ela vê: nem do alto, nem do
  // casco pousado, nem de quem passa perto. O rio secreto existe também em mapa sem sala secreta nenhuma.
  let semSecretas: MapData | null = secretRooms.length === 0 && map.alturas === undefined ? map : null
  const semAsSecretas = (): MapData =>
    (semSecretas ??= {
      ...map,
      ...(secretRooms.length === 0 ? {} : { regions: map.regions.filter((r) => !secretRoomIds.has(r.id)) }),
      ...(map.alturas === undefined ? {} : { alturas: alturasSemASecreta(map, secretRooms, contextoDeCamadas(map).jogadorVe('chao')), cavernas: cavernasSemASecreta(map, secretRooms) }),
    })
  const radiusOf = (token: Token): number => {
    const normal = raioNormalDe(token)
    // DO ALTO SE VÊ MAIS LONGE (29/12/2026): só de dia, a céu aberto e de olhos bons. A Sala com raio próprio já disse o dela, e o olho de outro piso não está neste chão.
    const doAlto = olhoDeCima || noite || cegas.has(token.id) || normal !== radiusByToken.get(token.id) ? 0 : veMaisLonge(semAsSecretas(), comOVoo(map, token))
    const comACondicao = Math.min(cegas.has(token.id) ? normal / 2 : normal + doAlto, limitesDaVisao.get(token.id) ?? Number.POSITIVE_INFINITY)
    return olhoDeCima || noAr.has(token.id) ? comACondicao : visionRadiusAt(emCima.has(token.id) ? semAsSecretas() : map, { x: token.x, y: token.y }, comACondicao)
  }
  return { allSecretRooms, openSecretIds, secretRooms, isClosedSecret, hiddenByAncestorIds, closedSecretSubtreeIds, secretRoomIds, occupiedSecretRooms, secretRoomRings, inSecretRoom, emCima, playerRegions, radiusRooms, raioNormalDe, radiusOf }
}
