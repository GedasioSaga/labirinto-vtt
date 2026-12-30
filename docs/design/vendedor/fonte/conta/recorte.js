// O QUE CADA PESSOA RECEBE DA LOJA. É uma lista do que VAI, campo por campo: o que o mestre guarda (até onde ele desce, o humor exato, o
// jeito, a senha, o que está debaixo do balcão, o limite dos outros compradores) não tem por onde sair. A tela dela só lê isto.
import { ITENS } from './catalogo.js'
import { TIPOS, degrauDaAmizade } from './tipos.js'
import { daMercadoria, precoDaEtiqueta, pagaPorUma, totalDaCompra, totalDaVenda } from './precos.js'
import { atendida, comQuemEsta, contaDe, dividaDe, liga, livres, mercadoria, naBandeja, podeVer } from './loja.js'
import { proximoLance } from './leilao.js'
import { caraDele } from './pechincha.js'

/** Acima disto ela lê "vários": a conta exata do estoque é dele. */
const CONTA_ATE = 5

/** A coisa parecida que ela já usa, e a diferença número a número. */
function compararCom(mundo, p, item) {
  const alvo = ITENS[item]
  if (!alvo.grupo) return null
  const usa = p.mochila.find((x) => x.usa && ITENS[x.item].grupo === alvo.grupo)
  const dela = usa ? ITENS[usa.item] : null
  return { com: dela?.nome ?? null, linhas: Object.entries(alvo.numeros).map(([nome, valor]) => ({ nome, valor, antes: dela?.numeros[nome] ?? 0 })) }
}

const doItem = (c) => ({ item: c.item, nome: daMercadoria(c).nome, texto: daMercadoria(c).texto, serve: ITENS[c.item].serve, tipo: ITENS[c.item].tipo })

export function recorteDe(mundo, quem) {
  const p = mundo.pessoas[quem]
  const { loja } = mundo
  const leilao = loja.tipo === 'leilao'
  const n = p.negocio
  const prateleira = loja.estoque.filter((m) => podeVer(mundo, quem, m)).map((m) => {
    const resta = livres(mundo, m)
    const com = resta < 1 ? comQuemEsta(mundo, quem, m) : null
    return {
      id: m.id, ...doItem(m), preco: precoDaEtiqueta(mundo, quem, m), resta: Math.min(resta, CONTA_ATE + 1), ultimo: m.qtd === 1, acabou: resta < 1 && naBandeja(p, m.id) === 0,
      com: com === null ? null : mundo.pessoas[com].nome, novidade: liga(mundo, 'novidade') && m.novidade, doBalcao: m.escondida,
      barrado: p.barrado[m.id] === mundo.dia, conversado: p.conversado[m.id] === mundo.dia, minha: naBandeja(p, m.id),
      defeito: p.viu[m.id] ? (ITENS[m.item].defeito ?? null) : null, vista: !!p.viu[m.id], compara: compararCom(mundo, p, m.item),
      encomendada: loja.encomendas.some((e) => e.quem === quem && e.m === m.id),
    }
  })
  const mochila = p.mochila.map((v) => {
    const entregue = p.bandeja.entrega.find((e) => e.v === v.id)?.n ?? 0
    return { id: v.id, ...doItem(v), qtd: v.qtd, usa: !!v.usa, entregue, paga: leilao || v.usa ? 0 : pagaPorUma(mundo, v, entregue + 1).paga }
  })
  const bandeja = {
    leva: p.bandeja.leva.map((l) => { const m = mercadoria(mundo, l.m); return { m: l.m, item: m.item, nome: daMercadoria(m).nome, n: l.n, preco: totalDaCompra(mundo, quem, m, l.n), combinada: p.acordo?.lado === 'compra' && p.acordo.itens[l.m] !== undefined } }),
    entrega: p.bandeja.entrega.map((e) => { const v = p.mochila.find((x) => x.id === e.v); return { v: e.v, item: v.item, nome: daMercadoria(v).nome, n: e.n, paga: totalDaVenda(mundo, v, e.n).paga, combinada: p.acordo?.lado === 'venda' && p.acordo.itens[e.v] !== undefined } }),
  }
  // A disputa de outras pessoas por algo que ela não vê não chega: contaria o que está debaixo do balcão.
  const naMesa = mundo.leilao
  const l = naMesa && (naMesa.tipo === 'leilao' || naMesa.pessoas.includes(quem) || podeVer(mundo, quem, mercadoria(mundo, naMesa.m))) ? naMesa : null
  return {
    quem, dia: mundo.dia, aberta: p.dentro,
    loja: { nome: loja.nome, tipo: loja.tipo, oficio: TIPOS[loja.tipo].nome, vendedor: { nome: loja.vendedor.nome, aparencia: loja.vendedor.aparencia, cara: caraDele(n && n.fim === null ? n.humor : loja.vendedor.humor, loja.vendedor.jeito) } },
    prateleira, mochila, bandeja, conta: contaDe(mundo, quem),
    eu: { nome: p.nome, bolsa: p.bolsa, labia: p.labia, amizade: liga(mundo, 'amizade') ? degrauDaAmizade(p.amizade) : null, deve: dividaDe(mundo, quem) },
    acordo: p.acordo ? { lado: p.acordo.lado, valor: p.acordo.valor } : null,
    negocio: n === null ? null : {
      lado: n.lado, etiqueta: n.etiqueta, pedido: n.pedido, oferta: p.esperandoMestre?.valor ?? n.oferta, paciencia: n.paciencia, pacienciaMax: n.pacienciaMax, marcas: n.marcas.map(({ de, valor }) => ({ de, valor })),
      ultima: n.ultima, fim: n.fim, valor: n.valor, rodada: n.rodada, usou: { ...n.usou }, quantas: n.quantas, pensando: p.esperandoMestre !== null, defeito: n.defeito === null ? null : ITENS[mercadoria(mundo, n.defeito).item].defeito,
    },
    fila: liga(mundo, 'fila') ? { atendida: mundo.pessoas[mundo.fila[0]]?.nome ?? null, minhaVez: atendida(mundo, quem), lugar: mundo.fila.indexOf(quem) } : null,
    gente: Object.entries(mundo.pessoas).filter(([k, x]) => k !== quem && x.dentro).map(([k, x]) => ({ id: k, nome: x.nome, leva: x.bandeja.leva.map((y) => y.m).filter((id) => podeVer(mundo, quem, mercadoria(mundo, id))) })),
    falas: mundo.falas.filter((f) => f.para === undefined || f.para === quem).map(({ texto, vez, cara }) => ({ texto, vez, cara })),
    noticias: liga(mundo, 'eventos') ? loja.eventos.filter((e) => e.ligado).map((e) => ({ nome: e.nome, categoria: e.categoria, sobe: e.pct > 0 })) : [],
    encomendas: loja.encomendas.filter((e) => e.quem === quem).map((e) => ({ m: e.m, item: mercadoria(mundo, e.m).item, nome: daMercadoria(mercadoria(mundo, e.m)).nome, resta: e.resta, faltam: Math.max(0, e.chega - mundo.dia), chegou: e.chegou })),
    recompra: liga(mundo, 'recompra') ? loja.recompra.filter((x) => x.quem === quem && x.dia === mundo.dia).map((x) => ({ id: x.id, item: mercadoria(mundo, x.m).item, nome: daMercadoria(mercadoria(mundo, x.m)).nome, n: x.n, valor: x.valor })) : [],
    leilao: l === null ? null : {
      tipo: l.tipo, m: l.m, item: mercadoria(mundo, l.m).item, nome: l.nome, preco: l.preco, dono: l.donoNome, meu: l.dono === quem, posso: l.pessoas.includes(quem), minimo: l.dono === null ? l.preco : proximoLance(l.preco),
      acende: l.acende, apaga: l.apaga, vela: l.vela, fim: l.fim, historico: l.historico.slice(-6).map(({ nome, valor }) => ({ nome, valor })), compradores: l.compradores.map((c) => ({ id: c.id, nome: c.nome, fora: c.desistiu })),
    },
    // O que a tela mostra: botão de coisa desligada não aparece.
    tem: {
      cena: liga(mundo, 'cena'), pechincha: !leilao && liga(mundo, 'pechincha'), conversa: liga(mundo, 'conversa'), lerCara: liga(mundo, 'lerCara'), pericia: liga(mundo, 'pericia'), vender: !leilao && liga(mundo, 'vender'), troca: liga(mundo, 'troca'),
      recompra: liga(mundo, 'recompra'), encomenda: !leilao && liga(mundo, 'encomenda'), fiado: !leilao && liga(mundo, 'fiado'), senha: liga(mundo, 'balcao'), disputa: liga(mundo, 'disputa'), leilao,
    },
  }
}
