/**
 * AS VERSÕES DO TANQUE DE VIDRO (14/12/2026): a com líquido é o desenho do arquivo principal; aqui entram a com o vulto e
 * a quebrada. Cada uma tem a sua construção, e não só outra cor.
 */
import { montarTanqueComVulto, montarTanqueQuebrado } from '../tanqueDeVidro'
import type { VersoesDesenhadas } from '.'

export const versoesDoTanqueDeVidro: VersoesDesenhadas = {
  vulto: montarTanqueComVulto,
  quebrado: montarTanqueQuebrado,
}
