import type { ReactNode, RefObject } from 'react'
import { furtividadeLigada } from '../../lib/vida/cenaFurtiva'
import { useMapStore } from '../../stores/mapStore'
import { furtividadeCompleta } from '../../types/mapa/furtividade'
import { ControleParado } from '../controleParado/ControleParado'
import { LIGAR_A_FURTIVIDADE } from './rotulosDaFurtividade'

/** Os ajustes que a cena já tinha ficam: só a chave muda, com Ctrl+Z, como em Cena › Furtividade. */
function ligarAFurtividade(): void {
  const { map, setFurtividadeDaCena } = useMapStore.getState()
  setFurtividadeDaCena({ ...furtividadeCompleta(map.vidaDaCena?.furtividade), ligada: true })
}

/**
 * O CONTROLE QUE SÓ VALE COM A FURTIVIDADE da cena (24/12/2026): o motivo e a chave, enquanto ela está desligada. Sem ela
 * o guarda que flagra alguém só avisa o mestre (`guardasNaCena`), qualquer que seja a escolha da ficha.
 */
export function PrecisaDaFurtividade({ children, controle }: { children: ReactNode; controle: RefObject<HTMLElement | null> }) {
  const ligada = useMapStore((s) => furtividadeLigada(s.map))
  if (ligada) return null
  return (
    <ControleParado botao={LIGAR_A_FURTIVIDADE} aoResolver={ligarAFurtividade} controle={controle}>
      {children}
    </ControleParado>
  )
}
