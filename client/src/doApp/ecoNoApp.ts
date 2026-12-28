/**
 * O ECO DO MECANISMO no app do mestre (27/12/2026, `net/ponte/ecoNaPonte.ts`): o que a alavanca moveu solta poeira também na
 * tela dele, e assusta os NPCs quando ele pediu. Serve à ponte (a jogadora puxou) e ao "Acionar agora" com a sala fechada.
 */
import { ALCANCE_DO_ECO, COISAS_NO_ECO, oQuePesaMudou } from '../regras/ecoDoMecanismo'
import type { HostBridgeDeps } from '../net/ponte/tiposDaPonte'
import type { PedidoDeEco } from '../net/ponte/ecoNaPonte'
import { useAdventureStore } from '../stores/adventureStore'
import { useEcoStore } from '../stores/ecoStore'
import { useMapStore } from '../stores/mapStore'
import { useVidaStore } from '../stores/vidaStore'

/** Chamar depois de gravar: compara o mapa de antes, guardado no pedido, com o de agora. */
export function mostrarEcoNoEditor({ antes, eco, sceneId }: PedidoDeEco): void {
  const { cache, activeSceneId } = useAdventureStore.getState()
  const naAberta = sceneId === undefined || sceneId === activeSceneId
  const slot = sceneId === undefined ? undefined : cache[sceneId]
  const agora = naAberta ? useMapStore.getState().map : slot?.status === 'ok' ? slot.map : null
  if (agora === null) return
  const coisas = oQuePesaMudou(antes, agora)

  if (naAberta && eco.semLugar !== true) {
    for (const piso of new Set(coisas.map((coisa) => coisa.piso))) {
      useEcoStore.getState().ecoar({
        id: `eco-${crypto.randomUUID()}`,
        mapId: agora.id,
        piso,
        vaos: coisas.filter((coisa) => coisa.piso === piso).slice(0, COISAS_NO_ECO).map(({ vao }) => vao),
        poeira: eco.poeira,
        tremor: eco.tremor,
        som: eco.som,
        inicio: performance.now(),
      })
    }
  }

  if (eco.npcs !== true) return
  for (const { ponto, piso } of coisas.slice(0, COISAS_NO_ECO)) {
    useVidaStore.getState().barulho(ponto, { alcance: eco.alcance ?? ALCANCE_DO_ECO.padrao, piso, sceneId, jogadoresQueOuviram: [], modo: 'ouvem' })
  }
}

export const ecoNoApp: Pick<HostBridgeDeps, 'mostrarEco'> = { mostrarEco: mostrarEcoNoEditor }
