/** A BARRA DE BAIXO: as categorias e a gaveta de peças de cada uma. A gaveta diz o que está na mão e como se usa. */
import { BEIRAS, ESTILOS, PLANTAS, PONTES, PREDIOS, RUAS, SOLTAS, TRACADOS, VISTAS, ZONAS, tipoDeRua, tituloDaZona, zonaDeLote } from '../catalogo.js'
import { criarNpc, nomeDoOficio } from '../gente.js'
import { CATEGORIAS, DA_BEIRA, DE_MANCHA, DO_BAIRRO, FORMAS, FORMAS_DA_AGUA } from './app.js'
import { botao, contador, el, escolha, icone, liga, lista, nota, quadros, regua } from './dom.js'
import { ENTRE_TORRES, LOJAS_NA_LISTA, MINI_VAZIO, paletas } from './fichas.js'

const DA_RUA = ['mao', 'curva', 'reta', 'grade', 'circulo']
const NASCEM = ['nada', ...Object.keys(ZONAS).filter(zonaDeLote)]
/** A gaveta que mostra as peças da água, na ordem em que se usam. */
const PECAS_DA_AGUA = [['rio', 'Rio', 'agua:rio'], ['lago', 'Lago', 'agua:lago'], ['mar', 'Mar', 'agua:mar'], ['terra', 'Terra', 'agua:terra'], ['quebramar', 'Quebra-mar', 'obra:quebramar'], ['pier', 'Píer', 'obra:pier'], ['cais', 'Cais', 'obra:cais'], ['muro', 'Muralha', 'muro']]
const GRUPOS_DE_PREDIO = [['predio', 'Casas'], ['solta', 'Peças soltas']]
const emQuadrados = (v) => `${String(Math.round(v * 10) / 10).replace('.', ',')} quadrados`

export function criarBarra({ app, gaveta, categorias, minis }) {
  const { c } = app
  const refazer = () => app.mudou('barra')
  app.ouvir('barra', desenhar)
  c.mesa.avisados.push((mudou) => { if (app.cat === 'gente' && mudou.some((m) => m.tabela === 'npcs')) refazer() })

  function desenhar() {
    const chave = document.activeElement?.dataset?.chave
    categorias.replaceChildren(...CATEGORIAS.map(([id, nome, , tecla], k) => el('button', { type: 'button', class: 'categoria', 'aria-pressed': String(app.cat === id), 'data-chave': `cat-${id}`, title: app.cat === id ? 'Clique de novo para recolher a gaveta' : `${nome} (${tecla || k + 1})`, aoclick: () => (app.cat === id && id !== 'selecionar' ? recolher() : app.trocarCategoria(id)) }, icone(id), el('span', { texto: nome }))))
    const partes = { selecionar, ruas, zonas, predios, gente, agua, verde, apagar, vistas }[app.cat]()
    gaveta.replaceChildren(...[partes].flat(2).filter(Boolean))
    gaveta.dataset.cat = app.cat
    gaveta.hidden = app.gavetaFechada
    if (chave) document.querySelector(`.pe [data-chave="${CSS.escape(chave)}"]`)?.focus({ preventScroll: true })
  }

  function recolher() {
    app.gavetaFechada = !app.gavetaFechada
    refazer()
  }

  const mexer = (alvo, partes) => () => {
    Object.assign(alvo, partes)
    refazer()
  }
  /** Mudar a régua não refaz a gaveta: ela está debaixo da mão dele. */
  const naRegua = (alvo, campo) => (v) => { alvo[campo] = v }
  const dica = (frase) => el('p', { class: 'dica', texto: frase })
  const coluna = (...filhos) => el('div', { class: 'coluna' }, filhos)
  const pecas = (...filhos) => el('div', { class: 'pecas' }, filhos)
  const controles = (...filhos) => el('div', { class: 'controles' }, filhos)
  const formas = (ids, valor, ao) => escolha('Como fazer', ids.map((id) => [id, FORMAS[id][0], id]), valor, ao)
  /** O que se faz com a peça na mão e, à direita, se ela continua na mão depois. */
  const linhaDeDica = (forma, frase = CATEGORIAS.find(([id]) => id === app.cat)[2]) => el('div', { class: 'dica-e-fica' }, dica(`${frase} ${forma ? FORMAS[forma][1] : ''}`), app.cat in app.op.fica && liga('Ficar na mão', app.op.fica[app.cat], (fica) => mexer(app.op.fica, { [app.cat]: fica })(), 'Ligado, a ferramenta continua na mão para o próximo traço. Desligado, volta para Selecionar.'))
  const tamanhoDoPincel = (o, max = 40) => regua('Tamanho do pincel', { min: 1.5, max, passo: 0.5, valor: o.raio, mostra: emQuadrados, ao: naRegua(o, 'raio') })

  const selecionar = () => [dica(CATEGORIAS[0][2])]

  function ruas() {
    const o = app.op.ruas
    const nomes = { nada: 'Nada' }
    return [
      linhaDeDica(o.forma),
      pecas(quadros('Tipo de rua', RUAS.map((r) => [r.id, r.nome, minis[`rua:${r.id}`]]), o.tipo, (tipo) => mexer(o, { tipo, largura: 0 })())),
      controles(
        coluna(formas(DA_RUA, o.forma, (forma) => mexer(o, { forma })()),
          o.forma === 'grade' && [contador('Quarteirão: comprimento', o.quarteirao[0], (v) => mexer(o, { quarteirao: [v, o.quarteirao[1]] })(), { min: 12, max: 90 }), contador('Quarteirão: largura', o.quarteirao[1], (v) => mexer(o, { quarteirao: [o.quarteirao[0], v] })(), { min: 12, max: 90 })]),
        coluna(regua('Largura', { min: 1.2, max: 10, passo: 0.2, valor: o.largura || tipoDeRua(o.tipo).largura, mostra: emQuadrados, ao: naRegua(o, 'largura') }), lista('Passando pela água', PONTES, o.travessia, (travessia) => mexer(o, { travessia })())),
        coluna(el('div', { class: 'campo' }, el('span', { class: 'campo__rot', texto: 'O que nasce dos lados' }), el('div', { class: 'fichas', role: 'group', 'aria-label': 'O que nasce dos lados' }, NASCEM.map((id) => el('button', { type: 'button', class: 'chapa', 'aria-pressed': String((o.nascem || 'nada') === id), 'data-chave': `nasce-${id}`, aoclick: mexer(o, { nascem: id === 'nada' ? null : id }) }, el('i', { class: 'ponto', style: `background:${id === 'nada' ? '#6b665c' : ZONAS[id].cor}` }), nomes[id] || ZONAS[id].nome)))),
          o.nascem && escolha('De que lado', [['ed', 'Dos dois'], ['e', 'Só do esquerdo'], ['d', 'Só do direito']], o.lados, (lados) => mexer(o, { lados })()))),
    ]
  }

  const oEstilo = () => [escolha('Estilo do que nascer', Object.entries(ESTILOS).map(([id, e]) => [id, e.nome]), app.op.estilo, (estilo) => mexer(app.op, { estilo, cores: null })()), paletas('Cores', app.op.estilo, app.op.cores || Object.keys(ESTILOS[app.op.estilo].cores)[0], (cores) => mexer(app.op, { cores })())]
  const doEstilo = () => coluna(...oEstilo())

  /** Aumentando ou diminuindo um bairro, a gaveta vira só o pincel dele. */
  function daBeira() {
    const o = app.op.zonas
    const mais = o.modo === 'aumentar'
    return [
      dica(`${mais ? 'Pinte encostado na beira: o pedaço novo entra no bairro e se enche.' : 'Pinte por cima da beira: o pedaço sai do bairro.'} ${FORMAS[o.forma][1]}`),
      controles(
        escolha(`Mexendo em: ${tituloDaZona(c.pega('zonas', o.zona))}`, [['aumentar', 'Aumentar', 'mais'], ['diminuir', 'Diminuir', 'menos']], o.modo, (modo) => mexer(o, { modo })()),
        formas(DA_BEIRA, o.forma, (forma) => mexer(o, { forma })()),
        o.forma === 'pincel' && tamanhoDoPincel(o),
        el('div', { class: 'no-pe' }, botao({ texto: 'Pronto', ic: 'certo', primario: true, titulo: 'Largar o pincel (Esc)', ao: () => { app.largarBairro(); app.mudou('barra', 'sel') } }))),
    ]
  }
  function zonas() {
    const o = app.op.zonas
    if (o.zona && !c.pega('zonas', o.zona)) app.largarBairro()
    if (o.zona) return daBeira()
    const deChao = Boolean(ZONAS[o.tipo].chao)
    const novo = o.modo === 'por' && !deChao && o.forma !== 'quarteirao'
    const daForma = ['laco', 'poligono', 'pincel'].includes(o.forma)
    // A frase de cima muda com o que o traço faz: assim a gaveta não precisa de mais linhas, e sobra mapa para desenhar.
    const frase = {
      por: deChao ? `Desenhe onde fica a ${ZONAS[o.tipo].nome.toLowerCase()}. Dentro de um bairro, as ruas dele abrem lugar.` : o.forma === 'quarteirao' ? 'Só as casas daquele quarteirão viram este tipo.' : undefined,
      pintar: 'Pinta a beira das ruas que já existem. Num bairro, muda só aquele pedaço.',
      tirar: 'As casas que nasceram sozinhas saem e o lugar fica vazio. As suas ficam.',
      refazer: 'Outras casas no pedaço. O que você mexeu à mão fica.',
    }[o.modo]
    return [
      linhaDeDica(o.forma, frase),
      pecas(quadros('O que nasce no bairro', Object.keys(ZONAS).map((id) => [id, ZONAS[id].nome, id === 'vazio' ? MINI_VAZIO : minis[zonaDeLote(id) ? `zona:${id}:${app.op.estilo}` : `zona:${id}`]]), o.modo === 'por' || o.modo === 'pintar' ? o.tipo : null, (tipo) => mexer(o, { tipo, modo: o.modo === 'pintar' && !ZONAS[tipo].chao ? 'pintar' : 'por' })())),
      controles(
        formas(o.modo === 'por' ? DO_BAIRRO : DE_MANCHA, o.forma, (forma) => mexer(o, { forma })()),
        escolha('O que o traço faz', [['por', deChao ? 'Faz o lugar' : 'Faz o bairro', 'zonas'], ['pintar', 'Só pinta', 'pincel'], ['tirar', 'Esvazia', 'apagar'], ['refazer', 'Refaz as casas', 'refaz']].filter(([id]) => id !== 'pintar' || !deChao), o.modo, (modo) => mexer(o, { modo })()),
        o.forma === 'pincel' && tamanhoDoPincel(o),
        novo && daForma && liga('Beira arredondada', o.curva, (curva) => mexer(o, { curva })())),
      (novo || o.modo === 'pintar') && zonaDeLote(o.tipo) && controles(
        novo && escolha('Como as ruas nascem', TRACADOS, o.tracado, (tracado) => mexer(o, { tracado })()),
        novo && regua('Casas tortas', { min: 0, max: 1, passo: 0.05, valor: o.torto, mostra: (v) => (v < 0.1 ? 'em linha' : v > 0.6 ? 'bem tortas' : 'um pouco'), ao: naRegua(o, 'torto') }),
        ...oEstilo()),
    ]
  }

  function predios() {
    const o = app.op.predios
    const [grupo] = o.peca.split(':')
    const lista1 = grupo === 'predio' ? PREDIOS : SOLTAS
    return [
      linhaDeDica(),
      pecas(quadros('Peça', lista1.map((p) => [`${grupo}:${p.id}`, p.nome, minis[`${grupo}:${p.id}`]]), o.peca, (peca) => mexer(o, { peca, giro: 0, girado: false, loja: null })())),
      controles(
        coluna(escolha('Mostrar', GRUPOS_DE_PREDIO, grupo, (v) => mexer(o, { peca: v === 'predio' ? 'predio:casinha' : 'solta:chafariz', giro: 0, girado: false, loja: null })()),
          grupo === 'predio' && lista('O que funciona nela', LOJAS_NA_LISTA, o.loja === null ? 'costume' : o.loja || 'nada', (id) => mexer(o, { loja: id === 'costume' ? null : id === 'nada' ? '' : id })())),
        coluna(o.girado ? botao({ texto: 'Virar de frente para a rua', ic: 'girar', titulo: 'Volta a encostar na rua sozinha', ao: mexer(o, { giro: 0, girado: false }) }) : nota('A casa que você põe é sua: refazer o bairro não mexe nela.')),
        grupo === 'predio' && doEstilo()),
    ]
  }

  function gente() {
    const o = app.op.gente
    const npcs = [...c.mesa.t.npcs.values()]
    let nome = ''
    const criar = () => { if (nome.trim() && app.agir(criarNpc(c, { nome: nome.trim() }))) refazer() }
    const pintando = o.modo !== 'ver'
    return [
      linhaDeDica(pintando ? 'pincel' : null),
      controles(
        coluna(escolha('O clique', [['ver', 'Vê quem mora', 'selecionar'], ['mais', 'Põe gente', 'mais'], ['menos', 'Tira gente', 'menos']], o.modo, (modo) => mexer(o, { modo, npc: 0 })())),
        pintando && coluna(tamanhoDoPincel(o)),
        pintando && coluna(contador('Moradores por passada, em cada casa', o.passada, (passada) => mexer(o, { passada })(), { min: 1, max: 10 }))),
      el('div', { class: 'pecas' }, el('div', { class: 'npcs', role: 'group', 'aria-label': 'Seus personagens' }, npcs.map((n) => {
        const casa = c.pega('casas', n.casa)
        return el('button', { type: 'button', class: 'npc', 'aria-pressed': String(o.npc === n.id), 'data-chave': `npc-${n.id}`, title: n.jeito, aoclick: mexer(o, { npc: o.npc === n.id ? 0 : n.id, modo: 'ver' }) }, icone('pessoa'), el('b', { texto: n.nome }), el('small', { texto: o.npc === n.id ? 'clique numa casa' : casa ? `${nomeDoOficio(n)}, mora aqui` : `${nomeDoOficio(n)}, sem casa` }))
      }))),
      controles(
        coluna(el('div', { class: 'campo' }, el('span', { class: 'campo__rot', texto: 'Personagem novo' }), el('div', { class: 'linha linha--junta' }, el('input', { type: 'text', class: 'gr-campo', placeholder: 'Nome', maxlength: 40, 'aria-label': 'Nome do personagem novo', aoinput: (e) => { nome = e.target.value }, aokeydown: (e) => { if (e.key === 'Enter') criar() } }), botao({ texto: 'Criar', ao: criar })))),
        coluna(regua('Gente andando na rua', { min: 0, max: 400, passo: 20, valor: app.quanta, mostra: (v) => (v ? `até ${v}` : 'ninguém'), ao: naRegua(app, 'quanta') })),
        coluna(nota('Quantos moram, no que trabalham e a que horas saem ficam na ficha de cada bairro.'))),
    ]
  }

  function agua() {
    const o = app.op.agua
    const forma = o.forma[o.peca]
    const grossura = o.peca in o.raio && (o.peca === 'rio' || forma === 'pincel') ? [o.raio, o.peca === 'rio' ? 'Grossura do rio' : 'Tamanho do pincel', 1.5, 36] : o.peca in o.largura ? [o.largura, o.peca === 'muro' ? 'Grossura' : 'Largura', 1.2, o.peca === 'muro' ? 6 : 14] : null
    return [
      linhaDeDica(forma),
      pecas(quadros('Peça', PECAS_DA_AGUA.map(([id, nome, mini]) => [id, nome, minis[mini]]), o.peca, (peca) => { o.peca = peca; app.pegarPeca() })),
      controles(
        coluna(formas(FORMAS_DA_AGUA[o.peca], forma, (v) => mexer(o.forma, { [o.peca]: v })())),
        grossura && coluna(regua(grossura[1], { min: grossura[2], max: grossura[3], passo: 0.5, valor: grossura[0][o.peca], mostra: emQuadrados, ao: naRegua(grossura[0], o.peca) })),
        ['rio', 'lago', 'mar'].includes(o.peca) && coluna(escolha('Beira', BEIRAS, o.beira, (beira) => mexer(o, { beira })())),
        o.peca === 'muro' && coluna(regua('Uma torre a cada', { ...ENTRE_TORRES, valor: o.torre, mostra: emQuadrados, ao: naRegua(o, 'torre') })),
        o.peca === 'muro' && coluna(nota('Onde uma rua atravessa a muralha, o portão se abre sozinho. Terminou perto de onde começou, ela se fecha.'))),
    ]
  }

  function verde() {
    const o = app.op.verde
    return [
      linhaDeDica(o.forma),
      pecas(quadros('Planta', Object.entries(PLANTAS).map(([id, p]) => [id, p.nome, minis[`planta:${id}`]]), o.tirar && o.todas ? null : o.grupo, (g) => mexer(o, { grupo: g, todas: false })())),
      controles(
        coluna(formas(DE_MANCHA, o.forma, (forma) => mexer(o, { forma })()), o.forma === 'pincel' && tamanhoDoPincel(o)),
        coluna(escolha('O pincel', [['por', 'Planta', 'verde'], ['tirar', 'Tira', 'apagar']], o.tirar ? 'tirar' : 'por', (v) => mexer(o, { tirar: v === 'tirar' })()),
          o.tirar ? liga('Tirar todas as plantas e pedras', o.todas, (todas) => mexer(o, { todas })()) : regua('Quanto planta', { min: 0.15, max: 1, passo: 0.05, valor: o.quanto, mostra: (v) => (v < 0.4 ? 'poucas' : v > 0.75 ? 'muitas' : 'algumas'), ao: naRegua(o, 'quanto') })),
        coluna(nota(o.tirar ? `Só ${o.todas ? 'as plantas e as pedras saem: casas e ruas ficam' : `saem ${PLANTAS[o.grupo].nome.toLowerCase()}; o resto fica`}.` : 'Nada nasce em cima de casa, rua ou água.'))),
    ]
  }

  function apagar() {
    const o = app.op.apagar
    return [
      linhaDeDica(o.forma),
      controles(
        coluna(escolha('O que sai', [['plantas', 'Só as plantas', 'verde'], ['casas', 'Só as casas', 'predios'], ['tudo', 'Casas e plantas', 'apagar']], o.oQue, (oQue) => mexer(o, { oQue })())),
        coluna(formas(DE_MANCHA, o.forma, (forma) => mexer(o, { forma })()), o.forma === 'pincel' && tamanhoDoPincel(o)),
        coluna(nota(o.oQue === 'plantas' ? 'Árvores, moitas, flores, pedras e peças soltas saem. Para tirar só um tipo, use Verde.' : 'O lugar da casa fica vazio até você encher de novo. Rua, muralha e água se apagam na ficha delas.'))),
    ]
  }

  function vistas() {
    return [
      linhaDeDica(),
      el('div', { class: 'pecas' }, el('div', { class: 'vistas', role: 'group', 'aria-label': 'Vistas' }, Object.entries(VISTAS).map(([id, v]) => el('button', { type: 'button', class: 'vista', 'aria-pressed': String(app.vistaCor === id), 'data-chave': `vista-${id}`, aoclick: () => { app.vistaCor = app.vistaCor === id ? null : id; app.mudou('vista', 'barra') } },
        el('i', { class: 'vista__rampa', style: `background:linear-gradient(90deg, ${(v.rampa || Object.values(ZONAS).slice(0, 6).map((z) => z.cor)).join(', ')})` }), el('b', { texto: v.nome }))))),
      controles(
        coluna(liga('Nomes que você escreveu', app.mostra.nomes, (nomes) => mexerNaVista({ nomes })), liga('Cor de cada bairro', app.mostra.zonas, (zonas1) => mexerNaVista({ zonas: zonas1 }))),
        coluna(liga('Gente na rua', app.mostra.gente, (v) => mexerNaVista({ gente: v })), liga('Luz da hora', app.mostra.luz, (luz) => mexerNaVista({ luz }))),
        coluna(nota('Ver como jogadora fica no alto da tela.'))),
    ]
  }
  function mexerNaVista(partes) {
    Object.assign(app.mostra, partes)
    app.mudou('vista', 'barra')
  }

  desenhar()
}
