// O QUE ELA FAZ NA LOJA, e o que o tempo faz. Cada ação recebe o rascunho do mundo, muda nele e devolve um texto quando não vale.
import { CORTE_MAX, corteDaLoja, precoDaEtiqueta, pagaPorUma, totalDaCompra, totalDaVenda } from './precos.js'
import { abrirPechincha, aceitarPedido, dizer, largar, oferecer, porPericia } from './pechincha.js'
import { abrirLeilao, darLance, passarTempo } from './leilao.js'
import { escolher, inteiro, limitar, misturar } from './sorteio.js'
import { HUMOR_DE_SEMPRE, atendida, comQuemEsta, contaDe, dividaDe, emMaos, guardar, liga, livres, mercadoria, naBandeja, podeVer, receber, responder, valorDe, vePorBaixo } from './perguntas.js'

const BANDEJA_MAX = 8

export const DELA = {
  // ---- ela
  olhar({ mundo, p, a, diz }) {
    const antes = p.olhando
    p.olhando = a.m ? { m: a.m } : a.v ? { v: a.v } : null
    if (a.perto && a.m) {
      p.viu[a.m] = true
      if (antes?.m !== a.m || !antes) diz('olhar', { i: mercadoria(mundo, a.m).coisa.nome }, 0.6)
    }
  },
  porNaBandeja({ mundo, a, p, quem }) {
    if (mundo.loja.noLance) return 'Aqui a venda é no lance.'
    const m = mercadoria(mundo, a.m)
    if (!m || !podeVer(mundo, quem, m)) return 'Isso não está à venda.'
    if (p.barrado[a.m] === mundo.dia) return 'Hoje isso não está à venda para você.'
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
    if (mundo.loja.noLance) return 'Aqui a venda é no lance.'
    if (!liga(mundo, 'vender')) return 'Esta loja não compra.'
    const v = p.mochila.find((x) => x.id === a.v)
    if (!v) return 'Isso não está na mochila.'
    if (v.usa) return 'Tire do corpo antes de vender.'
    if (!liga(mundo, 'troca') && p.bandeja.leva.length > 0) return 'Esvazie a bandeja para vender. Trocar está desligado.'
    if (p.bandeja.leva.length + p.bandeja.entrega.length >= BANDEJA_MAX && !p.bandeja.entrega.some((e) => e.v === a.v)) return 'A bandeja está cheia.'
    const linha = p.bandeja.entrega.find((e) => e.v === a.v)
    const n = (linha?.n ?? 0) + 1
    if (n > v.qtd) return 'Não há mais disso na mochila.'
    if (pagaPorUma(mundo, v, n).paga === 0) { diz('naoQuero', { i: v.coisa.nome }); return 'A loja não compra esse tipo de coisa.' }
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
    if (linhas.length === 0) return comprando || p.bandeja.entrega.length ? 'Hoje já se pechinchou por isso.' : 'Ponha algo na bandeja primeiro.'
    let etiqueta = 0
    let segredo = 0
    if (comprando) {
      for (const { m, n } of linhas) etiqueta += totalDaCompra(mundo, quem, mercadoria(mundo, m), n)
      segredo = Math.max(etiqueta === 0 ? 0 : 1, Math.ceil(etiqueta * (1 - corteDaLoja(mundo, quem))))
    } else {
      for (const { v, n } of linhas) {
        const t = totalDaVenda(mundo, p.mochila.find((x) => x.id === v), n)
        etiqueta += t.paga
        segredo += t.teto
      }
    }
    if (etiqueta < 4) return 'Por tão pouco, não vale a conversa.'
    const comDefeito = comprando ? linhas.find((l) => p.viu[l.m] && mercadoria(mundo, l.m).coisa.defeito) : undefined
    const vela = liga(mundo, 'paciencia') ? valorDe(mundo, 'paciencia') : null
    p.negocio = {
      ...abrirPechincha({ lado: comprando ? 'compra' : 'venda', etiqueta, segredo, jeito: mundo.loja.jeito, humor: limitar(mundo.loja.humor + (liga(mundo, 'amizade') ? p.amizade * 0.2 : 0), 0, 100), vela, quantas: linhas.reduce((s, l) => s + l.n, 0), defeito: comDefeito ? comDefeito.m : null }),
      limite: comprando ? Math.max(etiqueta === 0 ? 0 : 1, Math.ceil(etiqueta * (1 - CORTE_MAX))) : segredo,
      itens: Object.fromEntries(linhas.map((l) => [comprando ? l.m : l.v, l.n])),
    }
  },
  oferecer({ mundo, p, a, r, diz, quem }) {
    const n = p.negocio
    if (!n || n.fim !== null) return 'Não há conversa aberta.'
    if (!Number.isInteger(a.valor) || a.valor < 0) return 'Ofereça moedas inteiras.'
    if (p.esperandoMestre) return 'A loja ainda está pensando.'
    if (n.lado === 'compra' && a.valor > emMaos(mundo, p)) return 'A bolsa não cobre essa oferta.'
    if (liga(mundo, 'mestreResponde') && !a.mestre) {
      // A sugestão sai da mesma conta, numa cópia: o mestre vê o que a loja responderia e decide.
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
    if (p.esperandoMestre) return 'A loja ainda está pensando.'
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
      if (dividaDe(mundo, quem) + c.saldo > valorDe(mundo, 'fiado') || (liga(mundo, 'amizade') && p.amizade < 20)) { diz('fiadoNao'); return 'Essa conta a loja não pendura.' }
      mundo.loja.fiados.push({ quem, valor: c.saldo, dia: mundo.dia, vence: mundo.dia + 7 })
    } else {
      if (c.saldo > emMaos(mundo, p)) { diz('semBolsa'); return 'A bolsa não cobre a conta.' }
      if (c.saldo < 0 && liga(mundo, 'cofre') && -c.saldo > mundo.loja.caixa.tem) { diz('semCaixa'); return 'O caixa da loja não alcança.' }
      p.bolsa -= c.saldo
      mundo.loja.caixa.tem = Math.max(0, mundo.loja.caixa.tem + c.saldo)
      if (c.saldo >= 0) mundo.loja.caixa.entrou += c.saldo
      else mundo.loja.caixa.saiu -= c.saldo
    }
    const levou = p.bandeja.leva.map(({ m: id, n }) => { const m = mercadoria(mundo, id); m.qtd -= n; guardar(p, m, n, mundo); return { m: id, coisa: m.coisa, n } })
    // O que cada coisa rendeu, para pegar de volta pelo mesmo valor: a soma das partes é o que a loja pagou, moeda por moeda.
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
      return { v, coisa: coisa.coisa, n }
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
    conta({ t: 'fechou', quem, saldo: x.valor, levou: [{ m: m.id, coisa: m.coisa, n: x.n }], vendeu: [] })
  },
  encomendar({ mundo, p, a, quem, diz, conta }) {
    if (!liga(mundo, 'encomenda')) return 'Esta loja não aceita encomenda.'
    const m = mercadoria(mundo, a.m)
    if (!m || !podeVer(mundo, quem, m)) return 'Isso não está à venda.'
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
    conta({ t: 'fechou', quem, saldo: e.resta, levou: [{ m: m.id, coisa: m.coisa, n: 1 }], vendeu: [] })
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
    else if (liga(mundo, 'fila') && mundo.fila[0] !== quem) diz('espere')
    else if (vePorBaixo(mundo, quem) && !p.sabeSenha) diz('amigaBalcao')
    else diz('ola')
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
    mundo.leilao = { ...abrirLeilao({ tipo: 'disputa', m: a.m, nome: m.coisa.nome, preco, vale: preco, vela: valorDe(mundo, 'disputa') * 1000, semente: misturar(mundo.semente, mundo.vez), agora: a.agora, compradores: 0, pessoas: [quem, rival] }) }
    diz('disputa')
    conta({ t: 'mesa' })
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
      if (dono) conta({ t: 'fechou', quem: h.quem, saldo: h.valor, levou: [{ m: m.id, coisa: m.coisa, n: 1 }], vendeu: [], leilao: true })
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
    loja.humor = Math.round(loja.humor + (HUMOR_DE_SEMPRE - loja.humor) * 0.5)
    for (const e of loja.encomendas) if (!e.chegou && mundo.dia >= e.chega) { e.chegou = true; loja.caixa.renovou = (loja.caixa.renovou ?? 0) + 1; diz('chegou', { i: mercadoria(mundo, e.m).coisa.nome }, 1, e.quem) }
    for (const f of loja.fiados) if (mundo.dia > f.vence && liga(mundo, 'amizade')) mundo.pessoas[f.quem].amizade = Math.max(0, mundo.pessoas[f.quem].amizade - 4)
    for (const p of Object.values(mundo.pessoas)) { p.acordo = null; if (p.negocio) { p.negocio = null; p.esperandoMestre = null } }
    conta({ t: 'dia', dia: mundo.dia })
  },
}
