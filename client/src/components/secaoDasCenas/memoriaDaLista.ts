import { useEffect, useState } from 'react'
import { lembrarRecente, lerListaDeIds } from '../../lib/cenasFixadas'
import { minutosDeEspera, type EsperaPorCena } from '../../lib/cenaQueEspera'

/** De quanto em quanto tempo o 'há N min' se atualiza sozinho. */
const WAITING_TICK_MS = 15_000

/**
 * O relógio do 'há N min', vivo só enquanto alguma cena espera. Mora aqui, e
 * não no `App`: o tique re-renderiza só a lista Cenas, não o editor inteiro.
 */
export function useWaitingMinutes(waitingSince: EsperaPorCena | undefined): ReadonlyMap<string, number> {
  const [now, setNow] = useState(() => Date.now())
  const waiting = waitingSince !== undefined && waitingSince.size > 0
  useEffect(() => {
    if (!waiting) return
    // O relógio pode ter parado enquanto ninguém esperava: acerta antes do primeiro tique.
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), WAITING_TICK_MS)
    return () => clearInterval(timer)
  }, [waiting, waitingSince])
  return waitingSince === undefined ? NO_WAITING : minutosDeEspera(waitingSince, now)
}

const NO_WAITING: ReadonlyMap<string, number> = new Map()

/** Chave das pastas recolhidas no localStorage: `lb-cenas-recolhidas:<id da aventura>`. */
const COLLAPSED_STORAGE_PREFIX = 'lb-cenas-recolhidas:'

/** localStorage pode não existir ou lançar (janela privada, dado bloqueado): sem ele, nada vem recolhido. */
function readCollapsed(adventureId: string | null): ReadonlySet<string> {
  if (adventureId === null) return new Set()
  try {
    const raw = window.localStorage.getItem(COLLAPSED_STORAGE_PREFIX + adventureId)
    const parsed: unknown = raw === null ? [] : JSON.parse(raw)
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [])
  } catch {
    return new Set()
  }
}

function writeCollapsed(adventureId: string | null, ids: ReadonlySet<string>): void {
  if (adventureId === null) return
  try {
    window.localStorage.setItem(COLLAPSED_STORAGE_PREFIX + adventureId, JSON.stringify([...ids]))
  } catch {
    // Sem armazenamento, o recolhido vale enquanto a seção está montada.
  }
}

/**
 * As pastas recolhidas da aventura aberta. É conveniência de quem olha, não
 * dado da aventura: mora no localStorage deste computador, não no
 * `adventure.json` — recolher não pede Salvar. Sobrevive a trocar de aba e a
 * reabrir o app; outra aventura tem as suas.
 */
export function useCollapsedScenes(adventureId: string | null) {
  const [state, setState] = useState(() => ({ adventureId, ids: readCollapsed(adventureId) }))
  let current = state
  if (state.adventureId !== adventureId) {
    current = { adventureId, ids: readCollapsed(adventureId) }
    setState(current)
  }
  const update = (ids: ReadonlySet<string>) => {
    writeCollapsed(adventureId, ids)
    setState({ adventureId, ids })
  }
  const toggle = (sceneId: string) => {
    const ids = new Set(current.ids)
    if (ids.has(sceneId)) ids.delete(sceneId)
    else ids.add(sceneId)
    update(ids)
  }
  const expand = (sceneIds: readonly string[]) => {
    if (!sceneIds.some((id) => current.ids.has(id))) return
    const ids = new Set(current.ids)
    for (const id of sceneIds) ids.delete(id)
    update(ids)
  }
  return { collapsed: current.ids, toggle, expand }
}

/** Chave das recentes no localStorage: `lb-cenas-recentes:<id da aventura>`. */
const RECENT_STORAGE_PREFIX = 'lb-cenas-recentes:'

/** localStorage pode não existir, lançar ou ter lixo: sem ele, nenhuma recente. */
function readRecent(adventureId: string | null): string[] {
  if (adventureId === null) return []
  try {
    return lerListaDeIds(window.localStorage.getItem(RECENT_STORAGE_PREFIX + adventureId))
  } catch {
    return []
  }
}

/**
 * As últimas cenas abertas da aventura, a mais nova primeiro. Conveniência
 * deste computador, como as pastas recolhidas: não vai no `adventure.json`.
 */
export function useRecentScenes(adventureId: string | null, activeId: string | null): readonly string[] {
  const [state, setState] = useState(() => ({ adventureId, ids: readRecent(adventureId) }))
  let current = state
  if (state.adventureId !== adventureId) {
    current = { adventureId, ids: readRecent(adventureId) }
    setState(current)
  }
  useEffect(() => {
    if (adventureId === null || activeId === null || activeId === '') return
    const base = readRecent(adventureId)
    if (base[0] === activeId) return
    const ids = lembrarRecente(base, activeId)
    try {
      window.localStorage.setItem(RECENT_STORAGE_PREFIX + adventureId, JSON.stringify(ids))
    } catch {
      // Sem armazenamento, as recentes valem enquanto a lista está montada.
    }
    setState({ adventureId, ids })
  }, [adventureId, activeId])
  return current.ids
}
