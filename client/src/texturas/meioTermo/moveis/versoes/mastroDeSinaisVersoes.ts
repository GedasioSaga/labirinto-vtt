/** As versões do mastro de sinais além da primeira, `comMirante` (`../mastroDeSinais.ts`). */
import type { MontarMovel } from '../contexto'
import { montarMastro } from '../mastroDeSinais'

const comBandeiras: MontarMovel = (c, cena) => montarMastro(c, cena, true)

export const versoesDoMastroDeSinais: Readonly<Record<string, MontarMovel>> = { comBandeiras }
