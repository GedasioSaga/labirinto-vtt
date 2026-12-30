// A TELA DO MESTRE: monta a loja num clique, vê ao vivo o que cada pessoa olha e oferece, e fala pela boca do vendedor quando quer.
import { CATEGORIAS, ITENS } from '../conta/catalogo.js'
import { JEITOS, TIPOS, degrauDaAmizade } from '../conta/tipos.js'
import { ESCOLHAS, GRUPOS, deFabrica, igualAFabrica, tudoLigado } from '../conta/escolhas.js'
import { corteDele, daMercadoria, precoDaEtiqueta } from '../conta/precos.js'
import { contaDe, dividaDe, livres, mercadoria } from '../conta/loja.js'
import { caraDele } from '../conta/pechincha.js'
import { CABELOS, PARTES, PELES, TECIDOS } from '../conta/aparencia.js'
import { FALAS_DO_MESTRE } from '../conta/falas.js'
import { montarLoja } from '../conta/loja.js'
import { CARAS, pintarVendedor } from '../arte/vendedor.js'
import { noCanvas } from '../arte/pena.js'
import { foto } from './fotos.js'
import { PLATEIA } from './palco.js'
import { botao, el, icone, moedas, trocar } from './nucleo.js'

const NOME_DA_PARTE = { corpo: 'Corpo', rosto: 'Rosto', nariz: 'Nariz', cabelo: 'Cabelo', barba: 'Barba', chapeu: 'Chapéu', oculos: 'Óculos', roupa: 'Roupa', enfeite: 'Enfeite' }
const POR_EXTENSO = { medio: 'médio', lenco: 'lenço', tranca: 'trança', tunica: 'túnica', oculos: 'óculos', monoculo: 'monóculo' }
const TINTAS = [['corRoupa', 'Cor da roupa', TECIDOS], ['corFrente', 'Cor da frente', TECIDOS], ['corChapeu', 'Cor do chapéu', TECIDOS], ['pele', 'Pele', PELES], ['corCabelo', 'Cor do cabelo', CABELOS]]
const CARAS_DO_MESTRE = [['contente', 'Contente'], ['pensando', 'Pensando'], ['desconfiado', 'Desconfiado'], ['medo', 'Com medo'], ['ofendido', 'Ofendido']]
const NOME_DA_CARA = { contente: 'contente', neutro: 'tranquilo', orgulho: 'de nariz em pé', pressa: 'com pressa', medo: 'com medo', desconfiado: 'desconfiado', ofendido: 'ofendido' }
const ABAS = [['estoque', 'Estoque'], ['mundo', 'O mundo'], ['pessoas', 'Pessoas'], ['escolhas', 'Mais escolhas']]
const DISSE = { elogio: 'elogiou o trabalho', defeito: 'apontou um defeito', lote: 'disse que leva mais de um', blefe: 'ameaçou ir embora' }
/** O que cada gesto dela vira no caderno do mestre. O que não está aqui não vira linha. */
const RELATO = {
  porNaBandeja: (a, coisa) => `pôs ${coisa(a.m)} na bandeja`, abrirPechincha: () => 'começou a pechinchar', oferecer: (a) => `ofereceu ${a.valor}`, dizer: (a) => DISSE[a.fala], rolar: () => 'rolou o dado da conversa', aceitarPedido: () => 'aceitou o preço dele', largarPechincha: () => 'desistiu da conversa', fechar: (a) => (a.fiado ? 'pendurou a conta' : 'fechou o negócio'),
  encomendar: (a, coisa) => `encomendou ${coisa(a.m)}`, pagarFiado: () => 'pagou o que devia', dizerSenha: () => 'disse uma palavra baixinho', disputar: (a, coisa) => `quer disputar ${coisa(a.m)}`, lance: (a) => `deu lance de ${a.valor}`, sair: () => 'saiu da loja', entrar: () => 'entrou na loja',
}
const LINHAS_DO_DIARIO = 40
/** Quanto do palco aparece aqui: a loja sem a faixa dela. */
const CORTE = 866

export function criarMestre(nucleo, palco, avisar, casa) {
  let aba = 'estoque'
  let aberta = null
  let mostraCara = false
  let contra = {}
  /** Os controles que acompanham o mundo sem serem refeitos: refazer uma faixa no meio do arrasto solta a mão dele. */
  let seguem = []
  const faz = (acao) => { const p = nucleo.fazer(acao); if (p.erro) avisar(p.erro, 'ruim'); return p }
  const [montar, vidro, lado] = [el('aside', { class: 'coluna rola', 'aria-label': 'Montar a loja' }), el('div', { class: 'vidro' }), el('aside', { class: 'coluna coluna--lado', 'aria-label': 'Ajustes da loja' })]
  const vendo = el('div', { class: 'pessoas' })
  const diario = el('ol', { class: 'diario', role: 'log', 'aria-label': 'O que aconteceu' })
  const semNada = el('p', { class: 'gr-nota', texto: 'O que elas fizerem na loja aparece aqui, na hora.' })
  const linha = (quem, texto) => { semNada.remove(); diario.prepend(el('li', { 'data-dele': quem === null }, quem && el('i', { class: 'pessoa__disco', style: { '--cor': `var(--de-${quem})` }, texto: nucleo.mundo.pessoas[quem].nome[0] }), el('span', { texto }))); while (diario.childElementCount > LINHAS_DO_DIARIO) diario.lastChild.remove() }
  nucleo.ouvir((eventos, acao, erro) => {
    if (erro) return
    const nome = nucleo.mundo.pessoas[acao?.quem]?.nome
    if (nome && RELATO[acao.t]) linha(acao.quem, `${nome} ${RELATO[acao.t](acao, (id) => { const m = mercadoria(nucleo.mundo, id); return m ? daMercadoria(m).nome.toLowerCase() : 'uma coisa' })}.`)
    for (const e of eventos) if (e.t === 'fala') linha(null, `${nucleo.mundo.loja.vendedor.nome}: ${e.texto}`)
  })
  const deQuem = el('label', { class: 'fala__rot', for: 'fala' })
  // A fala dele é montada uma vez: refazer o campo a cada olhar apagaria o que o mestre está escrevendo.
  const conversa = el('section', { class: 'conversas rola', 'aria-label': 'Conversas ao vivo' },
    el('form', { class: 'fala', ao: { submit: (e) => { e.preventDefault(); const c = e.target.elements.fala; if (!faz({ t: 'falar', texto: c.value }).erro) c.value = '' } } },
      deQuem, el('input', { id: 'fala', name: 'fala', class: 'gr-texto', maxlength: 120, autocomplete: 'off', placeholder: 'Escreva e aperte Enter' }), botao({ type: 'submit', class: 'gr-bt gr-bt--primario' }, icone('boca'), 'Falar'),
      el('div', { class: 'fala__caras', role: 'group', 'aria-label': 'Fazer uma cara' }, CARAS_DO_MESTRE.map(([c, nome]) => botao({ class: 'gr-bt gr-bt--mini', ao: { click: () => palco.vivo.reagir(c, 2600) } }, nome))),
      el('div', { class: 'fala__caras', role: 'group', 'aria-label': 'Falas prontas' }, FALAS_DO_MESTRE.slice(0, 3).map((f) => botao({ class: 'gr-bt gr-bt--mini', ao: { click: () => faz({ t: 'falar', texto: f }) } }, f)))),
    vendo, el('div', { class: 'aconteceu' }, el('h3', { class: 'bloco__nome', texto: 'O que aconteceu' }), semNada, diario))
  const no = el('main', { class: 'mestre' }, montar, el('div', { class: 'mestre__meio' }, vidro, conversa), lado)

  // ------------------------------------------------------------------ peças que acompanham o mundo
  function segue(no, ler, escrever) { const f = () => { if (document.activeElement !== no || no.type === 'range') escrever(no, ler()) }; seguem.push(f); f(); return no }
  const texto = (rotulo, ler, mudar, o = {}) => el('label', { class: 'gr-campo' }, el('span', { class: 'gr-campo__rot', texto: rotulo }), segue(el('input', { class: 'gr-texto', maxlength: o.max ?? 40, k: rotulo, ao: { change: (e) => mudar(e.target.value) } }), ler, (n, x) => { n.value = x }))
  const numero = (rotulo, ler, mudar, o = {}) => segue(el('input', { class: 'gr-texto gr-texto--num', type: 'number', min: 0, max: o.max ?? 99999, 'aria-label': rotulo, k: rotulo, ao: { change: (e) => mudar(Number(e.target.value)) } }), ler, (n, x) => { n.value = x })
  function faixa(rotulo, ler, mudar, { min, max, passo = 1, sufixo = '', dizer }) {
    const saida = el('output')
    const n = segue(el('input', { type: 'range', class: 'gr-faixa', min, max, step: passo, 'aria-label': rotulo, k: rotulo, ao: { input: (e) => mudar(Number(e.target.value)) } }), ler, (x, y) => { x.value = y; saida.textContent = dizer ? dizer(y) : `${y}${sufixo}` })
    return el('div', { class: 'gr-campo' }, el('p', { class: 'gr-campo__rot' }, el('span', { texto: rotulo }), saida), n)
  }
  const liga = (rotulo, nota, ler, mudar) => segue(botao({ class: 'gr-liga', role: 'switch', k: rotulo, ao: { click: (e) => mudar(e.currentTarget.getAttribute('aria-checked') !== 'true') } }, el('span', { texto: rotulo }), el('i', { class: 'gr-liga__trilho' }), nota && el('span', { class: 'gr-liga__ajuda', texto: nota })), ler, (n, x) => n.setAttribute('aria-checked', String(x)))
  const escolha = (rotulo, opcoes, ler, mudar) => el('label', { class: 'gr-campo' }, el('span', { class: 'gr-campo__rot', texto: rotulo }), segue(el('select', { class: 'gr-texto', k: rotulo, ao: { change: (e) => mudar(e.target.value) } }, opcoes.map(([v, t]) => el('option', { value: v, texto: t }))), ler, (n, x) => { n.value = x }))

  function retrato(aparencia, tam, cara = 'neutro') {
    const c = el('canvas', { class: 'retrato', 'aria-hidden': 'true' })
    const e = Math.min(2, devicePixelRatio || 1)
    c.width = c.height = tam * e
    c.style.width = c.style.height = `${tam}px`
    const ctx = c.getContext('2d')
    const s = (tam * e) / 330
    ctx.setTransform(s, 0, 0, s, 165 * s, 545 * s)
    noCanvas(ctx, pintarVendedor(aparencia, CARAS[cara], 'corpo'))
    return c
  }

  // ------------------------------------------------------------------ montar a loja
  const loja = () => nucleo.mundo.loja
  const vende = () => loja().vendedor
  function pintarMontar() {
    trocar(montar, [loja().tipo, mostraCara, { ...vende().aparencia, idade: 0 }], () => {
      seguem = seguem.filter((f) => f.aba)
      return [
        el('header', { class: 'coluna__topo' }, el('h2', { texto: 'Montar a loja' }), el('p', { texto: 'Um clique e ela já está de portas abertas. Depois mude o que quiser.' })),
        el('div', { class: 'tipos' }, Object.keys(TIPOS).map((t) => {
          const dele = t === loja().tipo ? vende().aparencia : montarLoja(t, nucleo.mundo.semente).vendedor.aparencia
          return botao({ class: 'tipo', k: `tipo-${t}`, 'aria-pressed': t === loja().tipo, ao: { click: () => { faz({ t: 'trocarTipo', tipo: t }); avisar(`${TIPOS[t].nome}: loja montada.`) } } }, retrato(dele, 74), el('span', { texto: TIPOS[t].nome }))
        })),
        el('div', { class: 'duas' },
          botao({ class: 'gr-bt', k: 'outra', ao: { click: () => faz({ t: 'trocarTipo', tipo: loja().tipo, semente: Math.floor(Math.random() * 99999) }) } }, icone('sorte'), 'Sortear a loja'),
          botao({ class: 'gr-bt', k: 'outraCara', ao: { click: () => faz({ t: 'mudarVendedor', sorteia: true }) } }, icone('sorte'), 'Outra pessoa')),
        el('div', { class: 'bloco' },
          texto('Nome da loja', () => loja().nome, (nome) => faz({ t: 'mudarLoja', nome })),
          texto('Nome dele ou dela', () => vende().nome, (nome) => faz({ t: 'mudarVendedor', nome }), { max: 30 }),
          escolha('Jeito', Object.entries(JEITOS).map(([k, j]) => [k, j.nome]), () => vende().jeito, (jeito) => faz({ t: 'mudarVendedor', jeito })),
          segue(el('p', { class: 'gr-nota' }), () => JEITOS[vende().jeito].nota, (n, x) => { n.textContent = x }),
          faixa('Humor', () => vende().humor, (humor) => faz({ t: 'mudarVendedor', humor }), { min: 0, max: 100, dizer: (x) => `${x}, ${NOME_DA_CARA[caraDele(x, vende().jeito)]}` })),
        el('div', { class: 'bloco' }, botao({ class: 'bloco__mais', k: 'cara', 'aria-expanded': mostraCara, ao: { click: () => { mostraCara = !mostraCara; pintar() } } }, icone('seta'), mostraCara ? 'Fechar a aparência' : 'Mudar a aparência'),
          mostraCara && el('div', { class: 'duas duas--campos' }, Object.entries(PARTES).map(([parte, opcoes]) => escolha(NOME_DA_PARTE[parte], opcoes.map((o) => [o, POR_EXTENSO[o] ?? o]), () => vende().aparencia[parte], (x) => faz({ t: 'mudarVendedor', aparencia: { [parte]: x } })))),
          mostraCara && TINTAS.map(([chave, nome, cores]) => el('div', { class: 'gr-campo' }, el('span', { class: 'gr-campo__rot', texto: nome }), el('div', { class: 'tintas', role: 'group', 'aria-label': nome }, cores.map((cor, i) => botao({ class: 'tinta', k: `${chave}-${cor}`, style: { '--cor': cor }, 'aria-label': `${nome} ${i + 1}`, 'aria-pressed': vende().aparencia[chave] === cor, ao: { click: () => faz({ t: 'mudarVendedor', aparencia: { [chave]: cor } }) } }))))),
          mostraCara && faixa('Idade', () => Math.round(vende().aparencia.idade * 100), (x) => faz({ t: 'mudarVendedor', aparencia: { idade: x / 100 } }), { min: 0, max: 100, dizer: (x) => (x < 30 ? 'jovem' : x < 65 ? 'meia-idade' : 'de idade') })),
      ]
    })
  }

  // ------------------------------------------------------------------ a loja ao vivo
  /** Quem está na frente: a que conversa, senão a que tem algo na bandeja, senão a primeira. */
  function naFrente() {
    const p = Object.entries(nucleo.mundo.pessoas).filter(([, x]) => x.dentro)
    return (p.find(([, x]) => x.negocio && x.negocio.fim === null) ?? p.find(([, x]) => x.bandeja.leva.length + x.bandeja.entrega.length) ?? p[0])?.[0] ?? null
  }
  function pintarPalco() {
    const { mundo } = nucleo
    const quem = naFrente()
    const p = quem ? mundo.pessoas[quem] : null
    const olham = (m) => Object.entries(mundo.pessoas).filter(([, x]) => x.dentro && x.olhando?.m === m.id).map(([k]) => k)
    const minimo = (m) => Math.max(1, Math.ceil(precoDaEtiqueta(mundo, quem ?? 'garoa', m) * (1 - corteDele(mundo, quem ?? 'garoa'))))
    palco.cena.dataset.conversa = false
    palco.cena.dataset.leilao = mundo.loja.tipo === 'leilao'
    palco.pintarLugar(mundo.loja.tipo, mundo.semente)
    palco.nomear({ nome: mundo.loja.nome, oficio: TIPOS[mundo.loja.tipo].nome, vendedor: vende() }, mundo.escolhas.eventos.liga ? mundo.loja.eventos.filter((e) => e.ligado).map((e) => ({ nome: `${e.nome}.`, texto: `${CATEGORIAS[e.categoria]}: ${e.pct > 0 ? '+' : ''}${e.pct}%.` })) : [])
    palco.arrumar(mundo.loja.tipo, mundo.loja.estoque.map((m) => {
      const resta = livres(mundo, m)
      const quemOlha = olham(m)
      return {
        id: m.id, item: m.item, resta, estado: resta < 1 ? 'acabou' : 'livre', noTampo: m.escondida, rotulo: `${daMercadoria(m).nome}. Editar no estoque.`,
        etiqueta: { chave: ['mestre', precoDaEtiqueta(mundo, quem ?? 'garoa', m), resta, minimo(m), mundo.leilao?.fim], tom: m.escondida ? 'segredo' : resta < 1 ? 'aviso' : '', fazer: () => (resta < 1 ? el('span', { texto: mundo.leilao?.m === m.id && mundo.leilao.fim === null ? 'no lance' : 'acabou' }) : [moedas(precoDaEtiqueta(mundo, quem ?? 'garoa', m)), el('small', { texto: `até ${minimo(m)}` })]) },
        marca: { chave: ['mestre', quemOlha, m.escondida], fazer: () => [el('span', { class: 'peca__nome', texto: daMercadoria(m).nome }), quemOlha.length > 0 && el('span', { class: 'olhares' }, quemOlha.map((k) => el('i', { class: 'pessoa__disco', style: { '--cor': `var(--de-${k})` }, texto: mundo.pessoas[k].nome[0] })))] },
      }
    }))
    const daMesa = (id, n, extra) => ({ item: id.item, nome: daMercadoria(id).nome, n, ...extra })
    const lote = mundo.leilao && mundo.leilao.fim === null ? mercadoria(mundo, mundo.leilao.m) : null
    if (mundo.loja.tipo === 'leilao') palco.mostrarLote(lote && { m: lote.id, item: lote.item })
    else palco.bandeja.hidden = false
    if (mundo.loja.tipo !== 'leilao') palco.servir(p ? p.bandeja.leva.map((l) => daMesa(mercadoria(mundo, l.m), l.n, { m: l.m })) : [], p ? p.bandeja.entrega.map((e) => daMesa(p.mochila.find((x) => x.id === e.v), e.n, { v: e.v })) : [], { vazia: p ? `A bandeja de ${p.nome} está vazia` : 'Ninguém na loja', peca: (x, lugar, f) => { const d = el('div', { class: 'posta', style: lugar, title: x.nome }, f, x.n > 1 && el('span', { class: 'posta__n', texto: `×${x.n}` })); d.dataset.id = x.id; return d } })
    palco.sentar(mundo.loja.tipo !== 'leilao' ? null : !mundo.leilao ? PLATEIA : { dono: mundo.leilao.donoNome, historico: mundo.leilao.historico, compradores: mundo.leilao.compradores.map((c) => ({ id: c.id, nome: c.nome, fora: c.desistiu })) }, mundo.semente)
    palco.vivo.vestir(vende().aparencia)
    const n = p?.negocio
    palco.vivo.ficar(p?.esperandoMestre ? 'pensando' : caraDele(n && n.fim === null ? n.humor : vende().humor, vende().jeito))
    if (!mundo.leilao || mundo.leilao.fim !== null) palco.acender(!!n && n.fim === null, n && n.paciencia !== null ? n.paciencia / n.pacienciaMax : 1)
    palco.dizer(mundo.falas.at(-1) ?? null)
  }
  palco.cena.addEventListener('click', (e) => {
    const b = nucleo.tela === 'mestre' && e.target.closest('.peca')
    if (!b) return
    aba = 'estoque'
    aberta = b.dataset.m
    pintar()
    lado.querySelector(`[data-linha="${aberta}"]`)?.scrollIntoView({ block: 'center' })
  })

  function pintarConversas() {
    const { mundo } = nucleo
    const l = mundo.leilao
    const gente = Object.entries(mundo.pessoas)
    deQuem.textContent = `Falar pela boca de ${vende().nome}`
    trocar(vendo, [gente.map(([k, p]) => [k, p.nome, p.dentro, p.bolsa, p.olhando, p.bandeja, p.negocio, p.esperandoMestre, p.acordo]), mundo.escolhas.mestreResponde.liga, mundo.escolhas.fila.liga && mundo.fila[0], l && [l.preco, l.donoNome, l.fim, l.nome]], () => [
      gente.map(([k, p]) => cartaoDe(k, p)),
      l && l.fim === null && el('p', { class: 'gr-nota gr-nota--forte' }, `No lance: ${l.nome}, ${l.preco} moedas, ${l.donoNome ? `de ${l.donoNome}` : 'sem lance ainda'}.`),
    ])
  }
  function cartaoDe(k, p) {
    const { mundo } = nucleo
    const n = p.negocio
    const vivo = n && n.fim === null
    const c = contaDe(mundo, k)
    const olha = p.olhando?.m && mercadoria(mundo, p.olhando.m)
    const oferta = p.esperandoMestre?.valor ?? n?.oferta ?? null
    const naFila = mundo.escolhas.fila.liga ? mundo.fila.indexOf(k) : -1
    contra[k] ??= null
    const meio = vivo && oferta !== null ? Math.round((n.pedido + oferta) / 2) : vivo ? Math.round((n.pedido + n.segredo) / 2) : 0
    return el('article', { class: 'dela', 'data-vivo': vivo, 'data-espera': p.esperandoMestre !== null },
      el('header', {}, el('i', { class: 'pessoa__disco', style: { '--cor': `var(--de-${k})` }, texto: p.nome[0] }), el('h3', { texto: p.nome }), moedas(p.bolsa), botao({ class: 'gr-bt gr-bt--mini', k: `ver-${k}`, title: `Ver a tela de ${p.nome}`, ao: { click: () => casa.verComo(k) } }, icone('olho'), 'Ver a tela dela')),
      el('p', { class: 'dela__faz' }, !p.dentro ? 'Fora da loja.' : vivo ? '' : olha ? `Olhando: ${daMercadoria(olha).nome}` : c.saldo !== 0 ? (c.saldo > 0 ? `Na bandeja, ${c.saldo} moedas` : `Quer vender por ${-c.saldo}`) : naFila === 0 ? 'No balcão' : naFila > 0 ? `Espera a vez, é a ${naFila + 1}ª` : 'Olhando a loja'),
      vivo && el('dl', { class: 'dela__conta' }, el('dt', { texto: 'Ela oferece' }), el('dd', { texto: oferta === null ? 'nada ainda' : String(oferta) }), el('dt', { texto: n.lado === 'compra' ? 'Ele pede' : 'Ele paga' }), el('dd', { texto: String(n.pedido) }), el('dt', { class: 'segredo' }, icone('oculto'), n.lado === 'compra' ? 'Vai até' : 'Paga até'), el('dd', { class: 'segredo', texto: String(n.segredo), title: 'Só você vê' }), el('dt', { class: 'segredo' }, icone('oculto'), 'Humor'), el('dd', { class: 'segredo', texto: String(Math.round(n.humor)), title: 'Só você vê' })),
      p.esperandoMestre && el('p', { class: 'dela__faz dela__faz--forte', texto: `Espera você. Sozinho, ele ${p.esperandoMestre.seria === 'aceita' ? 'aceitaria' : p.esperandoMestre.seria === 'perdeu' ? 'encerraria a conversa' : `diria ${p.esperandoMestre.pedido}`}.` }),
      vivo && el('div', { class: 'dela__faz-la' },
        botao({ class: 'gr-bt gr-bt--primario', k: `aceita-${k}`, disabled: oferta === null, ao: { click: () => faz({ t: 'responderPor', quem: k, como: 'aceita' }) } }, oferta === null ? 'Aceitar' : `Aceitar ${oferta}`),
        el('span', { class: 'junto' }, el('input', { type: 'number', class: 'gr-texto gr-texto--num', 'aria-label': `Outro valor para ${p.nome}`, valor: contra[k] ?? meio, min: 0, k: `contra-${k}`, ao: { input: (e) => { contra[k] = Number(e.target.value) } } }), botao({ class: 'gr-bt', k: `diz-${k}`, ao: { click: () => { const valor = contra[k] ?? meio; contra[k] = null; faz({ t: 'responderPor', quem: k, como: 'contra', valor }) } } }, 'Dizer este')),
        botao({ class: 'gr-bt', k: `recusa-${k}`, ao: { click: () => faz({ t: 'responderPor', quem: k, como: 'recusa' }) } }, 'Recusar')),
      !vivo && p.dentro && naFila > 0 && botao({ class: 'gr-bt', k: `chama-${k}`, ao: { click: () => faz({ t: 'chamar', quem: k }) } }, 'Chamar agora'))
  }

  // ------------------------------------------------------------------ as abas
  function pintarLado() {
    const { mundo } = nucleo
    const estrutura = aba === 'estoque' ? [mundo.loja.estoque.map((m) => [m.id, m.escondida, m.novidade]), aberta, mundo.loja.tipo] : aba === 'mundo' ? [mundo.dia, mundo.loja.eventos.map((e) => e.id), mundo.loja.encomendas, mundo.loja.fiados, mundo.loja.tipo] : aba === 'pessoas' ? [Object.keys(mundo.pessoas)] : [igualAFabrica(mundo.escolhas), Object.values(mundo.escolhas).map((e) => e.liga)]
    trocar(lado, [aba, estrutura], () => {
      seguem = seguem.filter((f) => !f.aba)
      const antes = seguem.length
      const corpo = { estoque: abaEstoque, mundo: abaMundo, pessoas: abaPessoas, escolhas: abaEscolhas }[aba]()
      for (const f of seguem.slice(antes)) f.aba = true
      return [
        el('div', { class: 'abas', role: 'tablist' }, ABAS.map(([id, nome]) => botao({ class: 'aba', role: 'tab', k: `aba-${id}`, 'aria-selected': id === aba, ao: { click: () => { aba = id; pintar(); lado.querySelector('.rola').scrollTop = 0 } } }, nome))),
        el('div', { class: 'rola lado__corpo' }, corpo),
      ]
    })
  }
  const muda = (m, x) => faz({ t: 'mudarMercadoria', m, ...x })
  function abaEstoque() {
    const { mundo } = nucleo
    const da = (id) => mercadoria(nucleo.mundo, id)
    return [
      el('p', { class: 'gr-nota', texto: 'Preço e quantidade mudam aqui e na loja, na hora. Clique numa coisa da loja para achá-la nesta lista.' }),
      el('ul', { class: 'estoque' }, mundo.loja.estoque.map((m) => el('li', { 'data-linha': m.id, 'data-aberta': m.id === aberta, 'data-escondida': m.escondida },
        el('div', { class: 'estoque__linha' }, botao({ class: 'estoque__nome', k: `abre-${m.id}`, 'aria-expanded': m.id === aberta, ao: { click: () => { aberta = aberta === m.id ? null : m.id; pintar() } } }, foto(m.item, 42), segue(el('span'), () => (da(m.id) ? daMercadoria(da(m.id)).nome : ''), (x, y) => { x.textContent = y })),
          numero(`Preço de ${daMercadoria(m).nome}`, () => da(m.id)?.preco ?? 0, (preco) => muda(m.id, { preco })), numero(`Quantidade de ${daMercadoria(m).nome}`, () => da(m.id)?.qtd ?? 0, (qtd) => muda(m.id, { qtd }), { max: 99 })),
        m.id === aberta && el('div', { class: 'estoque__mais' },
          texto('Nome', () => (da(m.id) ? daMercadoria(da(m.id)).nome : ''), (nome) => muda(m.id, { nome })),
          liga('Debaixo do balcão', 'Só aparece com amizade ou com a senha.', () => da(m.id)?.escondida ?? false, (escondida) => { muda(m.id, { escondida }); if (escondida && !nucleo.mundo.escolhas.balcao.liga) faz({ t: 'configurar', chave: 'balcao', liga: true }) }),
          liga('Novidade da semana', 'Uma por vez, com desconto.', () => da(m.id)?.novidade ?? false, (novidade) => { muda(m.id, { novidade }); if (novidade && !nucleo.mundo.escolhas.novidade.liga) faz({ t: 'configurar', chave: 'novidade', liga: true }) }),
          el('div', { class: 'duas' }, mundo.loja.tipo === 'leilao' && botao({ class: 'gr-bt gr-bt--primario', k: 'lote', ao: { click: () => faz({ t: 'abrirLote', m: m.id }) } }, icone('martelo'), 'Pôr em leilão'), botao({ class: 'gr-bt gr-bt--sair', k: 'tirar', ao: { click: () => { if (!faz({ t: 'tirarMercadoria', m: m.id }).erro) aberta = null } } }, icone('lixo'), 'Tirar da loja')))))),
      el('form', { class: 'bloco', ao: { submit: (e) => { e.preventDefault(); const f = e.target.elements; const nome = f.nome.value.trim(); if (!faz({ t: 'juntarMercadoria', item: f.item.value, ...(nome ? { nome } : {}), ...(f.preco.value ? { preco: Number(f.preco.value) } : {}) }).erro) { avisar('Mercadoria na prateleira.'); f.nome.value = ''; f.preco.value = '' } } } },
        el('h3', { class: 'bloco__nome', texto: 'Juntar mercadoria' }),
        el('label', { class: 'gr-campo' }, el('span', { class: 'gr-campo__rot', texto: 'Desenho' }), el('select', { class: 'gr-texto', name: 'item', k: 'item' }, Object.entries(CATEGORIAS).map(([cat, nome]) => el('optgroup', { label: nome }, Object.entries(ITENS).filter(([, i]) => i.tipo === cat).map(([id, i]) => el('option', { value: id, texto: i.nome })))))),
        el('div', { class: 'duas duas--campos' }, el('label', { class: 'gr-campo' }, el('span', { class: 'gr-campo__rot', texto: 'Outro nome (se quiser)' }), el('input', { class: 'gr-texto', name: 'nome', maxlength: 40, k: 'novoNome' })), el('label', { class: 'gr-campo' }, el('span', { class: 'gr-campo__rot', texto: 'Preço (se quiser)' }), el('input', { class: 'gr-texto', name: 'preco', type: 'number', min: 0, k: 'novoPreco' }))),
        botao({ type: 'submit', class: 'gr-bt', k: 'juntar' }, icone('mais'), 'Pôr na prateleira')),
    ]
  }
  function abaMundo() {
    const { mundo } = nucleo
    const evento = (id) => nucleo.mundo.loja.eventos.find((e) => e.id === id)
    return [
      el('div', { class: 'dia' }, el('p', {}, 'Dia ', el('b', { texto: String(mundo.dia) })), botao({ class: 'gr-bt gr-bt--primario', k: 'dia', ao: { click: () => { faz({ t: 'passarDia' }); avisar(`Amanheceu o dia ${nucleo.mundo.dia}.`) } } }, icone('sol'), 'Passar o dia')),
      el('div', { class: 'bloco' }, el('h3', { class: 'bloco__nome', texto: 'Notícias que mexem no preço' }), mundo.loja.eventos.map((e) => el('div', { class: 'noticia' }, liga(e.nome, null, () => evento(e.id).ligado && nucleo.mundo.escolhas.eventos.liga, (ligado) => faz({ t: 'mudarEvento', id: e.id, ligado })), faixa(CATEGORIAS[e.categoria], () => evento(e.id).pct, (pct) => faz({ t: 'mudarEvento', id: e.id, pct }), { min: -60, max: 100, passo: 5, dizer: (x) => `${x > 0 ? '+' : ''}${x}%` })))),
      el('div', { class: 'bloco' }, el('h3', { class: 'bloco__nome', texto: 'Debaixo do balcão' }), texto('Senha', () => loja().senha, (senha) => faz({ t: 'mudarLoja', senha })), el('p', { class: 'gr-nota', texto: 'Quem disser a senha no caderno da loja vê o que está escondido.' })),
      el('div', { class: 'bloco' }, el('h3', { class: 'bloco__nome', texto: 'Combinados' }), mundo.loja.encomendas.length + mundo.loja.fiados.length === 0 && el('p', { class: 'gr-nota', texto: 'Nenhuma encomenda nem conta pendurada.' }),
        mundo.loja.encomendas.map((e) => el('p', { class: 'gr-nota' }, `${mundo.pessoas[e.quem].nome} encomendou ${daMercadoria(mercadoria(mundo, e.m)).nome}. `, e.chegou ? 'Já chegou.' : `Chega no dia ${e.chega}.`)), mundo.loja.fiados.map((f) => el('p', { class: 'gr-nota', texto: `${mundo.pessoas[f.quem].nome} deve ${f.valor}, até o dia ${f.vence}.` }))),
    ]
  }
  function abaPessoas() {
    const da = (k) => nucleo.mundo.pessoas[k]
    return Object.keys(nucleo.mundo.pessoas).map((k, i) => el('div', { class: i ? 'bloco' : 'bloco bloco--primeiro' }, el('h3', { class: 'bloco__nome', texto: da(k).nome }),
      faixa('Amizade', () => da(k).amizade, (amizade) => faz({ t: 'mudarPessoa', quem: k, amizade }), { min: 0, max: 100, dizer: (x) => `${x}, ${degrauDaAmizade(x).toLowerCase()}` }),
      el('div', { class: 'duas duas--campos' }, el('label', { class: 'gr-campo' }, el('span', { class: 'gr-campo__rot', texto: 'Bolsa' }), numero(`Bolsa de ${da(k).nome}`, () => da(k).bolsa, (bolsa) => faz({ t: 'mudarPessoa', quem: k, bolsa }))), el('label', { class: 'gr-campo' }, el('span', { class: 'gr-campo__rot', texto: 'Lábia (bônus do dado)' }), numero(`Lábia de ${da(k).nome}`, () => da(k).labia, (labia) => faz({ t: 'mudarPessoa', quem: k, labia }), { max: 15 }))),
      segue(el('p', { class: 'gr-nota' }), () => (dividaDe(nucleo.mundo, k) ? `Deve ${dividaDe(nucleo.mundo, k)} aqui.` : 'Não deve nada aqui.'), (n, x) => { n.textContent = x }),
      botao({ class: 'gr-bt', k: `perdoa-${k}`, ao: { click: () => { faz({ t: 'mudarPessoa', quem: k, libera: true }); avisar(`Ele volta a conversar com ${da(k).nome}.`) } } }, 'Esquecer a briga de hoje')))
  }
  function abaEscolhas() {
    const e = (chave) => nucleo.mundo.escolhas[chave]
    return [
      el('p', { class: 'gr-nota', texto: 'De fábrica só vem ligado o simples. Ligue o que quiser e mude o valor.' }),
      el('div', { class: 'duas' }, botao({ class: 'gr-bt', k: 'tudo', ao: { click: () => faz({ t: 'trocarEscolhas', escolhas: tudoLigado() }) } }, 'Ligar tudo'), botao({ class: 'gr-bt', k: 'fabrica', disabled: igualAFabrica(nucleo.mundo.escolhas), ao: { click: () => faz({ t: 'trocarEscolhas', escolhas: deFabrica() }) } }, 'Voltar ao de fábrica')),
      GRUPOS.map((g) => el('div', { class: 'bloco' }, el('h3', { class: 'bloco__nome', texto: g }), ESCOLHAS.filter((x) => x.grupo === g).map((x) => el('div', { class: 'escolha' }, liga(x.nome, x.nota, () => e(x.chave).liga, (l) => faz({ t: 'configurar', chave: x.chave, liga: l })), x.valor && e(x.chave).liga && faixa(x.valor.nome, () => e(x.chave).valor, (valor) => faz({ t: 'configurar', chave: x.chave, valor }), { min: x.valor.min, max: x.valor.max, passo: x.valor.passo, sufixo: x.valor.sufixo }))))),
    ]
  }

  function pintar() {
    if (nucleo.tela !== 'mestre') return
    if (aberta && !mercadoria(nucleo.mundo, aberta)) aberta = null
    pintarMontar()
    pintarPalco()
    pintarConversas()
    pintarLado()
    for (const f of seguem) f()
  }
  return {
    no, pintar,
    montar() { palco.no.dataset.corte = CORTE; vidro.append(palco.no) },
    abrirAba(qual) { aba = qual },
    quadro() { const l = nucleo.mundo.leilao; if (l && l.fim === null) palco.acender(true, Math.max(0, Math.min(1, (l.apaga - nucleo.agora()) / (l.apaga - l.acende)))) },
  }
}
