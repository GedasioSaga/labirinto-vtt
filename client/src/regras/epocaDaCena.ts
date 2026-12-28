import type { MapData } from '../types/map'
import { EPOCAS, type Epoca } from '../types/mapa/epoca'

/*
 * A ÉPOCA DA CENA (`MapData.epoca`, 28/12/2026). Pura. Ela só diz por onde começar (o filtro do painel Objeto, a época do
 * Interior) e o jeito do que se vê (a roupa da gente, a fachada do prédio): nada fica proibido.
 */

/** O valor lido de fora: uma época de verdade, ou `undefined` (ausente ou torta = a cena sem escolha). */
export const lerEpoca = (valor: unknown): Epoca | undefined => EPOCAS.find((epoca) => epoca === valor)

/**
 * Onde vale a época que o mestre escolheu num painel: esta cena, com esta época. Trocou qualquer das duas, a chave muda e o
 * painel volta à da cena, em vez de ficar preso na de antes.
 */
export const chaveDaEpoca = ({ id, epoca }: Pick<MapData, 'id' | 'epoca'>): string => `${id}|${epoca ?? ''}`
