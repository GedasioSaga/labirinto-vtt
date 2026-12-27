/**
 * O VULTO COM ID PRÓPRIO (27/12/2026): a ficha sem rosto que APARECE na tela vai com um id sorteado, só daquela conexão e só daquela
 * vez. Mora na porta de saída e na de entrada da ponte: a sessão e as outras pontes seguem com o id do mapa, e todo pedido volta com ele.
 *
 * Quem não sai da tela não troca de id: se ela viu o rosto sumir na distância, ou o vulto chegar perto e ganhar rosto, já sabe que é o
 * mesmo. Na batalha o vulto que chega vai com o id do mapa: a ordem dos turnos já diz quem está ali, e a carta aponta a ficha.
 *
 * O apelido vai no FIM da lista de fichas: o lugar dele entre as de rosto seria o mesmo da vez passada.
 */
import type { Token } from '../types/map'
import type { TerrenoAlto } from '../lib/terrenoAlto'
import { ehVulto } from '../lib/nomeDoVulto'
import { trocarIds } from '../lib/trocarIds'
import type { HostMessage } from './protocol'
import type { TokenListPatch } from './viewPatch'

type Tela = Extract<HostMessage, { type: 'snapshot' }>
type Pedaco = Extract<HostMessage, { type: 'patch' }>
/** Do id do mapa ao apelido. */
type Apelidos = ReadonlyMap<string, string>

/** Os ids de uma tela, na ordem em que ela os tem, por de onde vêm: a cena, o piso de cima e o de baixo (`TerrenoAlto`). */
interface NaTela {
  cena: readonly string[]
  acima: readonly string[]
  abaixo: readonly string[]
}
const NINGUEM: NaTela = { cena: [], acima: [], abaixo: [] }

interface Conexao {
  mapa: string
  emBatalha: boolean
  /** As fichas dela: nunca são um vulto para ela mesma. */
  dela: ReadonlySet<string>
  naTela: NaTela
  /** Os de quem está na tela e, na batalha, também os de quem saiu dela: a carta dele segue na ordem dos turnos. */
  apelidos: Apelidos
}

const ids = (fichas: readonly Token[] | undefined): string[] => (fichas ?? []).map((ficha) => ficha.id)

/** Os apelidados no fim, sem mexer na ordem dos outros. */
function noFim<T>(lista: readonly T[], idDe: (item: T) => string, apelidos: Apelidos): T[] {
  return [...lista.filter((item) => !apelidos.has(idDe(item))), ...lista.filter((item) => apelidos.has(idDe(item)))]
}

const fichasNoFim = (fichas: readonly Token[], apelidos: Apelidos): Token[] => noFim(fichas, (ficha) => ficha.id, apelidos)

function altoNoFim(alto: TerrenoAlto, apelidos: Apelidos): TerrenoAlto {
  const { abaixo, acima } = alto
  return {
    ...alto,
    ...(acima === undefined ? {} : { acima: fichasNoFim(acima, apelidos) }),
    ...(abaixo === undefined ? {} : { abaixo: { ...abaixo, map: { ...abaixo.map, tokens: fichasNoFim(abaixo.map.tokens, apelidos) } } }),
  }
}

/**
 * A lista de uma tela depois do pedaço que mudou, e o pedaço como ele vai. A `order` do mestre sai quando a tela já chega sozinha à
 * ordem dela (`applyTokenListPatch`): só o lugar do apelidado era outro.
 */
function depoisDoPedaco(antes: readonly string[], pedaco: TokenListPatch | undefined, apelidos: Apelidos): { fichas: readonly string[]; pedaco: TokenListPatch | undefined } {
  if (pedaco === undefined) return { fichas: antes, pedaco }
  const sairam = new Set(pedaco.remove)
  const sozinha = [...new Set([...antes.filter((id) => !sairam.has(id)), ...pedaco.change.map(({ id }) => id)])]
  if (pedaco.order === undefined) return { fichas: sozinha, pedaco }
  const { order, ...semOrdem } = pedaco
  const ordem = noFim(order, (id) => id, apelidos)
  const mesma = ordem.length === sozinha.length && ordem.every((id, i) => id === sozinha[i])
  return { fichas: ordem, pedaco: mesma ? semOrdem : { ...semOrdem, order: ordem } }
}

export interface ApelidosDoVulto {
  /** A mensagem como esta conexão a recebe. Chame na ordem da saída. Sem apelido em uso, a própria mensagem. */
  naSaida: (clientId: string, msg: object) => object
  /**
   * O pedido dela com os ids do mapa. Apelido que já não vale fica como veio: trocado, a recusa que repete o pedido (`dar.devagar`)
   * devolveria o id do mapa a quem mandasse o apelido velho.
   */
  naEntrada: (clientId: string, msg: unknown) => unknown
  esquecer: (clientId: string) => void
  /** A sala fechou: a próxima conta as conexões do começo, e o mesmo número é outra pessoa. */
  esquecerTodos: () => void
}

export function criarApelidosDoVulto(sortear: () => string = () => crypto.randomUUID()): ApelidosDoVulto {
  const conexoes = new Map<string, Conexao>()

  /** Os apelidos desta mensagem: os de antes (ela pode dizer quem saiu) e o de cada ficha que chega sem rosto. */
  const comQuemChega = (conexao: Conexao, chegaram: readonly Token[]): Apelidos => {
    if (conexao.emBatalha) return conexao.apelidos
    const antes = new Set([...conexao.naTela.cena, ...conexao.naTela.acima, ...conexao.naTela.abaixo])
    const novos = chegaram.filter((ficha) => !antes.has(ficha.id) && !conexao.dela.has(ficha.id) && !conexao.apelidos.has(ficha.id) && ehVulto(ficha))
    return novos.length === 0 ? conexao.apelidos : new Map([...conexao.apelidos, ...novos.map(({ id }): [string, string] => [id, sortear()])])
  }

  /** Anota a tela como ela fica. Fora da batalha, o apelido de quem saiu acaba. */
  const guardar = (conexao: Conexao, naTela: NaTela, apelidos: Apelidos): void => {
    conexao.naTela = naTela
    const agora = new Set([...naTela.cena, ...naTela.acima, ...naTela.abaixo])
    conexao.apelidos = conexao.emBatalha ? apelidos : new Map([...apelidos].filter(([id]) => agora.has(id)))
  }

  const telaInteira = (clientId: string, msg: Tela): object => {
    const antes = conexoes.get(clientId)
    const mesmaCena = antes !== undefined && antes.mapa === msg.map.id
    const conexao: Conexao = { mapa: msg.map.id, emBatalha: msg.batalha === true, dela: new Set(msg.ownTokens), naTela: mesmaCena ? antes.naTela : NINGUEM, apelidos: mesmaCena ? antes.apelidos : new Map() }
    conexoes.set(clientId, conexao)
    const apelidos = comQuemChega(conexao, [...msg.map.tokens, ...(msg.alto?.acima ?? []), ...(msg.alto?.abaixo?.map.tokens ?? [])])
    const tokens = fichasNoFim(msg.map.tokens, apelidos)
    const alto = msg.alto === undefined ? undefined : altoNoFim(msg.alto, apelidos)
    guardar(conexao, { cena: ids(tokens), acima: ids(alto?.acima), abaixo: ids(alto?.abaixo?.map.tokens) }, apelidos)
    if (apelidos.size === 0) return msg
    return trocarIds({ ...msg, map: { ...msg.map, tokens }, ...(alto === undefined ? {} : { alto }) }, apelidos)
  }

  const soOQueMudou = (conexao: Conexao, msg: Pedaco): object => {
    if (msg.ownTokens !== undefined) conexao.dela = new Set(msg.ownTokens)
    const { map, alto } = msg
    const listas = [map?.tokens, alto?.acima, alto?.mapaDeBaixo?.tokens]
    const novas = listas.flatMap((lista) => (lista?.change ?? []).flatMap((mudou) => ('token' in mudou ? [mudou.token] : [])))
    const apelidos = comQuemChega(conexao, [...novas, ...(alto?.inteiro?.acima ?? []), ...(alto?.inteiro?.abaixo?.map.tokens ?? [])])
    const cena = depoisDoPedaco(conexao.naTela.cena, map?.tokens, apelidos)
    const acima = depoisDoPedaco(conexao.naTela.acima, alto?.acima, apelidos)
    const abaixo = depoisDoPedaco(conexao.naTela.abaixo, alto?.mapaDeBaixo?.tokens, apelidos)
    const inteiro = alto?.inteiro === undefined ? undefined : altoNoFim(alto.inteiro, apelidos)
    guardar(conexao, { cena: cena.fichas, acima: inteiro === undefined ? acima.fichas : ids(inteiro.acima), abaixo: inteiro === undefined ? abaixo.fichas : ids(inteiro.abaixo?.map.tokens) }, apelidos)
    if (apelidos.size === 0) return msg
    return trocarIds(
      {
        ...msg,
        ...(map === undefined ? {} : { map: { ...map, ...(cena.pedaco === undefined ? {} : { tokens: cena.pedaco }) } }),
        ...(alto === undefined
          ? {}
          : {
              alto: {
                ...alto,
                ...(inteiro === undefined ? {} : { inteiro }),
                ...(acima.pedaco === undefined ? {} : { acima: acima.pedaco }),
                ...(alto.mapaDeBaixo === undefined || abaixo.pedaco === undefined ? {} : { mapaDeBaixo: { ...alto.mapaDeBaixo, tokens: abaixo.pedaco } }),
              },
            }),
      },
      apelidos,
    )
  }

  /** As mensagens da mesa têm `type`; o que sai fora do `HostMessage` (a mochila, a troca) também, e cai no caso comum. */
  const eDaMesa = (msg: object): msg is HostMessage => 'type' in msg

  return {
    naSaida: (clientId, msg) => {
      if (eDaMesa(msg) && msg.type === 'snapshot') return telaInteira(clientId, msg)
      const conexao = conexoes.get(clientId)
      if (conexao === undefined) return msg
      return eDaMesa(msg) && msg.type === 'patch' ? soOQueMudou(conexao, msg) : trocarIds(msg, conexao.apelidos)
    },
    naEntrada: (clientId, msg) => trocarIds(msg, new Map([...(conexoes.get(clientId)?.apelidos ?? [])].map(([id, apelido]) => [apelido, id]))),
    esquecer: (clientId) => {
      conexoes.delete(clientId)
    },
    esquecerTodos: () => conexoes.clear(),
  }
}
