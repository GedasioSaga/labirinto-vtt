/**
 * A saída da ponte para os jogadores: o `net_send` em ordem por conexão (com
 * gzip para quem aceita e as mídias liberadas junto), o `dispatch` de cada
 * resultado da sessão (que anota no espelho o que cada tela recebeu) e o
 * esquecer da tela de quem saiu. Falha de envio vira aviso, nunca silêncio.
 * Saiu do `createHostBridge` (Fase 3).
 */
import { comAVisaoNoFio } from '../../lib/fogFilter'
import { useMiraNaMesa } from '../../stores/batalha/miraNaMesa'
import type { HostResult, HostSession } from '../hostSession'
import { midiasDaMensagem } from '../liberacaoDosSons'
import type { ApelidosDoVulto } from '../apelidosDoVulto'
import { criarSaidaEmOrdem } from '../pacoteComprimido'
import type { PlayerScreens } from '../playerScreens'
import type { HostBridgeDeps } from './tiposDaPonte'

/**
 * O que a saída lê da ponte. A sessão (`let` do `createHostBridge`) entra como
 * `lerSessao`, lida a cada envio: a falha chega depois, talvez com a sala já
 * fechada ou reaberta.
 */
export interface ContextoDaSaida {
  deps: HostBridgeDeps
  /** O `isTauri` do `@tauri-apps/api/core` (só o `hostBridge.ts` importa o Tauri). */
  isTauri: () => boolean
  lerSessao: () => HostSession | null
  screens: PlayerScreens
  notifyScreens: () => void
  gzipClients: Set<string>
  notifyPinCluesIfChanged: () => void
  notifyPlayersIfChanged: () => void
  /** A CIDADE EM PEDAÇOS (P35): marca o próximo pedaço de quem ainda não tem a cidade toda (`difusaoNaPonte.ts`). */
  completarTelas: () => void
  reportError: (context: string, error: unknown) => void
  /** O vulto sai com id próprio (`net/apelidosDoVulto.ts`): a última coisa antes do fio. O espelho e a sessão ficam com o do mapa. */
  apelidos: ApelidosDoVulto
}

export function criarSaidaNaPonte(ctx: ContextoDaSaida) {
  const { deps, isTauri, lerSessao, screens, notifyScreens, gzipClients, notifyPinCluesIfChanged, notifyPlayersIfChanged, completarTelas, reportError, apelidos } = ctx
  /** Quem pede algo ao mestre, na última saída. */
  let pedindoAntes = ''

  /**
   * Um `net_send` por mensagem, na ordem. Para quem aceita gzip, a mensagem
   * grande vai comprimida (`pacoteComprimido.ts`) e as de trás esperam por
   * ela. Nunca rejeita: falha vira toast.
   *
   * No app (18/11/2026), TODA mensagem espera a anterior do mesmo jogador chegar ao servidor: sem isso o
   * `batalha.estado` passava na frente do mapa da entrada, a tela em espera o descartava e, depois do F5,
   * o jogador ficava sem a batalha até a vez andar.
   */
  const porNaFila = criarSaidaEmOrdem((clientId, carga, original) => {
    // A sessão de AGORA: a falha chega depois, talvez com a sala já fechada ou reaberta.
    const owner = lerSessao()
    // SONS AO VIVO (F5): o áudio que ESTA mensagem entrega a ESTA conexão sai liberado no mesmo envio
    // (o servidor só serve `/sons/<id>` ao liberado). Sem áudio, sem o campo: o Rust de antes ignora.
    // Lido da mensagem original, não do envelope `{gz}`: o convite da dança (F5d) vai comprimido e libera a música.
    const liberar = midiasDaMensagem(original)
    return deps.invoke('net_send', liberar.length > 0 ? { clientId, msg: carga, liberar } : { clientId, msg: carga }).then(
      () => undefined,
      (error: unknown) => {
        // Tela que não chegou: o próximo broadcast manda a inteira, e não um
        // `patch` em cima de uma tela que o jogador não tem. O envelope gzip só
        // leva mensagem grande (a tela, na prática): perdido, vale o mesmo.
        const type: unknown = Reflect.get(carga, 'type')
        if (type === 'snapshot' || type === 'patch' || Reflect.has(carga, 'gz')) lerSessao()?.forgetView(clientId)
        // A conexão segue aberta mas a mensagem se perdeu: sem isto o host
        // contaria o recorte como entregue e a tela do jogador ficaria velha
        // até a cena DELE mudar.
        if (owner !== null && owner === lerSessao()) owner.sendFailed(clientId)
        // BATALHA: o recorte da ordem (ou os aliados, ou o `null` do fim) que se perdeu sai de novo no
        // próximo broadcast. Sem isto o host o contava como entregue, e o jogador ficava sem a batalha
        // (ou sem a caixa REAÇÃO do golpe) até ela mudar de novo.
        const tipoDaPerdida: unknown = Reflect.get(original, 'type')
        const eraDaBatalha = typeof tipoDaPerdida === 'string' && (tipoDaPerdida.startsWith('batalha.') || tipoDaPerdida.startsWith('batalhaDBT.'))
        if (eraDaBatalha && owner !== null && owner === lerSessao()) owner.faixaDaBatalhaPerdida(clientId, 'incerta')
        reportError('Falha ao enviar para jogador', error)
      },
    )
  }, { sempreEmFila: deps.enviosEmFila ?? isTauri() })
  const sendToClient = (clientId: string, msg: object, gzip: boolean): Promise<void> => porNaFila(clientId, apelidos.naSaida(clientId, msg), gzip)

  /** Envia tudo; a promise nunca rejeita — falha vira toast, nunca silêncio. */
  const dispatch = (result: HostResult): Promise<void> => {
    // O espelho anota o que SAI, na ordem em que sai: é o que o jogador recebe.
    let screensChanged = false
    for (const { clientId, msg } of result.outbound) {
      if (screens.record(clientId, msg)) screensChanged = true
      // BATALHA: a tela apaga a faixa da batalha ao ler o `scene.changed`. No atalho (pino na MESMA cena)
      // o recorte seguinte sai igual ao de antes e não era reenviado: o jogador ficava fora da batalha.
      if (msg.type === 'scene.changed') lerSessao()?.faixaDaBatalhaPerdida(clientId, 'vazia')
    }
    if (screensChanged) notifyScreens()
    // Fase D do alcance: as miras dos jogadores (a mesma lista enquanto nada muda) vão ao chão do mestre.
    const session = lerSessao()
    if (session !== null) useMiraNaMesa.getState().trocar(session.mirasDosJogadores())
    // Todo recorte e toda leitura passam por aqui: o painel Pistas acompanha
    // o que SAI (recebeu) e o que o jogador abriu (leu), sem esperar nada.
    notifyPinCluesIfChanged()
    // O "Pedindo" do Grupo: a resposta do mestre a um pedido sai por aqui e pode não mudar mais nada na mesa.
    const pedindo = (session?.listPlayers() ?? []).filter((player) => player.pedindo === true).map((player) => player.playerId).join()
    if (pedindo !== pedindoAntes) {
      pedindoAntes = pedindo
      notifyPlayersIfChanged()
    }
    completarTelas()
    // A visão sai em pixel inteiro (`lib/nevoa/visaoNoFio.ts`): o espelho acima e a sessão ficam com a exata.
    const envios = result.outbound.map(({ clientId, msg }) => sendToClient(clientId, comAVisaoNoFio(msg), gzipClients.has(clientId)))
    // E5b dos itens: a resposta da mochila (fora do `HostMessage`) vai na mesma fila da conexão, depois do resto.
    const daMochila = result.respostaDaMochila
    if (daMochila !== undefined) envios.push(sendToClient(daMochila.clientId, daMochila.msg, gzipClients.has(daMochila.clientId)))
    // N1 da troca com NPC: a resposta do pedido ao NPC (`protocoloDaTroca.ts`), no mesmo caminho.
    const daTroca = result.respostaDaTroca
    if (daTroca !== undefined) envios.push(sendToClient(daTroca.clientId, daTroca.msg, gzipClients.has(daTroca.clientId)))
    // Ficou da F3 dos itens: o "Dar a…"/"Pagar a…" que chegou cedo volta a quem pediu (`protocoloDoDevagar.ts`), que reenvia.
    const devagar = result.darDevagar
    if (devagar !== undefined) envios.push(sendToClient(devagar.clientId, devagar.msg, gzipClients.has(devagar.clientId)))
    // N2: "Hector 2 te entregou …" (`protocoloDaTroca.ts`), também fora do `HostMessage`.
    for (const entrega of result.avisosDaEntrega ?? []) envios.push(sendToClient(entrega.clientId, entrega.msg, gzipClients.has(entrega.clientId)))
    return Promise.all(envios).then(() => undefined)
  }

  /** A conexão acabou (caiu ou foi expulsa): a tela dela sai do espelho. */
  const forgetScreen = (clientId: string) => {
    apelidos.esquecer(clientId)
    if (screens.forget(clientId)) notifyScreens()
  }

  return { dispatch, forgetScreen }
}
