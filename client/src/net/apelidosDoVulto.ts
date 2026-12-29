/**
 * O VULTO COM ID PRÓPRIO (27/12/2026): a ficha sem rosto que APARECE na tela vai com um id sorteado, só daquela conexão e só daquela
 * vez. Mora na porta de saída e na de entrada da ponte: a sessão e as outras pontes seguem com o id do mapa, e todo pedido volta com ele.
 *
 * Quem não sai da tela não troca de id: se ela viu o rosto sumir na distância, ou o vulto chegar perto e ganhar rosto, já sabe que é o
 * mesmo. Na batalha o vulto que chega vai com o id do mapa: a ordem dos turnos já diz quem está ali, e a carta aponta a ficha.
 *
 * A luz presa nele (a tocha acesa na mochila, a lanterna que o mestre prendeu) tem no id o do mapa: vai com outro, tirado do apelido.
 * A luz de quem nem está na tela (`idDaLuzSemDona`) vai com um sorteado a cada aparição, também na batalha: nenhuma carta a aponta, e
 * com o mesmo id de antes ela seria reconhecida de uma vez para a outra.
 *
 * O apelido vai no FIM da lista de fichas, e a luz dele no fim da de luzes: o lugar entre as outras seria o mesmo da vez passada. Entre
 * as luzes apelidadas vale a ordem do apelido, que é sorteado (`luzesNoFim`).
 */
import type { MapData, Token } from '../types/map'
import type { TerrenoAlto } from '../lib/terrenoAlto'
import { ehLuzSemDona, idOpaco } from '../lib/nevoa/idOpaco'
import { idDaLuzTrocado } from '../lib/luzDoItem'
import { ehVulto } from '../lib/nomeDoVulto'
import { trocarIds } from '../lib/trocarIds'
import type { HostMessage } from './protocol'
import type { ItemListPatch, MapPatch } from './viewPatch'

type Tela = Extract<HostMessage, { type: 'snapshot' }>
type Pedaco = Extract<HostMessage, { type: 'patch' }>
/** Do id do mapa ao apelido: as fichas sem rosto, as luzes presas nelas e as luzes sem dona. */
type Apelidos = ReadonlyMap<string, string>
/** A luz como vem na tela ou no pedaço. */
interface Luz {
  id: string
  attachedTokenId?: unknown
}

/** Os ids de uma tela, na ordem em que ela os tem, por de onde vêm: a cena, o piso de cima e o de baixo (`TerrenoAlto`). */
interface NaTela {
  cena: readonly string[]
  acima: readonly string[]
  abaixo: readonly string[]
  luzes: readonly string[]
  luzesDeBaixo: readonly string[]
}
const NINGUEM: NaTela = { cena: [], acima: [], abaixo: [], luzes: [], luzesDeBaixo: [] }
const todosNaTela = ({ cena, acima, abaixo, luzes, luzesDeBaixo }: NaTela): ReadonlySet<string> => new Set([...cena, ...acima, ...abaixo, ...luzes, ...luzesDeBaixo])

interface Conexao {
  mapa: string
  emBatalha: boolean
  /** As fichas dela: nunca são um vulto para ela mesma. */
  dela: ReadonlySet<string>
  naTela: NaTela
  /** Os de quem está na tela e, na batalha, também os das fichas que saíram dela: a carta segue na ordem dos turnos. */
  apelidos: Apelidos
}

const idDe = ({ id }: { id: string }): string => id
const ids = (lista: readonly { id: string }[] | undefined): string[] => (lista ?? []).map(idDe)

/**
 * O que ela escreve não é id: passa como veio, na ida e na volta. Trocado, o id do mapa que ela digitasse no chat voltaria com o apelido
 * (e diria de quem ele é), e o apelido guardado na ficha dela viraria o id do mapa quando acabasse. O `pedido` é um número dela no balcão
 * e o pedido inteiro no `dar.devagar`, com ids dentro.
 */
const TEXTO_DELA: ReadonlySet<string> = new Set(['reqId', 'pedido', 'text', 'texto', 'textoOculto', 'legenda', 'where', 'who', 'name', 'nome', 'descricao', 'etiquetas', 'escolhas', 'campos', 'extras'])
const escritoPorEla = (chave: string, valor: unknown): boolean => TEXTO_DELA.has(chave) && (chave !== 'pedido' || typeof valor === 'string')

/** O id do mapa de quem está na tela com apelido, escrito por ela: vira o de uma ficha que não existe, e a recusa é a mesma. */
const foraDaTela = (apelido: string): string => idOpaco(`fora|${apelido}`)

/** Os apelidados no fim, sem mexer na ordem dos outros. */
function noFim<T>(lista: readonly T[], id: (item: T) => string, apelidos: Apelidos): T[] {
  return [...lista.filter((item) => !apelidos.has(id(item))), ...lista.filter((item) => apelidos.has(id(item)))]
}

/** As luzes: as apelidadas no fim e na ordem do apelido, que é sorteado. A ordem entre elas não é a do mapa. */
function luzesNoFim<T>(lista: readonly T[], id: (item: T) => string, apelidos: Apelidos): T[] {
  const apelidadas = lista.flatMap((item) => {
    const apelido = apelidos.get(id(item))
    return apelido === undefined ? [] : [{ item, apelido }]
  })
  apelidadas.sort((a, b) => (a.apelido < b.apelido ? -1 : 1))
  return [...lista.filter((item) => !apelidos.has(id(item))), ...apelidadas.map(({ item }) => item)]
}

const mapaNoFim = (map: MapData, apelidos: Apelidos): MapData => ({ ...map, tokens: noFim(map.tokens, idDe, apelidos), lights: luzesNoFim(map.lights, idDe, apelidos) })

function altoNoFim(alto: TerrenoAlto, apelidos: Apelidos): TerrenoAlto {
  const { abaixo, acima } = alto
  return {
    ...alto,
    ...(acima === undefined ? {} : { acima: noFim(acima, idDe, apelidos) }),
    ...(abaixo === undefined ? {} : { abaixo: { ...abaixo, map: mapaNoFim(abaixo.map, apelidos) } }),
  }
}

const idsDoAlto = (alto: TerrenoAlto | undefined): Pick<NaTela, 'acima' | 'abaixo' | 'luzesDeBaixo'> => ({ acima: ids(alto?.acima), abaixo: ids(alto?.abaixo?.map.tokens), luzesDeBaixo: ids(alto?.abaixo?.map.lights) })

/** O que há de comum entre o pedaço das fichas (`TokenListPatch`) e o das luzes (`ItemListPatch`). */
interface PedacoDaLista {
  change: readonly { id: string }[]
  remove: readonly string[]
  order?: string[]
}

/** A ordem a que a tela chega sozinha (`applyMapPatch`): tira as removidas, troca no lugar, as novas no fim. */
function sozinhaDepoisDe(antes: readonly string[], { change, remove }: PedacoDaLista): string[] {
  const sairam = new Set(remove)
  return [...new Set([...antes.filter((id) => !sairam.has(id)), ...ids(change)])]
}

const mesmaOrdem = (uma: readonly string[], outra: readonly string[]): boolean => uma.length === outra.length && uma.every((id, i) => id === outra[i])

/**
 * A lista de uma tela depois do pedaço que mudou, e o pedaço como ele vai. A `order` do mestre sai quando a tela já chega sozinha à
 * ordem dela (`applyMapPatch`): só o lugar do apelidado era outro.
 */
function depoisDoPedaco<T extends PedacoDaLista>(antes: readonly string[], pedaco: T | undefined, apelidos: Apelidos): { lista: readonly string[]; pedaco: T | undefined } {
  if (pedaco === undefined) return { lista: antes, pedaco }
  const sozinha = sozinhaDepoisDe(antes, pedaco)
  if (pedaco.order === undefined) return { lista: sozinha, pedaco }
  const ordem = noFim(pedaco.order, (id) => id, apelidos)
  return { lista: ordem, pedaco: { ...pedaco, order: mesmaOrdem(ordem, sozinha) ? undefined : ordem } }
}

/** As luzes de uma tela depois do pedaço que mudou, e o pedaço como ele vai: a que muda, a que apaga e a lista final, na ordem de `luzesNoFim`. */
function luzesDepoisDoPedaco(antes: readonly string[], pedaco: ItemListPatch | undefined, apelidos: Apelidos): { lista: readonly string[]; pedaco: ItemListPatch | undefined } {
  if (pedaco === undefined) return { lista: antes, pedaco }
  const [change, remove] = [luzesNoFim(pedaco.change, idDe, apelidos), luzesNoFim(pedaco.remove, String, apelidos)]
  const sozinha = sozinhaDepoisDe(antes, { change, remove })
  const lista = luzesNoFim(pedaco.order ?? sozinha, String, apelidos)
  return { lista, pedaco: { change, remove, ...(mesmaOrdem(lista, sozinha) ? {} : { order: lista }) } }
}

/** As fichas e as luzes de um mapa depois do pedaço dele, e o pedaço como ele vai. A lista de luzes que mudou muito vem inteira. */
function mapaDepoisDoPedaco(fichasDeAntes: readonly string[], luzesDeAntes: readonly string[], pedaco: MapPatch, apelidos: Apelidos): { fichas: readonly string[]; luzes: readonly string[]; pedaco: MapPatch } {
  const fichas = depoisDoPedaco(fichasDeAntes, pedaco.tokens, apelidos)
  const luzes = luzesDepoisDoPedaco(luzesDeAntes, pedaco.items?.lights, apelidos)
  const inteiras = pedaco.set.lights === undefined ? undefined : luzesNoFim(pedaco.set.lights, idDe, apelidos)
  return {
    fichas: fichas.lista,
    luzes: inteiras === undefined ? luzes.lista : ids(inteiras),
    pedaco: {
      ...pedaco,
      ...(inteiras === undefined ? {} : { set: { ...pedaco.set, lights: inteiras } }),
      ...(fichas.pedaco === undefined ? {} : { tokens: fichas.pedaco }),
      ...(luzes.pedaco === undefined ? {} : { items: { ...pedaco.items, lights: luzes.pedaco } }),
    },
  }
}

export interface ApelidosDoVulto {
  /** A mensagem como esta conexão a recebe. Chame na ordem da saída. Sem apelido em uso, a própria mensagem. */
  naSaida: (clientId: string, msg: object) => object
  /**
   * O pedido dela com os ids do mapa. Apelido que já não vale fica como veio: trocado, a recusa que repete o pedido (`dar.devagar`)
   * devolveria o id do mapa a quem mandasse o apelido velho. O id do mapa de quem hoje tem apelido não vale nada aqui (`foraDaTela`), e
   * a recusa o repete como ela o mandou: senão a resposta diria quem é o vulto.
   */
  naEntrada: (clientId: string, msg: unknown) => unknown
  esquecer: (clientId: string) => void
  /** A sala fechou: a próxima conta as conexões do começo, e o mesmo número é outra pessoa. */
  esquecerTodos: () => void
}

export function criarApelidosDoVulto(sortear: () => string = () => crypto.randomUUID()): ApelidosDoVulto {
  const conexoes = new Map<string, Conexao>()

  /**
   * Os apelidos desta mensagem: os de antes (ela pode dizer quem saiu), o de cada ficha que chega sem rosto e o de cada luz que se acende
   * presa a uma delas: o mesmo enquanto o da ficha vale, apagada e acesa de novo. A luz sem dona ganha outro a cada vez que chega.
   */
  const comQuemChega = (conexao: Conexao, chegaram: readonly Token[], luzes: readonly Luz[]): Apelidos => {
    const antes = todosNaTela(conexao.naTela)
    const apelidos = new Map(conexao.apelidos)
    for (const ficha of conexao.emBatalha ? [] : chegaram) {
      if (!antes.has(ficha.id) && !conexao.dela.has(ficha.id) && !apelidos.has(ficha.id) && ehVulto(ficha)) apelidos.set(ficha.id, sortear())
    }
    for (const { id, attachedTokenId: ficha } of luzes) {
      const apelido = typeof ficha === 'string' ? apelidos.get(ficha) : undefined
      if (antes.has(id)) continue
      if (apelido !== undefined) apelidos.set(id, idDaLuzTrocado(id, apelido))
      else if (ehLuzSemDona(id)) apelidos.set(id, sortear())
    }
    return apelidos
  }

  /** Anota a tela como ela fica. Fora da batalha, o apelido de quem saiu (ou da luz que apagou) acaba; o da luz sem dona, sempre. */
  const guardar = (conexao: Conexao, naTela: NaTela, apelidos: Apelidos): void => {
    conexao.naTela = naTela
    const agora = todosNaTela(naTela)
    conexao.apelidos = new Map([...apelidos].filter(([id]) => agora.has(id) || (conexao.emBatalha && !ehLuzSemDona(id))))
  }

  const telaInteira = (clientId: string, msg: Tela): object => {
    const antes = conexoes.get(clientId)
    const mesmaCena = antes !== undefined && antes.mapa === msg.map.id
    const conexao: Conexao = { mapa: msg.map.id, emBatalha: msg.batalha === true, dela: new Set(msg.ownTokens), naTela: mesmaCena ? antes.naTela : NINGUEM, apelidos: mesmaCena ? antes.apelidos : new Map() }
    conexoes.set(clientId, conexao)
    const apelidos = comQuemChega(conexao, [...msg.map.tokens, ...(msg.alto?.acima ?? []), ...(msg.alto?.abaixo?.map.tokens ?? [])], [...msg.map.lights, ...(msg.alto?.abaixo?.map.lights ?? [])])
    const map = mapaNoFim(msg.map, apelidos)
    const alto = msg.alto === undefined ? undefined : altoNoFim(msg.alto, apelidos)
    guardar(conexao, { cena: ids(map.tokens), luzes: ids(map.lights), ...idsDoAlto(alto) }, apelidos)
    if (apelidos.size === 0) return msg
    return trocarIds({ ...msg, map, ...(alto === undefined ? {} : { alto }) }, apelidos, escritoPorEla)
  }

  const soOQueMudou = (conexao: Conexao, msg: Pedaco): object => {
    if (msg.ownTokens !== undefined) conexao.dela = new Set(msg.ownTokens)
    const { map, alto } = msg
    const listas = [map?.tokens, alto?.acima, alto?.mapaDeBaixo?.tokens]
    const novas = listas.flatMap((lista) => (lista?.change ?? []).flatMap((mudou) => ('token' in mudou ? [mudou.token] : [])))
    const luzes: Luz[] = [map, alto?.mapaDeBaixo].flatMap((pedaco) => [...(pedaco?.set.lights ?? []), ...(pedaco?.items?.lights?.change ?? [])])
    const apelidos = comQuemChega(conexao, [...novas, ...(alto?.inteiro?.acima ?? []), ...(alto?.inteiro?.abaixo?.map.tokens ?? [])], [...luzes, ...(alto?.inteiro?.abaixo?.map.lights ?? [])])
    const { naTela } = conexao
    const cena = map === undefined ? undefined : mapaDepoisDoPedaco(naTela.cena, naTela.luzes, map, apelidos)
    const acima = depoisDoPedaco(naTela.acima, alto?.acima, apelidos)
    const abaixo = alto?.mapaDeBaixo === undefined ? undefined : mapaDepoisDoPedaco(naTela.abaixo, naTela.luzesDeBaixo, alto.mapaDeBaixo, apelidos)
    const inteiro = alto?.inteiro === undefined ? undefined : altoNoFim(alto.inteiro, apelidos)
    const doAlto = inteiro === undefined ? { acima: acima.lista, abaixo: abaixo?.fichas ?? naTela.abaixo, luzesDeBaixo: abaixo?.luzes ?? naTela.luzesDeBaixo } : idsDoAlto(inteiro)
    guardar(conexao, { cena: cena?.fichas ?? naTela.cena, luzes: cena?.luzes ?? naTela.luzes, ...doAlto }, apelidos)
    if (apelidos.size === 0) return msg
    return trocarIds(
      {
        ...msg,
        ...(cena === undefined ? {} : { map: cena.pedaco }),
        ...(alto === undefined
          ? {}
          : {
              alto: {
                ...alto,
                ...(inteiro === undefined ? {} : { inteiro }),
                ...(acima.pedaco === undefined ? {} : { acima: acima.pedaco }),
                ...(abaixo === undefined ? {} : { mapaDeBaixo: abaixo.pedaco }),
              },
            }),
      },
      apelidos,
      escritoPorEla,
    )
  }

  /** As mensagens da mesa têm `type`; o que sai fora do `HostMessage` (a mochila, a troca) também, e cai no caso comum. */
  const eDaMesa = (msg: object): msg is HostMessage => 'type' in msg

  return {
    naSaida: (clientId, msg) => {
      if (eDaMesa(msg) && msg.type === 'snapshot') return telaInteira(clientId, msg)
      const conexao = conexoes.get(clientId)
      if (conexao === undefined) return msg
      if (eDaMesa(msg) && msg.type === 'patch') return soOQueMudou(conexao, msg)
      const { apelidos } = conexao
      return trocarIds(msg, new Map([...apelidos, ...[...apelidos].map(([id, apelido]): [string, string] => [foraDaTela(apelido), id])]), escritoPorEla)
    },
    naEntrada: (clientId, msg) => {
      const apelidos = [...(conexoes.get(clientId)?.apelidos ?? [])]
      return trocarIds(msg, new Map(apelidos.flatMap(([id, apelido]): [string, string][] => [[apelido, id], [id, foraDaTela(apelido)]])), escritoPorEla)
    },
    esquecer: (clientId) => {
      conexoes.delete(clientId)
    },
    esquecerTodos: () => conexoes.clear(),
  }
}
