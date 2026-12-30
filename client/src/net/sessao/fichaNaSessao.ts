import { veiculoLotado } from './veiculosNaSessao'
import type { TokenJeitoMessage } from '../protocoloDoJeito'
import { type TokenPisoMessage, type VehicleRejection, type VehicleBoardMessage, type VehicleLeaveMessage, type TokenEditMessage, type TokenAuraMessage, type ItemAcenderMessage, type ItemUsarMessage, ITEM_USAR_MOTIVO_MAX, type HostMessage } from '../protocol'
import { type HostWorld, type HostScene, allScenes, tableSceneKey, type RpgDoMundo } from './mundoDaSessao'
import { type HostResult } from './resultadoDaSessao'
import { PISO_CHANGE_MIN_INTERVAL_MS, VEHICLE_ACTION_MIN_INTERVAL_MS, TOKEN_JEITO_MIN_INTERVAL_MS, TOKEN_PHOTO_MIN_INTERVAL_MS } from './limitesDaSessao'
import { filterMapForPlayer } from '../../lib/fogFilter'
import type { ChaoDaChegada } from '../../lib/nevoa/chegadaDela'
import type { PousoDela } from '../../lib/nevoa/pousoDela'
import { escondidosDosJogadores } from '../../lib/nevoa/escondidoDosJogadores'
import { travaDaFichaDoJogador } from '../../lib/moveValidation'
import { congeladaPresaA } from '../../lib/congelar'
import { escadaDaFicha, mapaDoPiso, pisoDe } from '../../lib/pisos'
import { type Token, type MapData, type TokenContract } from '../../types/map'
import { isWorldMap } from '../../lib/caravan'
import { alcancaOEmbarque, boardVehicle, vehicleCarrying } from '../../lib/vehicle'
import { alturaDaFicha } from '../../regras/movimento/altura'
import { avisoDeQuemDesceu } from '../../lib/veiculo/avisoDoPouso'
import { ondeElaAssenta } from '../../lib/veiculo/descerDoVeiculo'
import { deOndeDesce } from '../../regras/veiculo/embarque'
import { estaNoAr, podeVoar } from '../../regras/veiculo/noAr'
import { danoDaQueda } from '../../regras/veiculo/queda'
import { disembarkSpot } from '../../lib/gatherParty'
import { type Personagem } from '../../lib/personagem'
import { retratoNoToken } from '../../lib/mudarFicha'
import { lerAura } from '../../lib/auras'
import { aDonaPodeTrocarPara, mapaComJeito } from '../../regras/movimento/jeito'
import { carriedItemsOf } from '../../lib/items'
import { mesmoLadoNaBatalha, quemLutaPeloDono } from '../../lib/batalha/equipes'
import { tokenPublicNameMode } from '../../lib/tokenPublicName'
import { mochilaComAVagaAcesa } from '../../lib/luzDoItem'
import { nomeDoJogadorNoHistorico } from '../../lib/ajusteDaFicha'
import { type HostSessionOptions } from '../contratoDaSessao'
import { type PlayerRecord } from './registrosDaSessao'
import { type ViewInputs } from '../telaEnviadaNoHost'
import { type AppliedItems, type PlayerStatus } from './tiposDosPedidos'
import { type PlayerMemory } from '../memoriaNoHost'

// FICHA NA SESSÃO: o que o jogador muda na própria ficha (o piso pela escada, subir e
// descer do veículo, editar, a aura, acender e usar item).
// Saiu de hostSession.ts (Fase 3).

export interface ContextoDaFicha {
  options: HostSessionOptions
  now: () => number
  players: Map<string, PlayerRecord>
  byClient: Map<string, string>
  ownership: Record<string, string[]>
  awayPlayers: Set<string>
  lastPisoChangeAt: Map<string, number>
  lastVehicleActionAt: Map<string, number>
  lastTokenPhotoAt: Map<string, number>
  lastTokenJeitoAt: Map<string, number>
  pinAudiences: Map<string, Set<string>>
  loans: Map<string, { ownerId: string; borrowerId: string }>
  helperLoans: Map<string, { playerId: string; contrato: TokenContract }>
  lastViews: Map<string, ViewInputs>
  loansFor: (playerId: string) => Map<string, TokenContract>
  tokenRadiusIn: (playerId: string, map: MapData) => ((tokenId: string) => number)
  statusOf: (playerId: string) => PlayerStatus
  memoryFor: (playerId: string, map: MapData, world: HostWorld) => PlayerMemory
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  inPausedScene: (scene: HostScene | null) => boolean
  backgroundSceneId: (scene: HostScene, world: HostWorld) => { sceneId?: string }
  resendView: (clientId: string, playerId: string, world: HostWorld) => HostResult
  reply: (clientId: string, msg: HostMessage) => HostResult
  fichasDoPersonagem: (playerId: string, world: HostWorld) => { token: Token; scene: HostScene }[]
  personagensDeJogador: (world: HostWorld) => ReadonlySet<string>
  npcDoMestre: (token: Token, deJogador: ReadonlySet<string>) => boolean
  autoriaDosItens: (playerId: string) => Pick<AppliedItems, 'autoria'>
  masterChatSend: (raw: string) => HostResult & { sent: boolean }
  chaoDeQuemChega: (playerId: string, to: MapData, ficha: Token) => ChaoDaChegada
  pousoDe: (playerId: string, map: MapData, veiculo: Token) => PousoDela
}

export function criarFichaNaSessao(ctx: ContextoDaFicha) {
  const {
    options, now, players, byClient, ownership, awayPlayers, lastPisoChangeAt, lastVehicleActionAt, lastTokenPhotoAt, lastTokenJeitoAt,
    pinAudiences, loans, helperLoans, lastViews, loansFor, tokenRadiusIn, statusOf, memoryFor, sceneFor, pousoDe,
    inPausedScene, backgroundSceneId, resendView, reply, fichasDoPersonagem, personagensDeJogador, npcDoMestre,
    autoriaDosItens, masterChatSend, chaoDeQuemChega,
  } = ctx

  /**
   * PISOS NA MESMA CENA — o jogador toca "Subir"/"Descer" com a ficha na
   * escada. A autoridade é aqui, no molde da porta: a ficha é DELE e está no
   * recorte que ele tem agora, a escada também (secreta, no escuro ou de outro
   * piso não está) e a ficha está encostada nela (`escadaDaFicha`). O piso de
   * destino sai da ESCADA, nunca do jogador: a mensagem só traz os dois ids.
   * Pedido que não vale morre em silêncio, como o `token.edit` de quem não é
   * dono: responder "recusado" ensinaria quais escadas existem.
   */
  function handleTokenPiso(clientId: string, msg: TokenPisoMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    if (!(ownership[playerId] ?? []).includes(msg.tokenId)) return { outbound: [] }
    const scene = sceneFor(playerId, world)
    // Cena pausada: nada anda, nem de piso (mesma regra da porta).
    if (scene === null || inPausedScene(scene)) return { outbound: [] }
    // O limite vem ANTES do recorte, que é a parte cara (mesma ordem da porta).
    const at = now()
    const last = lastPisoChangeAt.get(playerId)
    if (last !== undefined && at - last < PISO_CHANGE_MIN_INTERVAL_MS) return { outbound: [] }
    lastPisoChangeAt.set(playerId, at)

    const map = scene.map
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.tokens.some((t) => t.id === msg.tokenId) || !view.map.stairs.some((s) => s.id === msg.stairId)) return { outbound: [] }
    // Posição, piso e escada do mapa do MESTRE: o recorte só disse que o jogador pode vê-los.
    const token = map.tokens.find((t) => t.id === msg.tokenId)
    const stair = map.stairs.find((s) => s.id === msg.stairId)
    if (token === undefined || stair === undefined) return { outbound: [] }
    // As travas do passo seguram a escada também: cadeado e ficha congelada pelo mestre.
    if (travaDaFichaDoJogador(token) !== null) return { outbound: [] }
    // CONGELAR FICHA: nem levando ficha congelada — ela subiria junto (`comFichaNoPiso`).
    if (congeladaPresaA(map, [token.id]) !== null) return { outbound: [] }
    const escada = escadaDaFicha({ stairs: [stair], grid: map.grid }, token)
    if (escada === null) return { outbound: [] }
    return { outbound: [], applyPiso: { tokenId: token.id, piso: escada.destino, ...backgroundSceneId(scene, world) } }
  }

  /**
   * VEÍCULO — o que o "Subir" e o "Descer" conferem antes de olhar o veículo:
   * a ficha é DELE e está na cena dele, fora do mapa-mundi (a caravana é do
   * mestre), com limite de frequência (o recorte é a parte cara). Pedido que
   * não vale aqui morre em silêncio (`null`), como o da escada; a cena
   * pausada, o "Volto já" e as travas do passo voltam com motivo.
   */
  function vehicleRequestScene(
    clientId: string,
    tokenId: string,
    world: HostWorld,
  ): { playerId: string; scene: HostScene; token: Token } | { refuse: HostResult } | null {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return { refuse: reply(clientId, { type: 'error', reason: 'not_joined' }) }
    if (statusOf(playerId) !== 'playing') return null
    if (!(ownership[playerId] ?? []).includes(tokenId)) return null
    const scene = sceneFor(playerId, world)
    if (scene === null || isWorldMap(scene.map)) return null
    const token = scene.map.tokens.find((t) => t.id === tokenId)
    if (token === undefined) return null
    const at = now()
    const last = lastVehicleActionAt.get(playerId)
    if (last !== undefined && at - last < VEHICLE_ACTION_MIN_INTERVAL_MS) return null
    lastVehicleActionAt.set(playerId, at)
    const refuse = (reason: VehicleRejection) => ({ refuse: reply(clientId, { type: 'vehicle.rejected', reason }) })
    if (inPausedScene(scene)) return refuse('paused')
    if (awayPlayers.has(playerId)) return refuse('locked')
    const trava = travaDaFichaDoJogador(token)
    if (trava !== null) return refuse(trava)
    return { playerId, scene, token }
  }

  /** O recorte de AGORA do jogador nesta cena: o que ele vê (veículo marcado com `embarcavel`). */
  function viewNow(playerId: string, scene: HostScene, world: HostWorld): MapData {
    const map = scene.map
    const memory = memoryFor(playerId, map, world)
    return filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms).map
  }

  /**
   * VEÍCULO — "Subir": sobe na hora, sem o mestre. O veículo precisa estar no
   * recorte dele marcado como `embarcavel` (veículo que a névoa, o mestre ou o
   * piso escondem não existe para ele: silêncio), e `boardVehicle` decide no
   * mapa do MESTRE: perto (`isNearVehicle`) e com lugar. `cheio` e `longe` voltam
   * como aviso curto; o resto dos motivos de `boardVehicle` não acontece com o
   * veículo à vista e morre calado. Quem já está a bordo: nada muda, nada volta.
   */
  function handleVehicleBoard(clientId: string, msg: VehicleBoardMessage, world: HostWorld): HostResult {
    const checked = vehicleRequestScene(clientId, msg.tokenId, world)
    if (checked === null) return { outbound: [] }
    if ('refuse' in checked) return checked.refuse
    const { playerId, scene, token } = checked
    const view = viewNow(playerId, scene, world)
    const naTela = view.tokens.find((t) => t.id === msg.vehicleId)
    const ela = view.tokens.find((t) => t.id === token.id)
    if (naTela?.embarcavel !== true || ela === undefined) return { outbound: [] }
    // NO AR (29/12/2026): a escada e a torre por onde ela sobe são as da tela dela.
    if (estaNoAr(naTela) && !alcancaOEmbarque(view, naTela, ela)) return reply(clientId, { type: 'vehicle.rejected', reason: 'longe' })
    // CONGELAR FICHA: a ficha congelada a bordo seguraria o veículo; quem LEVA uma congelada também não sobe.
    if (congeladaPresaA(scene.map, [token.id]) !== null) return reply(clientId, { type: 'vehicle.rejected', reason: 'congelado' })
    const result = boardVehicle(scene.map, msg.vehicleId, token.id)
    if (!result.ok) {
      if (result.motivo === 'cheio' || result.motivo === 'longe') return reply(clientId, { type: 'vehicle.rejected', reason: result.motivo })
      return { outbound: [] }
    }
    if (result.map === scene.map) return { outbound: [] }
    // Quem está no mapa de dentro também ocupa lugar (`regras/veiculo/lotacao.ts`).
    if (veiculoLotado(scene, msg.vehicleId, world, ownership)) return reply(clientId, { type: 'vehicle.rejected', reason: 'cheio' })
    return { outbound: [], applyVehicle: { op: 'board', vehicleId: msg.vehicleId, tokenId: token.id, ...backgroundSceneId(scene, world) } }
  }

  /**
   * VEÍCULO — "Descer": a ficha sai da lista e fica onde está; em cima do
   * veículo, vai para a casa livre ao lado (`disembarkSpot`), contando só as
   * fichas que ele vê — desviar de uma escondida diria que há algo ali, e desviar
   * da água ou do abismo que o recorte nunca entrega (`escondidosDosJogadores`), também. Só com
   * água, lava ou abismo em volta, ela segue a bordo e lê `sem_saida`. Fora de
   * veículo: nada (a tela dele estava atrasada; o snapshot corrige). Se ela era
   * a motorista, o próximo a bordo vira motorista (`driverOf`).
   */
  function handleVehicleLeave(clientId: string, msg: VehicleLeaveMessage, world: HostWorld): HostResult {
    const checked = vehicleRequestScene(clientId, msg.tokenId, world)
    if (checked === null) return { outbound: [] }
    if ('refuse' in checked) return checked.refuse
    const { playerId, scene, token } = checked
    const vehicle = vehicleCarrying(scene.map, token.id)
    if (vehicle === null) return { outbound: [] }
    const view = viewNow(playerId, scene, world)
    const seen = new Set(view.tokens.map((t) => t.id))
    if (estaNoAr(vehicle)) return descerDoAr(clientId, msg, { playerId, scene, token, vehicle, view, seen }, world)
    // O próprio veículo sempre conta: ela não desce em cima dele.
    const unseen = new Set(scene.map.tokens.filter((t) => !seen.has(t.id) && t.id !== vehicle.id).map((t) => t.id))
    // Nem da parede que a tela dela não mostra: a casa escolhida contaria onde ela está. Do outro lado da de uma sala secreta
    // fechada ela não desce: vai para a casa seguinte.
    const { mapa, cortada, presa } = chaoDeQuemChega(playerId, scene.map, token)
    // O que voa pousa onde a tela dela mostra chão livre, e quem sai dele segue a mesma tela.
    const voa = podeVoar(vehicle)
    const pouso = voa ? pousoDe(playerId, scene.map, vehicle) : null
    const andar = mapaDoPiso(pouso?.mapa ?? mapa, pisoDe(token))
    const spot = disembarkSpot(andar, vehicle, token, unseen, pouso?.escondidos ?? escondidosDosJogadores(andar), (casa) => (voa ? !presa(casa, token) : !cortada(token, casa)))
    if (spot === null) return reply(clientId, { type: 'vehicle.rejected', reason: 'sem_saida' })
    return { outbound: [], applyVehicle: { op: 'leave', tokenId: token.id, x: spot.x, y: spot.y, ...(voa ? ondeElaDesceu(scene.map, token, spot) : {}), ...backgroundSceneId(scene, world) } }
  }

  /** Só para o mestre ler: a sala secreta em que ela desceu. */
  function ondeElaDesceu(map: MapData, token: Token, casa: { x: number; y: number }): { embaixo?: string } {
    const embaixo = avisoDeQuemDesceu(map, { ...token, ...casa })
    return embaixo === null ? {} : { embaixo }
  }

  /**
   * DESCER COM ELE NO AR (29/12/2026): pela escada de corda ou pela torre, para a casa livre mais perto. Sem nenhuma das duas, só pulando, e só
   * quem respondeu que sim (`cair`): sem a resposta volta `no_ar`, e a página pergunta. A torre e a casa são as da tela dela: a que ela não vê
   * não a deixa descer nem a desvia (30/12/2026). Ela não assenta em cima do telhado que vê: vai para a casa seguinte, como no chão. O dano da
   * queda é do mestre, que lê quem caiu e de que altura.
   */
  function descerDoAr(clientId: string, msg: VehicleLeaveMessage, { playerId, scene, token, vehicle, view, seen }: { playerId: string; scene: HostScene; token: Token; vehicle: Token; view: MapData; seen: ReadonlySet<string> }, world: HostWorld): HostResult {
    const naTela = view.tokens.find((t) => t.id === vehicle.id)
    const { por, meio } = naTela === undefined ? { por: null, meio: token } : deOndeDesce(view, naTela, token)
    if (por === null && msg.cair !== true) return reply(clientId, { type: 'vehicle.rejected', reason: 'no_ar' })
    const spot = ondeElaAssenta(scene.map, chaoDeQuemChega(playerId, scene.map, token), vehicle, token, meio, scene.map.tokens.filter((t) => seen.has(t.id)))
    if (spot === null) return reply(clientId, { type: 'vehicle.rejected', reason: 'sem_saida' })
    const dano = danoDaQueda(vehicle)
    const queda = por === null ? { cair: { casas: alturaDaFicha(vehicle), nome: token.name.trim(), ...(dano > 0 ? { dano } : {}) } } : {}
    return { outbound: [], applyVehicle: { op: 'leave', tokenId: token.id, x: spot.x, y: spot.y, ...queda, ...ondeElaDesceu(scene.map, token, spot), ...backgroundSceneId(scene, world) } }
  }

  /**
   * Jogador troca o nome e a foto do PRÓPRIO token. A autoridade é aqui: o
   * token precisa existir no mapa do mestre E estar na posse DELE
   * (`ownership`) — sem essa checagem qualquer jogador renomearia o dragão do
   * mestre ou trocaria a cara do personagem do colega.
   *
   * Pedido de quem não é dono morre em silêncio, como o sinal fora do
   * intervalo: não é mensagem malformada (a forma é válida), é pedido que não
   * vale — responder "recusado" só ensinaria quais ids existem no mapa.
   */
  function handleTokenEdit(clientId: string, msg: TokenEditMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    // A tela dele já pôs a edição (otimista) e só volta pelo snapshot seguinte:
    // recusado, o recorte dele precisa sair de novo mesmo sem a cena mudar. Sem
    // broadcast nenhum (a recusa não muda o mundo), só o `resendView` o manda
    // (análise 18/11, 2.2). Sai em toda recusa, com id que existe ou não: não ensina nada.
    const refuse = (): HostResult => {
      lastViews.delete(playerId)
      return resendView(clientId, playerId, world)
    }
    if (!(ownership[playerId] ?? []).includes(msg.tokenId)) return refuse()
    // Ficha EMPRESTADA (ajudante contratado) é do mestre: o jogador anda com ela, não a renomeia.
    // Ficha emprestada (dono fora): quem a joga move, mas o nome e a cara são do dono.
    if (helperLoans.has(msg.tokenId) || loans.get(msg.tokenId)?.borrowerId === playerId) return refuse()
    // O token pode estar em qualquer cena: a ficha é do jogador, não do mapa aberto.
    const scene = allScenes(world).find((s) => s.map.tokens.some((t) => t.id === msg.tokenId))
    if (scene === undefined) return refuse()
    // NPC EMPRESTADO: NPC do mestre dado pelo "Atribuir" anda e vê, mas o nome e a foto são do mestre.
    // A peça do acervo ligada a personagem Jogador é a ficha dele (`npcDoMestre`): essa ele edita.
    const deJogador = personagensDeJogador(world)
    if (scene.map.tokens.some((t) => t.id === msg.tokenId && npcDoMestre(t, deJogador))) return refuse()
    if (msg.image !== undefined) {
      const at = now()
      const last = lastTokenPhotoAt.get(playerId)
      // Descartada: a tela do jogador já mostra a foto nova (edição otimista) e
      // nenhum broadcast a desfaria — para o host a tela dele não mudou. Volta
      // a tela recebida por último, com a foto que vale.
      if (last !== undefined && at - last < TOKEN_PHOTO_MIN_INTERVAL_MS) return resendView(clientId, playerId, world)
      lastTokenPhotoAt.set(playerId, at)
    }
    const fichaComAFoto = typeof msg.image === 'string' ? fichaComAFotoNoRetrato(scene.map.tokens.find((t) => t.id === msg.tokenId), msg.image, world.rpg) : undefined
    return {
      outbound: [],
      applyTokenEdit: { tokenId: msg.tokenId, name: msg.name, image: msg.image, ...backgroundSceneId(scene, world), ...(fichaComAFoto === undefined ? {} : { fichaComAFoto }) },
    }
  }

  /**
   * A FOTO SEGUE A FICHA, do lado do host: a ficha de personagem ligada ao
   * token, com a foto nova no retrato, quando o retrato dela venceria a foto
   * no mapa (`retratoNoToken` do token já com a foto). É o host que grava, e
   * não o Salvar da ficha pelo jogador: o envio dele podia ficar para trás (a
   * ficha ainda salvando, a lista dele sem a ficha) e, com a pasta no Lobby, a
   * mesa recusava o retrato embutido — o retrato velho voltava por cima da foto.
   */
  function fichaComAFotoNoRetrato(token: Token | undefined, foto: string, rpg: RpgDoMundo | undefined): Personagem | undefined {
    const personagemId = token?.characterId ?? null
    if (personagemId === null) return undefined
    const personagem = rpg?.personagens.find((candidato) => candidato.id === personagemId)
    if (personagem === undefined || retratoNoToken({ image: null, imageData: foto }, personagem) === null) return undefined
    return { ...personagem, retrato: foto }
  }

  /**
   * AURA DA FICHA: o jogador liga ou desliga a aura da PRÓPRIA ficha (o mestre
   * é quem escolhe qual). Mesma autoridade do `token.edit`: só o dono, nunca a
   * emprestada nem o NPC do mestre dado pelo "Atribuir". Ficha sem aura (o
   * mestre não deu, ou tirou nesse meio-tempo) recusa: o jogador não cria aura.
   * Recusa em silêncio, com o recorte dele saindo de novo (a tela dele já
   * trocou o interruptor, otimista).
   */
  function handleTokenAura(clientId: string, msg: TokenAuraMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    // A tela dele já trocou (otimista): a recusa reenvia o recorte (`resendView`), senão ficava até outra mudança.
    const refuse = (): HostResult => {
      lastViews.delete(playerId)
      return resendView(clientId, playerId, world)
    }
    if (!(ownership[playerId] ?? []).includes(msg.tokenId)) return refuse()
    if (helperLoans.has(msg.tokenId) || loans.get(msg.tokenId)?.borrowerId === playerId) return refuse()
    const scene = allScenes(world).find((s) => s.map.tokens.some((t) => t.id === msg.tokenId))
    const token = scene?.map.tokens.find((t) => t.id === msg.tokenId)
    if (scene === undefined || token === undefined || npcDoMestre(token, personagensDeJogador(world))) return refuse()
    const aura = lerAura(token.aura)
    if (aura === null) return refuse()
    // Já está como ele pediu: nada a gravar, nada a mandar.
    if (aura.ligada === msg.ligada) return { outbound: [] }
    return { outbound: [], applyTokenEdit: { tokenId: msg.tokenId, auraLigada: msg.ligada, ...backgroundSceneId(scene, world) } }
  }

  /**
   * JEITO DE ANDAR (22/12/2026, item 22): a dona troca o da PRÓPRIA ficha, entre os que o mestre deixou
   * (`MovimentoDaFicha.doDono`). A mesma autoridade e a mesma recusa do `token.aura`: em silêncio, com o recorte dela
   * saindo de novo.
   */
  function handleTokenJeito(clientId: string, msg: TokenJeitoMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    const refuse = (): HostResult => {
      lastViews.delete(playerId)
      return resendView(clientId, playerId, world)
    }
    if (!(ownership[playerId] ?? []).includes(msg.tokenId)) return refuse()
    if (helperLoans.has(msg.tokenId) || loans.get(msg.tokenId)?.borrowerId === playerId) return refuse()
    const scene = allScenes(world).find((s) => s.map.tokens.some((t) => t.id === msg.tokenId))
    const token = scene?.map.tokens.find((t) => t.id === msg.tokenId)
    if (scene === undefined || token === undefined || npcDoMestre(token, personagensDeJogador(world))) return refuse()
    if (!aDonaPodeTrocarPara(token, msg.jeito)) return refuse()
    const movimento = { jeito: msg.jeito, ...(msg.altura === undefined ? {} : { altura: msg.altura }) }
    // Já está como ela pediu: nada a gravar, nada a mandar.
    if (mapaComJeito(scene.map, msg.tokenId, movimento) === scene.map) return { outbound: [] }
    const at = now()
    const last = lastTokenJeitoAt.get(playerId)
    // Cedo demais: a tela dela já mostra o jeito novo (otimista) e nenhum broadcast o desfaria, como na foto.
    if (last !== undefined && at - last < TOKEN_JEITO_MIN_INTERVAL_MS) return refuse()
    lastTokenJeitoAt.set(playerId, at)
    return { outbound: [], applyTokenEdit: { tokenId: msg.tokenId, movimento, ...backgroundSceneId(scene, world) } }
  }

  /**
   * ITEM QUE ILUMINA: o jogador acende ou apaga um item da mochila da PRÓPRIA
   * ficha. Mesma autoridade do `token.aura` (só o dono; nunca a emprestada nem
   * o NPC do "Atribuir"); a vaga tem de estar na mochila do mapa do mestre e o
   * item, iluminar (`mochilaComAVagaAcesa`). Grava pelo caminho dos itens (o
   * do "Dar a…"), que leva à ficha e espelha nas outras cenas. Recusa em
   * silêncio, com o recorte dele saindo de novo (a tela já trocou, otimista).
   */
  function handleItemAcender(clientId: string, msg: ItemAcenderMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    // A tela dele já trocou (otimista): a recusa reenvia o recorte (`resendView`), senão ficava até outra mudança.
    const refuse = (): HostResult => {
      lastViews.delete(playerId)
      return resendView(clientId, playerId, world)
    }
    // A ficha DELE de verdade (`fichasDoPersonagem`): dono, sem empréstimo, e NPC só a
    // peça do acervo ligada a personagem do tipo Jogador — toda peça do acervo nasce NPC.
    const ficha = fichasDoPersonagem(playerId, world).find(({ token: t }) => t.id === msg.tokenId)
    if (ficha === undefined) return refuse()
    const { scene, token } = ficha
    const vaga = carriedItemsOf(token).find((item) => item.id === msg.itemId)
    if (vaga === undefined || vaga.luz === undefined) return refuse()
    const mochila = mochilaComAVagaAcesa(carriedItemsOf(token), msg.itemId, msg.acesa)
    // Já está como ele pediu: nada a gravar, nada a mandar.
    if (mochila === null) return { outbound: [] }
    return { outbound: [], applyItems: { ...backgroundSceneId(scene, world), mochilas: [{ tokenId: token.id, mochila }], ...autoriaDosItens(playerId) }, seNaoGravar: () => refuse().outbound }
  }

  /**
   * VULTO É SÓ DISTÂNCIA, não disfarce: na luta da cena, com carta dos dois e do MESMO lado, a ordem dos turnos já diz
   * que ele é aliado, e o "Usar" nele não conta nada de novo. A ficha com outro nome não passa por aqui.
   */
  function vultoDeAliadoNaLuta(de: Token, para: Token, scene: HostScene, world: HostWorld): boolean {
    if (tokenPublicNameMode(para.publicName) !== 'same') return false
    // No Dragon Ball o lado é o do combatente, escolhido pelo mestre em "Quem entra".
    const daDBT = options.ponteDaBatalhaDBT?.cena(tableSceneKey(scene))?.combatentes
    if (daDBT !== undefined) return Object.hasOwn(daDBT, de.id) && Object.hasOwn(daDBT, para.id) && daDBT[de.id]?.lado === daDBT[para.id]?.lado
    const turnos = options.ponteDaBatalha?.cena(tableSceneKey(scene))?.turnos
    if (turnos === undefined) return false
    const temCarta = (token: Token): boolean => turnos.cartas.some((carta) => carta.tokenId === token.id)
    if (!temCarta(de) || !temCarta(para)) return false
    return mesmoLadoNaBatalha(de.characterId, para.characterId, { equipes: world.rpg?.equipes, personagens: world.rpg?.personagens ?? [], invocados: quemLutaPeloDono(turnos) })
  }

  /**
   * "USAR" FORA DA BATALHA (Fase 8, SISTEMA.md §5.2): a ficha `tokenId` tem de
   * ser DELE de verdade (`fichasDoPersonagem`: sem empréstimo, sem NPC do
   * mestre), com ou sem personagem ligado (24/12/2026: a ficha solta usa o que
   * está na mochila do token); o alvo, a dele ou uma da MESMA cena que a
   * tela dele mostra com o rosto (vulto e ficha com outro nome respondem como NPC:
   * aceitar diria que são de jogador, e a linha do chat, de quem), menos o vulto
   * do aliado na luta (`vultoDeAliadoNaLuta`). A vaga,
   * o efeito e o gasto a mesa do mestre confere na cópia dela
   * (`options.usarItemFora`): o pedido traz só ids. Valeu: a linha vai ao chat
   * Global (como o aviso do mestre) e a ficha nova chega pelo recorte de sempre.
   */
  function handleItemUsar(clientId: string, msg: ItemUsarMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    const jogador = playerId === undefined ? undefined : players.get(playerId)
    if (playerId === undefined || jogador === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const recusa = (motivo: string): HostResult => reply(clientId, { type: 'item.usar.result', reqId: msg.reqId, ok: false, motivo: motivo.slice(0, ITEM_USAR_MOTIVO_MAX) })
    if (statusOf(playerId) !== 'playing') return recusa('Você ainda não está na mesa')
    const usar = options.usarItemFora
    if (usar === undefined) return recusa('O mestre não usa item pela rede nesta versão')
    const ficha = fichasDoPersonagem(playerId, world).find(({ token: candidato }) => candidato.id === msg.tokenId)
    // Segurança (aceite 3 da Fase 8): a ficha de outro (ou emprestada) cai aqui, antes de qualquer leitura da mochila.
    if (ficha === undefined) return recusa('Esta ficha não é sua')
    const alvo = ficha.scene.map.tokens.find((candidato) => candidato.id === msg.alvoTokenId)
    const naoRecebe = 'Quem recebe precisa ser você ou uma ficha de jogador nesta cena'
    // Sem personagem, quem diz que a ficha é de jogador é a posse: a peça solta do mestre não recebe.
    const deJogador = (token: Token): boolean => token.characterId !== null || Object.keys(ownership).some((dono) => fichasDoPersonagem(dono, world).some(({ token: dele }) => dele.id === token.id))
    if (alvo === undefined || !deJogador(alvo)) return recusa(naoRecebe)
    if (!(ownership[playerId] ?? []).includes(alvo.id)) {
      const map = ficha.scene.map
      const memory = memoryFor(playerId, map, world)
      const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, undefined, undefined, loansFor(playerId))
      const naTela = view.map.tokens.some((t) => t.id === alvo.id)
      const semDono = view.fichasSemDono?.has(alvo.id) === true && !vultoDeAliadoNaLuta(ficha.token, alvo, ficha.scene, world)
      if (!naTela || semDono) return recusa(naoRecebe)
    }
    const feito = usar({
      sceneKey: ficha.scene.sceneId ?? ficha.scene.map.id,
      tokenId: ficha.token.id,
      personagemId: ficha.token.characterId,
      vagaId: msg.vagaId,
      alvoPersonagemId: alvo.characterId,
      alvoTokenId: alvo.id,
      quem: nomeDoJogadorNoHistorico(jogador.name),
    })
    if (!feito.ok) return recusa(feito.motivo)
    const { sent: _saiu, ...doChat } = masterChatSend(feito.texto)
    return { ...doChat, outbound: [...doChat.outbound, { clientId, msg: { type: 'item.usar.result', reqId: msg.reqId, ok: true } }] }
  }

  return {
    handleTokenEdit, handleTokenAura, handleTokenJeito, handleItemAcender, handleItemUsar, handleTokenPiso, handleVehicleBoard,
    handleVehicleLeave,
  }
}
