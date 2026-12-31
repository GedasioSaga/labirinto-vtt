/**
 * O FORMATO 64 DO MAPA (31/12/2026): a parede curva (`Wall.curva`). O app de antes leria os pedaços retos e gravaria por cima sem dizer que são uma
 * parede só, sem aviso. Com o 64 ele abre só para leitura, e as paredes estão todas lá: nenhuma fresta. Mapa sem curva grava como antes.
 */
import type { MapData, PedacoDeCurva, Wall } from '../../types/map'
import { PEDACOS_MAX } from '../../regras/paredeCurva/conta'
import { ehTextoAte, isRecord } from '../fio/validar'

export type MapaDoFormato64 = Pick<MapData, 'walls'>

export const usaCampoDoFormato64 = ({ walls }: MapaDoFormato64): boolean => walls.some((w) => w.curva !== undefined)

/** Teto do id da curva (um UUID tem 36). */
const ID_MAXIMO = 200
/** A maior ordem de um pedaço: portas e trechos refeitos passam do teto da conta, mas não disto. */
const ORDEM_MAXIMA = PEDACOS_MAX * 16

/** A alça coberta fica perto da porta: até duas larguras dela para cada lado. */
const NA_PORTA_MAXIMO = 2

function lerNaPorta(valor: unknown): readonly [number, number] | undefined {
  if (!Array.isArray(valor) || valor.length !== 2) return undefined
  const [ao, fora]: unknown[] = valor
  const serve = (v: unknown): v is number => typeof v === 'number' && Math.abs(v) <= NA_PORTA_MAXIMO
  return serve(ao) && serve(fora) ? [ao, fora] : undefined
}

function lerCurva(valor: unknown): PedacoDeCurva | undefined {
  if (!isRecord(valor) || !ehTextoAte(valor.id, 1, ID_MAXIMO)) return undefined
  const { id, n } = valor
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 0 || n > ORDEM_MAXIMA) return undefined
  const naPorta = valor.alca === true ? lerNaPorta(valor.naPorta) : undefined
  return { id, n, ...(valor.alca === true ? { alca: true } : {}), ...(naPorta === undefined ? {} : { naPorta }), ...(valor.arco === true ? { arco: true } : {}) }
}

/** A parede lida do arquivo com a curva conferida: a marca torta sai e o pedaço fica, reto. Sem o campo, a mesma parede. */
export function paredeCurvaDoArquivo(parede: Wall): Wall {
  if (parede.curva === undefined) return parede
  const { curva: bruta, ...reta } = parede
  const curva = lerCurva(bruta)
  return curva === undefined ? reta : { ...reta, curva }
}
