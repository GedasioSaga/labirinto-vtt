/**
 * O MUNDO QUE MUDA (ideia 8): o motor, um só para os dois donos do mundo. O app do mestre
 * (`doApp/mundoQueMudaNoApp.ts`, sobre as stores do editor) e a Visão de jogador
 * (`visaoDeTeste/automacaoDeTeste.ts`, sobre a camada de teste) dão o `DonoDoMundoQueMuda`; o motor lê a ligação do
 * gatilho na cena dele, pergunta à regra pura (`regras/mundoQueMuda.ts`) o que muda com o mundo de agora, troca o
 * estado e grava as marcas da ligação (`antes`, `usado`) para a volta e o Desfazer.
 *
 * São os retornos `previaDoMundo`, `mudarOMundo` e `desfazerMudancaDoMundo` da ponte (`ponte/tiposDaPonte.ts`).
 */
import { avisoUsadoNoMapa, comUsoDoAviso } from '../regras/avisoDeUso'
import { ROTULO_MOBILIA } from '../lib/doMobilia/catalogo'
import { aplicarEstadoNoMapa, type EstadoDoMundo } from '../lib/estadoDoMundo'
import { coisasQueMudaram, gatilhoDepois, gatilhoDesfeito, linhaDaCoisa, objetoMudaOMundo, proximaMudanca, quemFicaPreso } from '../regras/mundoQueMuda'
import type { GatilhoDoMundo, MapData } from '../types/map'
import type { PedidoDoMundo } from './hostSession'
import type { MapTransform } from './playerChanges'
import type { MudancaDoMundoFeita, PreviaDoMundo } from './ponte/mundoQueMudaNaPonte'
import type { HostBridgeDeps } from './ponte/tiposDaPonte'
import { semQuemVaiNoTunel } from '../regras/ferrovia/naCena'

/** Uma cena que entra na conta do pedido: o nome que o mestre lê e o mapa como está. */
export interface CenaDaConta {
  nome: string
  map: MapData
}

/** Quem guarda o mundo: o app (as stores) ou a Visão de jogador (a camada de teste). */
export interface DonoDoMundoQueMuda {
  /** O mapa da cena do gatilho (ausente = a aberta); `null` = fora das carregadas. */
  mapaDaCena(sceneId: string | undefined): MapData | null
  estados(): readonly EstadoDoMundo[]
  /** Troca o estado em todas as cenas, com as fichas `fixas` paradas; `false` = o estado ou o valor não existe. */
  trocarEstado(estadoId: string, valor: string, fixas: ReadonlySet<string>): boolean
  /** Grava a marca da ligação na cena do gatilho (ausente = a aberta). */
  gravarMapa(sceneId: string | undefined, transform: MapTransform): void
  /** As cenas carregadas, para contar o que muda e quem fica presa (no mínimo a aberta). */
  cenasDaConta(): readonly CenaDaConta[]
}

export type MotorDoMundoQueMuda = Required<Pick<HostBridgeDeps, 'previaDoMundo' | 'mudarOMundo' | 'desfazerMudancaDoMundo'>>

interface GatilhoAchado {
  gatilho: GatilhoDoMundo
  /** Como o mestre chama o gatilho no aviso. */
  nome: string
}

function gatilhoNoMapa(map: MapData, origem: PedidoDoMundo['origem']): GatilhoAchado | null {
  if (origem.tipo === 'pino') {
    const pin = map.pins.find((p) => p.id === origem.id)
    if (pin === undefined || pin.kind !== 'alavanca' || pin.mudaOMundo === undefined) return null
    const nome = pin.description.trim()
    return { gatilho: pin.mudaOMundo, nome: nome === '' ? 'a alavanca' : nome }
  }
  const prop = map.props.find((p) => p.id === origem.id)
  if (prop === undefined || prop.mudaOMundo === undefined || !objetoMudaOMundo(prop.mobilia) || prop.mobilia === undefined) return null
  return { gatilho: prop.mudaOMundo, nome: ROTULO_MOBILIA[prop.mobilia].toLowerCase() }
}

/**
 * Só `antes` e `usado` mudam: o resto da ligação é do mestre, e a troca entra também nos passos do desfazer. Junto, o
 * aviso de que dá para usar (`regras/avisoDeUso.ts`), se é dos que somem depois de usados.
 */
function comMarcasDoGatilho(origem: PedidoDoMundo['origem'], novo: GatilhoDoMundo, avisoUsado: boolean): MapTransform {
  // A ligação do mestre com as marcas (`antes`, `usado`) de `novo`: a mesma conta do Desfazer.
  const marcar = (g: GatilhoDoMundo): GatilhoDoMundo => gatilhoDesfeito(g, novo)
  return (antes) => {
    const map = comUsoDoAviso(antes, origem, avisoUsado)
    if (origem.tipo === 'pino') {
      if (!map.pins.some((p) => p.id === origem.id && p.mudaOMundo !== undefined)) return map
      return { ...map, pins: map.pins.map((p) => (p.id === origem.id && p.mudaOMundo !== undefined ? { ...p, mudaOMundo: marcar(p.mudaOMundo) } : p)) }
    }
    if (!map.props.some((p) => p.id === origem.id && p.mudaOMundo !== undefined)) return map
    return { ...map, props: map.props.map((p) => (p.id === origem.id && p.mudaOMundo !== undefined ? { ...p, mudaOMundo: marcar(p.mudaOMundo) } : p)) }
  }
}

export function criarMotorDoMundoQueMuda(dono: DonoDoMundoQueMuda): MotorDoMundoQueMuda {
  const gatilhoNaCena = (pedido: PedidoDoMundo): GatilhoAchado | null => {
    const map = dono.mapaDaCena(pedido.sceneId)
    return map === null ? null : gatilhoNoMapa(map, pedido.origem)
  }

  const nomeDoEstado = (estadoId: string): string => dono.estados().find((e) => e.id === estadoId)?.nome ?? 'Estado'

  const preverMudanca = (pedido: PedidoDoMundo) => {
    const achado = gatilhoNaCena(pedido)
    if (achado === null) return null
    const proxima = proximaMudanca(achado.gatilho, dono.estados())
    if ('nada' in proxima) return null
    return { achado, proxima, mudanca: `${nomeDoEstado(proxima.estadoId)}: ${proxima.antes} → ${proxima.valor}` }
  }

  /**
   * A conta do pedido (volta 2): em cada cena carregada, o mapa como fica (`aplicarEstadoNoMapa`, a mesma troca do
   * painel de estados), as coisas que mudam e quem fica presa. Nada é gravado: é só para o mestre ler antes de decidir.
   */
  const contaDoPedido = (estadoId: string, valor: string, fichasDosJogadores: ReadonlySet<string>): Pick<PreviaDoMundo, 'quantas' | 'lista' | 'presos'> => {
    const porCena = dono.cenasDaConta().map(({ nome, map }) => {
      const depois = aplicarEstadoNoMapa(map, estadoId, valor)
      const fichas = semQuemVaiNoTunel(map).tokens.filter((t) => fichasDosJogadores.has(t.id)).map((t) => ({ x: t.x, y: t.y, nome: t.name, piso: t.piso ?? 0 }))
      return { nome, linhas: coisasQueMudaram(map, depois).map(linhaDaCoisa), presos: quemFicaPreso(map, depois, fichas) }
    })
    const comMudanca = porCena.filter((c) => c.linhas.length > 0)
    const comCena = comMudanca.length > 1
    return {
      quantas: comMudanca.reduce((soma, c) => soma + c.linhas.length, 0),
      lista: comMudanca.flatMap((c) => c.linhas.map((linha) => (comCena ? `${c.nome}: ${linha}` : linha))),
      presos: porCena.flatMap((c) => c.presos),
    }
  }

  return {
    previaDoMundo: (pedido, fichasDosJogadores): PreviaDoMundo | null => {
      const previa = preverMudanca(pedido)
      if (previa === null) return null
      const conta = contaDoPedido(previa.proxima.estadoId, previa.proxima.valor, fichasDosJogadores)
      return { perguntar: previa.achado.gatilho.perguntar, nome: previa.achado.nome, mudanca: previa.mudanca, ...conta }
    },

    mudarOMundo: (pedido, fixas): MudancaDoMundoFeita | null => {
      // Recalcula com o mundo DESTA hora: entre o puxão e o Deixar, o mestre ou outra alavanca podem ter mudado o estado.
      const previa = preverMudanca(pedido)
      if (previa === null) return null
      const { achado, proxima } = previa
      if (!dono.trocarEstado(proxima.estadoId, proxima.valor, fixas)) return null
      const mapa = dono.mapaDaCena(pedido.sceneId)
      const avisoJaUsado = mapa !== null && avisoUsadoNoMapa(mapa, pedido.origem)
      dono.gravarMapa(pedido.sceneId, comMarcasDoGatilho(pedido.origem, gatilhoDepois(achado.gatilho, proxima), true))
      return { avisoJaUsado, pedido, estadoId: proxima.estadoId, antes: proxima.antes, nome: achado.nome, mudanca: previa.mudanca, gatilhoAntes: achado.gatilho }
    },

    desfazerMudancaDoMundo: (feita, fixas) => {
      dono.trocarEstado(feita.estadoId, feita.antes, fixas)
      const achado = gatilhoNaCena(feita.pedido)
      if (achado !== null) dono.gravarMapa(feita.pedido.sceneId, comMarcasDoGatilho(feita.pedido.origem, gatilhoDesfeito(achado.gatilho, feita.gatilhoAntes), feita.avisoJaUsado))
    },
  }
}
