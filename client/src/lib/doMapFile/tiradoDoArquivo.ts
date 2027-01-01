/** A leitura tolerante das MARCAS DO LUGAR (`types/mapa/tiradoDaCidade.ts`): o bloco torto sai, e ali as plantas voltam a nascer. */
import { lerBloco, lugarDoBloco } from '../../regras/caverna/malha'
import { GRUPOS_DO_LUGAR } from '../../regras/cidade/doLugar/grupos'
import { FICA } from '../../regras/cidade/doLugar/marcas'
import type { BlocoDaCaverna } from '../../types/mapa/caverna'
import type { TiradoDaCidade } from '../../types/mapa/tiradoDaCidade'
import { isRecord } from '../fio/validar'

/** O maior mapa tem uns quatro mil blocos. */
const TETO_DE_BLOCOS = 20_000

function lerBlocos(v: unknown): BlocoDaCaverna[] {
  const vistos = new Set<string>()
  return (Array.isArray(v) ? v.slice(0, TETO_DE_BLOCOS) : []).flatMap((b: unknown): BlocoDaCaverna[] => {
    if (!isRecord(b) || typeof b.id !== 'string' || typeof b.p !== 'string' || lugarDoBloco(b.id) === null || vistos.has(b.id)) return []
    const bloco = { id: b.id, p: b.p }
    const celulas = lerBloco(bloco)
    if (celulas === null || celulas.some((c) => c > FICA)) return []
    vistos.add(bloco.id)
    return [bloco]
  })
}

function lerEmVolta(v: unknown): Pick<TiradoDaCidade, 'emVolta'> {
  if (v === 'cidade') return { emVolta: v }
  const bairros = Array.isArray(v) ? v.filter((id: unknown): id is number => typeof id === 'number' && Number.isInteger(id) && id >= 0) : []
  return bairros.length === 0 ? {} : { emVolta: bairros }
}

/** `null` = não há marca que se entenda. */
export function lerTirado(v: unknown): TiradoDaCidade | null {
  if (!isRecord(v)) return null
  const grupos = GRUPOS_DO_LUGAR.flatMap((g) => {
    const blocos = lerBlocos(v[g])
    return blocos.length === 0 ? [] : [[g, blocos] as const] // as const: o par como tupla
  })
  const tirado: TiradoDaCidade = { ...Object.fromEntries(grupos), ...lerEmVolta(v.emVolta) }
  return Object.keys(tirado).length === 0 ? null : tirado
}
