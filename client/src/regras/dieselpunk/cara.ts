/** As paredes e os telhados que se repetem nos lugares do dieselpunk. */
import type { TelhadoPronto } from '../../lib/telhado/telhadoDaSala'
import { COISAS_DO_TERRACO } from '../../types/mapa/telhados'
import type { SalaDaPlanta } from '../lugares/planta'

type Cara = Pick<SalaDaPlanta, 'parede' | 'espessura' | 'pintada' | 'vestir'>

const CHUMBO = '#56595e'
const ZINCO = '#848a8e'
const FERRUGEM = '#7a5242'
const AZINHAVRE = '#5c716b'

const telhado = (forma: TelhadoPronto['telhado'], cor: string): TelhadoPronto => ({ telhado: forma, modelo: 'metal', cor, chamine: false })

/** O galpão: os dentes de serra com vidro para o norte. */
export const GALPAO: Cara = { parede: 'tijolo-com-fuligem', espessura: 18, pintada: true, vestir: telhado({ forma: 'dentesDeSerra' }, CHUMBO) }
/** A sala das máquinas: o berço de chapa com claraboias. */
export const SALA_DAS_MAQUINAS: Cara = { parede: 'concreto-rebitado', espessura: 20, pintada: true, vestir: telhado({ forma: 'berco', claraboias: 3 }, ZINCO) }
/** A casa baixa encostada no galpão. */
export const ANEXO: Cara = { parede: 'tijolo-com-fuligem', espessura: 18, pintada: true, vestir: telhado({ forma: 'umaAgua', calha: true }, FERRUGEM) }
export const CASA_DE_ACO: Cara = { parede: 'aco-rebitado', espessura: 16, pintada: true, vestir: telhado({ forma: 'duasAguas', claraboias: 1 }, CHUMBO) }
/** A laje do arranha-céu e do bunker, sem nada em cima. */
const LAJE: TelhadoPronto = telhado({ forma: 'terraco', semNoTerraco: [...COISAS_DO_TERRACO] }, CHUMBO)
export const DECO: Cara = { parede: 'fachada-deco', espessura: 20, pintada: true, vestir: LAJE }
/** A coroa do arranha-céu, vista da rua: a mansarda de cobre azinhavrado sobre o corpo da frente. */
export const COROA: Cara = { ...DECO, vestir: telhado({ forma: 'mansarda', lucarnas: 4 }, AZINHAVRE) }
export const CASAMATA: Cara = { parede: 'concreto-rebitado', espessura: 26, pintada: true, vestir: LAJE }
export const SUBSOLO: Cara = { parede: 'concreto-rebitado', espessura: 18, pintada: true, vestir: LAJE }
export const VIDRO = { material: 'vidro-aramado', espessura: 10, vazado: true } as const // as const: o material é um id do catálogo
