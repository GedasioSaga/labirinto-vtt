/**
 * VIGIA DA FEIRA (`stores/bancasDaFeira.ts`): sempre montado na tela do editor, sem desenho. A feira de uma cidade ligou, desligou ou mudou, ou
 * uma cena dela carregou: as bancas entram ou saem. Fica aqui, e não na aba População, porque a feira segue ligada com a aba fechada.
 */
import { useEffect } from 'react'
import { vigiarAsBancas } from '../stores/bancasDaFeira'

export function VigiaDaFeira() {
  useEffect(() => vigiarAsBancas(), [])
  return null
}
