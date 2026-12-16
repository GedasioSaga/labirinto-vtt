/**
 * O MUNDO QUE MUDA (ideia 8) no app do mestre: o gatilho acionado (pino de alavanca ou objeto) é lido NA CENA dele,
 * a regra pura (`regras/mundoQueMuda.ts`) diz o que muda com o mundo de agora, e a troca vai pela mesma porta do
 * painel de estados (`trocarEstadoDoMundo`): todas as cenas carregadas mudam juntas, fora do Ctrl+Z do mestre.
 * O valor de antes fica guardado na ligação (para a volta), também fora do Ctrl+Z.
 *
 * São os retornos `previaDoMundo`, `mudarOMundo` e `desfazerMudancaDoMundo` da ponte (`net/ponte/tiposDaPonte.ts`).
 */
import type { GatilhoDoMundo, MapData } from '../types/map'
import { useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { ROTULO_MOBILIA } from '../lib/doMobilia/catalogo'
import { gatilhoDepois, gatilhoDesfeito, objetoMudaOMundo, proximaMudanca } from '../regras/mundoQueMuda'
import type { HostBridgeDeps } from '../net/ponte/tiposDaPonte'
import type { MudancaDoMundoFeita, PreviaDoMundo } from '../net/ponte/mundoQueMudaNaPonte'
import type { PedidoDoMundo } from '../net/hostSession'

interface GatilhoAchado {
  gatilho: GatilhoDoMundo
  /** Como o mestre chama o gatilho no aviso. */
  nome: string
}

/** O mapa da cena do gatilho: a aberta, ou a de fundo já carregada. */
function mapaDaCena(sceneId: string | undefined): MapData | null {
  if (sceneId === undefined) return useMapStore.getState().map
  const slot = useAdventureStore.getState().cache[sceneId]
  return slot?.status === 'ok' ? slot.map : null
}

function gatilhoNaCena(pedido: PedidoDoMundo): GatilhoAchado | null {
  const map = mapaDaCena(pedido.sceneId)
  if (map === null) return null
  if (pedido.origem.tipo === 'pino') {
    const pin = map.pins.find((p) => p.id === pedido.origem.id)
    if (pin === undefined || pin.kind !== 'alavanca' || pin.mudaOMundo === undefined) return null
    const nome = pin.description.trim()
    return { gatilho: pin.mudaOMundo, nome: nome === '' ? 'a alavanca' : nome }
  }
  const prop = map.props.find((p) => p.id === pedido.origem.id)
  if (prop === undefined || prop.mudaOMundo === undefined || !objetoMudaOMundo(prop.mobilia) || prop.mobilia === undefined) return null
  return { gatilho: prop.mudaOMundo, nome: ROTULO_MOBILIA[prop.mobilia].toLowerCase() }
}

/** Só `antes` e `usado` mudam: o resto da ligação é do mestre, e a troca entra também nos passos do desfazer. */
function comMarcasDoGatilho(map: MapData, origem: PedidoDoMundo['origem'], novo: GatilhoDoMundo): MapData {
  const marcar = (g: GatilhoDoMundo): GatilhoDoMundo => {
    const { antes: _a, usado: _u, ...base } = g
    return { ...base, ...(novo.antes === undefined ? {} : { antes: novo.antes }), ...(novo.usado === true ? { usado: true as const } : {}) }
  }
  if (origem.tipo === 'pino') {
    if (!map.pins.some((p) => p.id === origem.id && p.mudaOMundo !== undefined)) return map
    return { ...map, pins: map.pins.map((p) => (p.id === origem.id && p.mudaOMundo !== undefined ? { ...p, mudaOMundo: marcar(p.mudaOMundo) } : p)) }
  }
  if (!map.props.some((p) => p.id === origem.id && p.mudaOMundo !== undefined)) return map
  return { ...map, props: map.props.map((p) => (p.id === origem.id && p.mudaOMundo !== undefined ? { ...p, mudaOMundo: marcar(p.mudaOMundo) } : p)) }
}

function gravarGatilho(pedido: PedidoDoMundo, novo: GatilhoDoMundo): void {
  const transform = (map: MapData) => comMarcasDoGatilho(map, pedido.origem, novo)
  if (pedido.sceneId === undefined) useMapStore.getState().applyPlayerChange(transform)
  else useAdventureStore.getState().applyPlayerChangeToBackgroundScene(pedido.sceneId, transform)
}

function nomeDoEstado(estadoId: string): string {
  return useAdventureStore.getState().adventure?.estados?.find((e) => e.id === estadoId)?.nome ?? 'Estado'
}

function preverMudanca(pedido: PedidoDoMundo) {
  const achado = gatilhoNaCena(pedido)
  if (achado === null) return null
  const proxima = proximaMudanca(achado.gatilho, useAdventureStore.getState().adventure?.estados ?? [])
  if ('nada' in proxima) return null
  return { achado, proxima, mudanca: `${nomeDoEstado(proxima.estadoId)}: ${proxima.antes} → ${proxima.valor}` }
}

export const mundoQueMudaNoApp: Pick<HostBridgeDeps, 'previaDoMundo' | 'mudarOMundo' | 'desfazerMudancaDoMundo'> = {
  previaDoMundo: (pedido): PreviaDoMundo | null => {
    const previa = preverMudanca(pedido)
    return previa === null ? null : { perguntar: previa.achado.gatilho.perguntar, nome: previa.achado.nome, mudanca: previa.mudanca }
  },

  mudarOMundo: (pedido, fixas): MudancaDoMundoFeita | null => {
    // Recalcula com o mundo DESTA hora: entre o puxão e o Deixar, o mestre ou outra alavanca podem ter mudado o estado.
    const previa = preverMudanca(pedido)
    if (previa === null) return null
    const { achado, proxima } = previa
    if (useAdventureStore.getState().trocarEstadoDoMundo(proxima.estadoId, proxima.valor, fixas) === null) return null
    gravarGatilho(pedido, gatilhoDepois(achado.gatilho, proxima))
    return { pedido, estadoId: proxima.estadoId, valor: proxima.valor, antes: proxima.antes, nome: achado.nome, mudanca: previa.mudanca, gatilhoAntes: achado.gatilho }
  },

  desfazerMudancaDoMundo: (feita, fixas) => {
    useAdventureStore.getState().trocarEstadoDoMundo(feita.estadoId, feita.antes, fixas)
    const achado = gatilhoNaCena(feita.pedido)
    if (achado !== null) gravarGatilho(feita.pedido, gatilhoDesfeito(achado.gatilho, feita.gatilhoAntes))
  },
}
