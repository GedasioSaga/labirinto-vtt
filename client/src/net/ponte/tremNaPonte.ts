/** O TREM NA PONTE (28/12/2026, `net/sessao/trensNaSessao.ts`): o tique e o apito vão à sala sem difundir o mapa. */
import type { HostMapSource } from '../sessao/mundoDaSessao'
import type { HostResult } from '../sessao/resultadoDaSessao'
import type { HostSession } from '../contratoDaSessao'

export interface TremNaPonte {
  /** Os trens andaram um tique (`stores/trensStore.ts`): cada jogadora recebe só os vagões que vê. */
  notifyTremAndou(): void
  notifyTremApitou(apito: { sceneId: string; tremId: string; doMestre: boolean }): void
}

export interface ContextoDoTremNaPonte {
  lerSessao: () => HostSession | null
  world: () => HostMapSource
  dispatch: (result: HostResult) => Promise<void>
}

export function criarTremNaPonte({ lerSessao, world, dispatch }: ContextoDoTremNaPonte): TremNaPonte {
  const mandar = (resultado: HostResult | undefined): void => {
    if (resultado !== undefined && resultado.outbound.length > 0) void dispatch(resultado)
  }
  return {
    notifyTremAndou: () => mandar(lerSessao()?.tremAndou(world())),
    notifyTremApitou: ({ sceneId, tremId, doMestre }) => mandar(lerSessao()?.tremApitou(world(), sceneId, tremId, doMestre)),
  }
}
