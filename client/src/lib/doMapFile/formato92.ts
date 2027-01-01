/**
 * O FORMATO 92 DO MAPA (01/01/2027): no mapa do mundo (`MapData.mundo`), a chave de consultar de outra cena, o veículo que leva o grupo e a velocidade
 * de cada um, a lista de navios e monstros do mar, e a ilha, o lago e a floresta do sorteio que o mestre pegou. O app de antes não conhece esses campos e os jogaria fora ao gravar. Com o 92 ele abre só para leitura e avisa. Mundo sem nada disso grava
 * igual ao que era. Quem lê é `regras/mundo/leitura.ts`.
 *
 * `visitado` sozinho NÃO sobe o formato: sem a chave ele não muda nada na mesa, e a próxima visita do grupo o marca de novo.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato92 = Pick<MapData, 'mundo'>

export const usaCampoDoFormato92 = ({ mundo }: MapaDoFormato92): boolean =>
  mundo !== undefined && (mundo.consulta === true || mundo.transporte !== undefined || mundo.ritmoDosVeiculos !== undefined || mundo.semVeiculo === true || mundo.ritmo?.carroca !== undefined
    || mundo.soltos !== undefined || mundo.gestos?.some((g) => g.tipo === 'pedaco' || g.tipo === 'mata') === true)
