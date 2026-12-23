import { useId } from 'react'
import { novoDesafio } from '../../lib/desafios'
import { NOME_DA_DIFICULDADE, type MinigameAlquimia } from '../../minigames/alquimia/tipos'
import { useMapStore } from '../../stores/mapStore'
import type { Desafio, MapData, Prop } from '../../types/map'
import { PainelDaAlquimia } from '../controlesDoMinigame/PainelDaAlquimia'
import { Toggle } from '../Toggle'

/**
 * A FICHA "ALQUIMIA" de uma mesa de alquimia do mapa: a chave que liga o preparo de poções nesta mesa e, ligada, as opções dela.
 * Por baixo é o desafio de sempre, preso ao objeto: o mesmo que a página Jogos cria e edita, com o mesmo Ctrl+Z.
 */

export const ehMesaDeAlquimia = (prop: Pick<Prop, 'mobilia'>): boolean => prop.mobilia === 'mesaDeAlquimia'

const desafioDaMesa = (map: MapData, propId: string): Desafio | undefined =>
  map.desafios?.find((desafio) => desafio.minigame.jogo === 'alquimia' && desafio.lugar.tipo === 'objeto' && desafio.lugar.propId === propId)

/** O resumo da ficha fechada. */
export function useResumoDaAlquimia(propId: string): string {
  const minigame = useMapStore((s) => desafioDaMesa(s.map, propId)?.minigame)
  return minigame?.jogo === 'alquimia' ? `Ligada, ${NOME_DA_DIFICULDADE[minigame.dificuldade].toLowerCase()}` : 'Desligada'
}

export function AlquimiaDoObjetoFicha({ propId }: { propId: string }) {
  const explicacaoId = useId()
  const desafio = useMapStore((s) => desafioDaMesa(s.map, propId))
  const minigame = desafio?.minigame.jogo === 'alquimia' ? desafio.minigame : null
  const ligar = (vale: boolean) => {
    const { addDesafio, removeDesafio } = useMapStore.getState()
    if (vale) addDesafio(novoDesafio(crypto.randomUUID(), 'alquimia', { tipo: 'objeto', propId }))
    else if (desafio !== undefined) removeDesafio(desafio.id)
  }
  const mudar = (novo: MinigameAlquimia) => {
    if (desafio !== undefined) useMapStore.getState().updateDesafio(desafio.id, { minigame: novo })
  }
  return (
    <>
      <Toggle label="Preparar poções nesta mesa" checked={minigame !== null} onChange={ligar} describedBy={explicacaoId} />
      <span className="lb-label" id={explicacaoId}>
        {minigame !== null ? 'Quem encosta a ficha na mesa toca nela e prepara com o que traz na mochila.' : 'Desligada, a mesa é só um móvel.'}
      </span>
      {minigame !== null && <PainelDaAlquimia minigame={minigame} onChange={mudar} naFicha />}
    </>
  )
}
