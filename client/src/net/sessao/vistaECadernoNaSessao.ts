import type { LeitorDoPreludio } from '../../regras/reveladoNoPino'
import { type HostScene, type HostWorld, allScenes, sceneKey } from './mundoDaSessao'
import { type OwnTokenElsewhere, filterMapForPlayer, ownTokensInView, fichasNaCamadaDoJogador, sceneNameForPlayer, type PlayerMapView, roomClueForPlayer, type PlayerClueContent, type FloorMemoryView } from '../../lib/fogFilter'
import { esperaDoMundo, type ViewInputs, type TelaMontada, type TelaSemRev, sameViewInputs } from '../telaEnviadaNoHost'
import { type HostMessage, type ClueEntry, type NoteEntry, NOTEBOOK_MAX_NOTES, type FloorsWire, type FloorMemoryWire } from '../protocol'
import { type PecaDeColecao, progressoDasColecoes, guardarPeca, type ColecoesDoJogador } from '../../lib/colecao'
import { CLUEBOOK_MAX_CLUES } from '../../lib/clues'
import { type Outbound, type PlayerStatus } from './tiposDosPedidos'
import { sameBuilding, sortFloorLabels } from '../../lib/buildingFloors'
import { encodeExploration } from '../../lib/exploration'
import { type PlayerMemory } from '../memoriaNoHost'
import { type MapData, type Pin, type TokenContract } from '../../types/map'
import { type PendingTravel } from './registrosDaSessao'
import { type TipoDeAura } from '../../lib/auras'
import { type FormasVisiveis } from '../../lib/mudarFicha'
import { type PastilhasDasFichas } from '../../lib/condicoes/pastilhas'
import { quemPisaNoChao } from '../../regras/ferrovia/naCena'

// VISTA E CADERNO NA SESSÃO: a cena e a vista de cada jogador e o caderno dele.
// Em que cena o jogador está (sceneFor, tellScene), a vista que sai (viewFor, floorsFor),
// o caderno (notas, pistas, peças da coleção, cartas não lidas), a cena pausada e a
// planta revelada. Saiu do closure de hostSession.ts (Fase 3).

export interface ContextoDaVistaECaderno {
  /** PRELÚDIO: o que esta jogadora pode ler (`preludioNaSessao.ts`). */
  leitorPara: (playerId: string) => LeitorDoPreludio | undefined
  ownership: Record<string, string[]>
  currentScene: Map<string, string>
  existingMemory: (playerId: string, map: MapData, piso?: number) => PlayerMemory | undefined
  tokenRadiusIn: (playerId: string, map: MapData) => ((tokenId: string) => number)
  pinAudiences: Map<string, Set<string>>
  loansFor: (playerId: string) => Map<string, TokenContract>
  radiusFor: (playerId: string, map?: MapData) => number
  lerViewEpoch: () => number
  formasDoMapa: (map: MapData, world: HostWorld) => FormasVisiveis | undefined
  pastilhasDoMapa: (map: MapData, world: HostWorld) => PastilhasDasFichas | undefined
  aurasDoMapa: (map: MapData, world: HostWorld) => ReadonlyMap<string, TipoDeAura> | undefined
  /** GENTE DE FUNDO (R0.2a, `net/vidaNoHost.ts`): a gente que o recorte dele acompanha (`ViewInputs.gente`). */
  genteQueSegue: (playerId: string, scene: HostScene) => ViewInputs['gente']
  /** R0.3 (`net/vidaNoHost.ts`): os cones e os avisos que o recorte dele acompanha. */
  avisosQueSeguem: (playerId: string, scene: HostScene) => Pick<ViewInputs, 'conesDaVida' | 'avisosDaVida' | 'furtiva' | 'rastros'>
  ocupadasPorOutros: (playerId: string, world: HostWorld) => Set<string>
  lastViews: Map<string, ViewInputs>
  toldScene: Map<string, string>
  noteSceneOf: Map<string, string | null>
  seenPins: Map<string, { mapId: string; pins: Pin[]; caladas: ReadonlySet<string> }>
  telaDoJogador: Map<string, MapData>
  snapshotFor: (playerId: string, map: MapData, world: HostWorld, sceneName: string | undefined, andares: FloorsWire | undefined, elsewhere: OwnTokenElsewhere[]) => { messages: [TelaSemRev, ...HostMessage[]]; settled: boolean }
  pendingTravels: Map<string, PendingTravel>
  enteredRooms: Map<string, Map<string, Set<string>>>
  cluebooks: Map<string, { source: string; entry: ClueEntry; peca: PecaDeColecao | null }[]>
  randomId: () => string
  now: () => number
  memories: Map<string, Map<string, PlayerMemory>>
  colecoesByPlayer: Map<string, ColecoesDoJogador>
  unseenLetters: Map<string, Set<string>>
  statusOf: (playerId: string) => PlayerStatus
  notebooks: Map<string, NoteEntry[]>
  lastNoteByScene: Map<string, NoteEntry>
  pausedScenes: Set<string>
  pausedSent: Map<string, boolean>
  pendingNotes: Map<string, NoteEntry>
  planGrants: Map<string, Set<string>>
  vistaDoAndar: (playerId: string, map: MapData, memory: PlayerMemory) => FloorMemoryView
}

export function criarVistaECadernoNaSessao(ctx: ContextoDaVistaECaderno) {
  const {
    ownership, currentScene, existingMemory, tokenRadiusIn, pinAudiences, loansFor, radiusFor, lerViewEpoch, formasDoMapa,
    pastilhasDoMapa, aurasDoMapa, ocupadasPorOutros, lastViews, toldScene, noteSceneOf, seenPins, telaDoJogador, snapshotFor,
    pendingTravels, enteredRooms, cluebooks, randomId, now, memories, colecoesByPlayer, unseenLetters, statusOf, notebooks,
    lastNoteByScene, pausedScenes, pausedSent, pendingNotes, planGrants, vistaDoAndar, genteQueSegue,
    avisosQueSeguem, leitorPara,
  } = ctx

  const ownsTokenIn = (playerId: string, scene: HostScene): boolean => {
    const owned = ownership[playerId] ?? []
    return owned.length > 0 && scene.map.tokens.some((t) => owned.includes(t.id))
  }

  /**
   * A cena deste jogador: a que tem o token dele. Com token em mais de uma,
   * fica na última em que ele foi visto. No mapa solto, sem token, a cena
   * aberta — o que todo jogador sempre viu.
   *
   * `null` = COM AVENTURA, o jogador não tem token em cena nenhuma (o mestre
   * apagou a ficha dele, ou ela está numa cena que não abriu). Ele NÃO cai na
   * cena do editor: seria entregar a ele um lugar onde ele não está (nome,
   * planta, a memória dele de lá, o laser do mestre). Quem chama trata como
   * espera — o mesmo "Aguardando o mestre" do lobby.
   */
  const sceneFor = (playerId: string, world: HostWorld): HostScene | null => {
    if (world.semMapa === true) return null
    const scenes = allScenes(world)
    const last = currentScene.get(playerId)
    const stay = last === undefined ? undefined : scenes.find((scene) => sceneKey(scene) === last && ownsTokenIn(playerId, scene))
    if (stay !== undefined) return stay
    const found = scenes.find((scene) => ownsTokenIn(playerId, scene))
    if (found === undefined) return world.open.sceneId === null ? world.open : null
    currentScene.set(playerId, sceneKey(found))
    return found
  }

  /**
   * MINHAS FICHAS EM OUTRAS CENAS: as fichas do jogador nas cenas que ele NÃO
   * está vendo (`here`), cada uma lida do recorte que ELE receberia de lá
   * (`ownTokensInView`): ficha escondida pelo mestre não entra, e a Sala só vem
   * com o nome que a névoa, a zona oculta e o mestre deixam. A memória daquela
   * cena é só lida — nada aqui marca explorado nem muda a ordem das memórias.
   */
  const elsewhereFor = (playerId: string, world: HostWorld, here: HostScene): OwnTokenElsewhere[] => {
    const owned = ownership[playerId] ?? []
    return allScenes(world).flatMap((scene) => {
      if (sceneKey(scene) === sceneKey(here) || !ownsTokenIn(playerId, scene)) return []
      const memory = existingMemory(playerId, scene.map)
      // Luz L3: o raio do período DAQUELA cena (`tokenRadiusIn`), como o snapshot de lá.
      const view = filterMapForPlayer(scene.map, playerId, ownership, tokenRadiusIn(playerId, scene.map), memory?.exp, memory?.doors, pinAudiences, undefined, loansFor(playerId), undefined, undefined, memory?.secretRooms)
      return ownTokensInView(view, owned, quemPisaNoChao(scene.map, owned))
    })
  }

  /** Com o que o recorte do jogador na cena `here` seria feito agora (ver `ViewInputs`). */
  const viewInputsFor = (playerId: string, world: HostWorld, here: HostScene): ViewInputs => ({
    map: here.map,
    // Mesmas cenas, na mesma ordem, de `elsewhereFor`.
    elsewhere: allScenes(world)
      .filter((scene) => sceneKey(scene) !== sceneKey(here) && ownsTokenIn(playerId, scene))
      .map((scene) => scene.map),
    owned: (ownership[playerId] ?? []).join('\n'),
    radius: radiusFor(playerId),
    epoch: lerViewEpoch(),
    cabines: world.cabines,
    ocupadas: ocupadasKey(playerId, world),
    formas: formasDoMapa(here.map, world),
    pastilhas: pastilhasDoMapa(here.map, world),
    auras: aurasDoMapa(here.map, world),
    preludio: leitorPara(playerId),
    gente: genteQueSegue(playerId, here),
    viagem: here.viagem,
    ...avisosQueSeguem(playerId, here),
  })

  /** CABINE DE TRANSPORTE: as cabines que outro jogador ocupa, como chave de comparação. */
  const ocupadasKey = (playerId: string, world: HostWorld): string => [...ocupadasPorOutros(playerId, world)].sort().join('\n')

  /**
   * O recorte que o jogador já tem continua valendo: a cena dele, as outras
   * onde ele tem ficha e o que é dele na sessão não mudaram desde o último.
   */
  const viewUnchanged = (playerId: string, world: HostWorld): boolean => {
    const last = lastViews.get(playerId)
    if (last === undefined) return false
    const scene = sceneFor(playerId, world)
    return scene !== null && sameViewInputs(last, viewInputsFor(playerId, world, scene))
  }

  /**
   * A cena onde está a ficha `tokenId` do jogador, se ele pode olhar por ela:
   * a ficha é dele e o mestre não a escondeu (a mesma regra que põe a ficha
   * própria no recorte, `filterMapForPlayer`). `null` para todo o resto.
   */
  const sceneOfOwnToken = (playerId: string, tokenId: string, world: HostWorld): HostScene | null => {
    if (!(ownership[playerId] ?? []).includes(tokenId)) return null
    const found = allScenes(world).find((scene) =>
      fichasNaCamadaDoJogador(scene.map).some((t) => t.id === tokenId && t.hidden !== true),
    )
    return found ?? null
  }

  /**
   * O que o jogador vê agora: o recorte da cena dele (ou a espera quando ele
   * não está em cena nenhuma), os cartões de texto de Sala que vêm com ele e,
   * no fim, o último recado da cena quando isto é uma CHEGADA a ela.
   * `arrived: 'always'` é a entrada/volta à sala: o recado vem mesmo que ele
   * já o tenha (o cartão reaparece).
   * A tela (o primeiro item) sai sem `rev` (R0.2b): quem a manda à conexão carimba (`revPorConexao.ts`).
   */
  const viewFor = (playerId: string, world: HostWorld, arrived: 'on_change' | 'always'): [TelaMontada, ...HostMessage[]] => {
    const scene = sceneFor(playerId, world)
    if (scene === null) toldScene.delete(playerId)
    else tellScene(playerId, scene)
    if (scene === null) {
      noteSceneOf.set(playerId, null)
      lastViews.delete(playerId)
      // Sem cena, sem mapa na tela: nenhum pino dele vale como "visto agora".
      seenPins.delete(playerId)
      telaDoJogador.delete(playerId)
      return [esperaDoMundo(world)]
    }
    const { messages: view, settled } = snapshotFor(
      playerId,
      scene.map,
      world,
      sceneNameForPlayer(scene),
      floorsFor(playerId, scene, world),
      elsewhereFor(playerId, world, scene),
    )
    // Explorou chão novo agora: o recorte seguinte, feito com esse explorado,
    // pode sair diferente — o próximo broadcast refaz uma vez, mesmo sem mudança.
    if (settled) lastViews.set(playerId, viewInputsFor(playerId, world, scene))
    else lastViews.delete(playerId)
    const note = arrivalNote(playerId, scene.sceneId, arrived)
    return note === null ? view : [...view, noteMessage(note)]
  }

  /** A cena que o jogador passa a saber que é a dele (a do recorte ou do `scene.changed` que acabou de sair). Mapa solto não entra. */
  function tellScene(playerId: string, scene: HostScene): void {
    if (scene.sceneId === null) toldScene.delete(playerId)
    else toldScene.set(playerId, scene.sceneId)
  }

  /**
   * LEVADO SEM PASSAR PELA SESSÃO: a ficha do jogador está agora noutra cena
   * da aventura que não a do último recorte dele, e ninguém avisou — foi a
   * bordo de um veículo, ou por outro caminho do editor. O pedido de passagem
   * da cena de antes morre aqui (o pino ficou lá), como no "Mandar para…".
   * `true` = o jogador precisa do `scene.changed` antes do recorte novo.
   */
  const carriedAway = (playerId: string, world: HostWorld): boolean => {
    const told = toldScene.get(playerId)
    const scene = sceneFor(playerId, world)
    if (told === undefined || scene === null || scene.sceneId === null || scene.sceneId === told) return false
    pendingTravels.delete(playerId)
    return true
  }

  /**
   * TEXTO DA SALA: o cartão de cada Sala em que o jogador entrou AGORA pela
   * primeira vez (`occupiedRooms` do recorte menos as já visitadas), e marca
   * como visitada. Lê a Sala do RECORTE, nunca do mapa do mestre: o título é o
   * nome que o jogador pode ver e o texto já vem cortado no teto.
   */
  const roomTextCardsFor = (playerId: string, mapId: string, view: PlayerMapView): HostMessage[] => {
    if (view.occupiedRooms.length === 0) return []
    let byMap = enteredRooms.get(playerId)
    if (byMap === undefined) {
      byMap = new Map()
      enteredRooms.set(playerId, byMap)
    }
    let entered = byMap.get(mapId)
    if (entered === undefined) {
      entered = new Set()
      byMap.set(mapId, entered)
    }
    const cards: HostMessage[] = []
    for (const id of view.occupiedRooms) {
      if (entered.has(id)) continue
      entered.add(id)
      const room = view.map.regions.find((r) => r.id === id)?.room
      if (room?.textoAoEntrar === undefined) continue
      cards.push({ type: 'room.text', id, title: room.name, text: room.textoAoEntrar })
      // MINHAS PISTAS: o texto lido entra no caderno — do RECORTE, como o cartão.
      const clue = roomClueForPlayer(room.name, room.textoAoEntrar)
      if (clue !== null) cards.push({ type: 'clue.added', clue: rememberClue(playerId, `sala|${mapId}|${id}`, clue) })
    }
    return cards
  }

  /**
   * Guarda a pista no caderno do jogador e devolve a entrada que vai para a
   * rede. A mesma `source` de novo (releu o pino, entrou de novo na Sala)
   * atualiza o texto, mantém o id e sobe para o fim; passou do teto, sai a
   * mais antiga. `from`: o colega que mostrou.
   */
  const rememberClue = (
    playerId: string,
    source: string,
    content: PlayerClueContent,
    from?: string,
    peca: PecaDeColecao | null = null,
    tipo?: ClueEntry['tipo'],
    quem?: string,
  ): ClueEntry => {
    const book = cluebooks.get(playerId) ?? []
    const previous = book.find((item) => item.source === source)
    const base: ClueEntry = { id: previous?.entry.id ?? randomId(), title: content.title, text: content.text, image: content.image, at: now() }
    // "!" CENÁRIO (P4): o caderno oferece "Ler de novo" no texto de um lugar.
    if (tipo !== undefined) base.tipo = tipo
    // "?" FALAS (P5): quem disse vai junto, só na fala.
    if (tipo === 'fala' && quem !== undefined) base.quem = quem
    // LUGARES: a memória usada por último é a da cena onde ele está agora (`memoryFor` a põe no fim).
    const place = [...(memories.get(playerId)?.values() ?? [])].at(-1)?.place
    if (place !== undefined) base.place = place
    const entry: ClueEntry = from === undefined ? base : { ...base, from }
    cluebooks.set(playerId, [...book.filter((item) => item.source !== source), { source, entry, peca }].slice(-CLUEBOOK_MAX_CLUES))
    return { ...entry }
  }

  /** As coleções do jogador como vão para a rede; `null` sem nenhuma (não manda lista vazia). */
  const colecoesMessage = (playerId: string): HostMessage | null => {
    const colecoes = colecoesByPlayer.get(playerId)
    if (colecoes === undefined || colecoes.size === 0) return null
    return { type: 'colecoes', colecoes: progressoDasColecoes(colecoes) }
  }

  /**
   * COLEÇÃO DE PISTAS: a peça `peca`, trazida pela pista `clueId`, entra nas
   * coleções do jogador. Devolve a lista nova para mandar a ele, ou `null`
   * quando nada mudou (releu a mesma peça) ou a pista não é peça.
   */
  const rememberPiece = (playerId: string, peca: PecaDeColecao | null, clueId: string): HostMessage | null => {
    if (peca === null) return null
    let colecoes = colecoesByPlayer.get(playerId)
    if (colecoes === undefined) {
      colecoes = new Map()
      colecoesByPlayer.set(playerId, colecoes)
    }
    return guardarPeca(colecoes, peca, clueId) ? colecoesMessage(playerId) : null
  }

  const noteMessage = (note: NoteEntry): HostMessage => {
    const { id, text, at, from, via } = note
    // Bilhete leva quem escreveu e por onde; o recado do mestre sai como sempre saiu.
    return from === undefined || via === undefined ? { type: 'scene.note', id, text, at } : { type: 'scene.note', id, text, at, from, via }
  }

  /** O caderno inteiro, em cópia; `unread` só quando há bilhete que chegou sem o jogador ver. */
  const notebookMessage = (book: NoteEntry[], unread: string[]): HostMessage => {
    const notes = book.map((entry) => ({ ...entry }))
    return unread.length === 0 ? { type: 'notes.book', notes } : { type: 'notes.book', notes, unread }
  }

  /** CORREIO: guarda o bilhete como não visto até o jogador estar na tela do jogo, onde o Caderno mostra o ponto. */
  const markUnseenLetter = (playerId: string, noteId: string): void => {
    const unseen = unseenLetters.get(playerId) ?? new Set<string>()
    unseen.add(noteId)
    unseenLetters.set(playerId, unseen)
  }

  /**
   * CORREIO: os bilhetes entregues sem o jogador poder ler (fora do ar, ou na
   * tela de espera, que não mostra o Caderno) que ainda estão no caderno. Quem
   * volta JOGANDO leva o aviso uma vez, e a lista sai; quem volta aguardando
   * ainda não tem onde ler, então a lista fica para a próxima volta.
   */
  const takeUnseenLetters = (playerId: string, book: NoteEntry[]): string[] => {
    const unseen = unseenLetters.get(playerId)
    if (unseen === undefined) return []
    if (statusOf(playerId) === 'playing') unseenLetters.delete(playerId)
    return book.filter((entry) => unseen.has(entry.id)).map((entry) => entry.id)
  }

  /** Põe o recado no caderno do jogador (sem repetir id); passou do teto, sai o mais antigo. */
  const rememberNote = (playerId: string, note: NoteEntry): void => {
    const book = notebooks.get(playerId) ?? []
    if (book.some((entry) => entry.id === note.id)) return
    notebooks.set(playerId, [...book, note].slice(-NOTEBOOK_MAX_NOTES))
  }

  /**
   * O último recado da cena `sceneId` para quem acaba de chegar a ela, já
   * anotado no caderno dele. Só a cena ONDE ELE ESTÁ (quem chama já passou por
   * `sceneFor`): recado de outra cena nunca sai daqui. Na mesma cena de antes,
   * ou com o recado já no caderno (voltou a uma cena que já leu), `null` —
   * salvo `'always'`, a entrada na sala.
   */
  const arrivalNote = (playerId: string, sceneId: string | null, arrived: 'on_change' | 'always'): NoteEntry | null => {
    const changed = !noteSceneOf.has(playerId) || noteSceneOf.get(playerId) !== sceneId
    noteSceneOf.set(playerId, sceneId)
    if (sceneId === null) return null
    const note = lastNoteByScene.get(sceneId)
    if (note === undefined) return null
    if (arrived === 'on_change') {
      if (!changed) return null
      if ((notebooks.get(playerId) ?? []).some((entry) => entry.id === note.id)) return null
    }
    rememberNote(playerId, note)
    return note
  }

  /** A cena do jogador está pausada? Mapa solto (`sceneId` nulo) e jogador sem cena nunca estão. */
  const inPausedScene = (scene: HostScene | null): boolean => scene !== null && scene.sceneId !== null && pausedScenes.has(scene.sceneId)

  /**
   * `scene.paused` para esta conexão, só se mudou desde o último envio. É o
   * que cobre entrar, pausar, despausar e trocar de cena com uma regra só:
   * quem troca de cena recebe o snapshot da cena nova pelo broadcast, e o
   * broadcast passa por aqui.
   */
  const pausedUpdate = (clientId: string, playerId: string, world: HostWorld): Outbound[] => {
    const paused = statusOf(playerId) === 'playing' && inPausedScene(sceneFor(playerId, world))
    if ((pausedSent.get(clientId) ?? false) === paused) return []
    pausedSent.set(clientId, paused)
    return [{ clientId, msg: { type: 'scene.paused', paused } }]
  }

  /**
   * O recado só para ele guardado, logo atrás de `view` — só quando `view` é
   * mapa: o jogador só mostra recado com o mapa na tela. Entregue, sai da fila
   * e entra no caderno dele, como todo recado que ele leu.
   */
  const pendingNoteFor = (clientId: string, playerId: string, view: HostMessage | undefined): Outbound[] => {
    const note = pendingNotes.get(playerId)
    if (note === undefined || view?.type !== 'snapshot') return []
    pendingNotes.delete(playerId)
    rememberNote(playerId, note)
    return [{ clientId, msg: onlyYouMessage(note) }]
  }

  /** O recado só para ele: o mesmo `scene.note` do caderno, com a marca "Só para você". */
  const onlyYouMessage = (note: NoteEntry): HostMessage => ({ type: 'scene.note', id: note.id, text: note.text, at: note.at, onlyYou: true })

  /**
   * MAPA POR ANDARES — o que vai em `snapshot.andares`: o rótulo do andar onde
   * o jogador está e, de cada OUTRO andar do mesmo prédio que ele JÁ conhece
   * (tem memória lá; `existingMemory` não cria nem mexe na ordem), a planta
   * recortada pela memória dele, sem visão (`filterFloorMemory`). Andar onde ele
   * nunca pisou não sai nem pelo rótulo. `undefined` = sem abas: cena comum, ou
   * nenhum outro andar conhecido.
   */
  const floorsFor = (playerId: string, scene: HostScene, world: HostWorld): FloorsWire | undefined => {
    const here = scene.map.andar
    if (here === undefined) return undefined
    const outros: FloorMemoryWire[] = []
    for (const other of allScenes(world)) {
      const floor = other.map.andar
      if (floor === undefined || other.map.id === scene.map.id || !sameBuilding(here, floor)) continue
      // Dois andares com o mesmo rótulo seriam duas abas iguais: vale o primeiro, e nunca o do andar dele.
      if (floor.rotulo === here.rotulo || outros.some((o) => o.rotulo === floor.rotulo)) continue
      // PISOS: a aba mostra o TÉRREO do andar (`filterFloorMemory` recorta o térreo), então a
      // memória é a do térreo — a do piso da ficha dele lá recortaria o térreo pelo que ele viu em cima.
      const memory = existingMemory(playerId, other.map, 0)
      if (memory === undefined) continue
      // O que ele LEMBRA de lá, nunca o andar de agora (`plantaLembradaNaSessao.ts`).
      const view = vistaDoAndar(playerId, other.map, memory)
      outros.push({ rotulo: floor.rotulo, map: view.map, explored: encodeExploration(memory.exp), concealed: view.concealed })
    }
    if (outros.length === 0) return undefined
    const order = sortFloorLabels(outros.map((o) => o.rotulo))
    outros.sort((a, b) => order.indexOf(a.rotulo) - order.indexOf(b.rotulo))
    return { atual: here.rotulo, outros }
  }

  /** A planta desta cena está revelada para o jogador: pela cena inteira ou pelo "Revelar planta para…". */
  const planRevealedFor = (playerId: string, scene: HostScene): boolean =>
    scene.planKnownByAll === true || (scene.sceneId !== null && planGrants.get(scene.sceneId)?.has(playerId) === true)

  /** Tira do jogador as revelações guardadas: de uma cena, ou de todas (`null`). */
  const dropPlanGrants = (playerId: string, sceneId: string | null): void => {
    for (const [grantScene, chosen] of planGrants) {
      if (sceneId !== null && grantScene !== sceneId) continue
      chosen.delete(playerId)
      if (chosen.size === 0) planGrants.delete(grantScene)
    }
  }

  /** A ficha é de OUTRO jogador (não do mestre, não dele): colega a quem se pode dar um item. */
  const isOtherPlayersToken = (playerId: string, tokenId: string): boolean =>
    Object.entries(ownership).some(([owner, ids]) => owner !== playerId && ids.includes(tokenId))

  /** `sceneId` para os "Applied": só quando a cena é de fundo (a aberta é o `mapStore`). */
  const backgroundSceneId = (scene: HostScene, world: HostWorld): { sceneId?: string } =>
    scene === world.open || scene.sceneId === null ? {} : { sceneId: scene.sceneId }

  return {
    rememberNote, noteMessage, ownsTokenIn, sceneFor, elsewhereFor, viewInputsFor, ocupadasKey, roomTextCardsFor, floorsFor,
    planRevealedFor, isOtherPlayersToken, notebookMessage, rememberClue, backgroundSceneId, tellScene, inPausedScene,
    markUnseenLetter, sceneOfOwnToken, viewFor, rememberPiece, colecoesMessage, takeUnseenLetters, pausedUpdate, pendingNoteFor,
    dropPlanGrants, carriedAway, viewUnchanged, arrivalNote, onlyYouMessage,
  }
}
