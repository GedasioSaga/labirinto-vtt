// O QUE O MESTRE FAZ: enche e arruma a vitrine, escolhe o lugar, mexe nas regras e responde quando quer.
import { coisaDe } from './catalogo.js'
import { CENARIOS } from './cenarios.js'
import { abrirLeilao } from './leilao.js'
import { mesmaCoisa } from './precos.js'
import { escolher, limitar, misturar } from './sorteio.js'
import { anotar, emMaos, liga, livres, mercadoria, novaMercadoria, podeVer, responder, valorDe } from './perguntas.js'
import { lojaVazia } from './loja.js'

/** Dez páginas cheias. Passou disso, ninguém mais acha nada. */
const VITRINE_MAX = 240
const PRATELEIRAS_MAX = 12
const PRECO_MAX = 99999
const MODELOS_MAX = 20
const emMoeda = (x) => limitar(Math.round(x) || 0, 0, PRECO_MAX)
const curto = (x, n) => String(x).trim().slice(0, n)
/** O que um modelo guarda: o lugar e as coisas. Caixa, dívidas e encomendas são de cada loja, e não vão junto. */
const DO_MODELO = ['cenario', 'fundo', 'nome', 'quem', 'jeito', 'noLance', 'porPagina', 'prateleiras', 'estoque', 'proximo']

/** A encomenda que some com a mercadoria ou com a loja devolve o sinal: dinheiro dela nunca evapora. */
function devolverSinais(mundo, qual) {
  for (const e of mundo.loja.encomendas.filter(qual)) {
    mundo.pessoas[e.quem].bolsa += e.pago
    mundo.loja.caixa.saiu += e.pago
    if (e.chegou) anotar(mundo, -1)
  }
  mundo.loja.encomendas = mundo.loja.encomendas.filter((e) => !qual(e))
}
/** As pessoas largam o que tinham na mão: a loja debaixo delas mudou. */
function soltarTudo(mundo) {
  mundo.leilao = null
  mundo.bilhetes = []
  for (const p of Object.values(mundo.pessoas)) Object.assign(p, { bandeja: { leva: [], entrega: [] }, negocio: null, acordo: null, olhando: null, viu: {}, barrado: {}, conversado: {}, sabeSenha: false, esperandoMestre: null })
}
/** Tira da loja o que não está com ninguém. Devolve quantas ficaram presas numa bandeja ou na mesa. */
function tirar(mundo, ids) {
  let presas = 0
  const saem = new Set()
  for (const id of ids) {
    const m = mercadoria(mundo, id)
    if (!m) continue
    if (livres(mundo, m) < m.qtd) { presas++; continue }
    anotar(mundo, -m.qtd)
    saem.add(id)
  }
  mundo.loja.estoque = mundo.loja.estoque.filter((m) => !saem.has(m.id))
  devolverSinais(mundo, (e) => saem.has(e.m))
  mundo.loja.recompra = mundo.loja.recompra.filter((e) => !saem.has(e.m))
  // O lote já batido ainda aparece na tela: some junto com a mercadoria.
  if (mundo.leilao && saem.has(mundo.leilao.m)) mundo.leilao = null
  return presas
}
/** Põe as linhas na frente de `antesDe`; sem isso, no fim da prateleira. */
function encaixar(mundo, linhas, prateleira, antesDe) {
  const { estoque } = mundo.loja
  const alvo = estoque.findIndex((m) => m.id === antesDe)
  const fim = estoque.findLastIndex((m) => m.prateleira === prateleira)
  estoque.splice(alvo >= 0 ? alvo : fim >= 0 ? fim + 1 : estoque.length, 0, ...linhas)
}

export const DO_MESTRE = {
  // ---- a vitrine
  /** Do Acervo para a loja. O que já está lá ganha mais uma, em vez de aparecer repetido. */
  porDoAcervo({ mundo, a, conta }) {
    if (a.coisas.length === 0) return 'Não há nada para pôr.'
    const casa = mundo.loja.prateleiras.some((s) => s.id === a.prateleira) ? a.prateleira : mundo.loja.prateleiras[0].id
    const novas = []
    const pos = []
    for (const coisa of a.coisas) {
      const igual = [...mundo.loja.estoque, ...novas].find((m) => mesmaCoisa(m.coisa, coisa))
      if (igual) { igual.qtd = Math.min(99, igual.qtd + 1); igual.comum = Math.max(igual.comum, igual.qtd); pos.push(igual.id); anotar(mundo, 1); continue }
      if (mundo.loja.estoque.length + novas.length >= VITRINE_MAX) break
      const m = novaMercadoria(mundo, coisa, { qtd: coisa.quantidade ?? 1, prateleira: casa })
      novas.push(m)
      pos.push(m.id)
      anotar(mundo, m.qtd)
    }
    if (pos.length === 0) return `A loja guarda até ${VITRINE_MAX} coisas.`
    encaixar(mundo, novas, casa, a.antesDe)
    conta({ t: 'pos', ids: pos, novas: novas.length })
  },
  moverMercadorias({ mundo, a }) {
    const vao = mundo.loja.estoque.filter((m) => a.ms.includes(m.id))
    if (vao.length === 0 || !mundo.loja.prateleiras.some((s) => s.id === a.prateleira)) return 'Isso não está mais na vitrine.'
    const antesDe = a.ms.includes(a.antesDe) ? undefined : a.antesDe
    mundo.loja.estoque = mundo.loja.estoque.filter((m) => !a.ms.includes(m.id))
    for (const m of vao) m.prateleira = a.prateleira
    encaixar(mundo, vao, a.prateleira, antesDe)
  },
  mudarMercadoria({ mundo, a }) {
    const m = mercadoria(mundo, a.m)
    if (!m) return 'Essa mercadoria não existe.'
    if (a.preco !== undefined) m.preco = emMoeda(a.preco)
    if (a.qtd !== undefined) { const novo = limitar(Math.round(a.qtd) || 0, m.qtd - livres(mundo, m), 99); anotar(mundo, novo - m.qtd); m.qtd = novo; m.comum = Math.max(1, novo) }
    if (a.nome !== undefined && curto(a.nome, 40) !== '') m.coisa.nome = curto(a.nome, 40)
    for (const k of ['texto', 'defeito']) if (a[k] !== undefined) m.coisa[k] = curto(a[k], 200)
    if (a.tipo !== undefined) m.coisa.tipo = a.tipo
    for (const k of ['escondida', 'destaque', 'expor']) if (a[k] !== undefined) m[k] = a[k]
    // Ligar numa coisa o que está desligado na loja inteira liga os dois: senão o botão não faria nada.
    if (a.escondida) mundo.escolhas.balcao.liga = true
    if (a.novidade !== undefined) { for (const x of mundo.loja.estoque) x.novidade = false; m.novidade = a.novidade; if (a.novidade) mundo.escolhas.novidade.liga = true }
    for (const p of Object.values(mundo.pessoas)) if (p.acordo?.itens[a.m] !== undefined) p.acordo = null
  },
  tirarMercadorias({ mundo, a }) { if (tirar(mundo, a.ms) === a.ms.length) return 'Está com alguém ou na mesa.' },
  /** O preço de várias de uma vez. `vezes`: 1,1 sobe dez por cento, 0,5 corta pela metade. */
  precoEmLote({ mundo, a, conta }) {
    const alvo = mundo.loja.estoque.filter((m) => a.ms.includes(m.id))
    if (alvo.length === 0) return 'Não há nada para mudar.'
    for (const m of alvo) if (m.preco > 0) m.preco = Math.max(1, emMoeda(m.preco * a.vezes))
    for (const p of Object.values(mundo.pessoas)) p.acordo = null
    conta({ t: 'lote', quantas: alvo.length })
  },
  arrumar({ mundo, a }) {
    const chave = { preco: (x, y) => x.preco - y.preco, nome: (x, y) => x.coisa.nome.localeCompare(y.coisa.nome, 'pt-BR'), tipo: (x, y) => x.coisa.tipo.localeCompare(y.coisa.tipo) || x.preco - y.preco }[a.por]
    const naVez = mundo.loja.estoque.filter((m) => a.ms.includes(m.id)).sort(chave)
    mundo.loja.estoque = mundo.loja.estoque.map((m) => (a.ms.includes(m.id) ? naVez.shift() : m))
  },
  criarPrateleira({ mundo, a, conta }) {
    if (mundo.loja.prateleiras.length >= PRATELEIRAS_MAX) return `Cabem até ${PRATELEIRAS_MAX} prateleiras.`
    const id = `s${mundo.loja.proximo++}`
    // A primeira de fábrica, vazia e sem nome próprio, dá lugar à nova.
    const unica = mundo.loja.prateleiras.length === 1 && mundo.loja.estoque.length === 0 && mundo.loja.prateleiras[0].id === 's0'
    const nova = { id, nome: curto(a.nome ?? '', 24) || `Prateleira ${mundo.loja.prateleiras.length + 1}` }
    if (unica && a.coisas) mundo.loja.prateleiras = [nova]
    else mundo.loja.prateleiras.push(nova)
    conta({ t: 'prateleira', id })
    if (a.coisas) return DO_MESTRE.porDoAcervo({ mundo, a: { coisas: a.coisas, prateleira: id }, conta })
  },
  mudarPrateleira({ mundo, a }) {
    const s = mundo.loja.prateleiras.find((x) => x.id === a.id)
    if (!s) return 'Essa prateleira não existe.'
    if (curto(a.nome, 24) !== '') s.nome = curto(a.nome, 24)
  },
  moverPrateleira({ mundo, a }) {
    const lista = mundo.loja.prateleiras
    const s = lista.find((x) => x.id === a.id)
    if (!s || a.id === a.antesDe) return
    const resto = lista.filter((x) => x !== s)
    const onde = resto.findIndex((x) => x.id === a.antesDe)
    resto.splice(onde < 0 ? resto.length : onde, 0, s)
    mundo.loja.prateleiras = resto
  },
  /** A prateleira sai; o que havia nela vai para a vizinha. */
  tirarPrateleira({ mundo, a }) {
    const lista = mundo.loja.prateleiras
    if (lista.length === 1) return 'A loja precisa de uma prateleira.'
    const i = lista.findIndex((x) => x.id === a.id)
    if (i < 0) return 'Essa prateleira não existe.'
    const vizinha = lista[i - 1] ?? lista[i + 1]
    for (const m of mundo.loja.estoque) if (m.prateleira === a.id) m.prateleira = vizinha.id
    mundo.loja.prateleiras = lista.filter((x) => x.id !== a.id)
  },
  /** As mercadorias de exemplo do lugar, por cima do que já houver. */
  encher({ mundo, r, conta }) {
    const { loja } = mundo
    const lugar = CENARIOS[loja.cenario]
    const vazia = loja.estoque.length === 0
    if (vazia) loja.prateleiras = []
    // Coisa barata vem aos montes, coisa cara vem sozinha.
    const quantas = (preco) => (loja.noLance || preco >= 150 ? 1 : preco >= 60 ? 2 : preco >= 20 ? 2 + Math.floor(r() * 3) : 4 + Math.floor(r() * 5))
    const poe = (id, prateleira, escondida) => {
      const coisa = coisaDe(id)
      if (loja.estoque.some((m) => mesmaCoisa(m.coisa, coisa)) || loja.estoque.length >= VITRINE_MAX) return
      // O preço de cada loja anda até 10% em volta da tabela, e termina em número redondo quando passa de 50.
      const cru = coisa.valor * (0.9 + 0.2 * r())
      const m = novaMercadoria(mundo, coisa, { qtd: quantas(coisa.valor), prateleira, escondida, preco: Math.max(1, cru > 50 ? Math.round(cru / 5) * 5 : Math.round(cru)) })
      loja.estoque.push(m)
      anotar(mundo, m.qtd)
    }
    for (const [nome, ids] of lugar.prateleiras) {
      let casa = loja.prateleiras.find((s) => s.nome === nome)
      if (!casa) { casa = { id: `s${loja.proximo++}`, nome }; loja.prateleiras.push(casa) }
      for (const id of ids) poe(id, casa.id, false)
    }
    for (const id of lugar.balcao) poe(id, loja.prateleiras[0].id, true)
    if (loja.nome === '') loja.nome = escolher(r, lugar.placas)
    conta({ t: 'encheu' })
  },
  esvaziar({ mundo }) {
    if (mundo.loja.estoque.length === 0) return 'A vitrine já está vazia.'
    if (tirar(mundo, mundo.loja.estoque.map((m) => m.id)) > 0) return undefined
    mundo.loja.prateleiras = lojaVazia().prateleiras
  },

  // ---- o lugar
  mudarLoja({ mundo, a }) {
    const { loja } = mundo
    if (a.nome !== undefined) loja.nome = curto(a.nome, 40)
    if (a.senha !== undefined) loja.senha = curto(a.senha, 40)
    if (a.dono !== undefined) loja.quem.nome = curto(a.dono, 30)
    if (a.imagem !== undefined) loja.quem.imagem = a.imagem
    if (a.cenario !== undefined) {
      const eraDoLeilao = CENARIOS[loja.cenario].noLance
      loja.cenario = a.cenario
      if (CENARIOS[a.cenario].noLance || eraDoLeilao) a.noLance = !!CENARIOS[a.cenario].noLance
    }
    for (const k of ['fundo', 'jeito']) if (a[k] !== undefined) loja[k] = a[k]
    if (a.porPagina !== undefined) loja.porPagina = limitar(Math.round(a.porPagina), 6, 60)
    if (a.humor !== undefined) { loja.humor = limitar(Math.round(a.humor), 0, 100); for (const p of Object.values(mundo.pessoas)) if (p.negocio) p.negocio.humor = loja.humor }
    if (a.noLance !== undefined && a.noLance !== loja.noLance) {
      loja.noLance = a.noLance
      mundo.leilao = null
      for (const p of Object.values(mundo.pessoas)) Object.assign(p, { bandeja: { leva: [], entrega: [] }, negocio: null, acordo: null, esperandoMestre: null })
    }
  },
  guardarModelo({ mundo, a }) {
    if (mundo.loja.estoque.length === 0) return 'Ponha algo na vitrine antes de guardar.'
    const nome = curto(a.nome ?? '', 30) || mundo.loja.nome || CENARIOS[mundo.loja.cenario].nome
    const loja = structuredClone(Object.fromEntries(DO_MODELO.map((k) => [k, mundo.loja[k]])))
    // O modelo guarda a vitrine cheia, como ela costuma estar, e não o que sobrou da última visita.
    for (const m of loja.estoque) m.qtd = m.comum
    mundo.modelos = [{ id: `modelo${mundo.vez}`, nome, loja }, ...mundo.modelos.filter((x) => x.nome !== nome)].slice(0, MODELOS_MAX)
  },
  usarModelo({ mundo, a }) {
    const modelo = mundo.modelos.find((x) => x.id === a.id)
    if (!modelo) return 'Esse modelo não existe mais.'
    devolverSinais(mundo, () => true)
    Object.assign(mundo.loja, structuredClone(modelo.loja), { recompra: [] })
    soltarTudo(mundo)
  },
  tirarModelo({ mundo, a }) { mundo.modelos = mundo.modelos.filter((x) => x.id !== a.id) },
  /** Muda de cena: a loja daqui fica guardada, e aparece a de lá. */
  irParaCena({ mundo, a }) {
    if (a.cena === mundo.cena) return
    soltarTudo(mundo)
    mundo.outras[mundo.cena] = mundo.loja
    mundo.loja = mundo.outras[a.cena] ?? lojaVazia()
    delete mundo.outras[a.cena]
    mundo.cena = a.cena
  },

  // ---- as regras e as pessoas
  configurar({ mundo, a }) {
    const e = mundo.escolhas[a.chave]
    if (!e) return 'Essa escolha não existe.'
    if (a.liga !== undefined) e.liga = a.liga
    if (a.valor !== undefined) e.valor = a.valor
    if (a.chave === 'cofre') mundo.loja.caixa.tem = Math.max(0, e.valor)
    // Desligar no meio não prende ninguém numa conversa ou num lance que já não existe.
    for (const [k, p] of Object.entries(mundo.pessoas)) {
      if (!liga(mundo, 'pechincha')) { p.negocio = null; p.esperandoMestre = null }
      if (!liga(mundo, 'mestreResponde')) p.esperandoMestre = null
      if (!liga(mundo, 'vender')) { p.bandeja.entrega = []; if (p.acordo?.lado === 'venda') p.acordo = null }
      if (!liga(mundo, 'troca') && p.bandeja.leva.length) p.bandeja.entrega = []
      p.bandeja.leva = p.bandeja.leva.filter((l) => podeVer(mundo, k, mercadoria(mundo, l.m)))
    }
  },
  trocarEscolhas({ mundo, a }) {
    mundo.escolhas = structuredClone(a.escolhas)
    mundo.loja.caixa.tem = mundo.escolhas.cofre.valor
    for (const p of Object.values(mundo.pessoas)) { p.negocio = null; p.acordo = null; p.esperandoMestre = null; p.bandeja = { leva: [], entrega: [] } }
  },
  mudarEvento({ mundo, a }) {
    const e = mundo.loja.eventos.find((x) => x.id === a.id)
    if (!e) return 'Essa notícia não existe.'
    for (const k of ['ligado', 'pct']) if (a[k] !== undefined) e[k] = a[k]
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
  escrever({ mundo, a, conta }) {
    const texto = curto(a.texto, 90)
    if (texto === '') return 'Escreva o bilhete.'
    mundo.bilhetes.push({ texto, vez: mundo.vez })
    conta({ t: 'bilhete', texto })
  },
  /** A resposta do mestre: aceita, recusa ou dá outro valor. Vale também no meio da conversa automática. */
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
      n.marcas.push({ de: 'loja', valor: n.pedido })
      responder(mundo, p, a.quem, 'contra', diz)
    }
  },
  abrirLote({ mundo, a, diz, conta }) {
    if (mundo.leilao && mundo.leilao.fim === null) return 'Já há um lote na mesa.'
    const m = mercadoria(mundo, a.m)
    if (!m || livres(mundo, m) < 1) return 'Esse lote já saiu.'
    const quem = Object.keys(mundo.pessoas).filter((k) => mundo.pessoas[k].dentro)
    const inicial = Math.max(1, Math.round(m.preco * 0.5))
    mundo.leilao = abrirLeilao({ tipo: 'leilao', m: m.id, nome: m.coisa.nome, preco: inicial, vale: m.preco, vela: valorDe(mundo, 'disputa') * 1000, semente: misturar(mundo.semente, mundo.vez), agora: a.agora, compradores: 3, pessoas: quem })
    diz('leilaoAbre', { i: m.coisa.nome, p: inicial })
    conta({ t: 'mesa' })
  },
  guardarLote({ mundo }) { mundo.leilao = null },
}
