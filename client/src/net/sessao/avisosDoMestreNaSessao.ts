import { toWorld, allScenes, type HostScene, type HostWorld } from './mundoDaSessao'
import { type Outbound, type PlayerStatus } from './tiposDosPedidos'
import { clampNoteText, type NoteEntry, AWAY_NOTES_MAX, clampAlarmText, clampSecretCheckLabel, type HostMessage } from '../protocol'
import { MAX_SCENE_NOTES } from './limitesDaSessao'
import { clampNoiseRangeCells } from '../../lib/noise'
import { cenaComVida, fichasQueOuviram, ondaDoRuidoDoMestre } from '../../lib/vida/ruidoDoMestre'
import { noiseCueForPlayer, abaloSetaForPlayer, type SceneAlarm } from '../../lib/fogFilter'
import { type AbaloContagem, type AbaloFaixa, faixaDoAbalo } from '../../lib/abalo'
import { type MapData } from '../../types/map'
import { dentroDoMapa } from '../../regras/bordaDoMapa'
import { type SecretCheckRecord, type PlayerRecord } from './registrosDaSessao'
import { type HostSession } from '../contratoDaSessao'

// AVISOS DO MESTRE NA SESSÃO: a mesa, a pausa e o que o mestre avisa a quem joga.
// A cena da mesa (setTableScene, tableScreens, isTable, tableKey), a cena pausada, o
// laser do mestre, a nota da cena e a do jogador, o alarme, o barulho, o teste secreto,
// o abalo e os raios de visão das fichas (tokenVisionRadii).
// Saiu do objeto da sessão em hostSession.ts (Fase 3).

export interface ContextoDosAvisosDoMestre {
  tableClients: Set<string>
  tableKey: string
  pausedScenes: Set<string>
  byClient: Map<string, string>
  pausedUpdate: (clientId: string, playerId: string, world: HostWorld) => Outbound[]
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  randomId: () => string
  now: () => number
  lastNoteByScene: Map<string, NoteEntry>
  rememberNote: (playerId: string, note: NoteEntry) => void
  noteSceneOf: Map<string, string | null>
  noteMessage: (note: NoteEntry) => HostMessage
  players: Map<string, PlayerRecord>
  awayNotes: Map<string, NoteEntry[]>
  syncAlarms: (world: HostWorld) => Outbound[]
  pendingNotes: Map<string, NoteEntry>
  onlyYouMessage: (note: NoteEntry) => HostMessage
  ownership: Record<string, string[]>
  secretChecks: Map<string, SecretCheckRecord>
  trimSecretChecks: () => Outbound[]
  inRoomOrder: (chosen: ReadonlySet<string>) => string[]
  closeSecretCheckFor: (checkId: string, check: SecretCheckRecord) => Outbound[]
  tokenRadiusIn: (playerId: string, map: MapData) => ((tokenId: string) => number)
  lerTableSceneChoice: () => string | null
  definirTableSceneChoice: (key: string | null) => void
  lerAlarm: () => SceneAlarm | null
  definirAlarm: (valor: SceneAlarm | null) => void
}

export function criarAvisosDoMestreNaSessao(ctx: ContextoDosAvisosDoMestre) {
  const {
    tableClients, tableKey, pausedScenes, byClient, pausedUpdate, statusOf, sceneFor, randomId, now, lastNoteByScene, rememberNote,
    noteSceneOf, noteMessage, players, awayNotes, syncAlarms, pendingNotes, onlyYouMessage, ownership, secretChecks,
    trimSecretChecks, inRoomOrder, closeSecretCheckFor, tokenRadiusIn,
    lerTableSceneChoice, definirTableSceneChoice, lerAlarm, definirAlarm,
  } = ctx

  const metodosDosAvisos: Pick<HostSession, 'setTableScene' | 'tableScene' | 'tableScreens' | 'isTable' | 'tableKey' | 'setScenePaused' | 'isScenePaused' | 'laser' | 'sceneNote' | 'sceneAlarm' | 'endAlarm' | 'activeAlarm' | 'playerNote' | 'noise' | 'secretCheck' | 'closeSecretCheck' | 'secretChecks' | 'abalo' | 'tokenVisionRadii'> = {
    setTableScene(key) {
      definirTableSceneChoice(key)
    },

    tableScene() {
      return lerTableSceneChoice()
    },

    tableScreens() {
      return tableClients.size
    },

    isTable(clientId) {
      return tableClients.has(clientId)
    },

    tableKey() {
      return tableKey
    },

    setScenePaused(sceneId, paused, source) {
      if (paused) pausedScenes.add(sceneId)
      else pausedScenes.delete(sceneId)
      const world = toWorld(source)
      const outbound: Outbound[] = []
      // Só quem está na cena muda; os outros saem sem mensagem pelo "mudou?".
      for (const [clientId, playerId] of byClient) outbound.push(...pausedUpdate(clientId, playerId, world))
      return { outbound }
    },

    isScenePaused(sceneId) {
      return pausedScenes.has(sceneId)
    },

    laser(message, source) {
      const world = source === undefined ? null : toWorld(source)
      const outbound: Outbound[] = []
      // O MAPA ACABA NA BORDA: o que o mestre risca do lado de fora não aponta nada para elas.
      const msg = 'points' in message && world !== null ? { ...message, points: message.points.filter((p) => dentroDoMapa(world.open.map, p)) } : message
      if ('points' in msg && msg.points.length === 0) return { outbound }
      for (const [clientId, playerId] of byClient) {
        if (statusOf(playerId) !== 'playing') continue
        // Sem cena (`null`) também fica de fora: não está no mapa em que o mestre aponta.
        if (world !== null && sceneFor(playerId, world) !== world.open) continue
        outbound.push({ clientId, msg })
      }
      return { outbound }
    },

    sceneNote(sceneId, text, source, recipients) {
      const clamped = clampNoteText(text)
      if (clamped.trim().length === 0) return { outbound: [] }
      const chosen = recipients === undefined ? null : new Set(recipients)
      const world = toWorld(source)
      // Um id por recado, igual para todos da cena: o jogador troca o cartão
      // aberto pelo recado novo, e o mesmo recado não duplica.
      const note: NoteEntry = { id: randomId(), text: clamped, at: now() }
      // Guardado mesmo sem ninguém lá agora: quem chegar depois recebe. O
      // recado para ESCOLHIDOS não: ele não é da cena, e quem chegasse ou
      // voltasse depois leria o que o mestre mandou só a outros. Ele fica só
      // no caderno de quem recebeu.
      if (chosen === null) {
        lastNoteByScene.delete(sceneId)
        lastNoteByScene.set(sceneId, note)
        for (const oldest of lastNoteByScene.keys()) {
          if (lastNoteByScene.size <= MAX_SCENE_NOTES) break
          lastNoteByScene.delete(oldest)
        }
      }
      const outbound: Outbound[] = []
      for (const [clientId, playerId] of byClient) {
        if (statusOf(playerId) !== 'playing') continue
        if (chosen !== null && !chosen.has(playerId)) continue
        // A cena de CADA jogador, não a aberta no editor: o mestre pode estar
        // olhando a Cripta e mandar recado para o Salão.
        if (sceneFor(playerId, world)?.sceneId !== sceneId) continue
        rememberNote(playerId, note)
        // Já recebeu aqui: o broadcast seguinte não repete como "chegada".
        noteSceneOf.set(playerId, sceneId)
        outbound.push({ clientId, msg: noteMessage(note) })
      }
      // FORA DO AR: a mesma regra de cena (a DELE, por `sceneFor`), para quem
      // caiu. Recado de outra cena nunca entra na fila de ninguém.
      for (const record of players.values()) {
        if (record.clientId !== null || statusOf(record.playerId) !== 'playing') continue
        if (sceneFor(record.playerId, world)?.sceneId !== sceneId) continue
        rememberNote(record.playerId, note)
        awayNotes.set(record.playerId, [...(awayNotes.get(record.playerId) ?? []), note].slice(-AWAY_NOTES_MAX))
      }
      return { outbound }
    },

    sceneAlarm(sceneIds, text, source) {
      const clamped = clampAlarmText(text)
      if (clamped.trim().length === 0) return { outbound: [] }
      const world = toWorld(source)
      // Só cenas que existem neste mundo, sem repetição, na ordem que o mestre deu.
      const known = new Set(allScenes(world).flatMap((scene) => (scene.sceneId === null ? [] : [scene.sceneId])))
      const chosen = [...new Set(sceneIds)].filter((sceneId) => known.has(sceneId))
      if (chosen.length === 0) return { outbound: [] }
      definirAlarm({ id: randomId(), text: clamped, sceneIds: chosen })
      return { outbound: syncAlarms(world) }
    },

    endAlarm(source) {
      if (lerAlarm() === null) return { outbound: [] }
      definirAlarm(null)
      return { outbound: syncAlarms(toWorld(source)) }
    },

    activeAlarm() {
      const ativo = lerAlarm()
      return ativo === null ? null : { id: ativo.id, text: ativo.text, sceneIds: [...ativo.sceneIds] }
    },

    playerNote(playerId, text, source) {
      const record = players.get(playerId)
      const clamped = clampNoteText(text)
      if (record === undefined || clamped.trim().length === 0) return { outbound: [], delivery: null }
      const note: NoteEntry = { id: randomId(), text: clamped, at: now() }
      const clientId = record.clientId
      // Sai agora só com ele conectado E com mapa na tela (jogando, numa cena):
      // é a mesma regra do cliente, que fora disso descartaria o recado.
      if (clientId === null || statusOf(playerId) !== 'playing' || sceneFor(playerId, toWorld(source)) === null) {
        pendingNotes.set(playerId, note)
        return { outbound: [], delivery: 'queued' }
      }
      // Recado entregue agora substitui qualquer guardado: o cartão dele mostra um por vez.
      pendingNotes.delete(playerId)
      // CADERNO: lido agora, fica no caderno dele — a volta pelo resume o traz de novo no `notes.book`.
      rememberNote(playerId, note)
      return { outbound: [{ clientId, msg: onlyYouMessage(note) }], delivery: 'sent' }
    },

    noise(x, y, rangeCells, source, opcoes) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return { outbound: [], ruidoOuvidoPor: [] }
      const world = toWorld(source)
      const scene = world.open
      const alcance = clampNoiseRangeCells(rangeCells)
      const rangePx = alcance * scene.map.grid
      // R3.3: numa cena com vida, quem ouve é a onda (a mesma dos NPCs); fora dela, a linha reta de antes.
      const naOnda = cenaComVida(scene.map) ? ondaDoRuidoDoMestre(scene.map, { x, y }, alcance, opcoes) : null
      const id = randomId()
      const outbound: Outbound[] = []
      const ruidoOuvidoPor: string[] = []
      for (const [clientId, playerId] of byClient) {
        if (statusOf(playerId) !== 'playing') continue
        // A cena DELE, não a do editor: quem está na Cripta não ouve o Salão,
        // mesmo com a ficha na mesma coordenada.
        if (sceneFor(playerId, world) !== scene) continue
        if (naOnda !== null && fichasQueOuviram(scene.map, new Set(ownership[playerId] ?? []), naOnda, opcoes?.piso ?? 0).length === 0) continue
        const dir = noiseCueForPlayer(scene.map, playerId, ownership, { x, y }, rangePx)
        if (dir === null) continue
        outbound.push({ clientId, msg: { type: 'noise', id, dir } })
        if (!ruidoOuvidoPor.includes(playerId)) ruidoOuvidoPor.push(playerId)
      }
      return { outbound, ruidoOuvidoPor }
    },

    secretCheck(label, playerIds) {
      const clamped = clampSecretCheckLabel(label)
      if (clamped.length === 0) return { outbound: [] }
      // Só quem está na sala e joga: quem aguarda não tem mapa onde o cartão apareça.
      const asked = new Set(playerIds.filter((playerId) => players.has(playerId) && statusOf(playerId) === 'playing'))
      if (asked.size === 0) return { outbound: [] }
      const id = randomId()
      secretChecks.set(id, { label: clamped, asked, answers: new Map(), open: true })
      // O fechamento de um teste apagado sai ANTES do pedido novo: o cliente
      // mostra um cartão por vez, e o novo não pode ser apagado pelo aviso velho.
      const outbound: Outbound[] = trimSecretChecks()
      // Um a um, pela lista do próprio teste: cada escolhido recebe só o id e
      // o nome — nunca quem mais foi escolhido. Quem caiu recebe ao voltar.
      for (const playerId of inRoomOrder(asked)) {
        const clientId = players.get(playerId)?.clientId ?? null
        if (clientId !== null) outbound.push({ clientId, msg: { type: 'secret.check', id, label: clamped } })
      }
      return { outbound, secretCheckId: id }
    },

    closeSecretCheck(checkId) {
      const check = secretChecks.get(checkId)
      if (check === undefined || !check.open) return { outbound: [] }
      return { outbound: closeSecretCheckFor(checkId, check) }
    },

    secretChecks() {
      return [...secretChecks].map(([id, check]) => ({
        id,
        label: check.label,
        asked: inRoomOrder(check.asked),
        answers: Object.fromEntries(check.answers),
        open: check.open,
      }))
    },
    abalo(origem, textos, vizinhas, source) {
      const world = toWorld(source)
      const vizinhasSet = new Set(vizinhas)
      const porFaixa: AbaloContagem = { perto: 0, andar: 0, longe: 0 }
      // Um recado por FAIXA, igual para todos dela: nasce na primeira entrega, e faixa vazia nem ganha id.
      const notas = new Map<AbaloFaixa, NoteEntry | null>()
      const notaDa = (faixa: AbaloFaixa): NoteEntry | null => {
        const pronta = notas.get(faixa)
        if (pronta !== undefined) return pronta
        const text = clampNoteText(textos[faixa])
        const nota = text.trim().length === 0 ? null : { id: randomId(), text, at: now() }
        notas.set(faixa, nota)
        return nota
      }
      const ponto = origem.x !== undefined && origem.y !== undefined && Number.isFinite(origem.x) && Number.isFinite(origem.y) ? { x: origem.x, y: origem.y } : null
      const outbound: Outbound[] = []
      for (const [clientId, playerId] of byClient) {
        if (statusOf(playerId) !== 'playing') continue
        // A cena de CADA jogador (a da ficha dele); sem cena, ele aguarda e não ouve nada.
        const scene = sceneFor(playerId, world)
        if (scene === null) continue
        const faixa = faixaDoAbalo(scene.sceneId, origem.sceneId, vizinhasSet)
        const nota = notaDa(faixa)
        if (nota === null) continue
        rememberNote(playerId, nota)
        porFaixa[faixa] += 1
        const forte = faixa === 'perto'
        // Só o rumo, visto da ficha que o recorte dele leva; o ponto nunca viaja.
        const seta = forte && ponto !== null ? abaloSetaForPlayer(scene.map, playerId, ownership, ponto) : null
        const msg: HostMessage = seta === null ? { type: 'abalo', id: nota.id, text: nota.text, at: nota.at, forte } : { type: 'abalo', id: nota.id, text: nota.text, at: nota.at, forte, seta }
        outbound.push({ clientId, msg })
      }
      return { outbound, porFaixa }
    },

    tokenVisionRadii(map) {
      const radii = new Map<string, number>()
      for (const playerId of players.keys()) {
        const radiusOf = tokenRadiusIn(playerId, map)
        for (const tokenId of ownership[playerId] ?? []) {
          const radius = radiusOf(tokenId)
          const current = radii.get(tokenId)
          radii.set(tokenId, current === undefined ? radius : Math.min(current, radius))
        }
      }
      return radii
    },
  }

  return { metodosDosAvisos }
}
