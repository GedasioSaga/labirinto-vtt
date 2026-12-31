import type { EncomendaDaLoja } from '../../types/mapa/loja'
import type { Vez } from './agir'
import { escrever } from './escrita'
import { contaDela, liga, livreNaBolsa, type MundoDaLoja } from './mundo'
import { misturar } from './sorteio'

/**
 * A ENCOMENDA, em duas mãos: ela pede com as palavras dela; o mestre põe a coisa, o preço, o sinal e os dias (ou recusa); ela paga o sinal; no
 * dia ela volta, paga o resto e leva. A coisa encomendada não passa pela vitrine nem pelo estoque.
 */

export const TEXTO_DA_ENCOMENDA_MAX = 80
/** Quantas cada uma pode ter em aberto. */
const POR_PESSOA_MAX = 5

export const encomendasDe = (mundo: Pick<MundoDaLoja, 'livro'>, de: string): EncomendaDaLoja[] => (mundo.livro?.encomendas ?? []).filter((e) => e.de === de)
export const chegou = (e: Pick<EncomendaDaLoja, 'estado' | 'chega'>, dia: number): boolean => e.estado === 'feita' && e.chega !== undefined && dia >= e.chega
/** O que falta pagar na retirada. */
export const restoDe = ({ preco = 0, sinal = 0 }: Pick<EncomendaDaLoja, 'preco' | 'sinal'>): number => Math.max(0, preco - sinal)
/** Como a sessão guarda a coisa encomendada entre as mercadorias que ela pode ler. */
export const chaveDaEncomenda = (id: string): string => `encomenda:${id}`

const minha = (mundo: MundoDaLoja, quem: string, id: string): EncomendaDaLoja | undefined => encomendasDe(mundo, contaDela(mundo, quem).de).find((e) => e.id === id)
const JA_NAO_HA = 'Esse pedido já não está aqui.'

export function encomendar({ mundo, quem, eventos }: Vez, pedido: string): string | undefined {
  if (!liga(mundo, 'encomenda')) return 'Esta loja não aceita encomendas.'
  const texto = pedido.trim().slice(0, TEXTO_DA_ENCOMENDA_MAX)
  if (texto === '') return 'Diga o que você quer encomendar.'
  const { de, nome } = contaDela(mundo, quem)
  if (encomendasDe(mundo, de).length >= POR_PESSOA_MAX) return 'Você já tem encomendas demais aqui.'
  const nova: EncomendaDaLoja = { id: `e${misturar(mundo.semente, mundo.vez, 'encomenda').toString(36)}`, de, nome, texto, estado: 'pedida' }
  const escrito = escrever(mundo, quem, { encomenda: { antes: null, depois: nova } })
  if (typeof escrito === 'string') return escrito
  eventos.push({ t: 'fechou', quem, saldo: 0, levou: [], vendeu: [], poupou: 0, motivo: 'encomendou', sobre: texto, ...escrito })
  return undefined
}

export function pagarSinal({ mundo, p, quem, eventos }: Vez, id: string): string | undefined {
  const antes = minha(mundo, quem, id)
  if (antes?.estado !== 'proposta' || antes.item === undefined) return JA_NAO_HA
  const { sinal = 0, dias = 0 } = antes
  if (sinal > livreNaBolsa(p)) return 'A bolsa não cobre o sinal.'
  const escrito = escrever(mundo, quem, { caixa: sinal, encomenda: { antes, depois: { ...antes, estado: 'feita', chega: mundo.dia + dias } } })
  if (typeof escrito === 'string') return escrito
  p.bolsa -= sinal
  eventos.push({ t: 'fechou', quem, saldo: sinal, levou: [], vendeu: [], poupou: 0, motivo: 'sinal', sobre: antes.item.nome, ...escrito })
  return undefined
}

/** Antes do sinal ela deixa quando quiser; depois, quem desfaz é o mestre, que devolve o sinal. */
export function desistir({ mundo, quem, eventos }: Vez, id: string): string | undefined {
  const antes = minha(mundo, quem, id)
  if (antes === undefined) return JA_NAO_HA
  if (antes.estado === 'feita') return 'O sinal já foi pago. Peça ao mestre para cancelar.'
  const escrito = escrever(mundo, quem, { encomenda: { antes, depois: null } })
  if (typeof escrito === 'string') return escrito
  eventos.push({ t: 'fechou', quem, saldo: 0, levou: [], vendeu: [], poupou: 0, motivo: antes.estado === 'recusada' ? 'leu' : 'desistiu', sobre: antes.item?.nome ?? antes.texto, ...escrito })
  return undefined
}

export function retirar({ mundo, p, quem, eventos }: Vez, id: string): string | undefined {
  const antes = minha(mundo, quem, id)
  if (antes?.item === undefined || antes.estado !== 'feita') return JA_NAO_HA
  if (!chegou(antes, mundo.dia)) return 'A encomenda ainda não chegou.'
  const resto = restoDe(antes)
  if (resto > livreNaBolsa(p)) return 'A bolsa não cobre o que falta.'
  const escrito = escrever(mundo, quem, { caixa: resto, encomenda: { antes, depois: null } })
  if (typeof escrito === 'string') return escrito
  p.bolsa -= resto
  p.mochila.push({ id: `c${mundo.vez}-${id}`, coisa: { id: antes.item.acervo?.itemId ?? `digitada:${id}`, nome: antes.item.nome, tipo: antes.item.acervo?.categoria ?? '' }, qtd: 1, usa: false, valor: antes.preco ?? null })
  eventos.push({ t: 'fechou', quem, saldo: resto, levou: [], vendeu: [], poupou: 0, motivo: 'retirou', trouxe: antes.item, ...escrito })
  return undefined
}
