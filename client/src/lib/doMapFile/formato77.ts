/**
 * O FORMATO 77 DO MAPA (31/12/2026): a animação de lugar no pino (`Pin.cenario.lugar`), com as escolhas dela. O app de antes leria o pino sem
 * elas e gravaria por cima, sem aviso. Com o 77 ele abre só para leitura e avisa. Mapa sem nenhuma grava igual ao que era.
 */
import type { MapData } from '../../types/map'

export const usaCampoDoFormato77 = ({ pins }: Pick<MapData, 'pins'>): boolean => pins.some(({ cenario }) => cenario?.lugar !== undefined)
