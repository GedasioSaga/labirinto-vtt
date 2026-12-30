/**
 * O broadcast da ponte: a vista de cada jogador depois de uma mudança no mapa,
 * agora (`broadcastNow`) ou agendada (`scheduleBroadcast`, uma por
 * `BROADCAST_THROTTLE_MS`), as telas adiadas (uma por tarefa), os avisos que
 * saem dele (gatilho de área, zona de perigo) e os relógios que o acordam: o
 * prazo do encontro marcado e o do ajudante contratado.
 * Saiu do `createHostBridge` (Fase 3).
 */
import { areaTriggerEntryLine } from '../../lib/areaTriggers'
import { hazardEntryLine } from '../../lib/hazards'
import type { ToastSink } from '../avisosDaPonte'
import type { AreaTriggerEntryNotice, HazardEntryNotice, HostResult, HostSession, HostWorld, MapChangeCause, PartesDoBroadcast } from '../hostSession'
import { allScenes } from '../sessao/mundoDaSessao'
import type { QuemOTremLevou } from './tremNaPonte'
import { BROADCAST_THROTTLE_MS, GUARD_SIGHTING_TOAST_MS, PLAYER_JOINED_TOAST_MS } from './limitesDaPonte'
import { VIDA_FEITA_SERVE_MS } from '../vidaNoHost'
import { frozenTravelLine } from './textosDaPonte'
import type { HostBridgeDeps } from './tiposDaPonte'

/**
 * O que o broadcast lê da ponte. A sessão (`let` do `createHostBridge`) entra
 * como `lerSessao`; o agendado, as telas adiadas e os dois relógios moram aqui.
 */
export interface ContextoDaDifusao {
  deps: HostBridgeDeps
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  world: () => HostWorld
  /** O mesmo relógio da sessão: o prazo da espera é a diferença entre os dois. */
  clock: () => number
  dispatch: (result: HostResult) => Promise<void>
  followCaravans: (cause?: MapChangeCause) => void
  announceGuardSightings: (current: HostWorld) => void
  reconciliarSons: () => void
  pruneTravelToasts: () => void
  notifyPlayersIfChanged: () => void
  sendPartyIfChanged: () => void
  scheduleExplorationSave: () => void
  notifyPuzzlesIfChanged: () => void
  notifyJogosDeMesaIfChanged: () => void
  acertarVolante: () => void
  /** CIDADE (P31): a casa que esta tela vai mostrar por dentro fica marcada antes de sair. */
  marcarCasasVistas: () => void
}

/** A lista do mestre ("Visão nesta cena") acompanha quem vai no trem a este passo: a cada gravação, ela refaria o painel dele. */
const LISTA_COM_O_TREM_MS = 1000

export function criarDifusaoNaPonte(ctx: ContextoDaDifusao) {
  const {
    deps,
    toastSink,
    lerSessao,
    world,
    clock,
    dispatch,
    followCaravans,
    announceGuardSightings,
    reconciliarSons,
    pruneTravelToasts,
    notifyPlayersIfChanged,
    sendPartyIfChanged,
    scheduleExplorationSave,
    notifyPuzzlesIfChanged,
    notifyJogosDeMesaIfChanged,
    acertarVolante,
    marcarCasasVistas,
  } = ctx
  let pendingBroadcast: ReturnType<typeof setTimeout> | null = null
  // BROADCAST EM PARTES (caça 12/11, O1): conexões cuja tela o passo de um colega adiou, e a tarefa que manda a próxima.
  const telasAdiadas = new Set<string>()
  let proximaTelaAdiada: ReturnType<typeof setTimeout> | null = null
  /** Despertador do prazo do ajudante contratado mais próximo (`armLoanTimer`). */
  let loanTimer: ReturnType<typeof setTimeout> | null = null

  const cancelPendingBroadcast = () => {
    if (pendingBroadcast === null) return
    clearTimeout(pendingBroadcast)
    pendingBroadcast = null
  }

  /** O envio para todos refaz toda tela: nenhuma adiada fica para depois. */
  function esquecerTelasAdiadas() {
    telasAdiadas.clear()
    if (proximaTelaAdiada !== null) clearTimeout(proximaTelaAdiada)
    proximaTelaAdiada = null
  }

  /**
   * BROADCAST EM PARTES (caça 12/11, O1 passo 1): uma tela adiada por tarefa, com o mundo de AGORA. Entre uma e
   * outra o navegador desenha e atende o clique do mestre; com 4 na mesa o passo era uma tarefa só de 318 ms.
   */
  function mandarTelaAdiada() {
    proximaTelaAdiada = null
    const [clientId] = telasAdiadas
    const session = lerSessao()
    // Sala fechada: as telas adiadas eram dela.
    if (session === null) telasAdiadas.clear()
    if (clientId === undefined || session === null) return
    telasAdiadas.delete(clientId)
    // `broadcastNow` arma a próxima tarefa se ainda sobrar tela adiada.
    broadcastNow({ so: clientId, ultima: telasAdiadas.size === 0 })
  }

  /**
   * O envio imediato leva o mundo de AGORA, que já contém toda mudança que
   * agendou o broadcast pendente: o agendado seria a mesma cena de novo. Sem
   * cancelar, cada passo de jogador (applyMove → assinatura do mapa →
   * `notifyMapChanged`) saía duas vezes — com 7 na mesa, 14 recortes da névoa
   * e 14 envios por passo na thread do mestre.
   */
  const broadcastNow = (partes?: PartesDoBroadcast) => {
    const session = lerSessao()
    if (session === null) return
    followCaravans()
    marcarCasasVistas()
    // A tela de uma conexão só (adiada) não cobre o agendado, que é para todos: ele segue de pé.
    if (partes?.so === undefined) cancelPendingBroadcast()
    if (partes === undefined) esquecerTelasAdiadas()
    else if (partes.primeiro !== undefined) telasAdiadas.delete(partes.primeiro)
    const current = world()
    const result = session.broadcast(current, partes)
    void dispatch(result)
    if (result.vidaPorAcertar === true) armarAcertoDaVida()
    for (const clientId of result.recortesAdiados ?? []) telasAdiadas.add(clientId)
    if (telasAdiadas.size > 0 && proximaTelaAdiada === null) proximaTelaAdiada = setTimeout(mandarTelaAdiada, 0)
    // SONS AO VIVO: o mestre pode ter levado uma ficha de cena pelo editor (ou trocado a cena da TV):
    // quem saiu ou chegou à cena de um loop só aparece aqui. Sem loop, não custa nada.
    reconciliarSons()
    // No broadcast, `scene.changed` só sai para quem foi levado a bordo ou
    // pelo "Levar para…": o pedido de passagem dele morreu na sessão, e o
    // aviso do mestre e o selo da lista vão junto.
    if (result.outbound.some((o) => o.msg.type === 'scene.changed')) {
      pruneTravelToasts()
      notifyPlayersIfChanged()
    }
    // CONGELAR FICHA: o mestre congelou quem iria — o pedido saiu da espera na
    // sessão (a recusa já foi em `outbound`). A linha sai da Caixa, nenhum
    // "Deixar ir" fica oferecendo o que seria recusado, e o mestre lê por quê.
    if (result.frozenTravels !== undefined) {
      pruneTravelToasts()
      for (const frozen of result.frozenTravels) toastSink.push('info', frozenTravelLine(frozen))
      notifyPlayersIfChanged()
    }
    announceHazardEntries(result.hazardEntries ?? [])
    announceTriggerEntries(result.triggerEntries ?? [])
    announceGuardSightings(current)
    // O mestre pode ter apagado ou trocado uma ficha de cena pelo editor: é
    // mudança de mapa, que só passa por aqui.
    sendPartyIfChanged()
    // Cada snapshot marca o que cada jogador viu: o explorado da mesa muda.
    scheduleExplorationSave()
    // ENCONTRO MARCADO: uma espera acabou no meio deste broadcast (o colega
    // chegou): quem recebeu antes ainda vê a marca, então vai mais um.
    if (result.waitsChanged === true) onWaitsChanged()
    // PUZZLES: o mestre mudou ou apagou um puzzle com alguém dentro (a tela dele fechou).
    notifyPuzzlesIfChanged()
    // JOGOS DE MESA: a mesa saiu do mapa, ou alguém foi dispensado, passado a outro ou juntado ("É ela").
    notifyJogosDeMesaIfChanged()
    // O VOLANTE: o mestre mexeu em quem dirige, ou quem pediu desceu: a linha da Caixa sai com o pedido.
    acertarVolante()
  }

  /**
   * GATILHO DE ÁREA: "Armadilha: Ana entrou em Corredor". Grupo próprio, como
   * o do guarda: várias entradas de uma vez viram uma caixa, sem soterrar os
   * pedidos. Fica o tempo do aviso do guarda — é gancho de narração.
   */
  const announceTriggerEntries = (entries: readonly AreaTriggerEntryNotice[]) => {
    for (const entry of entries) {
      toastSink.push('info', areaTriggerEntryLine(entry.playerName, entry.kind, entry.areaName, entry.sceneName), GUARD_SIGHTING_TOAST_MS, { grupo: 'Gatilhos' })
    }
  }

  /**
   * ZONA DE PERIGO: "Ana entrou no fogo". O mestre está olhando o canvas e
   * não a ficha dela — sem o aviso, o fogo avança e ninguém narra. Some
   * sozinho: é informação, não pergunta.
   */
  const announceHazardEntries = (entries: readonly HazardEntryNotice[]) => {
    for (const entry of entries) {
      toastSink.push('info', hazardEntryLine(entry.playerName, entry.kind, entry.sceneName), PLAYER_JOINED_TOAST_MS)
    }
  }

  /** ENCONTRO MARCADO: o relógio do próximo prazo. `null` = ninguém espera. */
  let waitTimer: ReturnType<typeof setTimeout> | null = null

  const clearWaitTimer = () => {
    if (waitTimer !== null) clearTimeout(waitTimer)
    waitTimer = null
  }

  /**
   * Acorda na hora do prazo mais próximo. É daqui que sai o "o prazo acabou":
   * a mesa pode estar parada, sem movimento nem broadcast para descobrir.
   */
  const armWaitTimer = () => {
    clearWaitTimer()
    const session = lerSessao()
    const deadline = session === null ? null : session.nextWaitDeadline()
    if (deadline === null) return
    waitTimer = setTimeout(expireWaitsNow, Math.max(0, deadline - clock()))
  }

  function expireWaitsNow() {
    waitTimer = null
    const session = lerSessao()
    if (session === null) return
    const result = session.expireWaits()
    void dispatch(result)
    if (result.waitsChanged === true) {
      // A marca sai da ficha agora, e não no próximo movimento de alguém.
      broadcastNow()
      notifyPlayersIfChanged()
    }
    armWaitTimer()
  }

  /** Uma espera começou ou acabou: os colegas veem a marca mudar, o painel Grupo relê, o relógio se refaz. */
  function onWaitsChanged() {
    scheduleBroadcast()
    notifyPlayersIfChanged()
    armWaitTimer()
  }

  /**
   * VIDA POR ACERTAR (R0.3, auditoria de 14/12): uma tela levou a vida do tique de antes para uma vista que já mudou.
   * Com o relógio da vida parado, nada mais a refaria: difunde de novo depois de `VIDA_FEITA_SERVE_MS`, quando a
   * vista nova vence (`net/vidaNoHost.ts`). Com o relógio andando, o tique chega antes e este broadcast não manda nada.
   */
  let acertoDaVida: ReturnType<typeof setTimeout> | null = null
  const armarAcertoDaVida = () => {
    if (acertoDaVida !== null) return
    acertoDaVida = setTimeout(() => {
      acertoDaVida = null
      scheduleBroadcast()
    }, VIDA_FEITA_SERVE_MS)
  }

  const scheduleBroadcast = () => {
    if (lerSessao() === null || pendingBroadcast !== null) return
    // Ninguém olhando: o broadcast que viria agora sai quando a tela voltar (`broadcastPaused`).
    if (deps.broadcastPaused?.() === true) return
    pendingBroadcast = setTimeout(() => {
      pendingBroadcast = null
      broadcastNow()
      // O mundo mudou: a lista do mestre recalcula o que depende dele — o
      // "Visão nesta cena" (quantos quadrados cada um enxerga ali) e o ocupante
      // da cabine que saiu da parada. Sem mudança, a lista não sai (chave JSON).
      notifyPlayersIfChanged()
    }, deps.broadcastThrottleMs ?? BROADCAST_THROTTLE_MS)
  }

  const clearLoanTimer = () => {
    if (loanTimer === null) return
    clearTimeout(loanTimer)
    loanTimer = null
  }

  /**
   * AJUDANTE CONTRATADO: despertador no fim de acordo mais próximo. O
   * broadcast devolve ao mestre o que venceu (`expireDue` da sessão) e manda
   * o recado; sem isto a ficha só voltaria quando alguém mexesse na mesa.
   */
  const armLoanTimer = () => {
    clearLoanTimer()
    const next = lerSessao()?.nextLoanDeadline() ?? null
    if (next === null) return
    const clock = deps.now ?? Date.now
    loanTimer = setTimeout(() => {
      loanTimer = null
      broadcastNow()
      notifyPlayersIfChanged()
      armLoanTimer()
    }, Math.max(0, next - clock()))
  }

  /** O broadcast agendado que ainda não saiu (`null` = nenhum). */
  const lerPendingBroadcast = () => pendingBroadcast

  /**
   * O TIQUE DA VIDA (R0.3): a vida difunde na tarefa logo depois do tique, não dentro dele. Colada no tique, sem o
   * atraso de até 50 ms do `scheduleBroadcast` (que fazia dois tiques caírem no mesmo segundo); fora da tarefa do
   * tique, para a conta dele (`medidasDaVida.tiqueMs`) e a tarefa longa do mestre não levarem os recortes juntos.
   */
  let difusaoDaVida: ReturnType<typeof setTimeout> | null = null
  const difundirDepoisDoTique = () => {
    cancelPendingBroadcast()
    if (difusaoDaVida !== null) return
    difusaoDaVida = setTimeout(() => {
      difusaoDaVida = null
      broadcastNow()
    }, 0)
  }

  /**
   * O TREM LEVOU ALGUÉM (28/12/2026): com gente a bordo o mapa muda 2,5 vezes por segundo, e refazer todas as telas numa tarefa só custava
   * um quadro perdido a cada vez no mapa do mestre. Sai já a de quem vai a bordo (sem ela, a de alguém da cena), e as outras uma por
   * tarefa (`broadcastNow` com `primeiro`). Cada tela é a mesma; muda quando ela sai.
   */
  let difusaoDoTrem: ReturnType<typeof setTimeout> | null = null
  let listaComOTrem: ReturnType<typeof setTimeout> | null = null
  const difundirQuemFoiLevado = ({ sceneId, aBordo }: QuemOTremLevou) => {
    if (difusaoDoTrem !== null || deps.broadcastPaused?.() === true) return
    difusaoDoTrem = setTimeout(() => {
      difusaoDoTrem = null
      const session = lerSessao()
      if (session === null) return
      const daCena = new Set(allScenes(world()).find((c) => (c.sceneId ?? '') === sceneId)?.map.tokens.map((t) => t.id))
      const jogando = session.listPlayers().filter((p) => p.clientId !== null && p.status === 'playing')
      const primeiro = (jogando.find((p) => p.tokenIds.some((id) => aBordo.includes(id))) ?? jogando.find((p) => p.tokenIds.some((id) => daCena.has(id))))?.clientId ?? null
      broadcastNow(primeiro === null ? undefined : { primeiro })
      listaComOTrem ??= setTimeout(() => {
        listaComOTrem = null
        notifyPlayersIfChanged()
      }, LISTA_COM_O_TREM_MS)
    }, 0)
  }

  /**
   * A CIDADE EM PEDAÇOS (P35): a tela que ainda não tem a cidade toda recebe o pedaço seguinte daqui a pouco, só ela. Um relógio por
   * conexão; o mais cedo vale. Outro envio no meio do caminho já leva o pedaço, e este só confere.
   */
  const telasPorCompletar = new Map<string, { readonly quando: number; readonly relogio: ReturnType<typeof setTimeout> }>()
  const completarTelas = (): void => {
    for (const { clientId, emMs } of lerSessao()?.telasPorCompletar() ?? []) {
      const [antes, quando] = [telasPorCompletar.get(clientId), clock() + emMs]
      if (antes !== undefined && antes.quando <= quando) continue
      if (antes !== undefined) clearTimeout(antes.relogio)
      const relogio = setTimeout(() => {
        telasPorCompletar.delete(clientId)
        broadcastNow({ so: clientId })
      }, emMs)
      telasPorCompletar.set(clientId, { quando, relogio })
    }
  }

  return { completarTelas, cancelPendingBroadcast, broadcastNow, onWaitsChanged, clearWaitTimer, scheduleBroadcast, clearLoanTimer, armLoanTimer, lerPendingBroadcast, difundirDepoisDoTique, difundirQuemFoiLevado }
}
