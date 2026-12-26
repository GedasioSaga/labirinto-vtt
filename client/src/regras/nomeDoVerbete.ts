import type { MapData, PinItem, Token } from '../types/map'
import type { DadosDoItem, ItemDoVerbete } from '../types/mapa/itens'
import { cleanItemName } from '../lib/leituraDoItem'
import { PIN_NOME_MAX_LENGTH } from '../lib/pins'
import { comOTituloDeAgora } from './tituloCopiado'

/**
 * O NOME QUE O PRELÚDIO PÔS NA MESA (24/12/2026): o item e o token de um verbete
 * lembram de qual ele é (`doVerbete`, `nomeDoVerbete`). Enquanto o verbete está
 * oculto, o item É "Item desconhecido", com o de verdade guardado dentro, só na
 * máquina do mestre: chat, crônica, troca, baú e batalha leem o `nome` de sempre
 * e não têm o que contar. Revelado a todos, o nome volta sozinho, onde o item
 * estiver. O token fecha o "Nome para os jogadores", que toda porta já respeita.
 * O nome guardado é uma cópia do título: o verbete trocou de título, ele troca
 * junto, também enquanto está oculto (`tituloCopiado.ts`).
 * Puro; quem aplica na mesa é `preludio/mesa/nomesEmDia.ts`.
 */

export const ITEM_DESCONHECIDO = 'Item desconhecido'

/** O que fazer com o nome de um verbete: `fica` = não dá para saber (apagado, Prelúdio não lido), e nada muda. */
export type RumoDoNome = 'mostra' | 'esconde' | 'fica'

/** O que a mesa precisa saber de cada verbete: o rumo do nome e o título de agora (`null` = não dá para saber, e o nome fica). */
export interface NomesDoPreludio {
  rumoDe(verbeteId: string): RumoDoNome
  tituloDe(verbeteId: string): string | null
}

interface ItemComNome extends DadosDoItem {
  nome: string
}

/** O item sem o que é do verbete. Ficam a pilha, a luz (ele clareia o chão do mesmo jeito) e o que é do lugar onde está (vaga, "pega direto", aceso). */
export function escondido<T extends ItemComNome>(item: T, verbeteId: string): T {
  const { nome, itemId, imagem, descricao, categoria, preco, empilhavel, municoes, efeito, efeitoResumo, requisitos, tipo, regra, notaDaVaga, doVerbete: _ligacao, ...resto } = item
  const guardado: NonNullable<ItemDoVerbete['guardado']> = { nome }
  // Só as chaves que o item tem: `undefined` escrito faria a mochila parecer outra.
  for (const [chave, valor] of Object.entries({ itemId, imagem, descricao, categoria, preco, empilhavel, municoes, efeito, efeitoResumo, requisitos, tipo, regra, notaDaVaga })) {
    if (valor !== undefined) Object.assign(guardado, { [chave]: valor })
  }
  // O TypeScript não liga `resto` de volta a T: é T sem os campos opcionais acima, mais os dois escritos aqui.
  return { ...resto, nome: ITEM_DESCONHECIDO, doVerbete: { verbeteId, guardado } } as unknown as T
}

/** O item do verbete com o título de agora, à vista ou guardado. O nome ligado é sempre a cópia: o que o mestre escreve à mão solta a ligação. */
export function itemComTituloEmDia<T extends ItemComNome>(item: T, tituloDe: NomesDoPreludio['tituloDe']): T {
  const ligacao = item.doVerbete
  const titulo = ligacao === undefined ? '' : cleanItemName(tituloDe(ligacao.verbeteId) ?? '')
  // Sem título (o mestre apagou para escrever outro): o item não fica sem nome.
  if (ligacao === undefined || titulo === '' || nomeParaOMestre(item) === titulo) return item
  return ligacao.guardado === undefined ? { ...item, nome: titulo } : { ...item, doVerbete: { ...ligacao, guardado: { ...ligacao.guardado, nome: titulo } } }
}

/** O item como o rumo manda; o mesmo objeto quando já está assim, ou quando não é do Prelúdio. */
export function itemEmDia<T extends ItemComNome>(item: T, rumoDe: (verbeteId: string) => RumoDoNome): T {
  const ligacao = item.doVerbete
  if (ligacao === undefined) return item
  const rumo = rumoDe(ligacao.verbeteId)
  if (rumo === 'esconde' && ligacao.guardado === undefined) return escondido(item, ligacao.verbeteId)
  if (rumo === 'mostra' && ligacao.guardado !== undefined) return { ...item, ...ligacao.guardado, doVerbete: { verbeteId: ligacao.verbeteId } }
  return item
}

/** O nome que o MESTRE lê: o de verdade, também enquanto os jogadores leem "Item desconhecido". */
export function nomeParaOMestre(item: Pick<ItemComNome, 'nome' | 'doVerbete'>): string {
  return item.doVerbete?.guardado?.nome ?? item.nome
}

/** O mesmo, numa linha em que o mestre precisa saber que quem leva o item ainda não sabe o que ele é. Só para a tela dele. */
export function nomeComSinalParaOMestre(item: Pick<ItemComNome, 'nome' | 'doVerbete'>): string {
  return item.doVerbete?.guardado === undefined ? item.nome : `${nomeParaOMestre(item)} (desconhecido para os jogadores)`
}

/** O mestre escreveu o nome à mão: é dele, vai aos jogadores, e o item não segue mais o verbete. */
export function itemComNomeDoMestre(item: PinItem, nome: string): PinItem {
  const { doVerbete, ...solto } = item
  return { ...solto, ...doVerbete?.guardado, nome }
}

/** O item com o título e o rumo de agora. */
export function itemNaMesa<T extends ItemComNome>(item: T, nomes: NomesDoPreludio): T {
  return itemEmDia(itemComTituloEmDia(item, (id) => nomes.tituloDe(id)), (id) => nomes.rumoDe(id))
}

/** Um título como nome de token: no corte do "Pôr no mapa", e nunca vazio. */
export function nomeDoToken(titulo: string): string {
  return titulo.slice(0, PIN_NOME_MAX_LENGTH).trim() || 'Personagem'
}

function tokenComTituloEmDia(token: Token, tituloDe: NomesDoPreludio['tituloDe']): Token {
  const titulo = token.nomeDoVerbete === undefined ? null : tituloDe(token.nomeDoVerbete)
  if (titulo === null) return token
  const { nome, copia } = comOTituloDeAgora({ nome: token.name, copia: token.tituloCopiado ?? token.name }, titulo, nomeDoToken)
  return nome === token.name && copia === token.tituloCopiado ? token : { ...token, name: nome, tituloCopiado: copia }
}

export function tokenEmDia(bruto: Token, nomes: NomesDoPreludio): Token {
  const token = tokenComTituloEmDia(bruto, (id) => nomes.tituloDe(id))
  const mochila = token.mochila === undefined ? undefined : listaEmDia(token.mochila, (item) => itemNaMesa(item, nomes))
  const comMochila = mochila === token.mochila ? token : { ...token, mochila }
  if (token.nomeDoVerbete === undefined) return comMochila
  const rumo = nomes.rumoDe(token.nomeDoVerbete)
  if (rumo === 'esconde' && token.publicName !== null) return { ...comMochila, publicName: null }
  if (rumo === 'mostra' && token.publicName === null) {
    const { publicName: _fechado, ...aberto } = comMochila
    return aberto
  }
  return comMochila
}

function listaEmDia<T>(lista: T[], emDia: (um: T) => T): T[] {
  let mudou = false
  const nova = lista.map((um) => {
    const novo = emDia(um)
    mudou ||= novo !== um
    return novo
  })
  return mudou ? nova : lista
}

const comItemEmDia =
  (nomes: NomesDoPreludio) =>
  <T extends { item?: PinItem }>(um: T): T => {
    if (um.item === undefined) return um
    const item = itemNaMesa(um.item, nomes)
    return item === um.item ? um : { ...um, item }
  }

/** O mapa com os nomes em dia, no título e no rumo; o MESMO mapa quando nada muda. O nome do pino é de `lib/preparo/pinoLigado.ts`. */
export function mapaComNomesEmDia(map: MapData, nomes: NomesDoPreludio): MapData {
  const pins = listaEmDia(map.pins, comItemEmDia(nomes))
  const props = listaEmDia(map.props, comItemEmDia(nomes))
  const tokens = listaEmDia(map.tokens, (token) => tokenEmDia(token, nomes))
  return pins === map.pins && props === map.props && tokens === map.tokens ? map : { ...map, pins, props, tokens }
}

/** Há no mapa algum nome que segue o Prelúdio? (a porta do pacote principal: sem nenhum, o Prelúdio não é lido) */
export function temNomeDoVerbete(map: MapData): boolean {
  return (
    map.pins.some((pin) => pin.item?.doVerbete !== undefined) ||
    map.props.some((prop) => prop.item?.doVerbete !== undefined) ||
    map.tokens.some((token) => token.nomeDoVerbete !== undefined || token.mochila?.some((vaga) => vaga.doVerbete !== undefined) === true)
  )
}
