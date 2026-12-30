// O preço de cada coisa. Tudo em moeda inteira: cobrar arredonda para cima, pagar arredonda para baixo, e assim nenhuma volta dá lucro.
import { ITENS } from './catalogo.js'
import { TIPOS, JEITOS } from './tipos.js'
import { limitar } from './sorteio.js'

/** O maior corte que uma conversa consegue, somando tudo. A conta do que a loja paga conta com ele. */
export const CORTE_MAX = 0.3

export const daMercadoria = (m) => ({ ...ITENS[m.item], ...(m.nome ? { nome: m.nome } : {}), ...(m.texto ? { texto: m.texto } : {}) })
const ligada = (mundo, chave) => mundo.escolhas[chave].liga
const pct = (mundo, chave) => mundo.escolhas[chave].valor / 100

/** Preço de tabela com as notícias do dia. */
function daTabela(mundo, preco, categoria) {
  if (!ligada(mundo, 'eventos')) return preco
  let f = 1
  for (const ev of mundo.loja.eventos) if (ev.ligado && ev.categoria === categoria) f += ev.pct / 100
  return preco * Math.max(0.1, f)
}

/** Prateleira abaixo do costume encarece, acima barateia. */
function daFalta(mundo, m, qtd) {
  if (!ligada(mundo, 'escassez')) return 1
  const comum = Math.max(1, m.comum)
  return limitar(1 + pct(mundo, 'escassez') * (1 - qtd / comum), 0.5, 1.6)
}

const daAmizade = (mundo, amizade) => (ligada(mundo, 'amizade') ? 1 - pct(mundo, 'amizade') * (amizade / 100) : 1)
const daNovidade = (mundo, m) => (ligada(mundo, 'novidade') && m.novidade ? 1 - pct(mundo, 'novidade') : 1)

/** Quanto custa a unidade que sai com `qtd` na prateleira. */
export function precoDaEtiqueta(mundo, quem, m, qtd = m.qtd) {
  if (m.preco === 0) return 0
  const { tipo } = daMercadoria(m)
  const p = daTabela(mundo, m.preco, tipo) * daFalta(mundo, m, qtd) * daAmizade(mundo, mundo.pessoas[quem].amizade) * daNovidade(mundo, m)
  return Math.max(1, Math.ceil(p - 1e-9))
}

/** Levar várias: cada uma sai pelo preço da prateleira naquele momento, senão comprar em lote e devolver aos poucos daria lucro. */
export function totalDaCompra(mundo, quem, m, n) {
  let total = 0
  for (let k = 0; k < n; k++) total += precoDaEtiqueta(mundo, quem, m, m.qtd - k)
  return total
}

/** O corte que ELE aceita, no segredo: o do mestre, o jeito e a amizade. */
export function corteDele(mundo, quem) {
  const jeito = JEITOS[mundo.loja.vendedor.jeito]
  const amiga = ligada(mundo, 'amizade') ? 0.03 * (mundo.pessoas[quem].amizade / 100) : 0
  return limitar(pct(mundo, 'pechincha') + jeito.folga + amiga, 0.02, CORTE_MAX)
}

/** Quanto ele se interessa pela categoria: 0 = não compra. */
export const interesse = (mundo, categoria) => TIPOS[mundo.loja.tipo].gosta[categoria] ?? 0

/** A mercadoria da loja igual à coisa da mochila, se há. */
export const mesmaMercadoria = (mundo, item, nome) => mundo.loja.estoque.find((m) => m.item === item && (m.nome ?? '') === (nome ?? ''))

/** O menor preço pelo qual qualquer pessoa tiraria a coisa da loja: é o teto do que ele paga por ela. */
function menorSaida(mundo, m, qtd) {
  const { tipo } = daMercadoria(m)
  const amizade = ligada(mundo, 'amizade') ? 1 - pct(mundo, 'amizade') : 1
  return daTabela(mundo, m.preco, tipo) * daFalta(mundo, m, qtd) * amizade * daNovidade(mundo, m) * (1 - CORTE_MAX)
}

/** O que ele paga por uma unidade, e até onde sobe na conversa. `qtd`: a prateleira já com ela. */
export function pagaPorUma(mundo, v, depois = 1) {
  const zero = { paga: 0, teto: 0 }
  if (!ligada(mundo, 'vender')) return zero
  const loja = mesmaMercadoria(mundo, v.item, v.nome)
  const m = loja ?? { item: v.item, nome: v.nome, preco: v.preco ?? ITENS[v.item].preco, qtd: 0, comum: 1 }
  const { tipo } = daMercadoria(m)
  const gosto = interesse(mundo, tipo)
  if (gosto === 0) return zero
  const qtd = m.qtd + depois
  const cru = daTabela(mundo, m.preco, tipo) * daFalta(mundo, m, qtd) * pct(mundo, 'vender') * gosto
  const teto = menorSaida(mundo, m, qtd)
  const paga = Math.floor(Math.min(cru, teto) + 1e-9)
  return { paga, teto: Math.max(paga, Math.floor(Math.min(cru * 1.25, teto) + 1e-9)) }
}

export function totalDaVenda(mundo, v, n) {
  let paga = 0
  let teto = 0
  for (let k = 1; k <= n; k++) {
    const uma = pagaPorUma(mundo, v, k)
    paga += uma.paga
    teto += uma.teto
  }
  return { paga, teto }
}
