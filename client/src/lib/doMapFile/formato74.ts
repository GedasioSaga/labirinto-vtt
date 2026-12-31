/**
 * O FORMATO 74 DO MAPA (31/12/2026): as regras da casa e o livro da loja (o caixa, a amizade, o fiado e as encomendas). O app de antes leria a
 * loja sem isso e gravaria por cima: a dívida e o sinal pago sumiriam, sem aviso. Com o 74 ele abre só para leitura e avisa. A loja em que
 * ninguém ligou nada disso grava igual ao que era.
 */
import type { MapData } from '../../types/map'
import type { ChaveDaRegra } from '../../types/mapa/loja'

export type MapaDoFormato74 = Pick<MapData, 'pins'>

const REGRAS_NOVAS: readonly ChaveDaRegra[] = ['caixa', 'amizade', 'fiado', 'encomenda', 'pericia', 'disputa', 'leilao']

export const usaCampoDoFormato74 = ({ pins }: MapaDoFormato74): boolean =>
  pins.some(({ vitrine, loja = [] }) => vitrine?.casa !== undefined || vitrine?.livro !== undefined || REGRAS_NOVAS.some((chave) => vitrine?.regras?.[chave] !== undefined) || loja.some(({ faixa }) => faixa !== undefined))
