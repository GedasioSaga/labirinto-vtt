/**
 * RASTROS (mecânica 1, `regras/rastros.ts`): as marcas no chão de cada cena, estado vivo do mestre. Nunca vão ao
 * arquivo (a configuração, sim: `MapData.rastros`). Quem marca é o vigia (`doApp/vigiaDosRastros.tsx`); quem desenha
 * no mapa do mestre, `pixi/canvas/desenho/rastrosNoMapa.ts`; quem manda à jogadora só o que ela vê é a sessão
 * (`net/rastrosNoHost.ts`), pelo `mundoComOsRastros`.
 */
import { create } from 'zustand'
import type { HostScene, HostWorld } from '../net/hostSession'
import type { MarcaDeRastro } from '../types/mapa/rastros'
import type { Poca } from '../types/mapa/pocas'
import { alfaDaMarca, marcarPasso, rastrosDe, type Molhada, type Passo } from '../regras/rastros'
import type { RastrosDoMapa } from '../types/mapa/rastros'
import { subscribeToOpenings } from './adventureStore'

/** A chave do mapa solto (sem aventura), a mesma do `vidaStore`. */
export const CENA_SOLTA = ''

const SEM_MARCAS: readonly MarcaDeRastro[] = []

export interface RastrosState {
  porCena: ReadonlyMap<string, readonly MarcaDeRastro[]>
  /** O número da próxima marca: único na sessão, nunca vai ao fio. */
  proximoId: number
  /** A molhada que cada ficha ainda leva nos pés, pelo id da ficha. */
  molhadas: ReadonlyMap<string, Molhada>
  /** Os passos de uma mudança nas fichas da cena (um por ficha que andou). */
  andar(cena: string, passos: readonly Passo[], config: RastrosDoMapa | undefined, grid: number, pocas: readonly Poca[] | undefined, agora: number): void
  limpar(cena: string): void
  reset(): void
}

/** As marcas ainda à vista (as que já sumiram saem da lista). */
function vivas(marcas: readonly MarcaDeRastro[], agora: number, duracaoMin: number): readonly MarcaDeRastro[] {
  const restam = marcas.filter((m) => alfaDaMarca(agora - m.nasceu, duracaoMin) > 0)
  return restam.length === marcas.length ? marcas : restam
}

export const useRastrosStore = create<RastrosState>((set, get) => ({
  porCena: new Map(),
  proximoId: 1,
  molhadas: new Map(),
  andar(cena, passos, configDoMapa, grid, pocas, agora) {
    const config = rastrosDe(configDoMapa)
    if (!config.ligado || passos.length === 0) return
    const estado = get()
    const antes = estado.porCena.get(cena) ?? SEM_MARCAS
    let marcas = vivas(antes, agora, config.duracaoMin)
    let proximoId = estado.proximoId
    const molhadas = new Map(estado.molhadas)
    for (const passo of passos) {
      const feito = marcarPasso(marcas, passo, config, { grid, pocas, agora, proximoId, molhada: molhadas.get(passo.ficha.id) ?? null })
      marcas = feito.marcas
      proximoId = feito.proximoId
      if (feito.molhada === null) molhadas.delete(passo.ficha.id)
      else molhadas.set(passo.ficha.id, feito.molhada)
    }
    const porCena = marcas === antes ? estado.porCena : new Map(estado.porCena).set(cena, marcas)
    set({ porCena, proximoId, molhadas })
  },
  limpar(cena) {
    const { porCena } = get()
    if (!porCena.has(cena)) return
    const sem = new Map(porCena)
    sem.delete(cena)
    set({ porCena: sem })
  },
  reset() {
    set({ porCena: new Map(), proximoId: 1, molhadas: new Map() })
  },
}))

/**
 * O MUNDO DA SALA COM OS RASTROS: cada cena servida leva as marcas dela (`HostScene.rastros`), por referência. Quem
 * recorta o que cada jogadora vê é a sessão. Sem marca nenhuma, o mundo volta o mesmo objeto.
 */
export function mundoComOsRastros(world: HostWorld): HostWorld {
  const { porCena } = useRastrosStore.getState()
  if (porCena.size === 0) return world
  const comRastros = (scene: HostScene): HostScene => {
    const marcas = porCena.get(scene.sceneId ?? CENA_SOLTA)
    return marcas === undefined || marcas.length === 0 ? scene : { ...scene, rastros: marcas }
  }
  return { ...world, open: comRastros(world.open), background: world.background.map(comRastros) }
}

// Toda abertura (outro mapa, ou a mesma aventura de novo) começa sem rastro: as marcas são da sessão que saiu.
const pararAoAbrir = subscribeToOpenings(() => useRastrosStore.getState().reset())

import.meta.hot?.dispose(() => pararAoAbrir())
