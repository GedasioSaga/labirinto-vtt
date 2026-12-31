import type { ItemChange } from '../../lib/items'
import { MOEDAS_MAX, moedasDe } from '../../lib/troca'
import type { LojaItem, MapData } from '../../types/map'
import type { ContaNaLoja, EncomendaDaLoja, LivroDaLoja } from '../../types/mapa/loja'
import { AMIZADE_MAX } from './casa'
import { comoEscrever } from './doPino'
import { comAConta, comMudanca, contaNoLivro } from './livro'

/**
 * O QUE O MESTRE ESCREVE NO LIVRO da loja: a amizade à mão, o limite, o perdão, o caixa e as encomendas. Devolve a mudança pronta para gravar
 * (`applyItemsInScene`), sobre o mapa de agora, ou a frase de por que não dá. Só o sinal devolvido mexe numa bolsa.
 */

export type EscritaDoMestre =
  | { t: 'amizade'; de: string; nome: string; pontos: number }
  /** `null` = o limite da regra. */
  | { t: 'limite'; de: string; nome: string; valor: number | null }
  | { t: 'perdoar'; de: string; nome: string }
  | { t: 'caixa'; tem: number }
  | { t: 'propor'; id: string; item: LojaItem; preco: number; sinal: number; dias: number }
  | { t: 'recusar'; id: string }
  | { t: 'chegou'; id: string }
  /** Desfaz o combinado; o sinal pago volta para a bolsa dela. */
  | { t: 'cancelar'; id: string }

export const DIAS_DA_ENCOMENDA_MAX = 60
const MOEDAS_ESCRITAS_MAX = 999_999
const moedas = (valor: number): number => Math.min(MOEDAS_ESCRITAS_MAX, Math.max(0, Math.round(Number.isFinite(valor) ? valor : 0)))

export function escritaDoMestre(map: MapData, pinId: string, dia: number, gesto: EscritaDoMestre): ItemChange | string {
  const pin = map.pins.find((p) => p.id === pinId)
  if (pin?.vitrine === undefined) return 'Esta loja já não está nesta cena.'
  const livro = pin.vitrine.livro ?? {}
  const pronta = (novo: LivroDaLoja, bolsas?: ItemChange['bolsas']): ItemChange => ({ mochilas: [], ...(bolsas === undefined ? {} : { bolsas }), loja: { pinId, estoque: [], livro: novo } })
  const naConta = (de: string, nome: string, muda: (conta: ContaNaLoja) => ContaNaLoja): ItemChange => pronta(comAConta(livro, muda(contaNoLivro(livro, de, nome))))
  switch (gesto.t) {
    case 'amizade':
      return naConta(gesto.de, gesto.nome, (conta) => ({ ...conta, amizade: Math.min(AMIZADE_MAX, Math.max(0, Math.round(gesto.pontos))) }))
    case 'limite':
      return naConta(gesto.de, gesto.nome, ({ limite: _antes, ...conta }) => (gesto.valor === null ? conta : { ...conta, limite: moedas(gesto.valor) }))
    case 'perdoar':
      return naConta(gesto.de, gesto.nome, ({ fiados: _dividas, ...conta }) => conta)
    case 'caixa':
      return pronta({ ...livro, caixa: { tem: moedas(gesto.tem), dia } })
  }
  const antes = livro.encomendas?.find(({ id }) => id === gesto.id)
  if (antes === undefined) return 'Esse pedido já não está aqui.'
  const comEla = (depois: EncomendaDaLoja): ItemChange => pronta({ ...livro, encomendas: (livro.encomendas ?? []).map((e) => (e === antes ? depois : e)) })
  const { de, nome, texto } = antes
  const doComeco = { id: antes.id, de, nome, texto }
  switch (gesto.t) {
    case 'propor': {
      if (antes.estado === 'feita') return 'Ela já pagou o sinal. Cancele antes de mudar.'
      const preco = moedas(gesto.preco)
      return comEla({ ...doComeco, estado: 'proposta', item: gesto.item, preco, sinal: Math.min(preco, moedas(gesto.sinal)), dias: Math.min(DIAS_DA_ENCOMENDA_MAX, Math.max(0, Math.round(gesto.dias))) })
    }
    case 'recusar':
      return antes.estado === 'feita' ? 'Ela já pagou o sinal. Cancele para devolver.' : comEla({ ...doComeco, estado: 'recusada' })
    case 'chegou':
      return antes.estado === 'feita' ? comEla({ ...antes, chega: dia }) : 'Ela ainda não pagou o sinal.'
    case 'cancelar':
      return cancelar(map, pinId, dia, antes, pronta)
  }
}

function cancelar(map: MapData, pinId: string, dia: number, antes: EncomendaDaLoja, pronta: (livro: LivroDaLoja, bolsas?: ItemChange['bolsas']) => ItemChange): ItemChange | string {
  const pin = map.pins.find((p) => p.id === pinId)
  if (pin === undefined) return 'Esta loja já não está nesta cena.'
  const sinal = antes.estado === 'feita' ? (antes.sinal ?? 0) : 0
  const depois = { id: antes.id, de: antes.de, nome: antes.nome, texto: antes.texto, estado: 'recusada' as const }
  const livro = comMudanca(pin.vitrine?.livro, { de: antes.de, nome: antes.nome, caixa: -sinal, amizade: 0, fiados: [], encomenda: { antes, depois } }, dia, comoEscrever(map, pin, dia).caixa)
  if (typeof livro === 'string') return 'O caixa não tem o sinal para devolver. Encha o caixa antes.'
  if (sinal === 0) return pronta(livro)
  const token = map.tokens.find((t) => t.characterId === antes.de) ?? map.tokens.find((t) => t.id === antes.de)
  if (token === undefined) return `A ficha de ${antes.nome} não está nesta cena, e o sinal não teria para onde voltar.`
  const bolsa = moedasDe(token) + sinal
  return bolsa > MOEDAS_MAX ? 'A bolsa dela não aguenta tantas moedas.' : pronta(livro, [{ tokenId: token.id, moedas: bolsa }])
}
