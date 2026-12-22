/**
 * A IMAGEM DE FUNDO na ponte do mestre (22/12/2026, item 27b): pergunta à sessão quais casas da imagem cada jogadora pode
 * receber (`sessao/fundoNaSessao.ts`), corta (`lib/fundo/cortadorDoFundo.ts`) e manda, uma folha por vez, para a mesa não
 * engasgar. O relógio só liga com imagem liberada em alguma cena, a aberta no editor ou uma de fundo: com o grupo dividido, a
 * jogadora pode estar numa cena que o mestre não olha.
 */
import { criarCortadorDoFundo } from '../../lib/fundo/cortadorDoFundo'
import { fundoQueVaiAoJogador } from '../../lib/fundoDoJogador'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import type { HostResult, HostSession, HostWorld } from '../hostSession'
import type { PedidoDeFundo } from '../sessao/fundoNaSessao'

/** De quanto em quanto confere, com imagem na cena aberta. */
export const PASSO_DO_FUNDO_MS = 250
const PASSO_ENCHENDO_MS = 30
/** O começo do aviso ao mestre. */
const ASSUNTO = 'Imagem de fundo para os jogadores'
const ESPERA_DEPOIS_DA_FALHA_MS = 5_000

export interface ContextoDoFundoNaPonte {
  lerSessao: () => HostSession | null
  world: () => HostWorld
  dispatch: (result: HostResult) => Promise<void>
  reportError: (context: string, error: unknown) => void
}

export interface FundoNaPonte {
  /** Sala fechada: nada fica agendado. */
  esquecerFundo: () => void
}

/** A cena aberta ou qualquer uma de fundo. Lê as stores, e não o `world()`: roda a cada mudança de um arrasto. */
function algumaCenaComFundo(): boolean {
  if (fundoQueVaiAoJogador(useMapStore.getState().map) !== null) return true
  const { cache, activeSceneId } = useAdventureStore.getState()
  return Object.entries(cache).some(([sceneId, slot]) => sceneId !== activeSceneId && slot.status === 'ok' && fundoQueVaiAoJogador(slot.map) !== null)
}

export function criarFundoNaPonte(ctx: ContextoDoFundoNaPonte): FundoNaPonte {
  const { lerSessao, world, dispatch, reportError } = ctx
  let relogio: ReturnType<typeof setInterval> | null = null
  let agendado: ReturnType<typeof setTimeout> | null = null
  let mandando = false
  /** Alguém pode ter imagem na tela: a chave que desligou ainda manda apagar antes de o relógio parar. */
  let alguemTem = false
  /** Depois de uma falha, só tenta de novo a partir desta hora, e o mestre é avisado uma vez. */
  let tentarDepoisDe = 0

  const mandar = async (session: HostSession, pedido: PedidoDeFundo): Promise<void> => {
    try {
      const msg = await cortador.folha(pedido)
      if (msg === null) throw new Error('não deu para cortar os pedaços deles.')
      if (lerSessao() !== session) return
      await dispatch({ outbound: [{ clientId: pedido.clientId, msg }] })
      tentarDepoisDe = 0
    } catch (error) {
      session.esquecerFundoDe(pedido.clientId)
      if (tentarDepoisDe === 0) reportError(ASSUNTO, error)
      tentarDepoisDe = Date.now() + ESPERA_DEPOIS_DA_FALHA_MS
    }
  }

  const passo = async (): Promise<void> => {
    const session = lerSessao()
    if (session === null || mandando || Date.now() < tentarDepoisDe) return
    mandando = true
    const pedidos = session.fundoAMandar(world(), cortador.pronta)
    for (const pedido of pedidos) await mandar(session, pedido)
    mandando = false
    if (pedidos.length > 0) logo()
    alguemTem = algumaCenaComFundo() && (alguemTem || pedidos.length > 0)
    acertarRelogio()
  }

  /** Enquanto falta casa, a próxima folha sai logo: a primeira tela dela não pode encher aos poucos. */
  const logo = (): void => {
    if (agendado !== null) return
    agendado = setTimeout(() => {
      agendado = null
      void passo()
    }, PASSO_ENCHENDO_MS)
  }

  const cortador = criarCortadorDoFundo(logo, () => reportError(ASSUNTO, new Error('o arquivo não abriu, e eles veem só a cor do mapa.')))

  const acertarRelogio = (): void => {
    const precisa = alguemTem || algumaCenaComFundo()
    if (precisa && relogio === null) relogio = setInterval(() => void passo(), PASSO_DO_FUNDO_MS)
    if (!precisa && relogio !== null) {
      clearInterval(relogio)
      relogio = null
    }
  }

  useMapStore.subscribe((agora, antes) => {
    if (agora.map !== antes.map) acertarRelogio()
  })
  useAdventureStore.subscribe((agora, antes) => {
    if (agora.cache !== antes.cache || agora.activeSceneId !== antes.activeSceneId) acertarRelogio()
  })
  acertarRelogio()

  return {
    esquecerFundo: () => {
      if (agendado !== null) clearTimeout(agendado)
      agendado = null
      alguemTem = false
    },
  }
}
