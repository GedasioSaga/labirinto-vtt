// AS PERGUNTAS QUE TODO MUNDO FAZ À LOJA, e os gestos pequenos que mais de uma ação usa. Só conta: sem tela e sem relógio.
import { mesmaCoisa, totalDaCompra, totalDaVenda } from './precos.js'
import { limitar } from './sorteio.js'

/** O humor com que a loja amanhece, de 0 a 100. */
export const HUMOR_DE_SEMPRE = 58

export const liga = (mundo, chave) => mundo.escolhas[chave].liga
export const valorDe = (mundo, chave) => mundo.escolhas[chave].valor
export const mercadoria = (mundo, id) => mundo.loja.estoque.find((m) => m.id === id)
export const outros = (mundo, quem) => Object.keys(mundo.pessoas).filter((p) => p !== quem && mundo.pessoas[p].dentro)
export const naBandeja = (pessoa, id) => pessoa.bandeja.leva.find((l) => l.m === id)?.n ?? 0

/** O que sobra na vitrine depois das bandejas de todos e do lote que está na mesa. */
export const livres = (mundo, m) => m.qtd - (mundo.leilao?.fim === null && mundo.leilao.m === m.id ? 1 : 0) - Object.values(mundo.pessoas).reduce((s, p) => s + (p.dentro ? naBandeja(p, m.id) : 0), 0)
/** De quem é a bandeja que está com a última. */
export const comQuemEsta = (mundo, quem, m) => outros(mundo, quem).find((p) => naBandeja(mundo.pessoas[p], m.id) > 0) ?? null
export const vePorBaixo = (mundo, quem) => liga(mundo, 'balcao') && (mundo.pessoas[quem].sabeSenha || (liga(mundo, 'amizade') && mundo.pessoas[quem].amizade >= valorDe(mundo, 'balcao')))
export const podeVer = (mundo, quem, m) => !m.escondida || vePorBaixo(mundo, quem)
export const atendida = (mundo, quem) => !liga(mundo, 'fila') || mundo.fila[0] === quem
export const dividaDe = (mundo, quem) => mundo.loja.fiados.filter((f) => f.quem === quem).reduce((s, f) => s + f.valor, 0)

/** O que a pessoa pode gastar agora: as moedas do maior lance ficam presas até a vela apagar. */
export function emMaos(mundo, p) {
  const l = mundo.leilao
  return p.bolsa - (l && l.fim === null && l.dono !== null && mundo.pessoas[l.dono] === p ? l.preco : 0)
}
/** A conta da bandeja. O que já foi combinado na pechincha vale pelo combinado; o resto, pela etiqueta. */
export function contaDe(mundo, quem) {
  const p = mundo.pessoas[quem]
  const combinado = p.acordo
  let etiqueta = 0
  let leva = 0
  for (const { m: id, n } of p.bandeja.leva) {
    const total = totalDaCompra(mundo, quem, mercadoria(mundo, id), n)
    etiqueta += total
    leva += combinado?.lado === 'compra' && combinado.itens[id] !== undefined ? 0 : total
  }
  if (combinado?.lado === 'compra') leva += combinado.valor
  let entrega = 0
  for (const { v, n } of p.bandeja.entrega) entrega += combinado?.lado === 'venda' && combinado.itens[v] !== undefined ? 0 : totalDaVenda(mundo, p.mochila.find((x) => x.id === v), n).paga
  if (combinado?.lado === 'venda') entrega += combinado.valor
  const saldo = leva - entrega
  return { etiqueta, leva, entrega, saldo, sobra: p.bolsa - saldo, poupou: Math.max(0, etiqueta - leva) }
}

/** Unidades que entraram ou saíram da loja sem compra nem venda: a contagem dos testes fecha por aqui. */
export const anotar = (mundo, quantas) => { mundo.loja.caixa.renovou = (mundo.loja.caixa.renovou ?? 0) + quantas }

/** Uma mercadoria nova, vinda de uma coisa do Acervo ou da mochila de alguém. A cópia é da loja: mudar aqui não muda o Acervo. */
export function novaMercadoria(mundo, coisa, { qtd = 1, prateleira, ...mais } = {}) {
  const casa = mundo.loja.prateleiras.some((s) => s.id === prateleira) ? prateleira : mundo.loja.prateleiras[0].id
  return { id: `m${mundo.loja.proximo++}`, coisa: structuredClone(coisa), preco: coisa.valor, qtd, comum: Math.max(1, qtd), escondida: false, destaque: false, novidade: false, prateleira: casa, expor: 'sozinho', ...mais }
}

/** A coisa entra na mochila, junto da igual. O preço que vale para vender depois é o que a loja pedia. */
export function guardar(p, m, n, mundo) {
  const igual = p.mochila.find((x) => mesmaCoisa(x.coisa, m.coisa) && !x.usa)
  if (igual) igual.qtd += n
  else p.mochila.push({ id: `c${mundo.vez}-${m.id}`, coisa: { ...structuredClone(m.coisa), valor: m.preco }, qtd: n })
}
/** A coisa vendida volta à vitrine, na mercadoria igual ou numa nova. */
export function receber(mundo, v, n) {
  const igual = mundo.loja.estoque.find((m) => mesmaCoisa(m.coisa, v.coisa))
  if (igual) { igual.qtd += n; return igual }
  const m = novaMercadoria(mundo, v.coisa, { qtd: n, comum: 1, prateleira: mundo.loja.estoque.find((x) => x.coisa.tipo === v.coisa.tipo && !x.escondida)?.prateleira })
  mundo.loja.estoque.push(m)
  return m
}

/** A loja responde: o bilhete, o fim da conversa e o que ficou combinado. */
export function responder(mundo, p, quem, sentiu, diz) {
  const n = p.negocio
  const qual = sentiu === 'contra' && n.lado === 'venda' ? 'sobe' : sentiu
  diz(qual, { p: n.fim === 'aceito' ? n.valor : n.pedido }, sentiu)
  mundo.loja.humor = Math.round(mundo.loja.humor * 0.6 + n.humor * 0.4)
  if (n.fim === null) return
  for (const id of Object.keys(n.itens)) p.conversado[id] = mundo.dia
  if (n.fim === 'aceito') {
    p.acordo = { lado: n.lado, itens: { ...n.itens }, valor: n.valor }
    if (liga(mundo, 'amizade')) p.amizade = limitar(p.amizade + 1, 0, 100)
  }
  if (n.fim === 'perdeu') {
    if (n.lado === 'compra') {
      for (const id of Object.keys(n.itens)) p.barrado[id] = mundo.dia
      p.bandeja.leva = p.bandeja.leva.filter((l) => n.itens[l.m] === undefined)
    } else p.bandeja.entrega = p.bandeja.entrega.filter((e) => n.itens[e.v] === undefined)
    if (liga(mundo, 'amizade')) p.amizade = Math.max(0, p.amizade - 6)
  }
}
