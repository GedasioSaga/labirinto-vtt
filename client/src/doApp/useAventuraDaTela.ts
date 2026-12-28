import { startTransition, useEffect, useState } from 'react'
import { shallow } from 'zustand/shallow'
import type { Adventure } from '../lib/adventure'
import { useAdventureStore } from '../stores/adventureStore'

/**
 * A AVENTURA QUE A TELA DO EDITOR LÊ (28/12/2026): a mesma da store, mas a mudança que é só da POPULAÇÃO (ligar a Feira, a
 * força dela, o nome de uma zona) entra como transição do React, repartida entre os quadros. Quem mostra a população, a aba
 * dela e a ficha Gente, assina a store e muda na hora; o resto do editor não tem nada a mostrar dela, e refazê-lo inteiro
 * no clique prendia a tela por mais de 200 ms com 300 pessoas na cena.
 *
 * Tudo o mais (cena, agenda, estados) entra na hora e junto com a cena aberta, pela assinatura do zustand, como antes.
 */
interface NaTela {
  /** A da store quando algo fora da população mudou pela última vez: `agora` só vale enquanto for ela. */
  readonly firme: Adventure | null
  readonly agora: Adventure | null
}

function mesmaForaAPopulacao(a: Adventure | null, b: Adventure | null): boolean {
  if (a === null || b === null || a === b) return a === b
  return shallow({ ...a, populacao: undefined }, { ...b, populacao: undefined })
}

let firme: Adventure | null = null

/** A MESMA aventura enquanto só a população muda: assim a assinatura do zustand não refaz a tela por ela. */
function aventuraFirme({ adventure }: { readonly adventure: Adventure | null }): Adventure | null {
  if (!mesmaForaAPopulacao(firme, adventure)) firme = adventure
  return firme
}

function lerDaStore(): NaTela {
  const { adventure } = useAdventureStore.getState()
  return { firme: aventuraFirme({ adventure }), agora: adventure }
}

export function useAventuraDaTela(): Adventure | null {
  const daStore = useAdventureStore(aventuraFirme)
  const [naTela, setNaTela] = useState(lerDaStore)
  useEffect(() => {
    const seguir = (): void => {
      const nova = lerDaStore()
      setNaTela((antes) => (antes.firme === nova.firme && antes.agora === nova.agora ? antes : nova))
    }
    seguir()
    return useAdventureStore.subscribe(({ adventure }, { adventure: antes }) => {
      if (adventure !== antes && mesmaForaAPopulacao(adventure, antes)) startTransition(seguir)
    })
  }, [])
  return naTela.firme === daStore ? naTela.agora : daStore
}
