/**
 * O NOME DE CADA MORADOR DA CENA na aba População: a pessoa do censo, a mesma que o "Falo com aquele ali" vai mostrar. Uma conta só para
 * "Quem atende", a equipe, a fila e o aviso de quem não chega à cama. Só do mestre.
 */
import { useMemo } from 'react'
import type { Morador } from '../../regras/moradia/quemMoraOnde'
import { censoDasCasas, pessoaDaCasa } from '../../regras/populacao/quemE'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { cenaAbertaDaVida } from '../../stores/vidaStore'
import { nomeDoMorador } from './rotulosDaMoradia'

/** Quem não está mais numa casa da cena vira "Morador 3". */
export function useNomesDaCena(): (morador: Morador) => string {
  const map = useMapStore((s) => s.map)
  const populacao = useAdventureStore((s) => s.adventure?.populacao)
  const sceneId = cenaAbertaDaVida()
  const censo = useMemo(() => censoDasCasas(map, sceneId, populacao), [map, sceneId, populacao])
  return (morador) => pessoaDaCasa(censo, morador)?.nome ?? nomeDoMorador(morador)
}
