import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import type { TipoDeCasa } from './programa'

/*
 * AS CASAS QUE O DONO JÁ APROVOU (24/12/2026: "Isso ta muito bom", "gostei"). Ele viu as seis opções de cada uma destas
 * duas casas, e elas são a barra das outras. As regras que vieram depois (os itens 12 e 13 do conselho dos cômodos: a sala
 * de 1,5 vez o quarto, a biblioteca menor que a sala, as camas paralelas...) valem em todas as casas menos nestas: a
 * planta e os móveis delas saem como ele viu. Só tipos importados.
 */

interface CasaAprovada {
  readonly tipo: TipoDeCasa
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly largura: number
  readonly altura: number
}

const APROVADAS: readonly CasaAprovada[] = [
  { tipo: 'familia', epoca: 'medieval', padrao: 'medio', largura: 24, altura: 14 },
  { tipo: 'familia', epoca: 'medieval', padrao: 'rico', largura: 28, altura: 16 },
]

/** A largura e a altura do retângulo que estas casas da grade ocupam. */
export function medidaDasCasas(casas: readonly number[], colunas: number): readonly [largura: number, altura: number] {
  let [c1, c2, l1, l2] = [Number.POSITIVE_INFINITY, -1, Number.POSITIVE_INFINITY, -1]
  for (const i of casas) {
    const [c, l] = [i % colunas, Math.floor(i / colunas)]
    c1 = Math.min(c1, c)
    c2 = Math.max(c2, c)
    l1 = Math.min(l1, l)
    l2 = Math.max(l2, l)
  }
  return [c2 - c1 + 1, l2 - l1 + 1]
}

/** Esta casa é uma das aprovadas: as regras de depois não a tocam. */
export function aprovadaPeloDono(casa: Pick<CasaAprovada, 'epoca' | 'padrao'> & { readonly tipo: string }, [largura, altura]: readonly [number, number]): boolean {
  return APROVADAS.some((a) => a.tipo === casa.tipo && a.epoca === casa.epoca && a.padrao === casa.padrao && a.largura === largura && a.altura === altura)
}
