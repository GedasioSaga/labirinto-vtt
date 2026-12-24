import type { RefObject } from 'react'
import { PERIODO_NA_FRASE } from '../../lib/periodo'
import { useMapStore } from '../../stores/mapStore'
import type { Periodo } from '../../types/map'
import { ControleParado } from './ControleParado'

/** O mesmo nome nos três lugares que soltam a cena: o sol da barra, o Período do Grupo e a janela "Sol e sombra". */
export const SEGUIR_O_PERIODO = 'Seguir o Período'

export const soltarACena = (): void => useMapStore.getState().setPeriodoFixo(undefined)

export interface CenaPresaNoPeriodoProps {
  /** O período em que a cena está presa (`MapData.periodoFixo`). */
  preso: Periodo
  externa: boolean
  controle: RefObject<HTMLElement | null>
}

/**
 * A CENA PRESA num período: escolher Dia, Tarde ou Noite no sol da barra a prende, e o Período do Grupo deixa de mexer
 * nela. A interior não segue o Grupo nem solta: volta ao dia (`periodoDaCena`), e o aviso diz.
 */
export function CenaPresaNoPeriodo({ preso, externa, controle }: CenaPresaNoPeriodoProps) {
  const presa = `Esta cena está presa: fica sempre ${PERIODO_NA_FRASE[preso]}`
  return (
    <ControleParado botao={SEGUIR_O_PERIODO} aoResolver={soltarACena} controle={controle}>
      {externa ? `${presa} e não segue o Período do Grupo.` : `${presa}. É interior: solta, volta a ficar de dia.`}
    </ControleParado>
  )
}
