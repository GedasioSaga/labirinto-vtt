/**
 * O TELHADO NA TUPLA DO MAPA (`CasaLeve`): de que número saem a forma e a cor dele, e de volta. A forma e a cor de hoje continuam com o
 * número de hoje; a que ele escolheu à mão ganha um número acima de todos, que guarda o valor inteiro (a medida livre é igual:
 * `medidaDoModelo`, em `regras/cidade/modelos.ts`). Assim a tupla, o arquivo e o que a mesa recebe não mudam de forma. Puro.
 */
import { lerPintura, PALETAS, TONS, telhaDaTinta, tintaDaCasa } from '../cidade/modelos'
import { PALETAS_DO_IMPERIO } from '../cidade/imperio/estilos'
import type { PaletaDoBairro } from '../../types/mapa/cidade'
import type { FormaDoTelhado, MaterialDoTelhado, Telhado } from './tipos'

/** Em `MARCAS`, junto das que `regras/cidade/modelos.ts` já usa: ele mexeu na casa; ele a trancou. */
export const MARCA_DA_MAO = 4
export const MARCA_TRANCADA = 8

/** As três de `lerPintura`, no lugar delas, e as que só o Construtor tem. Número guardado em arquivo: forma nova entra no fim. */
const DE_HOJE: readonly FormaDoTelhado[] = ['quatro', 'duas', 'meia']
const SO_DAQUI: readonly FormaDoTelhado[] = ['curvo', 'terraco', 'patio', 'cubo', 'cupula', 'cone', 'abobada', 'laje']
const [POR_FORMA, POR_ANDAR] = [24, 384]
export type TelhadoDaPintura = Pick<Telhado, 'forma' | 'atraves' | 'chamine' | 'mansarda'>
/** `andares` zero = quem desenha decide, como nas casas de hoje. */
export function pinturaDoTelhado({ forma, atraves, chamine, mansarda }: TelhadoDaPintura, andares = 0): number {
  const daqui = SO_DAQUI.indexOf(forma) + 1
  return (daqui > 0 ? 0 : DE_HOJE.indexOf(forma)) + (atraves ? 3 : 0) + (chamine ? 6 : 0) + (mansarda ? 12 : 0) + daqui * POR_FORMA + andares * POR_ANDAR
}
export function telhadoDaPintura(pintura: number): TelhadoDaPintura & { readonly andares: number } {
  const { aguas, atraves, chamine, mansarda } = lerPintura(pintura)
  const daqui = Math.floor(pintura / POR_FORMA) % (POR_ANDAR / POR_FORMA)
  return { forma: daqui > 0 ? SO_DAQUI[daqui - 1] : DE_HOJE[aguas], atraves, chamine, mansarda, andares: Math.floor(pintura / POR_ANDAR) }
}

/** Número guardado em arquivo: material novo entra no fim. */
const MATERIAIS: readonly MaterialDoTelhado[] = ['telhas', 'ardosia', 'tabuinhas', 'palha', 'curva', 'terraco', 'cal', 'laje']
const COR_LIVRE = 0x1000000
export const ehCorLivre = (cor: number): boolean => cor >= COR_LIVRE
type Tinta = Pick<Telhado, 'cor' | 'material'>
export function corDoTelhado({ cor, material }: Tinta, paleta: PaletaDoBairro): number {
  const tons = [...PALETAS, ...PALETAS_DO_IMPERIO].find((p) => p.id === paleta)?.tons.slice(0, TONS) ?? []
  const daPaleta = tons.findIndex(([telha, tom]) => telha === material && tom === cor)
  return daPaleta >= 0 ? daPaleta : (MATERIAIS.indexOf(material) + 1) * COR_LIVRE + Number.parseInt(cor.slice(1), 16)
}
export function telhadoDaCor(cor: number, paleta: PaletaDoBairro): Tinta {
  if (ehCorLivre(cor)) return { material: MATERIAIS[Math.floor(cor / COR_LIVRE) - 1], cor: `#${(cor % COR_LIVRE).toString(16).padStart(6, '0')}` }
  const [material, tom] = telhaDaTinta(tintaDaCasa(paleta, cor))
  return { material, cor: tom }
}
