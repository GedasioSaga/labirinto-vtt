/**
 * A VIAGEM DOS VEÍCULOS (27/12/2026, `regras/veiculo/viagem.ts`): quais andam agora e o que cada cena de dentro sente. Só da
 * sessão: nada vai ao mapa, ao desfazer nem ao arquivo, e toda abertura zera. Quem mede é o vigia (`doApp/vigiaDaViagem.tsx`);
 * quem desenha no mapa do mestre, `pixi/canvas/desenho/renderersDoMapa.ts`; quem manda à jogadora é a sessão
 * (`net/viagemNoHost.ts`), pelo `mundoComAViagem`.
 */
import { create } from 'zustand'
import type { HostScene, HostWorld } from '../net/hostSession'
import type { RitmoDoVeiculo, ViagemDaCena } from '../regras/veiculo/viagem'
import { subscribeToOpenings } from './adventureStore'
import { cenaAbertaDaVida } from './vidaStore'

export interface ViagemState {
  /** O ritmo que vale para cada veículo com mapa de dentro, pelo id da ficha. O parado não está na lista. */
  ritmos: ReadonlyMap<string, RitmoDoVeiculo>
  /** O que cada cena de dentro sente, pelo id dela. */
  porCena: ReadonlyMap<string, ViagemDaCena>
  /** Troca só o que mudou de verdade: quem ouve não acorda à toa. */
  definir(ritmos: ReadonlyMap<string, RitmoDoVeiculo>, porCena: ReadonlyMap<string, ViagemDaCena>): void
  reset(): void
}

const emTexto = (lista: ReadonlyMap<string, unknown>): string => JSON.stringify([...lista])

export const useViagemStore = create<ViagemState>((set, get) => ({
  ritmos: new Map(),
  porCena: new Map(),
  definir(ritmos, porCena) {
    const antes = get()
    const mudou = { ...(emTexto(ritmos) === emTexto(antes.ritmos) ? {} : { ritmos }), ...(emTexto(porCena) === emTexto(antes.porCena) ? {} : { porCena }) }
    if (Object.keys(mudou).length > 0) set(mudou)
  },
  reset() {
    get().definir(new Map(), new Map())
  },
}))

/** O que a cena aberta no editor sente agora; `null` = nada anda em volta dela. */
export const viagemDaCenaAberta = ({ porCena }: Pick<ViagemState, 'porCena'> = useViagemStore.getState()): ViagemDaCena | null => porCena.get(cenaAbertaDaVida()) ?? null

/** O MUNDO DA SALA COM A VIAGEM: a cena de dentro leva o que sente (`HostScene.viagem`). Tudo parado = o mesmo mundo. */
export function mundoComAViagem(world: HostWorld): HostWorld {
  const { porCena } = useViagemStore.getState()
  if (porCena.size === 0) return world
  const comViagem = (scene: HostScene): HostScene => {
    const viagem = scene.sceneId === null ? undefined : porCena.get(scene.sceneId)
    return viagem === undefined ? scene : { ...scene, viagem }
  }
  return { ...world, open: comViagem(world.open), background: world.background.map(comViagem) }
}

const pararAoAbrir = subscribeToOpenings(() => useViagemStore.getState().reset())

import.meta.hot?.dispose(() => pararAoAbrir())
