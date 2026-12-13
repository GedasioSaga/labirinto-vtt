import { aliadosDe, type Equipe } from '../lib/batalha/equipes'
import type { FichaLida } from '../lib/dbt/batalha/leitura'
import type { PonteDaBatalhaDBT } from '../lib/dbt/batalha/ponte'
import { podeDesfazerDBT } from '../lib/dbt/batalha/registro'
import type { AutorDBT, ComandoDBT, CombatenteDBT } from '../lib/dbt/batalha/tipos'
import {
  comOsDoMeuLado,
  efeitosParaJogadorDBT,
  ehDisfarce,
  numerosVisiveisDBT,
  podeComandar,
  vistaParaJogadorDBT,
  type CenaParaVistaDBT,
  type ContextoDoJogadorDBT,
} from '../lib/dbt/batalha/vista'
import type { Personagem } from '../lib/personagem'
import { paraOAliado } from './fichaDoAliado'
import {
  ALIADOS_DBT_MAX,
  JANELA_DOS_PEDIDOS_DBT_MS,
  MOTIVO_DBT_MAX,
  PEDIDOS_DBT_POR_JANELA,
  type BatalhaDBTAgirMessage,
  type BatalhaDBTDeclararMessage,
  type BatalhaDBTDesfazerMessage,
  type BatalhaDBTHostMessage,
  type BatalhaDBTPassarMessage,
  type BatalhaDBTResponderMessage,
} from './protocoloDaBatalhaDBT'

/**
 * BATALHA DRAGON BALL TALES — o lado do host (docs/planos/dbt-batalha.md,
 * seção 17). O molde do One Piece (`batalhaNoHost.ts`) COPIADO, não
 * importado (aquele arquivo mistura regra do One Piece): o recorte por
 * conexão com diff pelo JSON, os aliados da equipe pela referência (pelo
 * `paraOFio`), o teto de pedidos por jogador, o `reqId` idempotente por
 * conexão, os efeitos pelo `seq` e o `null` uma vez ao sair.
 * Teto, respostas guardadas e marca de efeito são DESTE módulo: nada se
 * mistura com a batalha One Piece.
 *
 * Puro e síncrono: a `hostSession` diz onde cada conexão está e que fichas a
 * tela dela tem; o estado mora na store do mestre e chega pela ponte
 * (`PonteDaBatalhaDBT`). Antes da store, cada pedido passa por
 * `podeComandar` (posse, vez, a chave entre as opções da vista, alvos na
 * tela). O autor é sempre o jogador da conexão, montado aqui.
 */

export interface SaidaDaBatalhaDBT {
  clientId: string
  msg: BatalhaDBTHostMessage
}

/** O mesmo formato do `LugarNaBatalha` do One Piece, mais a escala do mapa da cena. */
export interface LugarNaBatalhaDBT {
  /** `tableSceneKey` da cena dele: a chave da batalha na store do mestre. */
  sceneKey: string
  meusTokens: ReadonlySet<string>
  fichasNaTela: readonly { id: string; name: string }[]
  /** Personagens das fichas que são dele de verdade (sem as emprestadas). */
  meusPersonagens: ReadonlySet<string>
  personagemDaFicha: ReadonlyMap<string, string>
  /** Metros por casa do mapa da cena (`metrosPorCasa`); ausente = 1,5. */
  metrosPorCasa?: number
}

export interface ConexaoNaBatalhaDBT {
  clientId: string
  playerId: string
  /** O nome dele na mesa, como o registro mostra quem fez ou desfez. */
  nome: string
  /** `null` = fora de batalha (sem cena, cena fora de batalha, tela de outra cena). */
  lugar: LugarNaBatalhaDBT | null
}

/** As fichas da mesa (a forma do `RpgDoMundo`): só para saber quem é aliado. */
export interface FichasDaMesaDBT {
  personagens: readonly Personagem[]
  equipes?: readonly Equipe[]
}

export interface DepsDaBatalhaDBTNoHost {
  /** Ausente = a batalha DBT não está ligada à rede: nada sai, e todo pedido é recusado. */
  ponte: PonteDaBatalhaDBT | undefined
  agora: () => number
}

/** A resposta a um pedido (vazia acima do teto: morre calado) e se a batalha mudou. */
export interface RespostaDaBatalhaDBT {
  saidas: SaidaDaBatalhaDBT[]
  mudou: boolean
}

export interface BatalhaDBTNoHost {
  /** A cada broadcast, com todas as conexões de jogador: cada uma recebe só o que mudou para ela. */
  sync(conexoes: readonly ConexaoNaBatalhaDBT[], mesa: FichasDaMesaDBT | undefined): SaidaDaBatalhaDBT[]
  /** Conexão nova (entrada, volta): começa sem nada, e o recorte de agora sai já. */
  entrou(conexao: ConexaoNaBatalhaDBT, mesa: FichasDaMesaDBT | undefined): SaidaDaBatalhaDBT[]
  caiu(clientId: string): void
  /**
   * A conexão segue aberta, mas a tela dela não tem mais o que o host conta como entregue (o mesmo do One
   * Piece, `batalhaNoHost.perdeuAFaixa`). `vazia`: ela apagou a faixa sozinha (o `scene.changed` na mesma
   * cena). `incerta`: um envio da batalha falhou. O próximo `sync` manda os aliados e o recorte de novo.
   */
  perdeuAFaixa(clientId: string, como: 'vazia' | 'incerta'): void
  esquecer(playerId: string): void
  declarar(conexao: ConexaoNaBatalhaDBT, msg: BatalhaDBTDeclararMessage): RespostaDaBatalhaDBT
  agir(conexao: ConexaoNaBatalhaDBT, msg: BatalhaDBTAgirMessage): RespostaDaBatalhaDBT
  responder(conexao: ConexaoNaBatalhaDBT, msg: BatalhaDBTResponderMessage): RespostaDaBatalhaDBT
  passar(conexao: ConexaoNaBatalhaDBT, msg: BatalhaDBTPassarMessage): RespostaDaBatalhaDBT
  desfazer(conexao: ConexaoNaBatalhaDBT, msg: BatalhaDBTDesfazerMessage): RespostaDaBatalhaDBT
}

/** A decisão sobre um pedido: `motivo` só na recusa do motor. */
interface Decisao {
  ok: boolean
  motivo?: string
}

const NADA: RespostaDaBatalhaDBT = { saidas: [], mudou: false }
const RECUSA_CALADA: Decisao = { ok: false }

/** O motivo do motor cabe no fio (`MOTIVO_DBT_MAX`): o leitor do jogador derruba o resultado acima do teto. */
function motivoNoFio(motivo: string): string {
  return motivo.length <= MOTIVO_DBT_MAX ? motivo : `${motivo.slice(0, MOTIVO_DBT_MAX - 1)}…`
}
/** As respostas guardadas por conexão para o `reqId` repetido (o mesmo número do One Piece). */
const RESPOSTAS_GUARDADAS = 32
const METROS_POR_CASA_PADRAO = 1.5
const SEM_PERSONAGENS: readonly Personagem[] = []

const mesmasReferencias = (a: readonly Personagem[], b: readonly Personagem[]): boolean => a.length === b.length && a.every((personagem, i) => personagem === b[i])

/**
 * Os aliados que estão NA ORDEM desta batalha, na ordem da aventura e até o
 * teto: o aliado fora da luta seria só peso no fio. 0.6.39 (vazamento 5 e R1),
 * como no One Piece: o que o mestre disfarçou não vai nunca (a ficha diria quem
 * é), e os outros vão sempre, vistos ou não. Sem os nomes do mapa não se sabe
 * quem foi disfarçado: vale só o que a tela mostra.
 */
function aliadosNaOrdem(cena: CenaParaVistaDBT, ctx: ContextoDoJogadorDBT, personagens: readonly Personagem[]): Personagem[] {
  const naOrdem = new Set<string>()
  const podeIr = (c: CombatenteDBT): boolean => ctx.doMeuLado?.has(c.id) ?? (ctx.tokensNoRecorte.has(c.id) && !ehDisfarce(c, ctx))
  for (const id of cena.ordem.cartas) {
    const combatente = Object.hasOwn(cena.combatentes, id) ? cena.combatentes[id] : undefined
    if (combatente === undefined || combatente.personagemId === null || !ctx.aliados.has(combatente.personagemId)) continue
    if (podeIr(combatente)) naOrdem.add(combatente.personagemId)
  }
  return personagens.filter((personagem) => naOrdem.has(personagem.id)).slice(0, ALIADOS_DBT_MAX)
}

export function criarBatalhaDBTNoHost(deps: DepsDaBatalhaDBTNoHost): BatalhaDBTNoHost {
  // Por clientId: o JSON do último `batalhaDBT.estado`. Ausente = nada enviado (ou o `null` já foi).
  const estadoEnviado = new Map<string, string>()
  // Por clientId: os aliados do último `batalhaDBT.aliados`, pela referência.
  const aliadosEnviados = new Map<string, readonly Personagem[]>()
  // Por playerId: os instantes dos pedidos DBT na janela.
  const pedidos = new Map<string, number[]>()
  // Por clientId: a cena e o último `seq` de efeito já passado. Ausente = marca no próximo sync, sem reprise.
  const efeitoVisto = new Map<string, { sceneKey: string; seq: number }>()
  // Por clientId: reqId → a decisão, as últimas RESPOSTAS_GUARDADAS.
  const respostas = new Map<string, Map<string, Decisao>>()
  // Por clientId: a tela não tem mais o que `estadoEnviado` diz (`perdeuAFaixa`). Sai no próximo `syncDe`.
  const telaPerdida = new Map<string, 'vazia' | 'incerta'>()

  const cabePedido = (playerId: string): boolean => {
    const agora = deps.agora()
    const recentes = (pedidos.get(playerId) ?? []).filter((at) => agora - at < JANELA_DOS_PEDIDOS_DBT_MS)
    const cabe = recentes.length < PEDIDOS_DBT_POR_JANELA
    pedidos.set(playerId, cabe ? [...recentes, agora] : recentes)
    return cabe
  }

  const contextoDe = (conexao: ConexaoNaBatalhaDBT, lugar: LugarNaBatalhaDBT, mesa: FichasDaMesaDBT | undefined): ContextoDoJogadorDBT => {
    const nomesNoMapa = deps.ponte?.nomesNoMapa?.(lugar.sceneKey)
    const nomesDePerto = deps.ponte?.nomesDePerto?.(lugar.sceneKey)
    return {
      playerId: conexao.playerId,
      meusTokens: lugar.meusTokens,
      tokensNoRecorte: new Map(lugar.fichasNaTela.map((ficha) => [ficha.id, ficha.name])),
      ...(nomesNoMapa === undefined ? {} : { nomesNoMapa }),
      ...(nomesDePerto === undefined ? {} : { nomesDePerto }),
      meusPersonagens: lugar.meusPersonagens,
      // Equipe por PERSONAGEM: NPC nunca, jogador de outra equipe nunca.
      aliados: aliadosDe(lugar.meusPersonagens, mesa?.equipes, mesa?.personagens ?? SEM_PERSONAGENS),
      metrosPorCasa: lugar.metrosPorCasa ?? METROS_POR_CASA_PADRAO,
    }
  }

  /**
   * Os efeitos de `seq` maior que o último passado à conexão. A marca anda
   * até o último `seq` da cena mesmo quando nada sai; primeira vez nesta cena
   * (ou `seq` que recomeçou): só marca, sem reprise.
   */
  const efeitosNovos = (clientId: string, sceneKey: string, cena: CenaParaVistaDBT, ctx: ContextoDoJogadorDBT) => {
    const ultimo = cena.efeitos.at(-1)?.seq ?? 0
    const visto = efeitoVisto.get(clientId)
    efeitoVisto.set(clientId, { sceneKey, seq: ultimo })
    if (visto === undefined || visto.sceneKey !== sceneKey || visto.seq >= ultimo) return null
    const novos = efeitosParaJogadorDBT(cena.efeitos, visto.seq, new Set(ctx.tokensNoRecorte.keys()), numerosVisiveisDBT(cena, ctx))
    return novos.length === 0 ? null : novos
  }

  const syncDe = (
    conexao: ConexaoNaBatalhaDBT,
    mesa: FichasDaMesaDBT | undefined,
    fichasDa: (sceneKey: string) => ReadonlyMap<string, FichaLida | null>,
  ): SaidaDaBatalhaDBT[] => {
    const { clientId, lugar } = conexao
    const cena = lugar === null || deps.ponte === undefined ? null : deps.ponte.cena(lugar.sceneKey)
    // A tela perdeu a faixa sem a conexão cair: o que saiu antes não conta mais (uma vez).
    const perdida = telaPerdida.get(clientId)
    telaPerdida.delete(clientId)
    if (lugar === null || cena === null) {
      aliadosEnviados.delete(clientId)
      efeitoVisto.delete(clientId)
      // O envio que falhou pode ter sido o próprio `null`: na incerta ele sai de novo.
      if (!estadoEnviado.has(clientId) && perdida !== 'incerta') return []
      // Uma vez só: a cena saiu da batalha (ou ele saiu da cena). A cena de One Piece nunca recebeu nada daqui.
      // O `null` leva a faixa e os perfis dos aliados embora (o jogador limpa os dois).
      estadoEnviado.delete(clientId)
      return [{ clientId, msg: { type: 'batalhaDBT.estado', estado: null } }]
    }
    const ctx = comOsDoMeuLado(contextoDe(conexao, lugar, mesa), cena)
    const saidas: SaidaDaBatalhaDBT[] = []
    // Os aliados ANTES do recorte: quando a faixa chega, a carta do aliado já acha o personagem dele.
    const aliados = aliadosNaOrdem(cena, ctx, mesa?.personagens ?? SEM_PERSONAGENS)
    // A tela que apagou a faixa também apagou os aliados: para ela é como a primeira vez.
    const antes = perdida === 'vazia' ? undefined : aliadosEnviados.get(clientId)
    // Primeira vez sem aliado nenhum não manda a lista vazia: ausente, para o jogador, já é "nenhum".
    const mudaram = perdida === 'incerta' ? aliados.length > 0 || antes !== undefined : antes === undefined ? aliados.length > 0 : !mesmasReferencias(antes, aliados)
    if (mudaram) saidas.push({ clientId, msg: { type: 'batalhaDBT.aliados', personagens: aliados.map(paraOAliado) } })
    aliadosEnviados.set(clientId, aliados)
    const estado = vistaParaJogadorDBT(cena, fichasDa(lugar.sceneKey), ctx)
    const texto = JSON.stringify(estado)
    if (perdida !== undefined || estadoEnviado.get(clientId) !== texto) {
      saidas.push({ clientId, msg: { type: 'batalhaDBT.estado', estado } })
      estadoEnviado.set(clientId, texto)
    }
    // Os efeitos DEPOIS do recorte: o jogador só os aceita com a faixa na tela.
    const efeitos = efeitosNovos(clientId, lugar.sceneKey, cena, ctx)
    if (efeitos !== null) saidas.push({ clientId, msg: { type: 'batalhaDBT.efeitos', efeitos } })
    return saidas
  }

  /** As fichas lidas de cada cena uma vez por sync (todas as conexões da cena usam as mesmas). */
  const leitorDeFichas = (): ((sceneKey: string) => ReadonlyMap<string, FichaLida | null>) => {
    const lidas = new Map<string, ReadonlyMap<string, FichaLida | null>>()
    return (sceneKey) => {
      const ja = lidas.get(sceneKey)
      if (ja !== undefined) return ja
      const fichas = deps.ponte?.fichasLidas(sceneKey) ?? new Map<string, FichaLida | null>()
      lidas.set(sceneKey, fichas)
      return fichas
    }
  }

  const resultado = (clientId: string, reqId: string, decisao: Decisao): SaidaDaBatalhaDBT => ({
    clientId,
    msg: decisao.motivo === undefined ? { type: 'batalhaDBT.resultado', reqId, ok: decisao.ok } : { type: 'batalhaDBT.resultado', reqId, ok: decisao.ok, motivo: decisao.motivo },
  })

  /** O autor no registro. O nome não decide nada: quem pode é conferido pelo `playerId`. */
  const autorDe = (conexao: ConexaoNaBatalhaDBT): AutorDBT => ({ tipo: 'jogador', playerId: conexao.playerId, nome: conexao.nome })

  /**
   * O pedido passa pelo teto e, se o `reqId` já veio desta conexão, a
   * resposta de antes sai de novo sem agir de novo. `decidir` devolve o `ok`
   * e, quando o motor recusou, o motivo dele.
   */
  const pedidoUnico = (conexao: ConexaoNaBatalhaDBT, reqId: string, decidir: () => Decisao): RespostaDaBatalhaDBT => {
    if (!cabePedido(conexao.playerId)) return NADA
    const guardadas = respostas.get(conexao.clientId) ?? new Map<string, Decisao>()
    const antes = guardadas.get(reqId)
    if (antes !== undefined) return { saidas: [resultado(conexao.clientId, reqId, antes)], mudou: false }
    const decisao = decidir()
    guardadas.set(reqId, decisao)
    if (guardadas.size > RESPOSTAS_GUARDADAS) {
      const maisVelha = guardadas.keys().next()
      if (maisVelha.done !== true) guardadas.delete(maisVelha.value)
    }
    respostas.set(conexao.clientId, guardadas)
    return { saidas: [resultado(conexao.clientId, reqId, decisao)], mudou: decisao.ok }
  }

  /**
   * Confere com a vista e manda à store; fora de batalha ou sem ponte, recusa.
   * A recusa da conferência sai SEM motivo (ensinaria quais ids e vezes
   * existem); a do motor, com o dele (o pedido já era dele, na vez dele).
   */
  const comandar = (conexao: ConexaoNaBatalhaDBT, comando: ComandoDBT): Decisao => {
    const { ponte } = deps
    const { lugar } = conexao
    if (ponte === undefined || lugar === null) return RECUSA_CALADA
    const cena = ponte.cena(lugar.sceneKey)
    if (cena === null) return RECUSA_CALADA
    const posse = { playerId: conexao.playerId, meusTokens: lugar.meusTokens, tokensNoRecorte: new Map(lugar.fichasNaTela.map((ficha) => [ficha.id, ficha.name])), meusPersonagens: lugar.meusPersonagens }
    if (!podeComandar(cena, ponte.fichasLidas(lugar.sceneKey), posse, comando)) return RECUSA_CALADA
    const resposta = ponte.comando(lugar.sceneKey, autorDe(conexao), comando)
    if (resposta.ok || resposta.motivo === undefined) return { ok: resposta.ok }
    return { ok: false, motivo: motivoNoFio(resposta.motivo) }
  }

  return {
    sync(conexoes, mesa) {
      // Conexão que caiu ou saiu não recebe mais nada: a chave dela só ocuparia memória.
      const vivas = new Set(conexoes.map((conexao) => conexao.clientId))
      for (const clientId of estadoEnviado.keys()) if (!vivas.has(clientId)) estadoEnviado.delete(clientId)
      for (const clientId of aliadosEnviados.keys()) if (!vivas.has(clientId)) aliadosEnviados.delete(clientId)
      for (const clientId of efeitoVisto.keys()) if (!vivas.has(clientId)) efeitoVisto.delete(clientId)
      for (const clientId of respostas.keys()) if (!vivas.has(clientId)) respostas.delete(clientId)
      for (const clientId of telaPerdida.keys()) if (!vivas.has(clientId)) telaPerdida.delete(clientId)
      const fichasDa = leitorDeFichas()
      return conexoes.flatMap((conexao) => syncDe(conexao, mesa, fichasDa))
    },

    entrou(conexao, mesa) {
      estadoEnviado.delete(conexao.clientId)
      aliadosEnviados.delete(conexao.clientId)
      // Sem reprise: o primeiro sync marca o `seq` de agora e não manda os velhos.
      efeitoVisto.delete(conexao.clientId)
      telaPerdida.delete(conexao.clientId)
      return syncDe(conexao, mesa, leitorDeFichas())
    },

    caiu(clientId) {
      estadoEnviado.delete(clientId)
      aliadosEnviados.delete(clientId)
      efeitoVisto.delete(clientId)
      respostas.delete(clientId)
      telaPerdida.delete(clientId)
    },

    perdeuAFaixa(clientId, como) {
      // A incerta vence: a tela que apagou a faixa e depois perdeu um envio continua sem saber o que tem.
      if (telaPerdida.get(clientId) !== 'incerta') telaPerdida.set(clientId, como)
    },

    esquecer(playerId) {
      pedidos.delete(playerId)
    },

    declarar(conexao, msg) {
      return pedidoUnico(conexao, msg.reqId, () => comandar(conexao, { tipo: 'declarar', combatenteId: msg.combatenteId, transformacaoId: msg.transformacaoId }))
    },

    agir(conexao, msg) {
      return pedidoUnico(conexao, msg.reqId, () =>
        comandar(conexao, {
          tipo: 'agir',
          combatenteId: msg.combatenteId,
          vez: msg.vez,
          opcao: msg.opcao,
          alvos: msg.alvos,
          ...(msg.extras === undefined ? {} : { extras: msg.extras }),
        }),
      )
    },

    responder(conexao, msg) {
      return pedidoUnico(conexao, msg.reqId, () =>
        comandar(conexao, {
          tipo: 'responder',
          pendenciaId: msg.pendenciaId,
          combatenteId: msg.combatenteId,
          opcao: msg.opcao,
          ...(msg.aposta === undefined ? {} : { aposta: msg.aposta }),
          ...(msg.atributo === undefined ? {} : { atributo: msg.atributo }),
        }),
      )
    },

    passar(conexao, msg) {
      return pedidoUnico(conexao, msg.reqId, () => comandar(conexao, { tipo: 'passar', vez: msg.vez }))
    },

    desfazer(conexao, msg) {
      return pedidoUnico(conexao, msg.reqId, () => {
        const { ponte } = deps
        const { lugar } = conexao
        if (ponte === undefined || lugar === null) return RECUSA_CALADA
        const cena = ponte.cena(lugar.sceneKey)
        const linha = cena === null ? undefined : cena.registro.find((candidata) => candidata.id === msg.linhaId)
        const autor = autorDe(conexao)
        // A mesma regra da store (`podeDesfazerDBT`): a última de pé, dele, sem d20.
        if (cena === null || linha === undefined || !podeDesfazerDBT(linha, autor, cena.registro)) return RECUSA_CALADA
        return { ok: ponte.desfazer(lugar.sceneKey, msg.linhaId, autor) }
      })
    },
  }
}
