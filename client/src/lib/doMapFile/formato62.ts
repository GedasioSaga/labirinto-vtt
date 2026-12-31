/**
 * O FORMATO 62 DO MAPA (30/12/2026): a vitrine da loja (o lugar, as prateleiras, as regras), o que cada mercadoria ganhou nela e a loja com
 * mais de 30 mercadorias. O app de antes leria a loja sem isso, cortaria a lista em 30 e gravaria por cima, sem aviso. Com o 62 ele abre só
 * para leitura e avisa. A loja de antes, que ninguém mexeu na tela nova, grava igual ao que era.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato62 = Pick<MapData, 'pins'>

/** Quantas mercadorias o app de antes sabia guardar. */
const MERCADORIAS_DE_ANTES = 30

export const usaCampoDoFormato62 = ({ pins }: MapaDoFormato62): boolean =>
  pins.some(({ vitrine, loja = [] }) =>
    vitrine !== undefined || loja.length > MERCADORIAS_DE_ANTES || loja.some(({ prateleira, destaque, expor, novidade, defeito, comum }) => [prateleira, destaque, expor, novidade, defeito, comum].some((campo) => campo !== undefined)))
