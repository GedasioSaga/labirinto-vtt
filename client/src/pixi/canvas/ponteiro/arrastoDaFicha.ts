import { useAdventureStore } from '../../../stores/adventureStore'
import { andarDoMestreNaBatalha as andarDoMestre, type BatalhasDoArrasto } from '../../../stores/batalha/arrastoDoMestre'
import { useBatalhaDBTStore } from '../../../stores/batalhaDBTStore'
import { useBatalhaStore } from '../../../stores/batalhaStore'
import { soltarAsFichasDaMao } from '../../../stores/mapa/naMaoDoMestre'
import { useMapStore } from '../../../stores/mapStore'
import { usePatrulhaAndandoStore } from '../../../stores/patrulhaAndandoStore'
import type { MapData } from '../../../types/map'

/**
 * O FIM DO ARRASTO DA FICHA no editor (`PixiCanvas.tsx`, Fase 3 da arrumação):
 * a patrulha que espera o mestre soltar e o caminho que soma na batalha. Saiu
 * do topo do canvas para o pointerdown, o pointerup e o soltar fora usarem a
 * mesma regra.
 */

/** As duas batalhas do mapa da aventura, lidas na hora (a de sempre e a DBT). */
export const BATALHAS_DO_ARRASTO: BatalhasDoArrasto = { batalha: () => useBatalhaStore.getState(), dbt: () => useBatalhaDBTStore.getState() }

/**
 * L7d (m), L7f (c) e L7h (d) do laboratório: o mestre soltou, na batalha (a de sempre ou a DBT), uma ficha da luta; o
 * caminho soma nela (`andarDoMestre` em stores/batalha/arrastoDoMestre.ts). `antes` = o mapa do começo do arrasto.
 */
export function andarDoMestreNaBatalha(antes: MapData, tokenId: string | null): void {
  const depois = useMapStore.getState().map
  andarDoMestre(antes, depois, useAdventureStore.getState().activeSceneId ?? depois.id, tokenId, BATALHAS_DO_ARRASTO)
}

/**
 * PATRULHA ANDANDO: as fichas que o mestre arrasta não dão passo sozinhas até o
 * gesto acabar — o passo da patrulha puxaria a ficha de debaixo do ponteiro.
 * Lista vazia solta todas (fim de qualquer gesto). As telas da mesa voltam a ver o lugar de verdade (`naMaoDoMestre.ts`).
 */
export function segurarNoArrasto(itens: readonly { kind: string; id: string }[]): void {
  soltarAsFichasDaMao()
  usePatrulhaAndandoStore.getState().setArrastadas(new Set(itens.flatMap((item) => (item.kind === 'token' ? [item.id] : []))))
}
