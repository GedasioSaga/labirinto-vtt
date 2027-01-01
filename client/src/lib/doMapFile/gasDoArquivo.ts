/**
 * A leitura tolerante do GÁS PINTADO (`types/mapa/gas.ts`) do `map.json`: o
 * que vem torto sai, o resto fica. Grade fora do teto, sem casa ou sem medida
 * = sem gás; gás de cor torta, sem andar legível ou com id repetido sai; acima
 * do teto de gases, corta. Mapa sem o campo abre igual.
 */
import type { MapData } from '../../types/map'
import type { CasasDoGas, GasDaCena, GasPintado, RespostaProntaDoGas } from '../../types/mapa/gas'
import { respostaDoGas, TETO_DE_CASAS_DO_GAS, TETO_DE_GASES } from '../../regras/gas'
import { lerCorDoAmbiente } from '../corDoAmbiente'
import { isRecord } from '../fio/validar'
import { pisoLido } from '../pisoDaEntidade'
import { forcaDoArquivo } from './formato94'

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/

function inteiroPositivo(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isInteger(valor) && valor > 0 ? valor : null
}

/** A resposta pronta do gás; a área presa à ficha (`areasDoArquivo.ts`) usa a mesma. */
export function lerRespostaDoGas(valor: unknown): RespostaProntaDoGas | undefined {
  if (!isRecord(valor) || typeof valor.ligada !== 'boolean') return undefined
  if (valor.tipo !== 'dano' && valor.tipo !== 'condicao') return undefined
  if (typeof valor.dano !== 'number' || typeof valor.condicao !== 'string' || valor.condicao === '') return undefined
  return respostaDoGas({ ligada: valor.ligada, tipo: valor.tipo, dano: valor.dano, condicao: valor.condicao })
}

function lerCasas(valor: unknown): CasasDoGas[] {
  if (!Array.isArray(valor)) return []
  const vistos = new Set<number>()
  const casas: CasasDoGas[] = []
  for (const item of valor) {
    if (!isRecord(item) || typeof item.bits !== 'string' || item.bits === '' || !BASE64.test(item.bits)) continue
    const piso = pisoLido(item)
    const andar = piso.piso ?? 0
    if (vistos.has(andar)) continue
    vistos.add(andar)
    casas.push({ ...piso, bits: item.bits })
  }
  return casas
}

function lerGas(valor: unknown): GasPintado | null {
  if (!isRecord(valor) || typeof valor.id !== 'string' || valor.id === '') return null
  const cor = lerCorDoAmbiente(valor.cor)
  const casas = lerCasas(valor.casas)
  if (cor === undefined || casas.length === 0) return null
  const resposta = lerRespostaDoGas(valor.resposta)
  return {
    id: valor.id,
    cor,
    ...(resposta === undefined ? {} : { resposta }),
    ...(valor.secret === true ? { secret: true } : {}),
    ...(valor.desligado === true ? { desligado: true } : {}),
    ...forcaDoArquivo(valor.forca),
    ...(typeof valor.nuvem === 'number' && Number.isFinite(valor.nuvem) ? { nuvem: Math.min(1, Math.max(0, valor.nuvem)) } : {}),
    casas,
  }
}

export function lerGasDaCena(valor: unknown): GasDaCena | undefined {
  if (!isRecord(valor) || !Array.isArray(valor.gases)) return undefined
  const casa = typeof valor.casa === 'number' && Number.isFinite(valor.casa) && valor.casa > 0 ? valor.casa : null
  const colunas = inteiroPositivo(valor.colunas)
  const linhas = inteiroPositivo(valor.linhas)
  if (casa === null || colunas === null || linhas === null || colunas * linhas > TETO_DE_CASAS_DO_GAS) return undefined
  const vistos = new Set<string>()
  const gases: GasPintado[] = []
  for (const item of valor.gases) {
    if (gases.length >= TETO_DE_GASES) break
    const gas = lerGas(item)
    if (gas === null || vistos.has(gas.id)) continue
    vistos.add(gas.id)
    gases.push(gas)
  }
  return gases.length > 0 ? { casa, colunas, linhas, gases } : undefined
}

/** A chave só entra no mapa lido quando há gás: mapa sem gás fica igual ao de antes. */
export function gasDoArquivo(valor: unknown): Pick<MapData, 'gas'> {
  const gas = lerGasDaCena(valor)
  return gas === undefined ? {} : { gas }
}
