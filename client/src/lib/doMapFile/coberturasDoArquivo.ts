/** A leitura do QUE COBRE O MAPA (`regras/coberturas.ts`) do `map.json`. */
import { lerCoberturas } from '../../regras/coberturas'
import type { MapData } from '../../types/map'

export function coberturasDoArquivo(valor: unknown): Pick<MapData, 'coberturas'> {
  const coberturas = lerCoberturas(valor)
  return coberturas === undefined ? {} : { coberturas }
}
