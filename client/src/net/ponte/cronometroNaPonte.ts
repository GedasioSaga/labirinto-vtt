/**
 * CRONÔMETRO na ponte do mestre (plano das mecânicas novas, seção 5): leva a
 * lista da store (`stores/cronometroStore.ts`) a cada jogador pela regra pura
 * de `cronometroNoHost.ts`. Manda na hora em que o mestre mexe e, com algum
 * cronômetro na lista, confere a cada segundo quem trocou de cena, quem entrou
 * e quem precisa do reenvio de 10 s.
 *
 * O relógio só liga com cronômetro na lista: sem nenhum (os testes da ponte, a
 * mesa que não usa), nada roda. Quem dispara as ações do zero é o app
 * (`doApp/cronometroDoMestre.tsx`), não a ponte.
 *
 * A Visão de jogador lê outra lista (`lerCronometros`: a da mesa com o que a
 * lista "Ao acionar" mudou no teste por cima) e avisa quando ela muda fora da
 * store (`avisarCronometros`, depois de cada rodada da automação).
 */
import type { Cronometro } from '../../regras/cronometro'
import { useCronometroStore } from '../../stores/cronometroStore'
import { criarCronometroNoHost, type JogadorDoCronometro } from '../cronometroNoHost'
import type { HostResult, HostSession, HostWorld } from '../hostSession'

/** De quanto em quanto a ponte confere quem precisa da lista. */
export const PASSO_DO_CRONOMETRO_NA_PONTE_MS = 1_000

export interface ContextoDoCronometro {
  lerSessao: () => HostSession | null
  world: () => HostWorld
  now: () => number
  dispatch: (result: HostResult) => Promise<void>
  reportError: (context: string, error: unknown) => void
  /** A lista que esta ponte manda (`HostBridgeDeps.getCronometros`); ausente = a da store. */
  lerCronometros?: () => readonly Cronometro[]
}

export function criarCronometroNaPonte(ctx: ContextoDoCronometro) {
  const { lerSessao, world, now, dispatch, reportError } = ctx
  const lerLista = ctx.lerCronometros ?? (() => useCronometroStore.getState().lista)
  const noHost = criarCronometroNoHost()
  let relogio: ReturnType<typeof setInterval> | null = null

  const enviarCronometros = () => {
    const session = lerSessao()
    if (session === null) return
    const jogadores: JogadorDoCronometro[] = []
    for (const player of session.listPlayers(world())) {
      if (player.clientId === null || !player.connected || player.status !== 'playing') continue
      jogadores.push({ clientId: player.clientId, sceneId: player.sceneId ?? null })
    }
    const outbound = noHost.mensagens(lerLista(), jogadores, now())
    if (outbound.length === 0) return
    dispatch({ outbound }).catch((error: unknown) => reportError('cronometro', error))
  }

  const acertarRelogio = (algum: boolean) => {
    if (algum && relogio === null) relogio = setInterval(enviarCronometros, PASSO_DO_CRONOMETRO_NA_PONTE_MS)
    if (!algum && relogio !== null) {
      clearInterval(relogio)
      relogio = null
    }
  }

  useCronometroStore.subscribe((agora, antes) => {
    if (agora.lista === antes.lista) return
    // A lista que esvaziou ainda manda a vazia a quem via: o envio vem antes de parar o relógio.
    enviarCronometros()
    acertarRelogio(agora.lista.length > 0)
  })
  acertarRelogio(useCronometroStore.getState().lista.length > 0)

  return {
    /** Sala fechada: a próxima sala manda tudo de novo a quem entrar. */
    esquecerCronometros: () => noHost.esquecer(),
    /** A lista mudou fora da store (a do teste): manda já a quem vê (só sai o que mudou). */
    avisarCronometros: enviarCronometros,
  }
}
