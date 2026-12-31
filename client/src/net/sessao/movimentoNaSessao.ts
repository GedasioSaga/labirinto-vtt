import { ateOndeOFolegoDeixa, casasDoPasso } from '../../regras/vida/folego'
import { criarFolegoNaSessao } from './folegoNaSessao'
import { type MapData, type Token, type Wall, type Prop, type Abismo, type Agua, type FloorPiece, type RegionPoint } from '../../types/map'
import { naCelulaDoRecorte } from '../../lib/agua/regra'
import { ehPlataformaNoAr } from '../../regras/ceu/plataforma'
import { trechoNoConhecido, cliqueParaAndarLigado } from '../../lib/cliqueParaAndar'
import { type TokenMoveMessage, type HostMessage, type PinTravelCancelReason, type TrilhaNoFio } from '../protocol'
import { findTokenPath } from '../../lib/collision'
import { validateTokenMove, type TokenMoveOptions, type TokenMoveRejection, type TokenMoveResult } from '../../lib/moveValidation'
import { type ParedeDoPasso } from '../../lib/batalha/blocos'
import { paredesQueBarramOCaminho } from '../../lib/batalha/movimentoEmBatalha'
import { ehParedeDeAbismo, ladoNaTela } from '../../lib/abismo'
import { alcancePeloObjeto } from '../../lib/obstaculosDeObjeto'
import { mapaDoPiso, pisoDe } from '../../lib/pisos'
import { type HostScene, tableSceneKey, type HostWorld, allScenes } from './mundoDaSessao'
import { paredesDaMuralha, casasDaMuralha } from '../../lib/batalha/zona'
import { type HostResult } from './resultadoDaSessao'
import { isWorldMap } from '../../lib/caravan'
import { carriedBy } from '../../lib/carry'
import { vehicleCarrying, driverOf, passengerIdsOf, driveTarget, moveTokenWithVehicle, withRiders } from '../../lib/vehicle'
import { mapaComOJeitoDoVeiculo } from '../../regras/movimento/jeito'
import { medidasDoCorpo, temCorpo } from '../../regras/veiculo/corpo'
import type { NaTelaDeQuemDirige, Pose } from '../../regras/veiculo/estrada'
import { terraNoCaminho } from '../../regras/veiculo/naAgua'
import { comOsCascos } from '../../regras/veiculo/casco'
import { estaCaido } from '../../regras/veiculo/caido'
import { estaNoAr, mapaDoPassoDoVeiculo, podeVoar } from '../../regras/veiculo/noAr'
import { passoDoCorpo } from '../../regras/veiculo/passoDoCorpo'
import { ateOndeATrilhaVai, caminhoDoDisco, ondeOVeiculoNaoFica } from '../../regras/veiculo/trilha'
import { paredesDoChaoParaAFicha, paredesParaAndarDaFicha } from '../../regras/movimento/paredes'
import { paredesComVaoDasPortas } from '../../regras/vaoDaPorta'
import { TERRENO_NEUTRO, terrenoDaCena, type TerrenoDaCena } from '../../regras/movimento/terreno'
import { congeladaPresaA, estaCongelada } from '../../lib/congelar'
import { nomeDoJogadorNoHistorico } from '../../lib/ajusteDaFicha'
import type { ChaoDaChegada } from '../../lib/nevoa/chegadaDela'
import { aQueSegurou, esbarradasNoLugar } from '../../lib/nevoa/esbarraoNaSecreta'
import { paredesComASecretaFechada, salasFechadasPara } from '../../lib/nevoa/escondidoDela'
import { semAsZonasAbertasA } from '../../lib/nevoa/salaSecreta'
import { type Outbound, type AppliedMove, type TravelCancelled, type FrozenTravel } from './tiposDosPedidos'
import { objetoEscondidoDosJogadores, fichasNaCamadaDoJogador } from '../../lib/fogFilter'
import { isPointKnown } from '../../lib/knownPath'
import { comAsSecretasAbertas, escondidosDosJogadores, mapaDoPasso, semAParedeSobEla } from '../../lib/nevoa/escondidoDosJogadores'
import { alcancaPino } from '../../regras/alcance'
import { soNaImagem } from '../../lib/importarMapa/paredesDaImagem'
import { type HostSessionOptions } from '../contratoDaSessao'
import { type PlayerRecord, type PendingTravel, type TravelCheck } from './registrosDaSessao'
import { type PlayerMemory } from '../memoriaNoHost'
import { type ViewInputs } from '../telaEnviadaNoHost'
import { type PlataformaVista } from '../../types/mapa/plataformas'

// MOVIMENTO NA SESSÃO: o token.move do jogador (a caminhada pelo que ele conhece, as paredes
// do esbarrão, o veículo dirigido), quem fica para trás no pedido de passagem, as viagens
// congeladas e o desistir do pedido. Saiu de hostSession.ts (Fase 3).

export interface ContextoDoMovimento {
  options: HostSessionOptions
  players: Map<string, PlayerRecord>
  byClient: Map<string, string>
  ownership: Record<string, string[]>
  pendingTravels: Map<string, PendingTravel>
  awayPlayers: Set<string>
  telaDoJogador: Map<string, MapData>
  emBatalha: (scene: HostScene) => boolean
  tokenPisoOf: (tokenId: string, map: MapData) => number
  existingMemory: (playerId: string, map: MapData, piso?: number) => PlayerMemory | undefined
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  inPausedScene: (scene: HostScene | null) => boolean
  presaNoTrem: (clientId: string, scene: HostScene, passo: { tokenId: string; x: number; y: number }) => 'no_trem' | 'trem_portas' | null
  /** O passo que termina num vagão de metrô com mapa de dentro a leva para lá; `a_bordo` = quem vai num veículo não entra. `null` = é só um passo. */
  entraPeloPasso: (clientId: string, scene: HostScene, token: Token, para: { x: number; y: number }, world: HostWorld) => HostResult | 'a_bordo' | null
  backgroundSceneId: (scene: HostScene, world: HostWorld) => { sceneId?: string }
  reply: (clientId: string, msg: HostMessage) => HostResult
  occupantsSeenBy: (playerId: string, map: MapData) => readonly Token[] | undefined
  secretReveals: Map<string, Set<string>>
  lastViews: Map<string, ViewInputs>
  forgetSentView: (playerId: string) => void
  chaoDeQuemChega: (playerId: string, to: MapData, ficha: Token) => ChaoDaChegada
  validTravel: (playerId: string, pinId: string, exitId: string, world: HostWorld, withKey?: boolean, passaCadeado?: boolean, tokenIds?: readonly string[], chosenReach?: number) => TravelCheck
}

/** O passo do veículo que ela dirige. `rumo`: para onde ele ficou olhando no fim do arrasto; ausente = o giro do passo reto. */
type PassoDoVeiculo = { ok: true; vehicleId: string; x: number; y: number; rumo?: number; caminho?: readonly Pose[]; parou?: TokenMoveRejection } | { ok: false; reason: TokenMoveRejection }

/** O que a recusa do passo diz a ela. */
type Recusa = Omit<Extract<HostMessage, { type: 'token.move.rejected' }>, 'type' | 'reqId'>
/** O passo dela num mapa: o da ficha e, no volante, o do veículo. */
type PassoTentado = { ok: true; result: Extract<TokenMoveResult, { ok: true }>; drive: Extract<PassoDoVeiculo, { ok: true }> | null } | { ok: false; recusa: Recusa }

export function criarMovimentoNaSessao(ctx: ContextoDoMovimento) {
  const {
    options, players, byClient, ownership, pendingTravels, awayPlayers, telaDoJogador, emBatalha, tokenPisoOf,
    existingMemory, sceneFor, inPausedScene, presaNoTrem, entraPeloPasso, backgroundSceneId, reply, occupantsSeenBy, secretReveals, validTravel,
    lastViews, forgetSentView, chaoDeQuemChega,
  } = ctx

  const { folegoDoPasso } = criarFolegoNaSessao(options.now ?? Date.now)

  /**
   * CLICAR PARA ANDAR: o trecho da ficha até (`to.x`, `to.y`) fica todo no que
   * o jogador conhece — a visão e a memória do último snapshot dele, fora do
   * `concealed` que ele recebeu. Sem snapshot ainda, ele não conhece nada.
   */
  function caminhadaNoConhecido(playerId: string, map: MapData, tokenId: string, to: { x: number; y: number }): boolean {
    const memory = existingMemory(playerId, map)
    const token = map.tokens.find((t) => t.id === tokenId)
    if (memory === undefined || token === undefined) return false
    return trechoNoConhecido(map, token, to, { explored: memory.exp, vision: memory.vision, concealed: memory.ocultas ?? memory.covered })
  }

  /**
   * MODO BATALHA (regra de 27/10, esbarrar REVELA E AVISA): o passo andou
   * menos do que andaria só com as paredes que o jogador conhece (a mesma
   * conta da prévia dele, `previaDoPasso.ts`)? Então devolve as paredes fora
   * do recorte que barraram a ficha (vazio quando não foi parede).
   */
  function paredesDoEsbarrao(
    floorMap: MapData,
    playerId: string,
    msg: TokenMoveMessage,
    ownership: Parameters<typeof validateTokenMove>[2],
    occupants: readonly Token[] | undefined,
    paredesDoJogador: readonly Wall[],
    blocosNoHost: number,
    muralha: readonly ParedeDoPasso[],
    aVista: Pick<TokenMoveOptions, 'aguaAVista' | 'terreno' | 'salasAbertas'> & Pick<NonNullable<TokenMoveOptions['batalha']>, 'vaosDoJogador'>,
  ): Wall[] {
    // L7 (MUR): a Muralha é parede que ele conhece: entra na conta "só com o que ele conhece" também.
    // A água e o poço seguram aqui como no passo de verdade: se foram eles que pararam a ficha, não foi parede.
    const soConhecidas = validateTokenMove({ ...floorMap, walls: [...paredesDoJogador] }, { playerId, tokenId: msg.tokenId, x: msg.x, y: msg.y }, ownership, {
      occupants,
      aguaAVista: aVista.aguaAVista,
      terreno: aVista.terreno,
      salasAbertas: aVista.salasAbertas,
      // Os cascos pousados já vêm em `paredesDoJogador`.
      cascos: [],
      batalha: { paredesDoJogador, comCaminho: true, muralha, vaosDoJogador: aVista.vaosDoJogador },
    })
    if (!soConhecidas.ok || soConhecidas.blocos === undefined || soConhecidas.blocos <= blocosNoHost || soConhecidas.caminho === undefined) return []
    const conhecidas = new Set(paredesDoJogador.map((w) => w.id))
    const ficha = floorMap.tokens.find((t) => t.id === msg.tokenId)
    if (ficha === undefined) return []
    const grade = { grid: floorMap.grid, colunas: floorMap.width, linhas: floorMap.height }
    return paredesQueBarramOCaminho(soConhecidas.caminho, paredesComVaoDasPortas(floorMap.walls), conhecidas, { x: ficha.x, y: ficha.y, tamanho: ficha.size }, grade)
  }

  /**
   * ESBARRAR MOSTRA A PAREDE: estas passam a valer na tela dela, e só na dela, no lugar em que estão. `true` = alguma é nova, e a
   * próxima tela sai mesmo sem nada ter mudado no mapa.
   */
  function lembrarDoEsbarrao(playerId: string, map: MapData, piso: number, paredes: readonly Wall[]): boolean {
    const memoria = existingMemory(playerId, map, piso)
    if (memoria === undefined) return false
    const reveladas = (memoria.paredesReveladas ??= new Map())
    const noLugar = esbarradasNoLugar(paredes, reveladas)
    const novas = paredes.filter((w) => noLugar?.has(w.id) !== true)
    if (novas.length === 0) return false
    for (const { id, x1, y1, x2, y2 } of novas) reveladas.set(id, { x1, y1, x2, y2 })
    lastViews.delete(playerId)
    forgetSentView(playerId)
    return true
  }

  /**
   * MODO BATALHA: as paredes que o jogador conhece no piso da `ficha` na cena
   * `mapId` — as da última tela que saiu para ele (`telaDoJogador`: a da
   * entrada também conta). `null` sem tela dessa cena (aí ele não conhece nada
   * a mais nem a menos que o mestre).
   */
  function paredesDoRecorte(playerId: string, mapId: string, daMesa: Token): Wall[] | null {
    const recorte = telaDoJogador.get(playerId)
    if (recorte === undefined || recorte.id !== mapId) return null
    // A PONTE em que ela está leva na tela dela outro número: com o do mestre ela não estaria em ponte nenhuma, e a beira de baixo a prenderia.
    const { naPonte: _doMestre, ...noChao } = daMesa
    const naPonte = recorte.tokens.find((t) => t.id === daMesa.id)?.naPonte
    const ficha: Token = naPonte === undefined ? noChao : { ...noChao, naPonte }
    // BARRANCO: o que ele vê do barranco (o do recorte) também segura a conta dele.
    // OBJETO QUE BARRA: e o objeto grande que ele vê (os do recorte), menos o que contém a ficha.
    // JEITO DE ANDAR (22/12/2026, item 22): e menos o que ela sobrevoa ou escala.
    // CASCO POUSADO (30/12/2026): e com o dirigível no chão que ele vê.
    return comOsCascos(paredesParaAndarDaFicha(semAParedeSobEla(mapaDoPiso(recorte, pisoDe(ficha)).walls, ficha), recorte, ficha), recorte, ficha)
  }

  /** O CASCO POUSADO: os que voam e estão na última tela que saiu para o jogador da cena; o que ele não vê não segura. */
  function cascosNaTela(playerId: string, map: MapData): readonly Token[] {
    const voam = map.tokens.filter(podeVoar)
    const recorte = voam.length === 0 ? undefined : telaDoJogador.get(playerId)
    if (recorte === undefined || recorte.id !== map.id) return []
    const ids = new Set(recorte.tokens.map((t) => t.id))
    return voam.filter((t) => ids.has(t.id))
  }

  /**
   * TERRENO CUSTA MAIS (22/12/2026, item 22): o custo de cada casa para ESTE jogador, sobre a última tela que saiu para
   * ele e o que ele já viu: a mesma conta da prévia dele. A água na névoa custa 1; cobrar por ela contaria que há água
   * ali. Sem tela dessa cena, nada pesa. Quem vai a bordo não paga: quem anda é o veículo.
   */
  function terrenoNaTela(playerId: string, map: MapData, ficha: Token | undefined, aBordo: boolean): TerrenoDaCena {
    const recorte = telaDoJogador.get(playerId)
    const memory = existingMemory(playerId, map)
    if (ficha === undefined || aBordo || recorte === undefined || recorte.id !== map.id || memory === undefined) return TERRENO_NEUTRO
    return terrenoDaCena(recorte, ficha, { explored: memory.exp, vision: memory.vision, concealed: memory.ocultas ?? memory.covered })
  }

  /**
   * L7 (MUR): as paredes da Muralha de pé na batalha da cena (`casasDaMuralha`, a mesma conta da Arena e do treino),
   * em px de mundo do mapa (`grade`). Sem batalha nesta ponte, ou sem Muralha, nenhuma. A Muralha da batalha é de
   * todos na luta (o mestre a vê desenhada e o jogador a recebe no estado da batalha): conta como parede que ele conhece.
   */
  function paredesDaMuralhaDaCena(scene: HostScene, grade: number): ParedeDoPasso[] {
    return paredesDaMuralha(casasDaMuralha(options.ponteDaBatalha?.cena(tableSceneKey(scene))?.turnos.zonas), grade)
  }

  /**
   * OBJETO QUE BARRA: o objeto está na última tela que saiu para o jogador da
   * cena `mapId` (`telaDoJogador`: ele o está vendo)? Sem tela dessa cena,
   * nenhum está. É o que decide se a recusa do passo pode dizer "objeto"
   * (`objetoAVista` em `lib/moveValidation.ts`). A lista de ids só é montada se
   * alguém perguntar: no passo recusado por um objeto.
   */
  function objetoNaTela(playerId: string, mapId: string): (prop: Prop) => boolean {
    const recorte = telaDoJogador.get(playerId)
    if (recorte === undefined || recorte.id !== mapId) return () => false
    let ids: Set<string> | null = null
    return (prop) => (ids ??= new Set(recorte.props.map((p) => p.id))).has(prop.id)
  }

  /**
   * ÁGUA QUE BARRA: o par de `objetoNaTela` — a água está na última tela que saiu para o jogador da cena
   * `mapId`? Se não está (névoa, escuro, teto fechado), a recusa do passo é a da parede que ele não vê
   * (`aguaAVista` em `lib/moveValidation.ts`): "A água barra a passagem" contaria que ali há água.
   */
  function aguaNaTela(playerId: string, mapId: string): (agua: Agua, p?: RegionPoint) => boolean {
    const recorte = telaDoJogador.get(playerId)
    if (recorte === undefined || recorte.id !== mapId) return () => false
    let porId: Map<string, Agua> | null = null
    return (agua, p) => {
      const naTela = (porId ??= new Map((recorte.aguas ?? []).map((a) => [a.id, a]))).get(agua.id)
      // O mar com terra enche o mapa, e ela só conhece um pedaço dele: fora desse pedaço a recusa é a de sempre.
      return naTela !== undefined && (p === undefined || agua.ilhas === undefined || (naTela.recorte !== undefined && naCelulaDoRecorte(naTela.recorte, p.x, p.y)))
    }
  }

  /** ABISMO: o par de `aguaNaTela` (`abismoAVista` em `lib/moveValidation.ts`). O recorte manda o pintado a pincel na mesma lista, com o mesmo id. */
  function abismoNaTela(playerId: string, mapId: string): (abismo: Abismo) => boolean {
    const recorte = telaDoJogador.get(playerId)
    if (recorte === undefined || recorte.id !== mapId) return () => false
    let ids: Set<string> | null = null
    return (abismo) => (ids ??= new Set((recorte.abismos ?? []).map((a) => a.id))).has(abismo.id)
  }

  /** A PLATAFORMA NO AR: a que está na última tela dele COM a moldura. A que ele não viu de perto vai como Chão liso, e a recusa é a da parede. */
  function plataformaNaTela(playerId: string, mapId: string): (peca: FloorPiece) => boolean {
    const recorte = telaDoJogador.get(playerId)
    if (recorte === undefined || recorte.id !== mapId) return () => false
    let ids: Set<string> | null = null
    return (peca) => (ids ??= new Set(recorte.floor.filter(ehPlataformaNoAr).map((p) => p.id))).has(peca.id)
  }

  /** O que segura quem anda e não é parede do mapa (objeto, carimbo, abismo): o lado dele está na última tela dela (`ladoNaTela`)? */
  function pecaNaTela(playerId: string, { id, grid }: MapData, quemAnda: Token | null): (lado: Wall) => boolean {
    return ladoNaTela(() => (quemAnda === null ? [] : (paredesDoRecorte(playerId, id, quemAnda) ?? [])), grid)
  }

  /** O lugar que ela conhece, na conta da tela dela: fora daí, a margem em que o bote para responde como a parede (F1, 27/12/2026). */
  function lugarNaTela(playerId: string, map: MapData): (p: { x: number; y: number }) => boolean {
    const memory = existingMemory(playerId, map)
    if (memory === undefined) return () => false
    const conhecido = { explored: memory.exp, vision: memory.vision, concealed: memory.ocultas ?? memory.covered }
    return (p) => isPointKnown(conhecido, p)
  }

  /** O POÇO DA PLATAFORMA: os da última tela que saiu para o jogador da cena `mapId`; sem tela dessa cena, nenhum. */
  function vaosDaTela(playerId: string, mapId: string): readonly PlataformaVista[] {
    const recorte = telaDoJogador.get(playerId)
    return recorte === undefined || recorte.id !== mapId ? [] : (recorte.plataformasVistas ?? [])
  }

  function handleMove(clientId: string, msg: TokenMoveMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    // O movimento vale na cena DELE: token de outra cena é `unknown_token` aqui.
    const scene = sceneFor(playerId, world)
    // Sem cena (aventura aberta, ficha em lugar nenhum): não há onde mover.
    if (scene === null) return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: 'unknown_token' })
    // Cena pausada: a mesma recusa de sempre, e a ficha volta ao lugar na tela dele.
    if (inPausedScene(scene)) return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: 'paused' })
    // MAPA-MUNDI: a caravana é do mestre. O jogador nem recebe a própria ficha
    // aqui; um pedido com o id dela (guardado da cena de antes) é travado.
    if (isWorldMap(scene.map)) return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: 'locked' })
    // A FICHA QUE NÃO É DELA: a mesma recusa esteja ela nesta cena ou não. Dizer que não a conhece contaria quais ids estão aqui.
    if (!(ownership[playerId] ?? []).includes(msg.tokenId)) return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: 'not_owner' })
    // DESTRUÍDO: o próprio veículo, dado a uma jogadora, fica onde caiu. Só o mestre o move.
    if (scene.map.tokens.some((t) => t.id === msg.tokenId && estaCaido(t))) return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: 'locked' })
    // VOLTO JÁ: a ficha de quem saiu da mesa fica travada, como a que o mestre trava.
    if (awayPlayers.has(playerId)) return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: 'locked' })
    // TREM: de um trem que anda não se pula, do que parou no túnel só se sai quando ele sair de lá, e no metrô só se passa pela porta aberta.
    const noTrem = presaNoTrem(clientId, scene, msg)
    if (noTrem !== null) return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: noTrem })
    // CLICAR PARA ANDAR: o mestre desligou a caminhada nesta cena; o arrasto (sem a marca) segue.
    if (msg.caminhada === true && !cliqueParaAndarLigado(scene.map)) {
      return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: 'caminhada_desligada' })
    }
    // LEVAR FICHA JUNTO: o ferido que ela leva sai do caminho junto com ela, então
    // não ocupa a casa para onde ela vai. O vínculo vem do mapa do MESTRE: o
    // recorte do jogador não o carrega.
    const carriedIds = new Set(carriedBy(scene.map, msg.tokenId).map((t) => t.id))
    // VEÍCULO: a ficha do jogador a bordo. Passageiro que não é o motorista não
    // anda (andar sozinho o derrubaria do veículo, e quem dirige é o primeiro a
    // bordo): a recusa diz "desça para andar". Só a ficha DELE chega aqui — a de
    // outro já leu `not_owner`, sem saber que vai a bordo.
    const carrier = vehicleCarrying(scene.map, msg.tokenId)
    if (carrier !== null && driverOf(scene.map, carrier.id) !== msg.tokenId) {
      return reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, reason: 'a_bordo' })
    }
    // O MOTORISTA leva o veículo e todos a bordo: nenhum deles ocupa a casa para onde o grupo vai.
    if (carrier !== null) for (const id of [carrier.id, ...passengerIdsOf(scene.map, carrier.id)]) carriedIds.add(id)
    const occupants = occupantsSeenBy(playerId, scene.map)?.filter((t) => !carriedIds.has(t.id))
    // PISOS: só as paredes (e as fichas) do piso da ficha seguram o passo — o piso de cima não é teto aqui.
    const piso = tokenPisoOf(msg.tokenId, scene.map)
    // JEITO DE ANDAR (22/12/2026, item 22): o motorista passa por onde o veículo passa (o bote que nada).
    // A sala secreta que ela já descobriu está na tela dela: o barranco e o vão de lá seguram, a pé e dirigindo.
    const memoriaDoPiso = existingMemory(playerId, scene.map, piso)
    const salasAbertas = memoriaDoPiso?.secretRooms
    // REVELAR PARA ELA: a zona que o mestre abriu só a ela não esconde nada na tela dela, e o que há lá segura o passo dela.
    // NO AR (29/12/2026): o passo do que voa se mede no céu, onde só a borda segura (`regras/veiculo/noAr.ts`).
    const mapaDela = mapaDoPassoDoVeiculo(semAsZonasAbertasA(scene.map, playerId, secretReveals), carrier)
    const voando = carrier !== null && estaNoAr(carrier)
    const quemAnda = scene.map.tokens.find((t) => t.id === msg.tokenId)
    // CAVERNA: o túnel tapado em que uma ficha dela pisa está aberto na tela dela, e a rocha dele segura todas.
    const dela = scene.map.tokens.filter((t) => ownership[playerId]?.includes(t.id))
    const mapaDaFicha = (mapa: MapData): MapData => {
      const doPiso = mapaComOJeitoDoVeiculo(mapaDoPiso(mapa, piso), msg.tokenId, carrier)
      return quemAnda === undefined ? doPiso : mapaDoPasso(doPiso, quemAnda, { olhos: [], descobertas: salasAbertas, dela })
    }
    const floorMap = mapaDaFicha(mapaDela)
    // B6: o host pede as casas andadas (`comCaminho`) para o caminho andado; a resposta ao jogador não as leva.
    // OBJETO QUE BARRA: sem tela dessa cena ele não está vendo objeto nenhum, e as paredes dele são só as do
    // mapa e do barranco: o objeto barra no host (`validateTokenMove`) sem entrar no que ele "conhece".
    const ficha = floorMap.tokens.find((t) => t.id === msg.tokenId)
    const terreno = terrenoNaTela(playerId, scene.map, ficha, carrier !== null)
    // L7 (MUR): a Muralha de pé na batalha da cena é parede para o passo dele (a mesma regra da Arena e do treino).
    const vaosAVista = vaosDaTela(playerId, scene.map.id)
    const batalha = emBatalha(scene)
      ? {
          paredesDoJogador: ficha === undefined ? [] : (paredesDoRecorte(playerId, scene.map.id, ficha) ?? paredesDoChaoParaAFicha(floorMap.walls, floorMap, ficha)),
          comCaminho: true,
          muralha: paredesDaMuralhaDaCena(scene, floorMap.grid),
          vaosDoJogador: vaosAVista,
        }
      : undefined
    // "Objeto no caminho" só do objeto que está na tela DELE; o que ele não vê barra igual e responde como parede.
    const objetoAVista = objetoNaTela(playerId, scene.map.id)
    // A água também: a que ele não está vendo barra igual, sem dizer que é água.
    const aguaAVista = aguaNaTela(playerId, scene.map.id)
    const abismoAVista = abismoNaTela(playerId, scene.map.id)
    const chaoAVista = plataformaNaTela(playerId, scene.map.id)
    const beiraAVista = pecaNaTela(playerId, scene.map, ficha ?? null)
    const pecaAVista = pecaNaTela(playerId, scene.map, carrier)
    const cascos = cascosNaTela(playerId, scene.map)
    // O FÔLEGO DA FURTIVIDADE (23/12/2026, `folegoNaSessao.ts`): fora da batalha e a pé, o passo para no último ponto que
    // ele paga, como no passo máximo. Sem nenhuma casa, a recusa de sempre: a página antiga já sabe ler.
    const folego = ficha === undefined || carrier !== null || batalha !== undefined ? null : folegoDoPasso(scene, msg.tokenId)
    const ate = folego === null || ficha === undefined ? msg : ateOndeOFolegoDeixa(scene.map, ficha, msg, folego.resta)
    const lugarConhecido = lugarNaTela(playerId, scene.map)
    /** Por onde ela sai de um cômodo sem porta: contado nas paredes da tela dela, uma vez por pedido. */
    let chao: ChaoDaChegada | undefined
    const chaoDaTela = quemAnda === undefined ? undefined : (): ChaoDaChegada => (chao ??= chaoDeQuemChega(playerId, scene.map, quemAnda))
    /** O passo pedido, no `mapa`: o dela ou, se uma parede o segurou, ele sem as da sala secreta fechada (`semASecreta`). */
    const tentar = (mapa: MapData): PassoTentado => {
      // Só no passo de verdade: nas tentativas que procuram qual parede o segurou, a resposta da tela dela a esconderia.
      const saida = { chaoDaTela: mapa === mapaDela && !voando ? chaoDaTela : undefined }
      // O ARRASTO DE QUEM DIRIGE (26/12/2026): quem anda é o veículo, pose por pose. A ficha dela só responde pela posse e pela
      // trava, no lugar em que está. Sem trilha que sirva (página antiga, o mapa mudou no meio do gesto), o passo reto de sempre.
      const arrasto = msg.trilha === undefined || ficha === undefined || carrier === null || batalha !== undefined ? null : arrastarOVeiculo(mapa, carrier, ficha, msg.trilha, occupants, { agua: aguaAVista, vaos: vaosAVista, peca: pecaAVista, lugar: lugarConhecido, salasAbertas, dela })
      const alvo = arrasto === null || ficha === undefined ? { x: ate.x, y: ate.y, occupants } : { x: ficha.x, y: ficha.y, occupants: [] }
      const result = validateTokenMove(mapa === mapaDela ? floorMap : mapaDaFicha(mapa), { playerId, tokenId: msg.tokenId, x: alvo.x, y: alvo.y }, ownership, { occupants: alvo.occupants, batalha, objetoAVista, aguaAVista, abismoAVista, chaoAVista, beiraAVista, vaosAVista, cascos, terreno, salasAbertas, ...saida })
      if (!result.ok) return { ok: false, recusa: { reason: result.reason } }
      const semFolego = ate !== msg && ate.x === ficha?.x && ate.y === ficha.y
      if (folego !== null && semFolego && result.landing === undefined) return { ok: false, recusa: { reason: 'locked', folego: folego.noFio() } }
      // CLICAR PARA ANDAR: o trecho marcado anda só no que ele conhece (a conta da
      // tela dele, aqui no host). Depois de todas as recusas de sempre: a marca só acrescenta.
      if (msg.caminhada === true && !caminhadaNoConhecido(playerId, scene.map, msg.tokenId, result)) return { ok: false, recusa: { reason: 'nevoa' } }
      // CONGELAR FICHA: a própria ficha congelada já voltou pela trava do passo
      // (`travaDaFichaDoJogador`). Quem iria PRESO a ela — a bordo do veículo,
      // levado — anda junto no mapa do mestre (`setTokenPosition`): congelado
      // ali, o passo inteiro não vale. Depois da posse: a ficha de outro já leu `not_owner`.
      if (congeladaPresaA(scene.map, [msg.tokenId]) !== null) return { ok: false, recusa: { reason: 'congelado' } }
      // VEÍCULO: o passo do motorista vira o passo do veículo (`driveTarget`), ou o arrasto dele, já andado.
      const drive = carrier === null ? null : arrasto !== null && result.landing === undefined ? arrasto : driveVehicleStep(mapa, msg.tokenId, result.x, result.y, { objetoAVista, aguaAVista, abismoAVista, chaoAVista, vaosAVista, salasAbertas, dela, pecaAVista, lugarConhecido, encaixa: batalha === undefined, ...saida })
      return drive === null || drive.ok ? { ok: true, result, drive } : { ok: false, recusa: { reason: drive.reason } }
    }
    const recusar = (recusa: Recusa): HostResult => reply(clientId, { type: 'token.move.rejected', reqId: msg.reqId, ...recusa })
    const doPisoDela = mapaDoPiso(mapaDela, piso)
    /** O mapa dela com a sala secreta fechada como está na tela dela, e as paredes da sala. `null` = nenhuma sala fechada aqui. */
    const semASecreta = (): { mapa: MapData; daSala: Wall[] } | null => {
      const walls = paredesComASecretaFechada(doPisoDela, { salasDescobertas: salasAbertas, paredesEsbarradas: esbarradasNoLugar(scene.map.walls, memoriaDoPiso?.paredesReveladas), portasVistas: memoriaDoPiso?.doors })
      return walls === doPisoDela.walls ? null : { mapa: { ...mapaDela, walls }, daSala: doPisoDela.walls.filter(salasFechadasPara(doPisoDela, salasAbertas).seguraSemMostrar) }
    }
    const casasDe = (tentado: PassoTentado): number => (tentado.ok ? (tentado.drive?.caminho?.length ?? Infinity) : 0)
    /**
     * SALA SECRETA FECHADA (27/12/2026): sem ela o passo iria mais longe (`refeito`), então foi uma parede dela que o segurou. Agora
     * a parede está na tela dela, e o mestre fica sabendo, como na batalha. A resposta do passo é a de qualquer parede.
     */
    const esbarrouNaSecreta = (sem: { mapa: MapData; daSala: Wall[] }, refeito: Extract<PassoTentado, { ok: true }>): Pick<HostResult, 'telaMudou'> => {
      const quem = carrier ?? ficha
      if (quem === undefined) return {}
      const fim = refeito.drive ?? refeito.result
      const caminho = refeito.drive?.caminho ?? findTokenPath(quem, fim, sem.mapa.walls, floorMap.grid)?.slice(1) ?? [fim]
      const medidas = temCorpo(quem) ? medidasDoCorpo(quem, floorMap.grid) : null
      const folga = medidas === null ? floorMap.grid : Math.hypot(medidas.comprimento, medidas.largura)
      const parede = aQueSegurou(sem.daSala, [quem, ...caminho], folga, (w) => casasDe(tentar({ ...sem.mapa, walls: [...sem.mapa.walls, w] })) < casasDe(refeito))
      if (parede === undefined || !lembrarDoEsbarrao(playerId, scene.map, piso, [parede])) return {}
      options.onEsbarrouNaParede?.(players.get(playerId)?.name ?? playerId, true)
      return { telaMudou: true }
    }
    const passo = tentar(mapaDela)
    const segurouParede = passo.ok ? passo.drive?.parou === 'wall' : passo.recusa.reason === 'wall'
    const sem = segurouParede ? semASecreta() : null
    const refeito = sem === null ? null : tentar(sem.mapa)
    // Sem a sala, o que a segura ali é outra coisa: a resposta é a dessa.
    if (refeito !== null && !refeito.ok) return recusar(refeito.recusa)
    const foiASecreta = sem !== null && refeito !== null && casasDe(refeito) > casasDe(passo)
    const esbarrou = foiASecreta ? esbarrouNaSecreta(sem, refeito) : {}
    if (!passo.ok) return { ...recusar(passo.recusa), ...esbarrou }
    const { result, drive } = passo
    const porDentro = quemAnda === undefined ? null : entraPeloPasso(clientId, scene, quemAnda, result, world)
    if (porDentro === 'a_bordo') return recusar({ reason: porDentro })
    // ESBARRÃO (regra de 27/10): a parede que barrou passa a valer para ele e o mestre fica sabendo.
    // A resposta ao jogador não muda de forma: quem mostra a parede é o próximo recorte dele.
    const barraram = batalha === undefined || result.blocos === undefined ? [] : paredesDoEsbarrao(floorMap, playerId, msg, ownership, occupants, batalha.paredesDoJogador, result.blocos, batalha.muralha, { aguaAVista, terreno, salasAbertas, vaosDoJogador: batalha.vaosDoJogador })
    // A da sala secreta fechada só conta se sem ela ele andaria mais blocos: a mesma pergunta de fora da batalha.
    const semNaBatalha = barraram.length === 0 ? null : semASecreta()
    const daSecreta = new Set(semNaBatalha?.daSala.map((w) => w.id))
    const semElas = semNaBatalha === null || !barraram.some((w) => daSecreta.has(w.id)) ? null : tentar(semNaBatalha.mapa)
    if (semElas !== null && !semElas.ok) return recusar(semElas.recusa)
    const andariaMais = semElas !== null && (semElas.result.blocos ?? 0) > (result.blocos ?? 0)
    const esbarrao = andariaMais ? barraram : barraram.filter((w) => !daSecreta.has(w.id))
    /** Parou no meio do arrasto: a tela já sai com o passo aceito. */
    const parou = refeito === null || foiASecreta ? drive?.parou : refeito.drive?.parou
    // MODO BATALHA: os blocos aceitos somam no caminho andado (no mestre; com terreno que pesa, o custo) e vão na resposta.
    const blocos = result.blocos === undefined ? {} : { blocos: result.blocos }
    if (result.blocos !== undefined && result.blocos > 0) {
      const jogador = { playerId, nome: nomeDoJogadorNoHistorico(players.get(playerId)?.name ?? '') }
      options.onBatalhaAndou?.(tableSceneKey(scene), msg.tokenId, result.custo ?? result.blocos, result.caminho ?? [], jogador)
    }
    if (esbarrao.length > 0) {
      // A da imagem importada nasce com `hidden` e não é segredo (item 27): esbarrar nela é esbarrar em parede comum.
      const invisiveis = esbarrao.filter((w) => (w.hidden === true && !soNaImagem(w)) || daSecreta.has(w.id))
      lembrarDoEsbarrao(playerId, scene.map, piso, invisiveis)
      options.onEsbarrouNaParede?.(players.get(playerId)?.name ?? playerId, invisiveis.length > 0)
    }
    // `landing` só leva o motivo; o ponto já passou pelo recorte em `validateTokenMove`
    // (chão em zona oculta ou sala secreta nunca vira destino; sala com teto vira,
    // como no movimento normal, e o teto abre porque a ficha entrou).
    const landing = result.landing === undefined ? {} : { landing: result.landing }
    // Levada ao chão mais próximo, ela não andou: não gasta.
    if (folego !== null && ficha !== undefined && result.landing === undefined) folego.gastar(casasDoPasso(scene.map, ficha, result))
    const doFolego = folego === null ? {} : { folego: folego.noFio() }
    // V3 DOS VEÍCULOS: no que tem corpo quem dirige vai no meio dele, e o corpo pode ter chegado um pouco para o lado para caber.
    const noVolante = drive !== null && scene.map.tokens.some((t) => t.id === drive.vehicleId && t.corpo !== undefined)
    const chegou = noVolante ? drive : result
    const rumo = drive?.rumo === undefined ? {} : { rumo: drive.rumo }
    const accepted: HostMessage = { type: 'token.move.accepted', reqId: msg.reqId, x: chegou.x, y: chegou.y, ...landing, ...blocos, ...doFolego, ...rumo, ...(parou === undefined ? {} : { parou }) }
    const outbound: Outbound[] = [{ clientId, msg: accepted }]
    // O motorista não anda sozinho no mapa do mestre: quem anda é o VEÍCULO, e
    // `setTokenPosition` leva todos a bordo pelo mesmo deslocamento (ele inclusive).
    const moved = drive === null ? { tokenId: msg.tokenId, x: result.x, y: result.y } : { tokenId: drive.vehicleId, x: drive.x, y: drive.y }
    const doDisco = drive === null || carrier === null || temCorpo(carrier) || ficha === undefined || msg.trilha === undefined || batalha !== undefined ? undefined : caminhoDoDisco(mapaDela, carrier, ficha, msg.trilha.map(([x, y, rotation]) => ({ x, y, rotation })), drive, { salasAbertas, dela })
    const caminho = drive?.caminho ?? doDisco
    const applyMove: AppliedMove = { ...moved, ...backgroundSceneId(scene, world), ...rumo, ...(caminho === undefined ? {} : { caminho }) }
    // VEÍCULO: dirigindo, quem anda é o grupo inteiro a bordo — o pedido de
    // passagem conta cada ficha dele no lugar novo, não só a motorista.
    const cancelled = travelLeftBehind(playerId, scene, drive === null ? new Map([[msg.tokenId, { x: result.x, y: result.y }]]) : drivenTo(scene.map, drive))
    // Depois do aceite: o jogador vê a ficha no lugar novo e, logo em seguida, que o pedido caiu.
    if (cancelled !== null) outbound.push({ clientId, msg: { type: 'pin.travel.cancelled', reason: 'far' } })
    // Quem entrou no metrô não fica no lugar do passo: troca de cena.
    const foi: HostResult = porDentro === null ? { outbound, applyMove } : { ...porDentro, outbound: [...outbound, ...porDentro.outbound] }
    return cancelled === null ? foi : { ...foi, travelCancelled: cancelled }
  }

  /** O veículo segurado ou congelado pelo mestre, ou com uma ficha congelada a bordo, não anda. `null` = nada o trava. */
  function travaDoVeiculo(map: MapData, vehicle: Token): { ok: false; reason: 'locked' | 'congelado' } | null {
    if (vehicle.locked === true) return { ok: false, reason: 'locked' }
    return estaCongelada(vehicle) || congeladaPresaA(map, [vehicle.id]) !== null ? { ok: false, reason: 'congelado' } : null
  }

  /** O veículo com corpo pela trilha da mão dela, até a última pose que vale (`regras/veiculo/trilha.ts`). `null` = o passo reto. */
  function arrastarOVeiculo(map: MapData, vehicle: Token, quemDirige: Token, trilha: TrilhaNoFio, occupants: readonly Token[] | undefined, naTela: NaTelaDeQuemDirige): PassoDoVeiculo | null {
    if (!temCorpo(vehicle)) return null
    const fim = ateOndeATrilhaVai(map, vehicle, trilha.map(([x, y, rotation]) => ({ x, y, rotation })), ondeOVeiculoNaoFica(map, vehicle, quemDirige, occupants), naTela)
    if (fim === null) return null
    if (!fim.ok) return travaDoVeiculo(map, vehicle) ?? fim
    return travaDoVeiculo(map, vehicle) ?? { ok: true, vehicleId: vehicle.id, x: fim.pose.x, y: fim.pose.y, rumo: fim.pose.rotation, caminho: fim.caminho, ...(fim.parou === undefined ? {} : { parou: fim.parou }) }
  }

  /**
   * VEÍCULO — o passo do MOTORISTA, já aceito para a ficha dele em (x, y),
   * levado ao veículo: o veículo vai o mesmo deslocamento (`driveTarget`). O
   * trajeto do VEÍCULO passa pela regra do passo do mestre (parede, chão, borda
   * do mapa — `validateTokenMove` com `isHost`, a mesma de `followStep`), na
   * planta do piso dele; barrado, o passo inteiro não vale. O veículo segurado
   * ou congelado pelo mestre, ou uma ficha congelada a bordo, também seguram.
   * Quem vai a bordo e a parede barra fica e desce, como no arrasto do veículo
   * (`moveTokenWithVehicle`). `null` = a ficha não é motorista.
   * CONSTRUÇÕES (12/11/2026, decisão do mestre): o objeto que barra a ficha do
   * jogador barra também o veículo que ele dirige (`objetosBarram`); a recusa
   * "Objeto no caminho" só do objeto que está na tela dele (`aVista`); a água que barra e o abismo, também.
   * O que "Só anda na água" não vai para a terra (`terraNoCaminho`, 26/12/2026), e a que ela não conhece (`lugarConhecido`) é parede.
   */
  function driveVehicleStep(
    map: MapData,
    driverId: string,
    x: number,
    y: number,
    { encaixa, lugarConhecido, pecaAVista, ...aVista }: Pick<TokenMoveOptions, 'objetoAVista' | 'aguaAVista' | 'abismoAVista' | 'chaoAVista' | 'vaosAVista' | 'salasAbertas' | 'dela' | 'chaoDaTela'> & { encaixa: boolean; lugarConhecido: (p: { x: number; y: number }) => boolean; pecaAVista: (lado: Wall) => boolean },
  ): PassoDoVeiculo | null {
    const target = driveTarget(map, driverId, x, y)
    const vehicle = target === null ? undefined : map.tokens.find((t) => t.id === target.vehicleId)
    if (target === null || vehicle === undefined) return null
    const trava = travaDoVeiculo(map, vehicle)
    if (trava !== null) return trava
    const step = validateTokenMove(mapaDoPiso(map, pisoDe(vehicle)), { playerId: '', tokenId: vehicle.id, x: target.x, y: target.y }, {}, { isHost: true, objetosBarram: true, beiraAVista: pecaAVista, ...aVista })
    if (!step.ok) return { ok: false, reason: step.reason }
    const doPasso = mapaDoPasso(map, vehicle, { olhos: [], descobertas: aVista.salasAbertas, dela: aVista.dela })
    // No mapa do passo a sala secreta que ela abriu já é sala comum: o que há nela segura o veículo, como a ela a pé.
    const escondidos = escondidosDosJogadores(mapaDoPiso(doPasso, pisoDe(vehicle)))
    const emTerra = (para: { x: number; y: number }): { ok: false; reason: 'wall' | 'fora_da_agua' } | null => {
      const terra = terraNoCaminho(doPasso, vehicle, para, escondidos)
      return terra === null ? null : { ok: false, reason: lugarConhecido(terra) ? 'fora_da_agua' : 'wall' }
    }
    if (!temCorpo(vehicle)) return emTerra(target) ?? { ok: true, ...target }
    // V3 (26/12/2026): o meio passa; o corpo inteiro também precisa passar, e chega de lado meia casa no máximo para caber. Na
    // batalha as casas mandam: sem esse acerto. A recusa só diz que foi um abismo ou um objeto se passaria sem os que ela está vendo.
    const passo = passoDoCorpo(doPasso, vehicle, target, { encaixa, escondidos })
    const passariaSem = (ignora: (lado: Wall) => boolean): boolean => passoDoCorpo(doPasso, vehicle, target, { encaixa, escondidos, ignora }) !== null
    if (passo === null) return { ok: false, reason: passariaSem((lado) => ehParedeDeAbismo(lado.id) && pecaAVista(lado)) ? 'abismo' : passariaSem(pecaAVista) ? 'objeto' : 'wall' }
    return emTerra(passo) ?? { ok: true, vehicleId: vehicle.id, x: passo.x, y: passo.y, rumo: passo.rotation }
  }

  /**
   * VEÍCULO — onde fica cada ficha que o passo do veículo leva (`withRiders`,
   * a mesma conta de `moveTokenWithVehicle`): o veículo e quem a parede não
   * barra, todos pelo mesmo deslocamento.
   */
  function drivenTo(map: MapData, drive: { vehicleId: string; x: number; y: number; rumo?: number }): Map<string, { x: number; y: number }> {
    const vehicle = map.tokens.find((t) => t.id === drive.vehicleId)
    if (vehicle === undefined) return new Map()
    // O que tem corpo vira, e cada um fica no banco dele: a conta é a do próprio passo.
    if (vehicle.corpo !== undefined) {
      const aBordo = new Set([vehicle.id, ...passengerIdsOf(map, vehicle.id)])
      return new Map(moveTokenWithVehicle(map, vehicle.id, drive.x, drive.y, drive.rumo).tokens.filter((t) => aBordo.has(t.id)).map((t) => [t.id, { x: t.x, y: t.y }]))
    }
    const dx = drive.x - vehicle.x
    const dy = drive.y - vehicle.y
    const moving = withRiders(map, new Set([vehicle.id]), dx, dy)
    return new Map(map.tokens.filter((t) => moving.has(t.id)).map((t) => [t.id, { x: t.x + dx, y: t.y + dy }]))
  }

  /**
   * DESISTIR DO PEDIDO — o pedido cai sozinho quando nenhuma ficha dele (a que
   * andou, já no lugar novo) alcança mais o pino (`alcancaPino`, a mesma
   * conta do pedido e do "Deixar ir"): esperar o mestre seria esperar uma
   * recusa. Andar em volta do pino sem sair do alcance não derruba. Pino que
   * não está nesta cena (ou sumiu) não conta aqui: é a revalidação do
   * "Deixar ir" que recusa.
   */
  function travelLeftBehind(playerId: string, scene: HostScene, movedTo: ReadonlyMap<string, { x: number; y: number }>): TravelCancelled | null {
    const pending = pendingTravels.get(playerId)
    if (pending === undefined) return null
    const pin = scene.map.pins.find((p) => p.id === pending.pinId)
    if (pin === undefined) return null
    const owned = new Set(ownership[playerId] ?? [])
    // Só as fichas que o jogador enxerga, igual ao pedido e ao "Deixar ir"
    // (filterMapForPlayer): ficha escondida pelo mestre não segura o pedido
    // nem vaza, por andar, que está perto do pino.
    // ALCANCE PELO OBJETO (J9): sem recorte aqui (a conta corre a cada passo), os objetos do mestre
    // menos os que ela não recebe (`objetoEscondidoDosJogadores`; `hidden`/`secret` já não barram): os da sala secreta que ela
    // já abriu estão na tela dela, e contam.
    const pisoDoPino = pisoDe(pin)
    const descobertas = existingMemory(playerId, scene.map, pisoDoPino)?.secretRooms
    const escondido = objetoEscondidoDosJogadores(comAsSecretasAbertas(mapaDoPiso(scene.map, pisoDoPino), pisoDoPino, { olhos: [], descobertas }))
    // A escada do pino (a inteira é o alcance) vem do mapa do mestre: a secreta já foi recusada no pedido.
    const pelosObjetos = alcancePeloObjeto({ grid: scene.map.grid, props: scene.map.props.filter((p) => !escondido(p)), stairs: scene.map.stairs })
    const stillReaches = fichasNaCamadaDoJogador(scene.map).some((t) => {
      if (!owned.has(t.id) || t.hidden === true) return false
      const novo = movedTo.get(t.id)
      return alcancaPino(novo === undefined ? t : { ...t, ...novo }, pin, scene.map.grid, pelosObjetos)
    })
    if (stillReaches) return null
    return dropPendingTravel(playerId, 'far')
  }

  /** Tira o pedido de `playerId` da espera e diz ao integrador de quem era. Sem pedido: `null`. */
  function dropPendingTravel(playerId: string, reason: PinTravelCancelReason): TravelCancelled | null {
    const pending = pendingTravels.get(playerId)
    const record = players.get(playerId)
    if (pending === undefined || record === undefined) return null
    pendingTravels.delete(playerId)
    return { requestId: pending.requestId, playerId, playerName: record.name, reason }
  }

  /**
   * CONGELAR FICHA — os pedidos que o mestre congelou no meio da espera: a
   * conta é a do "Deixar ir" (`validTravel`, com os mesmos argumentos de
   * `approveTravel`), e só o motivo `congelado` solta — o resto continua
   * esperando o mestre, como sempre. O jogador lê a recusa agora, em vez de
   * esperar um clique que não o levaria. Sem ficha congelada em cena nenhuma
   * não confere nada: é o caso de quase todo broadcast.
   */
  function dropFrozenTravels(world: HostWorld): { outbound: Outbound[]; frozen: FrozenTravel[] } {
    const outbound: Outbound[] = []
    const frozen: FrozenTravel[] = []
    if (pendingTravels.size === 0 || !allScenes(world).some((scene) => scene.map.tokens.some(estaCongelada))) return { outbound, frozen }
    for (const pending of [...pendingTravels.values()]) {
      const check = validTravel(pending.playerId, pending.pinId, pending.exitId, world, false, pending.trancada === true, pending.tokenIds, pending.chosenReach)
      if (check.ok || check.reason !== 'congelado') continue
      pendingTravels.delete(pending.playerId)
      const record = players.get(pending.playerId)
      if (record === undefined) continue
      frozen.push({ requestId: pending.requestId, playerId: pending.playerId, playerName: record.name })
      if (record.clientId !== null) outbound.push({ clientId: record.clientId, msg: { type: 'pin.travel.rejected', reason: 'congelado' } })
    }
    return { outbound, frozen }
  }

  /**
   * "Desistir": o jogador retira o pedido que espera o mestre. Se o mestre já
   * respondeu (a resposta chegou ao host antes), não há o que retirar e nada
   * sai — o jogador lê a resposta do mestre, que é o que valeu.
   */
  function handleTravelCancel(clientId: string): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const cancelled = dropPendingTravel(playerId, 'player')
    if (cancelled === null) return { outbound: [] }
    return { outbound: [{ clientId, msg: { type: 'pin.travel.cancelled', reason: 'player' } }], travelCancelled: cancelled }
  }

  return {
    dropPendingTravel, objetoNaTela, handleMove, handleTravelCancel, dropFrozenTravels,
  }
}
