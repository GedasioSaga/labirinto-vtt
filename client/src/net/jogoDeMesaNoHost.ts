import type { IdDoJogo, JogoDeMesa, RespostaDoLance, Resultado } from '../lib/jogosDeMesa/contrato'
import type {
  JogoDeMesaConviteMessage,
  JogoDeMesaEstadoMessage,
  JogoDeMesaFimMessage,
  JogoDeMesaHostMessage,
  JogoDeMesaMesaMessage,
  MotivoDaRecusaDeMesa,
} from './protocoloDoJogoDeMesa'
import { criarDespedidas } from './despedidasDosMinijogos'

/**
 * JOGOS DE MESA, lado do host (09/12/2026, docs/design/jogos-de-mesa/PLANO.md
 * §4): convites, partidas, lugares e quem assiste. Puro e síncrono como a
 * `hostSession`, que o monta, confere a mesa (jogando, cena sem pausa, mesa no
 * recorte, ficha encostada) e encaminha as mensagens.
 *
 * O estado inteiro do motor nunca sai daqui: cada lugar recebe
 * `visaoDoLugar(estado, lugar)` e quem assiste a visão `null`. O lance chega
 * por índice na lista `lancesValidos` do estado da `versao` que o jogador viu.
 * O mestre ocupa lugar como qualquer um, mas não tem conexão: o que ele vê sai
 * de `doMestre()`, que a ponte lê e avisa ao painel.
 *
 * Decisões (PLANO.md §9): só a memória do host guarda as partidas (P3); uma
 * partida por mesa e um jogador em um convite ou partida por vez (o mestre
 * pode estar em várias); queda espera a volta, expulsão é desistência. O
 * convite volta também para quem desafiou (lugar 0), para ele poder cancelar,
 * e a partida que nasce dele tem o mesmo id. Mensagem de partida alheia, fora
 * da vez ou velha morre calada, como na pesca.
 */

export type MotorDeJogoDeMesa = JogoDeMesa<unknown, unknown, unknown>
/** id → motor. Ausente = o jogo não é oferecido. Os motores de verdade entram na fatia F8. */
export type CatalogoDeJogosDeMesa = Partial<Record<IdDoJogo, MotorDeJogoDeMesa>>

/** Uma mensagem dos jogos de mesa para uma conexão (cabe em `Outbound` da sessão). */
export interface SaidaDoJogoDeMesa {
  clientId: string
  msg: JogoDeMesaHostMessage
}

/** Quem ocupa um lugar ou pede algo: um jogador (com o nome efetivo na sala) ou o mestre, que joga pela ponte. */
export type PessoaNaMesa = { tipo: 'jogador'; playerId: string; nome: string } | { tipo: 'mestre' }

export interface JogadorNaMesa {
  playerId: string
  nome: string
}

export const NOME_DO_MESTRE_NA_MESA = 'Mestre'

export interface PedidoDeDesafio {
  propId: string
  jogo: IdDoJogo
  quem: PessoaNaMesa
  /** Na ordem dos lugares depois de quem desafia (no dominó a 4, as duplas saem daí). */
  convidados: readonly PessoaNaMesa[]
}

export type ResultadoDoDesafio = { ok: true; convite: string } | { ok: false; motivo: MotivoDaRecusaDeMesa }

/** Um convite ainda sem resposta de todos, como o mestre lê. */
export interface ConviteNoMestre {
  convite: string
  propId: string
  jogo: IdDoJogo
  nomes: string[]
  aceitos: boolean[]
  /** O lugar do mestre neste convite; `null` = ele não joga (só vê). */
  lugarDoMestre: number | null
}

/** Uma partida como a janela do mestre lê: a visão do lugar DELE, ou a de quem assiste. Nunca vai pela rede. */
export interface PartidaNoMestre {
  partida: string
  propId: string
  jogo: IdDoJogo
  nomes: string[]
  conectados: boolean[]
  versao: number
  vez: number | null
  lugarDoMestre: number | null
  visao: unknown
  /** Só na vez do mestre: ele joga pelo índice nesta lista. */
  lances?: unknown[]
  resultado?: Resultado
  /** Venceu, empatou, alguém desistiu ou o mestre encerrou. Fica até a próxima partida na mesma mesa. */
  acabou: boolean
}

/**
 * Por que um convite fechou ou uma partida acabou, para o aviso discreto na tela do mestre ("Bia recusou",
 * "xeque-mate"). O que o próprio mestre fez (recusar, cancelar, encerrar, desistir, o lance dele) não vira aviso.
 */
export type AvisoDeMesaNoMestre = {
  /** Único entre hosts (a Visão de jogador tem o dela): a tela avisa cada um uma vez só. */
  id: string
  jogo: IdDoJogo
  nomes: string[]
  lugarDoMestre: number | null
} & ({ tipo: 'convite'; motivo: string } | { tipo: 'partida'; motivo: string } | { tipo: 'partida'; resultado: Resultado })

export interface JogosDeMesaNoMestre {
  convites: ConviteNoMestre[]
  partidas: PartidaNoMestre[]
  /** Os últimos avisos, do mais velho ao mais novo (no máximo `AVISOS_DO_MESTRE_MAX`). */
  avisos: AvisoDeMesaNoMestre[]
}

/** Quantos avisos `doMestre()` guarda: a tela só precisa ver os novos a cada mudança. */
export const AVISOS_DO_MESTRE_MAX = 8

export interface ContextoDoJogoDeMesa {
  /** A conexão do jogador AGORA; `null` = fora do ar ou esquecido. */
  conexaoDe(playerId: string): string | null
  randomId(): string
  catalogo: CatalogoDeJogosDeMesa
}

export interface JogoDeMesaNoHost {
  /** A referência opaca do jogador na lista de convidáveis (nunca o playerId). */
  refDe(playerId: string): string
  jogadorDaRef(ref: string): string | null
  /** O que a mesa oferece a quem tocou nela. `colegas`: quem o host deixa chamar (jogando, na mesma cena). */
  mesa(propId: string, quem: PessoaNaMesa, colegas: readonly JogadorNaMesa[], mestreConvidavel: boolean): JogoDeMesaMesaMessage
  desafiar(pedido: PedidoDeDesafio): { outbound: SaidaDoJogoDeMesa[]; resultado: ResultadoDoDesafio }
  /** Só quem desafiou cancela. */
  cancelar(quem: PessoaNaMesa, convite: string): SaidaDoJogoDeMesa[]
  responder(quem: PessoaNaMesa, convite: string, aceito: boolean): SaidaDoJogoDeMesa[]
  lance(quem: PessoaNaMesa, partida: string, versao: number, indice: number): SaidaDoJogoDeMesa[]
  desistir(quem: PessoaNaMesa, partida: string): SaidaDoJogoDeMesa[]
  /** O host já conferiu cena e recorte. Quem tem lugar na partida recebe a visão do lugar (reabrir a janela). */
  assistir(playerId: string, propId: string): SaidaDoJogoDeMesa[]
  sair(playerId: string, partida: string): SaidaDoJogoDeMesa[]
  /** "Encerrar" do mestre, de partida ou de convite. `null` = nada a encerrar. */
  encerrar(id: string): SaidaDoJogoDeMesa[] | null
  /** A conexão do jogador é nova (entrou, voltou): o convite e o estado de novo. */
  entrou(playerId: string): SaidaDoJogoDeMesa[]
  /** A conexão caiu: o convite dele fecha; a partida espera a volta, e os outros veem o lugar dele desligado. */
  caiu(playerId: string): SaidaDoJogoDeMesa[]
  /** Expulso, dispensado ou passado a outro jogador: o convite fecha e a partida conta como desistência dele. */
  esquecer(playerId: string): SaidaDoJogoDeMesa[]
  /**
   * "É ela": quem entrou com a conexão nova (`de`) é a mesma pessoa que `para`. O lugar, o convite e o assistir de
   * `de` passam a `para`; onde `para` já tem lugar, o de `de` sai (desistência no jogo, convite fechado).
   */
  juntar(de: string, para: JogadorNaMesa): SaidaDoJogoDeMesa[]
  /** A mesa saiu do mapa (apagada, virou outra mobília, a cena fechou): a partida e os convites dela acabam. */
  mesasQueSairam(continua: (propId: string) => boolean): SaidaDoJogoDeMesa[]
  doMestre(): JogosDeMesaNoMestre
}

interface Convite {
  id: string
  propId: string
  jogo: IdDoJogo
  motor: MotorDeJogoDeMesa
  lugares: PessoaNaMesa[]
  aceitos: boolean[]
}

interface Partida {
  id: string
  propId: string
  jogo: IdDoJogo
  motor: MotorDeJogoDeMesa
  estado: unknown
  versao: number
  lugares: PessoaNaMesa[]
  /** playerIds de quem assiste (sem lugar). */
  assistindo: Set<string>
  encerradaPeloMestre: boolean
}

/** O Encerrar do mestre mora na ficha da mesa: sem a mesa, o host encerra sozinho. */
const MOTIVO_DA_MESA_QUE_SAIU = 'A mesa saiu do mapa.'

const FNV_INICIO = 0x811c9dc5
const FNV_PRIMO = 0x01000193

/** A semente do sorteio (dominó) sai do id aleatório do host, nunca do jogador: FNV-1a de 32 bits. */
function sementeDe(id: string): number {
  let hash = FNV_INICIO
  for (let i = 0; i < id.length; i += 1) hash = Math.imul(hash ^ id.charCodeAt(i), FNV_PRIMO) >>> 0
  return hash
}

const chaveDe = (p: PessoaNaMesa): string => (p.tipo === 'mestre' ? 'mestre' : `jogador:${p.playerId}`)
const chaveDoJogador = (playerId: string): string => `jogador:${playerId}`
const nomeDe = (p: PessoaNaMesa): string => (p.tipo === 'mestre' ? NOME_DO_MESTRE_NA_MESA : p.nome)
const nomesDe = (lugares: readonly PessoaNaMesa[]): string[] => lugares.map(nomeDe)
const lugarPorChave = (lugares: readonly PessoaNaMesa[], chave: string): number => lugares.findIndex((l) => chaveDe(l) === chave)
const lugarOuNulo = (lugar: number): number | null => (lugar === -1 ? null : lugar)
const acabou = (p: Partida): boolean => p.encerradaPeloMestre || p.motor.resultado(p.estado) !== null

export function criarJogoDeMesaNoHost(ctx: ContextoDoJogoDeMesa): JogoDeMesaNoHost {
  const convites = new Map<string, Convite>()
  /** Por id: as em andamento e a última que acabou em cada mesa. */
  const partidas = new Map<string, Partida>()
  const refPorJogador = new Map<string, string>()
  const jogadorPorRef = new Map<string, string>()
  const avisos: AvisoDeMesaNoMestre[] = []
  /** Prefixo aleatório tirado no primeiro aviso, para o id não repetir o de outro host (a Visão de jogador recomeça). */
  let prefixoDosAvisos: string | null = null
  let avisosDados = 0

  type Ocorrido = { tipo: 'convite'; motivo: string } | { tipo: 'partida'; motivo: string } | { tipo: 'partida'; resultado: Resultado }
  const avisarOMestre = (item: Convite | Partida, ocorrido: Ocorrido) => {
    prefixoDosAvisos ??= ctx.randomId()
    avisosDados += 1
    const lugarDoMestre = lugarOuNulo(lugarPorChave(item.lugares, 'mestre'))
    avisos.push({ id: `${prefixoDosAvisos}:${avisosDados}`, jogo: item.jogo, nomes: nomesDe(item.lugares), lugarDoMestre, ...ocorrido })
    if (avisos.length > AVISOS_DO_MESTRE_MAX) avisos.splice(0, avisos.length - AVISOS_DO_MESTRE_MAX)
  }

  const aoJogador = (playerId: string, msg: JogoDeMesaHostMessage): SaidaDoJogoDeMesa[] => {
    const clientId = ctx.conexaoDe(playerId)
    return clientId === null ? [] : [{ clientId, msg }]
  }
  const aPessoa = (p: PessoaNaMesa, msg: JogoDeMesaHostMessage): SaidaDoJogoDeMesa[] => (p.tipo === 'mestre' ? [] : aoJogador(p.playerId, msg))

  /** O convite ou a partida que acabou com alguém fora do ar: a página dele volta com a janela ainda aberta. */
  const despedidas = criarDespedidas<JogoDeMesaHostMessage>((playerId) => ctx.conexaoDe(playerId))
  /** A última mensagem do convite ou da partida: sai agora e, de novo, na volta de uma queda. */
  const despedir = (playerId: string, msg: JogoDeMesaHostMessage): SaidaDoJogoDeMesa[] => {
    despedidas.guardar(playerId, msg)
    return aoJogador(playerId, msg)
  }
  const despedirPessoa = (p: PessoaNaMesa, msg: JogoDeMesaHostMessage): SaidaDoJogoDeMesa[] => (p.tipo === 'mestre' ? [] : despedir(p.playerId, msg))

  const emAndamento = (): Partida[] => [...partidas.values()].filter((p) => !acabou(p))
  const partidaNaMesa = (propId: string): Partida | undefined => emAndamento().find((p) => p.propId === propId)
  const mesaOcupada = (propId: string): boolean => partidaNaMesa(propId) !== undefined || [...convites.values()].some((c) => c.propId === propId)
  const jogadorOcupado = (playerId: string): boolean => {
    const chave = chaveDoJogador(playerId)
    return [...convites.values(), ...emAndamento()].some((item) => lugarPorChave(item.lugares, chave) !== -1)
  }

  const conviteMsg = (c: Convite, lugar: number): JogoDeMesaConviteMessage => ({
    type: 'jogoDeMesa.convite',
    convite: c.id,
    jogo: c.jogo,
    de: nomeDe(c.lugares[0]),
    nomes: nomesDe(c.lugares),
    lugar,
  })

  /** O que um lugar (ou quem assiste, `null`) vê da partida agora. */
  const vistaDe = (p: Partida, lugar: number | null) => {
    const vez = acabou(p) ? null : p.motor.vez(p.estado)
    const resultado = p.motor.resultado(p.estado)
    return {
      vez,
      visao: p.motor.visaoDoLugar(p.estado, lugar),
      ...(lugar !== null && vez === lugar ? { lances: p.motor.lancesValidos(p.estado, lugar) } : {}),
      ...(resultado === null ? {} : { resultado }),
    }
  }

  /** Quem de cada lugar está conectado agora: quem caiu aparece desligado, e a partida espera. */
  const conectadosDe = (p: Partida): boolean[] => p.lugares.map((l) => l.tipo === 'mestre' || ctx.conexaoDe(l.playerId) !== null)

  const estadoPara = (p: Partida, lugar: number | null): JogoDeMesaEstadoMessage => ({
    type: 'jogoDeMesa.estado',
    partida: p.id,
    jogo: p.jogo,
    versao: p.versao,
    lugar,
    nomes: nomesDe(p.lugares),
    conectados: conectadosDe(p),
    ...vistaDe(p, lugar),
  })

  const estadoATodos = (p: Partida): SaidaDoJogoDeMesa[] => [
    ...p.lugares.flatMap((l, i) => aPessoa(l, estadoPara(p, i))),
    ...[...p.assistindo].flatMap((playerId) => aoJogador(playerId, estadoPara(p, null))),
  ]

  const fimATodos = (p: Partida, msg: JogoDeMesaFimMessage): SaidaDoJogoDeMesa[] => [
    ...p.lugares.flatMap((l) => despedirPessoa(l, msg)),
    ...[...p.assistindo].flatMap((playerId) => despedir(playerId, msg)),
  ]

  /**
   * Depois de o estado mudar: o estado novo a todos e, se acabou, o fim (a mesa fica livre). `avisar`: o fim vira
   * aviso na tela do mestre (não quando o lance foi dele, nem na desistência, que avisa quem desistiu).
   */
  const depoisDaMudanca = (p: Partida, avisar: boolean): SaidaDoJogoDeMesa[] => {
    const resultado = p.motor.resultado(p.estado)
    const estados = estadoATodos(p)
    if (resultado === null) return estados
    if (avisar) avisarOMestre(p, { tipo: 'partida', resultado })
    return [...estados, ...fimATodos(p, { type: 'jogoDeMesa.fim', partida: p.id, resultado })]
  }

  const fecharConvite = (c: Convite, motivo: string, peloMestre: boolean): SaidaDoJogoDeMesa[] => {
    convites.delete(c.id)
    if (!peloMestre) avisarOMestre(c, { tipo: 'convite', motivo })
    return c.lugares.flatMap((l) => despedirPessoa(l, { type: 'jogoDeMesa.conviteFechado', convite: c.id, motivo }))
  }

  const comecar = (c: Convite): SaidaDoJogoDeMesa[] => {
    let estado: unknown
    try {
      estado = c.motor.comecar(c.lugares.length, sementeDe(c.id))
    } catch {
      return fecharConvite(c, 'O jogo não pôde começar.', false)
    }
    convites.delete(c.id)
    // A partida que acabou nesta mesa sai da lista do mestre: fica só a nova.
    for (const [id, velha] of partidas) if (velha.propId === c.propId) partidas.delete(id)
    const p: Partida = { id: c.id, propId: c.propId, jogo: c.jogo, motor: c.motor, estado, versao: 0, lugares: c.lugares, assistindo: new Set(), encerradaPeloMestre: false }
    partidas.set(p.id, p)
    return estadoATodos(p)
  }

  /** O host fecha a partida sem vencedor. `avisar`: o mestre não a encerrou com a mão dele (a mesa sumiu). */
  const encerrarPartida = (p: Partida, motivo: string, avisar: boolean): SaidaDoJogoDeMesa[] => {
    p.encerradaPeloMestre = true
    if (avisar) avisarOMestre(p, { tipo: 'partida', motivo })
    return fimATodos(p, { type: 'jogoDeMesa.fim', partida: p.id, motivo })
  }

  const desistirDoLugar = (p: Partida, lugar: number): SaidaDoJogoDeMesa[] => {
    p.estado = p.motor.desistir(p.estado, lugar)
    p.versao += 1
    const quem = p.lugares[lugar]
    // O aviso diz quem desistiu: o resultado do motor só diz "desistência".
    if (quem.tipo !== 'mestre') avisarOMestre(p, { tipo: 'partida', motivo: `${nomeDe(quem)} desistiu.` })
    if (p.motor.resultado(p.estado) !== null) return depoisDaMudanca(p, false)
    // Motor que não fecha a partida na desistência: o host fecha, sem vencedor.
    return encerrarPartida(p, `${nomeDe(quem)} desistiu.`, false)
  }

  /** Fecha os convites em que o jogador tem lugar (caiu ou foi expulso). */
  const fecharConvitesDe = (playerId: string): SaidaDoJogoDeMesa[] => {
    const chave = chaveDoJogador(playerId)
    return [...convites.values()].flatMap((c) => {
      const lugar = lugarPorChave(c.lugares, chave)
      return lugar === -1 ? [] : fecharConvite(c, `${nomeDe(c.lugares[lugar])} saiu.`, false)
    })
  }

  const jogar = (p: Partida, lugar: number, indice: number): SaidaDoJogoDeMesa[] => {
    const lances = p.motor.lancesValidos(p.estado, lugar)
    if (indice < 0 || indice >= lances.length) return []
    let resposta: RespostaDoLance<unknown>
    try {
      resposta = p.motor.jogar(p.estado, lugar, lances[indice])
    } catch {
      return []
    }
    if (!resposta.ok) return []
    p.estado = resposta.estado
    p.versao += 1
    return depoisDaMudanca(p, p.lugares[lugar].tipo !== 'mestre')
  }

  const partidaNoMestre = (p: Partida): PartidaNoMestre => {
    const lugar = lugarOuNulo(lugarPorChave(p.lugares, 'mestre'))
    return {
      partida: p.id,
      propId: p.propId,
      jogo: p.jogo,
      nomes: nomesDe(p.lugares),
      conectados: conectadosDe(p),
      versao: p.versao,
      lugarDoMestre: lugar,
      acabou: acabou(p),
      // Cópia: o motor pode devolver pedaços do próprio estado, e a tela do mestre não mexe nele.
      ...structuredClone(vistaDe(p, lugar)),
    }
  }

  const refDe = (playerId: string): string => {
    const existente = refPorJogador.get(playerId)
    if (existente !== undefined) return existente
    const ref = ctx.randomId()
    refPorJogador.set(playerId, ref)
    jogadorPorRef.set(ref, playerId)
    return ref
  }

  return {
    refDe,

    jogadorDaRef(ref) {
      return jogadorPorRef.get(ref) ?? null
    },

    mesa(propId, quem, colegas, mestreConvidavel) {
      const jogos = Object.values(ctx.catalogo).flatMap((m) => (m === undefined ? [] : [{ id: m.id, nome: m.nome, min: m.lugares.min, max: m.lugares.max }]))
      const livres = colegas.filter((c) => chaveDoJogador(c.playerId) !== chaveDe(quem) && !jogadorOcupado(c.playerId))
      const msg: JogoDeMesaMesaMessage = {
        type: 'jogoDeMesa.mesa',
        propId,
        jogos,
        convidaveis: livres.map((c) => ({ ref: refDe(c.playerId), nome: c.nome })),
        mestre: quem.tipo === 'jogador' && mestreConvidavel,
      }
      const partida = partidaNaMesa(propId)
      return partida === undefined ? msg : { ...msg, emAndamento: { partida: partida.id, jogo: partida.jogo, nomes: nomesDe(partida.lugares) } }
    },

    desafiar({ propId, jogo, quem, convidados }) {
      const recusa = (motivo: MotivoDaRecusaDeMesa) => ({ outbound: [], resultado: { ok: false as const, motivo } })
      const motor = ctx.catalogo[jogo]
      const lugares = [quem, ...convidados]
      if (motor === undefined || lugares.length < motor.lugares.min || lugares.length > motor.lugares.max) return recusa('indisponivel')
      if (new Set(lugares.map(chaveDe)).size !== lugares.length) return recusa('indisponivel')
      if (mesaOcupada(propId) || lugares.some((l) => l.tipo === 'jogador' && jogadorOcupado(l.playerId))) return recusa('ocupado')
      const c: Convite = { id: ctx.randomId(), propId, jogo, motor, lugares, aceitos: lugares.map((_, i) => i === 0) }
      convites.set(c.id, c)
      return { outbound: lugares.flatMap((l, i) => aPessoa(l, conviteMsg(c, i))), resultado: { ok: true, convite: c.id } }
    },

    cancelar(quem, id) {
      const c = convites.get(id)
      return c === undefined || lugarPorChave(c.lugares, chaveDe(quem)) !== 0 ? [] : fecharConvite(c, `${nomeDe(quem)} cancelou o desafio.`, quem.tipo === 'mestre')
    },

    responder(quem, id, aceito) {
      const c = convites.get(id)
      const lugar = c === undefined ? -1 : lugarPorChave(c.lugares, chaveDe(quem))
      // Quem desafiou (lugar 0) já aceitou; quem não está no convite não responde.
      if (c === undefined || lugar <= 0) return []
      if (!aceito) return fecharConvite(c, `${nomeDe(quem)} recusou.`, quem.tipo === 'mestre')
      c.aceitos[lugar] = true
      return c.aceitos.every(Boolean) ? comecar(c) : []
    },

    lance(quem, id, versao, indice) {
      const p = partidas.get(id)
      if (p === undefined || acabou(p) || versao !== p.versao) return []
      const lugar = lugarPorChave(p.lugares, chaveDe(quem))
      return lugar === -1 || p.motor.vez(p.estado) !== lugar ? [] : jogar(p, lugar, indice)
    },

    desistir(quem, id) {
      const p = partidas.get(id)
      const lugar = p === undefined ? -1 : lugarPorChave(p.lugares, chaveDe(quem))
      return p === undefined || acabou(p) || lugar === -1 ? [] : desistirDoLugar(p, lugar)
    },

    assistir(playerId, propId) {
      const p = partidaNaMesa(propId)
      if (p === undefined) return []
      const lugar = lugarOuNulo(lugarPorChave(p.lugares, chaveDoJogador(playerId)))
      if (lugar === null) p.assistindo.add(playerId)
      return aoJogador(playerId, estadoPara(p, lugar))
    },

    sair(playerId, id) {
      partidas.get(id)?.assistindo.delete(playerId)
      return []
    },

    encerrar(id) {
      const c = convites.get(id)
      if (c !== undefined) return fecharConvite(c, 'O mestre cancelou o desafio.', true)
      const p = partidas.get(id)
      return p === undefined || acabou(p) ? null : encerrarPartida(p, 'A partida foi encerrada pelo mestre.', false)
    },

    entrou(playerId) {
      const chave = chaveDoJogador(playerId)
      const dosConvites = [...convites.values()].flatMap((c) => {
        const lugar = lugarPorChave(c.lugares, chave)
        return lugar === -1 ? [] : aoJogador(playerId, conviteMsg(c, lugar))
      })
      const dasPartidas = emAndamento().flatMap((p) => {
        // De volta ao lugar: todos veem o lugar religado, e ele recebe o estado de novo.
        if (lugarPorChave(p.lugares, chave) !== -1) return estadoATodos(p)
        return p.assistindo.has(playerId) ? aoJogador(playerId, estadoPara(p, null)) : []
      })
      return [...despedidas.naVolta(playerId), ...dosConvites, ...dasPartidas]
    },

    caiu(playerId) {
      // A partida espera a volta: os outros lugares e quem assiste veem o lugar dele desligado.
      const chave = chaveDoJogador(playerId)
      const dasPartidas = emAndamento().flatMap((p) => (lugarPorChave(p.lugares, chave) === -1 ? [] : estadoATodos(p)))
      return [...fecharConvitesDe(playerId), ...dasPartidas]
    },

    esquecer(playerId) {
      const chave = chaveDoJogador(playerId)
      const dasPartidas = emAndamento().flatMap((p) => {
        p.assistindo.delete(playerId)
        const lugar = lugarPorChave(p.lugares, chave)
        return lugar === -1 ? [] : desistirDoLugar(p, lugar)
      })
      return [...fecharConvitesDe(playerId), ...dasPartidas]
    },

    juntar(de, para) {
      const chave = chaveDoJogador(de)
      const chavePara = chaveDoJogador(para.playerId)
      const pessoa: PessoaNaMesa = { tipo: 'jogador', playerId: para.playerId, nome: para.nome }
      const dosConvites = [...convites.values()].flatMap((c) => {
        const lugar = lugarPorChave(c.lugares, chave)
        if (lugar === -1) return []
        if (lugarPorChave(c.lugares, chavePara) !== -1) return fecharConvite(c, `${nomeDe(c.lugares[lugar])} saiu.`, false)
        c.lugares[lugar] = pessoa
        // Os outros lugares veem o nome certo; o dele chega pelo `entrou` da conexão nova.
        return c.lugares.flatMap((l, i) => (i === lugar ? [] : aPessoa(l, conviteMsg(c, i))))
      })
      const dasPartidas = emAndamento().flatMap((p) => {
        const lugar = lugarPorChave(p.lugares, chave)
        const temLugar = lugarPorChave(p.lugares, chavePara) !== -1
        if (p.assistindo.delete(de) && !temLugar) p.assistindo.add(para.playerId)
        if (lugar === -1) return []
        if (temLugar) return desistirDoLugar(p, lugar)
        // O estado com o nome novo sai a todos pelo `entrou` da conexão nova.
        p.lugares[lugar] = pessoa
        return []
      })
      return [...dosConvites, ...dasPartidas]
    },

    mesasQueSairam(continua) {
      const dosConvites = [...convites.values()].flatMap((c) => (continua(c.propId) ? [] : fecharConvite(c, MOTIVO_DA_MESA_QUE_SAIU, false)))
      const dasPartidas = emAndamento().flatMap((p) => (continua(p.propId) ? [] : encerrarPartida(p, MOTIVO_DA_MESA_QUE_SAIU, true)))
      return [...dosConvites, ...dasPartidas]
    },

    doMestre() {
      return {
        convites: [...convites.values()].map((c) => ({
          convite: c.id,
          propId: c.propId,
          jogo: c.jogo,
          nomes: nomesDe(c.lugares),
          aceitos: [...c.aceitos],
          lugarDoMestre: lugarOuNulo(lugarPorChave(c.lugares, 'mestre')),
        })),
        partidas: [...partidas.values()].map(partidaNoMestre),
        avisos: structuredClone(avisos),
      }
    },
  }
}
