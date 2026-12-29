import { partyDestinations, type TokenCarryWiring } from '../lib/party'
import { passengerIdsOf } from '../lib/vehicle'
import type { HostWorld } from '../net/hostSession'
import { useAdventureStore, type CarriedToken } from './adventureStore'
import { avisarCorpoNaParede } from './avisoDoCorpoNaParede'
import { chaoNaTelaDela } from './chaoNaTelaDela'
import { enviarParaCena } from './enviarParaCena'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

/**
 * A FICHA SEM DONO QUE A CABINE LEVA (`avancarMovimentoImposto.ts`): a
 * travessia (`adventureStore.carryToken`) e o aviso "Zumbi foi para Térreo",
 * com "Ir lá". O jogador não recebe nada daqui: quem está na cena de destino
 * vê a ficha chegar pelo snapshot de sempre (com a névoa dele), e quem ficou
 * na origem só a vê sumir — nenhum nome de cena sai para a mesa. A ficha de
 * jogador que vai A BORDO (veículo) recebe o `scene.changed` do mestre no
 * broadcast seguinte (`hostSession.broadcast`), antes do mapa novo.
 */

/** O texto do aviso. Ficha sem nome não pode abrir o aviso em branco. */
export function carriedTokenText(carried: CarriedToken): string {
  const name = carried.tokenName.trim()
  return `${name === '' ? 'A ficha' : name} foi para ${carried.sceneName}`
}

/** Leva a ficha e avisa o mestre. `false` = não deu, e nada mudou. */
export function levarFichaPara(tokenId: string, toSceneId: string, pinId: string | null): boolean {
  const aBordo = passengerIdsOf(useMapStore.getState().map, tokenId)
  const carried = useAdventureStore.getState().carryToken(tokenId, toSceneId, pinId, chaoNaTelaDela)
  if (carried === null) return false
  useToastStore.getState().push('info', carriedTokenText(carried), undefined, {
    // PISOS: e no piso onde ela chegou — só a câmera deixaria o editor no piso de antes.
    actions: [{ label: 'Ir lá', run: () => void useAdventureStore.getState().goToPointNoPiso(carried.sceneId, { x: carried.x, y: carried.y }, carried.piso ?? 0) }],
  })
  // FICHA GRANDE: a que não coube inteira lá, ou a de quem foi a bordo, como em toda travessia.
  avisarCorpoNaParede(toSceneId, [tokenId, ...aBordo])
  return true
}

/**
 * O que o App passa ao painel da ficha (`tokenSceneCarry`): as mesmas cenas e
 * chegadas do Grupo, menos a aberta (onde a ficha já está), e o gesto de
 * enviar. É o do botão direito (`enviarParaCena`), então vale também para a
 * ficha de jogador: vai pela ponte da sala, e a tela dele troca de cena junto.
 */
export function ligacaoLevarFicha(world: HostWorld): TokenCarryWiring {
  const aberta = world.open.sceneId
  return {
    destinations: partyDestinations(world, useAdventureStore.getState().adventure?.scenes).filter((destination) => destination.sceneId !== aberta),
    onCarry: (tokenId, sceneId, pinId) => enviarParaCena([tokenId], sceneId, pinId),
  }
}
