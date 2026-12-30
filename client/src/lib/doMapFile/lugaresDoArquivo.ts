/** A leitura tolerante dos LUGARES PRONTOS (`types/mapa/lugares.ts`) do `map.json`: o lugar torto sai sozinho, e as peças dele ficam no mapa como peças comuns. */
import { CORES_DO_LUGAR, ENTRADAS_DO_LUGAR, GENTES_DO_LUGAR, PECAS_DO_LUGAR, TAMANHOS_DO_LUGAR, TIPOS_DE_LUGAR, type LugarNoMapa, type PecaDoLugar } from '../../types/mapa/lugares'
import type { MapData } from '../../types/map'
import { isRecord } from '../fio/validar'

const TETO_DE_LUGARES = 200
const TETO_DE_PECAS = 4000

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const texto = (v: unknown): v is string => typeof v === 'string' && v !== '' && v.length <= 200
const daLista = <T,>(lista: readonly T[], v: unknown): T | undefined => lista.find((item) => item === v)

function lerPeca(v: unknown): PecaDoLugar[] {
  if (!isRecord(v) || !texto(v.id)) return []
  const tipo = daLista(PECAS_DO_LUGAR, v.tipo)
  return tipo === undefined ? [] : [{ tipo, id: v.id }]
}

function lerLugar(v: unknown): LugarNoMapa[] {
  if (!isRecord(v)) return []
  const { id, semente, x, y, largura, altura, placa, piso, pecas, daCidade } = v
  const [tipo, tamanho, cor] = [daLista(TIPOS_DE_LUGAR, v.tipo), daLista(TAMANHOS_DO_LUGAR, v.tamanho), daLista(CORES_DO_LUGAR, v.cor)]
  const [entrada, gente] = [daLista(ENTRADAS_DO_LUGAR, v.entrada), daLista(GENTES_DO_LUGAR, v.gente)]
  if (tipo === undefined || tamanho === undefined || cor === undefined || entrada === undefined || gente === undefined) return []
  if (!texto(id) || !numero(semente) || !numero(x) || !numero(y) || !numero(largura) || !numero(altura) || largura <= 0 || altura <= 0 || !Array.isArray(pecas)) return []
  return [{
    id, tipo, tamanho, cor, entrada, gente, semente: Math.floor(semente), x, y, largura, altura,
    ...(texto(placa) ? { placa } : {}),
    pecas: pecas.slice(0, TETO_DE_PECAS).flatMap(lerPeca),
    ...(numero(piso) && Number.isInteger(piso) && piso !== 0 ? { piso } : {}),
    ...(daCidade === true ? { daCidade: true as const } : {}),
  }]
}

export function lugaresDoArquivo(valor: unknown): Pick<MapData, 'lugares'> {
  const lugares = Array.isArray(valor) ? valor.slice(0, TETO_DE_LUGARES).flatMap(lerLugar) : []
  return lugares.length === 0 ? {} : { lugares }
}
