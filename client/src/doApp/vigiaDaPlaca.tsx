/** VIGIA DA PLACA DE PRESSÃO (29/12/2026): sempre montado na tela do editor, sem desenho. O que ele faz mora em `placaNoApp.ts`. */
import { useEffect } from 'react'
import { vigiarAsPlacas } from './placaNoApp'

export function VigiaDaPlaca() {
  useEffect(vigiarAsPlacas, [])
  return null
}
