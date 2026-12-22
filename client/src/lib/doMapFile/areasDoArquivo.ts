/**
 * A leitura tolerante das ÁREAS PRESAS À FICHA (`types/mapa/areaPresa.ts`) e do VISUAL DOS GOLPES da cena
 * (`regras/visualDoGolpe.ts`) do `map.json`. Área sem id, forma ou cor legível sai; id repetido sai; acima do teto, corta.
 */
import { lerAreaADedo } from '../../regras/areaADedo'
import { AREAS_PRESAS_MAX, CASAS_DA_AREA_PRESA_MAX, FORCA_DA_AREA, NOME_DA_AREA_MAX, PASSO_DA_FORCA_DA_AREA } from '../../regras/areaPresa'
import { limitarComPasso } from '../../regras/faixa'
import { lerGolpesDaCena } from '../../regras/visualDoGolpe'
import type { MapData, Token } from '../../types/map'
import type { AreaPresa } from '../../types/mapa/areaPresa'
import type { FormaDaArea } from '../batalha/area'
import { lerCorDoAmbiente } from '../corDoAmbiente'
import { ehNumeroFinito, ehTextoAte, isRecord } from '../fio/validar'
import { lerRespostaDoGas } from './gasDoArquivo'

const ID_MAX = 200

/** O tamanho em casas inteiras, de 1 ao teto; torto = `null`. */
function casasDaForma(valor: unknown): number | null {
  return ehNumeroFinito(valor) ? Math.min(CASAS_DA_AREA_PRESA_MAX, Math.max(1, Math.round(valor))) : null
}

/** A forma, com a máscara feita a dedo. A linha não leva a diagonal: a área presa tem um lado só. */
export function lerFormaDaAreaPresa(valor: unknown): FormaDaArea | null {
  if (!isRecord(valor)) return null
  const aDedo = lerAreaADedo(valor.aDedo)
  const mascara = aDedo === undefined ? {} : { aDedo }
  const casas = casasDaForma(valor.casas)
  if ((valor.tipo === 'raio' || valor.tipo === 'cruz' || valor.tipo === 'leque') && casas !== null) return { tipo: valor.tipo, casas, ...mascara }
  const lado = casasDaForma(valor.lado)
  if (valor.tipo === 'frente' && lado !== null) return { tipo: 'frente', lado, ...mascara }
  const alcance = casasDaForma(valor.alcance)
  return valor.tipo === 'linha' && alcance !== null ? { tipo: 'linha', alcance, ...(valor.diagonal === true ? { diagonal: true } : {}), ...mascara } : null
}

function lerArea(valor: unknown): AreaPresa | null {
  if (!isRecord(valor) || !ehTextoAte(valor.id, 1, ID_MAX)) return null
  const forma = lerFormaDaAreaPresa(valor.forma)
  const cor = lerCorDoAmbiente(valor.cor)
  if (forma === null || cor === undefined) return null
  const aoEntrar = lerRespostaDoGas(valor.aoEntrar)
  return {
    id: valor.id,
    nome: typeof valor.nome === 'string' ? valor.nome.slice(0, NOME_DA_AREA_MAX) : '',
    cor,
    forca: limitarComPasso(ehNumeroFinito(valor.forca) ? valor.forca : Number.NaN, FORCA_DA_AREA, PASSO_DA_FORCA_DA_AREA),
    forma,
    ...(valor.gira === true ? { gira: true } : {}),
    ...(valor.paredes === true ? { paredes: true } : {}),
    ...(valor.desligada === true ? { desligada: true } : {}),
    ...(aoEntrar === undefined ? {} : { aoEntrar }),
    ...(valor.secret === true ? { secret: true } : {}),
  }
}

export function lerAreasPresas(valor: unknown): AreaPresa[] {
  if (!Array.isArray(valor)) return []
  const vistas = new Set<string>()
  const areas: AreaPresa[] = []
  for (const bruta of valor) {
    if (areas.length >= AREAS_PRESAS_MAX) break
    const area = lerArea(bruta)
    if (area === null || vistas.has(area.id)) continue
    vistas.add(area.id)
    areas.push(area)
  }
  return areas
}

/** A ficha do arquivo. Sem o campo, a MESMA ficha; lista que sobra vazia some. */
export function fichaComAreasDoArquivo(token: Token): Token {
  if (!Object.hasOwn(token, 'areas')) return token
  const { areas: brutas, ...resto } = token
  const areas = lerAreasPresas(brutas)
  return areas.length === 0 ? resto : { ...resto, areas }
}

export function golpesDoArquivo(valor: unknown): Pick<MapData, 'golpes'> {
  const golpes = lerGolpesDaCena(valor)
  return golpes === undefined ? {} : { golpes }
}
