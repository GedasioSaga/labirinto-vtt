/**
 * O FORMATO 73 DO MAPA (31/12/2026): a lava que fere (`Agua.dano`), o vulcão na lista "Ao acionar", a erupção que só sai quando o mestre solta
 * (`EscolhasDaErupcao.umaVez`), o rio da caverna que cai de nível (`Agua.cai`) e a ilha seca no meio de um lago (`Agua.ilhas`). O app de antes
 * leria sem eles e gravaria por cima, sem aviso. Com o 73 ele abre só para leitura e avisa. Mapa sem nenhum grava igual ao que era.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato73 = Pick<MapData, 'aguas' | 'alturas' | 'props' | 'pins'>

type ComLista = Pick<MapData['props'][number], 'automacao'>
const mexeNoVulcao = ({ automacao }: ComLista): boolean => automacao !== undefined && automacao.efeitos.some((e) => e.tipo === 'vulcao')

export function usaCampoDoFormato73({ aguas = [], alturas = [], props, pins }: MapaDoFormato73): boolean {
  return (
    aguas.some((a) => a.dano !== undefined || a.cai === true || (a.tipo === 'lago' && a.ilhas !== undefined)) ||
    alturas.some(({ formas }) => formas.some((f) => f.tipo === 'montanha' && f.vulcao?.erupcao?.umaVez === true)) ||
    props.some(mexeNoVulcao) ||
    pins.some(mexeNoVulcao)
  )
}
