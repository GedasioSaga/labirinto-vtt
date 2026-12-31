import type { PremioGuardado } from '../lib/savedTable'
import { passouDaNota } from '../minigames/danca/regras'
import type { DificuldadeDanca, LetraDanca, MinigameDanca } from '../minigames/danca/tipos'
import {
  DANCA_COMECAR_EM_MS,
  type DancaColegasMessage,
  type DancaConviteMessage,
  type DancaDesfechoMessage,
  type DancaDesistirMessage,
  type DancaEstadoMessage,
  type DancaFimMessage,
  type DancaHostMessage,
  type DancaLinhaDaMesa,
  type DancaMotivoDoFim,
  type DancaPlacarAoVivo,
  type DancaPlacarFinal,
  type DancaProntoMessage,
  type DancaStatus,
  type DancaToquesMessage,
} from './protocoloDaDanca'
import { JOGOS_DE_CONVITE } from '../regras/convite/vidaDoConvite'
import { criarConviteDoMinijogo } from './conviteDoMinijogo'
import { criarDespedidas } from './despedidasDosMinijogos'

/**
 * MINIGAME DE DANÇA AO VIVO, lado do mestre: a dança ativa e as regras de
 * quem dança, quem fica de fora e quando sai o desfecho. Puro e síncrono como
 * a `hostSession`, que o monta, encaminha as mensagens e aplica o que volta.
 *
 * Decisões do usuário (12/10/2026): o mestre escolhe quem dança; todos
 * começam juntos; a porta ligada só abre se TODOS os que dançaram passarem.
 * Quem cai no meio da música conta como "não passou". Encerrar antes do fim
 * não tem desfecho: nada foi ganho nem perdido.
 *
 * Uma dança ativa por vez. Mensagem de outra sessão, de quem não foi chamado
 * ou fora de fase morre calada: responder "recusado" só ensinaria que ela existe.
 */

/** Uma mensagem da dança para uma conexão (cabe em `Outbound` da sessão). */
export interface SaidaDaDanca {
  clientId: string
  msg: DancaHostMessage
}

/** `fim`: saiu o desfecho; `encerrada`: o mestre encerrou antes. As duas deixam convidar de novo. */
export type DancaFase = 'convite' | 'musica' | 'pausa' | 'fim' | 'encerrada'

/** A porta ligada no convite, com a cena dela (ausente = a aberta no editor), para o "Applied" da ponte. */
export interface PortaDaDanca {
  wallId: string
  sceneId?: string
  /** Nome da cena de FUNDO, para o aviso do mestre dizer onde. */
  sceneName?: string
}

/**
 * O desafio congelado no convite: o mestre pode mexer no pino durante a dança
 * sem mudar a que está valendo (as setas que já foram aos jogadores, inclusive).
 */
export interface DancaCongelada {
  pinId: string
  minigame: MinigameDanca
  porta?: PortaDaDanca
}

export interface DancaParticipanteNoMestre {
  playerId: string
  nome: string
  status: DancaStatus
  conectado: boolean
  dificuldade?: DificuldadeDanca
  /** O último placar ao vivo que chegou (`danca.toques`). */
  placar?: DancaPlacarAoVivo
  /** O placar final de quem terminou (`danca.fim`). */
  final?: DancaPlacarFinal
  /** Só depois do desfecho. */
  passou?: boolean
}

/** O que o painel do MESTRE lê da dança: fase, cada participante e, no fim, o desfecho. Nunca vai pela rede. */
export interface DancaAoVivo {
  sessao: string
  pinId: string
  npc: string
  fase: DancaFase
  notaMin: LetraDanca
  temPorta: boolean
  /**
   * Prêmio e consequência CONGELADOS no convite, não os do pino de agora: o
   * mestre pode editar o pino no meio da dança, e o desfecho do painel tem de
   * dizer o mesmo que os avisos e o que foi aplicado.
   */
  premio: MinigameDanca['premio']
  consequencia: MinigameDanca['consequencia']
  participantes: DancaParticipanteNoMestre[]
  desfecho?: { todosPassaram: boolean; portaAberta: boolean }
}

/**
 * `musica` não sai da sessão: é o painel da sala que recusa a música importada
 * sem pasta da aventura, de onde `/sons` a serviria (SONS F5d, `dancaNoPainel.ts`).
 */
export type DancaConviteResultado = { ok: true; sessao: string; convidados: number } | { ok: false; motivo: 'pino' | 'ocupada' | 'ninguem' | 'musica' }

/**
 * O desfecho para o INTEGRADOR (a ponte): a porta a destrancar e abrir, os
 * itens a pôr nas mochilas e o que o mestre precisa ler para aplicar à mão.
 * Nada disto vai a jogador.
 */
export interface DancaDesfechoSinal {
  sessao: string
  npc: string
  todosPassaram: boolean
  porta?: PortaDaDanca
  premio: MinigameDanca['premio']
  consequencia: MinigameDanca['consequencia']
  mesa: { playerId: string; nome: string; passou: boolean; letra: DancaLinhaDaMesa['letra']; precisao: number }[]
  /** Prêmio `item` com todos passando: o id novo do item de cada um. A ponte acha a ficha dele e grava a mochila. */
  itens: ItemDaDanca[]
  /** Quem teve a ficha recusada pediu o prêmio outra vez: só os `itens` valem, porque a porta e os avisos já saíram com o desfecho. */
  soPremio?: true
  /** A ponte preenche: os nomes de quem ficou sem o item, por a ficha não estar numa cena aberta ou por o Lobby não a aceitar. */
  entrega?: { semFicha: string[]; recusadas: string[] }
}

export interface ItemDaDanca {
  playerId: string
  nome: string
  itemId: string
  texto: string
}

/** O que a SESSÃO grava por conta do desfecho: recados e pistas de cada um (a pista em "Minhas pistas", aba Lugares). */
export interface EfeitosDaDanca {
  notas: { playerId: string; texto: string }[]
  pistas: { playerId: string; titulo: string; texto: string; fonte: string }[]
}

export interface DesfechoDaDanca {
  outbound: SaidaDaDanca[]
  sinal: DancaDesfechoSinal
  efeitos: EfeitosDaDanca
}

/** O prêmio que esperava: o que ela lê e o item a pôr na mochila. */
export type PremioDeNovo = Pick<DesfechoDaDanca, 'outbound' | 'sinal'>

/** `msg` nula: veio da mesa guardada, e a dança já não está em tela nenhuma. */
interface PremioDaPessoa {
  espera: boolean
  readonly msg: DancaDesfechoMessage | null
  readonly sinal: DancaDesfechoSinal
}

export interface ContextoDaDanca {
  /** A conexão do jogador AGORA; `null` = fora do ar ou esquecido. */
  conexaoDe(playerId: string): string | null
  randomId(): string
}

/** Título da pista quando o NPC ficou sem nome. */
const TITULO_DA_PISTA_SEM_NPC = 'Desafio de dança'

interface Participante {
  playerId: string
  nome: string
  status: DancaStatus
  dificuldade?: DificuldadeDanca
  placar?: DancaPlacarAoVivo
  final?: DancaPlacarFinal
  passou?: boolean
}

interface Danca {
  sessao: string
  conf: DancaCongelada
  fase: DancaFase
  /** Na ordem da sala (a do painel Grupo). */
  participantes: Participante[]
  desfecho?: { todosPassaram: boolean; portaAberta: boolean }
}

export interface DancaNoHost {
  convidar(conf: DancaCongelada, convidados: readonly { playerId: string; nome: string }[]): { outbound: SaidaDaDanca[]; resultado: DancaConviteResultado }
  pronto(playerId: string, msg: DancaProntoMessage): SaidaDaDanca[]
  toques(playerId: string, msg: DancaToquesMessage): SaidaDaDanca[]
  fim(playerId: string, msg: DancaFimMessage): SaidaDaDanca[]
  /** Fechou a tela ("Agora não" no convite, ou no meio da música). */
  desistir(playerId: string, msg: DancaDesistirMessage): SaidaDaDanca[]
  /** `null` = nada a fazer (sem convite aberto, ou ninguém pronto e conectado). */
  comecar(): SaidaDaDanca[] | null
  pausar(): SaidaDaDanca[] | null
  retomar(): SaidaDaDanca[] | null
  encerrar(): SaidaDaDanca[] | null
  /** A conexão do jogador é nova (entrou, voltou, "É ela"): o que ela precisa receber da dança. */
  entrou(playerId: string): SaidaDaDanca[]
  /** A conexão caiu (já sem `conexaoDe`): no meio da música, quem dançava sai. */
  caiu(playerId: string): SaidaDaDanca[]
  /** O jogador foi expulso (já sem `conexaoDe`). */
  esquecer(playerId: string): SaidaDaDanca[]
  /** Todos os que dançam terminaram ou saíram: o desfecho, uma vez só. */
  concluirSePronta(): DesfechoDaDanca | null
  /** O Lobby não aceitou a ficha destas pessoas: o prêmio delas espera aqui, e é isto que elas leem no lugar do desfecho. */
  guardarPremio(playerIds: readonly string[]): SaidaDaDanca[]
  /** O `danca.fim` repetido de quem teve a ficha recusada: o prêmio que esperava, uma vez. `null` = nada espera por esta mensagem. */
  premioDeNovo(playerId: string, msg: DancaFimMessage): PremioDeNovo | null
  /** Ela entrou na mesa: o prêmio que esperava, uma vez, sem ela pedir. `null` = nada espera, ou há uma dança aberta. */
  premioNaVolta(playerId: string): PremioDeNovo | null
  /** O prêmio que ainda espera por ela, para a mesa guardada. */
  premioEsperando(playerId: string): PremioGuardado | undefined
  /** A mesa guardada devolve o prêmio que esperava. */
  reporPremio(playerId: string, nome: string, premio: PremioGuardado): void
  /** O mestre desfez a retomada: o que ainda espera sai desta pessoa. */
  tirarPremio(playerId: string): PremioGuardado | undefined
  aoVivo(): DancaAoVivo | null
}

const comPrimeiro = (fase: DancaFase): boolean => fase === 'convite' || fase === 'musica' || fase === 'pausa'

/** Quem foi chamada anda pela regra do convite, nas palavras da dança. */
const { acontece } = criarConviteDoMinijogo<DancaStatus>(JOGOS_DE_CONVITE.danca, {
  convidada: 'convidado',
  pronta: 'pronto',
  jogando: 'dancando',
  terminou: 'terminou',
  recusou: 'fora',
  saiu: 'saiu',
})

export function criarDancaNoHost(ctx: ContextoDaDanca): DancaNoHost {
  let danca: Danca | null = null
  /** Quem caiu no meio volta com a dança aberta na tela: na volta ouve como ela acabou. */
  const despedidas = criarDespedidas<DancaHostMessage>((playerId) => ctx.conexaoDe(playerId))
  /** O último prêmio em item de cada um. `espera`: a ficha foi recusada, e a tela dela ainda pode pedi-lo, mesmo com outra dança aberta. */
  const premios = new Map<string, PremioDaPessoa>()

  /** A dança que ainda aceita mensagem (convite, música ou pausa). */
  const ativa = (): Danca | null => (danca !== null && comPrimeiro(danca.fase) ? danca : null)

  const para = (p: Pick<Participante, 'playerId'>, msg: DancaHostMessage): SaidaDaDanca[] => {
    const clientId = ctx.conexaoDe(p.playerId)
    return clientId === null ? [] : [{ clientId, msg }]
  }

  const entregar = (playerId: string, premio: PremioDaPessoa): PremioDeNovo => {
    premio.espera = false
    return { outbound: premio.msg === null ? [] : despedir({ playerId }, premio.msg), sinal: premio.sinal }
  }

  const premioEsperando = (playerId: string): PremioGuardado | undefined => {
    const premio = premios.get(playerId)
    const item = premio?.espera === true ? premio.sinal.itens.at(0) : undefined
    return premio === undefined || item === undefined ? undefined : { npc: premio.sinal.npc, texto: item.texto, itemId: item.itemId }
  }

  /** A última mensagem da dança para ele: sai agora e, de novo, na volta de uma queda. */
  const despedir = (p: Pick<Participante, 'playerId'>, msg: DancaHostMessage): SaidaDaDanca[] => {
    despedidas.guardar(p.playerId, msg)
    return para(p, msg)
  }

  const estadoDe = (d: Danca): DancaEstadoMessage => ({
    type: 'danca.estado',
    sessao: d.sessao,
    fase: d.fase === 'convite' ? 'convite' : d.fase === 'pausa' ? 'pausa' : 'musica',
    participantes: d.participantes.map((p) => ({ playerId: p.playerId, status: p.status })),
  })

  /** O estado a quem segue na dança: o `fora` já recebeu o `danca.encerra`. */
  const estadoATodos = (d: Danca): SaidaDaDanca[] => {
    const estado = estadoDe(d)
    return d.participantes.filter((p) => p.status !== 'fora').flatMap((p) => para(p, estado))
  }

  const conviteDe = (d: Danca): DancaConviteMessage => {
    const m = d.conf.minigame
    return {
      type: 'danca.convite',
      sessao: d.sessao,
      pinId: d.conf.pinId,
      npc: m.npc,
      fala: m.fala,
      permitida: m.permitida,
      notaMin: m.notaMin,
      premio: { ...m.premio },
      musica: m.musica,
      participantes: d.participantes.map((p) => ({ playerId: p.playerId, nome: p.nome })),
    }
  }

  const encerra = (d: Danca, motivo: DancaMotivoDoFim): DancaHostMessage => ({ type: 'danca.encerra', sessao: d.sessao, motivo })

  /** Quem dançava caiu, recarregou a página, fechou a tela ou foi expulso: não passou, e o desfecho não espera por ele. `false` = não dançava. */
  const tirarDaPista = (d: Danca, p: Participante, evento: 'cair' | 'fechar'): boolean => {
    if (p.status !== 'dancando' || !acontece(p, evento)) return false
    despedidas.guardar(p.playerId, encerra(d, 'saiu'))
    return true
  }

  /** A dança e o participante, se a mensagem vale: mesma sessão, fase certa e quem foi chamado. */
  const doJogador = (playerId: string, sessao: string, fases: readonly DancaFase[]): { d: Danca; p: Participante } | null => {
    const d = danca
    if (d === null || d.sessao !== sessao || !fases.includes(d.fase)) return null
    const p = d.participantes.find((item) => item.playerId === playerId)
    return p === undefined ? null : { d, p }
  }

  const naMusica = ['musica', 'pausa'] as const

  /** Pausa e retoma vão a quem ainda dança: quem terminou espera o desfecho. */
  const aQuemDanca = (d: Danca, msg: DancaHostMessage): SaidaDaDanca[] => d.participantes.filter((p) => p.status === 'dancando').flatMap((p) => para(p, msg))

  const linhaDaMesa = (p: Participante): DancaLinhaDaMesa['letra'] => (p.final === undefined ? 'Saiu' : p.final.falhou ? 'Falhou' : p.final.letra)

  /** Quem terminou, pela música inteira; quem saiu, pelo último placar ao vivo (0 = caiu antes do primeiro lote). */
  const precisaoFinal = (p: Participante): number => p.final?.precisao ?? p.placar?.precisao ?? 0

  return {
    convidar(conf, convidados) {
      if (ativa() !== null) return { outbound: [], resultado: { ok: false, motivo: 'ocupada' } }
      if (convidados.length === 0) return { outbound: [], resultado: { ok: false, motivo: 'ninguem' } }
      const d: Danca = {
        sessao: ctx.randomId(),
        conf,
        fase: 'convite',
        participantes: convidados.map((c) => ({ playerId: c.playerId, nome: c.nome, status: 'convidado' })),
      }
      danca = d
      const convite = conviteDe(d)
      return { outbound: d.participantes.flatMap((p) => para(p, convite)), resultado: { ok: true, sessao: d.sessao, convidados: d.participantes.length } }
    },

    pronto(playerId, msg) {
      const achado = doJogador(playerId, msg.sessao, ['convite'])
      if (achado === null) return []
      const { d, p } = achado
      // "Só Expert" do mestre vale no host: a tela do jogador pode estar velha (ou mentir).
      const permitida = d.conf.minigame.permitida
      if (permitida !== 'escolha' && permitida !== msg.dificuldade) return []
      if (p.status === 'pronto' && p.dificuldade === msg.dificuldade) return []
      if (!acontece(p, 'aprontar')) return []
      p.dificuldade = msg.dificuldade
      return estadoATodos(d)
    },

    toques(playerId, msg) {
      const achado = doJogador(playerId, msg.sessao, naMusica)
      if (achado === null || achado.p.status !== 'dancando') return []
      const { d, p } = achado
      p.placar = { ...msg.placar }
      const colegas: DancaColegasMessage = { type: 'danca.colegas', sessao: d.sessao, playerId, eventos: msg.eventos, placar: msg.placar }
      // Nunca ao remetente: a tela dele já desenhou os próprios toques.
      return d.participantes.filter((o) => o.playerId !== playerId && (o.status === 'dancando' || o.status === 'terminou')).flatMap((o) => para(o, colegas))
    },

    fim(playerId, msg) {
      const achado = doJogador(playerId, msg.sessao, naMusica)
      if (achado === null || !acontece(achado.p, 'terminar')) return []
      achado.p.final = { ...msg.placar }
      return estadoATodos(achado.d)
    },

    desistir(playerId, msg) {
      const achado = doJogador(playerId, msg.sessao, ['convite', ...naMusica])
      if (achado === null) return []
      const { d, p } = achado
      // Quem terminou só esperava o desfecho: o placar dela vale do mesmo jeito.
      return tirarDaPista(d, p, 'fechar') || acontece(p, 'fechar') ? estadoATodos(d) : []
    },

    comecar() {
      const d = danca
      if (d === null || d.fase !== 'convite') return null
      // Pronto E na sala agora: quem caiu depois do Pronto não ouviria o "começar".
      const dancam = d.participantes.flatMap((p) => (p.status === 'pronto' && p.dificuldade !== undefined && ctx.conexaoDe(p.playerId) !== null ? [{ p, dificuldade: p.dificuldade }] : []))
      if (dancam.length === 0) return null
      const outbound: SaidaDaDanca[] = []
      for (const p of d.participantes) {
        // Quem disse "Agora não" já fechou a tela: não precisa ouvir de novo.
        if (dancam.some((item) => item.p === p) || !acontece(p, 'fechar')) continue
        outbound.push(...despedir(p, encerra(d, 'fora')))
      }
      for (const { p } of dancam) acontece(p, 'comecar')
      d.fase = 'musica'
      const comecar: DancaHostMessage = {
        type: 'danca.comecar',
        sessao: d.sessao,
        emMs: DANCA_COMECAR_EM_MS,
        participantes: dancam.map(({ p, dificuldade }) => ({ playerId: p.playerId, nome: p.nome, dificuldade })),
      }
      for (const { p } of dancam) outbound.push(...para(p, comecar))
      return [...outbound, ...estadoATodos(d)]
    },

    pausar() {
      const d = danca
      if (d === null || d.fase !== 'musica') return null
      d.fase = 'pausa'
      return aQuemDanca(d, { type: 'danca.pausa', sessao: d.sessao })
    },

    retomar() {
      const d = danca
      if (d === null || d.fase !== 'pausa') return null
      d.fase = 'musica'
      return aQuemDanca(d, { type: 'danca.retoma', sessao: d.sessao })
    },

    encerrar() {
      const d = ativa()
      if (d === null) return null
      d.fase = 'encerrada'
      const msg = encerra(d, 'mestre')
      return d.participantes.filter((p) => p.status !== 'fora').flatMap((p) => despedir(p, msg))
    },

    entrou(playerId) {
      const d = ativa()
      const p = d?.participantes.find((item) => item.playerId === playerId)
      // Fora da dança de agora: a página pode ter ficado na que acabou enquanto ele estava fora do ar.
      if (d === null || p === undefined || p.status === 'fora') return despedidas.naVolta(playerId)
      // No convite, a aba nova não tem nada: o convite e o estado de novo, com o Pronto que ela já deu.
      if (d.fase === 'convite') {
        const pronto = p.status === 'pronto' && p.dificuldade !== undefined ? { pronto: p.dificuldade } : {}
        return [...para(p, { ...conviteDe(d), volta: true, ...pronto }), ...para(p, estadoDe(d))]
      }
      // No meio da música a aba nova perdeu a música: quem dançava sai, e ela fica sabendo.
      if (tirarDaPista(d, p, 'cair')) return [...para(p, encerra(d, 'saiu')), ...estadoATodos(d)]
      if (p.status === 'saiu') return para(p, encerra(d, 'saiu'))
      // Quem terminou só espera o desfecho.
      return []
    },

    caiu(playerId) {
      const d = ativa()
      const p = d?.participantes.find((item) => item.playerId === playerId)
      // No convite a queda não muda nada: quem volta recebe o convite de novo, e quem não volta fica de fora no "Começar".
      return d !== null && p !== undefined && tirarDaPista(d, p, 'cair') ? estadoATodos(d) : []
    },

    esquecer(playerId) {
      premios.delete(playerId)
      const d = ativa()
      const p = d?.participantes.find((item) => item.playerId === playerId)
      if (d === null || p === undefined) return []
      if (d.fase === 'convite') d.participantes = d.participantes.filter((item) => item !== p)
      else if (!tirarDaPista(d, p, 'fechar')) return []
      return estadoATodos(d)
    },

    concluirSePronta() {
      const d = danca
      if (d === null || (d.fase !== 'musica' && d.fase !== 'pausa')) return null
      const dancaram = d.participantes.filter((p) => p.status === 'dancando' || p.status === 'terminou' || p.status === 'saiu')
      if (dancaram.some((p) => p.status === 'dancando')) return null
      const m = d.conf.minigame
      for (const p of dancaram) p.passou = p.final !== undefined && !p.final.falhou && passouDaNota(p.final.letra, m.notaMin)
      const todosPassaram = dancaram.length > 0 && dancaram.every((p) => p.passou === true)
      // A dança é a chave: com todos passando, a porta ligada é destrancada e aberta.
      const porta = todosPassaram ? d.conf.porta : undefined
      d.fase = 'fim'
      d.desfecho = { todosPassaram, portaAberta: porta !== undefined }
      const mesa: DancaLinhaDaMesa[] = dancaram.map((p) => ({ playerId: p.playerId, nome: p.nome, letra: linhaDaMesa(p), precisao: precisaoFinal(p) }))
      const outbound: SaidaDaDanca[] = []
      const efeitos: EfeitosDaDanca = { notas: [], pistas: [] }
      const itens: DancaDesfechoSinal['itens'] = []
      for (const p of dancaram) {
        const passou = p.passou === true
        const seu: DancaDesfechoMessage['seu'] = { passou }
        if (todosPassaram && m.premio.tipo !== 'nada') seu.premio = { ...m.premio }
        if (!passou && m.consequencia.tipo !== 'nada') seu.consequencia = { ...m.consequencia }
        const msg: DancaDesfechoMessage = { type: 'danca.desfecho', sessao: d.sessao, todosPassaram, portaAberta: porta !== undefined, mesa, seu }
        // Quem saiu no meio ouve na volta que saiu, com o porquê, e não um resultado que não dançou.
        outbound.push(...(p.status === 'saiu' ? para(p, msg) : despedir(p, msg)))
        premios.delete(p.playerId)
        if (todosPassaram) {
          // O prêmio é de CADA um: a chave de latão na mochila de todos, a pista nas "Minhas pistas" de todos.
          if (m.premio.tipo === 'item' && m.premio.texto.trim() !== '') {
            const item: ItemDaDanca = { playerId: p.playerId, nome: p.nome, itemId: ctx.randomId(), texto: m.premio.texto }
            itens.push(item)
            premios.set(p.playerId, {
              espera: false,
              msg,
              sinal: { sessao: d.sessao, npc: m.npc, todosPassaram, premio: { ...m.premio }, consequencia: { ...m.consequencia }, mesa: [], itens: [item], soPremio: true },
            })
          }
          if (m.premio.tipo === 'pista') {
            const titulo = m.npc.trim() === '' ? TITULO_DA_PISTA_SEM_NPC : m.npc.trim()
            efeitos.pistas.push({ playerId: p.playerId, titulo, texto: m.premio.texto, fonte: `danca|${d.sessao}` })
          }
          // O app não tem modificador de uma vez só: o bônus vira recado, e o mestre aplica à mão.
          if (m.premio.tipo === 'bonus') efeitos.notas.push({ playerId: p.playerId, texto: `Bônus guardado: ${m.premio.texto}` })
        } else if (!passou && m.consequencia.tipo === 'teste') {
          efeitos.notas.push({ playerId: p.playerId, texto: `Consequência: ${m.consequencia.texto}` })
        }
      }
      const sinal: DancaDesfechoSinal = {
        sessao: d.sessao,
        npc: m.npc,
        todosPassaram,
        ...(porta === undefined ? {} : { porta: { ...porta } }),
        premio: { ...m.premio },
        consequencia: { ...m.consequencia },
        mesa: dancaram.map((p) => ({ playerId: p.playerId, nome: p.nome, passou: p.passou === true, letra: linhaDaMesa(p), precisao: precisaoFinal(p) })),
        itens,
      }
      return { outbound, sinal, efeitos }
    },

    guardarPremio(playerIds) {
      return playerIds.flatMap((playerId) => {
        const premio = premios.get(playerId)
        if (premio === undefined) return []
        premio.espera = true
        if (premio.msg === null) return []
        return despedir({ playerId }, { ...premio.msg, seu: { passou: premio.msg.seu.passou, fichaRecusada: true } })
      })
    },

    premioDeNovo(playerId, msg) {
      const premio = premios.get(playerId)
      return premio === undefined || !premio.espera || premio.msg?.sessao !== msg.sessao ? null : entregar(playerId, premio)
    },

    premioNaVolta(playerId) {
      const premio = premios.get(playerId)
      return premio === undefined || !premio.espera || ativa() !== null ? null : entregar(playerId, premio)
    },

    premioEsperando,

    reporPremio(playerId, nome, { npc, texto, itemId }) {
      const premio: DancaDesfechoSinal['premio'] = { tipo: 'item', texto }
      premios.set(playerId, {
        espera: true,
        msg: null,
        sinal: { sessao: '', npc, todosPassaram: true, premio, consequencia: { tipo: 'nada', texto: '' }, mesa: [], itens: [{ playerId, nome, itemId, texto }], soPremio: true },
      })
    },

    tirarPremio(playerId) {
      const premio = premioEsperando(playerId)
      premios.delete(playerId)
      return premio
    },

    aoVivo() {
      const d = danca
      if (d === null) return null
      return {
        sessao: d.sessao,
        pinId: d.conf.pinId,
        npc: d.conf.minigame.npc,
        fase: d.fase,
        notaMin: d.conf.minigame.notaMin,
        temPorta: d.conf.porta !== undefined,
        premio: { ...d.conf.minigame.premio },
        consequencia: { ...d.conf.minigame.consequencia },
        participantes: d.participantes.map((p) => ({
          playerId: p.playerId,
          nome: p.nome,
          status: p.status,
          conectado: ctx.conexaoDe(p.playerId) !== null,
          ...(p.dificuldade === undefined ? {} : { dificuldade: p.dificuldade }),
          ...(p.placar === undefined ? {} : { placar: { ...p.placar } }),
          ...(p.final === undefined ? {} : { final: { ...p.final } }),
          ...(p.passou === undefined ? {} : { passou: p.passou }),
        })),
        ...(d.desfecho === undefined ? {} : { desfecho: { ...d.desfecho } }),
      }
    },
  }
}
