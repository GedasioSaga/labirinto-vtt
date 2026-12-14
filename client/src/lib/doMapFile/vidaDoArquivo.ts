import type { AreaDeGente, MapData, Token, VidaDaFicha } from '../../types/map'
import { QUANTIDADE_MAXIMA_DA_AREA } from '../../types/mapa/vida'
import { leitorTolerante } from '../fio/leitorTolerante'

/**
 * VIDA NO ARQUIVO (rotina de NPC, R0.1): `Token.vida` e `MapData.gente` lidos pelo
 * leitor tolerante. Ausente continua ausente (o mapa de antes volta idêntico, sem
 * chave nova); torto sai com o aviso do campo, e o resto do mapa abre.
 */

const opcionalDaFicha = leitorTolerante('arquivo:mapa.tokens')
const opcionalDoMapa = leitorTolerante('arquivo:mapa')

/** Teto do tamanho de um id lido do disco: id de sala e de área são curtos. */
const ID_MAXIMO = 200

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function idBom(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.length > 0 && valor.length <= ID_MAXIMO
}

/** A vida da ficha; `null` = torta. */
function lerVida(valor: unknown): VidaDaFicha | null {
  if (!ehRegistro(valor)) return null
  if (valor.sala === undefined) return {}
  return idBom(valor.sala) ? { sala: valor.sala } : null
}

/** Uma área de gente; `null` = torta. */
function lerArea(valor: unknown): AreaDeGente | null {
  if (!ehRegistro(valor) || !idBom(valor.id) || !idBom(valor.sala)) return null
  const { quantidade, ligada } = valor
  if (typeof quantidade !== 'number' || !Number.isInteger(quantidade) || quantidade < 0 || quantidade > QUANTIDADE_MAXIMA_DA_AREA) return null
  if (ligada !== undefined && typeof ligada !== 'boolean') return null
  const area: AreaDeGente = { id: valor.id, sala: valor.sala, quantidade }
  if (ligada !== undefined) area.ligada = ligada
  return area
}

/** A lista de áreas: só lista; área torta sai e as boas ficam (lista que sobra vazia some). */
function lerAreas(valor: unknown): AreaDeGente[] | null {
  if (!Array.isArray(valor)) return null
  const boas: AreaDeGente[] = []
  for (const bruta of valor) {
    const area = lerArea(bruta)
    if (area !== null && !boas.some((b) => b.id === area.id)) boas.push(area)
  }
  return boas
}

/** A ficha do disco com a vida conferida: ausente continua ausente, torta sai e a ficha volta a ser a de sempre. */
export function fichaComVidaDoArquivo(token: Token): Token {
  if (!('vida' in token)) return token
  const { vida: crua, ...semVida } = token
  const vida = opcionalDaFicha('vida', crua, lerVida)
  return vida === undefined ? semVida : { ...semVida, vida }
}

/** O campo `gente` do mapa lido do disco, para espalhar no mapa: `{}` quando ausente, torto ou sem nenhuma área boa. */
export function genteDoArquivo(valor: unknown): Pick<MapData, 'gente'> {
  const gente = opcionalDoMapa('gente', valor, lerAreas)
  return gente === undefined || gente.length === 0 ? {} : { gente }
}
