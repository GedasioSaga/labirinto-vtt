import { useId } from 'react'
import { novaPecaDoCassino } from '../../lib/desafios'
import { nomeDaPeca, nomeNoObjeto, pecaDoObjeto, type MinigameCassino } from '../../minigames/cassino/tipos'
import type { PecaDoCassino } from '../../regras/cassino/maquinas'
import { useMapStore } from '../../stores/mapStore'
import type { Desafio, MapData, Prop } from '../../types/map'
import { PainelDoCassino } from '../controlesDoMinigame/PainelDoCassino'
import { VerETestar } from '../controlesDoMinigame/VerETestar'
import { Toggle } from '../Toggle'

/**
 * A FICHA "CASSINO" de uma máquina ou do balcão: a chave que deixa jogar aqui e, ligada, as opções. Por baixo é o desafio de
 * sempre, preso ao objeto: o mesmo que a página Jogos cria e edita, com o mesmo Ctrl+Z.
 */

export const pecaDoCassino = (prop: Pick<Prop, 'mobilia'>): PecaDoCassino | null => pecaDoObjeto(prop.mobilia)

const desafioDaPeca = (map: MapData, propId: string): Desafio | undefined =>
  map.desafios?.find((desafio) => desafio.minigame.jogo === 'cassino' && desafio.lugar.tipo === 'objeto' && desafio.lugar.propId === propId)

/** O que a ficha diz de cada peça. `exemplo` = o "Ver e testar" de sempre, que é uma máquina de rolos. */
interface TextosDaPeca {
  ligar: string
  ligada: string
  exemplo?: true
}
const DA_MAQUINA: TextosDaPeca = { ligar: 'Jogar nesta máquina', ligada: 'Quem encosta a ficha na máquina toca nela e joga.', exemplo: true }
const TEXTOS: Readonly<Partial<Record<PecaDoCassino, TextosDaPeca>>> = {
  balcao: { ligar: 'Trocar fichas neste balcão', ligada: 'Quem encosta a ficha no balcão toca nele e pega ou troca fichas.' },
  keno: { ligar: 'Jogar neste painel', ligada: 'Quem encosta a ficha no painel toca nele e joga, todos na mesma rodada.' },
  bingo: { ligar: 'Jogar neste globo', ligada: 'Quem encosta a ficha no globo toca nele e joga, todos com as mesmas bolas.' },
  pachinko: { ligar: DA_MAQUINA.ligar, ligada: DA_MAQUINA.ligada },
}

/** O resumo da ficha fechada. */
export function useResumoDoCassino(propId: string): string {
  const minigame = useMapStore((s) => desafioDaPeca(s.map, propId)?.minigame)
  return minigame?.jogo === 'cassino' ? nomeDaPeca(minigame) : 'Desligado'
}

export function CassinoDoObjetoFicha({ propId, peca }: { propId: string; peca: PecaDoCassino }) {
  const explicacaoId = useId()
  const desafio = useMapStore((s) => desafioDaPeca(s.map, propId))
  const minigame = desafio?.minigame.jogo === 'cassino' ? desafio.minigame : null
  const ligar = (vale: boolean) => {
    const { addDesafio, removeDesafio, map } = useMapStore.getState()
    if (vale) addDesafio(novaPecaDoCassino(crypto.randomUUID(), propId, peca, nomeNoObjeto(map.props.find(({ id }) => id === propId)?.mobilia, peca)))
    else if (desafio !== undefined) removeDesafio(desafio.id)
  }
  const mudar = (novo: MinigameCassino) => {
    if (desafio !== undefined) useMapStore.getState().updateDesafio(desafio.id, { minigame: novo })
  }
  const { ligar: rotulo, ligada, exemplo } = TEXTOS[peca] ?? DA_MAQUINA
  return (
    <>
      <Toggle label={rotulo} checked={minigame !== null} onChange={ligar} describedBy={explicacaoId} />
      <span className="lb-label" id={explicacaoId}>
        {minigame === null ? 'Desligado, é só um móvel.' : ligada}
      </span>
      {minigame !== null && exemplo === true && <VerETestar jogo="cassino" />}
      {desafio !== undefined && minigame !== null && <PainelDoCassino pinId={desafio.id} minigame={minigame} onChange={mudar} naFicha pecaFixa />}
    </>
  )
}
