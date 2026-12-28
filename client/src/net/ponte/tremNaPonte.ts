/** O TREM NA PONTE (28/12/2026, `net/sessao/trensNaSessao.ts`): o tique e o apito vão à sala sem difundir o mapa. */
import type { HostMapSource } from '../sessao/mundoDaSessao'
import type { QuemOTremAvisa } from '../sessao/trensNaSessao'
import type { HostResult } from '../sessao/resultadoDaSessao'
import type { HostSession } from '../contratoDaSessao'

/** O mapa que um trem acabou de gravar: a cena (`''` = o mapa solto) e as fichas que ele levou. */
export interface QuemOTremLevou {
  sceneId: string
  aBordo: readonly string[]
}

export interface TremNaPonte {
  /** Os trens andaram um tique (`stores/trensStore.ts`): cada jogadora recebe só os vagões que vê. */
  notifyTremAndou(): void
  notifyTremApitou(apito: { sceneId: string; tremId: string; doMestre: boolean }): void
  /** Há gente no trilho com o trem chegando: a cada uma, uma vez, só o aviso dela. */
  notifyTremAvisou(aviso: QuemOTremAvisa): void
  /** O mapa mudou só porque o trem andou com ele: a tela de quem vai a bordo sai já, e a dos colegas, uma por tarefa. */
  notifyTremLevou(levou: QuemOTremLevou): void
}

export interface ContextoDoTremNaPonte {
  lerSessao: () => HostSession | null
  world: () => HostMapSource
  dispatch: (result: HostResult) => Promise<void>
  difundirQuemFoiLevado: (levou: QuemOTremLevou) => void
}

export function criarTremNaPonte({ lerSessao, world, dispatch, difundirQuemFoiLevado }: ContextoDoTremNaPonte): TremNaPonte {
  const mandar = (resultado: HostResult | undefined): void => {
    if (resultado !== undefined && resultado.outbound.length > 0) void dispatch(resultado)
  }
  return {
    notifyTremAndou: () => mandar(lerSessao()?.tremAndou(world())),
    notifyTremApitou: ({ sceneId, tremId, doMestre }) => mandar(lerSessao()?.tremApitou(world(), sceneId, tremId, doMestre)),
    notifyTremAvisou: (aviso) => mandar(lerSessao()?.tremAvisou(world(), aviso)),
    notifyTremLevou: difundirQuemFoiLevado,
  }
}
