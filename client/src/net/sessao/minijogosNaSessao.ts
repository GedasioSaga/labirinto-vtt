import { type DancaPlayerMessage } from '../protocoloDaDanca'
import { type HostResult } from './resultadoDaSessao'
import { type FogoPlayerMessage, type FogoMotivoDaRecusa } from '../protocoloDoFogo'
import { type HostWorld, type HostScene, sceneKey, allScenes, type HostMapSource, toWorld } from './mundoDaSessao'
import { pinoDeMinigameDoMapa, pinoDoConvite, pinoDoConviteEmQualquerCena } from '../../lib/desafios'
import { MINIGAME_PADRAO } from '../../minigames/danca/tipos'
import { ALAVANCA_JOGADORES_MAX } from '../../minigames/alavanca/tipos'
import { DANCA_PARTICIPANTES_MAX } from '../protocoloDaDanca'
import { FOGO_PARTICIPANTES_MAX } from '../protocoloDoFogo'
import { BOLHA_PARTICIPANTES_MAX } from '../protocoloDaBolha'
import { PESCA_PARTICIPANTES_MAX } from '../protocoloDaPesca'
import { TIRO_PARTICIPANTES_MAX } from '../protocoloDoTiro'
import type { HostSession } from '../contratoDaSessao'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { alcancaPino } from '../../regras/alcance'
import { alcancePeloObjeto } from '../../lib/obstaculosDeObjeto'
import { copiarMinigame } from '../../lib/pins'
import { type BolhaPlayerMessage, type BolhaMotivoDaRecusa } from '../protocoloDaBolha'
import type { AlavancaPlayerMessage, AlavancaMotivoDaRecusa } from '../protocoloDaAlavanca'
import { linkedDoorOf } from '../../lib/lever'
import type { AlquimiaPlayerMessage } from '../protocoloDaAlquimia'
import { type PescaPlayerMessage, type PescaMotivoDaRecusa } from '../protocoloDaPesca'
import { type JogoDeMesaPlayerMessage, type MotivoDaRecusaDeMesa, JOGO_DE_MESA_REF_DO_MESTRE, type JogoDeMesaDesafiarMessage } from '../protocoloDoJogoDeMesa'
import { ehMesaDeJogo } from '../../lib/mesasDeJogo'
import { fichaAlcancaObjeto } from '../objetoNoHost'
import { congeladaPresaA } from '../../lib/congelar'
import { type JogadorNaMesa, type PessoaNaMesa } from '../jogoDeMesaNoHost'
import { type TiroPlayerMessage, type TiroMotivoDaRecusa } from '../protocoloDoTiro'
import type { MinigameTiro } from '../../minigames/tiro/tipos'
import { type PlayerRecord } from './registrosDaSessao'
import type { TokenContract, MapData } from '../../types/map'
import { type AppliedItems, type PlayerStatus } from './tiposDosPedidos'
import { type PlayerMemory } from '../memoriaNoHost'
import { type HostMessage } from '../protocol'
import type { DancaNoHost } from '../dancaNoHost'
import type { FogoNoHost } from '../fogoNoHost'
import type { BolhaNoHost } from '../bolhaNoHost'
import type { AlavancaNoHost } from '../alavancaNoHost'
import type { AlquimiaNoHost } from '../alquimiaNoHost'
import type { CassinoNoHost } from '../cassinoNoHost'
import type { KenoNoHost } from '../kenoNoHost'
import type { BingoNoHost } from '../bingoNoHost'
import type { PachinkoNoHost } from '../pachinkoNoHost'
import type { ItemParaDar } from '../../lib/items'
import type { Sorteio } from '../../lib/jogosDeMesa/sorteio'
import type { PescaNoHost } from '../pescaNoHost'
import type { PecaDoAcervo } from '../../puzzles/tipos'
import { criarAlquimiaNaSessao } from './alquimiaNaSessao'
import { criarCassinoNaSessao } from './cassinoNaSessao'
import type { TiroNoHost } from '../tiroNoHost'
import type { JogoDeMesaNoHost } from '../jogoDeMesaNoHost'
import { quemPisaNoChao } from '../../regras/ferrovia/naCena'

// OS MINIJOGOS NA SESSÃO: o pedido e as jogadas de dança, fogo, bolha, alavanca,
// pesca, jogo de mesa e tiro que chegam do jogador. Quem guarda cada partida é o
// `<jogo>NoHost`; aqui só se confere quem pede e se ele alcança o pino. Saiu de
// hostSession.ts (Fase 3).

/** JOGOS DE MESA: o mestre ocupa lugar sem ficha nem conexão; joga pela ponte. */
export const MESTRE_NA_MESA: PessoaNaMesa = { tipo: 'mestre' }

export interface ContextoDosMinijogos {
  players: Map<string, PlayerRecord>
  byClient: Map<string, string>
  ownership: Record<string, string[]>
  pinAudiences: Map<string, Set<string>>
  dancaNoHost: DancaNoHost
  fogoNoHost: FogoNoHost
  bolhaNoHost: BolhaNoHost
  alavancaNoHost: AlavancaNoHost
  alquimiaNoHost: AlquimiaNoHost
  cassinoNoHost: CassinoNoHost
  kenoNoHost: KenoNoHost
  bingoNoHost: BingoNoHost
  pachinkoNoHost: PachinkoNoHost
  /** O gerador do cassino: o do sistema, ou o da semente do teste. */
  sorteioDoCassino: Sorteio
  /** O item do Acervo como ele pode ir a ela: o de um verbete oculto vai como "Item desconhecido". */
  premioDoCassino: (itemId: string) => ItemParaDar | null
  randomId: () => string
  /** O recorte que está na tela de cada um. */
  telaDoJogador: ReadonlyMap<string, MapData>
  /** O `viewEpoch += 1` do closure (é `let`): todas as telas saem de novo no próximo envio. */
  avancarViewEpoch: () => void
  pescaNoHost: PescaNoHost
  tiroNoHost: TiroNoHost
  jogoDeMesaNoHost: JogoDeMesaNoHost
  emBatalha: (scene: HostScene) => boolean
  /** O item do acervo pelo id, como vai para a mochila; `null` = não está lá. */
  pecaDoAcervo: (itemId: string) => PecaDoAcervo | null
  autoriaDosItens: (playerId: string) => Pick<AppliedItems, 'autoria'>
  loansFor: (playerId: string) => Map<string, TokenContract>
  tokenRadiusIn: (playerId: string, map: MapData) => ((tokenId: string) => number)
  statusOf: (playerId: string) => PlayerStatus
  memoryFor: (playerId: string, map: MapData, world: HostWorld) => PlayerMemory
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  inPausedScene: (scene: HostScene | null) => boolean
  backgroundSceneId: (scene: HostScene, world: HostWorld) => { sceneId?: string }
  reply: (clientId: string, msg: HostMessage) => HostResult
  inRoomOrder: (chosen: ReadonlySet<string>) => string[]
}

export function criarMinijogosNaSessao(ctx: ContextoDosMinijogos) {
  const { players, byClient, ownership, pinAudiences, dancaNoHost, fogoNoHost, bolhaNoHost, alavancaNoHost, pescaNoHost, tiroNoHost, jogoDeMesaNoHost, loansFor, tokenRadiusIn, statusOf, memoryFor, sceneFor, inPausedScene, emBatalha, backgroundSceneId, reply, inRoomOrder } = ctx

  /**
   * DANÇA: pronto, lote de toques, placar final e desistência. Quem confere sessão, fase e
   * participante é `dancaNoHost`; o que não vale morre calado.
   */
  function handleDanca(clientId: string, msg: DancaPlayerMessage): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (msg.type === 'danca.pronto') return { outbound: dancaNoHost.pronto(playerId, msg) }
    if (msg.type === 'danca.toques') return { outbound: dancaNoHost.toques(playerId, msg) }
    if (msg.type === 'danca.desistir') return { outbound: dancaNoHost.desistir(playerId, msg) }
    const deNovo = dancaNoHost.premioDeNovo(playerId, msg)
    if (deNovo !== null) return { outbound: deNovo.outbound, dancaDesfecho: deNovo.sinal, premioQueEspera: dancaNoHost.guardarPremio }
    return { outbound: dancaNoHost.fim(playerId, msg) }
  }

  /**
   * FOGO NA FLORESTA: pronto, entradas, hash, placar e desistência. Quem confere sessão,
   * fase e participante é `fogoNoHost`; o que não vale morre calado. As
   * entradas não saem daqui: esperam o repasse (`repassarFogo`).
   */
  function handleFogo(clientId: string, msg: FogoPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    switch (msg.type) {
      case 'fogo.pedir':
        return pedirFogo(clientId, playerId, msg.pinId, world)
      case 'fogo.pronto':
        return { outbound: fogoNoHost.pronto(playerId, msg) }
      case 'fogo.entradas':
        return { outbound: fogoNoHost.entradas(playerId, msg) }
      case 'fogo.hash':
        return { outbound: fogoNoHost.hash(playerId, msg) }
      case 'fogo.fim':
        return { outbound: fogoNoHost.fim(playerId, msg) }
      case 'fogo.desistir':
        return { outbound: fogoNoHost.desistir(playerId, msg) }
    }
  }

  /**
   * FOGO "Apagar o fogo" no cartão do pino: um incêndio solo só deste jogador,
   * pelas regras do pedido da pesca e do tiro (jogando, cena sem pausa, pino de
   * fogo no recorte DELE e uma ficha dele encostada). Um incêndio por vez na
   * sala: com outro aceso (da equipe ou de alguém sozinho), volta `ocupado`.
   */
  function pedirFogo(clientId: string, playerId: string, pinId: string, world: HostWorld): HostResult {
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const recusa = (motivo: FogoMotivoDaRecusa): HostResult => reply(clientId, { type: 'fogo.recusado', pinId, motivo })
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const map = scene.map
    const pin = pinoDeMinigameDoMapa(map, pinId)
    if (pin === undefined || pin.kind !== 'minigame' || pin.minigame?.jogo !== 'fogo') return recusa('indisponivel')
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.pins.some((p) => p.id === pin.id)) return recusa('indisponivel')
    const owned = quemPisaNoChao(map, ownership[playerId])
    if (!view.map.tokens.some((t) => owned.has(t.id) && alcancaPino(t, pin, map.grid, alcancePeloObjeto(view.map)))) return recusa('longe')
    const { outbound, resultado } = fogoNoHost.pedir({ pinId, minigame: copiarMinigame(pin.minigame) }, { playerId, nome: record.name })
    return resultado.ok ? { outbound } : recusa('ocupado')
  }

  /**
   * BOLHA D'ÁGUA: pedir, pronto, placar e desistência. Quem confere sessão,
   * fase e participante é `bolhaNoHost`; o que não vale morre calado.
   */
  function handleBolha(clientId: string, msg: BolhaPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    switch (msg.type) {
      case 'bolha.pedir':
        return pedirBolha(clientId, playerId, msg.pinId, world)
      case 'bolha.pronto':
        return { outbound: bolhaNoHost.pronto(playerId, msg) }
      case 'bolha.fim':
        return { outbound: bolhaNoHost.fim(playerId, msg) }
      case 'bolha.desistir':
        return { outbound: bolhaNoHost.desistir(playerId, msg) }
    }
  }

  /**
   * BOLHA começar sozinho no cartão do pino, pelas regras do pedido do fogo
   * (jogando, cena sem pausa, pino de bolha no recorte DELE e uma ficha dele
   * encostada) e só quando o mestre deixou (`entrada: 'pino'`). Uma partida
   * por vez na sala: com outra acesa, volta `ocupado`.
   */
  function pedirBolha(clientId: string, playerId: string, pinId: string, world: HostWorld): HostResult {
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const recusa = (motivo: BolhaMotivoDaRecusa): HostResult => reply(clientId, { type: 'bolha.recusado', pinId, motivo })
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const map = scene.map
    const pin = pinoDeMinigameDoMapa(map, pinId)
    if (pin === undefined || pin.kind !== 'minigame' || pin.minigame?.jogo !== 'bolha' || pin.minigame.entrada !== 'pino') return recusa('indisponivel')
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.pins.some((p) => p.id === pin.id)) return recusa('indisponivel')
    const owned = quemPisaNoChao(map, ownership[playerId])
    if (!view.map.tokens.some((t) => owned.has(t.id) && alcancaPino(t, pin, map.grid, alcancePeloObjeto(view.map)))) return recusa('longe')
    const { outbound, resultado } = bolhaNoHost.pedir({ pinId, minigame: copiarMinigame(pin.minigame) }, { playerId, nome: record.name })
    return resultado.ok ? { outbound } : recusa('ocupado')
  }

  /**
   * ALAVANCA DA PONTE: pedir, pronto, giro, pausa e desistência. Quem confere
   * sessão, fase e participante é `alavancaNoHost`; o que não vale morre calado.
   */
  function handleAlavanca(clientId: string, msg: AlavancaPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    switch (msg.type) {
      case 'alavanca.pedir':
        return pedirAlavanca(clientId, playerId, msg.pinId, world)
      case 'alavanca.pronto':
        return { outbound: alavancaNoHost.pronto(playerId, msg.sessao) }
      case 'alavanca.giro':
        return { outbound: alavancaNoHost.giro(playerId, msg.sessao) }
      case 'alavanca.pausa':
        return { outbound: alavancaNoHost.pausarPeloJogador(playerId, msg.sessao) }
      case 'alavanca.continuar':
        return { outbound: alavancaNoHost.continuarPeloJogador(playerId, msg.sessao) }
      case 'alavanca.desistir':
        return { outbound: alavancaNoHost.desistir(playerId, msg.sessao) }
    }
  }

  /**
   * ALAVANCA "Girar a alavanca" sozinho no cartão do pino, pelas regras do
   * pedido da bolha (jogando, cena sem pausa, desafio de alavanca no recorte
   * DELE e uma ficha dele encostada) e só quando o mestre deixou (`entrada:
   * 'pino'`). A porta ligada é congelada agora. Uma alavanca por vez na sala.
   */
  function pedirAlavanca(clientId: string, playerId: string, pinId: string, world: HostWorld): HostResult {
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const recusa = (motivo: AlavancaMotivoDaRecusa): HostResult => reply(clientId, { type: 'alavanca.recusado', pinId, motivo })
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const map = scene.map
    const pin = pinoDeMinigameDoMapa(map, pinId)
    if (pin === undefined || pin.kind !== 'minigame' || pin.minigame?.jogo !== 'alavanca' || pin.minigame.entrada !== 'pino') return recusa('indisponivel')
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.pins.some((p) => p.id === pin.id)) return recusa('indisponivel')
    const owned = quemPisaNoChao(map, ownership[playerId])
    if (!view.map.tokens.some((t) => owned.has(t.id) && alcancaPino(t, pin, map.grid, alcancePeloObjeto(view.map)))) return recusa('longe')
    const door = linkedDoorOf(map, pin)
    const porta = door === null ? undefined : { wallId: door.id, ...backgroundSceneId(scene, world) }
    const { outbound, resultado } = alavancaNoHost.pedir({ pinId, minigame: copiarMinigame(pin.minigame), ...(porta === undefined ? {} : { porta }) }, { playerId, nome: record.name })
    return resultado.ok ? { outbound } : recusa('ocupado')
  }

  /** MESA DE ALQUIMIA (`alquimiaNaSessao.ts`): abrir, preparar, as notas e sair. */
  const handleAlquimia: (clientId: string, msg: AlquimiaPlayerMessage, world: HostWorld) => HostResult = criarAlquimiaNaSessao(ctx)
  /** CASSINO (`cassinoNaSessao.ts`): as máquinas e o balcão de fichas. */
  const cassinoNaSessao = criarCassinoNaSessao(ctx)

  /**
   * PESCA: o pedido do pino ("Jogador toca no pino"), o Pronto, o vivo, cada
   * lance e o cesto. O pedido passa aqui pelas regras do pino: jogando, cena
   * sem pausa, pino de pesca que chega ao recorte DELE e uma ficha dele
   * encostada (`alcancaPino`, a mesma da alavanca e do item no chão). O
   * resto (sessão, fase, participante) é de `pescaNoHost`; o que não vale
   * morre calado.
   */
  function handlePesca(clientId: string, msg: PescaPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    switch (msg.type) {
      case 'pesca.pedir':
        return pedirPesca(clientId, playerId, msg.pinId, world)
      case 'pesca.pronto':
        return { outbound: pescaNoHost.pronto(playerId, msg) }
      case 'pesca.vivo':
        return { outbound: pescaNoHost.vivo(playerId, msg) }
      case 'pesca.lance':
        return { outbound: pescaNoHost.lance(playerId, msg) }
      case 'pesca.fim':
        return { outbound: pescaNoHost.fim(playerId, msg) }
    }
  }

  function pedirPesca(clientId: string, playerId: string, pinId: string, world: HostWorld): HostResult {
    const record = players.get(playerId)
    // Fora do jogo (mesa, removido) morre calado: não há tela para o aviso.
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    // O resto volta com o motivo curto: sem isto o cartão fechava e o jogador ficava esperando um convite que não vem.
    const recusa = (motivo: PescaMotivoDaRecusa): HostResult => reply(clientId, { type: 'pesca.recusado', pinId, motivo })
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const map = scene.map
    const pin = pinoDeMinigameDoMapa(map, pinId)
    if (pin === undefined || pin.kind !== 'minigame' || pin.minigame?.jogo !== 'pesca') return recusa('indisponivel')
    const memory = memoryFor(playerId, map, world)
    // "Quem vê" entra no recorte: pino que não chega a este jogador não se pede.
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.pins.some((p) => p.id === pin.id)) return recusa('indisponivel')
    const owned = quemPisaNoChao(map, ownership[playerId])
    if (!view.map.tokens.some((t) => owned.has(t.id) && alcancaPino(t, pin, map.grid, alcancePeloObjeto(view.map)))) return recusa('longe')
    const { outbound, resultado } = pescaNoHost.pedir({ pinId, minigame: copiarMinigame(pin.minigame) }, { playerId, nome: record.name })
    if (!resultado.ok) return recusa(resultado.motivo === 'ocupado' ? 'ocupado' : 'indisponivel')
    return { outbound }
  }

  /**
   * JOGOS DE MESA (docs/design/jogos-de-mesa/PLANO.md §3-4): tocar na mesa,
   * desafiar, responder, lance por índice, desistir e assistir. Aqui ficam as
   * regras do mundo (jogando, mesa no recorte DELE, ficha encostada, cena sem
   * pausa, convidados na mesma cena); convites e partidas são do
   * `jogoDeMesaNoHost`. O que não vale de partida alheia morre calado lá.
   */
  function handleJogoDeMesa(clientId: string, msg: JogoDeMesaPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    // Fora do jogo (mesa, removido) morre calado: não há tela para o aviso.
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const quem = { tipo: 'jogador' as const, playerId, nome: record.name }
    switch (msg.type) {
      case 'jogoDeMesa.abrir':
        return abrirMesaDeJogo(clientId, quem, msg.propId, world)
      case 'jogoDeMesa.desafiar':
        return desafiarNaMesaDoJogador(clientId, quem, msg, world)
      case 'jogoDeMesa.assistir':
        return assistirNaMesa(clientId, playerId, msg.propId, world)
      case 'jogoDeMesa.cancelar':
        return { outbound: jogoDeMesaNoHost.cancelar(quem, msg.convite) }
      case 'jogoDeMesa.responder':
        return { outbound: jogoDeMesaNoHost.responder(quem, msg.convite, msg.aceito, msg.com) }
      case 'jogoDeMesa.chamar':
        return chamarParaOConvite(quem, msg.convite, msg.ref, world)
      case 'jogoDeMesa.lance':
        return { outbound: jogoDeMesaNoHost.lance(quem, msg.partida, msg.versao, msg.indice) }
      case 'jogoDeMesa.desistir':
        return { outbound: jogoDeMesaNoHost.desistir(quem, msg.partida) }
      case 'jogoDeMesa.sair':
        return { outbound: jogoDeMesaNoHost.sair(playerId, msg.partida) }
    }
  }

  /** Quem convidou chama outra pessoa para o lugar vazio: os colegas são os da cena da MESA, como no desafio. */
  function chamarParaOConvite(quem: PessoaNaMesa, convite: string, ref: string | undefined, world: HostWorld): HostResult {
    const propId = jogoDeMesaNoHost.mesaDoConvite(convite)
    const scene = propId === null ? undefined : cenaDaMesa(propId, world)
    if (scene === undefined) return { outbound: [] }
    const colegas = colegasNaCena(sceneKey(scene), world)
    const pessoa = ref === undefined ? null : (convidadosDaMesa([ref], colegas)?.[0] ?? null)
    return { outbound: jogoDeMesaNoHost.chamar(quem, convite, pessoa, colegas, quem.tipo === 'jogador') }
  }

  const recusaDaMesa = (clientId: string, propId: string, motivo: MotivoDaRecusaDeMesa): HostResult => reply(clientId, { type: 'jogoDeMesa.recusado', propId, motivo })

  /**
   * A mesa que o jogador toca, pela régua do baú: mesa do catálogo
   * (`ehMesaDeJogo`) no recorte DELE e, para começar partida, cena sem pausa e
   * uma ficha dele encostada e solta (pausa e congelar só barram começar, P4).
   * Quem só assiste não precisa encostar.
   */
  function mesaDoJogador(playerId: string, propId: string, world: HostWorld, paraComecar: boolean): { scene: HostScene } | { motivo: MotivoDaRecusaDeMesa } {
    const scene = sceneFor(playerId, world)
    const prop = scene?.map.props.find((p) => p.id === propId)
    if (scene === null || prop === undefined || !ehMesaDeJogo(prop)) return { motivo: 'indisponivel' }
    const map = scene.map
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.props.some((p) => p.id === propId)) return { motivo: 'indisponivel' }
    if (!paraComecar) return { scene }
    if (inPausedScene(scene)) return { motivo: 'indisponivel' }
    const owned = quemPisaNoChao(map, ownership[playerId])
    const pelosObjetos = alcancePeloObjeto(view.map)
    const encostadas = view.map.tokens.filter((t) => owned.has(t.id) && fichaAlcancaObjeto(t, prop, map.grid, pelosObjetos))
    if (encostadas.length === 0) return { motivo: 'longe' }
    return encostadas.some((t) => congeladaPresaA(map, [t.id]) === null) ? { scene } : { motivo: 'indisponivel' }
  }

  /** Quem pode ser chamado para uma mesa da cena `chave`: conectado, jogando e nessa cena. */
  function colegasNaCena(chave: string, world: HostWorld): JogadorNaMesa[] {
    return [...players.entries()].flatMap(([playerId, record]) => {
      if (record.clientId === null || statusOf(playerId) !== 'playing') return []
      const cena = sceneFor(playerId, world)
      return cena !== null && sceneKey(cena) === chave ? [{ playerId, nome: record.name }] : []
    })
  }

  /** As referências do `jogoDeMesa.mesa` viram pessoas: o mestre, ou um colega que segue na cena. `null` = alguma não vale mais. */
  function convidadosDaMesa(refs: readonly string[], colegas: readonly JogadorNaMesa[]): PessoaNaMesa[] | null {
    const pessoas: PessoaNaMesa[] = []
    for (const ref of refs) {
      if (ref === JOGO_DE_MESA_REF_DO_MESTRE) {
        pessoas.push(MESTRE_NA_MESA)
        continue
      }
      const playerId = jogoDeMesaNoHost.jogadorDaRef(ref)
      const colega = colegas.find((c) => c.playerId === playerId)
      if (colega === undefined) return null
      pessoas.push({ tipo: 'jogador', ...colega })
    }
    return pessoas
  }

  function abrirMesaDeJogo(clientId: string, quem: JogadorNaMesa & PessoaNaMesa, propId: string, world: HostWorld): HostResult {
    const vista = mesaDoJogador(quem.playerId, propId, world, false)
    if ('motivo' in vista) return recusaDaMesa(clientId, propId, vista.motivo)
    const oferta = jogoDeMesaNoHost.mesa(propId, quem, colegasNaCena(sceneKey(vista.scene), world), true)
    // Com partida na mesa, a oferta é assistir (ou voltar ao lugar): não precisa encostar.
    if (oferta.emAndamento !== undefined) return reply(clientId, oferta)
    const paraComecar = mesaDoJogador(quem.playerId, propId, world, true)
    return 'motivo' in paraComecar ? recusaDaMesa(clientId, propId, paraComecar.motivo) : reply(clientId, oferta)
  }

  function desafiarNaMesaDoJogador(clientId: string, quem: JogadorNaMesa & PessoaNaMesa, msg: JogoDeMesaDesafiarMessage, world: HostWorld): HostResult {
    const vista = mesaDoJogador(quem.playerId, msg.propId, world, true)
    if ('motivo' in vista) return recusaDaMesa(clientId, msg.propId, vista.motivo)
    const convidados = convidadosDaMesa(msg.convidados, colegasNaCena(sceneKey(vista.scene), world))
    if (convidados === null) return recusaDaMesa(clientId, msg.propId, 'indisponivel')
    const { outbound, resultado } = jogoDeMesaNoHost.desafiar({ propId: msg.propId, jogo: msg.jogo, quem, convidados, opcoes: msg.opcoes, robos: msg.robos, emBatalha: emBatalha(vista.scene) })
    return resultado.ok ? { outbound } : recusaDaMesa(clientId, msg.propId, resultado.motivo)
  }

  function assistirNaMesa(clientId: string, playerId: string, propId: string, world: HostWorld): HostResult {
    const vista = mesaDoJogador(playerId, propId, world, false)
    const outbound = 'motivo' in vista ? [] : jogoDeMesaNoHost.assistir(playerId, propId)
    return outbound.length > 0 ? { outbound } : recusaDaMesa(clientId, propId, 'indisponivel')
  }

  /** A cena da mesa que o MESTRE escolheu (ele não tem ficha: vale de qualquer cena). */
  const cenaDaMesa = (propId: string, world: HostWorld): HostScene | undefined =>
    allScenes(world).find((scene) => scene.map.props.some((p) => p.id === propId && ehMesaDeJogo(p)))

  /** O jogo com relógio para com a cena. O mundo só é lido se há partida assim. */
  const mesaParada = (mundo: (() => HostMapSource) | undefined) => (propId: string): boolean => {
    const cena = mundo === undefined ? undefined : cenaDaMesa(propId, toWorld(mundo()))
    return cena !== undefined && (inPausedScene(cena) || emBatalha(cena))
  }

  /**
   * TIRO: o pedido do pino ("Jogador toca no pino"), o Pronto, o vivo e o
   * resultado, pelo caminho da pesca: o pedido passa pelas regras do pino
   * (jogando, cena sem pausa, pino de tiro no recorte DELE e uma ficha dele
   * encostada); o resto (sessão, tentativas, tetos dos números) é de
   * `tiroNoHost`, e o que não vale morre calado.
   */
  function handleTiro(clientId: string, msg: TiroPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    switch (msg.type) {
      case 'tiro.pedir':
        return pedirTiro(clientId, playerId, msg.pinId, world)
      case 'tiro.pronto':
        return { outbound: tiroNoHost.pronto(playerId, msg) }
      case 'tiro.vivo':
        return { outbound: tiroNoHost.vivo(playerId, msg) }
      case 'tiro.fim':
        return { outbound: tiroNoHost.fim(playerId, msg) }
      case 'tiro.desistir':
        return { outbound: tiroNoHost.desistir(playerId, msg) }
    }
  }

  function pedirTiro(clientId: string, playerId: string, pinId: string, world: HostWorld): HostResult {
    const record = players.get(playerId)
    if (record === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const recusa = (motivo: TiroMotivoDaRecusa): HostResult => reply(clientId, { type: 'tiro.recusado', pinId, motivo })
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return recusa('indisponivel')
    const map = scene.map
    const pin = pinoDeMinigameDoMapa(map, pinId)
    if (pin === undefined || pin.kind !== 'minigame' || pin.minigame?.jogo !== 'tiro') return recusa('indisponivel')
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.pins.some((p) => p.id === pin.id)) return recusa('indisponivel')
    const owned = quemPisaNoChao(map, ownership[playerId])
    if (!view.map.tokens.some((t) => owned.has(t.id) && alcancaPino(t, pin, map.grid, alcancePeloObjeto(view.map)))) return recusa('longe')
    const { outbound, resultado } = tiroNoHost.pedir({ pinId, minigame: copiarMinigame(pin.minigame) }, { playerId, nome: record.name })
    if (!resultado.ok) return recusa(resultado.motivo === 'ocupado' ? 'ocupado' : 'indisponivel')
    return { outbound }
  }

  /** O desafio de tiro gravado no pino `pinId` (cópia), em qualquer cena; `null` = não é pino de tiro. */
  function desafioDoTiro(pinId: string, source: HostMapSource): MinigameTiro | null {
    const pin = pinoDoConviteEmQualquerCena(allScenes(toWorld(source)), pinId)
    const desafio = pin?.kind === 'minigame' ? pin.minigame : undefined
    return desafio === undefined || desafio.jogo !== 'tiro' ? null : copiarMinigame(desafio)
  }

  /** Os métodos do mestre: convidar, começar, pausar, retomar e encerrar cada minijogo (o tiro vem depois dos puzzles, na ordem de sempre). */
  const metodosDosConvites: Pick<HostSession, 'convidarParaDanca' | 'comecarDanca' | 'pausarDanca' | 'retomarDanca' | 'encerrarDanca' | 'danca' | 'convidarParaFogo' | 'mudarFerramentaNoFogo' | 'comecarFogo' | 'pausarFogo' | 'retomarFogo' | 'encerrarFogo' | 'repassarFogo' | 'fogo' | 'convidarParaBolha' | 'comecarBolha' | 'pausarBolha' | 'retomarBolha' | 'encerrarBolha' | 'bolha' | 'convidarParaAlavanca' | 'comecarAlavanca' | 'pausarAlavanca' | 'retomarAlavanca' | 'encerrarAlavanca' | 'repassarAlavanca' | 'alavanca' | 'vivoDaAlavanca' | 'alquimia' | 'chamarParaOCassino' | 'cassino' | 'convidarParaPesca' | 'pausarPesca' | 'retomarPesca' | 'encerrarPesca' | 'pesca' | 'ofertaDaMesa' | 'desafiarNaMesa' | 'responderConviteDeMesa' | 'chamarParaConviteDeMesa' | 'jogarNaMesa' | 'desistirNaMesa' | 'verAsMaosNaMesa' | 'tirarDaPartidaDeMesa' | 'encerrarPartidaDeMesa' | 'jogosDeMesa' | 'esperaDosRobosDaMesa' | 'passoDosRobosDaMesa'> = {
    convidarParaDanca(pinId, playerIds, source) {
      const world = toWorld(source)
      // DESAFIOS: o minigame mora no desafio de mesmo id (`lib/desafios.ts`), com ou sem lugar no mapa.
      const scene = allScenes(world).find((candidate) => pinoDoConvite(candidate.map, pinId) !== undefined)
      const pin = scene === undefined ? undefined : pinoDoConvite(scene.map, pinId)
      // Pino de minigame sem desafio gravado joga o do protótipo, como o painel e o disco já fazem.
      // Só o pino de DANÇA chama para dançar: a pesca tem o convite dela.
      const desafio = pin?.kind === 'minigame' ? (pin.minigame ?? MINIGAME_PADRAO) : null
      if (scene === undefined || pin === undefined || desafio === null || desafio.jogo !== 'danca') return { outbound: [], convite: { ok: false, motivo: 'pino' } }
      // A porta é congelada agora, como o resto: apagar ou religar no meio da dança não muda a que abre.
      const door = linkedDoorOf(scene.map, pin)
      const fundo = backgroundSceneId(scene, world)
      const porta = door === null ? undefined : { wallId: door.id, ...fundo, ...(fundo.sceneId === undefined ? {} : { sceneName: scene.name }) }
      const convidados = inRoomOrder(new Set(playerIds))
        .flatMap((playerId) => {
          const record = players.get(playerId)
          return record !== undefined && record.clientId !== null && statusOf(playerId) === 'playing' ? [{ playerId, nome: record.name }] : []
        })
        .slice(0, DANCA_PARTICIPANTES_MAX)
      const minigame = copiarMinigame(desafio)
      const { outbound, resultado } = dancaNoHost.convidar({ pinId, minigame, ...(porta === undefined ? {} : { porta }) }, convidados)
      return { outbound, convite: resultado }
    },

    comecarDanca() {
      const outbound = dancaNoHost.comecar()
      return { outbound: outbound ?? [], comecou: outbound !== null }
    },

    pausarDanca() {
      const outbound = dancaNoHost.pausar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    retomarDanca() {
      const outbound = dancaNoHost.retomar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    encerrarDanca() {
      const outbound = dancaNoHost.encerrar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    danca() {
      return dancaNoHost.aoVivo()
    },

    convidarParaFogo(pinId, escolhidos, modo, source) {
      const world = toWorld(source)
      const pin = pinoDoConviteEmQualquerCena(allScenes(world), pinId)
      const desafio = pin?.kind === 'minigame' ? pin.minigame : undefined
      if (desafio === undefined || desafio.jogo !== 'fogo') return { outbound: [], convite: { ok: false, motivo: 'pino' } }
      const ferramentaDe = new Map(escolhidos.map((e) => [e.playerId, e.ferramenta]))
      const convidados = inRoomOrder(new Set(ferramentaDe.keys()))
        .flatMap((playerId) => {
          const record = players.get(playerId)
          const ferramenta = ferramentaDe.get(playerId)
          return record !== undefined && ferramenta !== undefined && record.clientId !== null && statusOf(playerId) === 'playing' ? [{ playerId, nome: record.name, ferramenta }] : []
        })
        .slice(0, FOGO_PARTICIPANTES_MAX)
      const { outbound, resultado } = fogoNoHost.convidar({ pinId, minigame: copiarMinigame(desafio) }, modo, convidados)
      return { outbound, convite: resultado }
    },

    mudarFerramentaNoFogo(playerId, ferramenta) {
      const outbound = fogoNoHost.mudarFerramenta(playerId, ferramenta)
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    comecarFogo(dificuldade) {
      const outbound = fogoNoHost.comecar(dificuldade)
      return { outbound: outbound ?? [], comecou: outbound !== null }
    },

    pausarFogo() {
      const outbound = fogoNoHost.pausar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    retomarFogo() {
      const outbound = fogoNoHost.retomar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    encerrarFogo() {
      const outbound = fogoNoHost.encerrar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    repassarFogo() {
      return { outbound: fogoNoHost.repassar() }
    },

    fogo() {
      return fogoNoHost.aoVivo()
    },

    convidarParaBolha(pinId, playerIds, modo, source) {
      const world = toWorld(source)
      const pin = pinoDoConviteEmQualquerCena(allScenes(world), pinId)
      const desafio = pin?.kind === 'minigame' ? pin.minigame : undefined
      if (desafio === undefined || desafio.jogo !== 'bolha') return { outbound: [], convite: { ok: false, motivo: 'pino' } }
      const convidados = inRoomOrder(new Set(playerIds))
        .flatMap((playerId) => {
          const record = players.get(playerId)
          return record !== undefined && record.clientId !== null && statusOf(playerId) === 'playing' ? [{ playerId, nome: record.name }] : []
        })
        .slice(0, BOLHA_PARTICIPANTES_MAX)
      const { outbound, resultado } = bolhaNoHost.convidar({ pinId, minigame: copiarMinigame(desafio) }, modo, convidados)
      return { outbound, convite: resultado }
    },

    comecarBolha(dificuldade) {
      const outbound = bolhaNoHost.comecar(dificuldade)
      return { outbound: outbound ?? [], comecou: outbound !== null }
    },

    pausarBolha() {
      const outbound = bolhaNoHost.pausar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    retomarBolha() {
      const outbound = bolhaNoHost.retomar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    encerrarBolha() {
      const outbound = bolhaNoHost.encerrar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    bolha() {
      return bolhaNoHost.aoVivo()
    },

    convidarParaAlavanca(pinId, playerIds, source) {
      const world = toWorld(source)
      // O desafio de mesmo id, em qualquer cena; a porta ligada é congelada agora, como na dança.
      const scene = allScenes(world).find((candidate) => pinoDoConvite(candidate.map, pinId) !== undefined)
      const pin = scene === undefined ? undefined : pinoDoConvite(scene.map, pinId)
      const desafio = pin?.kind === 'minigame' ? pin.minigame : undefined
      if (scene === undefined || pin === undefined || desafio === undefined || desafio.jogo !== 'alavanca') return { outbound: [], convite: { ok: false, motivo: 'pino' } }
      const door = linkedDoorOf(scene.map, pin)
      const porta = door === null ? undefined : { wallId: door.id, ...backgroundSceneId(scene, world) }
      const convidados = inRoomOrder(new Set(playerIds))
        .flatMap((playerId) => {
          const record = players.get(playerId)
          return record !== undefined && record.clientId !== null && statusOf(playerId) === 'playing' ? [{ playerId, nome: record.name }] : []
        })
        .slice(0, ALAVANCA_JOGADORES_MAX)
      const { outbound, resultado } = alavancaNoHost.convidar({ pinId, minigame: copiarMinigame(desafio), ...(porta === undefined ? {} : { porta }) }, convidados)
      return { outbound, convite: resultado }
    },

    comecarAlavanca() {
      const outbound = alavancaNoHost.comecar()
      return { outbound: outbound ?? [], comecou: outbound !== null }
    },

    pausarAlavanca() {
      const outbound = alavancaNoHost.pausar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    retomarAlavanca() {
      const outbound = alavancaNoHost.retomar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    encerrarAlavanca() {
      const outbound = alavancaNoHost.encerrar()
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    repassarAlavanca() {
      const { outbound, desfecho } = alavancaNoHost.repassar()
      return desfecho === undefined ? { outbound } : { outbound, alavancaDesfecho: desfecho }
    },

    alavanca() {
      return alavancaNoHost.aoVivo()
    },

    vivoDaAlavanca() {
      return alavancaNoHost.vivo()
    },

    convidarParaPesca(pinId, playerIds, source) {
      const world = toWorld(source)
      const pin = pinoDoConviteEmQualquerCena(allScenes(world), pinId)
      const desafio = pin?.kind === 'minigame' ? pin.minigame : undefined
      if (desafio === undefined || desafio.jogo !== 'pesca') return { outbound: [], convite: { ok: false, motivo: 'pino' } }
      const convidados = inRoomOrder(new Set(playerIds))
        .flatMap((playerId) => {
          const record = players.get(playerId)
          return record !== undefined && record.clientId !== null && statusOf(playerId) === 'playing' ? [{ playerId, nome: record.name }] : []
        })
        .slice(0, PESCA_PARTICIPANTES_MAX)
      const { outbound, resultado } = pescaNoHost.convidar({ pinId, minigame: copiarMinigame(desafio) }, convidados)
      return { outbound, convite: resultado }
    },

    pausarPesca(pinId) {
      const outbound = pescaNoHost.pausar(pinId)
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    retomarPesca(pinId) {
      const outbound = pescaNoHost.retomar(pinId)
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    encerrarPesca(pinId) {
      const outbound = pescaNoHost.encerrar(pinId)
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    pesca() {
      return pescaNoHost.aoVivo()
    },

    alquimia() {
      return ctx.alquimiaNoHost.aoVivo()
    },

    chamarParaOCassino(pinId, source) {
      return cassinoNaSessao.convidar(pinId, toWorld(source))
    },

    cassino() {
      return cassinoNaSessao.aoVivo()
    },

    ofertaDaMesa(propId, source) {
      const world = toWorld(source)
      const scene = cenaDaMesa(propId, world)
      return scene === undefined ? null : jogoDeMesaNoHost.mesa(propId, MESTRE_NA_MESA, colegasNaCena(sceneKey(scene), world), false)
    },

    desafiarNaMesa(propId, jogo, convidados, source, opcoes, robos) {
      const world = toWorld(source)
      const scene = cenaDaMesa(propId, world)
      const pessoas = scene === undefined || inPausedScene(scene) ? null : convidadosDaMesa(convidados, colegasNaCena(sceneKey(scene), world))
      if (scene === undefined || pessoas === null) return { outbound: [], desafio: { ok: false, motivo: 'indisponivel' } }
      const { outbound, resultado } = jogoDeMesaNoHost.desafiar({ propId, jogo, quem: MESTRE_NA_MESA, convidados: pessoas, opcoes, robos, emBatalha: emBatalha(scene) })
      return { outbound, desafio: resultado }
    },

    responderConviteDeMesa(convite, aceito, com) {
      return { outbound: jogoDeMesaNoHost.responder(MESTRE_NA_MESA, convite, aceito, com) }
    },

    chamarParaConviteDeMesa(convite, ref, source) {
      return chamarParaOConvite(MESTRE_NA_MESA, convite, ref, toWorld(source))
    },

    jogarNaMesa(partida, versao, indice) {
      return { outbound: jogoDeMesaNoHost.lance(MESTRE_NA_MESA, partida, versao, indice) }
    },

    desistirNaMesa(partida) {
      return { outbound: jogoDeMesaNoHost.desistir(MESTRE_NA_MESA, partida) }
    },

    verAsMaosNaMesa(partida, ligado) {
      return { outbound: jogoDeMesaNoHost.verAsMaos(partida, ligado) }
    },

    tirarDaPartidaDeMesa(partida, lugar) {
      return { outbound: jogoDeMesaNoHost.tirarDaPartida(partida, lugar) }
    },

    encerrarPartidaDeMesa(id) {
      const outbound = jogoDeMesaNoHost.encerrar(id)
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    jogosDeMesa() {
      return jogoDeMesaNoHost.doMestre()
    },

    esperaDosRobosDaMesa(mundo) {
      return jogoDeMesaNoHost.esperaDosRobos(mesaParada(mundo))
    },

    passoDosRobosDaMesa(mundo) {
      return { outbound: jogoDeMesaNoHost.passoDosRobos(mesaParada(mundo)) }
    },
  }

  const metodosDoTiro: Pick<HostSession, 'convidarParaTiro' | 'pausarTiro' | 'retomarTiro' | 'encerrarTiro' | 'reabrirTiro' | 'tiro'> = {
    convidarParaTiro(pinId, playerIds, source) {
      const desafio = desafioDoTiro(pinId, source)
      if (desafio === null) return { outbound: [], convite: { ok: false, motivo: 'pino' } }
      const convidados = inRoomOrder(new Set(playerIds))
        .flatMap((playerId) => {
          const record = players.get(playerId)
          return record !== undefined && record.clientId !== null && statusOf(playerId) === 'playing' ? [{ playerId, nome: record.name }] : []
        })
        .slice(0, TIRO_PARTICIPANTES_MAX)
      const { outbound, resultado } = tiroNoHost.convidar({ pinId, minigame: desafio }, convidados)
      return { outbound, convite: resultado }
    },

    pausarTiro(pinId) {
      const outbound = tiroNoHost.pausar(pinId)
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    retomarTiro(pinId) {
      const outbound = tiroNoHost.retomar(pinId)
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    encerrarTiro(pinId) {
      const outbound = tiroNoHost.encerrar(pinId)
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    reabrirTiro(pinId, source) {
      const desafio = desafioDoTiro(pinId, source)
      const outbound = desafio === null ? null : tiroNoHost.reabrir({ pinId, minigame: desafio })
      return { outbound: outbound ?? [], ok: outbound !== null }
    },

    tiro() {
      return tiroNoHost.aoVivo()
    },
  }

  return { handleDanca, handleFogo, handleBolha, handleAlavanca, handleAlquimia, cassinoNaSessao, handlePesca, handleJogoDeMesa, cenaDaMesa, handleTiro, metodosDosConvites, metodosDoTiro }
}
