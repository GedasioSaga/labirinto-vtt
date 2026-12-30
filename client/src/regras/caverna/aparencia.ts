/** As seis rochas e a aparência com que a caverna nasce. As cores delas moram em `texturas/caverna/cores.ts`. */
import type { AparenciaDaCaverna, RochaDaCaverna } from '../../types/mapa/caverna'

export const ROCHAS_DA_CAVERNA: readonly { readonly id: RochaDaCaverna; readonly nome: string }[] = [
  { id: 'cinza', nome: 'Cinza' },
  { id: 'parda', nome: 'Parda' },
  { id: 'vulcanica', nome: 'Vulcânica' },
  { id: 'gelo', nome: 'Gelo' },
  { id: 'arenito', nome: 'Arenito' },
  { id: 'cristal', nome: 'Cristal' },
]

/** Como a caverna NOVA nasce: já meio escura. A gravada sem `escuro` fica clara, como estava. */
export const APARENCIA_PADRAO: AparenciaDaCaverna = { rocha: 'cinza', enrugada: 0.65, pedras: 0.55, plantas: 0.45, umidade: 0.3, escuro: 0.45 }

/** O escuro de quem não escolheu cor: um azul fundo, e não preto, para a pedra não sumir. */
export const COR_DO_ESCURO = '#141a28'
