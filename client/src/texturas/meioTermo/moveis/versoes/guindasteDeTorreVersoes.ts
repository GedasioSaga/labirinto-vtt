/**
 * AS VERSÕES DO GUINDASTE DE TORRE (14/12/2026). A primeira, com o caixote pendurado, é a do próprio
 * `guindasteDeTorre.ts`; `vazio` é o mesmo guindaste parado, com o gancho solto na ponta do cabo.
 */
import { montarGuindasteDeTorreVazio } from '../guindasteDeTorre'
import type { VersoesDesenhadas } from '.'

export const versoesDoGuindasteDeTorre: VersoesDesenhadas = {
  vazio: montarGuindasteDeTorreVazio,
}
