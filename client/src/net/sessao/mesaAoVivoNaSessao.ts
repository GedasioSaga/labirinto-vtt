import { CHAT_HISTORY_MAX, CHAT_MASTER_NAME, CHAT_TEXT_MAX_LENGTH, cleanChatText, takeChatTurn } from '../../lib/chat'
import { textoDaImagem, type ImagemDoChat } from '../../regras/imagemDoChat'
import type { ComNarracao } from '../../regras/narracao'
import type { HostSession } from '../contratoDaSessao'
import type { HostMessage } from '../protocol'
import type { TelaPuxarMessage } from '../protocoloDaPuxada'
import type { RecusaDoSussurro, SussurroEnviarMessage, SussurroNoFio } from '../protocoloDoSussurro'
import { toWorld, type HostScene, type HostWorld } from './mundoDaSessao'
import type { PlayerRecord } from './registrosDaSessao'
import type { NarracaoNaSessao } from './narracaoNaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { Outbound, PlayerStatus, SussurroNoMestre } from './tiposDosPedidos'

/**
 * A MESA AO VIVO (22/12/2026, itens 36 e 41): o mestre puxa a tela de quem joga na cena aberta, e o sussurro de duas
 * pontas. O sussurro vai só às duas pontas e nunca ao disco; a cena e quem mais foi puxado não vão a ninguém.
 * A puxada segue a regra do laser do mestre: só quem joga na cena aberta.
 *
 * O SUSSURRO: cada ponta recebe a cópia DELA, montada campo a campo (`copiaPara`), e guarda só as próprias conversas
 * (`sussurrosDe`): a história de quem volta sai dessa lista, nunca de um filtro sobre a lista do mestre. O mestre lê todas.
 */
export interface ContextoDaMesaAoVivo {
  byClient: Map<string, string>
  players: Map<string, PlayerRecord>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  now: () => number
  randomId: () => string
  reply: (clientId: string, msg: HostMessage) => HostResult
  sussurrosDe: Map<string, SussurroNoFio[]>
  sussurrosNoMestre: SussurroNoMestre[]
  sussurroPace: Map<string, number>
  sussurroSent: Set<string>
  /** A NARRAÇÃO NA TELA (`narracaoNaSessao.ts`): o sussurro do Narrador entra na conta do mestre. */
  narracao: NarracaoNaSessao
}

export interface MesaAoVivoNaSessao {
  metodosDaMesaAoVivo: Pick<HostSession, 'puxarTela' | 'masterSussurro' | 'masterSussurroDelete'>
  handleSussurro: (clientId: string, msg: SussurroEnviarMessage) => HostResult
  /** As conversas dela, uma vez por conexão: sai na entrada, na volta e no broadcast (`chatGlobalUpdate`). */
  historiaDoSussurro: (clientId: string, playerId: string) => Outbound[]
  /** A imagem que um jogador manda só ao mestre (o destino e o ritmo já conferidos). */
  sussurrarImagemAoMestre: (playerId: string, nome: string, legenda: string, imagem: ImagemDoChat) => HostResult
  /** Tudo o que se sussurrou na sala, para a tela do mestre (cópias). */
  sussurrosDoMestre: () => SussurroNoMestre[]
}

/** Uma ponta da conversa: o jogador, ou o mestre (`playerId` nulo). */
interface Ponta {
  playerId: string | null
  nome: string
}

const O_MESTRE: Ponta = { playerId: null, nome: CHAT_MASTER_NAME }

/** A lista guarda as últimas `CHAT_HISTORY_MAX`, como cada canal do chat. */
function guardarNoFim<T>(lista: T[], novo: T): void {
  lista.push(novo)
  if (lista.length > CHAT_HISTORY_MAX) lista.splice(0, lista.length - CHAT_HISTORY_MAX)
}

export function criarMesaAoVivoNaSessao(ctx: ContextoDaMesaAoVivo): MesaAoVivoNaSessao {
  const { byClient, players, statusOf, sceneFor, now, randomId, reply, sussurrosDe, sussurrosNoMestre, sussurroPace, sussurroSent, narracao } = ctx

  /** As linhas que a dona ainda não recebeu em conexão nenhuma: ela estava fora do ar ou sem ficha. */
  const porEntregar = new WeakSet<SussurroNoFio>()

  /**
   * Guarda o sussurro e o entrega às duas pontas. Quem está fora do ar lê na volta (`historiaDoSussurro`). Quem ainda não
   * recebeu a história nesta conexão a recebe já com esta linha, e a linha não sai de novo.
   * A FALA DO NARRADOR (26/12/2026) sobe na tela só de quem a recebe agora: a que esperou pela volta dela é só do chat. A
   * imagem que o mestre mostra (28/12/2026, `abrirImagem`) segue a mesma regra.
   */
  const entregar = (de: Ponta, para: Ponta, text: string, at: number, imagem?: ImagemDoChat, { narrador, naTela, abrirImagem }: ComNarracao = {}): Outbound[] => {
    const sobe = naTela !== undefined || abrirImagem !== undefined
    const id = randomId()
    const comImagem = { ...(imagem === undefined ? {} : { imagem }), ...(narrador === true ? { narrador } : {}) }
    const subindo = new Set<string>()
    guardarNoFim(sussurrosNoMestre, { id, at, dePlayerId: de.playerId, de: de.nome, paraPlayerId: para.playerId, para: para.nome, text, ...comImagem })
    const copiaPara = (playerId: string): SussurroNoFio => ({
      id,
      at,
      de: de.nome,
      para: para.nome,
      text,
      ...comImagem,
      ...(playerId === de.playerId ? { meu: true } : {}),
      ...(de.playerId === null ? { deMestre: true } : {}),
      ...(para.playerId === null ? { paraMestre: true } : {}),
    })
    const outbound: Outbound[] = []
    for (const { playerId } of [de, para]) {
      if (playerId === null) continue
      const minhas = sussurrosDe.get(playerId) ?? []
      const copia = copiaPara(playerId)
      guardarNoFim(minhas, copia)
      sussurrosDe.set(playerId, minhas)
      if (playerId !== de.playerId) porEntregar.add(copia)
      for (const [clientId, dono] of byClient) {
        if (dono !== playerId || statusOf(playerId) !== 'playing') continue
        const historia = historiaDoSussurro(clientId, playerId)
        const chegando: Outbound[] = historia.length > 0 ? historia : [{ clientId, msg: { type: 'sussurro.msg', msg: copia } }]
        for (const { msg } of sobe ? chegando : []) {
          if (msg.type !== 'sussurro.msg' || msg.msg.id !== id) continue
          if (abrirImagem !== undefined) msg.abrir = abrirImagem
          if (naTela === undefined) continue
          msg.tela = naTela
          subindo.add(playerId)
        }
        outbound.push(...chegando)
        porEntregar.delete(copia)
      }
    }
    if (naTela !== undefined) narracao.anotarNaTela(id, [...subindo])
    return outbound
  }

  /**
   * Como o chat: só quem joga com ficha recebe, uma vez por conexão. Perdeu a ficha, a próxima vez manda de novo. O que
   * chegou enquanto ela estava fora sai depois da história, um a um, como novo: é o que acende o aviso na página dela.
   */
  function historiaDoSussurro(clientId: string, playerId: string): Outbound[] {
    if (statusOf(playerId) !== 'playing') {
      sussurroSent.delete(clientId)
      return []
    }
    if (sussurroSent.has(clientId)) return []
    sussurroSent.add(clientId)
    const minhas = sussurrosDe.get(playerId) ?? []
    const novas = minhas.filter((linha) => porEntregar.has(linha))
    const lidas = minhas.filter((linha) => !porEntregar.has(linha))
    for (const linha of novas) porEntregar.delete(linha)
    const outbound: Outbound[] = lidas.length === 0 ? [] : [{ clientId, msg: { type: 'sussurro.historia', messages: lidas.map((linha) => ({ ...linha })) } }]
    for (const linha of novas) outbound.push({ clientId, msg: { type: 'sussurro.msg', msg: { ...linha } } })
    return outbound
  }

  /**
   * O sussurro que uma jogadora manda. O destino é pelo nome na sala, como no bilhete; nome que não está nela, ou o dela
   * mesma, volta `sem_destino`. Quem joga em outra cena recebe: sussurro é conversa de fora do mapa. `chatChanged` sem
   * `chatAppended`: a tela do mestre relê, e o disco não fica sabendo.
   */
  function handleSussurro(clientId: string, msg: SussurroEnviarMessage): HostResult {
    const playerId = byClient.get(clientId)
    const quemFala = playerId === undefined ? undefined : players.get(playerId)
    if (playerId === undefined || quemFala === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const recusa = (reason: RecusaDoSussurro): HostResult => reply(clientId, { type: 'sussurro.resultado', reqId: msg.reqId, ok: false, reason })
    if (statusOf(playerId) !== 'playing') return recusa('not_seated')
    let para: Ponta = O_MESTRE
    if (msg.para !== null) {
      const colega = [...players.values()].find((outro) => outro.name === msg.para && outro.playerId !== playerId)
      if (colega === undefined) return recusa('sem_destino')
      para = { playerId: colega.playerId, nome: colega.name }
    }
    const at = now()
    const ritmo = takeChatTurn(sussurroPace.get(playerId), at)
    if (ritmo === null) return recusa('too_soon')
    sussurroPace.set(playerId, ritmo)
    const outbound = entregar({ playerId, nome: quemFala.name }, para, msg.text, at)
    outbound.push({ clientId, msg: { type: 'sussurro.resultado', reqId: msg.reqId, ok: true } })
    return { outbound, chatChanged: true }
  }

  return {
    metodosDaMesaAoVivo: {
      puxarTela(ponto, source) {
        const world = toWorld(source)
        const { x, y, casas } = ponto
        // Um id por puxada, igual para todos: a página distingue a puxada nova da que já atendeu.
        const msg: TelaPuxarMessage = { type: 'tela.puxar', id: randomId(), x, y, ...(casas === undefined ? {} : { casas }) }
        const outbound: Outbound[] = []
        const puxados: string[] = []
        const emOutraCena: string[] = []
        // `byClient` é só de jogador: a TV mora em `tableClients` e fica na cena que o mestre escolheu para ela.
        for (const [clientId, playerId] of byClient) {
          if (statusOf(playerId) !== 'playing') continue
          const cena = sceneFor(playerId, world)
          // Sem ficha em cena nenhuma não há mapa na tela dele: não é puxado nem está "em outra cena".
          if (cena === null) continue
          if (cena === world.open) {
            outbound.push({ clientId, msg })
            puxados.push(playerId)
          } else {
            const nome = players.get(playerId)?.name
            if (nome !== undefined) emOutraCena.push(nome)
          }
        }
        return { outbound, puxados, emOutraCena }
      },
      masterSussurro(playerId, raw, foto, fala) {
        const legenda = cleanChatText(raw)
        const para = players.get(playerId)
        if (para === undefined || (legenda === '' && foto === undefined) || legenda.length > CHAT_TEXT_MAX_LENGTH) return { outbound: [], sent: false }
        const { text, imagem } = foto === undefined ? { text: legenda, imagem: undefined } : textoDaImagem(legenda, foto)
        const narrador: ComNarracao = fala?.narrador !== true ? {} : { narrador: true, ...(fala.naTela === undefined || legenda === '' ? {} : { naTela: fala.naTela }) }
        const abrir: ComNarracao = imagem === undefined || fala?.abrirImagem === undefined ? {} : { abrirImagem: fala.abrirImagem }
        // Fora do ar ou ainda sem ficha: guarda, e ela lê quando voltar à mesa.
        return { outbound: entregar(O_MESTRE, { playerId, nome: para.name }, text, now(), imagem, { ...narrador, ...abrir }), chatChanged: true, sent: true }
      },
      masterSussurroDelete(id) {
        const posicao = sussurrosNoMestre.findIndex((linha) => linha.id === id)
        if (posicao < 0) return { outbound: [], deleted: false }
        const [linha] = sussurrosNoMestre.splice(posicao, 1)
        narracao.esquecerNarracao(id)
        const outbound: Outbound[] = []
        for (const playerId of [linha.dePlayerId, linha.paraPlayerId]) {
          if (playerId === null) continue
          sussurrosDe.set(playerId, (sussurrosDe.get(playerId) ?? []).filter((minha) => minha.id !== id))
          // Só quem já recebeu a história tem a linha na tela.
          for (const [clientId, dono] of byClient) if (dono === playerId && sussurroSent.has(clientId)) outbound.push({ clientId, msg: { type: 'sussurro.apagado', id } })
        }
        return { outbound, chatChanged: true, deleted: true, ...(linha.imagem === undefined ? {} : { imagem: linha.imagem }) }
      },
    },
    handleSussurro,
    historiaDoSussurro,
    sussurrarImagemAoMestre: (playerId, nome, legenda, foto) => {
      const { text, imagem } = textoDaImagem(legenda, foto)
      return { outbound: entregar({ playerId, nome }, O_MESTRE, text, now(), imagem), chatChanged: true }
    },
    sussurrosDoMestre: () => sussurrosNoMestre.map((linha) => ({ ...linha })),
  }
}
