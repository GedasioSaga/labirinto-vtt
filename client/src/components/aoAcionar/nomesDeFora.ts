/**
 * OS NOMES QUE MORAM FORA DO MAPA, para as frases da automação (fatia d2): os estados da aventura e os relógios da
 * mesa (`useCronometroStore`), pelo nome que o mestre deu. Antes da d2 a frase dizia só "o relógio".
 */
import { useMemo } from 'react'
import type { EstadoDoMundo } from '../../lib/estadoDoMundo'
import type { NomesDeFora } from '../../regras/automacao/nomes'
import { useAdventureStore } from '../../stores/adventureStore'
import { useCronometroStore } from '../../stores/cronometroStore'

const SEM_ESTADOS: readonly EstadoDoMundo[] = []

export interface NomesDaFicha extends NomesDeFora {
  estados: readonly EstadoDoMundo[]
  relogios: readonly { id: string; nome: string }[]
}

export function useNomesDeFora(): NomesDaFicha {
  const estados = useAdventureStore((s) => s.adventure?.estados) ?? SEM_ESTADOS
  const lista = useCronometroStore((s) => s.lista)
  return useMemo(() => ({ estados, relogios: lista.map((c) => ({ id: c.id, nome: c.rotulo })) }), [estados, lista])
}
