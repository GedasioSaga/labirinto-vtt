import type { LeitorDoPreludio } from '../../regras/reveladoNoPino'
import { type PlayerMapView, alarmForPlayer, playerEyeTokens, salasSecretasPara, type GroupViewer, pisoDoGrupo, filterMapForGroup, allPlayerTokens, filterMapForPlayer, type PlayerClueContent, type SceneAlarm } from '../../lib/fogFilter'
import { type PlayerWait, type SecretCheckRecord, isSecretCheckSettled, type PendingTravel, type PlayerRecord } from './registrosDaSessao'
import { type FimDaEspera, type MinhaEspera, MS_POR_MINUTO } from '../../lib/encontroMarcado'
import { normalizeName, porAtravessarNoFio } from './utilidadesDaSessao'
import { type HostMessage, type NoteEntry, clampNoteText, type JoinMessage, type SecretCheckAnswerMessage, type WaitSetMessage, type ClueEntry } from '../protocol'
import { type HostResult, type AreaTriggerEntryNotice, type HazardEntryNotice } from './resultadoDaSessao'
import { type EfeitosDaDanca, type DancaNoHost } from '../dancaNoHost'
import { type Outbound, type PlayerStatus } from './tiposDosPedidos'
import { MAX_SECRET_CHECKS } from './limitesDaSessao'
import { type HostWorld, type HostScene, allScenes, tableSceneKey, sceneKey, MAX_TABLE_SCREENS } from './mundoDaSessao'
import { LUGAR_DA_MESA_NO_MUNDO } from './mundoNaSessao'
import { type MapData, type RegionPoint, type DoorState, type TokenContract, type Token, type HazardKind } from '../../types/map'
import { type PlayerMemory } from '../memoriaNoHost'
import { createExploration, mergeExploration, markRings, forgetInside, encodeExploration } from '../../lib/exploration'
import { mapaDoPiso } from '../../lib/pisos'
import { coresDosPinos } from '../../lib/marcadorDeContinente'
import { mapaComAsAurasDasFormas, type TipoDeAura } from '../../lib/auras'
import { areaTriggerPresence, newAreaTriggerEntries, regionAreaName, type AreaTriggerPresence } from '../../lib/areaTriggers'
import { hazardPresence, newHazardEntries, type HazardEntry } from '../../lib/hazards'
import { tokensOccupy } from '../../lib/movementRules'
import { type HostSessionOptions } from '../contratoDaSessao'
import { type TelaMontada, type TelaSemRev, type ViewInputs } from '../telaEnviadaNoHost'
import { type RevPorConexao } from './revPorConexao'
import { comAAtmosfera } from './atmosferaNaSessao'
import { type PecaDeColecao } from '../../lib/colecao'
import { type BarrasParaJogador } from '../../lib/vidaDaFicha'
import { type FormasVisiveis } from '../../lib/mudarFicha'
import { type PastilhasDasFichas } from '../../lib/condicoes/pastilhas'
import { efeitosDasFichasDoMapa, mapaComOsEfeitos } from '../../lib/condicoes/efeitosNaFicha'
import { quemPisaNoChao, semQuemVaiNoTunel } from '../../regras/ferrovia/naCena'

// ESPERAS E MESA NA SESSÃO: o que espera e o que a mesa mostra.
// O encontro marcado (settleWait, wait.set, wait.clear), a dança que acaba, quem fica
// sem ficha, o teste secreto, o alarme, a tela da mesa (tableView, a entrada da mesa) e
// os gatilhos e perigos de área. Saiu do closure de hostSession.ts (Fase 3).

export interface ContextoDasEsperasEMesa {
  /** PRELÚDIO: o que a tela da mesa pode ler (`preludioNaSessao.ts`). */
  leitorDaMesa: () => LeitorDoPreludio | undefined
  ownership: Record<string, string[]>
  waits: Map<string, PlayerWait>
  players: Map<string, PlayerRecord>
  now: () => number
  marcarWaitsEndedInViews: () => void
  avancarViewEpoch: () => void
  randomId: () => string
  rememberNote: (playerId: string, note: NoteEntry) => void
  notebookMessage: (book: NoteEntry[], unread: string[]) => HostMessage
  notebooks: Map<string, NoteEntry[]>
  rememberClue: (playerId: string, source: string, content: PlayerClueContent, from?: string, peca?: PecaDeColecao | null, tipo?: ClueEntry['tipo'], quem?: string) => ClueEntry
  dancaNoHost: DancaNoHost
  pendingTravels: Map<string, PendingTravel>
  awayPlayers: Set<string>
  statusOf: (playerId: string) => PlayerStatus
  noteSceneOf: Map<string, string | null>
  lastViews: Map<string, ViewInputs>
  telaDoJogador: Map<string, MapData>
  /** AVISTAMENTO (`avistamentoNaSessao.ts`): a TV que entra recebe esta tela; é dela que as fichas saem depois. */
  avistamentoNaMesa: (world: HostWorld, tela: TelaMontada) => HostMessage[]
  toldScene: Map<string, string>
  lostSecretCheckCard: Set<string>
  forgetSentView: (playerId: string) => void
  secretChecks: Map<string, SecretCheckRecord>
  inRoomOrder: (chosen: ReadonlySet<string>) => string[]
  alarmShown: Map<string, string>
  byClient: Map<string, string>
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  lerAlarm: () => SceneAlarm | null
  loansFor: (playerId: string) => Map<string, TokenContract>
  lerTableSceneChoice: () => string | null
  tokenRadiusIn: (playerId: string, map: MapData) => ((tokenId: string) => number)
  existingMemory: (playerId: string, map: MapData, piso?: number) => PlayerMemory | undefined
  aurasDoMapa: (map: MapData, world: HostWorld) => ReadonlyMap<string, TipoDeAura> | undefined
  pinAudiences: Map<string, Set<string>>
  barrasDoMapa: (map: MapData, world: HostWorld, playerId?: string | undefined) => BarrasParaJogador | undefined
  formasDoMapa: (map: MapData, world: HostWorld) => FormasVisiveis | undefined
  pastilhasDoMapa: (map: MapData, world: HostWorld) => PastilhasDasFichas | undefined
  /** R0.2b: a TV é uma conexão como as outras; a tela da entrada dela leva o `rev` seguinte dela. */
  revPorConexao: RevPorConexao
  triggerSeen: Map<string, AreaTriggerPresence>
  hazardSeen: Map<string, Map<string, HazardEntry>>
  options: HostSessionOptions
  tableKey: string
  tableClients: Set<string>
  /** TREM: a tela da mesa que acabou de ser montada, e os vagões de quem acaba de entrar (`trensNaSessao.ts`). */
  guardarVistaDaMesa: (scene: HostScene | null, view: PlayerMapView | null, piso: number) => void
  tremNaEntrada: (clientId: string, world: HostWorld) => Outbound[]
}

export function criarEsperasEMesaNaSessao(ctx: ContextoDasEsperasEMesa) {
  const {
    ownership, waits, players, now, marcarWaitsEndedInViews, avancarViewEpoch, randomId, rememberNote, notebookMessage, notebooks,
    rememberClue, dancaNoHost, pendingTravels, awayPlayers, statusOf, noteSceneOf, lastViews, telaDoJogador, avistamentoNaMesa, toldScene,
    lostSecretCheckCard, forgetSentView, secretChecks, inRoomOrder, alarmShown, byClient, sceneFor, lerAlarm, loansFor,
    lerTableSceneChoice, tokenRadiusIn, existingMemory, aurasDoMapa, pinAudiences, barrasDoMapa, formasDoMapa, pastilhasDoMapa,
    revPorConexao, triggerSeen, hazardSeen, options, tableKey, tableClients, leitorDaMesa, guardarVistaDaMesa,
    tremNaEntrada,
  } = ctx

  /** O dono da ficha, se ela é de algum jogador da sala (NPC não tem). */
  const ownerOf = (tokenId: string): string | undefined => Object.keys(ownership).find((playerId) => (ownership[playerId] ?? []).includes(tokenId))

  /** Fichas de quem espera alguém agora. O recorte de cada jogador decide quais delas ele recebe. */
  const waitingTokenIds = (): Set<string> => {
    const ids = new Set<string>()
    for (const playerId of waits.keys()) {
      for (const id of ownership[playerId] ?? []) ids.add(id)
    }
    return ids
  }

  /**
   * Os colegas (playerId -> nome na sala) com ficha no RECORTE do jogador. Lê
   * o recorte, nunca o mapa do mestre: colega no escuro, em zona oculta ou em
   * outra cena não está aqui, e por isso nunca vira "chegou". Em vulto ou com
   * outro nome também não: "Bruno chegou" diria quem é o Mercador que apareceu.
   */
  const colleaguesInView = (playerId: string, view: PlayerMapView): Map<string, string> => {
    const found = new Map<string, string>()
    for (const t of view.map.tokens) {
      const owner = ownerOf(t.id)
      if (owner === undefined || owner === playerId || view.fichasSemDono?.has(t.id) === true) continue
      const record = players.get(owner)
      if (record !== undefined) found.set(owner, record.name)
    }
    return found
  }

  /**
   * Por que a espera de `playerId` acaba neste recorte, ou `null` se ela
   * continua. Saiu da cena onde combinou: `left`. Colega esperado (ou,
   * sem nome, qualquer um) que NÃO estava no recorte anterior e está agora:
   * `met`. Prazo passado: `expired`.
   */
  const waitEndFor = (playerId: string, wait: PlayerWait, mapId: string, view: PlayerMapView): FimDaEspera | null => {
    const withWho = (reason: 'expired' | 'left'): FimDaEspera => (wait.who === undefined ? { reason } : { reason, who: wait.who })
    if (wait.mapId !== mapId) return withWho('left')
    const present = colleaguesInView(playerId, view)
    const before = wait.present
    wait.present = new Set(present.keys())
    if (before !== null) {
      for (const [otherId, name] of present) {
        if (before.has(otherId)) continue
        if (wait.who === undefined || normalizeName(name) === normalizeName(wait.who)) return { reason: 'met', who: name }
      }
    }
    return now() >= wait.until ? withWho('expired') : null
  }

  /** Resolve a espera do jogador contra o recorte que vai sair agora; acabou, o aviso vai logo depois do mapa. */
  const settleWait = (playerId: string, mapId: string, view: PlayerMapView): HostMessage[] => {
    const wait = waits.get(playerId)
    if (wait === undefined) return []
    const ended = waitEndFor(playerId, wait, mapId, view)
    if (ended === null) return []
    waits.delete(playerId)
    marcarWaitsEndedInViews()
    // A marca entra no recorte de TODOS: quem já saiu neste broadcast refaz no próximo.
    avancarViewEpoch()
    return [{ type: 'wait.ended', ...ended }]
  }

  /** O que o dono lê da própria espera: o que falta, e não a hora do relógio do host. */
  const waitStateOf = (wait: PlayerWait | undefined): HostMessage => {
    if (wait === undefined) return { type: 'wait.state', wait: null }
    const own: MinhaEspera = { remainingMs: Math.max(0, wait.until - now()) }
    if (wait.who !== undefined) own.who = wait.who
    if (wait.where !== undefined) own.where = wait.where
    return { type: 'wait.state', wait: own }
  }

  const reply = (clientId: string, msg: HostMessage): HostResult => ({ outbound: [{ clientId, msg }] })

  /**
   * DANÇA: o recado (bônus, consequência "no próximo teste") e a pista do
   * desfecho entram no caderno de cada um. O recado acende o não lido em vez
   * de abrir cartão por cima do resultado da dança.
   */
  const aplicarEfeitosDaDanca = (efeitos: EfeitosDaDanca): Outbound[] => {
    const outbound: Outbound[] = []
    for (const nota of efeitos.notas) {
      const note: NoteEntry = { id: randomId(), text: clampNoteText(nota.texto), at: now() }
      rememberNote(nota.playerId, note)
      const clientId = players.get(nota.playerId)?.clientId ?? null // fora do ar: o caderno volta no `notes.book` da entrada
      if (clientId !== null) outbound.push({ clientId, msg: notebookMessage(notebooks.get(nota.playerId) ?? [note], [note.id]) })
    }
    for (const pista of efeitos.pistas) {
      const clue = rememberClue(pista.playerId, pista.fonte, { title: pista.titulo, text: pista.texto, image: null })
      const clientId = players.get(pista.playerId)?.clientId ?? null // fora do ar: a pista volta no `clues.book` da entrada
      if (clientId !== null) outbound.push({ clientId, msg: { type: 'clue.added', clue } })
    }
    return outbound
  }

  /**
   * DANÇA: depois de tudo que pode tirar o último dançarino da pista (o fim
   * dele, a queda, a aba nova, a expulsão), o desfecho sai uma vez só, junto.
   */
  const comDesfechoDaDanca = (result: HostResult): HostResult => {
    // Este resultado já leva um prêmio que esperava, e nada nele mexe na dança aberta.
    if (result.dancaDesfecho !== undefined) return result
    const desfecho = dancaNoHost.concluirSePronta()
    if (desfecho === null) return result
    return { ...result, outbound: [...result.outbound, ...desfecho.outbound, ...aplicarEfeitosDaDanca(desfecho.efeitos)], dancaDesfecho: desfecho.sinal, premioQueEspera: dancaNoHost.guardarPremio }
  }

  /** VOLTO JÁ como o jogador o lê: fora ou não, e se o pedido DELE ainda espera o mestre. Nada de pino nem cena. */
  const awayMessage = (playerId: string): HostMessage =>
    pendingTravels.has(playerId)
      ? { type: 'away', away: awayPlayers.has(playerId), travelPending: true }
      : { type: 'away', away: awayPlayers.has(playerId) }

  /** Jogador que jogava e ficou sem token volta ao lobby; desconectado recebe o estado no resume. */
  const waitingIfLostLast = (playerId: string, wasPlaying: boolean): Outbound[] => {
    if (statusOf(playerId) === 'playing') return []
    // Sem ficha, ele sai da cena: a ficha devolvida (mesmo na cena de antes) é
    // CHEGADA, e o recado mandado enquanto ele aguardava vem no broadcast seguinte.
    noteSceneOf.delete(playerId)
    // A tela dele virou a espera: o recorte que ele tinha não está mais nela.
    // A ficha que volta (mesmo a mesma, na mesma cena) refaz o recorte.
    lastViews.delete(playerId)
    telaDoJogador.delete(playerId)
    // Sem ficha não há quem espere: a tela dele volta à espera do lobby, sem a marca.
    if (waits.delete(playerId)) avancarViewEpoch()
    // A ficha nova, em qualquer cena, é entrada vinda da espera — não "levado".
    toldScene.delete(playerId)
    const clientId = players.get(playerId)?.clientId ?? null // registro ausente = jogador expulso: não há a quem avisar
    if (!wasPlaying || clientId === null) return []
    lostSecretCheckCard.add(playerId)
    // A tela dele vira a espera: quando a ficha voltar, a cena sai inteira de novo.
    forgetSentView(playerId)
    return [{ clientId, msg: { type: 'lobby.waiting' } }]
  }

  /** Os testes secretos abertos que ainda esperam a resposta DELE, para mandar logo depois de um mapa. */
  const pendingSecretChecksFor = (playerId: string, clientId: string): Outbound[] => {
    const outbound: Outbound[] = []
    for (const [id, check] of secretChecks) {
      if (check.open && check.asked.has(playerId) && !check.answers.has(playerId)) {
        outbound.push({ clientId, msg: { type: 'secret.check', id, label: check.label } })
      }
    }
    return outbound
  }

  /**
   * O que vai ao jogador junto com a vista dele. Espera apaga o cartão no
   * cliente (marca); o primeiro mapa depois dela traz os pedidos pendentes de
   * volta, sempre DEPOIS do mapa — sem mapa o cartão não tem onde aparecer.
   */
  const withPendingSecretChecks = (playerId: string, clientId: string, view: HostMessage): Outbound[] => {
    if (view.type !== 'snapshot') {
      if (view.type === 'lobby.waiting') lostSecretCheckCard.add(playerId)
      return [{ clientId, msg: view }]
    }
    if (!lostSecretCheckCard.delete(playerId)) return [{ clientId, msg: view }]
    return [{ clientId, msg: view }, ...pendingSecretChecksFor(playerId, clientId)]
  }

  /** Fecha o teste: `secret.check.closed` a quem foi pedido, está conectado e ainda não respondeu. */
  const closeSecretCheckFor = (checkId: string, check: SecretCheckRecord): Outbound[] => {
    check.open = false
    const outbound: Outbound[] = []
    for (const playerId of inRoomOrder(check.asked)) {
      if (check.answers.has(playerId)) continue
      const clientId = players.get(playerId)?.clientId ?? null
      if (clientId !== null) outbound.push({ clientId, msg: { type: 'secret.check.closed', id: checkId } })
    }
    return outbound
  }

  /**
   * Acima do teto: sai o encerrado ou já respondido por todos mais antigo.
   * Sem nenhum, o mais antigo é encerrado antes de sair — quem ainda devia a
   * resposta recebe o fechamento, e não um cartão que responde para o nada.
   */
  const trimSecretChecks = (): Outbound[] => {
    const outbound: Outbound[] = []
    while (secretChecks.size > MAX_SECRET_CHECKS) {
      const all = [...secretChecks]
      const victim = all.find(([, check]) => isSecretCheckSettled(check)) ?? all[0]
      if (victim === undefined) break
      const [id, check] = victim
      if (check.open) outbound.push(...closeSecretCheckFor(id, check))
      secretChecks.delete(id)
    }
    return outbound
  }

  /**
   * ALARME: leva cada tela ao alarme que ela deve mostrar AGORA. O que ela
   * deve mostrar sai do recorte (`alarmForPlayer`, pela cena da ficha dele);
   * só a diferença viaja — alarme novo para quem não o tem, fim para quem o
   * tem e não deve mais. Quem nunca recebeu não recebe nem o fim: saber que
   * houve um alarme já contaria o que se passa em outra cena. Tela da mesa
   * fica de fora (não é jogador). Chamado depois do snapshot: o aviso chega
   * com o mapa já na tela.
   */
  const syncAlarms = (world: HostWorld): Outbound[] => {
    // Conexão que caiu ou foi trocada no resume não recebe mais nada.
    for (const clientId of [...alarmShown.keys()]) if (!byClient.has(clientId)) alarmShown.delete(clientId)
    const outbound: Outbound[] = []
    for (const [clientId, playerId] of byClient) {
      const scene = statusOf(playerId) === 'playing' ? sceneFor(playerId, world) : null
      const wanted = alarmForPlayer(lerAlarm(), scene?.sceneId ?? null)
      const shown = alarmShown.get(clientId)
      if (wanted !== null) {
        if (wanted.id === shown) continue
        alarmShown.set(clientId, wanted.id)
        outbound.push({ clientId, msg: { type: 'scene.alarm', id: wanted.id, text: wanted.text } })
      } else if (shown !== undefined) {
        alarmShown.delete(clientId)
        outbound.push({ clientId, msg: { type: 'scene.alarm.end', id: shown } })
      }
    }
    return outbound
  }

  /**
   * O nome vai no `from` do sinal: nome que se lê igual ao de OUTRO jogador
   * (mesmo esqueleto: `normalizeName`) ganha ' (2)', ' (3)'... O próprio
   * jogador (resume) não conflita consigo.
   */
  const uniqueName = (wanted: string, playerId: string): string => {
    const taken = new Set([...players.values()].filter((p) => p.playerId !== playerId).map((p) => normalizeName(p.name)))
    if (!taken.has(normalizeName(wanted))) return wanted
    let n = 2
    while (taken.has(normalizeName(`${wanted} (${n})`))) n += 1
    return `${wanted} (${n})`
  }

  /**
   * SALA SECRETA NA TELA DA MESA (caça de 12/11/2026, N3): a memória de quem
   * tinha uma sala secreta FECHADA lembra chão vazio lá dentro. Quando ela não
   * está fechada para a mesa (uma ficha do grupo dentro; o mestre a desmarcou
   * ou apagou), esse chão viraria na TV a lembrança de um interior que aquele
   * jogador nunca viu: o lugar dela não passa da memória dele para a cópia.
   * Memória sem recorte nesta sessão (`secretasFechadas` vazio: mesa retomada,
   * ou jogador que ainda não voltou à cena) não diz qual sala ele via fechada:
   * toda sala aberta para a mesa fica de fora dela.
   */
  const vetoDaMesaPorSalaSecreta = (world: HostWorld, scene: HostScene, pisoDoMapa: MapData): ((memory: PlayerMemory) => RegionPoint[][]) => {
    const olhos = [...players.keys()]
      .filter((playerId) => statusOf(playerId) === 'playing' && sceneFor(playerId, world) === scene)
      .flatMap((playerId) => playerEyeTokens(pisoDoMapa, playerId, ownership, loansFor(playerId)))
    const { abertas, fechadas } = salasSecretasPara(pisoDoMapa, olhos)
    const fechadasNaMesa = new Set(fechadas.map((sala) => sala.id))
    return (memory) => {
      const antes = memory.secretasFechadas
      if (antes === undefined) return abertas.map((sala) => sala.points)
      const veto: RegionPoint[][] = []
      for (const [id, points] of antes) {
        if (fechadasNaMesa.has(id)) continue
        veto.push(points)
        const agora = pisoDoMapa.regions.find((r) => r.id === id)?.points
        if (agora !== undefined && agora !== points) veto.push(agora)
      }
      return veto
    }
  }

  /**
   * TELA DA MESA — o que a TV recebe: a cena escolhida pelo mestre com só o que
   * o GRUPO já viu. Visão = a união da visão de quem está nessa cena agora, cada
   * um com o próprio raio. Memória = a união da memória de todo jogador que já
   * passou por ela (quem viajou deixa o que viu). A memória é juntada numa CÓPIA:
   * a tela nunca escreve na memória de ninguém. Sem cena escolhida, ou com a
   * cena fora do que está aberto, a tela espera.
   * Sai sem `rev` (R0.2b): a mesma tela vai a cada TV com o número dela, carimbado no envio.
   */
  const tableView = (world: HostWorld): TelaMontada => {
    const choice = lerTableSceneChoice()
    const scene = choice === null ? undefined : allScenes(world).find((s) => tableSceneKey(s) === choice)
    if (scene === undefined) {
      guardarVistaDaMesa(null, null, 0)
      return { type: 'lobby.waiting' }
    }
    const map = scene.map
    const merged = createExploration({ width: map.width * map.grid, height: map.height * map.grid, grid: map.grid })
    const doors = new Map<string, DoorState>()
    // Porta que ninguém vê agora aparece como o grupo a viu POR ÚLTIMO, não
    // como a viu quem entrou na sala por último (a ordem de `players`).
    const doorsSeenAt = new Map<string, number>()
    const viewers: GroupViewer[] = []
    // AJUDANTE CONTRATADO: o emprestado sem visão não enxerga pela TV, e sai com o nome público do NPC.
    const loaned = new Map<string, TokenContract>()
    for (const playerId of players.keys()) {
      // Só quem está NESTA cena enxerga por ela; a ficha dele em outra cena não conta.
      if (statusOf(playerId) === 'playing' && sceneFor(playerId, world) === scene) {
        viewers.push({ tokenIds: ownership[playerId] ?? [], visionRadius: tokenRadiusIn(playerId, map) })
        for (const [tokenId, contrato] of loansFor(playerId)) loaned.set(tokenId, contrato)
      }
    }
    // PISOS NA MESMA CENA: a TV mostra um piso só (o do grupo, `pisoDoGrupo`),
    // e junta só a memória DESSE piso — o explorado do 1º piso abriria no
    // térreo, no mesmo lugar do plano, o que ninguém viu lá.
    const pisoDaMesa = pisoDoGrupo(map, viewers, loaned)
    const vetoDaSalaSecreta = vetoDaMesaPorSalaSecreta(world, scene, mapaDoPiso(map, pisoDaMesa))
    for (const playerId of players.keys()) {
      const memory = existingMemory(playerId, map, pisoDaMesa)
      if (memory === undefined) continue
      mergeExploration(merged, memory.exp, vetoDaSalaSecreta(memory))
      for (const [wallId, door] of memory.doors) {
        const seenAt = memory.doorSeen.get(wallId) ?? 0
        if (seenAt < (doorsSeenAt.get(wallId) ?? -1)) continue
        doors.set(wallId, door)
        doorsSeenAt.set(wallId, seenAt)
      }
    }
    // A marca do guarda (?, !) conta a ficha de qualquer jogador, não só a de quem está no grupo da TV —
    // desde que a própria TV a receba (o recorte descarta a da névoa, secreta, em zona oculta ou sob teto).
    // MAPA DE CONTINENTE: a TV desenha o pino de cada ficha de jogador, mas sem a
    // cor automática de cada um (`corDoDono: false`): na mesa ela denunciaria quem
    // é quem, como a do sinal (`SIGNAL_NEUTRAL_COLOR`). A "Cor" da ficha vale.
    const pinoOf = coresDosPinos(map, ownership, { corDoDono: false })
    const pastilhas = pastilhasDoMapa(map, world)
    const mapaDaMesa = comAAtmosfera(options, mapaComAsAurasDasFormas(mapaComOsEfeitos(map, efeitosDasFichasDoMapa(map, pastilhas)), aurasDoMapa(map, world)))
    const view = filterMapForGroup(mapaDaMesa, viewers, merged, doors, allPlayerTokens(ownership), {
      pinAudiences,
      loans: loaned,
      pinoOf,
      barras: barrasDoMapa(map, world),
      formas: formasDoMapa(map, world),
      pastilhas,
      // PRELÚDIO: a tela da mesa é de todos, então só o revelado a todos.
      preludio: leitorDaMesa(),
    })
    // Mesmas regras de `snapshotFor`: a visão de agora entra na memória que
    // viaja, fora de zona oculta (a sala secreta fechada é chão vazio, N3: o
    // recorte do grupo responde "não explorado" lá dentro), e o interior de
    // prédio de teto fechado para o grupo sai dela.
    markRings(merged, view.vision, view.blocked)
    forgetInside(merged, view.roofs)
    const snapshot: TelaSemRev = { type: 'snapshot', map: view.map, vision: view.vision, explored: encodeExploration(merged), ownTokens: [], concealed: view.concealed, ...(map.mundo && { place: LUGAR_DA_MESA_NO_MUNDO }) }
    // ZONA DE PERIGO: o que o GRUPO enxerga agora, mesma regra do jogador.
    if (view.hazards.length > 0) snapshot.hazards = view.hazards
    // GATILHO DE ÁREA: o revelado, mesma regra do jogador.
    if (view.gatilhos.length > 0) snapshot.gatilhos = view.gatilhos
    // PORTAS POR ATRAVESSAR: as do GRUPO (o outro lado na névoa para a memória juntada da mesa).
    const porAtravessar = porAtravessarNoFio(view)
    if (porAtravessar.length > 0) snapshot.porAtravessar = porAtravessar
    guardarVistaDaMesa(scene, view, pisoDaMesa)
    return snapshot
  }

  /**
   * GATILHO DE ÁREA — quem ENTROU numa área marcada desde o último broadcast
   * (`newAreaTriggerEntries`). Só ficha de JOGADOR conta. O aviso é SÓ do
   * mestre: o jogador não recebe mensagem nenhuma — ele só vê a área depois
   * que o mestre revela, e isso viaja no snapshot (`view.gatilhos`). Quem vai
   * no túnel do trem não pisa no que está em cima dele: na saída, entra só onde saiu.
   */
  const triggerEntriesIn = (world: HostWorld): AreaTriggerEntryNotice[] => {
    const entries: AreaTriggerEntryNotice[] = []
    const ownerOf = new Map<string, string>()
    for (const [playerId, ids] of Object.entries(ownership)) for (const id of ids) ownerOf.set(id, playerId)
    const playerTokens = [...ownerOf.keys()]
    for (const scene of allScenes(world)) {
      const key = sceneKey(scene)
      const presence = areaTriggerPresence(semQuemVaiNoTunel(scene.map), playerTokens)
      const before = triggerSeen.get(key)
      triggerSeen.set(key, presence)
      for (const entry of newAreaTriggerEntries(before, presence)) {
        const playerId = ownerOf.get(entry.tokenId)
        const record = playerId === undefined ? undefined : players.get(playerId)
        const token = scene.map.tokens.find((t) => t.id === entry.tokenId)
        const region = scene.map.regions.find((r) => r.id === entry.regionId)
        if (record === undefined || token === undefined || region === undefined) continue
        entries.push({
          playerName: record.name,
          tokenName: token.name,
          kind: entry.kind,
          areaName: regionAreaName(region),
          ...(scene === world.open ? {} : { sceneName: scene.name }),
        })
      }
    }
    return entries
  }

  /**
   * ZONA DE PERIGO — quem ENTROU num perigo desde o último broadcast: a ficha
   * andou para dentro, ou o perigo avançou sobre ela. Só ficha de JOGADOR
   * conta (NPC no fogo não avisa ninguém). O dono recebe `hazard.entered`,
   * e só ele, e só se está jogando nessa cena; o mestre recebe a linha em
   * `hazardEntries`, com o nome da cena quando ela não é a aberta no editor.
   * No túnel do trem ninguém pisa no perigo de cima; na saída, entra só onde saiu.
   */
  /**
   * O recorte deste jogador admite que a ficha está neste perigo: a sala não é
   * escondida pelo mestre (`PlayerMapView.hazardsHere`). Usa a memória que já
   * existe, sem criar.
   */
  const seesHazardAround = (playerId: string, map: MapData, token: Token, kind: HazardKind): boolean => {
    const memory = existingMemory(playerId, map)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory?.exp, memory?.doors, undefined, undefined, loansFor(playerId))
    return view.hazardsHere.some((h) => h.tokenId === token.id && h.kind === kind)
  }

  const hazardEntriesIn = (world: HostWorld): { outbound: Outbound[]; entries: HazardEntryNotice[] } => {
    const outbound: Outbound[] = []
    const entries: HazardEntryNotice[] = []
    const ownerOf = new Map<string, string>()
    for (const [playerId, ids] of Object.entries(ownership)) for (const id of ids) ownerOf.set(id, playerId)
    const playerTokens = [...ownerOf.keys()]
    for (const scene of allScenes(world)) {
      const key = sceneKey(scene)
      const presence = hazardPresence(semQuemVaiNoTunel(scene.map), playerTokens)
      const before = hazardSeen.get(key)
      hazardSeen.set(key, presence)
      for (const entry of newHazardEntries(before, presence)) {
        const playerId = ownerOf.get(entry.tokenId)
        const record = playerId === undefined ? undefined : players.get(playerId)
        const token = scene.map.tokens.find((t) => t.id === entry.tokenId)
        if (playerId === undefined || record === undefined || token === undefined) continue
        entries.push({ playerName: record.name, tokenName: token.name, kind: entry.kind, ...(scene === world.open ? {} : { sceneName: scene.name }) })
        if (record.clientId === null || statusOf(playerId) !== 'playing' || sceneFor(playerId, world) !== scene) continue
        // O aviso diz o TIPO do perigo: só sai se o recorte dele já mostra esse
        // perigo em volta da ficha. Fogo pintado em sala secreta ou sob zona
        // oculta continua escondido — o mestre lê, o jogador não.
        if (!seesHazardAround(playerId, scene.map, token, entry.kind)) continue
        outbound.push({ clientId: record.clientId, msg: { type: 'hazard.entered', kind: entry.kind } })
      }
    }
    return { outbound, entries }
  }

  function handleTableJoin(clientId: string, msg: JoinMessage, world: HostWorld): HostResult {
    if (msg.code !== options.code) return reply(clientId, { type: 'error', reason: 'bad_code' })
    // O código todo jogador tem; a chave só vai no link da TV. Sem ela, um
    // jogador viraria tela e veria a cena escolhida (e quem está nela) mesmo
    // estando em outra.
    if (msg.tableKey !== tableKey) return reply(clientId, { type: 'error', reason: 'bad_table_key' })
    if (tableClients.size >= MAX_TABLE_SCREENS) return reply(clientId, { type: 'error', reason: 'table_full' })
    tableClients.add(clientId)
    const vista = tableView(world)
    avistamentoNaMesa(world, vista)
    const tela = reply(clientId, revPorConexao.carimbarTela(clientId, vista))
    return { ...tela, outbound: [...tela.outbound, ...tremNaEntrada(clientId, world)] }
  }

  /**
   * "Fichas ocupam espaço" só conta ficha que o jogador ENXERGA agora: o
   * recorte dele (`filterMapForPlayer`), o mesmo que o snapshot manda. Ficha
   * oculta, secreta, em zona oculta ou na névoa não recusa — "Lugar ocupado"
   * ali contaria que existe alguém onde ele não vê. Sem a regra ligada, nem
   * calcula o recorte. Usa a memória que já existe, sem criar nem reordenar.
   * O colega que passa por baixo, no túnel do trem, não tem lugar no chão.
   */
  const occupantsSeenBy = (playerId: string, map: MapData): readonly Token[] | undefined => {
    if (!tokensOccupy(map)) return undefined
    const memory = existingMemory(playerId, map)
    const { tokens } = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory?.exp, memory?.doors, undefined, undefined, loansFor(playerId)).map
    const noChao = quemPisaNoChao(map, tokens.map((t) => t.id))
    return tokens.filter((t) => noChao.has(t.id))
  }

  /**
   * RESPOSTA AO TESTE SECRETO: só conta de quem foi pedido, com o teste
   * aberto e na primeira vez. Id inventado, pedido de outro, repetida ou
   * depois de encerrar morrem em silêncio — responder "recusado" só ensinaria
   * que o teste existe. Nada volta a jogador nenhum: o resultado é do mestre.
   */
  function handleSecretCheckAnswer(clientId: string, msg: SecretCheckAnswerMessage): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const check = secretChecks.get(msg.id)
    const record = players.get(playerId)
    if (check === undefined || record === undefined || !check.open) return { outbound: [] }
    if (!check.asked.has(playerId) || check.answers.has(playerId)) return { outbound: [] }
    check.answers.set(playerId, msg.result)
    return { outbound: [], secretCheckAnswer: { checkId: msg.id, playerId, playerName: record.name, label: check.label, result: msg.result } }
  }

  /**
   * ENCONTRO MARCADO: "espero aqui". Só quem está numa cena (a espera é DELA:
   * sair de lá a encerra). Uma por jogador: a nova substitui a de antes. A
   * resposta é só para ele; os colegas veem a marca no broadcast que o
   * integrador refaz (`waitsChanged`).
   */
  function handleWaitSet(clientId: string, msg: WaitSetMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const scene = statusOf(playerId) === 'playing' ? sceneFor(playerId, world) : null
    if (scene === null) return reply(clientId, waitStateOf(undefined))
    const wait: PlayerWait = { until: now() + msg.minutes * MS_POR_MINUTO, mapId: scene.map.id, present: null }
    if (msg.who !== undefined) wait.who = msg.who
    if (msg.where !== undefined) wait.where = msg.where
    waits.set(playerId, wait)
    // A marca entra no recorte de TODOS: o broadcast que o integrador refaz não pode pular ninguém.
    avancarViewEpoch()
    return { outbound: [{ clientId, msg: waitStateOf(wait) }], waitsChanged: true }
  }

  /** "Parar de esperar". Sem espera, só confirma (a tela dele pode estar atrasada). */
  function handleWaitClear(clientId: string): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const had = waits.delete(playerId)
    const result = reply(clientId, waitStateOf(undefined))
    if (!had) return result
    avancarViewEpoch()
    return { ...result, waitsChanged: true }
  }

  return {
    waitingIfLostLast, waitingTokenIds, settleWait, reply, awayMessage, occupantsSeenBy, waitStateOf, withPendingSecretChecks,
    syncAlarms, uniqueName, handleTableJoin, handleSecretCheckAnswer, handleWaitSet, handleWaitClear, comDesfechoDaDanca,
    tableView, hazardEntriesIn, triggerEntriesIn, trimSecretChecks, closeSecretCheckFor,
  }
}
