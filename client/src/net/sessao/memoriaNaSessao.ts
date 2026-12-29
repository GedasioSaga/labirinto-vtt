import { type FloorPiece, type MapData, type RegionPoint, type DoorState, type TokenContract } from '../../types/map'
import { type PlayerMemory, sceneMemoryId, dimsOf, memoryKey, worldSizeOf, blankExploration, mapIdOfMemory, type SceneMemory, touchScene, inheritMemory, rememberDoor, aneisDoChao, gravarSemOSegredo, type VistaSemOSegredo } from '../memoriaNoHost'
import { resizeExploration, forgetBlocked, type Exploration, forgetOutsideFloor } from '../../lib/exploration'
import { emptyPlanMemory, type PlayerMapView, playerEyeTokens, memoryVetoRings, zonaAbertaA } from '../../lib/fogFilter'
import { type HostWorld, allScenes, sceneKey, type HostScene } from './mundoDaSessao'
import { MAX_SCENE_MEMORIES_PER_PLAYER, MAX_SCENE_MEMORIES_PER_TOKEN } from './limitesDaSessao'
import { foraDoChaoLivre } from '../../lib/offFloor'
import { sameExploration } from '../telaEnviadaNoHost'
import { esquecerACasaInteira } from '../../lib/nevoa/memoriaDaCasaDividida'

// MEMÓRIA NA SESSÃO: o que cada jogador lembra de cada cena (achar, criar, dar de presente),
// a memória de cada ficha, o que se esquece ao trocar de chão ou quando a sala abre, e a
// herança das fichas que ele segura. Saiu de hostSession.ts (Fase 3).

export interface ContextoDaMemoria {
  ownership: Record<string, string[]>
  memories: Map<string, Map<string, PlayerMemory>>
  tokenMemories: Map<string, Map<string, SceneMemory>>
  placeCounters: Map<string, number>
  secretReveals: ReadonlyMap<string, ReadonlySet<string>>
  loansFor: (playerId: string) => Map<string, TokenContract>
  pisoOf: (playerId: string, map: MapData) => number
  tokenPisoOf: (tokenId: string, map: MapData) => number
  floorMapOf: (playerId: string, map: MapData) => MapData
  ownsTokenIn: (playerId: string, scene: HostScene) => boolean
  levarPlanta: (de: PlayerMemory, para: PlayerMemory) => void
}

export function criarMemoriaNaSessao(ctx: ContextoDaMemoria) {
  const {
    ownership, memories, tokenMemories, placeCounters, secretReveals, loansFor, pisoOf, tokenPisoOf, floorMapOf, ownsTokenIn, levarPlanta,
  } = ctx

  const existingMemory = (playerId: string, map: MapData, piso: number = pisoOf(playerId, map)): PlayerMemory | undefined => {
    const byScene = memories.get(playerId)
    // PISOS: cada piso da cena tem a sua memória (`sceneMemoryId`); o térreo usa a chave de sempre.
    // `piso` ausente = o piso em que o jogador está; a TV pede o piso DELA.
    const memoryId = sceneMemoryId(map, piso)
    const stored = byScene?.get(memoryId)
    if (byScene === undefined || stored === undefined) return undefined
    const dims = dimsOf(map)
    const key = memoryKey(dims)
    let memory = stored
    if (stored.key !== key) {
      if (stored.dims.grid !== map.grid) return undefined
      // `dims` do mapa de agora: é com elas que a mesa grava e confere o fio na retomada.
      // A visão da planta velha não vale na nova: o próximo snapshot manda a de agora.
      // O que ele VIU (`seen`) cresce junto: do tamanho antigo, "Dar o que o grupo viu" e a névoa do grupo não o somariam.
      const noTamanhoDeAgora = (exp: Exploration): Exploration => resizeExploration(exp, worldSizeOf(dims))
      memory = { ...stored, key, dims, exp: noTamanhoDeAgora(stored.exp), seen: noTamanhoDeAgora(stored.seen), vision: [] }
      if (stored.deCima !== undefined) {
        const { exp, telhados, noFio } = stored.deCima
        memory.deCima = { ...stored.deCima, exp: noTamanhoDeAgora(exp), telhados: noTamanhoDeAgora(telhados), noFio: noTamanhoDeAgora(noFio) }
      }
      byScene.set(memoryId, memory)
      // A planta lembrada também: sem ela o próximo recorte mostraria a de agora, com o que o mestre mudou longe dele.
      levarPlanta(stored, memory)
    }
    // Memória da mesa retomada: o que o mestre escondeu desde a gravação (zona
    // oculta, sala secreta fechada) NÃO sai dela. Ele viu chão ali, e o buraco
    // preto com o formato do lugar contaria onde está o segredo (N3 e 0.6.39);
    // quem não manda nada de lá de dentro é o recorte. A sala secreta aberta no
    // primeiro recorte é apagada lá (`esquecerSalasQueAbriram`).
    // A casa que a planta dividiu depois de ele a lembrar inteira: o explorado e o que ele viu começam de novo lá dentro.
    // Sai aqui, antes de qualquer leitura. A cena revelada a ele volta a ser marcada no recorte.
    if (esquecerACasaInteira(memory.exp, map.regions, piso)) memory.planMarked = false
    esquecerACasaInteira(memory.seen, map.regions, piso)
    return memory
  }

  const nextPlaceId =(playerId: string): string => {
    const n = (placeCounters.get(playerId) ?? 0) + 1
    placeCounters.set(playerId, n)
    return `l${n}`
  }

  /** LUGARES: os ids das memórias que o jogador ainda tem, da usada há mais tempo à de agora. */
  const rememberedPlaces = (playerId: string): string[] => [...(memories.get(playerId)?.values() ?? [])].map((memory) => memory.place)

  /** Memória vazia deste mapa, para `playerId`: memória nova é lugar novo (`nextPlaceId`). */
  const blankMemory = (playerId: string, map: MapData): PlayerMemory => {
    return {
      ...emptySceneMemory(map),
      seen: blankExploration(dimsOf(map)),
      planMarked: false,
      marcas: new Set(),
      pinosBarrados: new Set(),
      vision: [],
      party: [],
      covered: [],
      seenRooms: new Set(),
      place: nextPlaceId(playerId),
      plan: emptyPlanMemory(),
      sentExplored: null,
      tokens: [],
      secretRooms: new Set(),
    }
  }

  /**
   * Memória do jogador para este mapa. Cada cena tem a sua: ir à Cripta e
   * voltar ao Salão devolve o Salão como ele o deixou. Mapa novo (ou mesmo id
   * com outra grade) começa do zero; acima de `MAX_SCENE_MEMORIES_PER_PLAYER`
   * cenas, a usada há mais tempo é esquecida — menos a cena onde o jogador
   * tem ficha em `world`, que nunca sai (é para lá que ele volta).
   */
  const memoryFor = (playerId: string, map: MapData, world: HostWorld): PlayerMemory => {
    let byScene = memories.get(playerId)
    if (byScene === undefined) {
      byScene = new Map()
      memories.set(playerId, byScene)
    }
    const memory = existingMemory(playerId, map) ?? blankMemory(playerId, map)
    // Apagar e regravar põe a cena no fim da ordem: é a mais recente agora.
    const memoryId = sceneMemoryId(map, pisoOf(playerId, map))
    byScene.delete(memoryId)
    byScene.set(memoryId, memory)
    if (byScene.size <= MAX_SCENE_MEMORIES_PER_PLAYER) return memory
    const withOwnToken = new Set(allScenes(world).filter((scene) => ownsTokenIn(playerId, scene)).map(sceneKey))
    for (const oldest of byScene.keys()) {
      if (byScene.size <= MAX_SCENE_MEMORIES_PER_PLAYER) break
      // PISOS: a memória de outro piso da cena onde ele tem ficha também fica (é a mesma cena).
      if (oldest === memoryId || withOwnToken.has(mapIdOfMemory(oldest))) continue
      byScene.delete(oldest)
    }
    return memory
  }

  /**
   * MAPA DE PAPEL: a memória onde o presente é gravado, SEM mexer na ordem de
   * uso. A que ele já tem fica onde está (ganhar um mapa não é visitar a cena).
   * Cena nova entra como a MENOS recente — é a primeira a sair quando ele andar
   * por uma cena a mais — e nunca despeja outra: com a memória no teto, `null`.
   */
  const giftMemoryFor = (playerId: string, map: MapData): PlayerMemory | null => {
    // PISOS: o presente vai à memória do térreo — a mesma chave (`map.id`) que a memória nova ganha abaixo.
    const found = existingMemory(playerId, map, 0)
    if (found !== undefined) return found
    const byScene = memories.get(playerId) ?? new Map<string, PlayerMemory>()
    // Memória do mesmo id com outra grade (mapa redimensionado) já não vale: é trocada, não soma.
    const others = [...byScene].filter(([mapId]) => mapId !== map.id)
    if (others.length >= MAX_SCENE_MEMORIES_PER_PLAYER) return null
    const memory = blankMemory(playerId, map)
    memories.set(playerId, new Map([[map.id, memory], ...others]))
    return memory
  }

  /** Memória vazia de um mapa. Sem nada lembrado, já nasce conferida (`esquecerForaDoChao`): o que chegar depois entra conferido. */
  const emptySceneMemory = (map: MapData): SceneMemory => {
    const dims = dimsOf(map)
    return { key: memoryKey(dims), dims, exp: blankExploration(dims), doors: new Map(), doorSeen: new Map(), chaoLimitava: !foraDoChaoLivre(map) }
  }

  /**
   * MEMÓRIA POR FICHA: o que a ficha já lembra deste mapa, sem criar. Como a
   * do jogador (`existingMemory`): o mapa redimensionado com a MESMA grade leva
   * o explorado junto; outra grade é outro mapa.
   */
  const existingTokenMemory = (tokenId: string, map: MapData): SceneMemory | undefined => {
    const byScene = tokenMemories.get(tokenId)
    // PISOS: a ficha lembra o piso em que está (`sceneMemoryId`).
    const piso = tokenPisoOf(tokenId, map)
    const memoryId = sceneMemoryId(map, piso)
    const stored = byScene?.get(memoryId)
    if (byScene === undefined || stored === undefined) return undefined
    const dims = dimsOf(map)
    const key = memoryKey(dims)
    // A casa dividida depois de a ficha a lembrar inteira: como na memória do jogador (`existingMemory`).
    esquecerACasaInteira(stored.exp, map.regions, piso)
    if (stored.key === key) return stored
    if (stored.dims.grid !== map.grid) return undefined
    const memory: SceneMemory = { ...stored, key, dims, exp: resizeExploration(stored.exp, worldSizeOf(dims)) }
    byScene.set(memoryId, memory)
    return memory
  }

  /** MEMÓRIA POR FICHA: a memória da ficha neste mapa, criada vazia se preciso, como a mais recente. */
  const tokenMemoryFor = (tokenId: string, map: MapData): SceneMemory => {
    let byScene = tokenMemories.get(tokenId)
    if (byScene === undefined) {
      byScene = new Map()
      tokenMemories.set(tokenId, byScene)
    }
    const memory = existingTokenMemory(tokenId, map) ?? emptySceneMemory(map)
    touchScene(byScene, sceneMemoryId(map, tokenPisoOf(tokenId, map)), memory, MAX_SCENE_MEMORIES_PER_TOKEN)
    return memory
  }

  /**
   * FORA DO CHÃO voltou a BLOQUEADO (caça de 12/11/2026, N6): em "Livre" o
   * jogador via e lembrava além da borda do Chão; de volta a "Bloqueado", lá
   * fora é preto sempre, e a lembrança cinza de antes não pode sobrar até um
   * "Esquecer tudo". Na primeira conferência depois da troca (e na de uma
   * memória nova ou retomada), apaga o que está fora do Chão que limita
   * (`forgetOutsideFloor`) no explorado e, na do jogador, também no que ele
   * viu (`seen`, o que "Dar o que o grupo viu" repassa). Só apaga, nunca marca.
   * Cena sem peça de Chão: nenhum anel, nada muda. `floorMap` é o piso dele.
   *
   * `chaoDele` é o Chão da visão DELE, contado pelo próprio recorte (`PlayerMapView.chaoDaVisao`): a sala secreta, a da
   * zona oculta, a da camada escondida e a água secreta contam como Chão para o mestre, e contadas aqui a lembrança
   * sobrava no formato delas (26/12/2026). Só é pedido quando há o que esquecer.
   */
  const esquecerForaDoChao = (memory: SceneMemory, floorMap: MapData, chaoDele: () => FloorPiece[], seen?: Exploration): void => {
    const limita = !foraDoChaoLivre(floorMap)
    const lembra = (exp: Exploration): boolean => exp.rings.length > 0 || exp.bits.some((b) => b !== 0)
    if (limita && memory.chaoLimitava !== true && (lembra(memory.exp) || (seen !== undefined && lembra(seen)))) {
      const aneis = aneisDoChao(chaoDele())
      if (aneis.length > 0) {
        forgetOutsideFloor(memory.exp, aneis)
        if (seen !== undefined) forgetOutsideFloor(seen, aneis)
      }
    }
    memory.chaoLimitava = limita
  }

  /**
   * SALA SECRETA QUE ABRE (caça de 12/11/2026, N3, passo 4). Fechada, a sala é
   * chão vazio na memória dele: a visão passou por cima e marcou. Quando ela
   * deixa de estar fechada para ele (a ficha entrou, o mestre desmarcou
   * "secreta" ou apagou a sala), esse "chão lembrado" viraria a lembrança de
   * um interior que ele nunca viu. Então o lugar dela (o polígono do último
   * recorte em que estava fechada e, se mudou, o de agora) sai do explorado
   * dele, com a régua estrita de `forgetBlocked`: o interior nasce PRETO.
   *
   * O que ele viu (`seen`) e a memória das fichas NÃO perdem o lugar da que ele descobriu (27/12/2026): os dois passam a
   * outra pessoa, para quem ela segue fechada, e o buraco teria o formato dela. Lá só sai a que deixou de ser secreta
   * (`gravarSemOSegredo`).
   *
   * Sem recorte antes (memória nova ou da mesa retomada), toda sala que está
   * aberta agora conta como recém-aberta. Devolve se o explorado mudou: o
   * recorte que já o leu tem de ser refeito.
   */
  const esquecerSalasQueAbriram = (map: MapData, memory: Pick<PlayerMemory, 'exp' | 'secretasFechadas'>, cut: PlayerMapView): boolean => {
    const antes = memory.secretasFechadas
    const lugares: RegionPoint[][] = []
    if (antes === undefined) {
      for (const sala of cut.openSecretRooms) lugares.push(sala.points)
    } else {
      const fechadasAgora = new Set(cut.closedSecretRooms.map((sala) => sala.id))
      for (const [id, points] of antes) {
        if (fechadasAgora.has(id)) continue
        lugares.push(points)
        const agora = map.regions.find((r) => r.id === id)?.points
        if (agora !== undefined && agora !== points) lugares.push(agora)
      }
    }
    if (lugares.length === 0) return false
    const bitsAntes = memory.exp.bits.slice()
    const aneisAntes = [...memory.exp.rings]
    forgetBlocked(memory.exp, lugares)
    return !sameExploration(memory.exp, bitsAntes, aneisAntes)
  }

  /**
   * MEMÓRIA POR FICHA — antes do recorte, o jogador soma à memória dele o que
   * cada ficha que é OLHO dele neste mapa já viu. Ajudante sem visão, ficha
   * escondida e ficha de outra cena não entram. Célula que hoje é área
   * proibida (sala secreta que já abriu, teto) não passa.
   */
  const inheritFromTokens = (playerId: string, map: MapData, memory: PlayerMemory, chaoDele: () => FloorPiece[]): void => {
    let forbidden: RegionPoint[][] | null = null
    // PISOS: só a ficha que está no piso que o jogador vê — a do outro piso lembra OUTRO piso.
    const floorMap = floorMapOf(playerId, map)
    const olhos = playerEyeTokens(floorMap, playerId, ownership, loansFor(playerId))
    for (const t of olhos) {
      const source = existingTokenMemory(t.id, map)
      if (source === undefined) continue
      // FORA DO CHÃO (N6): a ficha que viu lá fora em "Livre" não devolve isso ao jogador em "Bloqueado".
      esquecerForaDoChao(source, floorMap, chaoDele)
      // Ela descobriu uma secreta aqui: a ficha que ela mesma gravou lembra o que se vê com a sala fechada, atrás das
      // paredes dela, e o que a ficha viu com ela já está no explorado.
      if (source.gravadaPor === playerId && memory.secretRooms.size > 0) continue
      // SALA SECRETA (N3): a fechada passa (é chão vazio na memória); a que já abriu para ele, não.
      forbidden ??= memoryVetoRings(floorMap, olhos, memory.secretRooms, zonaAbertaA(playerId, secretReveals))
      inheritMemory(memory, source, forbidden)
    }
  }

  /**
   * MEMÓRIA POR FICHA — depois do recorte, cada ficha que é olho do jogador
   * grava o anel DELA (nunca o das outras fichas do mesmo dono) com as mesmas
   * regras da memória do jogador: nada em área proibida, nada dentro de teto
   * fechado. `vista` é a de quem não descobriu sala secreta nenhuma (`VistaSemOSegredo`): a ficha muda de mão.
   */
  const recordTokenMemories = (playerId: string, map: MapData, olhos: PlayerMapView['eyes'], vista: VistaSemOSegredo, doorsById: ReadonlyMap<string, DoorState>, seq: number): void => {
    for (const tokenId of new Set(olhos.map((olho) => olho.tokenId))) {
      const memory = tokenMemoryFor(tokenId, map)
      memory.gravadaPor = playerId
      gravarSemOSegredo(memory, memory.exp, map, vista, vista.eyes.filter((olho) => olho.tokenId === tokenId).map((olho) => olho.vision))
    }
    for (const eye of vista.eyes) {
      const memory = tokenMemoryFor(eye.tokenId, map)
      for (const doorId of eye.doorIds) {
        const door = doorsById.get(doorId)
        if (door !== undefined) rememberDoor(memory, doorId, door, seq)
      }
    }
  }

  return {
    existingMemory, rememberedPlaces, memoryFor, esquecerForaDoChao, esquecerSalasQueAbriram, inheritFromTokens,
    recordTokenMemories, nextPlaceId, giftMemoryFor,
  }
}
