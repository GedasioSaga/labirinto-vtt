import type { Dispatch, RefObject, SetStateAction } from 'react'
import type { HostBridge } from '../net/hostBridge'
import type { PlayerInfo } from '../net/hostSession'
import { useAdventureStore } from '../stores/adventureStore'
import { veiculoDaCenaDeDentro } from '../stores/aventura/fatiaDoMapaDeDentro'
import { useFollowStore } from '../stores/followStore'
import { useLivroDoMestreStore } from '../stores/livroDoMestreStore'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import { AVISO_DE_CENA_APAGADA_MS } from './ajudantesDoEditor'

/** O que as ações de cena leem do App. */
export interface ContextoDasCenas {
  /** A aventura aberta: o nome da cena apagada sai da lista dela. */
  adventure: { scenes: ReadonlyArray<{ id: string; name: string }> } | null
  activeSceneId: string | null
  /** A cena de onde se veio na última troca (o Voltar do chip da cena). */
  previousSceneId: string | null
  currentMapPath: string | null
  roomPlayers: PlayerInfo[]
  hostBridgeRef: RefObject<HostBridge | null>
  setPausedScenes: Dispatch<SetStateAction<ReadonlySet<string>>>
}

/** Trocar, criar, duplicar, apagar e pausar cenas, o Voltar e o pino de viagem do editor. */
export interface AcoesDasCenas {
  handleSelectScene: (sceneId: string) => void
  handleToggleScenePause: (sceneId: string, pause: boolean) => void
  handleCreateScene: (name: string) => void
  handleCriarMundo: () => void
  handleDuplicateScene: (sceneId: string) => void
  handleDeleteScene: (sceneId: string) => void
  handleGoBack: () => void
  handleTravelPin: (pinId: string, exitId?: string) => void
}

export function acoesDasCenas(ctx: ContextoDasCenas): AcoesDasCenas {
  const { adventure, activeSceneId, previousSceneId, currentMapPath, roomPlayers, hostBridgeRef, setPausedScenes } = ctx

  /** Um clique na lista "Cenas". O que foi feito na cena de onde se sai fica no cache, esperando o Salvar. */
  // Trocar de cena à mão (lista, nova cena, Voltar, pino de viagem) é o mestre escolhendo a vista: desliga o "Seguir".
  const handleSelectScene = (sceneId: string) => {
    useFollowStore.getState().stop()
    useAdventureStore.getState().switchScene(sceneId)
  }

  /** Pausa por cena (lista Cenas e título do grupo no Grupo). O botão só muda depois que a sessão aceitou: o estado que o jogador vê é o dela. */
  const handleToggleScenePause = (sceneId: string, pause: boolean) => {
    if (hostBridgeRef.current?.setScenePaused(sceneId, pause) !== true) return
    setPausedScenes((current) => {
      const next = new Set(current)
      if (pause) next.add(sceneId)
      else next.delete(sceneId)
      return next
    })
  }

  /** "+ Nova cena": a cena entra na aventura (todo mapa já é uma; o que ainda não for vira aqui). */
  const handleCreateScene = (name: string) => {
    useFollowStore.getState().stop()
    useAdventureStore.getState().createScene(name, currentMapPath)
  }

  /** "+ Mapa do mundo": nasce e abre num clique, com o livro na página dele. */
  const handleCriarMundo = () => {
    useFollowStore.getState().stop()
    useAdventureStore.getState().criarMundo(currentMapPath)
    useLivroDoMestreStore.getState().abrirPagina('cena')
  }

  /** As fichas dos jogadores da sala: não entram na cópia e travam o apagar. Sala fechada = nenhuma conhecida. */
  const playerTokenIds = () => new Set(roomPlayers.flatMap((player) => player.tokenIds))

  /** "Duplicar" do menu "…" da cena: a cópia aparece logo abaixo, e a cena aberta continua a mesma. */
  const handleDuplicateScene = (sceneId: string) => {
    if (useAdventureStore.getState().duplicateScene(sceneId, playerTokenIds()) === null) {
      useToastStore.getState().push('error', 'Não deu para duplicar: o arquivo desta cena não abriu.')
    }
  }

  /** "Apagar cena…", já confirmado. Recusa com jogador na cena e com a última cena. */
  const handleDeleteScene = (sceneId: string) => {
    const name = adventure?.scenes.find((entry) => entry.id === sceneId)?.name ?? 'a cena'
    // Era o mapa de dentro de um veículo (V1, 26/12/2026): a entrada dele fica no mapa sem levar a lugar nenhum, e o aviso diz.
    const veiculo = veiculoDaCenaDeDentro(useAdventureStore.getState(), useMapStore.getState().map, sceneId)
    // Apagar a cena aberta troca a vista: o "Seguir" desliga, como em qualquer troca à mão.
    if (sceneId === activeSceneId) useFollowStore.getState().stop()
    if (useAdventureStore.getState().deleteScene(sceneId, playerTokenIds())) {
      // DESFAZER (caça 12/11, E3, decisão 13): vale até o próximo Salvar; quando já não dá, a store avisa o porquê.
      useToastStore.getState().push('info', veiculo === null ? `${name} foi apagada.` : `${name} foi apagada. A entrada de ${veiculo} não leva mais a lugar nenhum.`, AVISO_DE_CENA_APAGADA_MS, {
        actions: [
          {
            label: 'Desfazer',
            run: () => {
              // A store guarda só a ÚLTIMA cena apagada: o botão de um aviso mais velho não pode trazer outra.
              const registro = useAdventureStore.getState().cenaApagada
              if (registro === null || registro.sceneId !== sceneId) {
                useToastStore.getState().push('info', 'Não dá mais para desfazer: a aventura foi salva ou outra cena foi apagada depois.')
                return
              }
              if (useAdventureStore.getState().desfazerApagarCena()) useToastStore.getState().push('info', `${name} voltou.`)
            },
          },
        ],
      })
      return
    }
    useToastStore.getState().push('error', `Não deu para apagar ${name}: alguém ainda está lá (ou dentro de um veículo que está nela), ou é a única cena.`)
  }

  const handleGoBack = () => {
    useFollowStore.getState().stop()
    if (previousSceneId !== null) useAdventureStore.getState().switchScene(previousSceneId)
  }

  const handleTravelPin = (pinId: string, exitId?: string) => {
    useFollowStore.getState().stop()
    useAdventureStore.getState().travelThroughPin(pinId, exitId)
  }

  return { handleSelectScene, handleToggleScenePause, handleCreateScene, handleCriarMundo, handleDuplicateScene, handleDeleteScene, handleGoBack, handleTravelPin }
}
