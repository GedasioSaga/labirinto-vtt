/**
 * A leitura do ESTADO DA SALA (`Region.estadoDoInterior`, 22/12/2026, item 19) do `map.json`: abandonada, saqueada ou
 * queimada, com as peças que voltam no "arrumar de novo". Estado desconhecido: o campo sai inteiro e a sala fica como
 * está. Item torto nas listas sai sozinho.
 */
import { limitarNaFaixa, type Faixa } from '../../regras/faixa'
import type { Prop, Region } from '../../types/map'
import type { EstadoDoInterior, NomeDoEstado } from '../../types/mapa/regioesEAreas'
import { ehNumeroFinito, ehTextoAte, isRecord } from '../fio/validar'

export const FORCA_DO_ESTADO: Faixa = { minimo: 10, maximo: 100, padrao: 60 }
export const TETO_DE_PECAS_DO_ESTADO = 200
export const TETO_DE_POSTAS_DO_ESTADO = 300
export const NOMES_DO_ESTADO: readonly NomeDoEstado[] = ['abandonada', 'saqueada', 'queimada']
const ID_MAX = 200

/** O mínimo para a peça voltar ao mapa: id e medidas. O resto quem confere é a leitura dos objetos do mapa. */
function ehObjetoGuardado(valor: unknown): valor is Prop {
  return isRecord(valor) && ehTextoAte(valor.id, 1, ID_MAX) && [valor.x, valor.y, valor.width, valor.height].every(ehNumeroFinito)
}

function lerPecas(valor: unknown, lerObjeto: (bruto: Prop) => Prop): Prop[] {
  return Array.isArray(valor) ? valor.filter(ehObjetoGuardado).slice(0, TETO_DE_PECAS_DO_ESTADO).map(lerObjeto) : []
}

function lerPostas(valor: unknown): EstadoDoInterior['postas'] {
  if (!Array.isArray(valor)) return []
  const postas: EstadoDoInterior['postas'] = []
  for (const posta of valor) {
    if (postas.length >= TETO_DE_POSTAS_DO_ESTADO) break
    if (!isRecord(posta) || !ehTextoAte(posta.id, 1, ID_MAX) || (posta.kind !== 'prop' && posta.kind !== 'carimbo')) continue
    postas.push({ kind: posta.kind, id: posta.id })
  }
  return postas
}

function lerEstado(valor: unknown, lerObjeto: (bruto: Prop) => Prop): EstadoDoInterior | undefined {
  if (!isRecord(valor)) return undefined
  const estado = NOMES_DO_ESTADO.find((nome) => nome === valor.estado)
  if (estado === undefined) return undefined
  return {
    estado,
    forca: limitarNaFaixa(typeof valor.forca === 'number' ? valor.forca : Number.NaN, FORCA_DO_ESTADO),
    vez: typeof valor.vez === 'number' && Number.isSafeInteger(valor.vez) && valor.vez >= 1 ? valor.vez : 1,
    ...(valor.sujeira === false ? { sujeira: false } : {}),
    ...(valor.sumir === false ? { sumir: false } : {}),
    mexidas: lerPecas(valor.mexidas, lerObjeto),
    tiradas: lerPecas(valor.tiradas, lerObjeto),
    postas: lerPostas(valor.postas),
  }
}

/** `lerObjeto` = a mesma leitura dos objetos do mapa (vem por parâmetro para não fechar um ciclo com o `mapFile`). */
export function salaComEstadoDoArquivo(sala: Region, lerObjeto: (bruto: Prop) => Prop): Region {
  if (!Object.hasOwn(sala, 'estadoDoInterior')) return sala
  const { estadoDoInterior: bruto, ...resto } = sala
  const estadoDoInterior = lerEstado(bruto, lerObjeto)
  return estadoDoInterior === undefined ? resto : { ...resto, estadoDoInterior }
}
