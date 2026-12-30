// O preço de cada coisa. Tudo em moeda inteira: cobrar arredonda para cima, pagar arredonda para baixo, e assim nenhuma volta dá lucro.
import { JEITOS } from './jeitos.js'
import { limitar } from './sorteio.js'

/** O maior corte que uma conversa consegue, somando tudo. A conta do que a loja paga conta com ele. */
export const CORTE_MAX = 0.3

const ligada = (mundo, chave) => mundo.escolhas[chave].liga
const pct = (mundo, chave) => mundo.escolhas[chave].valor / 100

/** A mesma coisa, venha do Acervo, da vitrine ou da mochila. Trocou o nome, virou outra. */
export const mesmaCoisa = (a, b) => a.id === b.id && a.nome === b.nome

/** Preço de tabela com as notícias do dia. */
function daTabela(mundo, preco, categoria) {
  if (!ligada(mundo, 'eventos')) return preco
  let f = 1
  for (const ev of mundo.loja.eventos) if (ev.ligado && ev.categoria === categoria) f += ev.pct / 100
  return preco * Math.max(0.1, f)
}

/** Estoque abaixo do costume encarece, acima barateia. */
function daFalta(mundo, m, qtd) {
  if (!ligada(mundo, 'escassez')) return 1
  const comum = Math.max(1, m.comum)
  return limitar(1 + pct(mundo, 'escassez') * (1 - qtd / comum), 0.5, 1.6)
}

const daAmizade = (mundo, amizade) => (ligada(mundo, 'amizade') ? 1 - pct(mundo, 'amizade') * (amizade / 100) : 1)
const daNovidade = (mundo, m) => (ligada(mundo, 'novidade') && m.novidade ? 1 - pct(mundo, 'novidade') : 1)

/** Quanto custa a unidade que sai com `qtd` na vitrine. */
export function precoDaEtiqueta(mundo, quem, m, qtd = m.qtd) {
  if (m.preco === 0) return 0
  const p = daTabela(mundo, m.preco, m.coisa.tipo) * daFalta(mundo, m, qtd) * daAmizade(mundo, mundo.pessoas[quem].amizade) * daNovidade(mundo, m)
  return Math.max(1, Math.ceil(p - 1e-9))
}

/** Levar várias: cada uma sai pelo preço da vitrine naquele momento, senão comprar em lote e devolver aos poucos daria lucro. */
export function totalDaCompra(mundo, quem, m, n) {
  let total = 0
  for (let k = 0; k < n; k++) total += precoDaEtiqueta(mundo, quem, m, m.qtd - k)
  return total
}

/** O corte que a loja aceita, no segredo: o do mestre, o jeito e a amizade. */
export function corteDaLoja(mundo, quem) {
  const amiga = ligada(mundo, 'amizade') ? 0.03 * (mundo.pessoas[quem].amizade / 100) : 0
  return limitar(pct(mundo, 'pechincha') + JEITOS[mundo.loja.jeito].folga + amiga, 0.02, CORTE_MAX)
}

/** A loja só compra o tipo de coisa que também vende, a não ser que o mestre abra para tudo. */
const interessa = (mundo, tipo) => ligada(mundo, 'compraTudo') || mundo.loja.estoque.some((m) => m.coisa.tipo === tipo)

/** O menor preço pelo qual qualquer pessoa tiraria a coisa da loja: é o teto do que ela paga. */
function menorSaida(mundo, m, qtd) {
  const amizade = ligada(mundo, 'amizade') ? 1 - pct(mundo, 'amizade') : 1
  return daTabela(mundo, m.preco, m.coisa.tipo) * daFalta(mundo, m, qtd) * amizade * daNovidade(mundo, m) * (1 - CORTE_MAX)
}

/** O que a loja paga por uma unidade, e até onde sobe na conversa. `depois`: quantas ela já terá recebido. */
export function pagaPorUma(mundo, v, depois = 1) {
  const zero = { paga: 0, teto: 0 }
  if (!ligada(mundo, 'vender') || !interessa(mundo, v.coisa.tipo)) return zero
  const m = mundo.loja.estoque.find((x) => mesmaCoisa(x.coisa, v.coisa)) ?? { coisa: v.coisa, preco: v.coisa.valor, qtd: 0, comum: 1 }
  const qtd = m.qtd + depois
  const cru = daTabela(mundo, m.preco, m.coisa.tipo) * daFalta(mundo, m, qtd) * pct(mundo, 'vender')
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
