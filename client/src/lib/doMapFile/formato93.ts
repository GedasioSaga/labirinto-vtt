/**
 * O FORMATO 93 DO MAPA (01/01/2027): os lugares em que o mestre tirou o mato da beira (`MapData.semMato`, `regras/bordas/semMato.ts`). O app de antes
 * não conhece o campo e o jogaria fora ao gravar: o mato voltaria a nascer. Com o 93 ele abre só para leitura e avisa. Mapa em que a borracha do mato
 * nunca passou grava igual ao que era.
 */
import { LADO_DO_TIRADO, TETO_DO_TIRADO } from '../../regras/bordas/semMato'
import type { MapData } from '../../types/map'
import type { CasaSemMato } from '../../types/mapa/bordas'
import { isRecord } from '../fio/validar'

export type MapaDoFormato93 = Pick<MapData, 'semMato'>

export const usaCampoDoFormato93 = ({ semMato }: MapaDoFormato93): boolean => semMato !== undefined && semMato.length > 0

/** O maior mapa tem 1.000 casas de lado. */
const ULTIMO = 1000 / LADO_DO_TIRADO - 1
const inteiro = (valor: unknown): valor is number => typeof valor === 'number' && Number.isInteger(valor)

/** A casa torta ou repetida sai; o resto fica. */
export function semMatoDoArquivo(valor: unknown): Pick<MapData, 'semMato'> {
  if (!Array.isArray(valor)) return {}
  const lidas = new Map<string, CasaSemMato>()
  for (const casa of valor) {
    if (lidas.size >= TETO_DO_TIRADO) break
    if (!isRecord(casa)) continue
    const { x, y, piso } = casa
    if (!inteiro(x) || !inteiro(y) || x < 0 || y < 0 || x > ULTIMO || y > ULTIMO || (piso !== undefined && !inteiro(piso))) continue
    lidas.set(`${x},${y},${piso ?? 0}`, piso === undefined || piso === 0 ? { x, y } : { x, y, piso })
  }
  return lidas.size === 0 ? {} : { semMato: [...lidas.values()] }
}
