import { useId } from 'react'
import type { Token } from '../../types/map'
import { useMapStore } from '../../stores/mapStore'
import { DICA_COM_VIDA, DICA_SEM_VIDA, PASSAR_PARA_O_DIA, TIRAR_DO_DIA } from './rotulosDaVida'

export interface DiaDaFichaControlsProps {
  token: Token
}

/**
 * O DIA DELE, na ficha do NPC (rotina de NPC, R2.1): "Passar para o dia dele" tira a ficha da rotina e da ronda de hoje
 * e a põe no relógio da vida; "Tirar do dia dele" devolve. Cada clique é um passo do Ctrl+Z (`stores/mapa/fatiaDaVida.ts`).
 */
export function DiaDaFichaControls({ token }: DiaDaFichaControlsProps) {
  const dicaId = useId()
  const comVida = token.vida !== undefined
  return (
    <div className="lb-dia-da-ficha">
      <p id={dicaId} className="lb-field__hint">
        {comVida ? DICA_COM_VIDA : DICA_SEM_VIDA}
      </p>
      {comVida ? (
        <button type="button" className="lb-btn lb-btn--ghost lb-btn--block" aria-describedby={dicaId} onClick={() => useMapStore.getState().tirarDoDiaDele(token.id)}>
          {TIRAR_DO_DIA}
        </button>
      ) : (
        <button type="button" className="lb-btn lb-btn--primary lb-btn--block" aria-describedby={dicaId} onClick={() => useMapStore.getState().passarParaODiaDele(token.id)}>
          {PASSAR_PARA_O_DIA}
        </button>
      )}
    </div>
  )
}
