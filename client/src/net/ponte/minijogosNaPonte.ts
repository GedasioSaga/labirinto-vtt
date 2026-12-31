/**
 * Os painéis dos minijogos do mestre (dança, pesca, fogo, bolha, tiro, jogos
 * de mesa, alavanca) e os puzzles ao vivo: cada aviso só sai quando algo
 * mudou, e cada comando do painel despacha e relê. Também o desfecho da
 * dança e da alavanca no mapa do mestre. Saiu do `createHostBridge` (Fase 3).
 */
import type { ToastSink } from '../avisosDaPonte'
import type { Token } from '../../types/map'
import { ownTokenIdsOf, type HostResult, type HostSession, type HostWorld } from '../hostSession'
import { giveNewItemChange } from '../../lib/items'
import { aplicarDesfecho, type AplicadoresDeDesfecho } from '../../minigames/desfecho'
import type { DancaDesfechoSinal, ItemDaDanca } from '../dancaNoHost'
import type { JogosDeMesaNoMestre } from '../jogoDeMesaNoHost'
import { ALAVANCA_REPASSE_MS } from '../protocoloDaAlavanca'
import type { AlavancaDesfechoSinal } from '../alavancaNoHost'
import { textoDoDesfechoDaBolha } from '../bolhaNoHost'
import type { HostBridgeDeps } from './tiposDaPonte'
import type { AppliedItems } from '../sessao/tiposDosPedidos'
import { linhasDoDesfechoDaDanca } from './textosDaPonte'

/** O que os painéis leem da ponte. `dispatch` e `broadcastNow` nascem depois no `createHostBridge`: entram por uma seta. */
export interface ContextoDosMinijogos {
  deps: HostBridgeDeps
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  world: () => HostWorld
  dispatch: (result: HostResult) => Promise<void>
  broadcastNow: () => void
  /** Grava itens e contas no mapa do mestre e só então manda a resposta. `false` = o mapa não aceitou. */
  completeItems: (result: HostResult, change: AppliedItems) => boolean
  /** O arquivo da mesa: leva o prêmio da dança que a ficha ainda não guardou. */
  saveTableNow: () => void
}

/** JOGOS DE MESA: o que a janela do mestre lê sem sala, ou sem convite nem partida. */
export const SEM_JOGOS_DE_MESA: JogosDeMesaNoMestre = { convites: [], partidas: [], avisos: [] }

const TUDO_ENTREGUE: NonNullable<DancaDesfechoSinal['entrega']> = { semFicha: [], recusadas: [] }

export function criarMinijogosNaPonte(ctx: ContextoDosMinijogos) {
  const { deps, toastSink, lerSessao, world, dispatch, broadcastNow, completeItems, saveTableNow } = ctx
  let lastDancaKey = 'null'
  let lastFogoKey = 'null'
  let lastBolhaKey = 'null'
  let lastAlavancaKey = 'null'
  /**
   * ALAVANCA: o relógio da rodada a cada `ALAVANCA_REPASSE_MS`, SÓ enquanto
   * uma rodada corre (contagem ou girando): parado, não custa nada à sala (um
   * relógio de 50 ms sempre ligado triplicava o custo de um dia de relógio falso
   * nos testes da ponte, medido em 20/11/2026).
   */
  let repasseDaAlavanca: ReturnType<typeof setInterval> | null = null
  let lastPescaKey = '[]'
  let lastCassinoKey = '[]'
  let lastPuzzlesKey = '[]'
  let lastTiroKey = '[]'
  let lastJogosDeMesaKey = JSON.stringify(SEM_JOGOS_DE_MESA)
  /** JOGOS DE MESA: acorda a sessão na hora em que um robô joga. Sem robô com o que fazer, não há relógio. */
  let relogioDosRobos: ReturnType<typeof setTimeout> | null = null

  /** DANÇA: o painel do mestre só ouve quando algo mudou (o placar ao vivo muda a cada lote). */
  const notifyDancaIfChanged = () => {
    const session = lerSessao()
    const danca = session === null ? null : session.danca()
    const key = JSON.stringify(danca)
    if (key === lastDancaKey) return
    lastDancaKey = key
    deps.onDancaChange?.(danca)
  }

  /** PESCA: o painel do mestre só ouve quando algo mudou (o medidor muda a cada `pesca.vivo`). */
  /** PUZZLES: quem está dentro de cada puzzle, só quando mudou (entrou, saiu, caiu, a tela fechou). */
  const notifyPuzzlesIfChanged = () => {
    const session = lerSessao()
    const puzzles = session === null ? [] : session.puzzlesAoVivo()
    const key = JSON.stringify(puzzles)
    if (key === lastPuzzlesKey) return
    lastPuzzlesKey = key
    deps.onPuzzlesChange?.(puzzles)
  }

  /** CASSINO: muda nos mesmos momentos da pesca (mensagem, queda, expulsão e sala fechada), e vai junto dela. */
  const notifyCassinoIfChanged = () => {
    for (const { acordar } of relogiosDasRodadas) acordar()
    const pecas = lerSessao()?.cassino() ?? []
    const key = JSON.stringify(pecas)
    if (key === lastCassinoKey) return
    lastCassinoKey = key
    deps.onCassinoChange?.(pecas)
  }

  /**
   * AS RODADAS DO CASSINO: acorda a sessão na hora em que a rodada tem o que fazer (a venda fecha, a bola sai, o resultado
   * acaba). Depois de cada mudança nas peças a hora é outra. Sem rodada aberta, não há relógio.
   */
  const relogioDaRodada = (quando: (session: HostSession) => number | null, passo: (session: HostSession) => HostResult) => {
    let relogio: ReturnType<typeof setTimeout> | null = null
    const parar = () => {
      if (relogio !== null) clearTimeout(relogio)
      relogio = null
    }
    const acordar = () => {
      parar()
      const session = lerSessao()
      const espera = session === null ? null : quando(session)
      if (espera === null) return
      relogio = setTimeout(() => {
        relogio = null
        const agora = lerSessao()
        if (agora === null) return
        const result = passo(agora)
        if (result.applyItems === undefined) void dispatch(result)
        // O mapa que não aceitou desfez a rodada: não há o que festejar.
        if ((result.applyItems === undefined || completeItems(result, result.applyItems)) && result.festaDoCassino !== undefined) deps.onFestaDoCassino?.(result.festaDoCassino)
        notifyCassinoIfChanged()
      }, espera)
    }
    return { acordar, parar }
  }
  const relogiosDasRodadas = [
    relogioDaRodada((session) => session.esperaDoKeno(), (session) => session.passoDoKeno(world())),
    relogioDaRodada((session) => session.esperaDoBingo(), (session) => session.passoDoBingo(world())),
    relogioDaRodada((session) => session.esperaDoPachinko(), (session) => session.passoDoPachinko(world())),
  ]

  const notifyPescaIfChanged = () => {
    notifyCassinoIfChanged()
    const session = lerSessao()
    const pescas = session === null ? [] : session.pesca()
    const key = JSON.stringify(pescas)
    if (key === lastPescaKey) return
    lastPescaKey = key
    deps.onPescaChange?.(pescas)
  }

  /**
   * FOGO: o painel do mestre só ouve quando algo mudou (as entradas não entram
   * no `aoVivo`: 10 por segundo não redesenham o painel). A primeira
   * divergência de hash e o desfecho viram aviso na tela do mestre.
   */
  const notifyFogoIfChanged = () => {
    const session = lerSessao()
    const fogo = session === null ? null : session.fogo()
    const key = JSON.stringify(fogo)
    if (key === lastFogoKey) return
    const antes: unknown = JSON.parse(lastFogoKey)
    lastFogoKey = key
    const tinha = (campo: 'divergencia' | 'desfecho'): boolean => typeof antes === 'object' && antes !== null && Reflect.get(antes, campo) !== undefined && Reflect.get(antes, 'sessao') === fogo?.sessao
    if (fogo?.divergencia !== undefined && !tinha('divergencia')) {
      // Achada só no fim (os placares não bateram), o jogo já fechou sozinho: não há o que encerrar.
      const depois = fogo.fase === 'encerrada' ? 'O jogo foi encerrado sem prêmio.' : 'Encerre e chame de novo.'
      toastSink.push('error', `Fogo na Floresta: as partidas de ${fogo.divergencia.nomes.join(' e ')} ficaram diferentes (tique ${fogo.divergencia.tique}). ${depois}`)
    }
    if (fogo?.fase === 'fim' && !tinha('desfecho')) {
      const time = fogo.desfecho
      toastSink.push('info', time === undefined ? 'Fogo na Floresta: todos terminaram.' : time.vitoria ? `Fogo na Floresta: a equipe salvou a vila (${time.placar?.pontos ?? 0} pontos).` : 'Fogo na Floresta: a equipe não salvou a vila.')
    }
    deps.onFogoChange?.(fogo)
  }

  /** FOGO: um comando do painel do mestre — despacha, e o painel relê. `null` = sala fechada. */
  const comandoDoFogo = <T extends HostResult>(run: (room: HostSession) => T): T | null => {
    const session = lerSessao()
    if (session === null) return null
    const result = run(session)
    void dispatch(result)
    notifyFogoIfChanged()
    return result
  }

  /**
   * BOLHA: o painel do mestre só ouve quando algo mudou. O desfecho vira
   * aviso na tela do mestre: quantos apagaram e os pontos da mesa.
   */
  const notifyBolhaIfChanged = () => {
    const session = lerSessao()
    const bolha = session === null ? null : session.bolha()
    const key = JSON.stringify(bolha)
    if (key === lastBolhaKey) return
    const antes: unknown = JSON.parse(lastBolhaKey)
    lastBolhaKey = key
    const jaTinhaDesfecho = typeof antes === 'object' && antes !== null && Reflect.get(antes, 'desfecho') !== undefined && Reflect.get(antes, 'sessao') === bolha?.sessao
    if (bolha?.fase === 'fim' && bolha.desfecho !== undefined && !jaTinhaDesfecho) {
      toastSink.push('info', textoDoDesfechoDaBolha(bolha))
    }
    deps.onBolhaChange?.(bolha)
  }

  /** BOLHA: um comando do painel do mestre — despacha, e o painel relê. `null` = sala fechada. */
  const comandoDaBolha = <T extends HostResult>(run: (room: HostSession) => T): T | null => {
    const session = lerSessao()
    if (session === null) return null
    const result = run(session)
    void dispatch(result)
    notifyBolhaIfChanged()
    notifyAlavancaIfChanged()
    return result
  }

  /** FOGO: o repasse do lockstep; sem nada na fila não sai mensagem nenhuma. */
  const repassarFogo = () => {
    const session = lerSessao()
    if (session === null) return
    const result = session.repassarFogo()
    if (result.outbound.length > 0) void dispatch(result)
  }

  /** TIRO: o painel do mestre só ouve quando algo mudou (os pontos mudam a cada `tiro.vivo`). */
  const notifyTiroIfChanged = () => {
    const session = lerSessao()
    const tiros = session === null ? [] : session.tiro()
    const key = JSON.stringify(tiros)
    if (key === lastTiroKey) return
    lastTiroKey = key
    deps.onTiroChange?.(tiros)
  }

  /** TIRO: um comando do painel do mestre — despacha, e o painel relê. `null` = sala fechada. */
  const comandoDoTiro = <T extends HostResult>(run: (room: HostSession) => T): T | null => {
    const session = lerSessao()
    if (session === null) return null
    const result = run(session)
    void dispatch(result)
    notifyTiroIfChanged()
    return result
  }

  /** JOGOS DE MESA: a janela do mestre só ouve quando algo mudou (convite, aceite, lance, fim, queda). */
  const notifyJogosDeMesaIfChanged = () => {
    const session = lerSessao()
    acordarOsRobos(session)
    const jogos = session === null ? SEM_JOGOS_DE_MESA : session.jogosDeMesa()
    const key = JSON.stringify(jogos)
    if (key === lastJogosDeMesaKey) return
    lastJogosDeMesaKey = key
    deps.onJogosDeMesaChange?.(jogos)
  }

  const pararOsRobos = () => {
    if (relogioDosRobos !== null) clearTimeout(relogioDosRobos)
    relogioDosRobos = null
  }

  /** Depois de cada mudança na mesa, o relógio vale para o que vem primeiro agora: o robô, ou o tempo que acaba. */
  const acordarOsRobos = (session: HostSession | null) => {
    pararOsRobos()
    const espera = session === null ? null : session.esperaDosRobosDaMesa(world)
    if (espera === null) return
    relogioDosRobos = setTimeout(() => {
      relogioDosRobos = null
      comandoDaMesaDeJogo((room) => room.passoDosRobosDaMesa(world))
    }, espera)
  }

  /** JOGOS DE MESA: um comando do mestre — despacha, e a janela relê. `null` = sala fechada. */
  const comandoDaMesaDeJogo = <T extends HostResult>(run: (room: HostSession) => T): T | null => {
    const session = lerSessao()
    if (session === null) return null
    const result = run(session)
    void dispatch(result)
    notifyJogosDeMesaIfChanged()
    return result
  }

  /** PESCA: um comando do painel do mestre — despacha, e o painel relê. `null` = sala fechada. */
  const comandoDaPesca = <T extends HostResult>(run: (room: HostSession) => T): T | null => {
    const session = lerSessao()
    if (session === null) return null
    const result = run(session)
    void dispatch(result)
    notifyPescaIfChanged()
    notifyTiroIfChanged()
    return result
  }

  /** DANÇA: a ficha do jogador que recebe o item do prêmio — a primeira DELE (não emprestada) numa cena aberta. */
  const fichaDoPremio = (playerId: string): { token: Token; sceneId?: string } | null => {
    const session = lerSessao()
    const player = session === null ? undefined : session.listPlayers().find((p) => p.playerId === playerId)
    if (player === undefined) return null
    const w = world()
    for (const tokenId of ownTokenIdsOf(player)) {
      for (const scene of [w.open, ...w.background]) {
        const token = scene.map.tokens.find((t) => t.id === tokenId)
        if (token === undefined) continue
        return scene === w.open || scene.sceneId === null ? { token } : { token, sceneId: scene.sceneId }
      }
    }
    return null
  }

  /**
   * DESFECHOS (desafios, 15/11/2026): o canal único do resultado de um jogo no
   * mapa do mestre (`minigames/desfecho.ts`). Só a porta tem aplicador hoje;
   * itens, dano e efeito ganham o seu na Fase C (baús e armadilhas) — até lá,
   * o prêmio da dança segue pela mochila logo abaixo.
   */
  const aplicadoresDeDesfecho: AplicadoresDeDesfecho = {
    'abrir porta': ({ wallId, sceneId }) => {
      if (deps.unlockAndOpenDoor !== undefined) deps.unlockAndOpenDoor(wallId, sceneId)
      else if (sceneId === undefined) deps.applyDoor(wallId, true)
      else deps.applyDoor(wallId, true, sceneId)
      return true
    },
    'dar itens': null,
    dano: null,
    efeito: null,
  }

  /**
   * DANÇA: o item do prêmio vai para a mochila de cada um ANTES de alguém ler o desfecho, fora do desfazer como o "Pegar" (foi a
   * mesa, não o mestre). Quem teve a ficha recusada pelo Lobby lê isso no lugar do prêmio, que fica à espera na sessão; o dos
   * outros segue. Devolve o que se despacha.
   */
  const entregarPremioDaDanca = (result: HostResult): HostResult => {
    const sinal = result.dancaDesfecho
    if (sinal === undefined || sinal.itens.length === 0) return result
    const semFicha: string[] = []
    const recusados: ItemDaDanca[] = []
    for (const item of sinal.itens) {
      const alvo = fichaDoPremio(item.playerId)
      const change = alvo === null ? null : giveNewItemChange(alvo.token, item.texto, item.itemId)
      if (alvo === null || change === null || deps.applyItems === undefined) semFicha.push(item.nome)
      else if (deps.applyItems(alvo.sceneId === undefined ? change : { ...change, sceneId: alvo.sceneId }) === false) recusados.push(item)
    }
    const trocados = result.premioQueEspera?.(recusados.map(({ playerId }) => playerId)) ?? []
    const deQuem = new Set(trocados.map(({ clientId }) => clientId))
    return {
      ...result,
      outbound: [...result.outbound.filter(({ clientId, msg }) => msg.type !== 'danca.desfecho' || !deQuem.has(clientId)), ...trocados],
      dancaDesfecho: { ...sinal, entrega: { semFicha, recusadas: recusados.map(({ nome }) => nome) } },
    }
  }

  /**
   * DANÇA: o desfecho no mapa do mestre, depois do `entregarPremioDaDanca`. A dança é a chave: com todos
   * passando, a porta ligada é destrancada e aberta (a alavanca, ao contrário,
   * não mexe em trancada). Os jogadores já
   * receberam o resultado no `outbound`; o snapshot com a porta aberta e as mochilas novas vem atrás.
   */
  const aplicarDesfechoDaDanca = (sinal: DancaDesfechoSinal) => {
    const { porta, itens, entrega = TUDO_ENTREGUE } = sinal
    if (porta !== undefined) aplicarDesfecho(aplicadoresDeDesfecho, { tipo: 'abrir porta', wallId: porta.wallId, sceneId: porta.sceneId })
    if (porta !== undefined || itens.length > entrega.semFicha.length + entrega.recusadas.length) broadcastNow()
    if (itens.length > 0) saveTableNow()
    for (const linha of linhasDoDesfechoDaDanca(sinal, entrega.semFicha, entrega.recusadas)) toastSink.push('info', linha)
  }

  /**
   * ALAVANCA DA PONTE: o desfecho no mapa do mestre. Com a ponte baixada, a
   * porta ligada (congelada no convite) é destrancada e aberta, como na dança.
   * Os jogadores já receberam o `alavanca.fim`; o snapshot com a porta vem atrás.
   */
  const aplicarDesfechoDaAlavanca = (sinal: AlavancaDesfechoSinal) => {
    const porta = sinal.tipo === 'baixou' ? sinal.porta : undefined
    if (porta !== undefined) {
      aplicarDesfecho(aplicadoresDeDesfecho, { tipo: 'abrir porta', wallId: porta.wallId, sceneId: porta.sceneId })
      broadcastNow()
    }
    toastSink.push('info', sinal.texto)
  }

  /** ALAVANCA: o painel do mestre só ouve quando algo estrutural mudou (fase, quem gira); os números vêm de `vivoDaAlavanca`. */
  const notifyAlavancaIfChanged = () => {
    const session = lerSessao()
    const alavanca = session === null ? null : session.alavanca()
    const correndo = alavanca?.fase === 'contagem' || alavanca?.fase === 'rodada'
    if (correndo && repasseDaAlavanca === null) repasseDaAlavanca = setInterval(repassarAlavanca, ALAVANCA_REPASSE_MS)
    else if (!correndo && repasseDaAlavanca !== null) {
      clearInterval(repasseDaAlavanca)
      repasseDaAlavanca = null
    }
    const key = JSON.stringify(alavanca)
    if (key === lastAlavancaKey) return
    lastAlavancaKey = key
    deps.onAlavancaChange?.(alavanca)
  }

  /** ALAVANCA: um comando do painel do mestre — despacha, e o painel relê. `null` = sala fechada. */
  const comandoDaAlavanca = <T extends HostResult>(run: (room: HostSession) => T): T | null => {
    const session = lerSessao()
    if (session === null) return null
    const result = run(session)
    void dispatch(result)
    notifyAlavancaIfChanged()
    return result
  }

  /** ALAVANCA: o relógio da rodada (a cada `ALAVANCA_REPASSE_MS`); sem rodada não sai mensagem nenhuma. */
  const repassarAlavanca = () => {
    const session = lerSessao()
    if (session === null) return
    const result = session.repassarAlavanca()
    if (result.outbound.length > 0) void dispatch(result)
    if (result.alavancaDesfecho !== undefined) aplicarDesfechoDaAlavanca(result.alavancaDesfecho)
    notifyAlavancaIfChanged()
  }

  /** DANÇA: um comando do painel do mestre — despacha, e o painel relê. `null` = sala fechada. */
  const comandoDaDanca = <T extends HostResult>(run: (room: HostSession) => T): T | null => {
    const session = lerSessao()
    if (session === null) return null
    const result = run(session)
    void dispatch(result)
    notifyDancaIfChanged()
    notifyFogoIfChanged()
    notifyBolhaIfChanged()
    notifyAlavancaIfChanged()
    return result
  }

  /** Fechar a sala: o relógio da alavanca, o dos robôs da mesa e os das rodadas do cassino param junto. */
  const pararRepasseDaAlavanca = () => {
    pararOsRobos()
    for (const { parar } of relogiosDasRodadas) parar()
    if (repasseDaAlavanca !== null) clearInterval(repasseDaAlavanca)
    repasseDaAlavanca = null
  }

  return {
    notifyDancaIfChanged,
    notifyPuzzlesIfChanged,
    notifyPescaIfChanged,
    notifyFogoIfChanged,
    comandoDoFogo,
    notifyBolhaIfChanged,
    comandoDaBolha,
    repassarFogo,
    notifyTiroIfChanged,
    comandoDoTiro,
    notifyJogosDeMesaIfChanged,
    comandoDaMesaDeJogo,
    comandoDaPesca,
    entregarPremioDaDanca,
    aplicarDesfechoDaDanca,
    notifyAlavancaIfChanged,
    comandoDaAlavanca,
    comandoDaDanca,
    pararRepasseDaAlavanca,
  }
}
