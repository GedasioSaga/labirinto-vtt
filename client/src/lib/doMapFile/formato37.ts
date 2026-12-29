/**
 * O FORMATO 37 DO MAPA (29/12/2026): a placa de pressão que aciona a lista (`Prop.placa`), a cancela e a ponte levadiça que abrem, e os
 * desenhos novos das três. O app de antes leria o mapa, tiraria tudo isso e gravaria por cima: a placa voltaria a ser enfeite, e a ponte
 * erguida, chão. Com o 37 ele abre só para leitura e avisa.
 */
import type { MapData, TipoMobilia } from '../../types/map'

export type MapaDoFormato37 = Pick<MapData, 'props'>

/** As versões que o app de antes já conhecia, nos três tipos. As outras nasceram com este formato. */
const VERSOES_DE_ANTES: Partial<Record<TipoMobilia, readonly string[]>> = {
  placaDePressao: ['quadrada', 'losango', 'afundada'],
  cancelaListrada: ['abaixada'],
  ponteLevadica: ['baixada'],
}

export function usaCampoDoFormato37({ props }: MapaDoFormato37): boolean {
  return props.some(({ mobilia, mobiliaVersao, placa, abreEFecha }) => {
    if (placa !== undefined) return true
    const deAntes = mobilia === undefined ? undefined : VERSOES_DE_ANTES[mobilia]
    return deAntes !== undefined && (abreEFecha !== undefined || (mobiliaVersao !== undefined && !deAntes.includes(mobiliaVersao)))
  })
}
