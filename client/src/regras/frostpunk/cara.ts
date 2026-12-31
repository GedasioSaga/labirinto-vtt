/** As paredes e os telhados que se repetem nos lugares do frostpunk. A neve de cada telhado quem põe é a obra (`obra.ts`). */
import type { TelhadoPronto } from '../../lib/telhado/telhadoDaSala'
import { COISAS_DO_TERRACO } from '../../types/mapa/telhados'
import type { SalaDaPlanta } from '../lugares/planta'

export type Cara = Pick<SalaDaPlanta, 'parede' | 'espessura' | 'pintada'> & { readonly vestir: TelhadoPronto }

const ZINCO_ESCURO = '#5c6067'
const FERRUGEM = '#6d4f45'
const CHAPA_FRIA = '#6f7982'
const VIDRO_FOSCO = '#8fa6ad'

const telhado = (forma: TelhadoPronto['telhado'], cor: string, chamine = false): TelhadoPronto => ({ telhado: forma, modelo: 'metal', cor, chamine })

/** A casa de lata do anel, com a chaminé do fogareiro. */
export const LATA: Cara = { parede: 'ferro-com-gelo', espessura: 14, pintada: true, vestir: telhado({ forma: 'duasAguas' }, ZINCO_ESCURO, true) }
export const LATA_ENFERRUJADA: Cara = { ...LATA, vestir: telhado({ forma: 'umaAgua' }, FERRUGEM, true) }
export const BARRACAO: Cara = { parede: 'madeira-com-neve', espessura: 14, pintada: true, vestir: telhado({ forma: 'duasAguas' }, FERRUGEM, true) }
/** O salão de máquinas: o tijolo com gelo e o berço de chapa com claraboias. */
export const SALAO: Cara = { parede: 'tijolo-congelado', espessura: 20, pintada: true, vestir: telhado({ forma: 'berco', claraboias: 4 }, CHAPA_FRIA) }
export const ANEXO: Cara = { parede: 'tijolo-congelado', espessura: 18, pintada: true, vestir: telhado({ forma: 'umaAgua', calha: true }, ZINCO_ESCURO) }
export const ESTUFA: Cara = { parede: 'vidro-embacado', espessura: 12, pintada: true, vestir: telhado({ forma: 'berco', claraboias: 4 }, VIDRO_FOSCO) }
export const GUARITA: Cara = { parede: 'ferro-com-gelo', espessura: 18, pintada: true, vestir: telhado({ forma: 'terraco', semNoTerraco: [...COISAS_DO_TERRACO] }, ZINCO_ESCURO) }
export const GALERIA: Cara = { parede: 'pedra-da-caverna-gelo', espessura: 26, vestir: telhado({ forma: 'terraco', semNoTerraco: [...COISAS_DO_TERRACO] }, ZINCO_ESCURO) }
/** A muralha de gelo que atravessa o portão da cidade, a mais grossa que uma parede pode ser. */
export const MURALHA = { material: 'muralha-de-gelo', espessura: 48 } as const // as const: o material é um id do catálogo
export const VIDRO = { material: 'vidro-embacado', espessura: 10, vazado: true } as const // as const: o material é um id do catálogo
