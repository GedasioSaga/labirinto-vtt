// A LOJA INTEIRA: quem está nela, o que há na prateleira, as bandejas e tudo o que cada um pode fazer. `agir(mundo, acao)` devolve um
// mundo novo e o que aconteceu; o mundo antigo fica como estava, e é por isso que o Desfazer é só voltar a ele. Sem tela e sem relógio.
import { ITENS } from './catalogo.js'
import { TIPOS, EVENTOS } from './tipos.js'
import { deFabrica } from './escolhas.js'
import { sorteio, misturar, inteiro, escolher, embaralhar, limitar } from './sorteio.js'
import { CORTE_MAX, corteDele, daMercadoria, mesmaMercadoria, pagaPorUma, precoDaEtiqueta, totalDaCompra, totalDaVenda } from './precos.js'
import { abrirPechincha, aceitarPedido, dizer, largar, oferecer, porPericia } from './pechincha.js'
import { abrirLeilao, darLance, passarTempo } from './leilao.js'
import { fala } from './falas.js'
import { sortearAparencia, nomeDoVendedor } from './aparencia.js'

export const BANDEJA_MAX = 8
const FALAS_GUARDADAS = 14
const vaga = (id, item, qtd = 1, mais = {}) => ({ id, item, qtd, ...mais })

/** As três pessoas do protótipo, com o que já trazem na mochila. */
function pessoasDeExemplo() {
  const gente = (nome, bolsa, labia, amizade, mochila) => ({ nome, bolsa, labia, amizade, mochila, dentro: true, bandeja: { leva: [], entrega: [] }, olhando: null, viu: {}, sabeSenha: false, negocio: null, acordo: null, barrado: {}, conversado: {}, esperandoMestre: null })
  return {
    garoa: gente('Garoa', 320, 4, 10, [vaga('v1', 'adaga', 1, { usa: true }), vaga('v2', 'lampiao', 1, { usa: true }), vaga('v3', 'pocaoVermelha', 2), vaga('v4', 'livroVermelho'), vaga('v5', 'anelPrata'), vaga('v6', 'queijo', 3), vaga('v7', 'ervaSeca', 2), vaga('v8', 'mapaVelho'), vaga('v9', 'seda'), vaga('v10', 'martelo')]),
    tordo: gente('Tordo', 240, 1, 0, [vaga('w1', 'espadaCurta', 1, { usa: true }), vaga('w2', 'escudo', 1, { usa: true }), vaga('w3', 'corda'), vaga('w4', 'aguardente', 2)]),
    lume: gente('Lume', 410, 6, 45, [vaga('x1', 'capuz', 1, { usa: true }), vaga('x2', 'lupa', 1, { usa: true }), vaga('x3', 'pergaminho', 4), vaga('x4', 'safira')]),
  }
}

/** Quantas unidades uma loja costuma ter: coisa barata enche a prateleira, coisa cara vem sozinha. */
function costume(r, preco) {
  if (preco >= 150) return 1
  if (preco >= 60) return inteiro(r, 1, 2)
  return preco >= 20 ? inteiro(r, 2, 4) : inteiro(r, 4, 8)
}

/** Monta a loja de um tipo: nome, vendedor, estoque e a novidade. */
export function montarLoja(tipo, semente) {
  const r = sorteio(misturar(semente, tipo))
  const t = TIPOS[tipo]
  const poe = (item, escondida, i) => {
    const comum = tipo === 'leilao' ? 1 : costume(r, ITENS[item].preco)
    // O preço de cada loja anda até 10% em volta da tabela, e termina em número redondo quando passa de 50.
    const cru = ITENS[item].preco * (0.9 + 0.2 * r())
    const preco = Math.max(1, cru > 50 ? Math.round(cru / 5) * 5 : Math.round(cru))
    return { id: `m${i}`, item, preco, qtd: comum, comum, escondida, novidade: false }
  }
  const estoque = [...t.venda.map((id, i) => poe(id, false, i)), ...t.balcao.map((id, i) => poe(id, true, t.venda.length + i))]
  if (tipo !== 'leilao') escolher(r, estoque.filter((m) => !m.escondida)).novidade = true
  return {
    tipo, semente, nome: escolher(r, t.placas), senha: escolher(r, ['lua nova', 'três corvos', 'sal grosso', 'pé esquerdo']), proximo: estoque.length,
    vendedor: { nome: nomeDoVendedor(r, tipo), jeito: t.jeito, humor: 58, aparencia: sortearAparencia(r, tipo) },
    estoque, eventos: EVENTOS.map((e) => ({ ...e, ligado: false })), encomendas: [], fiados: [], recompra: [],
    caixa: { tem: 600, entrou: 0, saiu: 0 },
  }
}

export function criarMundo({ tipo = 'ferreiro', semente = 7, escolhas = deFabrica(), pessoas = pessoasDeExemplo() } = {}) {
  return { semente, vez: 0, dia: 1, loja: montarLoja(tipo, semente), pessoas, fila: ['garoa'], falas: [{ de: 'ele', texto: escolher(sorteio(misturar(semente, 0, 'ola')), TIPOS[tipo].ola), vez: 0 }], leilao: null, escolhas }
}

// ------------------------------------------------------------------------------------------------ perguntas
export const liga = (mundo, chave) => mundo.escolhas[chave].liga
const valorDe = (mundo, chave) => mundo.escolhas[chave].valor
export const mercadoria = (mundo, id) => mundo.loja.estoque.find((m) => m.id === id)
export const outros = (mundo, quem) => Object.keys(mundo.pessoas).filter((p) => p !== quem && mundo.pessoas[p].dentro)
export const naBandeja = (pessoa, id) => pessoa.bandeja.leva.find((l) => l.m === id)?.n ?? 0

/** O que sobra na prateleira depois das bandejas de todos e do lote que está na mesa. */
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
    const m = mercadoria(mundo, id)
    const total = totalDaCompra(mundo, quem, m, n)
    etiqueta += total
    leva += combinado?.lado === 'compra' && combinado.itens[id] !== undefined ? 0 : total
  }
  if (combinado?.lado === 'compra') leva += combinado.valor
  let entrega = 0
  for (const { v, n } of p.bandeja.entrega) {
    const c = p.mochila.find((x) => x.id === v)
    entrega += combinado?.lado === 'venda' && combinado.itens[v] !== undefined ? 0 : totalDaVenda(mundo, c, n).paga
  }
  if (combinado?.lado === 'venda') entrega += combinado.valor
  const saldo = leva - entrega
  return { etiqueta, leva, entrega, saldo, sobra: p.bolsa - saldo, poupou: Math.max(0, etiqueta - leva) }
}

// ------------------------------------------------------------------------------------------------ o que cada ação faz
/** Cada ação recebe o rascunho e devolve um texto quando não vale. */
const ACOES = {
  // ---- ela
  olhar({ mundo, p, a, diz }) {
    const antes = p.olhando
    p.olhando = a.m ? { m: a.m } : a.v ? { v: a.v } : null
    if (a.perto && a.m) {
      p.viu[a.m] = true
      if (antes?.m !== a.m || !antes) diz('olhar', { i: daMercadoria(mercadoria(mundo, a.m)).nome }, 0.6)
    }
  },
  porNaBandeja({ mundo, a, p, quem }) {
    if (mundo.loja.tipo === 'leilao') return 'Aqui a venda é no lance.'
    const m = mercadoria(mundo, a.m)
    if (!m || !podeVer(mundo, quem, m)) return 'Isso não está à venda.'
    if (p.barrado[a.m] === mundo.dia) return 'Ele não vende isso para você hoje.'
    if (livres(mundo, m) < 1) return comQuemEsta(mundo, quem, m) ? `Está na bandeja de ${mundo.pessoas[comQuemEsta(mundo, quem, m)].nome}.` : 'Acabou.'
    if (p.bandeja.leva.length + p.bandeja.entrega.length >= BANDEJA_MAX && !naBandeja(p, a.m)) return 'A bandeja está cheia.'
    const linha = p.bandeja.leva.find((l) => l.m === a.m)
    if (linha) linha.n++
    else p.bandeja.leva.push({ m: a.m, n: 1 })
    if (p.acordo?.itens[a.m] !== undefined) p.acordo = null
  },
  tirarDaBandeja({ a, p }) {
    const linha = p.bandeja.leva.find((l) => l.m === a.m)
    if (!linha) return 'Isso não está na bandeja.'
    linha.n--
    if (linha.n === 0) p.bandeja.leva = p.bandeja.leva.filter((l) => l !== linha)
    if (p.acordo?.itens[a.m] !== undefined) p.acordo = null
  },
  entregar({ mundo, a, p, diz }) {
    if (mundo.loja.tipo === 'leilao') return 'Aqui a venda é no lance.'
    if (!liga(mundo, 'vender')) return 'Esta loja não compra.'
    const v = p.mochila.find((x) => x.id === a.v)
    if (!v) return 'Isso não está na mochila.'
    if (v.usa) return 'Tire do corpo antes de vender.'
    if (!liga(mundo, 'troca') && p.bandeja.leva.length > 0) return 'Esvazie a bandeja para vender. Trocar está desligado.'
    if (p.bandeja.leva.length + p.bandeja.entrega.length >= BANDEJA_MAX && !p.bandeja.entrega.some((e) => e.v === a.v)) return 'A bandeja está cheia.'
    const linha = p.bandeja.entrega.find((e) => e.v === a.v)
    const n = (linha?.n ?? 0) + 1
    if (n > v.qtd) return 'Não há mais disso na mochila.'
    if (pagaPorUma(mundo, v, n).paga === 0) { diz('naoQuero', { i: daMercadoria(v).nome }); return 'Ele não quer isso.' }
    if (linha) linha.n = n
    else p.bandeja.entrega.push({ v: a.v, n: 1 })
    if (p.acordo) p.acordo = null
  },
  desentregar({ a, p }) {
    const linha = p.bandeja.entrega.find((e) => e.v === a.v)
    if (!linha) return 'Isso não está na bandeja.'
    linha.n--
    if (linha.n === 0) p.bandeja.entrega = p.bandeja.entrega.filter((e) => e !== linha)
    if (p.acordo) p.acordo = null
  },
  abrirPechincha({ mundo, p, quem }) {
    if (!liga(mundo, 'pechincha')) return 'Aqui o preço é o da etiqueta.'
    if (!atendida(mundo, quem)) return 'Espere a sua vez.'
    if (p.negocio && p.negocio.fim === null) return 'A conversa já começou.'
    const comprando = p.bandeja.leva.length > 0
    const linhas = comprando ? p.bandeja.leva.filter((l) => p.conversado[l.m] !== mundo.dia) : p.bandeja.entrega.filter((e) => p.conversado[e.v] !== mundo.dia)
    if (linhas.length === 0) return comprando || p.bandeja.entrega.length ? 'Vocês já conversaram sobre isso hoje.' : 'Ponha algo na bandeja primeiro.'
    let etiqueta = 0
    let segredo = 0
    if (comprando) {
      for (const { m, n } of linhas) etiqueta += totalDaCompra(mundo, quem, mercadoria(mundo, m), n)
      segredo = Math.max(etiqueta === 0 ? 0 : 1, Math.ceil(etiqueta * (1 - corteDele(mundo, quem))))
    } else {
      for (const { v, n } of linhas) {
        const t = totalDaVenda(mundo, p.mochila.find((x) => x.id === v), n)
        etiqueta += t.paga
        segredo += t.teto
      }
    }
    if (etiqueta < 4) return 'Por tão pouco, não vale a conversa.'
    const comDefeito = comprando ? linhas.find((l) => p.viu[l.m] && ITENS[mercadoria(mundo, l.m).item].defeito) : undefined
    const vela = liga(mundo, 'paciencia') ? valorDe(mundo, 'paciencia') : null
    p.negocio = {
      ...abrirPechincha({ lado: comprando ? 'compra' : 'venda', etiqueta, segredo, jeito: mundo.loja.vendedor.jeito, humor: limitar(mundo.loja.vendedor.humor + (liga(mundo, 'amizade') ? p.amizade * 0.2 : 0), 0, 100), vela, quantas: linhas.reduce((s, l) => s + l.n, 0), defeito: comDefeito ? comDefeito.m : null }),
      limite: comprando ? Math.max(etiqueta === 0 ? 0 : 1, Math.ceil(etiqueta * (1 - CORTE_MAX))) : segredo,
      itens: Object.fromEntries(linhas.map((l) => [comprando ? l.m : l.v, l.n])),
    }
  },
  oferecer({ mundo, p, a, r, diz, quem }) {
    const n = p.negocio
    if (!n || n.fim !== null) return 'Não há conversa aberta.'
    if (!Number.isInteger(a.valor) || a.valor < 0) return 'Ofereça moedas inteiras.'
    if (p.esperandoMestre) return 'Ele ainda está pensando.'
    if (n.lado === 'compra' && a.valor > emMaos(mundo, p)) return 'A bolsa não cobre essa oferta.'
    if (liga(mundo, 'mestreResponde') && !a.mestre) {
      // A sugestão sai da mesma conta, numa cópia: o mestre vê o que ele responderia e decide.
      const copia = structuredClone(n)
      const seria = oferecer(copia, a.valor, r)
      p.esperandoMestre = { valor: a.valor, seria, pedido: copia.pedido }
      return undefined
    }
    responder(mundo, p, quem, oferecer(n, a.valor, r), diz)
  },
  dizer({ mundo, p, a, r, diz, quem }) {
    const n = p.negocio
    if (!n || n.fim !== null) return 'Não há conversa aberta.'
    if (!liga(mundo, 'conversa')) return 'As falas estão desligadas.'
    if (p.esperandoMestre) return 'Ele ainda está pensando.'
    responder(mundo, p, quem, dizer(n, a.fala, n.limite, r), diz)
  },
  rolar({ mundo, p, r, diz, quem, conta }) {
    const n = p.negocio
    if (!n || n.fim !== null) return 'Não há conversa aberta.'
    if (!liga(mundo, 'pericia')) return 'O teste está desligado.'
    const dado = inteiro(r, 1, 20)
    conta({ t: 'dado', dado, bonus: p.labia })
    responder(mundo, p, quem, porPericia(n, dado, p.labia, valorDe(mundo, 'pericia')), diz)
  },
  aceitarPedido({ mundo, p, diz, quem }) {
    const n = p.negocio
    if (!n || n.fim !== null) return 'Não há conversa aberta.'
    aceitarPedido(n)
    responder(mundo, p, quem, 'aceita', diz)
  },
  largarPechincha({ mundo, p }) {
    const n = p.negocio
    if (!n) return 'Não há conversa aberta.'
    if (n.fim === null) { largar(n); if (n.rodada > 0) for (const id of Object.keys(n.itens)) p.conversado[id] = mundo.dia }
    p.negocio = null
    p.esperandoMestre = null
  },
  fechar({ mundo, p, quem, diz, conta, a }) {
    if (!atendida(mundo, quem)) return 'Espere a sua vez.'
    if (p.negocio && p.negocio.fim === null) return 'Termine a conversa antes.'
    if (p.bandeja.leva.length + p.bandeja.entrega.length === 0) return 'A bandeja está vazia.'
    const c = contaDe(mundo, quem)
    if (a.fiado) {
      if (!liga(mundo, 'fiado')) return 'Esta loja não vende fiado.'
      if (c.saldo <= 0) return 'Não há o que pendurar.'
      if (dividaDe(mundo, quem) + c.saldo > valorDe(mundo, 'fiado') || (liga(mundo, 'amizade') && p.amizade < 20)) { diz('fiadoNao'); return 'Ele não pendura essa conta.' }
      mundo.loja.fiados.push({ quem, valor: c.saldo, dia: mundo.dia, vence: mundo.dia + 7 })
    } else {
      if (c.saldo > emMaos(mundo, p)) { diz('semBolsa'); return 'A bolsa não cobre a conta.' }
      if (c.saldo < 0 && liga(mundo, 'cofre') && -c.saldo > mundo.loja.caixa.tem) { diz('semCaixa'); return 'O caixa dele não alcança.' }
      p.bolsa -= c.saldo
      mundo.loja.caixa.tem = Math.max(0, mundo.loja.caixa.tem + c.saldo)
      if (c.saldo >= 0) mundo.loja.caixa.entrou += c.saldo
      else mundo.loja.caixa.saiu -= c.saldo
    }
    const levou = p.bandeja.leva.map(({ m: id, n }) => { const m = mercadoria(mundo, id); m.qtd -= n; guardar(p, m, n, mundo); return { m: id, item: m.item, n } })
    // O que cada coisa rendeu, para pegar de volta pelo mesmo valor: a soma das partes é o que ele pagou, moeda por moeda.
    const vendas = p.bandeja.entrega.map(({ v, n }) => ({ v, n, paga: totalDaVenda(mundo, p.mochila.find((x) => x.id === v), n).paga }))
    const soma = vendas.reduce((s, x) => s + x.paga, 0)
    let resto = c.entrega
    const vendeu = vendas.map(({ v, n, paga }, i) => {
      const parte = i === vendas.length - 1 ? resto : Math.floor((c.entrega * paga) / Math.max(1, soma))
      resto -= parte
      const coisa = p.mochila.find((x) => x.id === v)
      const m = receber(mundo, coisa, n)
      coisa.qtd -= n
      if (coisa.qtd === 0) p.mochila = p.mochila.filter((x) => x !== coisa)
      mundo.loja.recompra.push({ id: `r${mundo.vez}-${i}`, quem, m: m.id, n, valor: parte, dia: mundo.dia })
      return { v, item: coisa.item, n }
    })
    if (liga(mundo, 'amizade')) p.amizade = limitar(p.amizade + limitar(Math.round(Math.abs(c.leva) / 25) + 1, 1, 6), 0, 100)
    p.bandeja = { leva: [], entrega: [] }
    p.negocio = null
    p.acordo = null
    diz(levou.length && vendeu.length ? 'trocou' : vendeu.length ? 'comprou' : 'pagou', {}, 1)
    conta({ t: 'fechou', quem, saldo: c.saldo, fiado: !!a.fiado, levou, vendeu, poupou: c.poupou })
  },
  pegarDeVolta({ mundo, p, a, quem, diz, conta }) {
    if (!liga(mundo, 'recompra')) return 'Aqui não se desfaz venda.'
    const x = mundo.loja.recompra.find((y) => y.id === a.r && y.quem === quem)
    if (!x || x.dia !== mundo.dia) return 'Isso já não está guardado.'
    const m = mercadoria(mundo, x.m)
    if (livres(mundo, m) < x.n) return 'Alguém está com isso na bandeja.'
    if (emMaos(mundo, p) < x.valor) return 'A bolsa não cobre.'
    p.bolsa -= x.valor
    mundo.loja.caixa.tem += x.valor
    mundo.loja.caixa.entrou += x.valor
    m.qtd -= x.n
    guardar(p, m, x.n, mundo)
    mundo.loja.recompra = mundo.loja.recompra.filter((y) => y !== x)
    diz('devolve')
    conta({ t: 'fechou', quem, saldo: x.valor, levou: [{ m: m.id, item: m.item, n: x.n }], vendeu: [] })
  },
  encomendar({ mundo, p, a, quem, diz, conta }) {
    if (!liga(mundo, 'encomenda')) return 'Esta loja não aceita encomenda.'
    const m = mercadoria(mundo, a.m)
    if (!m || !podeVer(mundo, quem, m)) return 'Ele não conhece isso.'
    if (mundo.loja.encomendas.some((e) => e.quem === quem && e.m === a.m)) return 'Isso já está encomendado.'
    const preco = precoDaEtiqueta(mundo, quem, { ...m, novidade: false }, m.comum)
    const sinal = Math.max(1, Math.ceil(preco / 2))
    if (emMaos(mundo, p) < sinal) return `O sinal é ${sinal}, e a bolsa não cobre.`
    p.bolsa -= sinal
    mundo.loja.caixa.tem += sinal
    mundo.loja.caixa.entrou += sinal
    const dias = valorDe(mundo, 'encomenda')
    mundo.loja.encomendas.push({ quem, m: a.m, pago: sinal, resta: preco - sinal, chega: mundo.dia + dias, chegou: false })
    diz('encomenda', { n: dias === 1 ? 'um dia' : `${dias} dias` })
    conta({ t: 'moedas', quem, saldo: sinal })
  },
  buscarEncomenda({ mundo, p, a, quem, diz, conta }) {
    const e = mundo.loja.encomendas.find((x) => x.quem === quem && x.m === a.m && x.chegou)
    if (!e) return 'Ainda não chegou.'
    if (emMaos(mundo, p) < e.resta) return `Faltam ${e.resta - p.bolsa} moedas para pagar o resto.`
    p.bolsa -= e.resta
    mundo.loja.caixa.tem += e.resta
    mundo.loja.caixa.entrou += e.resta
    const m = mercadoria(mundo, e.m)
    guardar(p, m, 1, mundo)
    mundo.loja.encomendas = mundo.loja.encomendas.filter((x) => x !== e)
    diz('pagou')
    conta({ t: 'fechou', quem, saldo: e.resta, levou: [{ m: m.id, item: m.item, n: 1 }], vendeu: [] })
  },
  pagarFiado({ mundo, p, quem, diz, conta }) {
    const deve = dividaDe(mundo, quem)
    if (deve === 0) return 'Não há conta pendurada.'
    if (emMaos(mundo, p) < deve) return 'A bolsa não cobre a conta.'
    p.bolsa -= deve
    mundo.loja.caixa.tem += deve
    mundo.loja.caixa.entrou += deve
    mundo.loja.fiados = mundo.loja.fiados.filter((f) => f.quem !== quem)
    if (liga(mundo, 'amizade')) p.amizade = limitar(p.amizade + 3, 0, 100)
    diz('quitou')
    conta({ t: 'moedas', quem, saldo: deve })
  },
  dizerSenha({ mundo, p, a, diz, conta }) {
    if (!liga(mundo, 'balcao')) { diz('senhaErrada'); return undefined }
    const limpa = (s) => String(s).toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').trim()
    if (limpa(a.texto) !== limpa(mundo.loja.senha) || mundo.loja.senha.trim() === '') { diz('senhaErrada'); return undefined }
    p.sabeSenha = true
    diz('senha')
    conta({ t: 'balcao' })
  },
  entrarNaFila({ mundo, quem, diz }) {
    if (!mundo.fila.includes(quem)) mundo.fila.push(quem)
    if (liga(mundo, 'fila') && mundo.fila[0] !== quem) diz('espere')
  },
  passarAVez({ mundo, quem, diz }) {
    if (mundo.fila[0] !== quem) return 'Não é a sua vez.'
    mundo.fila.push(mundo.fila.shift())
    if (mundo.fila[0] !== quem) diz('suaVez', {}, 1, mundo.fila[0])
  },
  sair({ mundo, p, quem, diz }) {
    p.dentro = false
    p.bandeja = { leva: [], entrega: [] }
    p.negocio = null
    p.acordo = null
    p.olhando = null
    p.esperandoMestre = null
    mundo.fila = mundo.fila.filter((x) => x !== quem)
    diz('tchau')
  },
  entrar({ mundo, p, quem, conta, diz }) {
    p.dentro = true
    if (!mundo.fila.includes(quem)) mundo.fila.push(quem)
    conta({ t: 'entrou', quem })
    const deve = dividaDe(mundo, quem)
    if (liga(mundo, 'fiado') && deve > 0) diz('cobra', { p: deve })
    else if (vePorBaixo(mundo, quem) && !p.sabeSenha) diz('amigaBalcao')
    else mundo.falas.push({ de: 'ele', texto: escolher(sorteio(misturar(mundo.semente, mundo.vez, 'ola')), TIPOS[mundo.loja.tipo].ola), vez: mundo.vez })
  },
  disputar({ mundo, p, a, quem, diz, conta }) {
    if (!liga(mundo, 'disputa')) return 'Está na bandeja de outra pessoa.'
    if (mundo.leilao && mundo.leilao.fim === null) return 'Já há um lance aberto.'
    const m = mercadoria(mundo, a.m)
    const rival = m && comQuemEsta(mundo, quem, m)
    if (!rival) return 'Ninguém está com isso.'
    const outro = mundo.pessoas[rival]
    if (outro.negocio && outro.negocio.fim === null && outro.negocio.itens[a.m] !== undefined) { outro.negocio = null; outro.esperandoMestre = null }
    outro.acordo = null
    outro.bandeja.leva = outro.bandeja.leva.filter((l) => l.m !== a.m)
    const preco = Math.max(precoDaEtiqueta(mundo, quem, m), precoDaEtiqueta(mundo, rival, m))
    if (p.bolsa < preco) return 'A bolsa não cobre nem o primeiro lance.'
    mundo.leilao = { ...abrirLeilao({ tipo: 'disputa', m: a.m, nome: daMercadoria(m).nome, preco, vale: preco, vela: valorDe(mundo, 'disputa') * 1000, semente: misturar(mundo.semente, mundo.vez), agora: a.agora, compradores: 0, pessoas: [quem, rival] }) }
    diz('disputa')
    conta({ t: 'lote' })
  },
  lance({ mundo, p, a, quem, conta }) {
    const l = mundo.leilao
    if (!l || l.fim !== null) return 'Não há lote na mesa.'
    if (!l.pessoas.includes(quem)) return 'Você não está neste lance.'
    const nao = darLance(l, quem, p.nome, a.valor, a.agora, p.bolsa)
    if (nao) return nao
    conta({ t: 'lance', quem, nome: p.nome, valor: a.valor })
  },

  // ---- o tempo
  tempo({ mundo, a, diz, conta }) {
    const l = mundo.leilao
    if (!l || l.fim !== null) return
    for (const h of passarTempo(l, a.agora)) {
      if (h.t !== 'fim') { conta(h); continue }
      const m = mercadoria(mundo, l.m)
      if (h.fim === 'ninguem') { diz('leilaoNada'); conta({ t: 'apagou' }); continue }
      const dono = mundo.pessoas[h.quem]
      m.qtd -= 1
      if (dono) {
        dono.bolsa -= h.valor
        mundo.loja.caixa.tem += h.valor
        mundo.loja.caixa.entrou += h.valor
        guardar(dono, m, 1, mundo)
      } else mundo.loja.caixa.fora = (mundo.loja.caixa.fora ?? 0) + 1
      diz('leilaoVende', { p: h.valor })
      conta({ t: 'apagou' })
      if (dono) conta({ t: 'fechou', quem: h.quem, saldo: h.valor, levou: [{ m: m.id, item: m.item, n: 1 }], vendeu: [], leilao: true })
      else conta({ t: 'arrematou', nome: h.nome })
    }
  },
  passarDia({ mundo, diz, conta, r }) {
    mundo.dia++
    const { loja } = mundo
    if (liga(mundo, 'renova')) {
      for (const m of loja.estoque) {
        if (m.qtd === m.comum) continue
        const passo = Math.max(1, Math.round(m.comum * valorDe(mundo, 'renova') / 100))
        const reservadas = m.qtd - livres(mundo, m)
        const novo = m.qtd < m.comum ? Math.min(m.comum, m.qtd + passo) : Math.max(m.comum, reservadas, m.qtd - passo)
        loja.caixa.renovou = (loja.caixa.renovou ?? 0) + novo - m.qtd
        m.qtd = novo
      }
    }
    if (liga(mundo, 'novidade') && mundo.dia % 7 === 1) {
      const visiveis = loja.estoque.filter((m) => !m.escondida)
      for (const m of loja.estoque) m.novidade = false
      if (visiveis.length) escolher(r, visiveis).novidade = true
    }
    loja.recompra = []
    if (loja.caixa.tem < valorDe(mundo, 'cofre')) loja.caixa.tem = valorDe(mundo, 'cofre')
    loja.vendedor.humor = Math.round(loja.vendedor.humor + (58 - loja.vendedor.humor) * 0.5)
    for (const e of loja.encomendas) if (!e.chegou && mundo.dia >= e.chega) { e.chegou = true; loja.caixa.renovou = (loja.caixa.renovou ?? 0) + 1; diz('chegou', { i: daMercadoria(mercadoria(mundo, e.m)).nome }, 1, e.quem) }
    for (const f of loja.fiados) if (mundo.dia > f.vence && liga(mundo, 'amizade')) mundo.pessoas[f.quem].amizade = Math.max(0, mundo.pessoas[f.quem].amizade - 4)
    for (const p of Object.values(mundo.pessoas)) { p.acordo = null; if (p.negocio) { p.negocio = null; p.esperandoMestre = null } }
    conta({ t: 'dia', dia: mundo.dia })
  },

  // ---- o mestre
  configurar({ mundo, a }) {
    const e = mundo.escolhas[a.chave]
    if (!e) return 'Essa escolha não existe.'
    if (a.liga !== undefined) e.liga = a.liga
    if (a.valor !== undefined) e.valor = a.valor
    if (a.chave === 'cofre') mundo.loja.caixa.tem = Math.max(0, e.valor)
    // Desligar no meio não prende ninguém numa conversa ou num lance que já não existe.
    for (const p of Object.values(mundo.pessoas)) {
      if (!liga(mundo, 'pechincha')) { p.negocio = null; p.esperandoMestre = null }
      if (!liga(mundo, 'mestreResponde')) p.esperandoMestre = null
      if (!liga(mundo, 'vender')) { p.bandeja.entrega = []; if (p.acordo?.lado === 'venda') p.acordo = null }
      if (!liga(mundo, 'troca') && p.bandeja.leva.length) p.bandeja.entrega = []
      p.bandeja.leva = p.bandeja.leva.filter((l) => podeVer(mundo, Object.keys(mundo.pessoas).find((k) => mundo.pessoas[k] === p), mercadoria(mundo, l.m)))
    }
  },
  trocarEscolhas({ mundo, a }) {
    mundo.escolhas = structuredClone(a.escolhas)
    mundo.loja.caixa.tem = mundo.escolhas.cofre.valor
    for (const p of Object.values(mundo.pessoas)) { p.negocio = null; p.acordo = null; p.esperandoMestre = null; p.bandeja = { leva: [], entrega: [] } }
  },
  trocarTipo({ mundo, a, conta }) {
    devolverSinais(mundo, () => true)
    const { eventos, caixa } = mundo.loja
    mundo.loja = montarLoja(a.tipo, a.semente ?? mundo.semente)
    mundo.loja.eventos = eventos
    mundo.loja.caixa = caixa
    mundo.leilao = null
    mundo.falas = []
    for (const p of Object.values(mundo.pessoas)) Object.assign(p, { bandeja: { leva: [], entrega: [] }, negocio: null, acordo: null, olhando: null, viu: {}, barrado: {}, conversado: {}, sabeSenha: false, esperandoMestre: null })
    conta({ t: 'entrou', quem: null })
    mundo.falas.push({ de: 'ele', texto: escolher(sorteio(misturar(mundo.semente, mundo.vez, 'ola')), TIPOS[a.tipo].ola), vez: mundo.vez })
  },
  mudarLoja({ mundo, a }) { for (const k of ['nome', 'senha']) if (a[k] !== undefined) mundo.loja[k] = String(a[k]).slice(0, 40) },
  mudarVendedor({ mundo, a }) {
    const v = mundo.loja.vendedor
    if (a.nome !== undefined) v.nome = String(a.nome).slice(0, 30)
    if (a.jeito !== undefined) v.jeito = a.jeito
    if (a.humor !== undefined) { v.humor = limitar(Math.round(a.humor), 0, 100); for (const p of Object.values(mundo.pessoas)) if (p.negocio) p.negocio.humor = v.humor }
    if (a.aparencia !== undefined) v.aparencia = { ...v.aparencia, ...a.aparencia }
    if (a.sorteia) { const r = sorteio(misturar(mundo.semente, mundo.vez, 'cara')); v.aparencia = sortearAparencia(r, mundo.loja.tipo); v.nome = nomeDoVendedor(r, mundo.loja.tipo) }
  },
  mudarMercadoria({ mundo, a }) {
    const m = mercadoria(mundo, a.m)
    if (!m) return 'Essa mercadoria não existe.'
    if (a.preco !== undefined) m.preco = limitar(Math.round(a.preco) || 0, 0, 99999)
    if (a.qtd !== undefined) { const reservadas = m.qtd - livres(mundo, m); const novo = limitar(Math.round(a.qtd) || 0, reservadas, 99); mundo.loja.caixa.renovou = (mundo.loja.caixa.renovou ?? 0) + novo - m.qtd; m.qtd = novo; m.comum = Math.max(1, m.qtd) }
    if (a.nome !== undefined) m.nome = String(a.nome).slice(0, 40)
    if (a.escondida !== undefined) m.escondida = a.escondida
    if (a.novidade !== undefined) { for (const x of mundo.loja.estoque) x.novidade = false; m.novidade = a.novidade }
    for (const p of Object.values(mundo.pessoas)) if (p.acordo?.itens[a.m] !== undefined) p.acordo = null
  },
  juntarMercadoria({ mundo, a }) {
    if (!ITENS[a.item]) return 'Escolha uma mercadoria.'
    if (mundo.loja.estoque.length >= 30) return 'A loja guarda até 30 mercadorias.'
    const igual = mesmaMercadoria(mundo, a.item, a.nome)
    mundo.loja.caixa.renovou = (mundo.loja.caixa.renovou ?? 0) + 1
    if (igual) { igual.qtd++; igual.comum = Math.max(igual.comum, igual.qtd); return undefined }
    mundo.loja.estoque.push({ id: `m${mundo.loja.proximo++}`, item: a.item, ...(a.nome ? { nome: String(a.nome).slice(0, 40), texto: a.texto ?? 'Peça única desta loja.' } : {}), preco: limitar(Math.round(a.preco ?? ITENS[a.item].preco) || 0, 0, 99999), qtd: 1, comum: 1, escondida: false, novidade: false })
  },
  tirarMercadoria({ mundo, a }) {
    const m = mercadoria(mundo, a.m)
    if (!m) return 'Essa mercadoria não existe.'
    if (livres(mundo, m) < m.qtd) return 'Está com alguém ou na mesa.'
    mundo.loja.caixa.renovou = (mundo.loja.caixa.renovou ?? 0) - m.qtd
    mundo.loja.estoque = mundo.loja.estoque.filter((x) => x !== m)
    devolverSinais(mundo, (e) => e.m === a.m)
    mundo.loja.recompra = mundo.loja.recompra.filter((e) => e.m !== a.m)
    // O lote já batido ainda aparece na tela: some junto com a mercadoria dele.
    if (mundo.leilao?.m === a.m) mundo.leilao = null
  },
  mudarEvento({ mundo, a }) {
    const e = mundo.loja.eventos.find((x) => x.id === a.id)
    if (!e) return 'Essa notícia não existe.'
    for (const k of ['ligado', 'pct', 'nome', 'categoria']) if (a[k] !== undefined) e[k] = a[k]
    if (a.ligado) mundo.escolhas.eventos.liga = true
  },
  mudarPessoa({ mundo, a }) {
    const p = mundo.pessoas[a.quem]
    if (a.amizade !== undefined) p.amizade = limitar(Math.round(a.amizade), 0, 100)
    if (a.bolsa !== undefined) { const novo = limitar(Math.round(a.bolsa) || 0, p.bolsa - emMaos(mundo, p), 999999); mundo.loja.caixa.dado = (mundo.loja.caixa.dado ?? 0) + novo - p.bolsa; p.bolsa = novo }
    if (a.labia !== undefined) p.labia = limitar(Math.round(a.labia), -5, 15)
    if (a.libera) { p.barrado = {}; p.conversado = {} }
  },
  chamar({ mundo, a, diz }) {
    mundo.fila = [a.quem, ...mundo.fila.filter((x) => x !== a.quem)]
    diz('suaVez', {}, 1, a.quem)
  },
  falar({ mundo, a }) {
    const texto = String(a.texto).trim().slice(0, 120)
    if (texto === '') return 'Escreva a fala.'
    mundo.falas.push({ de: 'ele', texto, vez: mundo.vez, cara: a.cara })
  },
  /** A resposta do mestre no lugar dele: aceita, recusa ou dá outro valor. Vale também no meio da conversa automática. */
  responderPor({ mundo, a, diz }) {
    const p = mundo.pessoas[a.quem]
    const n = p?.negocio
    if (!n || n.fim !== null) return 'Não há conversa aberta.'
    const oferta = p.esperandoMestre?.valor ?? n.oferta
    if (p.esperandoMestre) { n.marcas.push({ de: 'ela', valor: p.esperandoMestre.valor }); n.oferta = p.esperandoMestre.valor; n.rodada++ }
    p.esperandoMestre = null
    if (a.como === 'aceita') {
      if (oferta === null) return 'Ela ainda não ofereceu nada.'
      n.fim = 'aceito'; n.valor = oferta
      responder(mundo, p, a.quem, 'aceita', diz)
    } else if (a.como === 'recusa') {
      n.fim = 'perdeu'
      responder(mundo, p, a.quem, 'perdeu', diz)
    } else {
      const valor = Math.round(a.valor)
      if (!Number.isInteger(valor) || valor < (n.etiqueta > 0 ? 1 : 0)) return 'Diga um valor em moedas inteiras.'
      n.pedido = n.lado === 'compra' ? Math.min(valor, n.etiqueta) : Math.max(0, Math.min(valor, n.limite))
      n.segredo = n.lado === 'compra' ? Math.min(n.segredo, n.pedido) : Math.max(n.segredo, n.pedido)
      n.marcas.push({ de: 'ele', valor: n.pedido })
      responder(mundo, p, a.quem, a.ultima ? 'ultima' : 'contra', diz)
      if (a.ultima) n.ultima = true
    }
  },
  abrirLote({ mundo, a, diz, conta }) {
    if (mundo.leilao && mundo.leilao.fim === null) return 'Já há um lote na mesa.'
    const m = mercadoria(mundo, a.m)
    if (!m || livres(mundo, m) < 1) return 'Esse lote já saiu.'
    const quem = Object.keys(mundo.pessoas).filter((k) => mundo.pessoas[k].dentro)
    const inicial = Math.max(1, Math.round(m.preco * 0.5))
    mundo.leilao = abrirLeilao({ tipo: 'leilao', m: m.id, nome: daMercadoria(m).nome, preco: inicial, vale: m.preco, vela: valorDe(mundo, 'disputa') * 1000, semente: misturar(mundo.semente, mundo.vez), agora: a.agora, compradores: 3, pessoas: quem })
    diz('leilaoAbre', { i: daMercadoria(m).nome, p: inicial })
    conta({ t: 'lote' })
  },
  guardarLote({ mundo }) { mundo.leilao = null },
}

/** A encomenda que some com a mercadoria ou com a loja devolve o sinal: dinheiro dela nunca evapora. */
function devolverSinais(mundo, qual) {
  for (const e of mundo.loja.encomendas.filter(qual)) {
    mundo.pessoas[e.quem].bolsa += e.pago
    mundo.loja.caixa.saiu += e.pago
    if (e.chegou) mundo.loja.caixa.renovou = (mundo.loja.caixa.renovou ?? 0) - 1
  }
  mundo.loja.encomendas = mundo.loja.encomendas.filter((e) => !qual(e))
}

/** Ele responde: a fala, o fim da conversa e o que ela combinou. */
function responder(mundo, p, quem, sentiu, diz) {
  const n = p.negocio
  const qual = sentiu === 'contra' && n.lado === 'venda' ? 'sobe' : sentiu
  diz(qual, { p: n.fim === 'aceito' ? n.valor : n.pedido }, sentiu)
  mundo.loja.vendedor.humor = Math.round(mundo.loja.vendedor.humor * 0.6 + n.humor * 0.4)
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

/** A coisa entra na mochila, junto da igual. */
function guardar(p, m, n, mundo) {
  const igual = p.mochila.find((x) => x.item === m.item && (x.nome ?? '') === (m.nome ?? '') && !x.usa)
  if (igual) igual.qtd += n
  else p.mochila.push({ id: `c${mundo.vez}-${m.id}`, item: m.item, qtd: n, ...(m.nome ? { nome: m.nome, preco: m.preco } : {}) })
}
/** A coisa vendida volta à prateleira, na mercadoria igual ou numa nova. */
function receber(mundo, coisa, n) {
  const igual = mesmaMercadoria(mundo, coisa.item, coisa.nome)
  if (igual) { igual.qtd += n; return igual }
  const m = { id: `m${mundo.loja.proximo++}`, item: coisa.item, ...(coisa.nome ? { nome: coisa.nome } : {}), preco: coisa.preco ?? ITENS[coisa.item].preco, qtd: n, comum: 1, escondida: false, novidade: false, deFora: true }
  mundo.loja.estoque.push(m)
  return m
}

/** O que vale para quem está fora da loja: entrar, e o que o mestre muda nela. */
const DE_FORA = new Set(['entrar', 'mudarPessoa'])

/** O que só ela faz passa por `quem`; o resto é do mestre ou do tempo. */
export function agir(antes, acao) {
  const faz = ACOES[acao.t]
  if (!faz) throw new Error(`ação desconhecida: ${acao.t}`)
  const mundo = structuredClone(antes)
  mundo.vez++
  const r = sorteio(misturar(mundo.semente, mundo.vez, acao.t))
  const eventos = []
  const p = acao.quem ? mundo.pessoas[acao.quem] : undefined
  const conta = (e) => eventos.push(e)
  /** `chanceDeFalar`: comentário solto não sai toda vez. Fala de verdade sai sempre. */
  const diz = (qual, dados = {}, sentido, para = acao.quem) => {
    if (typeof sentido === 'number' && sentido < 1 && r() > sentido) return
    const texto = fala(r, mundo.loja.vendedor.jeito, qual, dados)
    if (texto === '') return
    mundo.falas.push({ de: 'ele', texto, para, qual, vez: mundo.vez })
    eventos.push({ t: 'fala', qual, texto, para })
  }
  // Quem já saiu não mexe em nada: a bandeja dela não conta mais, e o que pusesse nela seria vendido duas vezes.
  const fora = p && !p.dentro && !DE_FORA.has(acao.t)
  const nao = fora ? `${p.nome} não está na loja.` : faz({ mundo, p, a: acao, r, quem: acao.quem, diz, conta })
  if (mundo.falas.length > FALAS_GUARDADAS) mundo.falas = mundo.falas.slice(-FALAS_GUARDADAS)
  if (typeof nao === 'string') {
    // A recusa não muda nada, mas a fala dele ("falta moeda aí") ainda se ouve.
    const falou = eventos.filter((e) => e.t === 'fala')
    return { mundo: falou.length ? { ...antes, vez: mundo.vez, falas: mundo.falas } : antes, eventos: falou, erro: nao }
  }
  return { mundo, eventos, erro: null }
}
