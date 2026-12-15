import type { AreaDeGente, MapData, Token, VidaDaFicha } from '../../types/map'
import {
  type BalancoDaGente,
  FORCA_MAXIMA_DO_BALANCO,
  FORCA_MINIMA_DO_BALANCO,
  type LugarDaGente,
  LUGARES_DA_GENTE,
  QUANTIDADE_MAXIMA_DA_AREA,
  type RoupaDoLugar,
} from '../../types/mapa/vida'
import { leitorTolerante } from '../fio/leitorTolerante'
import { lerDia, lerJeito } from '../../regras/vida/diaNoArquivo'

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

/** A vida da ficha; `null` = torta. O jeito e o dia (R2) tortos saem sozinhos, e a vida fica. */
function lerVida(valor: unknown): VidaDaFicha | null {
  if (!ehRegistro(valor)) return null
  if (valor.sala !== undefined && !idBom(valor.sala)) return null
  const vida: VidaDaFicha = valor.sala === undefined ? {} : { sala: valor.sala }
  const jeito = lerJeito(valor.jeito)
  if (jeito !== undefined) vida.jeito = jeito
  const dia = lerDia(valor.dia)
  if (dia !== undefined) vida.dia = dia
  return vida
}

/** Uma área de gente; `null` = torta. */
function lerArea(valor: unknown): AreaDeGente | null {
  if (!ehRegistro(valor) || !idBom(valor.id) || !idBom(valor.sala)) return null
  const { quantidade, ligada } = valor
  if (typeof quantidade !== 'number' || !Number.isInteger(quantidade) || quantidade < 0 || quantidade > QUANTIDADE_MAXIMA_DA_AREA) return null
  if (ligada !== undefined && typeof ligada !== 'boolean') return null
  const area: AreaDeGente = { id: valor.id, sala: valor.sala, quantidade }
  if (ligada !== undefined) area.ligada = ligada
  // R1.3: a roupa do lugar e o balanço. Torto sai sozinho (volta ao padrão), e a área fica.
  const roupaDoLugar = lerRoupaDoLugar(valor.roupaDoLugar)
  if (roupaDoLugar !== undefined) area.roupaDoLugar = roupaDoLugar
  const balanco = lerBalanco(valor.balanco)
  if (balanco !== undefined) area.balanco = balanco
  return area
}

function lerRoupaDoLugar(valor: unknown): RoupaDoLugar | undefined {
  if (!ehRegistro(valor) || typeof valor.ligada !== 'boolean') return undefined
  const roupa: RoupaDoLugar = { ligada: valor.ligada }
  if (typeof valor.lugar === 'string' && (LUGARES_DA_GENTE as readonly string[]).includes(valor.lugar)) roupa.lugar = valor.lugar as LugarDaGente
  return roupa
}

function lerBalanco(valor: unknown): BalancoDaGente | undefined {
  if (!ehRegistro(valor) || typeof valor.ligado !== 'boolean' || typeof valor.forca !== 'number' || !Number.isFinite(valor.forca)) return undefined
  return { ligado: valor.ligado, forca: Math.min(FORCA_MAXIMA_DO_BALANCO, Math.max(FORCA_MINIMA_DO_BALANCO, valor.forca)) }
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
