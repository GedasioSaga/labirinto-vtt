/**
 * O FORMATO 15 DO MAPA (26/12/2026): a grade, a jaula e o portão que abrem e fecham (`Prop.abreEFecha`), as versões novas deles e o
 * efeito que os move na lista "Ao acionar". O app de antes leria o mapa, tiraria tudo isso e gravaria por cima, sem aviso: a jaula
 * voltaria com o preso e a grade, aberta. Com o 15 ele abre só para leitura e avisa.
 */
import { GRADES_QUE_ABREM } from '../../regras/abreEFecha/chave'
import type { AutomacaoDoAcionavel, MapData, TipoMobilia } from '../../types/map'

export type MapaDoFormato15 = Pick<MapData, 'props' | 'pins'>

/** As versões que nasceram com este formato. As que o app de antes já conhecia não sobem o mapa. */
const VERSOES_NOVAS: Partial<Record<TipoMobilia, readonly string[]>> = {
  portaoComGradeLevadica: ['fechada'],
  jaulaDeChao: ['fechadaVazia', 'aberta'],
  gradeDeCorredor: ['aberta'],
}

const temEfeitoDaPassagem = ({ automacao }: { automacao?: AutomacaoDoAcionavel }): boolean => (automacao?.efeitos ?? []).some(({ tipo }) => tipo === 'passagem')

export function usaCampoDoFormato15({ props, pins }: MapaDoFormato15): boolean {
  if (!GRADES_QUE_ABREM) return false
  return (
    pins.some(temEfeitoDaPassagem) ||
    props.some(
      (prop) =>
        prop.abreEFecha !== undefined ||
        temEfeitoDaPassagem(prop) ||
        (prop.mobilia !== undefined && prop.mobiliaVersao !== undefined && VERSOES_NOVAS[prop.mobilia]?.includes(prop.mobiliaVersao) === true),
    )
  )
}
