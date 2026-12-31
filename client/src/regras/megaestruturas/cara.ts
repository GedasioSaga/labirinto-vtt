/** O MATERIAL DE UMA MEGAESTRUTURA vira parede, chão, telhado e a versão das peças que existem em mais de um. Nada de material novo: tudo do catálogo. Puro. */
import type { TelhadoPronto } from '../../lib/telhado/telhadoDaSala'
import type { MaterialDaParede } from '../../types/map'
import type { MaterialDaMega } from '../../types/mapa/megaestruturas'
import { COISAS_DO_TERRACO, type TelhadoDaSala } from '../../types/mapa/telhados'
import type { MuroDaPlanta, SalaDaPlanta } from '../lugares/planta'

export type Cara = Pick<SalaDaPlanta, 'parede' | 'espessura' | 'pintada' | 'vestir'>

interface MaterialPronto {
  readonly parede: MaterialDaParede
  /** O peitoril dos terraços: barra o passo e deixa ver por cima. */
  readonly peitoril: MaterialDaParede
  /** O chão dos salões, o das pontes e varandas, e o dos quartos de comando. */
  readonly chao: string
  readonly deFora: string
  readonly deGala: string
  /** A praça e as ruas em volta. */
  readonly rua: string
  readonly terreno: string
  /** A cor do telhado alto e a do baixo. */
  readonly alto: string
  readonly baixo: string
  readonly chamine: 'aco' | 'tijolo' | 'deLatao'
}

const MATERIAIS: Readonly<Record<MaterialDaMega, MaterialPronto>> = {
  pedra: { parede: 'pedra-de-fortaleza', peitoril: 'pedra-com-ameias-brancas', chao: 'lajeado-miudo-ardosia', deFora: 'laje-de-base', deGala: 'marmore', rua: 'paralelepipedo', terreno: 'terra-batida-escura', alto: '#5a6273', baixo: '#6f6a66', chamine: 'tijolo' },
  ferro: { parede: 'aco-rebitado', peitoril: 'aco-rebitado', chao: 'chapa-xadrez', deFora: 'ferro-rebitado', deGala: 'ladrilho-de-fabrica', rua: 'paralelepipedo', terreno: 'terra-batida-escura', alto: '#6b4a3c', baixo: '#56595e', chamine: 'aco' },
  latao: { parede: 'chapa-de-latao', peitoril: 'chapa-de-latao', chao: 'piso-de-latao', deFora: 'ferro-rebitado-latao', deGala: 'mosaico-de-engrenagem', rua: 'calcada-em-leque', terreno: 'terra-batida', alto: '#4f7a70', baixo: '#8a7042', chamine: 'deLatao' },
}
export const daMateria = (material: MaterialDaMega): MaterialPronto => MATERIAIS[material]

export const telhadoDeChapa = (telhado: TelhadoDaSala, cor: string): TelhadoPronto => ({ telhado, modelo: 'metal', cor, chamine: false })
/** O teto liso de quem tem andar em cima. */
export const LAJE_LISA: TelhadoDaSala = { forma: 'terraco', semNoTerraco: [...COISAS_DO_TERRACO] }

/** A parede grossa do colosso, em px de uma casa de 50. */
const GROSSA = 26
export const paredeGrossa = (material: MaterialDaMega, telhado: TelhadoDaSala, cor?: string): Cara => ({ parede: daMateria(material).parede, espessura: GROSSA, pintada: true, vestir: telhadoDeChapa(telhado, cor ?? daMateria(material).baixo) })
export const paredeDeDentro = (material: MaterialDaMega, telhado: TelhadoDaSala = LAJE_LISA, cor?: string): Cara => ({ ...paredeGrossa(material, telhado, cor), espessura: 16 })
export const peitoril = (material: MaterialDaMega): Omit<MuroDaPlanta, 'de' | 'ate'> => ({ material: daMateria(material).peitoril, espessura: 9, vazado: true, pintado: true })
