import { BANCAS_DA_FEIRA } from '../../types/populacao'
import type { MapData } from '../../types/map'
import type { BancasNaSala } from '../../types/mapa/bancasDaFeira'
import { idBom } from '../../regras/vida/diaNoArquivo'
import { leitorTolerante } from '../fio/leitorTolerante'
import { isRecord } from '../fio/validar'

/**
 * AS BANCAS DA FEIRA NO ARQUIVO (27/12/2026): `MapData.bancasDaFeira` pelo leitor tolerante. Ausente continua ausente; a linha torta sai
 * sozinha (as bancas dela viram objetos comuns do mapa) e a lista vazia não deixa chave.
 */
const opcional = leitorTolerante('arquivo:mapa')

function lerNaSala(valor: unknown): BancasNaSala | null {
  if (!isRecord(valor) || !idBom(valor.sala) || !Array.isArray(valor.ids)) return null
  const { pedidas } = valor
  if (typeof pedidas !== 'number' || !Number.isInteger(pedidas) || pedidas < 1 || pedidas > BANCAS_DA_FEIRA.max) return null
  return { sala: valor.sala, pedidas, ids: valor.ids.filter(idBom).slice(0, BANCAS_DA_FEIRA.max) }
}

function lerBancas(valor: unknown): BancasNaSala[] | null {
  if (!Array.isArray(valor)) return null
  const boas = new Map<string, BancasNaSala>()
  for (const cru of valor) {
    const lida = lerNaSala(cru)
    if (lida !== null && !boas.has(lida.sala)) boas.set(lida.sala, lida)
  }
  return [...boas.values()]
}

/** O campo `bancasDaFeira` do mapa lido do disco, para espalhar no mapa: `{}` quando ausente, torto ou vazio. */
export function bancasDaFeiraDoArquivo(valor: unknown): Pick<MapData, 'bancasDaFeira'> {
  const bancasDaFeira = opcional('bancasDaFeira', valor, lerBancas)
  return bancasDaFeira === undefined || bancasDaFeira.length === 0 ? {} : { bancasDaFeira }
}
