/**
 * AS VERSÕES DO TAMBOR QUÍMICO (14/12/2026): o Fechado é o desenho do arquivo principal; aqui entram o aberto e o tombado.
 * Cada um tem a sua construção, e não só outra cor.
 */
import { montarTamborAberto, montarTamborTombado } from '../tamborQuimico'
import type { VersoesDesenhadas } from '.'

export const versoesDoTamborQuimico: VersoesDesenhadas = {
  aberto: montarTamborAberto,
  tombado: montarTamborTombado,
}
