/**
 * A DATA do calendário na ponte do mestre (22/12/2026, item 44): leva a data da store da aventura a quem está em jogo, pela
 * regra pura de `campanha/dataNoHost.ts`. Manda na hora em que a data muda e, enquanto o mestre a mostra, confere a cada
 * segundo quem entrou. Sem data à vista, nada roda.
 *
 * Vale também na Visão de jogador: é nela que o mestre confere o que a mesa lê. A ponte dela morre a cada ficha trocada, e por
 * isso solta a store ao fechar; a da mesa é uma só, abre e fecha a sala, e continua ouvindo.
 */
import { useAdventureStore } from '../../stores/adventureStore'
import { criarDataNoHost, dataParaAMesa } from '../campanha/dataNoHost'
import type { ContextoDaCampanha } from './campanhaNaPonte'

/** De quanto em quanto a ponte confere quem entrou. */
const PASSO_DA_DATA_NA_PONTE_MS = 1_000

export function criarDataNaPonte({ lerSessao, world, dispatch, reportError, registrar }: ContextoDaCampanha): { esquecerData: () => void } {
  const noHost = criarDataNoHost()
  let relogio: ReturnType<typeof setInterval> | null = null
  const lerData = () => dataParaAMesa(useAdventureStore.getState().adventure?.agenda)

  const enviarData = () => {
    const session = lerSessao()
    if (session === null) return
    const emJogo = session.listPlayers(world()).flatMap(({ clientId, connected, status }) => (clientId !== null && connected && status === 'playing' ? [clientId] : []))
    const outbound = noHost.mensagens(lerData(), emJogo)
    if (outbound.length === 0) return
    dispatch({ outbound }).catch((error: unknown) => reportError('data', error))
  }

  const pararRelogio = () => {
    if (relogio !== null) clearInterval(relogio)
    relogio = null
  }

  const acertarRelogio = () => {
    if (lerData() === null) pararRelogio()
    else if (relogio === null) relogio = setInterval(enviarData, PASSO_DA_DATA_NA_PONTE_MS)
  }

  const soltarAStore = useAdventureStore.subscribe((agora, antes) => {
    if (agora.adventure?.agenda === antes.adventure?.agenda) return
    // A data escondida ainda manda o `null` a quem a via: o envio vem antes de parar o relógio.
    enviarData()
    acertarRelogio()
  })
  acertarRelogio()

  return {
    esquecerData: () => {
      noHost.esquecer()
      if (registrar) return
      soltarAStore()
      pararRelogio()
    },
  }
}
