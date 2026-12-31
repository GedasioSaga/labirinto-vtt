import type { ComponentProps, RefObject } from 'react'
import { alavancaNoPainel } from '../components/alavancaNoPainel'
import { bolhaNoPainel } from '../components/bolhaNoPainel'
import { dancaNoPainel } from '../components/dancaNoPainel'
import { fogoNoPainel } from '../components/fogoNoPainel'
import { pescaNoPainel } from '../components/pescaNoPainel'
import { pinColecaoPanel } from '../components/pinColecaoPanel'
import type { PropertiesPanel } from '../components/PropertiesPanel'
import { canShowPinNow, showPinNowCandidates } from '../components/ShowPinNowControls'
import { tiroNoPainel } from '../components/tiroNoPainel'
import { cabinOf, cabinTargets, cabinTargetsOfPar } from '../lib/cabins'
import { canAdvanceImposed } from '../lib/conveyors'
import { readDoorKey } from '../lib/doorKey'
import { isDaVista } from '../lib/espiar'
import type { OwnerVisionRadii } from '../lib/imposedOccupancy'
import { leverDoorOptions, leverWaterOptions, ligacaoDaAlavanca, ligarAlavanca, linkedDoorOf } from '../lib/lever'
import { prepararMusicaDaDancaNaMesa } from '../lib/musicaDaDancaNaAventura'
import { partyMembers } from '../lib/party'
import { pinAttachOptions } from '../lib/pinAttach'
import { pinKindChangePatch, corDoPinoParaGravar, escalaDoPino, escalaDoPinoParaGravar, passageOf } from '../lib/pins'
import { lockDoorOptions } from '../lib/pinLock'
import { passItemOf, passTokenOptions, withPassItem, withPassToken } from '../lib/pinPass'
import { isArrivalOnly, setExitPassage } from '../lib/pinTravel'
import { pisoDe } from '../lib/pisos'
import { selectionOfItem } from '../lib/selectionModel'
import { MINIGAME_PADRAO } from '../minigames/danca/tipos'
import type { MinigameDoPino } from '../minigames/tipos'
import type { AlavancaAoVivo } from '../net/alavancaNoHost'
import type { BolhaAoVivo } from '../net/bolhaNoHost'
import type { DancaAoVivo } from '../net/dancaNoHost'
import type { FogoAoVivo } from '../net/fogoNoHost'
import type { HostBridge, RoomInfo } from '../net/hostBridge'
import type { PlayerInfo } from '../net/hostSession'
import type { PescaAoVivo } from '../net/pescaNoHost'
import type { TiroAoVivo } from '../net/tiroNoHost'
import { comALista, ehLoja } from '../regras/loja/regrasDoPino'
import { testarSozinho } from '../net/visaoDeTeste/testarSozinho'
import type { ControladorDaVisao } from '../net/visaoDeTeste/visaoDeTeste'
import { pinExitsTravelOf, pinTravelOptions, travelDestinationOptions, useAdventureStore, type hostWorldOf } from '../stores/adventureStore'
import type { AdventureState } from '../stores/aventura/estado'
import { useBibliotecaDeSonsStore } from '../stores/bibliotecaDeSonsStore'
import type { MapStoreState } from '../stores/mapa/estado'
import { useMapStore } from '../stores/mapStore'
import { apagarPinoPeloGesto } from '../stores/pinoPeloGesto'
import { useToastStore } from '../stores/toastStore'
import { mudarPinos } from '../regras/pinos/mudar'
import { nomeEscritoPeloMestre } from '../regras/reveladoNoPino'
import type { TransicaoEscolhida } from '../transicoes/catalogo'
import type { ExitPassage, MapData, Pin, PinBlockReason, PinPassage } from '../types/map'

type PropsDoPainel = ComponentProps<typeof PropertiesPanel>

/** O que o painel do minigame (pino ▷ e desafio da página Jogos) lê do App: a sala, a visão de teste e os jogos ao vivo. */
export interface ContextoDoMinigame {
  map: MapData
  estadoDaVisao: ReturnType<ControladorDaVisao['estado']>
  visaoDeTeste: ControladorDaVisao
  room: RoomInfo | null
  roomPlayers: PlayerInfo[]
  danca: DancaAoVivo | null
  pescas: PescaAoVivo[]
  tiros: TiroAoVivo[]
  fogo: FogoAoVivo | null
  bolha: BolhaAoVivo | null
  alavanca: AlavancaAoVivo | null
  hostBridgeRef: RefObject<HostBridge | null>
}

/** O alvo de um painel de minigame: o pino ▷ antigo ou o desafio da página Jogos. */
export interface AlvoDoMinigame {
  id: string
  minigame?: MinigameDoPino
  portaLigada?: string
}

/** O que o destino do pino de viagem lê do App: as cenas, o caminho do mapa e o "ir" do pino. */
export interface ContextoDaViagem {
  map: MapData
  adventure: AdventureState['adventure']
  activeSceneId: AdventureState['activeSceneId']
  sceneCache: AdventureState['cache']
  currentMapPath: string | null
  handleTravelPin: (pinId: string, exitId?: string) => void
}

/** O que o painel do pino aberto lê do App, além do destino de viagem. */
export interface ContextoDoPainelDoPino extends ContextoDaViagem, Pick<MapStoreState, 'pinKind' | 'setSelection'> {
  selectedPin: Pin | null
  room: RoomInfo | null
  roomPlayers: PlayerInfo[]
  gatherListFor: (pin: { x: number; y: number }) => NonNullable<PropsDoPainel['pin']['gather']>['candidates']
  handleGather: (pinId: string, playerIds: string[]) => void
  roomPanelWorld: () => ReturnType<typeof hostWorldOf>
  handleShowPinNow: (pinId: string, playerId: string) => void
  handleChoosePinImage: (pinId: string) => Promise<void>
  handlePinImageBlob: (pinId: string, blob: Blob) => Promise<void>
  conveyorRadii: OwnerVisionRadii
  avancarEsteiras: () => void
  minigamePanel: (alvo: AlvoDoMinigame, gravar: (patch: { minigame?: MinigameDoPino; portaLigada?: string }) => void) => ReturnType<typeof painelDoMinigame>
}

/**
 * ALAVANCA aberta no painel: a porta ligada, as portas desta cena e o
 * "Acionar agora". Acionar entra no desfazer (é o mestre mexendo), e porta
 * trancada não se move — o painel diz por quê em vez de um clique mudo.
 */
function painelDaAlavanca(map: MapData, pin: Pin) {
  const door = linkedDoorOf(map, pin)
  return {
    // "Liga a" (08/12/2026): a porta ou a água; escolher uma solta a outra (`ligarAlavanca`).
    value: ligacaoDaAlavanca(pin),
    options: leverDoorOptions(map),
    aguas: leverWaterOptions(map, pisoDe(pin)),
    onChange: (valor: string | null) => useMapStore.getState().updatePin(pin.id, ligarAlavanca(valor)),
    onPull: () => useMapStore.getState().pullLever(pin.id),
    pullBlocked: door !== null && door.door.locked ? 'A porta ligada está trancada: a alavanca não a move.' : null,
  }
}

/** "Testar sozinho": a janela abre com a primeira ficha do mapa (lá dentro dá para trocar), já no jogo. `false` = o mapa não tem ficha. */
function testarComAPrimeiraFicha(map: MapData, visaoDeTeste: ControladorDaVisao, pinId: string, { jogo }: MinigameDoPino): boolean {
  const ficha = map.tokens[0]
  if (ficha === undefined || (jogo !== 'danca' && jogo !== 'pesca' && jogo !== 'tiro')) return false
  testarSozinho(visaoDeTeste, { pinId, jogo }, ficha.id)
  return true
}

/**
 * MINIGAME aberto no painel: o desafio (gravado inteiro no pino, com
 * desfazer), a porta que a dança abre (a mesma lista da alavanca) e, com a
 * sala aberta, o jogo ao vivo. O painel escolhe pelo jogo do pino
 * (`MinigameControls`): a pesca ao vivo sai de `pescaNoPainel`, e o
 * `dancaNoPainel` só chama para dançar o pino de dança
 * (`hostSession.convidarParaDanca`). Chama só quem está jogando e com a
 * página aberta: a sessão recusaria o resto. Com a VISÃO DE JOGADOR aberta,
 * a dança, a pesca e o tiro ao vivo são os do teste, mesmo com a sala aberta ao lado.
 */
// DESAFIOS: serve ao desafio da página Jogos e ao pino ▷ antigo; as sessões ao vivo usam o id dele como `pinId`.
export function painelDoMinigame(
  ctx: ContextoDoMinigame,
  alvo: { id: string; minigame?: MinigameDoPino; portaLigada?: string },
  gravar: (patch: { minigame?: MinigameDoPino; portaLigada?: string }) => void,
) {
  const { map, estadoDaVisao, visaoDeTeste, room, roomPlayers, danca, pescas, tiros, fogo, bolha, alavanca, hostBridgeRef } = ctx
  return {
    pinId: alvo.id,
    // Pino de minigame sem desafio gravado joga o do protótipo, como a sessão e o disco já fazem.
    minigame: alvo.minigame ?? MINIGAME_PADRAO,
    onChange: (minigame: MinigameDoPino) => gravar({ minigame }),
    porta: {
      value: alvo.portaLigada ?? null,
      options: leverDoorOptions(map),
      onChange: (wallId: string | null) => gravar({ portaLigada: wallId ?? undefined }),
    },
    testeSozinho: { aberta: estadoDaVisao.aberta, ficha: estadoDaVisao.ficha?.nome ?? null, abrir: () => testarComAPrimeiraFicha(map, visaoDeTeste, alvo.id, alvo.minigame ?? MINIGAME_PADRAO) },
    aoVivo: dancaNoPainel(
      alvo.id,
      // A ponte de teste é recriada a cada geração: lida na hora de cada comando.
      { estado: estadoDaVisao, ponte: () => visaoDeTeste.ponte() },
      {
        aberta: room !== null,
        players: roomPlayers.filter((player) => player.connected && player.status === 'playing').map(({ playerId, name }) => ({ playerId, name })),
        danca,
        ponte: () => hostBridgeRef.current,
        // SONS F5d: a música importada sai para a mesa só da pasta da aventura (`/sons`); sem pasta, o convite não sai.
        prepararMusica: () => {
          const minigame = alvo.minigame ?? MINIGAME_PADRAO
          return minigame.jogo !== 'danca' || prepararMusicaDaDancaNaMesa(minigame.musica, useBibliotecaDeSonsStore.getState().pasta)
        },
      },
    ),
    aoVivoDaPesca: pescaNoPainel(alvo.id, { estado: estadoDaVisao, ponte: () => visaoDeTeste.ponte() }, {
      aberta: room !== null,
      players: roomPlayers.filter((player) => player.connected && player.status === 'playing').map(({ playerId, name }) => ({ playerId, name })),
      pescas,
      ponte: () => hostBridgeRef.current,
    }),
    aoVivoDoTiro: tiroNoPainel(alvo.id, { estado: estadoDaVisao, ponte: () => visaoDeTeste.ponte() }, {
      aberta: room !== null,
      players: roomPlayers.filter((player) => player.connected && player.status === 'playing').map(({ playerId, name }) => ({ playerId, name })),
      tiros,
      ponte: () => hostBridgeRef.current,
    }),
    aoVivoDoFogo: fogoNoPainel(alvo.id, {
      aberta: room !== null,
      players: roomPlayers.filter((player) => player.connected && player.status === 'playing').map(({ playerId, name }) => ({ playerId, name })),
      fogo,
      ponte: () => hostBridgeRef.current,
    }),
    aoVivoDaBolha: bolhaNoPainel(alvo.id, {
      aberta: room !== null,
      players: roomPlayers.filter((player) => player.connected && player.status === 'playing').map(({ playerId, name }) => ({ playerId, name })),
      bolha,
      ponte: () => hostBridgeRef.current,
    }),
    aoVivoDaAlavanca: alavancaNoPainel(alvo.id, {
      aberta: room !== null,
      players: roomPlayers.filter((player) => player.connected && player.status === 'playing').map(({ playerId, name }) => ({ playerId, name })),
      alavanca,
      ponte: () => hostBridgeRef.current,
    }),
  }
}

/**
 * O destino do pino de viagem aberto no painel: o que ele diz ("Leva a
 * Cripta", "Sem destino") e o que o "Leva a…" oferece. A ligação vive no
 * `adventureStore` — o painel só lê e pede.
 */
function painelDeViagemDoPino(ctx: ContextoDaViagem, pin: Pin) {
  const { map, adventure, activeSceneId, sceneCache, currentMapPath, handleTravelPin } = ctx
  const scenes = { adventure, activeSceneId, cache: sceneCache }
  return {
    pinId: pin.id,
    // Encruzilhada: uma linha por saída, a principal primeiro.
    exits: pinExitsTravelOf(scenes, map, pin),
    // "Esta cena" primeiro: o atalho para outro ponto do mesmo mapa.
    scenes: travelDestinationOptions(scenes),
    pinsIn: (sceneId: string) => pinTravelOptions(scenes, map, sceneId, pin.id),
    onLinkNew: (sceneId: string, exitId: string | null) => {
      useAdventureStore.getState().linkPinToNewArrival(pin.id, sceneId, exitId)
    },
    onLinkExisting: (sceneId: string, partnerId: string, exitId: string | null) => {
      useAdventureStore.getState().linkPinToExisting(pin.id, sceneId, partnerId, exitId)
    },
    // "+ Cena nova…": a cena nasce já ligada e o mestre continua nesta — sem
    // troca de vista, o "Seguir" fica como está. No mapa solto, a aventura
    // nasce aqui, como no "+ Nova cena" de Cenas.
    onCreateScene: (nome: string, exitId: string | null) => {
      if (useAdventureStore.getState().createSceneForPin(pin.id, nome, currentMapPath, exitId) === null) {
        useToastStore.getState().push('error', 'Não deu para criar a cena: o pino não está mais aqui.')
      }
    },
    onUnlink: (exitId: string) => useAdventureStore.getState().unlinkPin(pin.id, exitId),
    onRename: (exitId: string, rotulo: string) => useAdventureStore.getState().renamePinExit(pin.id, exitId, rotulo),
    // Pelo mesmo caminho do clique no pino: ir por uma saída é mexer na
    // vista, e desliga o "Seguir" (G7).
    onGo: (exitId: string) => handleTravelPin(pin.id, exitId),
    // O modo é do pino desta cena, com desfazer como o resto do painel; o
    // par da outra cena fica como está.
    passage: passageOf(pin),
    onPassageChange: (passagem: PinPassage) => useMapStore.getState().updatePin(pin.id, { passagem }),
    // MODO POR SAÍDA: o modo de uma saída extra, com desfazer. Lido de novo
    // na store na hora da troca: o painel pode estar atrás de um desfazer.
    onExitPassageChange: (exitId: string, passagem: ExitPassage | undefined) => {
      const atual = useMapStore.getState().map.pins.find((p) => p.id === pin.id)
      if (atual !== undefined) useMapStore.getState().updatePin(pin.id, setExitPassage(atual, exitId, passagem))
    },
    // CHAVE ABRE PORTA: "Abre com" do pino trancado, com desfazer; "" tira a chave.
    keyName: pin.abreCom ?? '',
    onKeyChange: (nome: string) => useMapStore.getState().updatePin(pin.id, { abreCom: readDoorKey(nome) }),
    // "Aceita tentativas" do trancado: desligar grava `mudo`; ligar tira a marca.
    acceptsAttempts: pin.mudo !== true,
    onAcceptsAttemptsChange: (on: boolean) => useMapStore.getState().updatePin(pin.id, { mudo: on ? undefined : true }),
    // Motivo do bloqueio: do pino desta cena, com desfazer, como o modo.
    motivo: pin.motivo,
    onMotivoChange: (motivo: PinBlockReason | undefined) => useMapStore.getState().updatePin(pin.id, { motivo }),
    // PASSE: item e marcas vivem no pino desta cena, com desfazer. Lidos de
    // novo na store na hora do clique: o painel pode estar atrás de um desfazer.
    passItem: passItemOf(pin.passe),
    onPassItemChange: (item: string) => {
      const atual = useMapStore.getState().map.pins.find((p) => p.id === pin.id)
      if (atual !== undefined) useMapStore.getState().updatePin(pin.id, { passe: withPassItem(atual.passe, item) })
    },
    passTokens: passTokenOptions(map.tokens, pin.passe),
    onPassTokenToggle: (tokenId: string, on: boolean) => {
      const atual = useMapStore.getState().map.pins.find((p) => p.id === pin.id)
      if (atual !== undefined) useMapStore.getState().updatePin(pin.id, { passe: withPassToken(atual.passe, tokenId, on) })
    },
    // Mão única mora no PAR (cena de fundo): marcar e desmarcar vão pela
    // aventura, fora do desfazer desta cena.
    onOneWayChange: (exitId: string, on: boolean) => {
      useAdventureStore.getState().setPinOneWay(pin.id, exitId, on)
    },
    // "Trancar os dois lados": este pino (com desfazer) e os pares (cenas de
    // fundo, fora do desfazer), sem sair da cena aberta.
    onBothSidesChange: (trancar: boolean) => {
      useAdventureStore.getState().setPassageBothSides(pin.id, trancar)
    },
    arrivalOnly: isArrivalOnly(pin),
    // ESPIAR: "Dá vista" é do pino desta cena, com desfazer como o modo de passagem.
    daVista: isDaVista(pin.daVista) ? pin.daVista : null,
    onDaVistaChange: (casas: number | null) => useMapStore.getState().updatePin(pin.id, { daVista: casas ?? undefined }),
    // TRANSIÇÃO ESPECIAL: deste pino, com desfazer.
    transicao: pin.transicao,
    onTransicaoChange: (transicao: TransicaoEscolhida | undefined) => useMapStore.getState().updatePin(pin.id, { transicao }),
  }
}

/** O `pin` do painel de propriedades: o pino aberto (ou a preferência do próximo, sem nenhum). */
export function propsDoPino(ctx: ContextoDoPainelDoPino): PropsDoPainel['pin'] {
  const { selectedPin, pinKind, room, roomPlayers, gatherListFor, handleGather, roomPanelWorld, handleShowPinNow, setSelection } = ctx
  const { map, adventure, activeSceneId, sceneCache, handleChoosePinImage, handlePinImageBlob, conveyorRadii, avancarEsteiras, minigamePanel } = ctx
  const leverPanel = (pin: Pin) => painelDaAlavanca(map, pin)
  const pinTravelPanel = (pin: Pin) => painelDeViagemDoPino(ctx, pin)
  return {
    pinId: selectedPin?.id,
    kind: selectedPin?.kind ?? pinKind,
    // Com um pino aberto, o controle edita ESSE pino; sem nenhum, ele
    // guarda a preferência do próximo — mesmo padrão de DoorKindControls.
    // Pino que deixa de ser de viagem perde o destino no MESMO passo
    // do desfazer; o par da outra cena é desligado pelo adventureStore.
    onKindChange: (kind) =>
      selectedPin
        ? useMapStore
            .getState()
            // Deixar de ser de viagem também solta o pino da ficha: só a passagem anda com o navio.
            // Deixar de ser alavanca ou minigame solta a porta ligada no mesmo passo do
            // desfazer; entrar no minigame dá o desafio padrão, sair dele o apaga (`pinKindChangePatch`).
            .updatePin(selectedPin.id, pinKindChangePatch(selectedPin, kind))
        : useMapStore.getState().setPinKind(kind),
    travel: selectedPin?.kind === 'viagem' ? pinTravelPanel(selectedPin) : null,
    // Só com a sala aberta: sem sala não há jogador para reunir.
    gather:
      selectedPin && room !== null
        ? {
            pinId: selectedPin.id,
            candidates: gatherListFor(selectedPin),
            onGather: (playerIds) => handleGather(selectedPin.id, playerIds),
          }
        : null,
    // "Mostrar agora a…": regra de quando aparece em `canShowPinNow`.
    showNow:
      selectedPin && canShowPinNow(selectedPin, room !== null)
        ? {
            pinId: selectedPin.id,
            candidates: showPinNowCandidates(partyMembers(roomPlayers, roomPanelWorld()), roomPanelWorld().open.sceneId),
            onShow: (playerId) => handleShowPinNow(selectedPin.id, playerId),
          }
        : null,
    description: selectedPin?.description ?? null,
    onDescriptionChange: (description) => selectedPin && useMapStore.getState().updatePin(selectedPin.id, { description }),
    // Nome do local (o jogador lê no painel da revelação): apagar grava AUSENTE, nunca `''`.
    nome: selectedPin?.nome ?? '',
    onNomeChange: (nome) => selectedPin && useMapStore.getState().updatePin(selectedPin.id, nomeEscritoPeloMestre(selectedPin, nome)),
    // Veracidade, nunca `=== true`: `locked` é opcional no schema e
    // pino de mapa salvo antes desta fase chega sem o campo.
    locked: !!selectedPin?.locked,
    onLockedChange: (locked) => selectedPin && useMapStore.getState().updatePin(selectedPin.id, { locked }),
    // Opcionais no schema: ausente = pino de sempre. Desligar grava
    // AUSENTE (`undefined`), nunca `false`, que o disco não guarda.
    marco: selectedPin?.marco === true,
    onMarcoChange: (marco) => selectedPin && useMapStore.getState().updatePin(selectedPin.id, { marco: marco ? true : undefined }),
    lerDePerto: selectedPin?.lerDePerto ?? null,
    onLerDePertoChange: (casas) =>
      selectedPin && useMapStore.getState().updatePin(selectedPin.id, { lerDePerto: casas ?? undefined }),
    // "Só o círculo, sem haste": a mesma regra do marco — ligar grava
    // `true`, desligar grava AUSENTE (o pino de sempre, com haste).
    semHaste: selectedPin?.semHaste === true,
    onSemHasteChange: (semHaste) =>
      selectedPin && useMapStore.getState().updatePin(selectedPin.id, { semHaste: semHaste ? true : undefined }),
    // COR E TAMANHO (fatia 14): o padrão (latão, tamanho 1) grava
    // AUSENTE, para o arquivo de um mapa antigo sair igual.
    cor: selectedPin?.cor ?? null,
    onCorChange: (cor) =>
      selectedPin && useMapStore.getState().updatePin(selectedPin.id, { cor: corDoPinoParaGravar(cor) }),
    escala: selectedPin ? escalaDoPino(selectedPin) : 1,
    onEscalaChange: (escala) =>
      selectedPin && useMapStore.getState().updatePin(selectedPin.id, { escala: escalaDoPinoParaGravar(escala) }),
    // FECHADURA COM SEGREDO: a combinação fica neste mapa; o host confere a tentativa.
    lock: selectedPin
      ? {
          lock: selectedPin.segredo ?? null,
          onChange: (segredo) => useMapStore.getState().updatePin(selectedPin.id, { segredo }),
          doors: lockDoorOptions(map, selectedPin),
          // FECHADURAS G3b: a dica "a própria porta pode ter a fechadura" seleciona a porta ligada.
          onSelecionarPorta: (doorId: string) => setSelection(selectionOfItem({ kind: 'wall', id: doorId })),
        }
      : null,
    // COLEÇÃO DE PISTAS: a peça e a frase inteira ficam neste mapa; o host manda ao jogador só o progresso dele.
    colecao: selectedPin ? pinColecaoPanel(selectedPin, map.pins) : null,
    image: selectedPin?.image ?? null,
    onChooseImage: () => selectedPin && void handleChoosePinImage(selectedPin.id),
    onImageBlob: (blob) => selectedPin && void handlePinImageBlob(selectedPin.id, blob),
    onClearImage: () => selectedPin && useMapStore.getState().updatePin(selectedPin.id, { image: null }),
    // ANIMAÇÃO DO CENÁRIO: aqui só no pino "!" de antes, com desfazer. O pino novo a tem na aba "O que acontece" (`components/pinos/AnimacaoDoPino.tsx`).
    cenario:
      selectedPin?.kind === 'exclamacao' && selectedPin.estilo === undefined
        ? {
            valor: selectedPin.cenario,
            onChange: (cenario, chave) =>
              useMapStore.getState().mudarPinosNoMapa((mapa) => mudarPinos(mapa, [selectedPin.id], (pin) => ({ ...pin, cenario })), chave === undefined ? undefined : `pino-lugar-${chave}:${selectedPin.id}`),
          }
        : undefined,
    onDelete: () => selectedPin && apagarPinoPeloGesto(selectedPin.id),
    // ITEM PEGÁVEL: só com um pino "!"/"?" aberto (a passagem não vai para a mochila).
    item:
      selectedPin && (selectedPin.kind === 'exclamacao' || selectedPin.kind === 'interrogacao')
        ? {
            value: selectedPin.item ?? null,
            onChange: (item) => useMapStore.getState().updatePin(selectedPin.id, { item: item ?? undefined }),
            // ITEM NO MAPA: o pino de item vira estrela ou imagem no chão, no mesmo lugar.
            onTrocarForma: (forma) => useMapStore.getState().trocarFormaDoItem(selectedPin.id, forma),
          }
        : null,
    // LOJA COM PREÇOS: só com um pino "!"/"?" aberto. O "Quero" do jogador chega na caixa Pedidos.
    loja:
      selectedPin && (selectedPin.kind === 'exclamacao' || selectedPin.kind === 'interrogacao')
        ? {
            pinId: selectedPin.id,
            loja: selectedPin.loja ?? (ehLoja(selectedPin) ? [] : null),
            vitrine: selectedPin.vitrine,
            onChange: (loja, guardada) => useMapStore.getState().updatePin(selectedPin.id, guardada === undefined ? comALista(map, selectedPin, loja) : { loja, vitrine: guardada.vitrine }),
          }
        : null,
    // PRESO À FICHA: só o pino de viagem (a prancha do navio, a porta da carroça).
    attachment:
      selectedPin && selectedPin.kind === 'viagem'
        ? {
            value: selectedPin.presoA ?? null,
            options: pinAttachOptions(map.tokens),
            onChange: (tokenId) => useMapStore.getState().updatePin(selectedPin.id, { presoA: tokenId ?? undefined }),
          }
        : null,
    // ALAVANCA: a porta que ela abre (desta cena, de qualquer sala) e o "Acionar agora" do mestre.
    lever: selectedPin && selectedPin.kind === 'alavanca' ? leverPanel(selectedPin) : null,
    // MINIGAME: o desafio de dança, a porta que ele abre e, com a sala aberta, a dança ao vivo.
    desafio:
      selectedPin && selectedPin.kind === 'minigame'
        ? minigamePanel(selectedPin, (patch) => useMapStore.getState().updatePin(selectedPin.id, patch))
        : null,
    // CABINE CONTÍNUA: o "!"/"?" leva ao próximo pino da cena; o de
    // viagem leva ao PAR (outra cena). A chegada oculta não leva de volta; alavanca e minigame não são parada.
    cabin:
      selectedPin && selectedPin.soChegada !== true && selectedPin.kind !== 'alavanca' && selectedPin.kind !== 'minigame'
        ? {
            target: cabinOf(map, selectedPin.id),
            targets:
              selectedPin.kind === 'viagem'
                ? cabinTargetsOfPar(pinExitsTravelOf({ adventure, activeSceneId, cache: sceneCache }, map, selectedPin))
                : cabinTargets(map, selectedPin.id),
            emptyHint: selectedPin.kind === 'viagem' ? 'Ligue este pino a um par em outra cena para a cabine levar até lá.' : undefined,
            canAdvance: canAdvanceImposed(map, conveyorRadii),
            onChange: (targetId) => useMapStore.getState().setPinCabin(selectedPin.id, targetId),
            onAdvance: avancarEsteiras,
          }
        : null,
  }
}

/** O `pinIcon` do painel: o ícone do pino aberto (ou a preferência do próximo, sem nenhum). */
export function propsDoIconeDoPino(selectedPin: Pin | null, pinIcon: MapStoreState['pinIcon']): PropsDoPainel['pinIcon'] {
  return {
    // Mesma ligação dupla do tipo logo acima: com um pino aberto, o
    // controle edita ESSE pino; sem nenhum, guarda a preferência do
    // próximo. `?? null` porque `icon` é opcional no schema — pino
    // salvo antes deste campo chega sem ele.
    icon: selectedPin ? selectedPin.icon ?? null : pinIcon,
    onIconChange: (icon) =>
      selectedPin
        ? useMapStore.getState().updatePin(selectedPin.id, { icon: icon ?? undefined })
        : useMapStore.getState().setPinIcon(icon),
  }
}
