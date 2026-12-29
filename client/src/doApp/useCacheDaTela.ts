import { startTransition, useEffect, useState } from 'react'
import { useAdventureStore } from '../stores/adventureStore'
import type { AdventureState } from '../stores/aventura/estado'
import { mudancaDeFundo } from '../stores/mudancaDeFundo'

/**
 * AS OUTRAS CENAS QUE A TELA DO EDITOR LÊ (B32, 29/12/2026): o mesmo `cache` da store, mas a mudança de fundo (o tique da
 * vida, da ronda ou da rotina noutra cena, e o passo da jogadora que está lá) entra como transição do React, repartida
 * entre os quadros. Com duas cenas vivas, cada tique da que não está aberta refazia o editor inteiro num bloco só.
 *
 * Tudo o mais (trocar de cena, abrir, apagar) entra na hora e junto com a cena aberta, pela assinatura do zustand.
 */
type CacheDasCenas = AdventureState['cache']

interface NaTela {
  /** O da store quando ele mudou pela última vez por um gesto: `agora` só vale enquanto for ele. */
  readonly firme: CacheDasCenas
  readonly agora: CacheDasCenas
}

let firme: CacheDasCenas = useAdventureStore.getState().cache

// Assina antes de qualquer tela: quando o zustand lê `cacheFirme`, a mudança de agora já foi classificada.
useAdventureStore.subscribe(({ cache }, { cache: antes }) => {
  if (cache !== antes && !mudancaDeFundo()) firme = cache
})

const cacheFirme = (): CacheDasCenas => firme
const lerDaStore = (): NaTela => ({ firme, agora: useAdventureStore.getState().cache })

export function useCacheDaTela(): CacheDasCenas {
  const daStore = useAdventureStore(cacheFirme)
  const [naTela, setNaTela] = useState(lerDaStore)
  useEffect(() => {
    const seguir = (): void => {
      const nova = lerDaStore()
      setNaTela((antes) => (antes.firme === nova.firme && antes.agora === nova.agora ? antes : nova))
    }
    seguir()
    return useAdventureStore.subscribe(({ cache }, { cache: antes }) => {
      if (cache !== antes && mudancaDeFundo()) startTransition(seguir)
    })
  }, [])
  return naTela.firme === daStore ? naTela.agora : daStore
}
