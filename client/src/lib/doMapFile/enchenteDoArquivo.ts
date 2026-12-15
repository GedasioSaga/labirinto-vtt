/**
 * A SALA QUE INUNDA (6a, 15/12/2026) na leitura do arquivo (`Agua.enchente`, `lib/agua/enchente.ts`): campo
 * opcional, só no lago. A enchente torta (sem sala, sem número) sai inteira; o campo torto de uma boa sai só ele.
 * O relógio (`desde`, `esvaziando`) nunca vem do arquivo: a água abre parada no nível guardado.
 */
import type { MapData } from '../../types/map'
import type { EnchenteDaAgua } from '../../types/mapa/chaoEAgua'
import { enchenteParaGravar, segundosValidos } from '../agua/enchente'

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function nivelLido(valor: unknown): number | undefined {
  return typeof valor === 'number' && Number.isFinite(valor) ? Math.min(100, Math.max(0, valor)) : undefined
}

function pontoLido(valor: unknown): { x: number; y: number } | undefined {
  if (!ehRegistro(valor)) return undefined
  const { x, y } = valor
  return typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : undefined
}

export function lerEnchenteDoArquivo(valor: unknown): EnchenteDaAgua | undefined {
  if (!ehRegistro(valor)) return undefined
  const de = nivelLido(valor.de)
  const ate = nivelLido(valor.ate)
  const { sala, segundos } = valor
  if (typeof sala !== 'string' || sala === '' || de === undefined || ate === undefined || typeof segundos !== 'number') return undefined
  const enchente: EnchenteDaAgua = { sala, de, ate, segundos: segundosValidos(segundos) }
  const limiarLento = nivelLido(valor.limiarLento)
  if (limiarLento !== undefined) enchente.limiarLento = limiarLento
  const limiarBarra = nivelLido(valor.limiarBarra)
  if (limiarBarra !== undefined) enchente.limiarBarra = limiarBarra
  const ralo = pontoLido(valor.ralo)
  if (ralo !== undefined) enchente.ralo = ralo
  const nivelGuardado = nivelLido(valor.nivelGuardado)
  if (nivelGuardado !== undefined) enchente.nivelGuardado = nivelGuardado
  return enchente
}

/** O mapa como vai ao arquivo: cada água que sobe ou esvazia vai parada no nível de `agora` (o mesmo mapa se nenhuma anda). */
export function comEnchentesParaGravar(map: MapData, agora: number): MapData {
  const aguas = map.aguas
  if (aguas === undefined || !aguas.some((a) => a.enchente?.desde !== undefined || a.enchente?.esvaziando !== undefined)) return map
  return { ...map, aguas: aguas.map((a) => (a.enchente === undefined ? a : { ...a, enchente: enchenteParaGravar(a.enchente, agora) })) }
}
