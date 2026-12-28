import type { MapData, PinItem, Token } from '../types/map'
import type { DadosDoItem, ItemDoVerbete } from '../types/mapa/itens'
import { cleanItemName } from '../lib/leituraDoItem'
import { PIN_NOME_MAX_LENGTH } from '../lib/pins'
import { idNoAcervoDoVerbete } from './idDoVerbeteNoAcervo'
import { comOTituloDeAgora } from './tituloCopiado'

/**
 * O NOME QUE O PRELÚDIO PÔS NA MESA (24/12/2026): o item e o token de um verbete
 * lembram de qual ele é (`doVerbete`, `nomeDoVerbete`). Enquanto o verbete está
 * oculto, o item É "Item desconhecido", com o de verdade guardado dentro, só na
 * máquina do mestre: chat, crônica, troca, baú e batalha leem o `nome` de sempre
 * e não têm o que contar. Revelado a todos, o nome volta sozinho, onde o item
 * estiver. O token fecha o "Nome para os jogadores", que toda porta já respeita.
 * Mostrado só com o nome e o retrato (28/12/2026), o item ganha os dois, e o que
 * diz o que ele é ou faz (a descrição, que é o texto do verbete, o efeito, as
 * regras, a nota do mestre) espera com o mestre (`aindaOculto`). Com outro nome,
 * dado pelo mestre antes de tudo isso, o item se solta do verbete (`solto`).
 * O nome guardado é uma cópia do título: o verbete trocou de título, ele troca
 * junto, também enquanto está oculto (`tituloCopiado.ts`).
 * Puro; quem aplica na mesa é `preludio/mesa/nomesEmDia.ts`.
 */

export const ITEM_DESCONHECIDO = 'Item desconhecido'

/**
 * O que fazer com o nome de um verbete: `fica` = não dá para saber (apagado, Prelúdio não lido), e nada muda. `semTexto` =
 * o nome e a imagem à vista, e o que o item é ou faz ainda não; `soNome` = nem a imagem (o verbete não tem retrato).
 */
export type RumoDoNome = 'mostra' | 'semTexto' | 'soNome' | 'esconde' | 'fica'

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
  if (ligacao?.solto !== undefined) return item
  const titulo = ligacao === undefined ? '' : cleanItemName(tituloDe(ligacao.verbeteId) ?? '')
  // Sem título (o mestre apagou para escrever outro): o item não fica sem nome.
  if (ligacao === undefined || titulo === '' || nomeParaOMestre(item) === titulo) return item
  return ligacao.guardado === undefined ? { ...item, nome: titulo } : { ...item, doVerbete: { ...ligacao, guardado: { ...ligacao.guardado, nome: titulo } } }
}

/** O item com tudo o que é dele, guardado ou à espera. A descrição escrita depois pelo mestre vence a que esperava. */
function inteiro<T extends ItemComNome>(item: T, { verbeteId, guardado, aindaOculto }: ItemDoVerbete): T {
  return { ...aindaOculto, ...item, ...guardado, doVerbete: { verbeteId } }
}

type AindaOculto = NonNullable<ItemDoVerbete['aindaOculto']>

/**
 * O que diz o que o item é ou faz. Um objeto, e não uma lista: campo novo do item não compila até alguém pôr aqui. Ficam à
 * vista o nome, a pilha, a luz e a ligação com o Acervo: a peça certa serve no puzzle, e a venda acha o preço por ela.
 */
const O_QUE_ELE_E: Readonly<Record<Exclude<keyof AindaOculto, 'imagem'>, true>> = {
  descricao: true,
  categoria: true,
  preco: true,
  municoes: true,
  efeito: true,
  efeitoResumo: true,
  requisitos: true,
  tipo: true,
  regra: true,
  notaDaVaga: true,
}
const CAMPOS_QUE_ESPERAM = Object.keys(O_QUE_ELE_E) as (keyof typeof O_QUE_ELE_E)[] // `Object.keys` só diz `string[]`; as chaves são as do objeto acima
const COM_A_IMAGEM: readonly (keyof AindaOculto)[] = [...CAMPOS_QUE_ESPERAM, 'imagem']

/** O nome à vista, e com o mestre tudo o que o item é ou faz (e a imagem, se ela também espera). Sempre: texto nenhum vai enquanto só o nome e o retrato foram mostrados. */
function semOTexto<T extends ItemComNome>(item: T, ligacao: ItemDoVerbete, comImagem: boolean): T {
  const esperam: readonly (keyof AindaOculto)[] = comImagem ? CAMPOS_QUE_ESPERAM : COM_A_IMAGEM
  const imagemNoLugar = !comImagem || ligacao.aindaOculto?.imagem === undefined
  if (ligacao.aindaOculto !== undefined && imagemNoLugar && esperam.every((campo) => item[campo] === undefined)) return item
  const novo = inteiro(item, ligacao)
  const aindaOculto: AindaOculto = {}
  for (const campo of esperam) {
    if (novo[campo] !== undefined) Object.assign(aindaOculto, { [campo]: novo[campo] })
    delete novo[campo]
  }
  return { ...novo, doVerbete: { verbeteId: ligacao.verbeteId, aindaOculto } }
}

/** A mercadoria da banca sem o que ainda é do mestre. O preço fica: é por ele que se compra. */
export function coisaSemOTexto<T extends DadosDoItem>(coisa: T, comImagem: boolean): T {
  const dela = { ...coisa }
  for (const campo of comImagem ? CAMPOS_QUE_ESPERAM : COM_A_IMAGEM) if (campo !== 'preco') delete dela[campo]
  return dela
}

/** O item com o que ainda espera, para comparar com o Acervo e para o mestre editar; o mesmo objeto quando nada espera. */
export function itemPorInteiro<T extends ItemComNome>(item: T): T {
  const ligacao = item.doVerbete
  return ligacao?.aindaOculto === undefined ? item : inteiro(item, ligacao)
}

/**
 * Muda o item por inteiro e devolve ao mestre o que ainda é só dele: a cópia que segue o Acervo ganha o efeito novo, e ele
 * não aparece aos jogadores. Só a imagem que já estava à vista continua à vista.
 */
export function mudarPorInteiro<T extends ItemComNome>(item: T, mudar: (inteiro: T) => T): T {
  const antes = itemPorInteiro(item)
  const depois = mudar(antes)
  if (depois === antes) return item
  const ligacao = item.doVerbete
  return ligacao?.aindaOculto === undefined ? depois : semOTexto(depois, { verbeteId: ligacao.verbeteId }, item.imagem !== undefined)
}

/**
 * O item que o mestre passou a chamar de outro jeito. O `itemId` sai: por ele a cópia segue o Acervo, e a foto, o efeito e a
 * regra que não foram com o nome voltariam sozinhos. Que peça ele é fica só com o mestre: o oculto só a diz quando nasceu do
 * verbete, como o puzzle já faz (`puzzles/doMotor/idDaPeca.ts`).
 */
function solto<T extends ItemComNome>(item: T, { verbeteId, guardado }: ItemDoVerbete): T {
  const peca = item.itemId ?? (guardado?.itemId === idNoAcervoDoVerbete(verbeteId) ? guardado.itemId : undefined)
  const dele = { ...item, doVerbete: { verbeteId, solto: peca === undefined ? {} : { peca } } }
  delete dele.itemId
  return dele
}

/** O mestre editou o item e lhe deu outro nome: o que esperava (`ligacao.aindaOculto`) não vai junto, só o que ele escreveu agora. */
export function semOQueEsperava<T extends ItemComNome>(item: T, ligacao: ItemDoVerbete): T {
  const deAgora: AindaOculto = item
  const dele = { ...item }
  for (const campo of COM_A_IMAGEM) if (deAgora[campo] === ligacao.aindaOculto?.[campo]) delete dele[campo]
  return solto(dele, ligacao)
}

/** O item como o rumo manda; o mesmo objeto quando já está assim, ou quando não é do Prelúdio. */
export function itemEmDia<T extends ItemComNome>(item: T, rumoDe: (verbeteId: string) => RumoDoNome): T {
  const ligacao = item.doVerbete
  if (ligacao === undefined || ligacao.solto !== undefined) return item
  const rumo = rumoDe(ligacao.verbeteId)
  if (rumo === 'esconde') return ligacao.guardado === undefined ? escondido(inteiro(item, ligacao), ligacao.verbeteId) : item
  if (rumo === 'mostra') return ligacao.guardado === undefined && ligacao.aindaOculto === undefined ? item : inteiro(item, ligacao)
  return rumo === 'fica' ? item : semOTexto(item, ligacao, rumo === 'semTexto')
}

/** O nome que o MESTRE lê: o de verdade, também enquanto os jogadores leem "Item desconhecido". */
export function nomeParaOMestre(item: Pick<ItemComNome, 'nome' | 'doVerbete'>): string {
  return item.doVerbete?.guardado?.nome ?? item.nome
}

/** O mesmo, numa linha em que o mestre precisa saber que quem leva o item ainda não sabe o que ele é. Só para a tela dele. */
export function nomeComSinalParaOMestre(item: Pick<ItemComNome, 'nome' | 'doVerbete'>): string {
  return item.doVerbete?.guardado === undefined ? item.nome : `${nomeParaOMestre(item)} (desconhecido para os jogadores)`
}

/**
 * O mestre escreveu o nome à mão: é dele, vai aos jogadores, e o item não segue mais o verbete. Trocar o nome não é revelar:
 * o texto, o efeito e a imagem do verbete oculto, ou o que ainda esperava, não vão junto, nem voltam depois pelo Acervo
 * (`solto`). Ficam a pilha e a luz. O que já era conhecido por inteiro continua como estava, só com o nome novo.
 */
export function itemComNomeDoMestre<T extends ItemComNome>(item: T, nome: string): T {
  const ligacao = item.doVerbete
  if (ligacao?.guardado !== undefined) return solto({ ...itemEmDia(item, () => 'soNome'), nome }, ligacao)
  if (ligacao?.aindaOculto !== undefined) return solto({ ...item, nome }, ligacao)
  const dele = { ...item, nome }
  if (ligacao?.solto === undefined) delete dele.doVerbete
  return dele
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
  if (rumo !== 'esconde' && rumo !== 'fica' && token.publicName === null) {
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
