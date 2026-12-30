// O QUE CADA PESSOA RECEBE DA LOJA. É uma lista do que VAI, campo por campo: o que o mestre guarda (até onde a loja desce, o humor exato, o
// jeito, a senha, o que está debaixo do balcão, o limite dos outros compradores) não tem por onde sair. A tela dela só lê isto.
import { degrauDaAmizade } from './jeitos.js'
import { precoDaEtiqueta, pagaPorUma, totalDaCompra, totalDaVenda } from './precos.js'
import { atendida, comQuemEsta, contaDe, dividaDe, liga, livres, mercadoria, naBandeja, podeVer } from './perguntas.js'
import { proximoLance } from './leilao.js'
import { animoDe } from './pechincha.js'

/** Acima disto ela lê "vários": a conta exata do estoque é da loja. */
const CONTA_ATE = 5

/** A coisa parecida que ela já usa, e a diferença número a número. */
function compararCom(p, coisa) {
  if (!coisa.grupo) return null
  const dela = p.mochila.find((x) => x.usa && x.coisa.grupo === coisa.grupo)?.coisa ?? null
  return { com: dela?.nome ?? null, linhas: Object.entries(coisa.numeros).map(([nome, valor]) => ({ nome, valor, antes: dela?.numeros[nome] ?? 0 })) }
}

const daCoisa = ({ nome, texto, serve, tipo, imagem }) => ({ nome, texto: texto ?? '', serve: serve ?? '', tipo, imagem })

export function recorteDe(mundo, quem) {
  const p = mundo.pessoas[quem]
  const { loja } = mundo
  const leilao = loja.noLance
  const n = p.negocio
  const vitrine = loja.estoque.filter((m) => podeVer(mundo, quem, m)).map((m) => {
    const resta = livres(mundo, m)
    const com = resta < 1 ? comQuemEsta(mundo, quem, m) : null
    return {
      id: m.id, ...daCoisa(m.coisa), expor: m.expor, destaque: m.destaque, prateleira: m.prateleira, preco: precoDaEtiqueta(mundo, quem, m), resta: Math.min(resta, CONTA_ATE + 1), acabou: resta < 1 && naBandeja(p, m.id) === 0,
      com: com === null ? null : mundo.pessoas[com].nome, novidade: liga(mundo, 'novidade') && m.novidade, doBalcao: m.escondida,
      barrado: p.barrado[m.id] === mundo.dia, conversado: p.conversado[m.id] === mundo.dia, minha: naBandeja(p, m.id),
      defeito: p.viu[m.id] ? (m.coisa.defeito || null) : null, vista: !!p.viu[m.id], compara: compararCom(p, m.coisa),
      encomendada: loja.encomendas.some((e) => e.quem === quem && e.m === m.id),
    }
  })
  const mochila = p.mochila.map((v) => {
    const entregue = p.bandeja.entrega.find((e) => e.v === v.id)?.n ?? 0
    return { id: v.id, ...daCoisa(v.coisa), qtd: v.qtd, usa: !!v.usa, entregue, paga: leilao || v.usa ? 0 : pagaPorUma(mundo, v, entregue + 1).paga }
  })
  const bandeja = {
    leva: p.bandeja.leva.map((l) => { const m = mercadoria(mundo, l.m); return { m: l.m, ...daCoisa(m.coisa), n: l.n, preco: totalDaCompra(mundo, quem, m, l.n), combinada: p.acordo?.lado === 'compra' && p.acordo.itens[l.m] !== undefined } }),
    entrega: p.bandeja.entrega.map((e) => { const v = p.mochila.find((x) => x.id === e.v); return { v: e.v, ...daCoisa(v.coisa), n: e.n, paga: totalDaVenda(mundo, v, e.n).paga, combinada: p.acordo?.lado === 'venda' && p.acordo.itens[e.v] !== undefined } }),
  }
  // A disputa de outras pessoas por algo que ela não vê não chega: contaria o que está debaixo do balcão.
  const naMesa = mundo.leilao
  const l = naMesa && (naMesa.tipo === 'leilao' || naMesa.pessoas.includes(quem) || podeVer(mundo, quem, mercadoria(mundo, naMesa.m))) ? naMesa : null
  // Prateleira em que tudo está escondido não aparece: o nome dela já contaria o que há embaixo do balcão.
  const comCoisa = new Set(vitrine.map((m) => m.prateleira))
  return {
    quem, dia: mundo.dia, aberta: p.dentro,
    loja: { nome: loja.nome, cenario: loja.cenario, fundo: loja.fundo, dono: { nome: loja.quem.nome, imagem: loja.quem.imagem }, porPagina: loja.porPagina, prateleiras: loja.prateleiras.filter((s) => comCoisa.has(s.id)).map((s) => ({ id: s.id, nome: s.nome })), animo: animoDe(n && n.fim === null ? n.humor : loja.humor) },
    vitrine, mochila, bandeja, conta: contaDe(mundo, quem),
    eu: { nome: p.nome, bolsa: p.bolsa, labia: p.labia, amizade: liga(mundo, 'amizade') ? degrauDaAmizade(p.amizade) : null, deve: dividaDe(mundo, quem) },
    acordo: p.acordo ? { lado: p.acordo.lado, valor: p.acordo.valor } : null,
    negocio: n === null ? null : {
      lado: n.lado, etiqueta: n.etiqueta, pedido: n.pedido, oferta: p.esperandoMestre?.valor ?? n.oferta, paciencia: n.paciencia, pacienciaMax: n.pacienciaMax, marcas: n.marcas.map(({ de, valor }) => ({ de, valor })),
      ultima: n.ultima, fim: n.fim, valor: n.valor, rodada: n.rodada, usou: { ...n.usou }, quantas: n.quantas, pensando: p.esperandoMestre !== null, defeito: n.defeito === null ? null : mercadoria(mundo, n.defeito).coisa.defeito,
      coisas: Object.keys(n.itens).map((id) => (n.lado === 'compra' ? mercadoria(mundo, id) : p.mochila.find((x) => x.id === id))?.coisa).filter(Boolean).map(({ nome, tipo, imagem }) => ({ nome, tipo, imagem })),
    },
    fila: liga(mundo, 'fila') ? { atendida: mundo.pessoas[mundo.fila[0]]?.nome ?? null, minhaVez: atendida(mundo, quem), lugar: mundo.fila.indexOf(quem) } : null,
    gente: Object.entries(mundo.pessoas).filter(([k, x]) => k !== quem && x.dentro).map(([k, x]) => ({ id: k, nome: x.nome, leva: x.bandeja.leva.map((y) => y.m).filter((id) => podeVer(mundo, quem, mercadoria(mundo, id))) })),
    bilhetes: mundo.bilhetes.filter((f) => f.para === undefined || f.para === quem).map(({ texto, vez }) => ({ texto, vez })),
    noticias: liga(mundo, 'eventos') ? loja.eventos.filter((e) => e.ligado).map((e) => ({ nome: e.nome, categoria: e.categoria, sobe: e.pct > 0 })) : [],
    encomendas: loja.encomendas.filter((e) => e.quem === quem).map((e) => ({ m: e.m, ...daCoisa(mercadoria(mundo, e.m).coisa), resta: e.resta, faltam: Math.max(0, e.chega - mundo.dia), chegou: e.chegou })),
    recompra: liga(mundo, 'recompra') ? loja.recompra.filter((x) => x.quem === quem && x.dia === mundo.dia).map((x) => ({ id: x.id, ...daCoisa(mercadoria(mundo, x.m).coisa), n: x.n, valor: x.valor })) : [],
    leilao: l === null ? null : {
      tipo: l.tipo, m: l.m, ...daCoisa(mercadoria(mundo, l.m).coisa), nome: l.nome, preco: l.preco, dono: l.donoNome, meu: l.dono === quem, posso: l.pessoas.includes(quem), minimo: l.dono === null ? l.preco : proximoLance(l.preco),
      acende: l.acende, apaga: l.apaga, vela: l.vela, fim: l.fim, historico: l.historico.slice(-6).map(({ nome, valor }) => ({ nome, valor })), compradores: l.compradores.map((c) => ({ id: c.id, nome: c.nome, fora: c.desistiu })),
    },
    // O que a tela mostra: botão de coisa desligada não aparece.
    tem: {
      cena: liga(mundo, 'cena'), pechincha: !leilao && liga(mundo, 'pechincha'), conversa: liga(mundo, 'conversa'), balanca: liga(mundo, 'balanca'), pericia: liga(mundo, 'pericia'), vender: !leilao && liga(mundo, 'vender'), troca: liga(mundo, 'troca'),
      recompra: liga(mundo, 'recompra'), encomenda: !leilao && liga(mundo, 'encomenda'), fiado: !leilao && liga(mundo, 'fiado'), senha: liga(mundo, 'balcao'), disputa: liga(mundo, 'disputa'), leilao,
    },
  }
}
