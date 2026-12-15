/**
 * AS VERSÕES DO GUARDA-CORPO DE AÇO (14/12/2026). A primeira, o lance reto, é a do próprio `guardaCorpoDeAco.ts`; estas
 * duas saem dos mesmos tubos: `canto` (dois lances em L) e `quebrado` (o tubo de cima torcido para fora e um montante
 * faltando).
 */
import { montarGuardaCorpoDeAcoCanto, montarGuardaCorpoDeAcoQuebrado } from '../guardaCorpoDeAco'
import type { VersoesDesenhadas } from '.'

export const versoesDoGuardaCorpoDeAco: VersoesDesenhadas = {
  canto: montarGuardaCorpoDeAcoCanto,
  quebrado: montarGuardaCorpoDeAcoQuebrado,
}
