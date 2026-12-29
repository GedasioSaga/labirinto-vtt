/**
 * O FORMATO 36 DO MAPA (29/12/2026): o que o mestre prendeu no quadro de investigação (`Prop.quadro`), o extintor que apaga
 * (`Prop.extintor`), o pórtico que só apita com metal (`Prop.detector.soMetal`), o que a gaveta e o armário de escritório guardam e
 * a chave que abre o objeto (`Prop.conteudo`). O app de antes leria o mapa e o gravaria por cima sem nada disso. Com o 36 ele abre só
 * para leitura e avisa. O 35 é da cidade, que entra por outro ramo.
 */
import { extintorLido, ehExtintor } from '../../regras/extintor'
import { ehQuadro } from '../../regras/quadro/estado'
import { quadroLido } from '../../regras/quadro/leitura'
import type { MapData, Prop } from '../../types/map'
import { ehMovelQueGuarda } from '../conteudoDoObjeto'

export type MapaDoFormato36 = Pick<MapData, 'props'>

export const usaCampoDoFormato36 = ({ props }: MapaDoFormato36): boolean =>
  props.some(
    ({ mobilia, quadro, extintor, detector, conteudo }) =>
      quadro !== undefined || extintor !== undefined || detector?.soMetal !== undefined || (conteudo !== undefined && (ehMovelQueGuarda(mobilia) || conteudo.abreCom !== undefined)),
  )

/** O objeto lido do disco: torto sai e o resto fica; os campos de fio saem sempre. Sem nada disto, o mesmo objeto. */
export function lerPecasDoFormato36(prop: Prop): Prop {
  if (!('quadro' in prop) && !('extintor' in prop) && !('quadroNaTela' in prop) && !('extintorNaTela' in prop)) return prop
  const { quadro: quadroCru, extintor: extintorCru, quadroNaTela: _quadroNaTela, extintorNaTela: _extintorNaTela, ...resto } = prop
  const quadro = ehQuadro(prop.mobilia) ? quadroLido(quadroCru) : undefined
  const extintor = ehExtintor(prop.mobilia) ? extintorLido(extintorCru) : undefined
  return { ...resto, ...(quadro === undefined ? {} : { quadro }), ...(extintor === undefined ? {} : { extintor }) }
}
