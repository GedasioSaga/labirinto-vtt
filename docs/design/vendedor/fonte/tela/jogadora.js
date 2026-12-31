// A TELA DELA. Lê só o recorte: o que o mestre guarda não chega aqui. Pega com o mouse, olha de perto, põe na bandeja, pechincha e fecha.
import { CATEGORIAS } from '../conta/catalogo.js'
import { PALCO } from '../arte/cenarios.js'
import { pesoDaOferta } from '../conta/pechincha.js'
import { BANDEJA } from './palco.js'
import { copia, foto } from './fotos.js'
import { botao, el, foiMouse, icone, moedas, trocar } from './nucleo.js'

/** Destes bilhetes ela ouve o tranco antes de ler. */
const RECUSAS = new Set(['insulto', 'perdeu', 'defeitoFalso', 'periciaRuim'])
const FALAS = [['elogio', 'Elogiar o trabalho', 'Loja orgulhosa ou de bom coração amolece.'], ['defeito', 'Apontar o defeito', 'Só vale se você olhou de perto e achou.'], ['lote', 'Levar mais de um', 'Duas ou mais na bandeja.'], ['blefe', 'Ameaçar ir embora', 'Cedo demais, a loja não acredita.']]
/** Solta antes disto é clique, não arrasto. */
const FOLGA_DO_CLIQUE = 7
/** A coisa na mão não passa desta altura: maior que isso, ela tampa a bandeja. */
const NA_MAO = 190
const TEMPO_DO_DESFECHO = 1500
const TEMPO_DO_CARIMBO = 1100
/** O caixa: no fundo do balcão, embaixo da vitrine. É para lá que as moedas vão e de lá que elas vêm. */
const CAIXA = { x: -PALCO.esq - 40, y: 600, w: 80, h: 80 }
const mini = (c, lado) => foto(c, lado, lado, { modo: 'mini' })

export function criarJogadora(nucleo, palco, avisar) {
  const { movimento, som, vitrine } = palco
  let v = null
  let carta = null
  let oferta = null
  let caderno = false
  let fimDaConversa = null
  let bolsaNaTela = null
  let lanceDela = null
  let carimboAte = 0
  const voando = new Set()
  const [mochila, meio, fazeres] = [el('section', { class: 'mochila', 'aria-label': 'Sua mochila' }), el('section', { class: 'meio' }), el('section', { class: 'fazeres' })]
  const faixa = el('div', { class: 'faixa' }, mochila, meio, fazeres)
  const cartao = el('div', { class: 'carta', role: 'dialog', 'aria-label': 'Olhando de perto' })
  const livro = el('div', { class: 'caderno', role: 'dialog', 'aria-label': 'Caderno da loja' })
  const gente = el('div', { class: 'gente' })
  const lista = el('section', { class: 'listagem', 'aria-label': 'Mercadorias em lista' })
  const fechada = el('div', { class: 'fechada' })

  const quem = () => nucleo.quem
  const faz = (acao) => { const p = nucleo.fazer({ quem: quem(), ...acao }); if (p.erro) avisar(p.erro, 'ruim'); return p }
  const daVitrine = (id) => v.vitrine.find((x) => x.id === id)
  const quadroDe = (m) => vitrine.nichoDe(m)?.quadro ?? null
  const naBandeja = (id) => palco.bandeja.querySelector(`[data-id="${id}"]`)
  const naMochila = (id) => mochila.querySelector(`[data-id="${id}"]`)

  // ------------------------------------------------------------------ pôr e tirar, com o voo
  /** Faz a ação e leva a coisa de onde estava até onde foi parar. `de`: de onde sai; `chegada`: acha o lugar depois de repintar. */
  function levar(acao, quadro, id, de, chegada, voa) {
    if (!voa || !de || !quadro) { const p = faz(acao); if (!p.erro) som.tocar('pousa'); return !p.erro }
    const naMao = copia(quadro)
    voando.add(id)
    const p = faz(acao)
    if (p.erro) { voando.delete(id); return false }
    pintar()
    const destino = chegada()
    if (!destino) { voando.delete(id); som.tocar('pousa'); return true }
    destino.dataset.espera = ''
    som.tocar('pega')
    movimento.voar(naMao, de, movimento.lugarDe(destino), () => {
      voando.delete(id)
      const agora = chegada()
      if (agora) { delete agora.dataset.espera; movimento.receber(agora) }
      som.tocar('pousa')
    }, { arco: acao.solto ? 0 : 46, ms: acao.solto ? 170 : 330 })
    return true
  }
  const porNaBandeja = (m, quadro, de, voa, solto) => levar({ t: 'porNaBandeja', m, solto }, quadro, m, de, () => naBandeja(m), voa)
  const entregar = (id, quadro, de, voa, solto) => levar({ t: 'entregar', v: id, solto }, quadro, id, de, () => naBandeja(id), voa)
  function devolver(x, quadro, de, voa, solto) {
    const daLoja = x.lado === 'leva'
    return levar({ t: daLoja ? 'tirarDaBandeja' : 'desentregar', [daLoja ? 'm' : 'v']: x.id, solto }, quadro, `volta-${x.id}`, de, () => (daLoja ? quadroDe(x.id) : naMochila(x.id)), voa)
  }

  // ------------------------------------------------------------------ o arrasto
  let puxando = null
  // o clique que o navegador manda logo depois de soltar não conta
  let semCliqueAte = 0
  palco.no.addEventListener('click', (e) => { if (performance.now() < semCliqueAte) { e.stopPropagation(); e.preventDefault() } }, true)
  /** `coisa`: { lado, id, linha?, preso }. `no`: de onde ela sai, com o quadro dela dentro. */
  function comecar(e, no, coisa) {
    if (e.button !== 0 || puxando || nucleo.tela !== 'jogadora') return
    puxando = { ...coisa, no, dedo: e.pointerId, x: e.clientX, y: e.clientY, foto: null }
    no.setPointerCapture(e.pointerId)
  }
  /** O ponto da tela na régua do palco, contando do canto da camada. */
  function noPalco(e) { const r = palco.voo.getBoundingClientRect(); return { x: (e.clientX - r.left) / palco.escala(), y: (e.clientY - r.top) / palco.escala() } }
  /** Onde a coisa na mão está, com o dedo um pouco abaixo do meio dela. */
  function naMao({ larg, alt }, p) { const s = Math.min(1, NA_MAO / alt); return { s, x: p.x - (larg * s) / 2, y: p.y - alt * s * 0.6, w: larg * s, h: alt * s } }
  palco.no.addEventListener('pointermove', (e) => {
    if (!puxando || e.pointerId !== puxando.dedo) return
    if (!puxando.foto) {
      if (puxando.preso || Math.hypot(e.clientX - puxando.x, e.clientY - puxando.y) < FOLGA_DO_CLIQUE) return
      puxando.foto = copia(puxando.no.querySelector('canvas'))
      puxando.caixa = el('div', { class: 'voo__coisa voo__coisa--mao' }, puxando.foto)
      palco.voo.append(puxando.caixa)
      puxando.no.dataset.puxada = ''
      palco.cena.dataset.puxando = puxando.lado
      fecharCarta()
      som.tocar('pega')
    }
    const p = noPalco(e)
    const m = naMao(puxando.foto, p)
    puxando.caixa.style.transform = `translate(${m.x}px, ${m.y}px) scale(${m.s})`
    palco.cena.dataset.alvo = soltaNaBandeja(p) ? 'bandeja' : ''
  })
  const soltaNaBandeja = (p) => p.x > BANDEJA.x - PALCO.esq && p.x < BANDEJA.x - PALCO.esq + BANDEJA.w && p.y > BANDEJA.y && p.y < BANDEJA.y + BANDEJA.h
  function soltar(e, valeu) {
    if (!puxando || e.pointerId !== puxando.dedo) return
    const x = puxando
    puxando = null
    if (!x.foto) return
    const p = noPalco(e)
    const de = naMao(x.foto, p)
    x.caixa.remove()
    delete x.no.dataset.puxada
    delete palco.cena.dataset.puxando
    delete palco.cena.dataset.alvo
    semCliqueAte = performance.now() + 60
    const dentro = soltaNaBandeja(p)
    const foi = valeu && (x.lado === 'loja' ? dentro && porNaBandeja(x.id, x.foto, de, true, true) : x.lado === 'mochila' ? dentro && entregar(x.id, x.foto, de, true, true) : !dentro && devolver(x.linha, x.foto, de, true, true))
    if (foi || !x.no.isConnected) return
    const casa = x.no.querySelector('canvas')
    casa.dataset.espera = ''
    movimento.voar(x.foto, de, movimento.lugarDe(casa), () => { delete casa.dataset.espera }, { arco: 0, ms: 200 })
  }
  palco.no.addEventListener('pointerup', (e) => soltar(e, true))
  palco.no.addEventListener('pointercancel', (e) => soltar(e, false))

  // ------------------------------------------------------------------ a vitrine
  const nichoDoEvento = (e) => (nucleo.tela === 'jogadora' ? e.target.closest('.nicho')?.dataset.m : undefined)
  palco.cena.addEventListener('click', (e) => {
    const m = nichoDoEvento(e)
    if (m) abrirCarta(m)
    // O caminho do clique, e não o alvo: abrir a carta refaz a lista, e o botão clicado já saiu da página.
    else if (carta && !e.composedPath().some((x) => x === cartao || x === lista)) fecharCarta()
  })
  vitrine.no.addEventListener('pointerdown', (e) => {
    const id = nichoDoEvento(e)
    if (!id || !v) return
    const m = daVitrine(id)
    comecar(e, vitrine.nichoDe(id).querySelector('.peca'), { lado: 'loja', id, preso: m.acabou || m.barrado || v.tem.leilao || conversando() })
  })
  let olhando = null
  palco.cena.addEventListener('pointerover', (e) => {
    if (!v?.aberta || nucleo.tela !== 'jogadora') return
    const m = nichoDoEvento(e) ?? carta
    if (m === olhando) return
    olhando = m
    nucleo.fazer({ t: 'olhar', quem: quem(), m: m ?? undefined })
  })

  function pintarVitrine() {
    vitrine.mostrar({
      prateleiras: v.loja.prateleiras, porPagina: v.loja.porPagina, soComVarias: true,
      convite: { chave: 'dela', fazer: () => el('p', { class: 'convite', texto: 'A vitrine está vazia. Volte daqui a pouco.' }) },
      pecas: v.vitrine.map((m) => {
        // A última, se está com ela, saiu da prateleira: o lugar fica vazio.
        const levou = m.minha > 0 && m.resta < 1
        const aviso = m.barrado ? 'hoje não' : m.encomendada ? 'encomendada' : levou ? 'na bandeja' : m.com ? `com ${m.com}` : m.acabou ? (v.leilao?.m === m.id && v.leilao.fim === null ? 'no lance' : 'acabou') : null
        return {
          id: m.id, coisa: m, expor: m.expor, destaque: m.destaque, prateleira: m.prateleira,
          estado: m.barrado || m.acabou || levou ? 'fora' : 'livre', tom: aviso ? 'aviso' : m.doBalcao ? 'segredo' : m.novidade ? 'novidade' : '',
          rotulo: `${m.nome}, ${aviso ?? `${m.preco} moedas`}. Olhar de perto.`,
          plaqueta: { chave: ['dela', m.nome, aviso, m.preco, m.resta], fazer: () => [el('span', { class: 'plaqueta__nome', texto: m.nome }), aviso ? el('span', { class: 'plaqueta__aviso', texto: aviso }) : el('span', { class: 'plaqueta__preco' }, moedas(m.preco), m.resta > 1 && el('small', { texto: m.resta > 5 ? 'vários' : `×${m.resta}` }))] },
          marca: { chave: ['dela', m.novidade], fazer: () => m.novidade && el('span', { class: 'fita', texto: 'novidade' }) },
        }
      }),
    })
    trocar(gente, [v.gente, v.fila], () => v.gente.map((g) => {
      const vez = v.fila?.atendida === g.nome
      return el('div', { class: 'pessoa', 'data-vez': vez }, el('i', { class: 'pessoa__disco', style: { '--cor': `var(--de-${g.id})` }, texto: g.nome[0] }), el('span', {}, el('b', { texto: g.nome }), el('small', { texto: v.fila ? (vez ? 'no balcão' : 'espera a vez') : 'também está aqui' })))
    }))
  }

  // ------------------------------------------------------------------ olhar de perto
  function abrirCarta(m) {
    if (!v.aberta) return
    if (conversando()) { lembrarDaConversa(); return }
    if (carta === m) { fecharCarta(); return }
    carta = m
    caderno = false
    nucleo.fazer({ t: 'olhar', quem: quem(), m, perto: true })
    pintar()
    const nicho = nucleo.lista ? null : vitrine.nichoDe(m)
    const lugar = nicho && movimento.lugarDe(nicho)
    cartao.dataset.lado = lugar === null ? 'lista' : lugar.x + lugar.w / 2 + PALCO.esq > 0 ? 'esquerda' : 'direita'
    if (nucleo.calmo || lugar === null) cartao.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease' })
    else {
      const c = movimento.lugarDe(cartao)
      cartao.style.transformOrigin = `${lugar.x + lugar.w / 2 - c.x}px ${lugar.y + lugar.h / 2 - c.y}px`
      cartao.animate([{ opacity: 0, transform: 'scale(0.94)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
    }
    som.tocar('pega', 0.6)
    cartao.querySelector('[data-k="por"], [data-k="fechar"]')?.focus({ preventScroll: true })
  }
  /** Com a balança na mesa nada se pega: diz por quê e mostra a saída, em vez de não responder ao clique. */
  function lembrarDaConversa() {
    const saida = fazeres.querySelector('[data-k="largar"]')
    if (!saida) return
    avisar('Há uma pechincha aberta. Para sair dela, aperte “Deixar no preço da etiqueta”.')
    movimento.recusar(saida)
  }
  function fecharCarta() {
    if (carta === null) return
    const volta = vitrine.nichoDe(carta)?.querySelector('.peca')
    carta = null
    nucleo.fazer({ t: 'olhar', quem: quem() })
    pintar()
    if (document.activeElement === document.body) volta?.focus({ preventScroll: true })
  }
  function pintarCarta() {
    const m = daVitrine(carta)
    cartao.hidden = !m
    if (!m) { carta = null; return }
    trocar(cartao, [m, v.tem, v.leilao?.fim, v.eu.bolsa, palco.escala()], () => {
      const c = m.compara
      const linha = ({ nome, valor, antes }) => {
        const d = valor - antes
        return el('li', { 'data-tom': d > 0 ? 'bom' : d < 0 ? 'ruim' : '' }, el('span', { texto: nome }), el('b', { texto: String(valor) }), c.com && el('em', { texto: d === 0 ? 'igual' : d > 0 ? `+${d}` : `−${-d}` }))
      }
      const podeLevar = !m.acabou && !m.barrado
      const retrato = el('div', { class: 'carta__foto' }, foto(m, 268, 268, { modo: 'livre', jeito: m.expor }))
      return [
        botao({ class: 'carta__x', k: 'fechar', 'aria-label': 'Fechar', ao: { click: fecharCarta } }, icone('fechar')),
        retrato,
        el('div', { class: 'carta__texto' },
          el('h2', { texto: m.nome }), el('small', { class: 'carta__tipo', texto: CATEGORIAS[m.tipo] ?? '' }), m.texto !== '' && el('p', { class: 'carta__fala', texto: m.texto }), m.serve !== '' && el('p', { class: 'carta__serve' }, el('b', { texto: 'Para que serve: ' }), m.serve),
          c && el('div', { class: 'carta__compara' }, el('p', { texto: c.com ? `Comparando com o que você usa: ${c.com}` : 'Você não usa nada parecido.' }), el('ul', {}, c.linhas.map(linha))),
          m.defeito && el('p', { class: 'carta__defeito' }, el('b', { texto: 'De perto: ' }), `${m.defeito}.`, v.tem.pechincha && el('span', { texto: ' Serve de argumento na pechincha.' }))),
        el('div', { class: 'carta__pe' }, moedas(m.preco, 'moedas--grande'),
          v.tem.leilao ? botao({ class: 'bt bt--forte', k: 'por', disabled: m.acabou || (v.leilao !== null && v.leilao.fim === null), ao: { click: () => { const p = nucleo.fazer({ t: 'abrirLote', m: m.id }); if (p.erro) avisar(p.erro, 'ruim'); else fecharCarta() } } }, 'Pedir este lote')
            : podeLevar && botao({ class: 'bt bt--forte', k: 'por', ao: { click: (e) => { const q = retrato.firstChild; if (porNaBandeja(m.id, q, movimento.lugarDe(q), foiMouse(e))) fecharCarta() } } }, m.minha ? 'Pôr mais uma' : 'Pôr na bandeja'),
          m.com && v.tem.disputa && botao({ class: 'bt bt--forte', k: 'disputar', ao: { click: () => { if (!faz({ t: 'disputar', m: m.id }).erro) fecharCarta() } } }, `Disputar com ${m.com}`),
          m.acabou && !m.com && v.tem.encomenda && !m.encomendada && botao({ class: 'bt', k: 'encomendar', ao: { click: () => { if (!faz({ t: 'encomendar', m: m.id }).erro) fecharCarta() } } }, 'Encomendar'),
          m.barrado && el('span', { class: 'carta__nao', texto: 'Hoje a loja não vende isto para você.' })),
      ]
    })
  }

  // ------------------------------------------------------------------ a bandeja e a mochila
  function pintarBandeja() {
    palco.bandeja.hidden = v.tem.leilao
    if (v.tem.leilao) return
    const preso = conversando()
    palco.servir(v.bandeja.leva, v.bandeja.entrega, {
      vazia: 'Arraste para cá o que quiser levar',
      peca: (x, lugar, f) => {
        const b = botao({ class: 'posta', k: `posta-${x.id}`, style: lugar, 'aria-label': `${x.nome}, ${x.n}. ${x.lado === 'leva' ? 'Devolver à prateleira' : 'Guardar na mochila'}.`, ao: { click: (e) => { if (!conversando()) devolver(x, f, movimento.lugarDe(f), foiMouse(e)) }, pointerdown: (e) => comecar(e, b, { lado: 'bandeja', id: x.id, linha: x, preso: preso || conversando() }) } },
          f, x.n > 1 && el('span', { class: 'posta__n', texto: `×${x.n}` }), el('span', { class: 'posta__preco', 'data-lado': x.lado, 'data-combinada': x.combinada, texto: x.lado === 'leva' ? String(x.preco) : `+${x.paga}` }))
        b.dataset.id = x.id
        if (voando.has(x.id)) b.dataset.espera = ''
        return b
      },
    })
  }
  /** Por que ela não pode entregar isto agora, ou nada. */
  const porQueNao = (x) => (x.usa ? 'em uso' : !v.tem.vender ? '' : x.qtd - x.entregue < 1 ? 'na bandeja' : x.paga === 0 ? 'a loja não quer' : null)
  function daMochila(x) {
    const nao = porQueNao(x)
    const b = botao({ class: 'coisa', k: `coisa-${x.id}`, title: `${x.nome}${v.tem.vender ? `: ${nao ?? `a loja paga ${x.paga}`}` : ''}`, 'aria-disabled': nao !== null, 'aria-label': `${x.nome}, ${x.qtd}. ${nao ?? `A loja paga ${x.paga}. Pôr na bandeja.`}`, ao: {
      click: (e) => {
        if (conversando()) return
        if (nao === null) entregar(x.id, b.firstChild, movimento.lugarDe(b), foiMouse(e))
        else if (v.tem.vender && x.usa) avisar('Tire do corpo antes de vender.', 'ruim')
        else if (v.tem.vender && x.paga === 0 && x.qtd > x.entregue) { faz({ t: 'entregar', v: x.id }); movimento.recusar(b) }
      },
      pointerdown: (e) => comecar(e, b, { lado: 'mochila', id: x.id, preso: nao !== null || conversando() }),
    } }, mini(x, 62), x.qtd > 1 && el('span', { class: 'coisa__n', texto: `×${x.qtd}` }))
    b.dataset.id = x.id
    b.dataset.usa = x.usa
    return b
  }
  function pintarMochila() {
    trocar(mochila, [v.mochila, v.eu, v.tem.vender, v.tem.leilao, conversando(), palco.escala()], () => [
      el('header', { class: 'mochila__topo' }, el('h2', { texto: `Mochila de ${v.eu.nome}` }), v.eu.amizade && el('span', { class: 'mochila__amizade', texto: v.eu.amizade }), el('div', { class: 'bolsa', 'aria-label': `Bolsa: ${v.eu.bolsa} moedas` }, el('i', { class: 'moeda' }), el('b', { texto: String(bolsaNaTela ?? v.eu.bolsa) }))),
      el('div', { class: 'mochila__coisas' }, v.mochila.map(daMochila)),
    ])
  }

  // ------------------------------------------------------------------ a conta e o que fazer com ela
  const conversando = () => v?.negocio != null
  const nadaNaBandeja = () => v.bandeja.leva.length + v.bandeja.entrega.length === 0
  function pintarConta() {
    const { conta: c, bandeja: b } = v
    const vazia = nadaNaBandeja()
    meio.dataset.modo = 'conta'
    const nome = v.loja.nome || 'Bem-vinda à loja'
    trocar(meio, ['conta', c, vazia, v.acordo, v.tem, v.eu, nome], () => v.tem.leilao
      ? el('div', { class: 'nota nota--vazia' }, el('h2', { texto: 'Leilão à luz de vela' }), el('p', { texto: 'Clique numa coisa e peça o lote. Quem tiver o maior lance quando a vela apagar leva.' }))
      : vazia
      ? el('div', { class: 'nota nota--vazia' }, el('h2', { texto: nome }), el('p', { texto: 'Clique numa coisa para olhar de perto. Arraste para a bandeja o que quiser levar.' }), v.tem.vender && el('p', { texto: 'Para vender, ponha na bandeja algo da sua mochila.' }))
      : el('div', { class: 'nota' },
        b.leva.length > 0 && el('p', { class: 'nota__linha' }, el('span', { texto: `Você leva ${quantas(b.leva)}` }), el('i'), v.acordo?.lado === 'compra' && c.leva < c.etiqueta && el('s', { texto: String(c.etiqueta) }), el('b', { texto: String(c.leva) })),
        b.entrega.length > 0 && el('p', { class: 'nota__linha' }, el('span', { texto: `Você entrega ${quantas(b.entrega)}` }), el('i'), el('b', { texto: `−${c.entrega}` })),
        el('p', { class: 'nota__total' }, el('span', { texto: c.saldo > 0 ? 'A pagar' : c.saldo < 0 ? 'Você recebe' : 'Troca certa' }), moedas(Math.abs(c.saldo), 'moedas--grande')),
        el('p', { class: 'nota__sobra', 'data-falta': c.sobra < 0 }, c.sobra < 0 ? `Faltam ${-c.sobra} na bolsa` : `Na bolsa ${v.eu.bolsa}, sobram ${c.sobra}`, c.poupou > 0 && el('em', { texto: `poupou ${c.poupou}` }))))
  }
  const quantas = (linhas) => { const n = linhas.reduce((s, l) => s + l.n, 0); return n === 1 ? linhas[0].nome.toLowerCase() : `${n} coisas` }
  function pintarFazeres() {
    const { conta: c, bandeja: b } = v
    const vazia = nadaNaBandeja()
    const espera = v.fila && !v.fila.minhaVez
    const novas = v.encomendas.filter((e) => e.chegou).length + (v.eu.deve > 0 ? 1 : 0)
    const temCaderno = v.tem.encomenda || v.tem.fiado || v.tem.recompra || v.tem.senha
    const compra = b.leva.length > 0
    const valePechincha = v.tem.pechincha && !vazia && !espera && !v.acordo && (compra ? b.leva.some((x) => !daVitrine(x.m)?.conversado) : true) && (compra ? c.etiqueta : c.entrega) >= 4 && (!compra || v.eu.bolsa >= Math.floor(c.etiqueta * 0.5))
    trocar(fazeres, [v.tem.leilao, c.saldo, c.sobra, vazia, espera, v.fila, temCaderno, novas, caderno, valePechincha, v.tem.fiado, v.tem.pericia], () => [
      espera && v.fila.lugar > 0 && el('p', { class: 'fazeres__fila', texto: `${v.fila.atendida ?? 'Alguém'} está no balcão. Escolha com calma, sua vez é a ${v.fila.lugar + 1}ª.` }),
      !v.tem.leilao && botao({ class: 'bt bt--forte bt--alto', k: 'pagar', disabled: vazia || espera || c.sobra < 0, ao: { click: () => pagar(false) } }, c.saldo > 0 ? ['Pagar ', moedas(c.saldo)] : c.saldo < 0 ? ['Vender e receber ', moedas(-c.saldo)] : vazia ? 'Pagar' : 'Trocar'),
      v.tem.pechincha && botao({ class: 'bt bt--alto', k: 'pechinchar', disabled: !valePechincha, ao: { click: abrirConversa } }, icone(v.tem.pericia ? 'dado' : 'boca'), 'Pechinchar'),
      el('div', { class: 'fazeres__pe' },
        v.tem.fiado && c.saldo > 0 && !espera && botao({ class: 'bt bt--leve', k: 'fiado', ao: { click: () => pagar(true) } }, 'Pendurar a conta'),
        temCaderno && botao({ class: 'bt bt--leve', k: 'caderno', 'aria-expanded': caderno, ao: { click: () => { caderno = !caderno; fecharCarta(); pintar() } } }, icone('caderno'), 'Caderno', novas > 0 && el('b', { class: 'conta-nova', texto: String(novas) })),
        v.fila?.minhaVez && v.gente.length > 0 && botao({ class: 'bt bt--leve', k: 'vez', ao: { click: () => faz({ t: 'passarAVez' }) } }, 'Passar a vez'),
        botao({ class: 'bt bt--leve', k: 'sair', ao: { click: () => { fecharCarta(); caderno = false; faz({ t: 'sair' }); som.tocar('porta') } } }, icone('porta'), 'Sair')),
    ])
  }
  function pagar(fiado) {
    const { saldo } = v.conta
    const saem = [...v.bandeja.leva.map((x) => ({ no: naBandeja(x.m), compra: true })), ...v.bandeja.entrega.map((x) => ({ no: naBandeja(x.v), compra: false }))].filter((x) => x.no).map((x) => { const q = x.no.querySelector('canvas'); return { compra: x.compra, foto: copia(q), de: movimento.lugarDe(q) } })
    const bolsa = movimento.lugarDe(mochila.querySelector('.bolsa'))
    const comprou = v.bandeja.leva.length > 0
    bolsaNaTela = v.eu.bolsa
    if (faz({ t: 'fechar', fiado }).erro) { bolsaNaTela = null; return }
    fecharCarta()
    const alvo = movimento.lugarDe(mochila.querySelector('.mochila__coisas'))
    for (const x of saem) movimento.voar(x.foto, x.de, x.compra ? { x: alvo.x + alvo.w / 2 - 34, y: alvo.y + 20, w: 68, h: 68 } : CAIXA, () => {}, { ms: 380 })
    carimboAte = performance.now() + TEMPO_DO_CARIMBO
    palco.carimbar(comprou ? 'Vendido' : 'Comprado')
    setTimeout(() => nucleo.avisar(), TEMPO_DO_CARIMBO + 20)
    const cai = () => { som.tocar(Math.abs(saldo) > 30 ? 'punhado' : 'moeda'); contarBolsa(v.eu.bolsa) }
    if (saldo === 0 || fiado) { contarBolsa(v.eu.bolsa); som.tocar('pousa') } else if (saldo > 0) movimento.jogarMoedas(saldo, bolsa, CAIXA, cai)
    else movimento.jogarMoedas(-saldo, CAIXA, bolsa, cai)
  }
  /** O número da bolsa anda até o valor novo, em um terço de segundo. */
  function contarBolsa(para) {
    const de = bolsaNaTela ?? para
    const alvo = () => mochila.querySelector('.bolsa b')
    if (nucleo.calmo || de === para) { bolsaNaTela = null; if (alvo()) alvo().textContent = String(para); return }
    const t0 = performance.now()
    const passo = (t) => {
      const p = Math.min(1, (t - t0) / 340)
      bolsaNaTela = p < 1 ? Math.round(de + (para - de) * (1 - (1 - p) ** 3)) : null
      if (alvo()) alvo().textContent = String(bolsaNaTela ?? para)
      if (p < 1) requestAnimationFrame(passo)
    }
    requestAnimationFrame(passo)
  }

  // ------------------------------------------------------------------ o caderno: encomenda, fiado, o que vendeu hoje e a senha
  function pintarCaderno() {
    livro.hidden = !caderno
    if (!caderno) return
    trocar(livro, [v.encomendas, v.eu.deve, v.recompra, v.tem, v.dia], () => [
      botao({ class: 'carta__x', k: 'fecharCaderno', 'aria-label': 'Fechar o caderno', ao: { click: () => { caderno = false; pintar() } } }, icone('fechar')),
      el('h2', { texto: 'Caderno da loja' }),
      v.tem.encomenda && el('div', { class: 'caderno__parte' }, el('h3', { texto: 'Encomendas' }), v.encomendas.length === 0 ? el('p', { texto: 'Nenhuma. Quando algo acabar, olhe de perto e encomende.' }) : v.encomendas.map((e) => el('p', { class: 'caderno__linha' }, mini(e, 44), el('span', {}, el('b', { texto: e.nome }), e.chegou ? ` chegou. Faltam ${e.resta} para levar.` : ` chega em ${e.faltam === 1 ? '1 dia' : `${e.faltam} dias`}.`), e.chegou && botao({ class: 'bt bt--papel', k: `busca-${e.m}`, ao: { click: () => faz({ t: 'buscarEncomenda', m: e.m }) } }, `Pagar ${e.resta} e levar`)))),
      v.tem.fiado && el('div', { class: 'caderno__parte' }, el('h3', { texto: 'Conta pendurada' }), v.eu.deve === 0 ? el('p', { texto: 'Você não deve nada aqui.' }) : el('p', { class: 'caderno__linha' }, el('span', { texto: `Você deve ${v.eu.deve}. A loja lembra quando você entrar.` }), botao({ class: 'bt bt--papel', k: 'quitar', ao: { click: () => faz({ t: 'pagarFiado' }) } }, `Pagar ${v.eu.deve}`))),
      v.tem.recompra && el('div', { class: 'caderno__parte' }, el('h3', { texto: 'Vendido hoje' }), v.recompra.length === 0 ? el('p', { texto: 'O que você vender aqui pode voltar hoje, pelo mesmo valor.' }) : v.recompra.map((x) => el('p', { class: 'caderno__linha' }, mini(x, 44), el('span', {}, el('b', { texto: x.nome }), x.n > 1 ? ` (${x.n})` : ''), botao({ class: 'bt bt--papel', k: `volta-${x.id}`, ao: { click: () => faz({ t: 'pegarDeVolta', r: x.id }) } }, `Pegar de volta por ${x.valor}`)))),
      v.tem.senha && el('form', { class: 'caderno__parte caderno__senha', ao: { submit: (e) => { e.preventDefault(); const campo = e.target.elements.senha; faz({ t: 'dizerSenha', texto: campo.value }); campo.value = '' } } }, el('label', { for: 'senha', texto: 'Dizer uma palavra baixinho' }), el('input', { id: 'senha', name: 'senha', class: 'campo-papel', autocomplete: 'off', maxlength: 40, k: 'senha' }), botao({ class: 'bt bt--papel', type: 'submit', k: 'dizerSenha' }, 'Dizer')),
    ])
  }

  // ------------------------------------------------------------------ a pechincha
  function abrirConversa() {
    fecharCarta()
    caderno = false
    if (faz({ t: 'abrirPechincha' }).erro) return
    const n = nucleo.recorte().negocio
    oferta = n.lado === 'compra' ? Math.min(v.eu.bolsa, Math.max(1, Math.round(n.etiqueta * 0.85))) : Math.round(n.etiqueta * 1.15)
    palco.tocarSineta()
    pintar()
    meio.querySelector('input')?.focus({ preventScroll: true })
  }
  const daRegua = (n) => (n.lado === 'compra' ? { de: Math.max(1, Math.floor(n.etiqueta * 0.5)), ate: n.etiqueta } : { de: n.etiqueta, ate: Math.max(n.etiqueta + 2, Math.ceil(n.etiqueta * 1.7)) })
  /** A balança responde à mão dela; com essa ajuda desligada, só responde ao que já foi oferecido. */
  function porNaBalanca(n) {
    const valor = n.fim === 'aceito' ? n.valor : oferta ?? 0
    const conta = v.tem.balanca ? valor : n.oferta
    const peso = n.fim === 'aceito' || conta === null || v.tem.pericia ? 0 : n.fim === 'perdeu' ? 1 : pesoDaOferta(n, conta)
    palco.pesar({ peso: n.lado === 'compra' ? peso : -peso, moedas: v.tem.pericia ? 0 : valor, coisas: n.coisas })
  }
  function mexerNaOferta(valor, n) {
    const { de, ate } = daRegua(n)
    const cabe = n.lado === 'compra' ? Math.min(ate, v.eu.bolsa) : ate
    oferta = Math.max(de, Math.min(cabe, Math.round(valor)))
    const p = (x) => `${((x - de) / Math.max(1, ate - de)) * 100}%`
    const no = meio.querySelector('.regua')
    no.style.setProperty('--dela', p(oferta))
    no.style.setProperty('--loja', p(n.pedido))
    no.querySelector('input').value = String(oferta)
    no.querySelector('.regua__dela b').textContent = String(oferta)
    const d = Math.round((Math.abs(n.etiqueta - oferta) / n.etiqueta) * 100)
    no.querySelector('.regua__dela span').textContent = oferta === v.eu.bolsa && n.lado === 'compra' ? 'tudo o que você tem' : d === 0 ? 'o preço da loja' : n.lado === 'compra' ? `${d}% a menos` : `${d}% a mais`
    const b = fazeres.querySelector('[data-k="oferecer"] .moedas span')
    if (b) b.textContent = String(oferta)
    porNaBalanca(n)
  }
  /** O preço da loja que estava na régua, para a marca saber de onde sair. */
  let pedidoNaTela = null
  function pintarConversa() {
    const n = v.negocio
    const dado = v.tem.pericia
    const acabou = n.fim !== null
    const compra = n.lado === 'compra'
    meio.dataset.modo = 'conversa'
    const atual = n.fim === 'aceito' ? n.valor : n.pedido
    const jaPediu = [n.etiqueta, ...n.marcas.filter((x) => x.de === 'loja').map((x) => x.valor)].filter((x, i, a) => x !== a[i - 1])
    if (jaPediu.at(-1) === atual) jaPediu.pop()
    palco.etiquetar({ rotulo: compra ? 'a loja pede' : 'a loja paga', valor: atual, antes: jaPediu, final: n.ultima && !acabou })
    palco.carimbar(n.fim === 'aceito' ? 'Fechado' : n.fim === 'perdeu' ? 'Hoje não' : null, n.fim === 'aceito' ? 'bom' : 'ruim')
    const nova = trocar(meio, ['conversa', n.pedido, n.marcas, n.fim, n.valor, n.pensando, n.ultima, dado, v.eu.labia], () => {
      if (acabou) {
        const poupou = Math.abs(n.etiqueta - (n.valor ?? n.etiqueta))
        return el('div', { class: 'desfecho', 'data-fim': n.fim }, el('strong', { texto: n.fim === 'aceito' ? `Fechado por ${n.valor}` : n.fim === 'perdeu' ? 'A conversa acabou' : 'Ficou no preço da etiqueta' }), el('span', { texto: n.fim === 'aceito' ? (poupou > 0 ? (compra ? `Você poupou ${poupou}.` : `Você ganhou ${poupou} a mais.`) : 'No preço da loja.') : n.fim === 'perdeu' ? (compra ? 'Hoje a loja não vende isto para você.' : 'Hoje a loja não compra isto de você.') : 'O dado não ajudou.' }))
      }
      if (dado) return el('div', { class: 'jogada' }, el('p', { texto: `Um dado de 20 lados, mais ${v.eu.labia} da sua lábia. O resultado decide o desconto.` }), el('output', { class: 'jogada__dado', texto: '?' }))
      const { de, ate } = daRegua(n)
      const p = (x) => `${((x - de) / Math.max(1, ate - de)) * 100}%`
      return el('div', { class: 'regua' },
        el('div', { class: 'regua__loja' }, el('span', { texto: n.pensando ? 'a loja está pensando' : compra ? 'a loja pede' : 'a loja paga' }), el('b', { texto: String(n.pedido) })),
        el('div', { class: 'regua__trilho' }, n.marcas.slice(0, -1).map((x) => el('i', { class: 'regua__risco', 'data-de': x.de, style: { left: p(Math.max(de, Math.min(ate, x.valor))) } }))),
        el('input', { type: 'range', min: de, max: ate, step: 1, valor: oferta, k: 'oferta', 'aria-label': 'Quanto você oferece', disabled: n.pensando, ao: { input: (e) => mexerNaOferta(Number(e.target.value), v.negocio), keydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); oferecer() } }, wheel: (e) => { e.preventDefault(); mexerNaOferta(oferta + (e.deltaY < 0 ? 1 : -1), v.negocio) } } }),
        el('div', { class: 'regua__dela' }, el('b', { texto: String(oferta) }), el('span')),
        el('div', { class: 'regua__pontas' }, el('span', { texto: String(de) }), el('span', { texto: String(ate) })))
    })
    if (acabou || dado) porNaBalanca(n)
    else {
      mexerNaOferta(oferta, n)
      // A marca da loja desliza do preço de antes até o de agora: é o que mostra quem cedeu.
      const { de, ate } = daRegua(n)
      if (nova && pedidoNaTela !== null && pedidoNaTela !== n.pedido && !nucleo.calmo) {
        const regua = meio.querySelector('.regua')
        const anda = [{ transform: `translateX(${((pedidoNaTela - n.pedido) / Math.max(1, ate - de)) * regua.clientWidth}px)` }, { transform: 'none' }]
        const jeito = { duration: 280, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' }
        regua.querySelector('.regua__loja').animate(anda, jeito)
        regua.animate(anda, { ...jeito, pseudoElement: '::after' })
      }
    }
    pedidoNaTela = acabou ? null : n.pedido
    trocar(fazeres, ['conversa', n.pedido, n.fim, n.pensando, dado, n.usou, n.quantas > 1, n.defeito, v.tem.conversa, v.eu.bolsa], () => {
      if (acabou) return null
      const falas = el('div', { class: 'ditos' }, v.tem.conversa && !dado && FALAS.map(([id, nome, dica]) => {
        const some = (n.usou[id] && id !== 'blefe') || (id === 'defeito' && n.defeito === null && n.lado === 'venda')
        return !some && botao({ class: 'dito', k: `dito-${id}`, disabled: n.pensando, title: id === 'defeito' && n.defeito ? n.defeito : dica, ao: { click: () => faz({ t: 'dizer', fala: id }) } }, nome, id === 'defeito' && n.defeito && el('i', { class: 'dito__ponto', title: 'Você achou um defeito' }))
      }))
      return [
        dado ? botao({ class: 'bt bt--forte bt--alto', k: 'rolar', ao: { click: rolar } }, icone('dado'), 'Jogar o dado')
          : botao({ class: 'bt bt--forte bt--alto', k: 'oferecer', disabled: n.pensando, ao: { click: oferecer } }, 'Oferecer ', moedas(oferta)),
        !dado && botao({ class: 'bt bt--alto', k: 'aceitar', disabled: n.pensando || (compra && n.pedido > v.eu.bolsa), ao: { click: () => faz({ t: 'aceitarPedido' }) } }, `Aceitar ${n.pedido}`),
        falas,
        botao({ class: 'bt bt--leve', k: 'largar', ao: { click: () => { faz({ t: 'largarPechincha' }) } } }, 'Deixar no preço da etiqueta'),
      ]
    })
    if (nova && acabou && fimDaConversa === null) fimDaConversa = setTimeout(() => { fimDaConversa = null; if (nucleo.recorte().negocio?.fim != null) nucleo.fazer({ t: 'largarPechincha', quem: quem() }) }, TEMPO_DO_DESFECHO)
  }
  const oferecer = () => faz({ t: 'oferecer', valor: oferta })
  function rolar() {
    const d = faz({ t: 'rolar' }).eventos.find((e) => e.t === 'dado')
    if (d) avisar(`Dado ${d.dado}, mais ${d.bonus}: ${d.dado + d.bonus}.`)
  }

  // ------------------------------------------------------------------ o lance: leilão da casa ou disputa pelo último
  function pintarLance() {
    const l = v.leilao
    meio.dataset.modo = 'lance'
    if (lanceDela !== null && lanceDela < l.minimo) lanceDela = null
    const proximo = lanceDela ?? l.minimo
    trocar(meio, ['lance', l.preco, l.dono, l.meu, l.fim, l.historico.length], () => el('div', { class: 'lance', 'data-meu': l.meu },
      el('h2', { texto: l.nome }), el('p', { class: 'lance__preco' }, moedas(l.preco, 'moedas--grande'), el('span', { texto: l.fim === 'ninguem' ? 'Ninguém quis.' : l.fim === 'vendido' ? `Levou: ${l.meu ? 'você' : l.dono}` : l.dono === null ? 'preço de abertura' : l.meu ? 'o maior lance é seu' : `lance de ${l.dono}` })),
      el('ol', { class: 'lance__antes' }, l.historico.slice(-5, -1).reverse().map((h) => el('li', { texto: `${h.nome}, ${h.valor}` })))))
    trocar(fazeres, ['lance', l.minimo, l.meu, l.posso, l.fim, proximo, v.eu.bolsa], () => {
      if (l.fim !== null) return botao({ class: 'bt bt--alto', k: 'proximo', ao: { click: () => { nucleo.fazer({ t: 'guardarLote' }) } } }, 'Voltar à loja')
      if (!l.posso) return el('p', { class: 'fazeres__fila', texto: 'Este lance é de outras pessoas.' })
      const dar = (valor) => () => { lanceDela = null; if (!faz({ t: 'lance', valor }).erro) som.tocar('lance') }
      return [
        botao({ class: 'bt bt--forte bt--alto', k: 'dar', disabled: l.meu || proximo > v.eu.bolsa, ao: { click: dar(proximo) } }, l.meu ? 'O maior lance é seu' : ['Dar lance de ', moedas(proximo)]),
        !l.meu && el('div', { class: 'fazeres__pe' }, [5, 10, 25].map((d) => botao({ class: 'bt bt--leve', k: `mais-${d}`, disabled: proximo + d > v.eu.bolsa, ao: { click: () => { lanceDela = proximo + d; pintar() } } }, `+${d}`)), lanceDela !== null && botao({ class: 'bt bt--leve', k: 'menos', ao: { click: () => { lanceDela = null; pintar() } } }, 'voltar ao mínimo')),
        el('p', { class: 'fazeres__fila', texto: 'Quando a vela apagar, leva quem deu o maior.' }),
      ]
    })
    palco.carimbar(l.fim === null ? null : l.fim === 'vendido' ? 'Vendido' : 'Sem lance', l.fim === 'vendido' ? 'bom' : 'ruim')
  }

  // ------------------------------------------------------------------ a lista, para quem prefere
  function pintarLista() {
    // Na pechincha e no lance o que importa está em cima do balcão, e a lista taparia.
    lista.hidden = !nucleo.lista || palco.cena.dataset.modo !== 'loja'
    if (lista.hidden) return
    trocar(lista, [v.vitrine, v.tem.leilao, conversando(), palco.escala()], () => el('table', {}, el('thead', {}, el('tr', {}, ['Mercadoria', 'Para que serve', 'Preço', 'Tem', ''].map((t) => el('th', { texto: t })))),
      el('tbody', {}, v.vitrine.map((m) => el('tr', { 'data-apagada': m.acabou || m.barrado },
        el('td', {}, botao({ class: 'linha__nome', k: `ver-${m.id}`, ao: { click: () => abrirCarta(m.id) } }, mini(m, 58), el('b', { texto: m.nome }))), el('td', { texto: m.serve || m.texto }), el('td', {}, moedas(m.preco)), el('td', { texto: m.barrado ? 'hoje não' : m.com ? `com ${m.com}` : m.acabou ? 'acabou' : m.resta > 5 ? 'vários' : String(m.resta) }),
        el('td', {}, !v.tem.leilao && botao({ class: 'bt bt--leve', k: `por-${m.id}`, disabled: m.acabou || m.barrado || conversando(), ao: { click: (e) => { const q = e.currentTarget.closest('tr').querySelector('.foto'); porNaBandeja(m.id, q, movimento.lugarDe(q), foiMouse(e)) } } }, 'Pôr na bandeja')))))))
  }

  function pintar() {
    if (nucleo.tela !== 'jogadora') return
    v = nucleo.recorte()
    const comLance = v.leilao !== null && (v.leilao.tipo === 'leilao' || v.leilao.posso)
    const n = v.negocio
    palco.cena.dataset.modo = n ? 'conversa' : comLance ? 'lance' : 'loja'
    palco.cena.dataset.lista = nucleo.lista
    palco.cena.dataset.animo = v.loja.animo
    pintarVitrine()
    palco.vestir(v.loja)
    palco.nomear(v.loja, v.noticias.map((x) => ({ nome: `${x.nome}.`, texto: `${CATEGORIAS[x.categoria]}: o preço ${x.sobe ? 'subiu' : 'caiu'}.` })))
    pintarBandeja()
    pintarMochila()
    palco.leiloar(comLance ? v.leilao : null)
    if (n) pintarConversa()
    else {
      if (comLance) pintarLance()
      else { pintarConta(); pintarFazeres(); if (performance.now() > carimboAte) palco.carimbar(null) }
      oferta = null
      pedidoNaTela = null
      palco.etiquetar(null)
      palco.pesar({ peso: 0, moedas: 0, coisas: [] })
    }
    if (n) palco.acender(n.fim === null, n.paciencia === null ? 1 : n.paciencia / n.pacienciaMax)
    else if (!comLance) palco.acender(false, 1)
    pintarCarta()
    pintarCaderno()
    pintarLista()
    fechada.hidden = v.aberta
    trocar(fechada, [v.aberta, v.loja.nome], () => [el('p', { texto: v.loja.nome ? `Você saiu de ${v.loja.nome}.` : 'Você saiu da loja.' }), botao({ class: 'bt bt--forte', k: 'entrar', ao: { click: () => { faz({ t: 'entrar' }); som.tocar('porta') } } }, icone('porta'), 'Entrar de novo')])
    palco.escrever(v.bilhetes.at(-1) ?? null)
  }

  nucleo.ouvir((eventos, acao) => {
    for (const e of eventos) {
      if (e.t === 'bilhete' && RECUSAS.has(e.qual) && (e.para === undefined || e.para === nucleo.quem || nucleo.tela === 'mestre')) som.tocar('recusa')
      if (e.t === 'lance' && acao?.t === 'tempo') som.tocar('lance', 0.7)
      if (e.t === 'apagou') { som.tocar('apaga'); setTimeout(() => som.tocar('martelo'), 260) }
      if (e.t === 'entrou') som.tocar('porta', 0.8)
      if (e.t === 'balcao') som.tocar('pousa')
      if (e.t === 'fechou' && e.quem === nucleo.quem && e.leilao) som.tocar('punhado')
    }
  })

  return {
    pintar,
    montar() { palco.frente.append(faixa); palco.cena.append(lista, gente, cartao, livro, fechada) },
    desmontar() { carta = null; caderno = false; palco.carimbar(null); palco.leiloar(null); palco.etiquetar(null); for (const x of [faixa, cartao, livro, gente, lista, fechada]) x.remove() },
    trocarDePessoa() { carta = null; caderno = false; oferta = null; bolsaNaTela = null; lanceDela = null },
    escapar() { if (carta) { fecharCarta(); return true } if (caderno) { caderno = false; pintar(); return true } if (conversando() && v.negocio.fim === null) { faz({ t: 'largarPechincha' }); return true } return false },
    /** A cada quadro: a vela do lance queima. */
    quadro() {
      const l = v?.leilao
      if (!l || nucleo.tela !== 'jogadora' || !(l.tipo === 'leilao' || l.posso)) return
      palco.acender(l.fim === null, l.fim === null ? Math.max(0, Math.min(1, (l.apaga - nucleo.agora()) / (l.apaga - l.acende))) : 0)
    },
  }
}
