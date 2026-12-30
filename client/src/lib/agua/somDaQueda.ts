/**
 * O SOM DA CACHOEIRA DO RELEVO (30/12/2026): o som mora na `Agua`, e cada queda dela vira uma fonte no formato que
 * `sonsAOuvir` já lê do objeto que faz som. Fica fora de `dados.ts`: a leitura do som conhece a mobília inteira, e a
 * conta da água, não. Puro.
 */
import type { Agua, MapData, Prop } from '../../types/map'
import { lerSomDoObjeto } from '../brilhoESomDoObjeto'
import { isRecord } from '../fio/validar'
import type { Cortina } from './cachoeira'
import { meioDaCortina } from './cachoeiraNoRelevo'

export type FonteDeSom = Pick<Prop, 'id' | 'x' | 'y' | 'width' | 'height' | 'som' | 'hidden' | 'mobilia'>

/** As águas lidas do arquivo, cada uma com o som que a queda dela tinha. Som torto sai, e a queda só cala. */
export function comOSomDoArquivo({ aguas }: Pick<MapData, 'aguas'>, raw: unknown): Pick<MapData, 'aguas'> {
  if (aguas === undefined) return {}
  if (!Array.isArray(raw)) return { aguas }
  const sons = new Map(raw.flatMap((r: unknown) => (isRecord(r) && typeof r.id === 'string' ? [[r.id, lerSomDoObjeto(r.som)] as const] : [])))
  return { aguas: aguas.map((a) => (sons.get(a.id) === undefined ? a : { ...a, som: sons.get(a.id) })) }
}

/** Uma fonte por queda, no meio dela. A água sem som não entra. */
export function fontesDasQuedas(quedas: readonly Cortina[], aguas: readonly Agua[]): FonteDeSom[] {
  const comSom = new Map(aguas.flatMap((a) => (a.som === undefined ? [] : [[a.id, a.som] as const])))
  if (comSom.size === 0) return []
  return quedas.flatMap((queda, k) => {
    const som = comSom.get(queda.aguaId)
    const [x, y] = meioDaCortina(queda)
    return som === undefined ? [] : [{ id: `queda:${queda.aguaId}:${k}`, x, y, width: 0, height: 0, som }]
  })
}
