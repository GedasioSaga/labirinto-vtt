/**
 * A FORMA DO TELHADO NO ARQUIVO (`RoomMeta.telhado`, tipos em `types/mapa/telhados.ts`), pelo leitor tolerante: ausente
 * continua ausente, e o mapa de antes volta idêntico. O valor torto sai sozinho, com aviso, e o resto do telhado fica; sem
 * nada que preste, o campo inteiro sai e a sala volta às quatro águas.
 */
import type { Region } from '../../types/map'
import { COISAS_DO_TERRACO, FORMAS_DO_TELHADO, LIMITES_DO_TELHADO, type TelhadoDaSala } from '../../types/mapa/telhados'
import { avisarCampoIgnorado, leitorTolerante } from '../fio/leitorTolerante'
import { isRecord } from '../fio/validar'

const ROTA = 'arquivo:mapa.regions'
const opcional = leitorTolerante(ROTA)

const inteiroEntre = (valor: unknown, { min, max }: { min: number; max: number }): number | undefined =>
  typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max ? valor : undefined

const soVerdade = (valor: unknown): true | undefined => (valor === true ? true : undefined)

/** Cada opção com o leitor dela; `undefined` = torta. */
const LEITORES: { readonly [K in keyof Required<TelhadoDaSala>]: (valor: unknown) => TelhadoDaSala[K] } = {
  forma: (v) => FORMAS_DO_TELHADO.find((f) => f === v),
  inclinacao: (v) => inteiroEntre(v, LIMITES_DO_TELHADO.inclinacao),
  beiral: (v) => inteiroEntre(v, LIMITES_DO_TELHADO.beiral),
  atravessada: soVerdade,
  descida: (v) => ([1, 2, 3] as const).find((d) => d === v),
  quantasChamines: (v) => inteiroEntre(v, LIMITES_DO_TELHADO.quantasChamines),
  fumaca: soVerdade,
  lucarnas: (v) => inteiroEntre(v, LIMITES_DO_TELHADO.lucarnas),
  lucarnasApagadas: soVerdade,
  claraboias: (v) => inteiroEntre(v, LIMITES_DO_TELHADO.claraboias),
  cataVento: soVerdade,
  cumeeiraEnfeitada: soVerdade,
  calha: soVerdade,
  torrinha: (v) => ([1, 2, 3, 4] as const).find((c) => c === v),
  semNoTerraco: (v) => {
    if (!Array.isArray(v)) return undefined
    const lista = COISAS_DO_TERRACO.filter((c) => v.includes(c))
    return lista.length === 0 ? undefined : lista
  },
  neve: (v) => inteiroEntre(v, LIMITES_DO_TELHADO.neve),
}

function lerCampo<K extends keyof TelhadoDaSala>(telhado: TelhadoDaSala, campo: K, valor: unknown): void {
  if (valor === undefined) return
  const lido = LEITORES[campo](valor)
  if (lido === undefined) avisarCampoIgnorado(ROTA, `telhado.${campo}`)
  else telhado[campo] = lido
}

/** O telhado da sala; `null` = não é objeto. */
export function lerTelhado(valor: unknown): TelhadoDaSala | null {
  if (!isRecord(valor)) return null
  const telhado: TelhadoDaSala = {}
  for (const campo of Object.keys(LEITORES) as (keyof TelhadoDaSala)[]) lerCampo(telhado, campo, valor[campo])
  return telhado
}

/** A sala do disco com o telhado conferido: sem a chave, a mesma sala; vazio ou torto, a sala sem a chave. */
export function salaComTelhadoDoArquivo(region: Region): Region {
  if (region.room === undefined || !('telhado' in region.room)) return region
  const { telhado: cru, ...semTelhado } = region.room
  const telhado = opcional('telhado', cru, lerTelhado)
  return { ...region, room: telhado === undefined || Object.keys(telhado).length === 0 ? semTelhado : { ...semTelhado, telhado } }
}
