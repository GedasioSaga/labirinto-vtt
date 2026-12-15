/**
 * AS VERSÕES DO TUBULÃO EM PÉ (14/12/2026): o fechado é o desenho do arquivo principal; aqui entram o aberto, com a boca
 * escura e o brilho no fundo, e o que tem escada.
 */
import { montarTubulaoVerticalAberto, montarTubulaoVerticalComEscada } from '../tubulaoVertical'
import type { VersoesDesenhadas } from '.'

export const versoesDoTubulaoVertical: VersoesDesenhadas = {
  aberto: montarTubulaoVerticalAberto,
  comEscada: montarTubulaoVerticalComEscada,
}
