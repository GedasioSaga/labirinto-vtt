/**
 * O MUNDO QUE MUDA (ideia 8) no app do mestre: o adaptador das stores para o motor (`net/motorDoMundoQueMuda.ts`,
 * o mesmo da Visão de jogador). O gatilho acionado (pino de alavanca ou objeto) é lido NA CENA dele, e a troca vai
 * pela mesma porta do painel de estados (`trocarEstadoDoMundo`): todas as cenas carregadas mudam juntas, fora do
 * Ctrl+Z do mestre. O valor de antes fica guardado na ligação (para a volta), também fora do Ctrl+Z.
 *
 * São os retornos `previaDoMundo`, `mudarOMundo`, `desfazerMudancaDoMundo` e `percebemDoMundo` da ponte
 * (`net/ponte/tiposDaPonte.ts`).
 */
import type { MapData } from '../types/map'
import { useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { PERCEBEM_PADRAO, type PercebemDoMundo } from '../regras/mundoQueMuda'
import { criarMotorDoMundoQueMuda, type CenaDaConta, type DonoDoMundoQueMuda } from '../net/motorDoMundoQueMuda'
import type { HostBridgeDeps } from '../net/ponte/tiposDaPonte'

/** O mapa da cena do gatilho: a aberta, ou a de fundo já carregada. */
function mapaDaCena(sceneId: string | undefined): MapData | null {
  if (sceneId === undefined) return useMapStore.getState().map
  const slot = useAdventureStore.getState().cache[sceneId]
  return slot?.status === 'ok' ? slot.map : null
}

/** As cenas carregadas com o nome da aventura; sem nenhuma (mapa solto), só a aberta. */
function cenasDaConta(): CenaDaConta[] {
  const aventura = useAdventureStore.getState()
  const carregadas = aventura.cenasDaRotina()
  if (carregadas.length === 0) {
    const map = useMapStore.getState().map
    return [{ nome: map.name, map }]
  }
  return carregadas.map(({ sceneId, map }) => ({ nome: aventura.adventure?.scenes.find((s) => s.id === sceneId)?.name ?? map.name, map }))
}

const donoDoApp: DonoDoMundoQueMuda = {
  mapaDaCena,
  estados: () => useAdventureStore.getState().adventure?.estados ?? [],
  trocarEstado: (estadoId, valor, fixas) => useAdventureStore.getState().trocarEstadoDoMundo(estadoId, valor, fixas) !== null,
  gravarMapa: (sceneId, transform) => {
    if (sceneId === undefined) useMapStore.getState().applyPlayerChange(transform)
    else useAdventureStore.getState().applyPlayerChangeToBackgroundScene(sceneId, transform)
  },
  cenasDaConta,
}

/** Ausente na aventura = o padrão (a luz avisa, ouvem portas até 6 casas): é o que valia antes das opções. */
export function percebemDaAventura(): PercebemDoMundo {
  return useAdventureStore.getState().adventure?.percebemDoMundo ?? PERCEBEM_PADRAO
}

export const mundoQueMudaNoApp: Pick<HostBridgeDeps, 'previaDoMundo' | 'mudarOMundo' | 'desfazerMudancaDoMundo' | 'percebemDoMundo'> = {
  ...criarMotorDoMundoQueMuda(donoDoApp),
  percebemDoMundo: percebemDaAventura,
}
