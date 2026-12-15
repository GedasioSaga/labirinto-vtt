/**
 * AS VERSÕES DO FEIXE DE CANOS (14/12/2026). A primeira, o feixe reto, é a do próprio `feixeDeCanos.ts`; estas duas saem
 * dos mesmos cinco canos: `cotovelo` (dobra 90 graus na última casa e sai por baixo, cada cano com o raio dele) e
 * `descendo` (os canos mergulham num ralo de borda chanfrada).
 */
import { montarFeixeDeCanosCotovelo, montarFeixeDeCanosDescendo } from '../feixeDeCanos'
import type { VersoesDesenhadas } from '.'

export const versoesDoFeixeDeCanos: VersoesDesenhadas = {
  cotovelo: montarFeixeDeCanosCotovelo,
  descendo: montarFeixeDeCanosDescendo,
}
