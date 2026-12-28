import { itemDoObjeto } from '../../lib/itemNoMapa'
import { ehMobiliaComConteudo, type MobiliaComConteudo } from '../../lib/conteudoDoObjeto'
import { desafiosDo } from '../../lib/desafios'
import { itemOfPin } from '../../lib/items'
import { contaDe, feitaQueVale, restoDaColheita } from '../../regras/colheita/registro'
import { nomeParaOMestre } from '../../regras/nomeDoVerbete'
import type { CarriedItem, MapData, PinItem } from '../../types/map'
import type { ColheitaDoObjeto, ItemDaColheita } from '../../types/mapa/objetos'
import { pecasPostas } from '../motor'

/**
 * ONDE ESTÁ CADA PEÇA: no chão, dentro de um baú fechado, na lista do que se colhe, à venda, na mochila de alguém, já
 * posta num puzzle ou como prêmio de outro. Lê os mapas e as fichas que recebe; nunca muda nada, e só a tela do mestre pergunta. Puro.
 */
export interface MapaDosPuzzles {
  id: string
  nome: string
  /** O mapa aberto agora. */
  aqui: boolean
  /** É da mesa aberta (a cena de agora ou outra da mesma aventura): a peça de lá já está em jogo. */
  naMesa: boolean
  map: Pick<MapData, 'props' | 'pins' | 'tokens' | 'desafios'>
}

export interface FichaComMochila {
  nome: string
  mochila?: readonly CarriedItem[]
}

/** O nome e a imagem com que a peça está ali: é o que resta da que foi feita só para o mapa, sem item no acervo. */
export type CopiaDaPeca = Pick<PinItem, 'nome' | 'imagem'>
type ItemDali = CopiaDaPeca & Pick<PinItem, 'itemId' | 'doVerbete'>

interface NoMapa {
  mapa: string
  aqui: boolean
  naMesa: boolean
  quantas: number
  copia?: CopiaDaPeca
}

export type LugarDaPeca =
  | (NoMapa & { tipo: 'chao'; oculta: boolean })
  | (NoMapa & { tipo: 'dentro'; objeto: MobiliaComConteudo | null })
  /** `sorteio`: sai uma linha da lista, e pode não ser esta. Não conta como em jogo. */
  | (NoMapa & { tipo: 'colheita'; sorteio: boolean })
  | (NoMapa & { tipo: 'loja' })
  | (NoMapa & { tipo: 'posta'; quem: string })
  | (NoMapa & { tipo: 'premio'; puzzle: string })
  | { tipo: 'mochila'; quem: string; naMesa: true; quantas: number; copia: CopiaDaPeca }

export type LugaresDasPecas = ReadonlyMap<string, readonly LugarDaPeca[]>

/** O item que os jogadores ainda não conhecem, ou que o mestre chama de outro jeito, também está em uso: sem isto o "Limpar" apagaria do Acervo a peça que alguém leva. */
const idDeVerdade = (item: ItemDali): string | undefined => item.itemId ?? item.doVerbete?.guardado?.itemId ?? item.doVerbete?.solto?.peca

const copiaDe = (item: ItemDali): CopiaDaPeca => ({ nome: nomeParaOMestre(item), imagem: item.imagem ?? item.doVerbete?.guardado?.imagem })

const DE_DENTRO: Readonly<Record<MobiliaComConteudo, string>> = { bau: 'do baú', cofre: 'do cofre', caixa: 'da caixa', barril: 'do barril' }

/** O que ainda sai daqui. Só a colheita única do grupo acaba: a do dia volta, e a de cada jogador ainda vale para os outros. */
function porColher(colheita: ColheitaDoObjeto): readonly ItemDaColheita[] {
  if (colheita.vezes !== 'uma' || colheita.para !== 'grupo') return colheita.itens
  return restoDaColheita(colheita, feitaQueVale(colheita, contaDe(colheita, ''), 0))
}

export function lugaresDasPecas(mapas: readonly MapaDosPuzzles[], fichas: readonly FichaComMochila[]): LugaresDasPecas {
  const lugares = new Map<string, LugarDaPeca[]>()
  const anotar = (itemId: string | undefined, lugar: LugarDaPeca) => {
    if (itemId === undefined) return
    const lista = lugares.get(itemId)
    if (lista === undefined) lugares.set(itemId, [lugar])
    else lista.push(lugar)
  }
  // A mochila pode estar no boneco e na ficha dele (a mesma vaga): conta uma vez.
  const vagasVistas = new Set<string>()
  const anotarMochila = (quem: string, mochila: readonly CarriedItem[] | undefined) => {
    for (const vaga of mochila ?? []) {
      const itemId = idDeVerdade(vaga)
      if (itemId === undefined || vagasVistas.has(`${vaga.id}|${itemId}`)) continue
      vagasVistas.add(`${vaga.id}|${itemId}`)
      anotar(itemId, { tipo: 'mochila', quem, naMesa: true, quantas: vaga.quantidade ?? 1, copia: copiaDe(vaga) })
    }
  }
  for (const ficha of fichas) anotarMochila(ficha.nome, ficha.mochila)
  for (const { nome: mapa, aqui, naMesa, map } of mapas) {
    const noMapa = (quantas = 1, copia?: ItemDali): NoMapa => ({ mapa, aqui, naMesa, quantas, ...(copia === undefined ? {} : { copia: copiaDe(copia) }) })
    for (const prop of map.props) {
      const item = itemDoObjeto(prop)
      if (item !== null) anotar(idDeVerdade(item), { tipo: 'chao', ...noMapa(item.quantidade, item), oculta: prop.secret === true })
      // Aberto, o que havia dentro já saiu com quem abriu: a lista fica no objeto só para o "Fechar e repor".
      for (const dentro of prop.conteudo?.aberto === undefined ? (prop.conteudo?.itens ?? []) : []) anotar(idDeVerdade(dentro.item), { tipo: 'dentro', ...noMapa(dentro.quantidade, dentro.item), objeto: ehMobiliaComConteudo(prop.mobilia) ? prop.mobilia : null })
      for (const linha of prop.colheita === undefined ? [] : porColher(prop.colheita)) {
        const sorteio = prop.colheita?.sai === 'sorteado' && prop.colheita.itens.length > 1
        anotar(linha.item.itemId, { tipo: 'colheita', ...noMapa(sorteio ? 0 : linha.quantidade, linha.item), sorteio })
      }
    }
    for (const pin of map.pins) {
      const item = itemOfPin(pin)
      if (item !== null) anotar(idDeVerdade(item), { tipo: 'chao', ...noMapa(item.quantidade, item), oculta: pin.secret === true })
      for (const venda of 'loja' in pin ? (pin.loja ?? []) : []) anotar(venda.acervo?.itemId, { tipo: 'loja', ...noMapa(venda.estoque) })
    }
    // Só quem está na mesa tem mochila que interessa: o boneco de um mapa fechado não está jogando.
    if (naMesa) for (const token of map.tokens) anotarMochila(token.name, token.mochila)
    for (const desafio of desafiosDo(map)) {
      if (desafio.minigame.jogo !== 'puzzle') continue
      const puzzle = desafio.minigame.puzzle
      for (const { vaga, por } of desafio.progressoDoPuzzle === undefined ? [] : pecasPostas(desafio.progressoDoPuzzle)) anotar(idDeVerdade(vaga), { tipo: 'posta', ...noMapa(), quem: por.nome })
      for (const premio of puzzle.desfecho.itens) anotar(premio.item.itemId, { tipo: 'premio', ...noMapa(premio.quantidade), puzzle: desafio.nome })
      if (puzzle.troca !== null) anotar(puzzle.troca.guarda, { tipo: 'premio', ...noMapa(), puzzle: desafio.nome })
    }
  }
  return lugares
}

function comoEsta(lugar: LugarDaPeca): string {
  if (lugar.tipo === 'mochila') return `Na mochila de ${lugar.quem}`
  if (lugar.tipo === 'chao') return 'No chão'
  if (lugar.tipo === 'dentro') return `Dentro ${lugar.objeto === null ? 'de um objeto' : DE_DENTRO[lugar.objeto]}`
  if (lugar.tipo === 'colheita') return lugar.sorteio ? 'Pode sair na colheita' : 'Para colher'
  if (lugar.tipo === 'loja') return 'À venda'
  if (lugar.tipo === 'posta') return `Já posta no puzzle por ${lugar.quem}`
  return `Prêmio do puzzle ${lugar.puzzle}`
}

/** "No chão, neste mapa", "Dentro do baú, em Farol", "Na mochila de Helena". `semMapa`: quem chama já disse em que mapa é. */
export function textoDoLugar(lugar: LugarDaPeca, { semMapa = false }: { semMapa?: boolean } = {}): string {
  const onde = semMapa || lugar.tipo === 'mochila' || lugar.tipo === 'posta' ? '' : lugar.aqui ? ', neste mapa' : `, em ${lugar.mapa}`
  return `${comoEsta(lugar)}${onde}${lugar.tipo === 'chao' && lugar.oculta ? ' (escondida dos jogadores)' : ''}`
}

/** Quantas unidades da peça já estão em jogo na mesa aberta. */
export function quantasNaMesa(lugares: readonly LugarDaPeca[]): number {
  return lugares.reduce((soma, lugar) => soma + (lugar.naMesa ? lugar.quantas : 0), 0)
}
