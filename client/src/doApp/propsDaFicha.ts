import type { ComponentProps, RefObject } from 'react'
import type { RevealToControlsProps } from '../components/PlayerSecretControls'
import type { PropertiesPanel } from '../components/PropertiesPanel'
import type { carryRefsOf } from '../lib/carry'
import type { Personagem } from '../lib/personagem'
import { lightsOnToken } from '../lib/selectionHitTest'
import { selectionOfItem } from '../lib/selectionModel'
import { vehicleSeatOptions } from '../lib/vehicle'
import type { HostBridge, RoomInfo } from '../net/hostBridge'
import type { hostWorldOf } from '../stores/adventureStore'
import { marcarFichaNpc } from '../stores/criarToken'
import { ligacaoLevarFicha } from '../stores/levarFicha'
import type { MapStoreState } from '../stores/mapa/estado'
import { useMapStore } from '../stores/mapStore'
import { usePatrulhaAndandoStore } from '../stores/patrulhaAndandoStore'
import { useRotinaAndandoStore } from '../stores/rotinaAndandoStore'
import { useRpgStore } from '../stores/rpgStore'
import type { MapData, Token } from '../types/map'

type PropsDoPainel = ComponentProps<typeof PropertiesPanel>
type EstadoDaPatrulhaAndando = ReturnType<typeof usePatrulhaAndandoStore.getState>

/** As props da ficha selecionada no painel de propriedades (nome, foto, cor, luzes, patrulha, veículo...). */
export type PropsDaFichaNoPainel = Pick<
  PropsDoPainel,
  | 'selectedToken'
  | 'tokenName'
  | 'tokenImage'
  | 'tokenColor'
  | 'tokenSize'
  | 'tokenNpc'
  | 'tokenSceneCarry'
  | 'tokenLights'
  | 'tokenCondition'
  | 'tokenWatch'
  | 'tokenPatrol'
  | 'tokenCarry'
  | 'tokenSeenBy'
  | 'tokenVehicle'
  | 'tokenTransform'
  | 'tokenPlayerCharacter'
  | 'tokenPersonagem'
>

/** O que as props da ficha leem do App. */
export interface ContextoDaFichaNoPainel extends Pick<MapStoreState, 'updateToken' | 'setTokenImage' | 'setLightAttachment' | 'setSelection'> {
  map: MapData
  selectedToken: Token | null
  selectedTokenCarry: ReturnType<typeof carryRefsOf>
  handleChangeTokenImage: (tokenId: string) => Promise<void>
  handleTokenImageBlob: (tokenId: string, blob: Blob) => Promise<void>
  handleSaveTokenToLibrary: (token: Token) => Promise<void>
  roomPanelWorld: () => ReturnType<typeof hostWorldOf>
  room: RoomInfo | null
  hostBridgeRef: RefObject<HostBridge | null>
  mochilaQueAcende: (token: Token) => NonNullable<PropsDoPainel['tokenLights']['itensQueIluminam']>
  acenderItemDaFicha: (tokenId: string, itemId: string, acesa: boolean) => void
  patrulhasAndando: EstadoDaPatrulhaAndando['andando']
  pontoDaPatrulhaAberto: EstadoDaPatrulhaAndando['pontoAberto']
  secretRevealFor: (itemId: string) => RevealToControlsProps | null
  temRpg: boolean
  /** O arquivo do mapa solto: o "Criar mapa de dentro" do veículo precisa dele para fazer a aventura. */
  currentMapPath: string | null
  personagensEmUso: readonly Personagem[]
}

/** Os controles da ficha selecionada: cada mudança do mestre passa pelo histórico (Ctrl+Z), como antes de sair do App. */
export function propsDaFichaNoPainel(ctx: ContextoDaFichaNoPainel): PropsDaFichaNoPainel {
  const { map, selectedToken, selectedTokenCarry, updateToken, setTokenImage, setLightAttachment, setSelection } = ctx
  const { handleChangeTokenImage, handleTokenImageBlob, handleSaveTokenToLibrary, roomPanelWorld, room, hostBridgeRef } = ctx
  const { mochilaQueAcende, acenderItemDaFicha, patrulhasAndando, pontoDaPatrulhaAberto, secretRevealFor, temRpg, personagensEmUso, currentMapPath } = ctx
  return {
    selectedToken: selectedToken,
    tokenName: {
      onNameChange: (name) => selectedToken && useMapStore.getState().renameToken(selectedToken.id, name),
      // Com histórico (`updateToken`): trocar o nome que a mesa lê se desfaz com Ctrl+Z.
      // Escolher à mão solta o token do Prelúdio: vale o que o mestre escolheu, e não o verbete.
      onPublicNameChange: (publicName) => selectedToken && updateToken(selectedToken.id, { publicName, nomeDoVerbete: undefined, tituloCopiado: undefined }),
    },
    tokenImage: {
      onChangeImage: () => selectedToken && handleChangeTokenImage(selectedToken.id),
      onImageBlob: (blob) => selectedToken && void handleTokenImageBlob(selectedToken.id, blob),
      onClearImage: () => selectedToken && setTokenImage(selectedToken.id, null),
      onSaveToLibrary: () => selectedToken && void handleSaveTokenToLibrary(selectedToken),
    },
    tokenColor: {
      // `null` devolve o token à cor de fábrica: grava o campo como
      // null em vez de apagá-lo, para o undo (`updateToken` passa por
      // `withHistory`) ter o que restaurar.
      onColorChange: (color) => selectedToken && updateToken(selectedToken.id, { color }),
    },
    tokenSize: {
      // Mesmo caminho da cor: `updateToken` passa por `withHistory`,
      // então escolher o tamanho errado se desfaz com Ctrl+Z. Não
      // mexe em x/y — a ficha cresce em volta de onde já está, e é o
      // próximo arrasto que a assenta na grade (`seatTokenCenter`).
      onSizeChange: (size) => selectedToken && updateToken(selectedToken.id, { size }),
    },
    tokenNpc: {
      // `updateToken` passa por `withHistory`: marcar errado se desfaz com Ctrl+Z.
      onNpcChange: (npc) => selectedToken && marcarFichaNpc(selectedToken.id, npc),
    },
    tokenSceneCarry: ligacaoLevarFicha(roomPanelWorld()),
    tokenLights: {
      lights: selectedToken ? lightsOnToken(map, selectedToken.id) : [],
      onSelectLight: (lightId) => setSelection(selectionOfItem({ kind: 'light', id: lightId })),
      onDetach: (lightId) => setLightAttachment(lightId, null),
      itensQueIluminam: selectedToken ? mochilaQueAcende(selectedToken).filter((item) => item.luz !== undefined) : [],
      onAcenderItem: (itemId, acesa) => selectedToken && acenderItemDaFicha(selectedToken.id, itemId, acesa),
    },
    tokenCondition: {
      // Alterna sobre o estado ATUAL da ficha no store (não sobre a
      // cópia desta renderização) e passa pelo histórico: Ctrl+Z desfaz.
      onToggleCondition: (condition) => selectedToken && useMapStore.getState().toggleTokenCondition(selectedToken.id, condition),
    },
    tokenWatch: {
      // Mesmo caminho da cor e do tamanho: cada escolha é um Ctrl+Z.
      // `null` desliga a vigia e a ficha volta a ser comum.
      onWatchChange: (vigia) => selectedToken && updateToken(selectedToken.id, { vigia }),
    },
    tokenPatrol: {
      // Opera sobre a ficha ATUAL do store: o "marcar" grava onde ela
      // está agora. Cada clique que muda o mapa é um Ctrl+Z.
      onPatrolOp: (op) => selectedToken && useMapStore.getState().patrolAction(selectedToken.id, op),
      // PATRULHA ANDANDO: a ficha anda sozinha pela rota até o mestre
      // parar; os passos ficam fora do Ctrl+Z, como a rotina andando.
      patrulhando: selectedToken !== null && patrulhasAndando.has(selectedToken.id),
      onPatrulhar: (ligar) => {
        if (selectedToken === null) return
        const patrulhas = usePatrulhaAndandoStore.getState()
        if (!ligar) {
          patrulhas.desligar(selectedToken.id)
          return
        }
        // Uma ficha não segue as duas ao mesmo tempo: a rotina andando para (o posto dela fica gravado).
        useRotinaAndandoStore.getState().desligar(selectedToken.id)
        patrulhas.ligar(selectedToken.id)
      },
      // Velocidade e modo são da rota: cada escolha é um Ctrl+Z.
      onConfig: (config) => selectedToken && useMapStore.getState().setPatrolConfig(selectedToken.id, config),
      // MACRO POR PONTO: editar os passos entra no Ctrl+Z; fazê-los (na ronda) não.
      onPassos: (indice, passos) => selectedToken && useMapStore.getState().setPatrolPassos(selectedToken.id, indice, passos),
      pontoAberto: selectedToken !== null && pontoDaPatrulhaAberto?.tokenId === selectedToken.id ? pontoDaPatrulhaAberto.indice : null,
      onAbrirPonto: (indice) => usePatrulhaAndandoStore.getState().abrirPonto(selectedToken === null || indice === null ? null : { tokenId: selectedToken.id, indice }),
      esperandoMestre: selectedToken !== null && patrulhasAndando.get(selectedToken.id)?.esperandoMestre === true,
      onSeguir: () => selectedToken && usePatrulhaAndandoStore.getState().seguir(selectedToken.id),
    },
    tokenCarry: {
      ...selectedTokenCarry,
      // Prender e soltar passam pelo histórico: Ctrl+Z desfaz.
      onCarry: (carrierId) => selectedToken && useMapStore.getState().carryToken(selectedToken.id, carrierId),
      onRelease: (carriedId) => useMapStore.getState().releaseCarriedToken(carriedId),
    },
    // "Visto por": só com a sala aberta, lendo as telas que saíram pelo fio (`HostBridge.tokenSeenBy`).
    tokenSeenBy:
      room !== null && hostBridgeRef.current !== null
        ? { watch: hostBridgeRef.current.watchPlayerScreens, read: hostBridgeRef.current.tokenSeenBy }
        : undefined,
    tokenVehicle: {
      options: selectedToken ? vehicleSeatOptions(map, selectedToken.id) : [],
      // Os dois passam pelo histórico e leem o mapa ATUAL da store:
      // dois cliques seguidos nunca decidem sobre uma cópia velha.
      onSeatsChange: (lugares) => selectedToken && useMapStore.getState().setVehicleSeats(selectedToken.id, lugares),
      onPassengerChange: (tokenId, aBordo) => {
        if (selectedToken) useMapStore.getState().setVehiclePassenger(selectedToken.id, tokenId, aBordo)
      },
      onTrazer: (tokenId) => selectedToken && useMapStore.getState().trazerParaOVeiculo(selectedToken.id, tokenId),
      caminhoDoMapa: currentMapPath,
    },
    tokenTransform: {
      onRotationChange: (rotation) => selectedToken && updateToken(selectedToken.id, { rotation }),
      onLockedChange: (locked) => selectedToken && updateToken(selectedToken.id, { locked }),
      // CONGELAR FICHA: o mesmo caminho do "Travado" (Ctrl+Z desfaz), e o
      // jogador recebe o floco no broadcast que toda mudança do mapa dispara.
      onCongeladoChange: (congelado) => selectedToken && updateToken(selectedToken.id, { congelado }),
      onHiddenChange: (hidden) => selectedToken && updateToken(selectedToken.id, { hidden }),
      onSecretChange: (secret) => selectedToken && useMapStore.getState().setItemSecret('token', selectedToken.id, secret),
      reveal: selectedToken ? secretRevealFor(selectedToken.id) : null,
    },
    tokenPlayerCharacter: {
      // Mesmo caminho da cor: `updateToken` passa por `withHistory` (Ctrl+Z
      // desfaz), e a lista de quem chega muda no broadcast do mapa.
      onPlayerCharacterChange: (playerCharacter) => selectedToken && updateToken(selectedToken.id, { playerCharacter }),
    },
    // PERSONAGEM do token: só com onde os personagens moram (a aventura, ou a pasta de mapas de que o mapa herda).
    // Ligar passa pelo histórico; o jogador não recebe o vínculo (`tokenForPlayer` zera `characterId`).
    tokenPersonagem:
      !temRpg
        ? undefined
        : {
            personagens: personagensEmUso.map((personagem) => ({ id: personagem.id, nome: personagem.nome })),
            onLigar: (characterId) => selectedToken && updateToken(selectedToken.id, { characterId }),
            onAbrirFicha: (personagemId) => useRpgStore.getState().abrirFicha(personagemId),
          },
  }
}
