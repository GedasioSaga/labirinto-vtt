import { marcaDoAchado } from './gruposDaSaude'
import type { AchadoDaSaude } from './saude'

/**
 * As cartas que o mestre PULOU no "Corrigir em lote", lembradas neste
 * computador, por pasta: parar no meio e continuar outro dia. Não é dado da
 * ficha (nada aqui vai ao `rpg.json` nem ao jogador); perder a lista só faz a
 * pergunta voltar, por isso a falha do armazenamento é calada.
 */

const chaveDaPasta = (pastaId: string): string => `labirinto.saudeEmLote.${pastaId}`

export function lerAdiados(pastaId: string): ReadonlySet<string> {
  try {
    const valor: unknown = JSON.parse(localStorage.getItem(chaveDaPasta(pastaId)) ?? '[]')
    return new Set(Array.isArray(valor) ? valor.filter((marca): marca is string => typeof marca === 'string') : [])
  } catch {
    return new Set()
  }
}

/** Guarda as marcas, sem as das cartas que já não estão nos achados (corrigidas, apagadas ou com outro texto). Devolve as que ficaram. */
export function guardarAdiados(pastaId: string, adiados: ReadonlySet<string>, achados: readonly AchadoDaSaude[]): ReadonlySet<string> {
  const ficam = new Set(achados.map(marcaDoAchado).filter((marca) => adiados.has(marca)))
  try {
    if (ficam.size === 0) localStorage.removeItem(chaveDaPasta(pastaId))
    else localStorage.setItem(chaveDaPasta(pastaId), JSON.stringify([...ficam]))
  } catch {
    // Armazenamento cheio ou bloqueado: vale só enquanto o painel está aberto.
  }
  return ficam
}
