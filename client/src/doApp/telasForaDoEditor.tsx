import type { ComponentProps, Dispatch, ReactNode, SetStateAction } from 'react'
import { formatRecoveryTime, type PendingRecoveryCopy } from '../lib/recoveryCopy'
import { createMapScreen, parentScreen } from '../lib/navigation'
import { listarPontos, trazerPonto } from '../lib/pontos/ponteDosPontos'
import { withViewTransition } from '../lib/viewTransition'
import { abrirOPreludioEmJanela, janelaDoPreludioAberta } from '../preludio/janela/portaDaJanela'
import { PreludioSobDemanda } from '../preludio/PreludioSobDemanda'
import { LivrosScreen } from '../screens/LivrosScreen'
import { LoadMapScreen } from '../screens/LoadMapScreen'
import { MainMenu } from '../screens/MainMenu'
import { MapTypePicker } from '../screens/MapTypePicker'
import { NewDungeonMap } from '../screens/NewDungeonMap'
import { OptionsScreen } from '../screens/OptionsScreen'
import { RoleplayScreen } from '../screens/RoleplayScreen'
import { VoltarNoTempo } from '../screens/VoltarNoTempo'
import { useToastStore } from '../stores/toastStore'
import type { Screen } from '../types/screen'
import { datasNoDrive } from './portasDaVolta'

/** O que as telas de fora do editor (menu, tipos de mapa, abrir, opções, livros...) leem do App. */
export interface ContextoDasTelasForaDoEditor {
  screen: Screen
  setScreen: Dispatch<SetStateAction<Screen>>
  /** Os avisos e as caixas que valem em toda tela (`toastStack` do App). */
  toastStack: ReactNode
  abrirNaMesaPeloRoteiro: NonNullable<ComponentProps<typeof PreludioSobDemanda>['aoAbrirNaMesa']>
  recoveryCopy: PendingRecoveryCopy | null
  setRecoveryCopy: Dispatch<SetStateAction<PendingRecoveryCopy | null>>
  handleRecover: (pending: PendingRecoveryCopy) => void
  handleDiscardRecovery: (pending: PendingRecoveryCopy) => Promise<void>
  handleCreate: ComponentProps<typeof NewDungeonMap>['onCreate']
  handleOpenSavedPath: ComponentProps<typeof LoadMapScreen>['onOpenPath']
  aoApagarDoDisco: ComponentProps<typeof LoadMapScreen>['aoApagar']
  mapaEmJogo: ComponentProps<typeof LoadMapScreen>['emJogo']
  aoRenomearNoDisco: ComponentProps<typeof LoadMapScreen>['aoRenomear']
  handleVoltarNoTempo: ComponentProps<typeof VoltarNoTempo>['voltar']
}

/**
 * A tela de agora quando ela não é o editor; `null` no editor (o App monta o
 * editor logo depois). Mesmas telas e na mesma ordem de antes de sair do App.
 */
export function telaForaDoEditor(ctx: ContextoDasTelasForaDoEditor): ReactNode | null {
  const { screen, setScreen, toastStack, abrirNaMesaPeloRoteiro, recoveryCopy, setRecoveryCopy, handleRecover, handleDiscardRecovery, handleCreate, handleOpenSavedPath, aoApagarDoDisco, mapaEmJogo, aoRenomearNoDisco, handleVoltarNoTempo } = ctx
  if (screen === 'menu') {
    return (
      <>
        <MainMenu
          onCreate={() => withViewTransition(() => setScreen(createMapScreen()))}
          onLoad={() => setScreen('load-map')}
          onOptions={() => setScreen('options')}
          onRoleplay={() => setScreen('roleplay')}
          // Com o Prelúdio aberto em janela própria, a porta traz a janela: duas telas do Prelúdio editariam os mesmos verbetes.
          onPreludio={() =>
            janelaDoPreludioAberta()
              ? abrirOPreludioEmJanela(null, { abrirNaMesa: abrirNaMesaPeloRoteiro, avisar: (texto) => useToastStore.getState().push('error', texto) })
              : setScreen('preludio')
          }
          onLivros={() => setScreen('livros')}
          recovery={
            recoveryCopy && {
              mapName: recoveryCopy.copy.map.name,
              savedAtLabel: formatRecoveryTime(recoveryCopy.copy.savedAtMs, Date.now()),
              onRecover: () => handleRecover(recoveryCopy),
              // "Agora não" só esconde nesta abertura: a cópia continua no disco, é guardada se o mestre editar outro mapa e volta na próxima abertura.
              onDismiss: () => setRecoveryCopy(null),
              onDiscard: () => void handleDiscardRecovery(recoveryCopy),
            }
          }
        />
        {toastStack}
      </>
    )
  }

  if (screen === 'map-type') {
    return (
      <>
        <MapTypePicker onPickDungeon={() => setScreen('new-dungeon')} onBack={() => setScreen(parentScreen(screen))} />
        {toastStack}
      </>
    )
  }

  if (screen === 'new-dungeon') {
    return (
      <>
        <NewDungeonMap onCreate={handleCreate} onBack={() => setScreen(parentScreen(screen))} />
        {toastStack}
      </>
    )
  }

  if (screen === 'load-map') {
    return (
      <>
        <LoadMapScreen onOpenPath={handleOpenSavedPath} aoApagar={aoApagarDoDisco} emJogo={mapaEmJogo} aoRenomear={aoRenomearNoDisco} onBack={() => setScreen(parentScreen(screen))} onVoltarNoTempo={() => setScreen('voltar-no-tempo')} />
        {toastStack}
      </>
    )
  }

  if (screen === 'voltar-no-tempo') {
    return (
      <>
        <VoltarNoTempo onBack={() => setScreen(parentScreen(screen))} listar={listarPontos} voltar={handleVoltarNoTempo} listarNoDrive={datasNoDrive} trazer={trazerPonto} />
        {toastStack}
      </>
    )
  }

  if (screen === 'options') {
    return (
      <>
        <OptionsScreen onBack={() => setScreen(parentScreen(screen))} />
        {toastStack}
      </>
    )
  }

  if (screen === 'roleplay') {
    return (
      <>
        <RoleplayScreen onBack={() => setScreen(parentScreen(screen))} />
        {toastStack}
      </>
    )
  }

  if (screen === 'preludio') {
    return (
      <>
        <PreludioSobDemanda onBack={() => setScreen(parentScreen(screen))} aoAbrirNaMesa={abrirNaMesaPeloRoteiro} />
        {toastStack}
      </>
    )
  }

  if (screen === 'livros') {
    return (
      <>
        <LivrosScreen onBack={() => setScreen(parentScreen(screen))} />
        {toastStack}
      </>
    )
  }

  return null
}
