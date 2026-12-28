/**
 * O ECO DO MECANISMO na ponte (27/12/2026, `net/sessao/ecoNaSessao.ts`): todo caminho que mexe no mundo por uma alavanca ou por
 * um objeto (a porta direta, a lista "Ao acionar", o "Muda o mundo" e o "Acionar agora") passa por aqui na mesma ordem: guardar
 * o mapa de antes, gravar, `preparar`, difundir a tela nova e só então `soltar`. O `preparar` vem antes do broadcast porque a
 * luz de cada jogadora ainda é a da última vista. O mestre lê quem viu e quem ouviu, num aviso que troca de lugar com o anterior.
 */
import type { MapData } from '../../types/map'
import type { EcoDoMecanismo } from '../../types/mapa/eco'
import type { PecaDoMapa } from '../../regras/avisoDeUso'
import { ecoDaPeca, oQuePesaMudou } from '../../regras/ecoDoMecanismo'
import type { ToastSink } from '../avisosDaPonte'
import type { HostMapSource, HostResult, HostSession } from '../hostSession'
import { allScenes, toWorld } from '../sessao/mundoDaSessao'
import type { HostBridgeDeps } from './tiposDaPonte'

/** O eco de uma peça acionada, com a cena dela como estava antes. */
export interface PedidoDeEco {
  antes: MapData
  eco: EcoDoMecanismo
  /** Cena de FUNDO; ausente = a aberta. */
  sceneId?: string
}

export interface EcoPreparado {
  /** Quem viu ou ouviu: o "Você ouve uma porta abrir" do mundo que muda não repete para elas. */
  receberam: ReadonlySet<string>
  /** Depois do broadcast: as mensagens, a poeira na tela do mestre e o aviso dele. */
  soltar: () => void
}

/** Quem puxou, pela conexão do gesto ou pela jogadora (o mestre pode deixar depois). */
export type QuemPuxou = { clientId: string } | { playerId: string }

export interface EcoNaPonte {
  /** `null` = a peça não tem eco ligado (ou a cena não está carregada). Chamar ANTES de gravar a mudança. */
  pedidoDe: (origem: PecaDoMapa, sceneId?: string) => PedidoDeEco | null
  preparar: (pedido: PedidoDeEco | null) => EcoPreparado
  /** "O que lê quem puxou", no lugar do "Você puxou a alavanca". */
  frase: (quem: QuemPuxou, pedido: PedidoDeEco | null) => void
}

export interface ContextoDoEcoNaPonte {
  deps: HostBridgeDeps
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  world: () => HostMapSource
  dispatch: (result: HostResult) => Promise<void>
}

const NADA: EcoPreparado = { receberam: new Set(), soltar: () => undefined }
const juntar = new Intl.ListFormat('pt-BR', { type: 'conjunction' })

/** O que o mestre lê: "Eco: Bia viu, Caio e Duda ouviram." */
function textoDoEco(viram: readonly string[], ouviram: readonly string[]): string {
  const partes = [
    ...(viram.length === 0 ? [] : [`${juntar.format(viram)} ${viram.length === 1 ? 'viu' : 'viram'}`]),
    ...(ouviram.length === 0 ? [] : [`${juntar.format(ouviram)} ${ouviram.length === 1 ? 'ouviu' : 'ouviram'}`]),
  ]
  return partes.length === 0 ? 'Eco: ninguém perto.' : `Eco: ${partes.join(', ')}.`
}

export function criarEcoNaPonte({ deps, toastSink, lerSessao, world, dispatch }: ContextoDoEcoNaPonte): EcoNaPonte {
  const mapaDaCena = (sceneId: string | undefined): MapData | undefined => {
    const mundo = toWorld(world())
    return sceneId === undefined ? mundo.open.map : allScenes(mundo).find((cena) => cena.sceneId === sceneId)?.map
  }

  return {
    pedidoDe(origem, sceneId) {
      const antes = mapaDaCena(sceneId)
      const eco = antes === undefined ? null : ecoDaPeca(antes, origem)
      return antes === undefined || eco === null ? null : { antes, eco, ...(sceneId === undefined ? {} : { sceneId }) }
    },

    preparar(pedido) {
      const agora = pedido === null ? undefined : mapaDaCena(pedido.sceneId)
      if (pedido === null || agora === undefined || oQuePesaMudou(pedido.antes, agora).length === 0) return NADA
      const sessao = lerSessao()
      const { outbound, viram, ouviram } = sessao?.ecoDoMecanismo(pedido.antes, world(), pedido.eco) ?? { outbound: [], viram: [], ouviram: [] }
      return {
        receberam: new Set([...viram, ...ouviram]),
        soltar: () => {
          if (outbound.length > 0) void dispatch({ outbound })
          deps.mostrarEco?.(pedido)
          if (sessao === null) return
          const nomes = new Map(sessao.listPlayers().map(({ playerId, name }) => [playerId, name]))
          const comNome = (ids: readonly string[]) => ids.map((id) => nomes.get(id) ?? 'uma jogadora')
          toastSink.push('info', textoDoEco(comNome(viram), comNome(ouviram)), undefined, { chave: 'eco' })
        },
      }
    },

    frase(quem, pedido) {
      const frase = pedido?.eco.frase
      const sessao = lerSessao()
      if (frase === undefined || sessao === null) return
      const clientId = 'clientId' in quem ? quem.clientId : (sessao.listPlayers().find(({ playerId }) => playerId === quem.playerId)?.clientId ?? null)
      if (clientId !== null) void dispatch({ outbound: [{ clientId, msg: { type: 'pin.lever.answer', answer: 'pulled', frase } }] })
    },
  }
}
