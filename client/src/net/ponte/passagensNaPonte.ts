/**
 * O pedido de passagem no mapa do mestre: a linha na caixa (com "Ver", o "Não,
 * porque…" e o detalhe lido do mundo de agora), o Volto já, a passagem
 * trancada, a resposta (sozinho ou com o grupo), o que vai junto na
 * passagem e o atalho dentro da cena. Saiu do `createHostBridge` (Fase 3).
 */
import type { ToastSink } from '../avisosDaPonte'
import type { ToastAction, ToastResposta } from '../../stores/toastStore'
import type {
  AppliedDoor,
  AppliedTransfer,
  HostResult,
  HostSession,
  HostWorld,
  Outbound,
  PartesDoBroadcast,
  TravelRequest,
} from '../hostSession'
import { clampTravelDenyText, TRAVEL_DENY_TEXT_MAX_LENGTH } from '../protocol'
import { CHEGADA_TOAST_MS } from '../avisoDeChegada'
import { linhaDoPedidoVivo } from '../../lib/pedidoVivo'
import { holdAlongSeats } from '../../lib/gatherParty'
import { comAsCasasDeQuemVaiABordo, type ChaoDoPassageiro } from '../../lib/travessiaDaFicha'
import { passengerIdsOf } from '../../lib/vehicle'
import { casasNoSalto } from '../../lib/vehicleHop'
import type { HostBridgeDeps } from './tiposDaPonte'
import { pinKeyLine, travelWithText } from './textosDaPonte'

/**
 * O que as passagens leem da ponte. A sessão e os motivos recentes do "Não,
 * porque…" (`let` do `createHostBridge`) entram como `lerSessao` e
 * `lerTravelDenyRecents`.
 */
export interface ContextoDasPassagens {
  deps: HostBridgeDeps
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  lerTravelDenyRecents: () => string[]
  travelToasts: Map<string, string>
  travelsComCabine: Set<string>
  releaseCabine: (requestId: string) => void
  announceArrival: (transfer: AppliedTransfer) => void
  heldToasts: Map<string, string>
  doorToasts: Map<string, string>
  world: () => HostWorld
  clock: () => number
  moveAndLog: (transfer: AppliedTransfer) => boolean
  notifyPlayersIfChanged: () => void
  dispatch: (result: HostResult) => Promise<void>
  broadcastNow: (partes?: PartesDoBroadcast) => void
  scheduleBroadcast: () => void
  pruneTravelToasts: () => void
  rememberDenyReason: (motivo: string) => void
}

/** Uma passagem que a sessão aprovou, com a ficha ainda por mover. */
interface Viajante {
  result: HostResult
  transfer: AppliedTransfer
}

export function criarPassagensNaPonte(ctx: ContextoDasPassagens) {
  const {
    deps,
    toastSink,
    lerSessao,
    lerTravelDenyRecents,
    travelToasts,
    travelsComCabine,
    releaseCabine,
    announceArrival,
    heldToasts,
    doorToasts,
    world,
    clock,
    moveAndLog,
    notifyPlayersIfChanged,
    dispatch,
    broadcastNow,
    scheduleBroadcast,
    pruneTravelToasts,
    rememberDenyReason,
  } = ctx

  /**
   * "há 3 min · agora a 20 casas do pino", lido do mundo de AGORA a cada
   * chamada (a tela relê sozinha). `''` quando o pedido já não espera: a
   * linha não inventa idade para pergunta respondida. Não envia nada.
   */
  const travelDetail = (requestId: string): string => {
    const session = lerSessao()
    const status = session === null ? null : session.travelRequestStatus(requestId, world())
    if (status === null) return ''
    return linhaDoPedidoVivo(clock() - status.requestedAt, status.distanceCells)
  }

  /** Tira o aviso de espera do Volto já: a pergunta voltou ou o pedido morreu. */
  const dismissHeld = (requestId: string) => {
    const toastId = heldToasts.get(requestId)
    if (toastId === undefined) return
    heldToasts.delete(requestId)
    toastSink.dismiss(toastId)
  }

  /**
   * VOLTO JÁ: o "Deixar ir" não levou ninguém porque o jogador está fora da
   * mesa. O mestre precisa LER isso — sem o aviso, ele acha que liberou, e a
   * pergunta que volta na volta do jogador parece repetida à toa. Fica até a
   * pergunta voltar (ou o pedido morrer): é o estado do pedido, não um fato
   * que passa.
   */
  const announceHeld = (request: TravelRequest) => {
    dismissHeld(request.requestId)
    const toastId = toastSink.push('info', `${request.playerName} está no Volto já: o "Deixar ir" para ${request.toSceneName} espera a volta, e a pergunta volta aqui.`, null)
    heldToasts.set(request.requestId, toastId)
  }

  /**
   * Resposta ao pedido de passagem. `allow`: "Deixar ir" (ou "Liberar uma
   * vez", no pino trancado); `'pede'`: "Passar para pede" — o jogador passa e
   * o pino trancado vira "pede" na cena dele. `motivo`: o texto do "Não,
   * porque…" (só com `allow` falso).
   */
  const answerTravel = (requestId: string, allow: boolean | 'pede', motivo?: string) => {
    const session = lerSessao()
    const toastId = travelToasts.get(requestId)
    travelToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    // Qualquer resposta tira o ocupante da cabine: "Não" e recusa a deixam na
    // parada, livre; "Deixar ir" a leva (e o broadcast da chegada já sai).
    releaseCabine(requestId)
    if (session === null) return
    if (allow === false) {
      const pendente = session.isTravelPending(requestId)
      void dispatch(session.denyTravel(requestId, motivo))
      // Só o motivo que chegou a ser dito entra nos recentes: pedido que já tinha morrido não conta.
      if (pendente && motivo !== undefined && motivo.trim().length > 0) rememberDenyReason(clampTravelDenyText(motivo.trim()))
      // O pedido saiu da sessão: o selo "pedido" da lista Cenas sai junto.
      notifyPlayersIfChanged()
      return
    }
    const result = allow === 'pede' ? session.approveLockedTravelAsAsk(requestId, world()) : session.approveTravel(requestId, world())
    if (result.travelHeld !== undefined) {
      announceHeld(result.travelHeld)
      notifyPlayersIfChanged()
      return
    }
    if (result.applyPinPassage !== undefined) {
      const { pinId, passagem, sceneId, exitId } = result.applyPinPassage
      // Pelo pino (a principal), a chamada de sempre; `exitId` só vai quando é uma saída extra.
      if (exitId === undefined) deps.setPinPassage?.(pinId, passagem, sceneId)
      else deps.setPinPassage?.(pinId, passagem, sceneId, exitId)
    }
    if (result.applyTransfer === undefined) {
      // Recusa da revalidação (o token andou, o pino sumiu, a porta foi
      // trancada) ou pedido que já morreu.
      void dispatch(result)
      // Barrada do outro lado depois do aviso: o pedido volta como disputa,
      // e o mestre decide lendo quem barrou.
      if (result.travelRequest !== undefined) askTravel(result.travelRequest)
      notifyPlayersIfChanged()
      return
    }
    completeTransfer(result, result.applyTransfer)
  }

  /**
   * "Deixar ir com quem está perto": a sessão revalida tudo no clique (quem
   * pediu e quem ainda está perto) e devolve quem pediu primeiro. Cada um
   * passa pela mesma conclusão do "Deixar ir" — a ficha muda de cena pela
   * store (`transferToken`, fora do desfazer), depois o "Você chegou".
   */
  const answerTravelTogether = (requestId: string) => {
    const session = lerSessao()
    const toastId = travelToasts.get(requestId)
    travelToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    const [lead, ...companions] = session.approveTravelTogether(requestId, world())
    if (lead === undefined || lead.applyTransfer === undefined) {
      // Pedido que já morreu, ou recusa da revalidação: ninguém foi.
      if (lead !== undefined) void dispatch(lead)
      // Barrada do outro lado depois do aviso: como no "Deixar ir"
      // (`answerTravel`), o pedido volta à Caixa como disputa. Sem isso o
      // jogador seguia "Aguardando o mestre…" e o mestre não tinha onde responder.
      if (lead?.travelRequest !== undefined) askTravel(lead.travelRequest)
      notifyPlayersIfChanged()
      return
    }
    // Quem foi junto e também tinha pedido: o aviso dele sai junto (`pruneTravelToasts`, lá dentro).
    completeTransfers([lead, ...companions].flatMap((result) => (result.applyTransfer === undefined ? [] : [{ result, transfer: result.applyTransfer }])))
  }

  /**
   * Move a ficha de quem viaja e, SÓ se ela passou, cada ficha que atravessa
   * junto pela mesma travessia da store:
   *
   * AJUDANTE CONTRATADO: as fichas emprestadas a este jogador que estavam na
   * mesma cena de partida (`transfer.companions`). O ajudante que não der para
   * mover (sumiu da cena) fica onde estava: a viagem do dono não desanda por
   * causa dele.
   *
   * LEVAR FICHA JUNTO: as fichas que `tokenId` leva (`transfer.junto`). Ficha
   * levada que não passou (sumiu entre a validação e aqui) não desfaz a de
   * quem leva: ela chegou, e é isso que o aviso diz.
   *
   * MONTARIA E FAMILIAR: o séquito (`transfer.entourage`), cada um na casa que
   * a sessão escolheu. O diário e o "Você chegou" são da ficha principal: o
   * pônei não é viagem à parte.
   *
   * Devolve se a ficha PRINCIPAL mudou de cena.
   */
  const applyTransferAlong = (transfer: AppliedTransfer): boolean => {
    // ATALHO NA MESMA CENA (`fromSceneId === toSceneId`): cada ficha só anda
    // (`moveWithinScene`); a troca de cena da store recusaria origem e destino iguais.
    const mover = transfer.fromSceneId === transfer.toSceneId ? moveWithinScene : deps.applyTransfer
    if (mover === undefined) return false
    const apply = (ficha: AppliedTransfer): boolean => mover(comACasaDeQuemVaiABordo(ficha))
    // `tamanho` (Desfazer) é só da ficha da frente: quem vai junto chega como entra lá.
    const { companions = [], junto, entourage, tamanho, ...alone } = transfer
    // VEÍCULO: quem vem a bordo da principal (`adventureStore.transferToken`)
    // não senta na casa já dada a quem atravessa depois dela, logo abaixo.
    const current = world()
    const from = [current.open, ...current.background].find((scene) => scene.sceneId === transfer.fromSceneId)
    // As casas guardadas no tamanho com que cada uma CHEGA (padrão da cena de chegada); no atalho, o de agora.
    const to =
      transfer.fromSceneId === transfer.toSceneId ? undefined : [current.open, ...current.background].find((scene) => scene.sceneId === transfer.toSceneId)
    const hold = from === undefined ? alone.hold : holdAlongSeats(alone.hold, [...companions, ...(junto ?? []), ...(entourage ?? [])], from.map, to?.map)
    const frente = hold === undefined ? alone : { ...alone, hold }
    if (!apply(tamanho === undefined ? frente : { ...frente, tamanho })) return false
    // Ausente é o caso comum (ninguém acompanha), não falha.
    for (const companion of companions) apply({ ...alone, tokenId: companion.tokenId, x: companion.x, y: companion.y })
    for (const carried of junto ?? []) apply({ ...alone, tokenId: carried.tokenId, x: carried.x, y: carried.y })
    // No Desfazer, o piso e o tamanho de antes vêm na própria casa (`EntourageSeat`).
    for (const seat of entourage ?? []) apply({ ...alone, ...seat })
    return true
  }

  /**
   * VEÍCULO: a casa de cada passageiro com dona é procurada no mapa que a tela dela tem (`HostSession.chaoDaDona`), como a de quem
   * atravessa a pé, e segue pronta em `hold.aBordo`. Ninguém a bordo: a travessia como veio.
   */
  const comACasaDeQuemVaiABordo = (transfer: AppliedTransfer): AppliedTransfer => {
    const { tokenId, x, y, hold } = transfer
    const current = world()
    const cena = (sceneId: string) => [current.open, ...current.background].find((scene) => scene.sceneId === sceneId)?.map
    const [from, to] = [cena(transfer.fromSceneId), cena(transfer.toSceneId)]
    if (from === undefined || to === undefined || passengerIdsOf(from, tokenId).length === 0) return transfer
    const chaoDe: ChaoDoPassageiro = (passageiroId, mapa, onde) => lerSessao()?.chaoDaDona(passageiroId, mapa, onde) ?? null
    if (transfer.fromSceneId !== transfer.toSceneId) return { ...transfer, hold: comAsCasasDeQuemVaiABordo(from, to, transfer, chaoDe) }
    return { ...transfer, hold: { seats: [], keepClear: [], ...hold, aBordo: casasNoSalto(from, tokenId, x, y, hold, chaoDe) } }
  }

  /**
   * ATALHO NA MESMA CENA: a ficha só anda dentro do mapa, pelo mesmo caminho
   * do movimento do jogador (fora do desfazer do mestre). A troca de cena da
   * store recusa origem e destino iguais, e está certa: não há o que trocar.
   * A cena aberta vai sem `sceneId`, como o movimento de sempre.
   */
  const moveWithinScene = (transfer: AppliedTransfer): boolean => {
    const { tokenId, x, y, toSceneId, hold } = transfer
    const current = world()
    const scene = [current.open, ...current.background].find((s) => s.sceneId === toSceneId)
    const aberta = current.open.sceneId === toSceneId
    const aBordo = scene === undefined ? [] : passengerIdsOf(scene.map, tokenId)
    // VEÍCULO: quem atravessa é o veículo da motorista, com gente a bordo — salta com todos.
    if (aBordo.length > 0 && deps.applyVehicleHop !== undefined) {
      deps.applyVehicleHop(tokenId, x, y, aberta ? undefined : toSceneId, hold)
    } else if (aberta) deps.applyMove(tokenId, x, y)
    else deps.applyMove(tokenId, x, y, toSceneId)
    deps.avisarCorpoNaParede?.(toSceneId, [tokenId, ...aBordo])
    return true
  }

  /**
   * ATALHO NA MESMA CENA: "Ana atravessou para outro ponto de Torre". Não
   * entra no cartão "entrou em" da cena (`announceArrival`): ela não chegou,
   * só andou dentro dela. Some sozinho como o cartão de chegada.
   */
  const announceShortcut = (transfer: AppliedTransfer) => {
    const goTo = deps.onGoToScene
    toastSink.push(
      'info',
      `${transfer.playerName} atravessou para outro ponto de ${transfer.toSceneName}`,
      CHEGADA_TOAST_MS,
      goTo === undefined ? {} : { actions: [{ label: 'Ir lá', run: () => goTo(transfer.toSceneId, transfer.x, transfer.y, transfer.piso ?? 0) }] },
    )
  }

  /** A ficha troca de cena: "Deixar ir" do mestre ou pino livre. Quem viaja sozinho é a lista de um (`completeTransfers`). */
  const completeTransfer = (result: HostResult, transfer: AppliedTransfer) => completeTransfers([{ result, transfer }])

  /**
   * As fichas trocam de cena. Move TODAS pela store ANTES de mandar o
   * `scene.changed`, e só avisa a chegada de quem moveu. No atalho na mesma
   * cena ela só anda (`moveWithinScene`).
   *
   * VIAJAR JUNTO: a sessão já contou que cada um chegou (`approveTravelTogether`).
   * Uma tela mandada com alguém ainda por mover o via "na cena errada" e dizia
   * "O mestre levou você", por cima do "Você chegou" dele. Por isso: todos
   * movem, todos são avisados, e só então sai uma tela.
   */
  const completeTransfers = (viajantes: readonly Viajante[]) => {
    // `moveAndLog` passa por `applyTransferAlong`: quem ela leva vai junto, e
    // no atalho na mesma cena ela só anda (`moveWithinScene`).
    const chegaram: Viajante[] = []
    const ficaram: Viajante[] = []
    for (const viajante of viajantes) (moveAndLog(viajante.transfer) ? chegaram : ficaram).push(viajante)
    // LEVAR FICHA JUNTO: o pedido de passagem de quem foi levado morreu na
    // sessão (`carriedAlong`); o aviso "Fulano quer passar por…" sai junto,
    // senão o "Deixar ir" dele ficaria na tela sem fazer nada.
    pruneTravelToasts()
    for (const { result } of ficaram) {
      // O "Você chegou" não pode sair: a ficha não saiu do lugar.
      // Só a quem PEDIU: o dono de uma ficha levada junto (`by: 'master'`) não pediu nada.
      const askers = result.outbound.filter(({ msg }) => !(msg.type === 'scene.changed' && msg.by !== undefined))
      // Quem foi levado e perdeu o pedido que esperava o mestre lê a recusa dele (`lostTravels`).
      void dispatch({
        outbound: [...askers.map(({ clientId }) => ({ clientId, msg: { type: 'pin.travel.rejected', reason: 'unavailable' } }) satisfies Outbound), ...(result.lostTravels ?? [])],
      })
    }
    if (chegaram.length === 0) {
      // O pedido já saiu da sessão ao ser aprovado: o selo da lista Cenas não pode ficar.
      notifyPlayersIfChanged()
      return
    }
    // A cabine anda ANTES do broadcast: quem ficou na parada de partida já
    // recebe "longe" no mesmo envio em que o viajante chega.
    for (const { result } of chegaram) if (result.applyCabine !== undefined) deps.applyCabine?.(result.applyCabine)
    // Primeiro `scene.changed`, depois o snapshot da cena nova: a ordem dos
    // `net_send` é a ordem em que o jogador recebe.
    for (const { result } of chegaram) void dispatch(result)
    broadcastNow()
    notifyPlayersIfChanged()
    for (const { result, transfer } of chegaram) {
      if (transfer.fromSceneId === transfer.toSceneId) announceShortcut(transfer)
      else announceArrival(transfer)
      // CHAVE ABRE PORTA no pino trancado: só depois de a ficha mudar de cena —
      // se não moveu, ninguém abriu nada.
      if (result.pinKeyUsed !== undefined) toastSink.push('info', pinKeyLine(result.pinKeyUsed))
    }
  }

  /**
   * "Ana abriu a porta" / "Ana fechou a porta" (com "em Cripta" quando é numa
   * cena de fundo). Aviso comum, some sozinho; o novo do mesmo jogador
   * substitui o anterior dele para o abre-e-fecha não empilhar.
   */
  const announceDoor = (door: AppliedDoor) => {
    const previous = doorToasts.get(door.playerId)
    if (previous !== undefined) toastSink.dismiss(previous)
    const where = door.sceneName === undefined ? '' : ` em ${door.sceneName}`
    const text = `${door.playerName} ${door.open ? 'abriu' : 'fechou'} a porta${where}`
    doorToasts.set(door.playerId, toastSink.push('info', text))
  }

  /**
   * Pedido de passagem válido: vira um aviso que ESPERA o mestre (não some
   * sozinho — o jogador está parado olhando "Aguardando o mestre…"). O × vale
   * "Não": a pergunta nunca some sem resposta. Grupo "Pedidos": com dois ou
   * mais esperando, viram uma caixa só, e o "Deixar todos" dela roda o
   * "Deixar ir" (`emLote`) de cada um — a mesma revalidação, pedido a pedido.
   *
   * Embaixo da frase, a linha viva "há 3 min · agora a 20 casas do pino"
   * (`travelDetail`): o mestre vê quem espera há mais tempo e se a ficha
   * ainda está no pino antes de deixar ir.
   */
  const askTravel = (request: TravelRequest) => {
    const session = lerSessao()
    dismissHeld(request.requestId)
    if (request.trancada === true) {
      askLockedTravel(request)
      return
    }
    // BARRADA do outro lado: é uma disputa, e o botão diz o que ele faz com a
    // barra. Fora do "Deixar todos" e do "com quem está perto": quebrar a barra
    // de um colega não vai em lote.
    const barrada = request.barradaPor
    // Quem está perto AGORA, só para oferecer o botão e dizer quantos; o
    // clique conta de novo (`answerTravelTogether`), porque o grupo anda.
    const nearby = session === null || barrada !== undefined ? 0 : session.travelCompanions(request.requestId, world()).length
    const together = nearby === 0 ? [] : [{ label: `Deixar ir com quem está perto (${nearby})`, run: () => answerTravelTogether(request.requestId) }]
    // Pino com passe: o mestre lê que o pedido veio porque a ficha não tem o passe.
    const semPasse = request.motivo === 'sem-passe' ? ' (sem passe)' : ''
    // CABINE DE TRANSPORTE: quem pede com a cabine ali embarcou — o aviso diz
    // em qual cabine ele está, e a parada passa a dizer "ocupada" aos outros.
    const naCabine = request.cabine === undefined ? '' : ` (na cabine ${request.cabine})`
    if (request.cabine !== undefined) {
      travelsComCabine.add(request.requestId)
      scheduleBroadcast()
    }
    const destino = `${travelWithText(request)} por ${request.pinLabel} → ${request.toSceneName}${semPasse}${naCabine}`
    // Na volta do Volto já é a MESMA pergunta: o texto diz por que ela reaparece.
    const pergunta =
      request.heldWhileAway === true
        ? `${request.playerName} voltou do Volto já e ainda quer passar${destino}. O "Deixar ir" esperou a volta.`
        : `${request.playerName} quer passar${destino}`
    const text = barrada === undefined ? pergunta : `${pergunta} (barrada do outro lado por ${barrada})`
    const toastId = toastSink.push('instrucao', text, null, {
      actions:
        barrada === undefined
          ? [
              { label: 'Deixar ir', run: () => answerTravel(request.requestId, true), emLote: true },
              ...together,
              ...travelVerAction(request.requestId),
              { label: 'Não', run: () => answerTravel(request.requestId, false) },
            ]
          : [
              { label: 'Passa (quebra a barra)', run: () => answerTravel(request.requestId, true) },
              ...travelVerAction(request.requestId),
              { label: 'A barra aguenta', run: () => answerTravel(request.requestId, false) },
            ],
      onDismiss: () => answerTravel(request.requestId, false),
      grupo: 'Pedidos',
      resposta: travelDenyResposta(request.requestId),
      detalhe: () => travelDetail(request.requestId),
    })
    travelToasts.set(request.requestId, toastId)
  }

  /**
   * "Ver" de uma linha de pedido de passagem (comum ou pelo pino trancado): o
   * editor vai à ficha de quem pediu, e a linha fica (`mantem`) — olhar não
   * responde. A ficha é lida no clique: ela pode ter andado. Sem quem leve o
   * editor, nenhum "Ver".
   */
  const travelVerAction = (requestId: string): ToastAction[] => {
    const goTo = deps.onGoToPoint
    if (goTo === undefined) return []
    return [
      {
        label: 'Ver',
        mantem: true,
        run: () => {
          const target = lerSessao()?.travelTarget(requestId, world()) ?? null // null = sala fechada, pedido decidido ou ficha fora de cena
          if (target !== null) goTo(target.sceneId, target.x, target.y)
        },
      },
    ]
  }

  /** "Não, porque…" de uma linha de pedido de passagem: o motivo curto chega só a quem pediu. */
  const travelDenyResposta = (requestId: string): ToastResposta => ({
    rotulo: 'Não, porque…',
    maxLength: TRAVEL_DENY_TEXT_MAX_LENGTH,
    enviar: (texto) => answerTravel(requestId, false, texto),
    recentes: () => lerTravelDenyRecents(),
  })

  /**
   * Pedido pelo pino TRANCADO que aceita tentativas: a mesma linha em
   * "Pedidos", com as respostas do cadeado. "Liberar uma vez" leva o jogador e
   * deixa o pino trancado (é ela que o "Deixar todos" roda, `emLote`); "Passar
   * para pede" leva e troca o modo, para a próxima passagem perguntar; "Não"
   * (e o ×) recusa, e "Não, porque…" recusa com o motivo, como na linha comum.
   * "Ver" leva o editor à ficha de quem pediu sem responder. Sem quem troque o
   * modo, a linha fica sem "Passar para pede".
   */
  const askLockedTravel = (request: TravelRequest) => {
    const paraPede = deps.setPinPassage === undefined ? [] : [{ label: 'Passar para pede', run: () => answerTravel(request.requestId, 'pede') }]
    const toastId = toastSink.push('instrucao', `${request.playerName} quer passar${travelWithText(request)} por ${request.pinLabel} (trancada) → ${request.toSceneName}`, null, {
      actions: [
        { label: 'Liberar uma vez', run: () => answerTravel(request.requestId, true), emLote: true },
        ...paraPede,
        ...travelVerAction(request.requestId),
        { label: 'Não', run: () => answerTravel(request.requestId, false) },
      ],
      onDismiss: () => answerTravel(request.requestId, false),
      grupo: 'Pedidos',
      resposta: travelDenyResposta(request.requestId),
    })
    travelToasts.set(request.requestId, toastId)
  }

  return { applyTransferAlong, completeTransfer, announceDoor, askTravel, answerTravel }
}
