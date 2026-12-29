/**
 * A chegada e a queda dos jogadores no mapa do mestre: o aviso de quem entrou
 * (pelo código, pela conta ou pelo nome), as fichas postas para quem chegou sem
 * ficha, os nomes vistos (gravados com atraso), o assento retomado e o aviso de
 * quem caiu (juntado num só, `DROP_ANNOUNCE_DELAY_MS` depois) e de quem voltou.
 * Saiu do `createHostBridge` (Fase 3).
 */
import { gravarJogadoresVistos, lerJogadoresVistos, registrarVistos, type JogadorVisto } from '../../lib/livros/jogadoresVistos'
import { reclaimText } from '../../lib/savedTable'
import { tamanhoPadraoDaCena } from '../../lib/tamanhoAoEntrar'
import { findTokenSpawn, tokenRadiusFor } from '../../lib/tokenPlacement'
import { casaCobreOPonto, comAsCasasDeParede } from '../../regras/cidade/paredes'
import { useLivroDaMesaStore } from '../../stores/livroDaMesaStore'
import type { ToastExtras } from '../../stores/toastStore'
import type { Token } from '../../types/map'
import type { ToastSink } from '../avisosDaPonte'
import type { ContaEntrou, FichasPeloNome, HostResult, HostSession, HostWorld, PartesDoBroadcast, PersonagemSemToken, ReclaimedSeat } from '../hostSession'
import { DROP_ANNOUNCE_DELAY_MS, VISTOS_DEBOUNCE_MS } from './limitesDaPonte'
import { accountJoinText, dropText, namedJoinText, namedTakenText, noTokenText } from './textosDaPonte'
import type { HostBridgeDeps } from './tiposDaPonte'

/**
 * O que as entradas e as quedas leem da ponte. A sessão (`let` do
 * `createHostBridge`) entra como `lerSessao`; as quedas pendentes e o timer
 * delas moram aqui.
 */
export interface ContextoDasEntradas {
  deps: HostBridgeDeps
  /** O `isTauri` do `@tauri-apps/api/core` (só o `hostBridge.ts` importa o Tauri). */
  isTauri: () => boolean
  now: () => number
  toastSink: ToastSink
  pushJoinToast: (text: string, extras?: ToastExtras) => string
  waitingJoinToasts: Map<string, string>
  lerSessao: () => HostSession | null
  world: () => HostWorld
  notifyPlayersIfChanged: () => void
  dispatch: (result: HostResult) => Promise<void>
  broadcastNow: (partes?: PartesDoBroadcast) => void
  scheduleMyNotesSave: () => void
}

export function criarEntradasEQuedasNaPonte(ctx: ContextoDasEntradas) {
  const {
    deps,
    isTauri,
    now,
    toastSink,
    pushJoinToast,
    waitingJoinToasts,
    lerSessao,
    world,
    notifyPlayersIfChanged,
    dispatch,
    broadcastNow,
    scheduleMyNotesSave,
  } = ctx

  /**
   * Alguém chegou: o mestre precisa saber SEM ir conferir o painel Jogo, que
   * costuma estar na aba inativa enquanto ele desenha. Só para conexão que
   * acabou de entrar — join recusado não cria jogador e não acha registro aqui.
   *
   * Não há aviso de código errado: o servidor Rust confere o código e recusa o
   * errado antes de repassar qualquer coisa ao TS (server.rs, `await_join`),
   * então um aviso disparado daqui nunca apareceria no app real. Avisar o
   * mestre exige o Rust emitir um evento próprio nessa recusa.
   */
  const announceJoin = (clientId: string, offlineBefore: ReadonlySet<string>) => {
    const session = lerSessao()
    const player = session?.listPlayers().find((p) => p.clientId === clientId)
    if (player === undefined) return
    if (offlineBefore.has(player.playerId)) {
      announceReturn(player.playerId, player.name)
      return
    }
    if (player.status !== 'waiting') {
      pushJoinToast(`${player.name} voltou para a mesa online.`)
      return
    }
    // A chave mantém um aviso só de quem entra e sai: com botão, o texto igual já não junta os dois.
    waitingJoinToasts.set(
      player.playerId,
      pushJoinToast(`${player.name} entrou e está sem personagem. Abra o Grupo, no livro da mesa, para atribuir um.`, {
        chave: `sem-personagem:${player.playerId}`,
        actions: [{ label: 'Ir para Grupo', run: () => useLivroDaMesaStore.getState().levarAPagina('grupo') }],
      }),
    )
  }

  /** CONTAS: "Ana entrou com a conta e recebeu Lírio" — as fichas dos personagens que o mestre deu à conta. */
  const announceAccountJoin = (entrou: ContaEntrou) => {
    const w = world()
    const names = entrou.tokenIds.map((tokenId) => [w.open, ...w.background].flatMap((scene) => scene.map.tokens).find((t) => t.id === tokenId)?.name ?? tokenId)
    pushJoinToast(accountJoinText(entrou.nome, names))
  }

  /** O nome de cada token, em qualquer cena; token que sumiu fica com o id. */
  const tokenNamesOf = (tokenIds: readonly string[]): string[] => {
    const w = world()
    const tokens = [w.open, ...w.background].flatMap((scene) => scene.map.tokens)
    return tokenIds.map((tokenId) => tokens.find((t) => t.id === tokenId)?.name ?? tokenId)
  }

  /** MUNDO DO LIVRO: "beto entrou com Bruno Ferrolho" — como a conta, pelo nome digitado. */
  const announceNamedJoin = (entrou: FichasPeloNome) => {
    pushJoinToast(namedJoinText(entrou.nome, tokenNamesOf(entrou.tokenIds)))
  }

  /**
   * D2 — "Pôr token": um token para cada personagem que faltava, na cena
   * ABERTA (perto do meio do mapa, fora das paredes), já ligado ao personagem
   * e dado a quem entrou. O mestre arrasta para onde quiser; o "Desfazer" do
   * mapa tira. Só quando o mestre clica: nada aparece sozinho numa sala
   * escondida ou atrás da névoa.
   */
  const putTokens = (playerId: string, faltam: readonly PersonagemSemToken[]) => {
    const session = lerSessao()
    if (session === null || deps.restoreToken === undefined) return
    const map = world().open.map
    // Ficha nova nasce no "Tamanho da ficha ao entrar" da cena; sem padrão, com 1 casa (como o "+ Token").
    const lado = tamanhoPadraoDaCena(map) ?? 1
    const radius = tokenRadiusFor(map.grid, lado)
    const meio = { x: (map.width * map.grid) / 2, y: (map.height * map.grid) / 2 }
    // CIDADE (P30): a casa leve segura como parede, e ninguém nasce dentro dela.
    const paredes = comAsCasasDeParede(map.walls, map, 0, null)
    faltam.forEach((personagem, i) => {
      // Um ao lado do outro, uma casa de distância, para não nascerem empilhados.
      const preferido = { x: meio.x + i * map.grid, y: meio.y }
      const lugar = findTokenSpawn(preferido, paredes, { radius, recusa: (p) => casaCobreOPonto(map, p) }) ?? preferido
      const token: Token = { id: crypto.randomUUID(), characterId: personagem.personagemId, name: personagem.nome, x: lugar.x, y: lugar.y, size: lado, image: null }
      deps.restoreToken?.(token)
      if (session !== null) void dispatch(session.assignToken(playerId, token.id))
    })
    broadcastNow()
    notifyPlayersIfChanged()
  }

  /** D2 e o nome repetido: o que a entrada pela conta ou pelo nome não conseguiu entregar. */
  const announceUndelivered = (playerId: string, nome: string, semToken: readonly PersonagemSemToken[], jaComOutro: readonly string[]) => {
    if (jaComOutro.length > 0) pushJoinToast(namedTakenText(nome, tokenNamesOf(jaComOutro)))
    if (semToken.length === 0) return
    const actions = deps.restoreToken === undefined ? [] : [{ label: 'Pôr token', run: () => putTokens(playerId, semToken) }]
    pushJoinToast(noTokenText(semToken), { actions })
  }

  /**
   * MUNDO DO LIVRO: os nomes que entraram na mesa vão para a lista do app
   * (`<appData>/livros/jogadores-vistos.json`), para o seletor da página
   * Jogadores. Junta as mudanças por `VISTOS_DEBOUNCE_MS`, fora do caminho da
   * mensagem; só no app instalado (no teste e no navegador não há disco) e
   * nunca na ponte da Visão de jogador (`registrarJogadoresVistos: false`).
   */
  let vistos: readonly JogadorVisto[] | null = null
  let vistosTimer: ReturnType<typeof setTimeout> | null = null
  const registrarNomesVistos = (nomes: readonly string[]) => {
    if (deps.registrarJogadoresVistos === false || !isTauri() || nomes.length === 0) return
    if (vistosTimer !== null) clearTimeout(vistosTimer)
    vistosTimer = setTimeout(() => {
      vistosTimer = null
      void (async () => {
        try {
          if (vistos === null) vistos = (await lerJogadoresVistos()).vistos
          const novos = registrarVistos(vistos, nomes, now())
          if (novos === vistos) return
          vistos = novos
          await gravarJogadoresVistos(novos)
        } catch (erro) {
          // Lista de conveniência: a falha avisa e a sala segue.
          toastSink.push('error', erro instanceof Error ? erro.message : String(erro))
        }
      })()
    }, VISTOS_DEBOUNCE_MS)
  }

  /**
   * Retomar a mesa: "Ana voltou: Lírio devolvida", com "Desfazer" — quem
   * digitou o nome de outro não leva a ficha sem o mestre ver. Os avisos de
   * uma mesa inteira voltando se juntam numa caixa só.
   */
  const announceReclaim = (reclaimed: ReclaimedSeat) => {
    const w = world()
    const names = reclaimed.tokenIds.map((tokenId) => [w.open, ...w.background].flatMap((scene) => scene.map.tokens).find((t) => t.id === tokenId)?.name ?? tokenId)
    pushJoinToast(reclaimText(reclaimed.name, names), {
      grupo: 'Mesa retomada',
      actions: [{ label: 'Desfazer', run: () => undoReclaim(reclaimed.playerId) }],
    })
  }

  const undoReclaim = (playerId: string) => {
    const session = lerSessao()
    if (session === null) return
    void dispatch(session.undoReclaim(playerId))
    // As notas da dona voltaram: sem isto o disco só as teria na próxima nota de alguém.
    scheduleMyNotesSave()
    broadcastNow()
    notifyPlayersIfChanged()
  }

  /** Quedas ainda não avisadas, na ordem em que aconteceram: `playerId` -> nome. */
  const pendingDrops = new Map<string, string>()
  let dropTimer: ReturnType<typeof setTimeout> | null = null
  /** Aviso "caiu" na tela de cada jogador já avisado: `playerId` -> id do toast. */
  const dropToasts = new Map<string, string>()

  const cancelDropTimer = () => {
    if (dropTimer !== null) clearTimeout(dropTimer)
    dropTimer = null
  }

  /**
   * A conexão de alguém caiu: o mestre fica sabendo sem ir conferir o Grupo,
   * mas só depois de `DROP_ANNOUNCE_DELAY_MS` — o Wi-Fi que pisca volta antes
   * e não vira aviso, e quem cai junto sai num aviso só.
   */
  const scheduleDropAnnounce = (playerId: string, name: string) => {
    pendingDrops.set(playerId, name)
    if (dropTimer === null) dropTimer = setTimeout(flushDrops, DROP_ANNOUNCE_DELAY_MS)
  }

  const flushDrops = () => {
    const session = lerSessao()
    dropTimer = null
    const dropped = [...pendingDrops]
    pendingDrops.clear()
    if (session === null || dropped.length === 0) return
    const toastId = pushJoinToast(dropText(dropped.map(([, name]) => name)))
    for (const [playerId] of dropped) dropToasts.set(playerId, toastId)
  }

  /**
   * Voltou pelo resume. Antes do aviso de queda: silêncio, o mestre nem soube.
   * Depois: "Gina voltou", e o "Gina caiu" dela sai da tela (o de um grupo
   * fica enquanto alguém dele ainda está fora).
   */
  const announceReturn = (playerId: string, name: string) => {
    if (pendingDrops.delete(playerId)) {
      if (pendingDrops.size === 0) cancelDropTimer()
      return
    }
    const dropToast = dropToasts.get(playerId)
    if (dropToast !== undefined) {
      dropToasts.delete(playerId)
      if (![...dropToasts.values()].includes(dropToast)) toastSink.dismiss(dropToast)
    }
    pushJoinToast(`${name} voltou`)
  }

  const resetDrops = () => {
    cancelDropTimer()
    pendingDrops.clear()
    dropToasts.clear()
  }

  return {
    registrarNomesVistos,
    announceReturn,
    announceJoin,
    announceAccountJoin,
    announceNamedJoin,
    announceUndelivered,
    announceReclaim,
    scheduleDropAnnounce,
    resetDrops,
  }
}
