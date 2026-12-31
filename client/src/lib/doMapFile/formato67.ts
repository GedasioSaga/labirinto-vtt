/**
 * O FORMATO 67 DO MAPA (31/12/2026): o pino de intenção (a cara, as frases e o andamento), as camadas dos pinos e os caminhos de pistas. O app de
 * antes leria o mapa sem isso, mostraria o pino escondido a todo mundo e gravaria por cima, sem aviso. Com o 67 ele abre só para leitura e avisa.
 * Mapa que ainda não tem pino novo grava igual ao que era.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato67 = Pick<MapData, 'pins' | 'pinosDoMapa' | 'trilhasDePinos'>

export const usaCampoDoFormato67 = ({ pins, pinosDoMapa, trilhasDePinos }: MapaDoFormato67): boolean =>
  pinosDoMapa !== undefined || trilhasDePinos !== undefined || pins.some(({ estilo, regra, mesa }) => estilo !== undefined || regra !== undefined || mesa !== undefined)
