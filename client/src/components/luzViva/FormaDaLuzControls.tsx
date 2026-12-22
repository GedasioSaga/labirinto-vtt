import type { Light } from '../../types/map'

export interface FormaDaLuzControlsProps {
  forma: Light['forma']
  /** `arrastando`: veio de um deslizante (o arrasto inteiro é um Ctrl+Z). */
  onChange: (forma: Light['forma'], arrastando: boolean) => void
}

/** Raio claro, cone, abertura e giro da luz escolhida (22/12/2026, item 11). VAZIO até a frente A2 encher. */
export function FormaDaLuzControls(_props: FormaDaLuzControlsProps) {
  return null
}
