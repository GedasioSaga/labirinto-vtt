import { useSyncExternalStore } from 'react'

/**
 * O BESTIÁRIO NO EDITOR (laboratório de mecânicas §3.1, "Molde" da peça Invocação): os NPCs que o molde escolhe, com as
 * técnicas que o invocado pode levar. Só o app do mestre registra a fonte (`bestiarioDoApp.ts`, que puxa a store da
 * aventura); no site e no jogador da LAN a lista fica vazia, e o NPC já escolhido pelo mestre aparece só pelo aviso.
 */

/** Uma técnica do NPC que o invocado pode levar (nunca outra invocação). */
export interface TecnicaDoMolde {
  id: string
  nome: string
}

/** Um NPC do bestiário, como o seletor do molde o mostra. */
export interface NpcDoMolde {
  id: string
  nome: string
  tecnicas: readonly TecnicaDoMolde[]
}

/** De onde o editor lê os NPCs: `ler` devolve a MESMA lista enquanto nada muda (o React compara pela referência). */
export interface BestiarioDoApp {
  ler: () => readonly NpcDoMolde[]
  seguir: (aviso: () => void) => () => void
}

const SEM_NPCS: readonly NpcDoMolde[] = []
let doApp: BestiarioDoApp | null = null

export function registrarBestiarioDoApp(fonte: BestiarioDoApp): void {
  doApp = fonte
}

const lerNpcs = (): readonly NpcDoMolde[] => (doApp === null ? SEM_NPCS : doApp.ler())
const seguirNpcs = (aviso: () => void): (() => void) => (doApp === null ? () => undefined : doApp.seguir(aviso))

/** Os NPCs do bestiário de agora (vazio fora do app do mestre). */
export function useNpcsDoMolde(): readonly NpcDoMolde[] {
  return useSyncExternalStore(seguirNpcs, lerNpcs, lerNpcs)
}
