import { decodeExploration, type Exploration, forgetBlocked, mergeExploration, mergeExplored, resizeExploration } from '../../lib/exploration'
import { memoryVetoRings, playerEyeTokens, salasSecretasPara } from '../../lib/fogFilter'
import { esquecerACasaInteira } from '../../lib/nevoa/memoriaDaCasaDividida'
import { mapaDoPiso } from '../../lib/pisos'
import { MAX_CENAS_DO_GRUPO, type SavedGroupFog, type SavedSeatExploration } from '../../lib/savedTable'
import { type AlvoDaNevoa, type EscopoDaNevoa, faltouNaCena, type ResultadoDoReinicio } from '../../regras/nevoaDoGrupo'
import type { MapData, RegionPoint, TokenContract } from '../../types/map'
import type { HostSession, HostSessionOptions } from '../contratoDaSessao'
import { blankExploration, dimsOf, forgetSceneMemories, type MemoryDims, type PlayerMemory, type SceneMemory, sceneMemoryId, worldSizeOf } from '../memoriaNoHost'
import { encodeExplorationKept, type ViewInputs } from '../telaEnviadaNoHost'
import { type HostMapSource, type HostScene, type HostWorld, toWorld } from './mundoDaSessao'
import type { PlayerRecord } from './registrosDaSessao'
import { normalizeName } from './utilidadesDaSessao'

/**
 * A NÉVOA DO GRUPO (22/12/2026, item 25; `regras/nevoaDoGrupo.ts`): o que o grupo abriu enquanto alguém faltou, entregue a
 * quem volta, e o reinício da névoa.
 *
 * O grupo é a soma do que cada um VIU (`PlayerMemory.seen`), por cena e piso. Nunca o `exp`: ele tem o "Revelar planta", que
 * é presente do mestre a uma pessoa só. Quem entra tem separada uma CÓPIA das cenas que mudaram sem ele, e cada cópia
 * entra na memória dele na primeira vez em que ele vê aquela cena, pelo mesmo veto do "Dar o que o grupo viu".
 */
export interface ContextoDaNevoaDoGrupo {
  readonly options: Pick<HostSessionOptions, 'getNevoaDoGrupo' | 'restoreNevoaDoGrupo'>
  readonly now: () => number
  readonly players: Map<string, PlayerRecord>
  readonly ownership: Record<string, string[]>
  readonly memories: Map<string, Map<string, PlayerMemory>>
  readonly tokenMemories: Map<string, Map<string, SceneMemory>>
  readonly pendingExploration: Map<string, SavedSeatExploration>
  readonly claimedSeats: Map<string, { readonly seat: { readonly name: string }; exploration: SavedSeatExploration | undefined }>
  readonly lastViews: Map<string, ViewInputs>
  readonly telaDaMesaEnviada: Map<string, string>
  readonly loansFor: (playerId: string) => Map<string, TokenContract>
  readonly pisoOf: (playerId: string, map: MapData) => number
  readonly floorMapOf: (playerId: string, map: MapData) => MapData
  readonly sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  readonly forgetSentView: (playerId: string) => void
  readonly dropPlanGrants: (playerId: string, sceneId: string | null) => void
}

export interface NevoaDoGrupoNaSessao {
  /** Entrou (não é troca de aparelho): separa as cenas que o grupo abriu na ausência. `saiuEm` null = primeira vez nesta sala. */
  entrou: (playerId: string, nome: string, saiuEm: number | null) => void
  /** Antes do recorte: soma, uma vez por cena e piso, o que estava separado, se o mestre deixa. */
  entregarNoRecorte: (playerId: string, map: MapData, memory: PlayerMemory) => void
  readonly metodosDaNevoaDoGrupo: Pick<HostSession, 'reiniciarNevoa' | 'savedGroupFog' | 'entregarNevoaDoGrupo'>
}

/** O que o grupo abriu num piso de uma cena. */
interface CenaDoGrupo {
  readonly piso: number
  readonly dims: MemoryDims
  readonly exp: Exploration
  /** As salas secretas que ainda eram secretas: a visão passou por cima delas como chão, e quem as viu por dentro não conta. */
  readonly secretas: ReadonlyMap<string, RegionPoint[]>
  readonly mexidaEm: number
}

/** A chave de uma cena do grupo. A do arquivo tem de sair igual sem o mapa na mão: por isso não é a `sceneMemoryId`. */
const chaveDaCena = (mapId: string, piso: number): string => `${mapId}|${piso}`

/** O que espera por um jogador, por cena e piso. */
interface Separadas {
  readonly cenas: Map<string, CenaDoGrupo>
  /** Entrou com o nome de quem está fora ("Ana (2)"): confirmada a volta, o que esperava por ela é da Ana. */
  readonly voltaDe: string | null
}

interface Saida {
  readonly name: string
  readonly em: number
  /** Cenas separadas que ela ainda não viu: faltam mesmo que ninguém mais mexa nelas. */
  readonly pendentes: readonly string[]
}

const copiaDoExplorado = (exp: Exploration): Exploration => ({ ...exp, bits: exp.bits.slice(), rings: [...exp.rings] })

/** O explorado no tamanho que o mapa tem agora (o mesmo objeto, se já é o dele). Outra grade é outro mapa: `null`. */
function noTamanho(exp: Exploration, de: MemoryDims, para: MemoryDims): Exploration | null {
  if (de.grid !== para.grid) return null
  return de.width === para.width && de.height === para.height ? exp : resizeExploration(exp, worldSizeOf(para))
}

/** O lugar das salas de `antes` que já não estão em `fechadas`: o polígono de então e, se a sala ainda existe, o de agora. */
function lugaresQueAbriram(antes: ReadonlyMap<string, RegionPoint[]> | undefined, fechadas: ReadonlySet<string>, map: MapData): RegionPoint[][] {
  if (antes === undefined) return []
  return [...antes].flatMap(([id, points]) => {
    if (fechadas.has(id)) return []
    const agora = map.regions.find((r) => r.id === id)?.points
    return agora === undefined ? [points] : [points, agora]
  })
}

function cenasGravadas(grupo: SavedGroupFog | undefined): Map<string, CenaDoGrupo> {
  const cenas = new Map<string, CenaDoGrupo>()
  for (const { mapId, piso, width, height, grid, explored, mexidaEm, secretas } of grupo?.cenas ?? []) {
    const dims: MemoryDims = { id: mapId, width, height, grid }
    const exp = decodeExploration(explored)
    const vazio = blankExploration(dims)
    // Fio torto, ou de outro tamanho que o do mapa gravado: leria células erradas.
    if (exp === null || exp.cell !== vazio.cell || exp.cols !== vazio.cols || exp.rows !== vazio.rows) continue
    cenas.set(chaveDaCena(mapId, piso), { piso, dims, exp, mexidaEm, secretas: new Map((secretas ?? []).map((sala) => [sala.id, sala.points])) })
  }
  return cenas
}

export function criarNevoaDoGrupoNaSessao(ctx: ContextoDaNevoaDoGrupo): NevoaDoGrupoNaSessao {
  const {
    options, now, players, ownership, memories, tokenMemories, pendingExploration, claimedSeats, lastViews, telaDaMesaEnviada,
    loansFor, pisoOf, floorMapOf, sceneFor, forgetSentView, dropPlanGrants,
  } = ctx

  const cenas = cenasGravadas(options.restoreNevoaDoGrupo)
  /** Por nome: é só o que a mesa gravada sabe de quem ainda não voltou. */
  const saidas = new Map<string, Saida>(
    (options.restoreNevoaDoGrupo?.saidas ?? []).map(({ name, em, pendentes }) => [normalizeName(name), { name, em, pendentes: pendentes ?? [] }]),
  )
  const separados = new Map<string, Separadas>()
  /** As cenas recortadas desde o último recolher, com a hora: só nelas alguém pode ter visto algo novo. */
  const recortadas = new Map<string, { map: MapData; piso: number; em: number }>()

  const nomeDe = (p: PlayerRecord): string => claimedSeats.get(p.playerId)?.seat.name ?? p.conta?.nome ?? p.name

  /** Soma ao grupo o que cada um viu numa cena. A cena só conta como mexida quando abriu célula nova. */
  const recolherCena = (id: string, map: MapData, piso: number, em: number): void => {
    const memoryId = sceneMemoryId(map, piso)
    const dims = dimsOf(map)
    const chao = mapaDoPiso(map, piso)
    const secretas = new Map(salasSecretasPara(chao, []).fechadas.map((sala) => [sala.id, sala.points]))
    const fechadas = new Set(secretas.keys())
    const antes = cenas.get(id)
    const exp = (antes === undefined ? null : noTamanho(antes.exp, antes.dims, dims)) ?? blankExploration(dims)
    // A sala que deixou de ser secreta era chão para quem passou ao lado: o lugar dela sai antes de somar quem a viu de verdade.
    if (antes !== undefined) forgetBlocked(exp, lugaresQueAbriram(antes.secretas, fechadas, chao))
    const bitsAntes = exp.bits.slice()
    for (const byScene of memories.values()) {
      const memory = byScene.get(memoryId)
      const visto = memory === undefined ? null : noTamanho(memory.seen, memory.dims, dims)
      if (memory !== undefined && visto !== null) mergeExploration(exp, visto, lugaresQueAbriram(memory.secretasFechadas, fechadas, chao))
    }
    const abriu = exp.bits.some((byte, i) => byte !== bitsAntes[i])
    if (antes === undefined && !abriu) return
    cenas.set(id, { piso, dims, exp, secretas, mexidaEm: abriu || antes === undefined ? em : antes.mexidaEm })
  }

  /** Só quando alguém entra e quando a mesa é gravada: por recorte, custaria a cada passo. */
  const recolher = (): void => {
    for (const [id, { map, piso, em }] of recortadas) recolherCena(id, map, piso, em)
    recortadas.clear()
    if (cenas.size <= MAX_CENAS_DO_GRUPO) return
    const maisVelhas = [...cenas].sort(([, a], [, b]) => a.mexidaEm - b.mexidaEm).slice(0, cenas.size - MAX_CENAS_DO_GRUPO)
    for (const [id] of maisVelhas) cenas.delete(id)
  }

  /** O que espera por este jogador. "Ana (2)" confirmada como Ana já não está na sala: o que esperava por ela passa a ele. */
  const separadasDe = (playerId: string): Map<string, CenaDoGrupo> | undefined => {
    for (const [id, { cenas: dela, voltaDe }] of separados) {
      if (voltaDe !== playerId || players.has(id)) continue
      separados.delete(id)
      separados.set(playerId, { cenas: new Map([...(separados.get(playerId)?.cenas ?? []), ...dela]), voltaDe: null })
    }
    return separados.get(playerId)?.cenas
  }

  const entrou = (playerId: string, nome: string, saiuEm: number | null): void => {
    recolher()
    for (const [id, { voltaDe }] of separados) {
      if (id !== playerId && !players.has(id) && (voltaDe === null || !players.has(voltaDe))) separados.delete(id)
    }
    // Primeira vez nesta sala: quem já está nela com o mesmo nome diz de quem é a saída gravada. Em jogo, é outra pessoa.
    const chave = normalizeName(nome)
    const xara = saiuEm !== null ? undefined : [...players.values()].find((p) => p.playerId !== playerId && normalizeName(nomeDe(p)) === chave)
    const gravada = saiuEm !== null || xara !== undefined ? undefined : saidas.get(chave)
    const desde = saiuEm ?? xara?.disconnectedAt ?? gravada?.em ?? null
    const pendentes = new Set(gravada?.pendentes)
    // O que ela ainda não viu desde a volta de antes continua esperando.
    const dela = new Map(separadasDe(playerId))
    for (const [id, cena] of cenas) {
      if (pendentes.has(id) || faltouNaCena(desde, cena.mexidaEm, now())) dela.set(id, { ...cena, exp: copiaDoExplorado(cena.exp) })
    }
    if (dela.size > 0) separados.set(playerId, { cenas: dela, voltaDe: xara !== undefined && xara.clientId === null ? xara.playerId : null })
  }

  const entregarNoRecorte = (playerId: string, map: MapData, memory: PlayerMemory): void => {
    const piso = pisoOf(playerId, map)
    const id = chaveDaCena(map.id, piso)
    recortadas.set(id, { map, piso, em: now() })
    if (options.getNevoaDoGrupo?.()?.quemFaltouRecebe !== true) return
    const separadas = separadasDe(playerId)
    const cena = separadas?.get(id)
    if (separadas === undefined || cena === undefined) return
    separadas.delete(id)
    const exp = noTamanho(cena.exp, cena.dims, memory.dims)
    if (exp === null) return
    // O grupo viu a casa antes de ela ser dividida: a lembrança dela inteira não passa a quem chega.
    esquecerACasaInteira(exp, map.regions, piso)
    const chao = floorMapOf(playerId, map)
    const olhos = playerEyeTokens(chao, playerId, ownership, loansFor(playerId))
    const fechadas = new Set(salasSecretasPara(chao, olhos, memory.secretRooms).fechadas.map((sala) => sala.id))
    mergeExplored(memory.exp, exp, [...memoryVetoRings(chao, olhos, memory.secretRooms), ...lugaresQueAbriram(cena.secretas, fechadas, chao)])
    // O que veio de fora ainda não passou pelo limite do chão deste mapa: o recorte confere de novo.
    memory.chaoLimitava = undefined
  }

  /** A tela dele sai inteira de novo no próximo envio. */
  const refazerTela = (playerId: string): void => {
    lastViews.delete(playerId)
    forgetSentView(playerId)
  }

  /** Tira de `porCena` as cenas do mapa (todos os pisos); `mapId` null = todas. */
  const esquecerCenas = (porCena: Map<string, unknown> | undefined, mapId: string | null): void => {
    if (porCena === undefined) return
    if (mapId === null) porCena.clear()
    else forgetSceneMemories(porCena, mapId)
  }

  /** O mesmo nas cenas do grupo, e nas separadas de alguém. */
  const esquecerDoGrupo = (doGrupo: Map<string, CenaDoGrupo> | undefined, mapId: string | null): void => {
    for (const [id, cena] of doGrupo ?? []) {
      if (mapId === null || cena.dims.id === mapId) doGrupo?.delete(id)
    }
  }

  const semAsCenas = (seat: SavedSeatExploration, mapId: string | null): SavedSeatExploration => ({
    name: seat.name,
    scenes: mapId === null ? [] : seat.scenes.filter((scene) => scene.mapId !== mapId),
  })

  const reiniciarDe = (playerId: string, mapId: string | null, sceneId: string | null): void => {
    esquecerCenas(memories.get(playerId), mapId)
    esquecerDoGrupo(separadasDe(playerId), mapId)
    // O assento retomado guarda a memória de ontem para o "não é ela": desfeito, ela voltaria inteira.
    const assento = claimedSeats.get(playerId)
    if (assento?.exploration !== undefined) assento.exploration = semAsCenas(assento.exploration, mapId)
    for (const tokenId of ownership[playerId] ?? []) esquecerCenas(tokenMemories.get(tokenId), mapId)
    // Mapa solto não tem plano por cena para tirar; "todas as cenas" tira de todas.
    if (mapId === null || sceneId !== null) dropPlanGrants(playerId, mapId === null ? null : sceneId)
    refazerTela(playerId)
  }

  const reiniciarNevoa = (alvo: AlvoDaNevoa, escopo: EscopoDaNevoa, source: HostMapSource): ResultadoDoReinicio => {
    const world = toWorld(source)
    if (alvo !== 'todos') {
      const scene = players.has(alvo.playerId) ? sceneFor(alvo.playerId, world) : null
      const mapId = escopo === 'tudo' ? null : scene?.map.id
      // Já saiu da sala, ou não está em cena nenhuma.
      if (!players.has(alvo.playerId) || mapId === undefined) return { jogadores: 0, plantaConhecida: false }
      reiniciarDe(alvo.playerId, mapId, scene?.sceneId ?? null)
      return { jogadores: 1, plantaConhecida: scene?.planKnownByAll === true }
    }
    const { map, sceneId, planKnownByAll } = world.open
    const mapId = escopo === 'tudo' ? null : map.id
    for (const playerId of players.keys()) reiniciarDe(playerId, mapId, sceneId)
    // As fichas sem dono lembram o que viram com quem as segurou: dadas de novo, devolveriam a névoa aberta.
    for (const byScene of tokenMemories.values()) esquecerCenas(byScene, mapId)
    let guardados = 0
    for (const [chave, seat] of pendingExploration) {
      const resto = semAsCenas(seat, mapId)
      if (resto.scenes.length === seat.scenes.length) continue
      guardados += 1
      pendingExploration.set(chave, resto)
    }
    esquecerDoGrupo(cenas, mapId)
    telaDaMesaEnviada.clear()
    return { jogadores: players.size + guardados, plantaConhecida: planKnownByAll === true }
  }

  const savedGroupFog = (): SavedGroupFog | undefined => {
    recolher()
    for (const p of players.values()) {
      const pendentes = [...(separadasDe(p.playerId)?.keys() ?? [])].filter((id) => cenas.has(id))
      saidas.set(normalizeName(nomeDe(p)), { name: nomeDe(p), em: p.disconnectedAt ?? now(), pendentes })
    }
    if (cenas.size === 0) return undefined
    return {
      cenas: [...cenas.values()].map(({ piso, dims, exp, secretas, mexidaEm }) => ({
        mapId: dims.id,
        piso,
        width: dims.width,
        height: dims.height,
        grid: dims.grid,
        explored: encodeExplorationKept(exp),
        mexidaEm,
        ...(secretas.size === 0 ? {} : { secretas: [...secretas].map(([id, points]) => ({ id, points })) }),
      })),
      saidas: [...saidas.values()].map(({ name, em, pendentes }) => ({ name, em, ...(pendentes.length === 0 ? {} : { pendentes: [...pendentes] }) })),
    }
  }

  return {
    entrou,
    entregarNoRecorte,
    metodosDaNevoaDoGrupo: {
      reiniciarNevoa,
      savedGroupFog,
      entregarNevoaDoGrupo: () => {
        for (const playerId of players.keys()) {
          if ((separadasDe(playerId)?.size ?? 0) > 0) refazerTela(playerId)
        }
      },
    },
  }
}
