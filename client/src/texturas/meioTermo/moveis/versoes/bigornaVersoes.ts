/**
 * As versões da BIGORNA (29/12/2026, a mina do dono). A 1ª, a DE FORJA, é o desenho do próprio tipo (`montarBigorna`), em cima do
 * toco; aqui fica a DE CAMPO, do mesmo arquivo para o ferro ser o mesmo: em duas travessas no chão, com o martelo na mesa.
 */
import type { VersoesDesenhadas } from '.'
import { montarBigornaDeCampo } from '../bigorna'

export const versoesDaBigorna: VersoesDesenhadas = {
  deCampo: montarBigornaDeCampo,
}
