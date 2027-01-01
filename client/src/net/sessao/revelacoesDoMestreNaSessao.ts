import { toWorld, allScenes, type HostScene, type HostWorld } from './mundoDaSessao'
import { activeConcealRings, pinCardForPlayer, pinClueForPlayer, memoryVetoRings, playerEyeTokens, planOfWholeMap, roomOutlineOutsideZones, giftableRoomsOf, type PlayerClueContent, zonaAbertaA } from '../../lib/fogFilter'
import { addToSet, pistaDaFala, roomLeavesMark } from './utilidadesDaSessao'
import { type Outbound, type PlayerStatus } from './tiposDosPedidos'
import { pecaDoPino, type PecaDeColecao } from '../../lib/colecao'
import { type PinClueState } from './resultadoDaSessao'
import { cleanPinName } from '../../lib/pins'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { ehConstrucao } from '../../lib/mobilia/construcoes'
import { markAll, mergeExplored, markRings } from '../../lib/exploration'
import { sameExploration, type SentView, type ViewInputs } from '../telaEnviadaNoHost'
import { blankExploration, dimsOf, forgetSceneMemories, soNoChaoDele, type PlayerMemory, type SceneMemory } from '../memoriaNoHost'
import { type FloorPiece, type MapData, type Pin, type TokenContract } from '../../types/map'
import { type ClueEntry, type HostMessage } from '../protocol'
import { type Ferrolho, type PlayerRecord } from './registrosDaSessao'
import { type HostSession } from '../contratoDaSessao'
import { type CenariosNaSessao } from '../cenariosNaSessao'
import { devolverMoveis } from './plantaLembradaNaSessao'

// REVELAÇÕES DO MESTRE NA SESSÃO: o que o mestre mostra a quem.
// Quem vê cada pino (setPinAudience), a pista do pino (showPin, pinClues), o cenário
// lido e a fala dita, o segredo revelado, a planta (revealPlan, revealPlanFor, hidePlan),
// a vista do grupo, o mapa passado e o de papel (shareMap, giveRoomsMap) e a poda dos
// ferrolhos. Saiu do objeto da sessão em hostSession.ts (Fase 3).

export interface ContextoDasRevelacoesDoMestre {
  pinAudiences: Map<string, Set<string>>
  players: Map<string, PlayerRecord>
  audienceOf: (pinId: string) => string[] | null
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  pinReceived: Map<string, Set<string>>
  rememberClue: (playerId: string, source: string, content: PlayerClueContent, from?: string, peca?: PecaDeColecao | null, tipo?: ClueEntry['tipo'], quem?: string) => ClueEntry
  rememberPiece: (playerId: string, peca: PecaDeColecao | null, clueId: string) => HostMessage | null
  inRoomOrder: (chosen: ReadonlySet<string>) => string[]
  pinRead: Map<string, Set<string>>
  jogadorVePino: (playerId: string, mapId: string, pinId: string) => boolean
  porNoQuemVe: (pinId: string, playerId: string) => void
  cenarios: CenariosNaSessao
  now: () => number
  secretReveals: Map<string, Set<string>>
  secretRevealOf: (itemId: string) => string[]
  memoryFor: (playerId: string, map: MapData, world: HostWorld) => PlayerMemory
  floorMapOf: (playerId: string, map: MapData) => MapData
  /** O Chão da visão dele (`recorteNaSessao.ts`), para conferir o que chega de outra pessoa. */
  chaoDaVisaoDe: (playerId: string, map: MapData, memory: PlayerMemory) => FloorPiece[]
  ownership: Record<string, string[]>
  loansFor: (playerId: string) => Map<string, TokenContract>
  lastViews: Map<string, ViewInputs>
  forgetSentView: (playerId: string) => void
  planGrants: Map<string, Set<string>>
  existingMemory: (playerId: string, map: MapData, piso?: number) => PlayerMemory | undefined
  pisoOf: (playerId: string, map: MapData) => number
  sentViews: Map<string, SentView>
  giveMap: (fromPlayerId: string, toPlayerId: string, map: MapData, world: HostWorld) => boolean
  giftMemoryFor: (playerId: string, map: MapData) => PlayerMemory | null
  memories: Map<string, Map<string, PlayerMemory>>
  tokenMemories: Map<string, Map<string, SceneMemory>>
  dropPlanGrants: (playerId: string, sceneId: string | null) => void
  ferrolhos: Map<string, Map<string, Ferrolho>>
  podarFerrolhosDe: (world: HostWorld) => void
  vistaDoAndar: (playerId: string, map: MapData, memory: PlayerMemory) => unknown
  telaDaMesaEnviada: Map<string, string>
  avancarViewEpoch: () => void
  /** PRELÚDIO: o pino como a jogadora o lê (`preludioNaSessao.ts`). */
  pinoPara: (playerId: string, pin: Pin) => Pin
  /** PRELÚDIO: o texto deste pino está oculto a ela? */
  preludioEscondeDe: (playerId: string, pin: Pin) => boolean
  /** A animação do lugar na TV da mesa, quando todas da cena ouviram o mesmo (`pinosNaSessao.ts`). */
  lidoNaTv: (pinId: string, para: readonly string[], world: HostWorld) => Outbound[]
}

export function criarRevelacoesDoMestreNaSessao(ctx: ContextoDasRevelacoesDoMestre) {
  const {
    pinAudiences, players, audienceOf, statusOf, sceneFor, pinReceived, rememberClue, rememberPiece, inRoomOrder, pinRead,
    jogadorVePino, porNoQuemVe, cenarios, now, secretReveals, secretRevealOf, memoryFor, floorMapOf, ownership, loansFor,
    lastViews, forgetSentView, planGrants, existingMemory, pisoOf, sentViews, giveMap, chaoDaVisaoDe, giftMemoryFor, memories, tokenMemories,
    dropPlanGrants, ferrolhos, podarFerrolhosDe, vistaDoAndar, telaDaMesaEnviada, avancarViewEpoch, pinoPara, preludioEscondeDe, lidoNaTv,
  } = ctx

  const metodosDasRevelacoes: Pick<HostSession, 'setPinAudience' | 'pinAudience' | 'pinAudiences' | 'showPin' | 'pinClues' | 'lerCenario' | 'leiturasDosCenarios' | 'dizerFala' | 'falasDitas' | 'setSecretReveal' | 'secretReveal' | 'secretReveals' | 'revealPlan' | 'revealPlanFor' | 'giveGroupView' | 'forgetView' | 'shareMap' | 'giveRoomsMap' | 'hidePlan' | 'podarFerrolhos' | 'vistoPelosJogadores'> = {
    setPinAudience(pinId, playerIds) {
      // O pino pode estar no recorte de qualquer um: todos refazem no próximo broadcast.
      avancarViewEpoch()
      if (playerIds === null) {
        pinAudiences.delete(pinId)
        return
      }
      pinAudiences.set(pinId, new Set(playerIds.filter((id) => players.has(id))))
    },

    pinAudience: audienceOf,

    pinAudiences() {
      const all: Record<string, string[]> = {}
      for (const pinId of pinAudiences.keys()) all[pinId] = audienceOf(pinId) ?? []
      return all
    },

    showPin(playerId, pinId, source) {
      const clientId = players.get(playerId)?.clientId ?? null
      if (clientId === null || statusOf(playerId) !== 'playing') return { outbound: [] }
      // A cena DELE, não a aberta no editor: o id de um pino de outra cena não
      // pode virar cartão (seria contar ao jogador o que há do outro lado).
      const map = sceneFor(playerId, toWorld(source))?.map
      const doMestre = map?.pins.find((p) => p.id === pinId)
      if (map === undefined || doMestre === undefined) return { outbound: [] }
      // PRELÚDIO: o pino ligado que ela não pode ler não vira cartão vazio: nada sai, e o mestre é avisado.
      if (preludioEscondeDe(playerId, doMestre)) return { outbound: [] }
      const pin = pinoPara(playerId, doMestre)
      const card = pinCardForPlayer(pin)
      if (card === null) return { outbound: [] }
      const audience = pinAudiences.get(pinId)
      if (audience !== undefined) {
        audience.add(playerId)
        // O pino pode entrar no recorte dele agora: todos refazem no próximo broadcast.
        avancarViewEpoch()
      }
      addToSet(pinReceived, pinId, playerId)
      const outbound: Outbound[] = [{ clientId, msg: { type: 'pin.show', pin: card } }]
      // MINHAS PISTAS: a pista entregue fica no caderno dele, como a lida no
      // mapa — pelo mesmo recorte do cartão (`pinClueForPlayer`), e a mesma
      // chave: ler depois o pino no mapa não duplica a pista.
      const content = pinClueForPlayer(pin)
      if (content !== null) {
        const peca = pecaDoPino(pin)
        const clue = rememberClue(playerId, `pino|${map.id}|${pin.id}`, content, undefined, peca)
        outbound.push({ clientId, msg: { type: 'clue.added', clue } })
        const colecoes = rememberPiece(playerId, peca, clue.id)
        if (colecoes !== null) outbound.push({ clientId, msg: colecoes })
      }
      return { outbound }
    },

    pinClues() {
      const all: Record<string, PinClueState> = {}
      for (const [pinId, received] of pinReceived) {
        all[pinId] = { received: inRoomOrder(received), read: inRoomOrder(pinRead.get(pinId) ?? new Set()) }
      }
      return all
    },

    lerCenario(pinId, playerIds, source) {
      const world = toWorld(source)
      const outbound: Outbound[] = []
      const para: string[] = []
      for (const record of players.values()) {
        const { playerId, clientId } = record
        if (clientId === null || statusOf(playerId) !== 'playing' || (playerIds !== null && !playerIds.includes(playerId))) continue
        // A cena DELE: o pino tem de morar onde ele está (o id de outra cena não vira revelação).
        const map = sceneFor(playerId, world)?.map
        const doMestre = map?.pins.find((p) => p.id === pinId)
        if (map === undefined || doMestre === undefined || doMestre.kind !== 'exclamacao' || doMestre.secret === true || doMestre.hidden === true) continue
        // PRELÚDIO: ler em voz alta não passa por cima do que está oculto a ela.
        if (preludioEscondeDe(playerId, doMestre)) continue
        const pin = pinoPara(playerId, doMestre)
        // "Ler para todos" (e o "Ler agora" do Prelúdio) é a todos que VEEM o pino: o "Quem vê", a zona
        // oculta, a sala secreta e a névoa valem. "Escolher" é escolha do mestre: alcança quem ele marcou.
        if (playerIds === null && !jogadorVePino(playerId, map.id, pinId)) continue
        const card = pinCardForPlayer(pin)
        if (card === null) continue
        if (playerIds !== null) porNoQuemVe(pinId, playerId)
        const nome = cleanPinName(pin.nome)
        outbound.push({ clientId, msg: { type: 'cenario.ler', pinId, nome, texto: card.description } })
        cenarios.lendo(pinId, playerId, now())
        addToSet(pinReceived, pinId, playerId)
        // LUGARES: o texto lido entra no caderno, pela mesma chave do toque (ler de novo não duplica).
        const content = pinClueForPlayer(pin)
        if (content !== null) outbound.push({ clientId, msg: { type: 'clue.added', clue: rememberClue(playerId, `pino|${map.id}|${pin.id}`, content, undefined, null, 'cenario') } })
        para.push(playerId)
      }
      if (playerIds === null) outbound.push(...lidoNaTv(pinId, para, world))
      // O "!" "só quando eu mandar" passa a ir com o texto a quem ouviu: todos refazem no próximo broadcast.
      if (para.length > 0) avancarViewEpoch()
      return { result: { outbound }, para: inRoomOrder(new Set(para)) }
    },

    leiturasDosCenarios() {
      return cenarios.todas()
    },

    dizerFala(pinId, falaId, playerIds, source) {
      const world = toWorld(source)
      const outbound: Outbound[] = []
      const para: string[] = []
      for (const record of players.values()) {
        const { playerId, clientId } = record
        if (clientId === null || statusOf(playerId) !== 'playing' || (playerIds !== null && !playerIds.includes(playerId))) continue
        // A cena DELE: o pino tem de morar onde ele está (o id de outra cena não vira fala).
        const map = sceneFor(playerId, world)?.map
        const doMestre = map?.pins.find((p) => p.id === pinId)
        if (map === undefined || doMestre === undefined || doMestre.kind !== 'interrogacao' || doMestre.secret === true || doMestre.hidden === true) continue
        // PRELÚDIO: a entrada ligada a um texto oculto a ela não está neste pino, e não se diz.
        const pin = pinoPara(playerId, doMestre)
        // "Dizer agora" a todos é a todos que VEEM o pino (como o "Ler para todos"); "Dizer a…" alcança quem o mestre marcou.
        if (playerIds === null && !jogadorVePino(playerId, map.id, pinId)) continue
        const fala = pin.falas?.find((umaFala) => umaFala.id === falaId)
        if (fala === undefined || fala.texto.trim() === '') continue
        if (playerIds !== null) porNoQuemVe(pinId, playerId)
        cenarios.dita(pinId, falaId, playerId)
        addToSet(pinReceived, pinId, playerId)
        const quem = fala.quem?.trim()
        const dita = { id: fala.id, etiqueta: fala.etiqueta, texto: fala.texto, ...(quem === undefined || quem === '' ? {} : { quem }) }
        const pista = pistaDaFala(map.id, pin, dita)
        // A entrada antiga troca a pista do pino com a peça dela: dita de novo, a coleção não perde a peça.
        const peca = pista.de === 'pino' ? pecaDoPino(pin) : null
        const clue = rememberClue(playerId, pista.source, pista.content, undefined, peca, pista.tipo, pista.quem)
        outbound.push({ clientId, msg: { type: 'clue.added', clue } })
        const colecoes = rememberPiece(playerId, peca, clue.id)
        if (colecoes !== null) outbound.push({ clientId, msg: colecoes })
        para.push(playerId)
      }
      // A entrada passa a ir no "?" de quem ouviu: todos refazem no próximo broadcast.
      if (para.length > 0) avancarViewEpoch()
      return { result: { outbound }, para: inRoomOrder(new Set(para)) }
    },

    falasDitas() {
      return cenarios.ditas()
    },

    setSecretReveal(itemId, playerIds) {
      const chosen = new Set((playerIds ?? []).filter((id) => players.has(id)))
      // Sem ninguém é o segredo de sempre: a entrada some, e o painel não guarda lista vazia.
      if (chosen.size === 0) secretReveals.delete(itemId)
      else secretReveals.set(itemId, chosen)
    },

    secretReveal: secretRevealOf,

    secretReveals() {
      const all: Record<string, string[]> = {}
      for (const itemId of secretReveals.keys()) all[itemId] = secretRevealOf(itemId)
      return all
    },

    revealPlan(playerId, source) {
      if (!players.has(playerId)) return
      const world = toWorld(source)
      const scene = sceneFor(playerId, world)
      if (scene === null) return
      const map = scene.map
      const memory = memoryFor(playerId, map, world)
      devolverMoveis(memory, map)
      // PISOS: a memória é a do piso que ele vê, e o veto é o desse piso.
      // SALA SECRETA (N3): a fechada para ele entra como chão vazio (o recorte não manda nada de dentro); a aberta, não.
      const pisoDele = floorMapOf(playerId, map)
      markAll(memory.exp, memoryVetoRings(pisoDele, playerEyeTokens(pisoDele, playerId, ownership, loansFor(playerId)), memory.secretRooms, zonaAbertaA(playerId, secretReveals)))
      // A memória muda no lugar (mesmo objeto): sem isto, o broadcast a acharia igual.
      lastViews.delete(playerId)
      forgetSentView(playerId)
      // Revelar é mostrar a planta de AGORA: a memória passa a ser o presente,
      // menos o que está sob zona, sala secreta ou teto (lá o explorado não foi
      // marcado, ou é chão vazio na sala secreta fechada, N3): desfeito o
      // esconderijo depois, nada disso volta como lembrado. O móvel não é planta: fica o que ele viu, como ele viu.
      const agora = planOfWholeMap(map)
      const moveis = [...(memory.plan.construcoes ?? [])].filter(([, p]) => !ehConstrucao(p.mobilia))
      memory.plan = { ...agora, construcoes: new Map([...moveis, ...(agora.construcoes ?? [])]) }
    },

    revealPlanFor(sceneId, playerIds, source) {
      const scene = allScenes(toWorld(source)).find((s) => s.sceneId === sceneId)
      if (scene === undefined) return 0
      const valid = new Set(playerIds.filter((id) => players.has(id)))
      if (valid.size === 0) return 0
      const chosen = planGrants.get(sceneId) ?? new Set<string>()
      planGrants.set(sceneId, chosen)
      for (const id of valid) {
        chosen.add(id)
        // Memória que já existe desta cena volta a receber a planta no próximo
        // snapshot: a marcação pode ter sido gasta antes, e a planta mudou desde então.
        const memory = existingMemory(id, scene.map)
        if (memory !== undefined) memory.planMarked = false
      }
      return valid.size
    },

    giveGroupView(playerId, source) {
      if (!players.has(playerId)) return 0
      const world = toWorld(source)
      const scene = sceneFor(playerId, world)
      if (scene === null) return 0
      // PISOS: só o que os colegas viram do piso DELE — outro piso é outra planta no mesmo lugar.
      const piso = pisoOf(playerId, scene.map)
      const target = memoryFor(playerId, scene.map, world)
      // SALA SECRETA (N3): a fechada para ele passa como chão vazio; a que já abriu para ele, não.
      const pisoDele = floorMapOf(playerId, scene.map)
      const blocked = memoryVetoRings(pisoDele, playerEyeTokens(pisoDele, playerId, ownership, loansFor(playerId)), target.secretRooms, zonaAbertaA(playerId, secretReveals))
      // FORA DO CHÃO (N6): o colega pode lembrar o lado de fora de quando a cena era "Livre"; sai só do que chega.
      let chaoDele: FloorPiece[] | undefined
      const oChaoDele = (): FloorPiece[] => (chaoDele ??= chaoDaVisaoDe(playerId, scene.map, target))
      const bitsBefore = target.exp.bits.slice()
      const ringsBefore = [...target.exp.rings]
      let colleagues = 0
      for (const other of players.keys()) {
        if (other === playerId) continue
        const memory = existingMemory(other, scene.map, piso)
        if (memory === undefined) continue
        colleagues += 1
        mergeExplored(target.exp, soNoChaoDele(memory.seen, pisoDele, oChaoDele), blocked)
      }
      // A memória mudou no lugar (mesmo objeto): sem isto, o broadcast a acharia igual.
      // Nada somado (ninguém viu, ou só o que está vetado agora): a tela fica como está.
      if (!sameExploration(target.exp, bitsBefore, ringsBefore)) {
        lastViews.delete(playerId)
        forgetSentView(playerId)
      }
      return colleagues
    },

    forgetView(clientId) {
      sentViews.delete(clientId)
      // A TV que perdeu a tela recebe a inteira no próximo broadcast, mesmo sem mudança (a difusão só manda a que mudou).
      telaDaMesaEnviada.delete(clientId)
    },

    shareMap(fromPlayerId, toPlayerId, source) {
      const giver = players.get(fromPlayerId)
      const target = players.get(toPlayerId)
      if (giver === undefined || target === undefined || fromPlayerId === toPlayerId) return { outbound: [] }
      const world = toWorld(source)
      // A cena ONDE O DOADOR ESTÁ: é dela que ele tem o mapa na cabeça agora.
      const scene = sceneFor(fromPlayerId, world)
      if (scene === null) return { outbound: [] }
      // Só a quem joga NA MESMA cena: o aviso diz "já aparece no seu", e noutra
      // cena não apareceria; a memória de uma cena onde ele nunca esteve ainda
      // empurraria para fora a mais antiga que ele explorou (teto de memórias).
      if (statusOf(toPlayerId) !== 'playing' || sceneFor(toPlayerId, world) !== scene) return { outbound: [] }
      if (!giveMap(fromPlayerId, toPlayerId, scene.map, world)) return { outbound: [] }
      return {
        outbound: target.clientId === null ? [] : [{ clientId: target.clientId, msg: { type: 'map.shared', from: giver.name } }],
        mapShared: { fromPlayerId, toPlayerId },
      }
    },

    giveRoomsMap(playerId, sceneId, roomIds, source) {
      const player = players.get(playerId)
      if (player === undefined) return { outbound: [] }
      const scene = allScenes(toWorld(source)).find((s) => s.sceneId === sceneId)
      if (scene === undefined) return { outbound: [] }
      const map = scene.map
      const wanted = new Set(roomIds)
      // Mesmo veto do "Revelar planta": teto e a sala secreta que já abriu para ele não viram
      // explorados; a secreta fechada e a zona oculta viram chão, como na visão (N3 e 0.6.39).
      const blocked = memoryVetoRings(map, playerEyeTokens(map, playerId, ownership, loansFor(playerId)), existingMemory(playerId, map, 0)?.secretRooms, zonaAbertaA(playerId, secretReveals))
      const scratch = blankExploration(dimsOf(map))
      // A Sala toda debaixo da zona oculta continua fora: dá-la contaria ao jogador que ela existe.
      const naoMarca = [...activeConcealRings(map), ...blocked]
      const rooms = giftableRoomsOf(map).filter((r) => wanted.has(r.id) && roomLeavesMark(scratch, r.points, naoMarca))
      if (rooms.length === 0) return { outbound: [] }
      const memory = giftMemoryFor(playerId, map)
      if (memory === null) return { outbound: [], mapRefused: { playerId, reason: 'memoria-cheia' } }
      // O nicho da Sala que entra na zona oculta fica fora: o contorno dado iria inteiro para a memória dele.
      const contornos = rooms.map((r) => roomOutlineOutsideZones(map, r.points)).filter((contorno) => contorno !== null)
      // MAPA POR ANDARES: a planta que ele lembra do andar fica guardada antes do papel, e a Sala dada soma nela como
      // está agora. Guardada só no próximo recorte, ela traria o andar inteiro de então, com o que o mestre mudou.
      const guardarPlantaDoAndar = (): void => {
        if (map.andar !== undefined) vistaDoAndar(playerId, map, memory)
      }
      guardarPlantaDoAndar()
      markRings(memory.exp, contornos, blocked)
      guardarPlantaDoAndar()
      // A memória mudou no lugar (mesmo objeto): sem isto, o broadcast a acharia igual.
      lastViews.delete(playerId)
      forgetSentView(playerId)
      const allowed = new Set(rooms.map((r) => r.id))
      const given = [...wanted].filter((id) => allowed.has(id))
      return {
        outbound: player.clientId === null ? [] : [{ clientId: player.clientId, msg: { type: 'map.given' } }],
        mapGiven: { playerId, roomIds: given },
      }
    },

    hidePlan(playerId, source) {
      // A memória muda: o próximo broadcast refaz o recorte dele, mesmo sem a cena mudar.
      lastViews.delete(playerId)
      // Apagar a memória: o próximo snapshot recria vazia (explorado, portas e visão).
      forgetSentView(playerId)
      // MEMÓRIA POR FICHA: a das fichas dele também, senão a ficha devolveria
      // a planta no snapshot seguinte.
      const owned = ownership[playerId] ?? []
      if (source === undefined) {
        memories.delete(playerId)
        for (const tokenId of owned) tokenMemories.delete(tokenId)
        dropPlanGrants(playerId, null)
        return
      }
      const scene = sceneFor(playerId, toWorld(source))
      if (scene === null) return
      // PISOS: todos os pisos da cena — o piso onde ele não está agora também é planta desta cena.
      forgetSceneMemories(memories.get(playerId), scene.map.id)
      for (const tokenId of owned) forgetSceneMemories(tokenMemories.get(tokenId), scene.map.id)
      if (scene.sceneId !== null) dropPlanGrants(playerId, scene.sceneId)
    },

    vistoPelosJogadores(map) {
      const andares = new Set([0, ...map.regions.map(pisoDe), ...map.stairs.flatMap((s) => [pisoDe(s), s.levaAoPiso ?? 0]), ...(map.plataformas ?? []).flatMap((p) => p.paradas)])
      const salas = new Set<string>()
      const pisos = new Set<number>()
      for (const playerId of players.keys()) {
        for (const piso of andares) {
          const memoria = existingMemory(playerId, map, piso)
          if (memoria === undefined) continue
          pisos.add(piso)
          for (const sala of memoria.secretRooms) salas.add(sala)
        }
      }
      return { salas, pisos }
    },

    podarFerrolhos(source) {
      if (![...ferrolhos.values()].some((daCena) => daCena.size > 0)) return
      podarFerrolhosDe(toWorld(source()))
    },
  }

  return { metodosDasRevelacoes }
}
