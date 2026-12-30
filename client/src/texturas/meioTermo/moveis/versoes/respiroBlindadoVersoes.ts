/**
 * AS VERSÕES DO RESPIRO BLINDADO (14/12/2026). A primeira, o anel com as barras cruzadas, é a do próprio
 * `respiroBlindado.ts`; `persiana` é a caixa de lâminas inclinadas, e `soltandoGas` a mesma caixa com a baforada roxa
 * subindo e a borra escorrendo embaixo.
 */
import { montarRespiroBlindadoPersiana, montarRespiroBlindadoSoltandoGas } from '../respiroBlindado'
import { soOsDesenhos, VERSOES_NOVAS_DE_ANTES } from '../vapor/indice'
import type { VersoesDesenhadas } from '.'

export const versoesDoRespiroBlindado: VersoesDesenhadas = {
  persiana: montarRespiroBlindadoPersiana,
  soltandoGas: montarRespiroBlindadoSoltandoGas,
  ...soOsDesenhos(VERSOES_NOVAS_DE_ANTES.respiroBlindado),
}
