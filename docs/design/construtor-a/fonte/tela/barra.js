/** A BARRA DE BAIXO: as categorias e a gaveta de peças de cada uma. A gaveta diz o que está na mão e como se usa. */
import { BEIRAS, ESTILOS, PLANTAS, PONTES, PREDIOS, RUAS, SOLTAS, VISTAS, ZONAS, tipoDeRua, zonaDeLote } from '../catalogo.js'
import { criarNpc, nomeDoOficio } from '../gente.js'
import { CATEGORIAS, DE_MANCHA, FORMAS, FORMAS_DA_AGUA } from './app.js'
import { botao, contador, el, escolha, icone, liga, lista, nota, quadros, regua } from './dom.js'
import { paletas } from './fichas.js'

const DA_RUA = ['mao', 'curva', 'reta', 'grade', 'circulo']
const NASCEM = ['nada', ...Object.keys(ZONAS).filter(zonaDeLote)]
const PECAS_DA_AGUA = [['rio', 'Rio', 'agua:rio'], ['lago', 'Lago', 'agua:lago'], ['mar', 'Mar', 'agua:mar'], ['terra', 'Terra', 'agua:terra'], ['quebramar', 'Quebra-mar', 'obra:quebramar'], ['pier', 'Píer', 'obra:pier'], ['cais', 'Cais', 'obra:cais'], ['muro', 'Muralha', 'muro']]
const GRUPOS_DE_PREDIO = [['predio', 'Casas'], ['solta', 'Peças soltas']]
const emQuadrados = (v) => `${String(Math.round(v * 10) / 10).replace('.', ',')} quadrados`

export function criarBarra({ app, gaveta, categorias, minis }) {
  const { c } = app
  let grupo = 'predio'
  const refazer = () => app.mudou('barra')
  app.ouvir('barra', desenhar)
  c.mesa.avisados.push((mudou) => { if (app.cat === 'gente' && mudou.some((m) => m.tabela === 'npcs')) refazer() })

  function desenhar() {
    const chave = document.activeElement?.dataset?.chave
    categorias.replaceChildren(...CATEGORIAS.map(([id, nome], k) => el('button', { type: 'button', class: 'categoria', 'aria-pressed': String(app.cat === id), 'data-chave': `cat-${id}`, title: app.cat === id ? 'Clique de novo para recolher a gaveta' : `${nome} (${k + 1})`, aoclick: () => (app.cat === id && id !== 'selecionar' ? recolher() : app.trocarCategoria(id)) }, icone(id), el('span', { texto: nome }))))
    const partes = { selecionar, ruas, zonas, predios, gente, agua, verde, vistas }[app.cat]()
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
  const linhaDeDica = (forma) => dica(`${CATEGORIAS.find(([id]) => id === app.cat)[2]} ${forma ? FORMAS[forma][1] : ''}`)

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

  const doEstilo = () => coluna(escolha('Estilo do que nascer', Object.entries(ESTILOS).map(([id, e]) => [id, e.nome]), app.op.estilo, (estilo) => mexer(app.op, { estilo, cores: null })()), paletas('Cores', app.op.estilo, app.op.cores || Object.keys(ESTILOS[app.op.estilo].cores)[0], (cores) => mexer(app.op, { cores })()))

  function zonas() {
    const o = app.op.zonas
    const seguindo = o.zona && c.pega('zonas', o.zona)
    return [
      linhaDeDica(o.forma),
      pecas(quadros('Tipo de zona', Object.keys(ZONAS).map((id) => [id, ZONAS[id].nome, minis[zonaDeLote(id) ? `zona:${id}:${app.op.estilo}` : `zona:${id}`]]), o.modo === 'por' ? o.tipo : null, (tipo) => mexer(o, { tipo, modo: 'por', zona: 0 })())),
      controles(
        coluna(formas(DE_MANCHA, o.forma, (forma) => mexer(o, { forma })()), o.forma === 'pincel' && regua('Tamanho do pincel', { min: 2, max: 40, valor: o.raio, mostra: emQuadrados, ao: naRegua(o, 'raio') })),
        coluna(escolha('O que o traço faz', [['por', 'Põe', 'pincel'], ['tirar', 'Tira', 'apagar'], ['refazer', 'Refaz as casas', 'refaz']], o.modo, (modo) => mexer(o, { modo })()),
          seguindo ? el('div', { class: 'seguindo' }, el('span', { texto: `Aumentando: ${seguindo.nome}` }), botao({ texto: 'Largar', titulo: 'Voltar a criar bairros novos', ao: mexer(o, { zona: 0 }) })) : nota({ por: 'Encostou num bairro igual, a zona se junta a ele.', tirar: 'Tira a zona e as casas que nasceram sozinhas. As suas ficam.', refazer: 'Outra semente para as casas do pedaço. O que você mexeu à mão fica.' }[o.modo])),
        zonaDeLote(o.tipo) && o.modo === 'por' && doEstilo()),
    ]
  }

  function predios() {
    const o = app.op.predios
    const lista1 = grupo === 'predio' ? PREDIOS : SOLTAS
    return [
      linhaDeDica(),
      pecas(quadros('Peça', lista1.map((p) => [`${grupo}:${p.id}`, p.nome, minis[`${grupo}:${p.id}`]]), o.peca, (peca) => mexer(o, { peca, giro: 0, girado: false })())),
      controles(
        coluna(escolha('Mostrar', GRUPOS_DE_PREDIO, grupo, (v) => { grupo = v; mexer(o, { peca: v === 'predio' ? 'predio:casinha' : 'solta:chafariz', giro: 0, girado: false })() })),
        coluna(o.girado ? botao({ texto: 'Virar de frente para a rua', ic: 'girar', titulo: 'Volta a encostar na rua sozinha', ao: mexer(o, { giro: 0, girado: false }) }) : nota('A casa que você põe é sua: refazer o bairro não mexe nela.')),
        grupo === 'predio' && doEstilo()),
    ]
  }

  function gente() {
    const o = app.op.gente
    const npcs = [...c.mesa.t.npcs.values()]
    let nome = ''
    const criar = () => { if (nome.trim() && app.agir(criarNpc(c, { nome: nome.trim() }))) refazer() }
    return [
      linhaDeDica(),
      el('div', { class: 'pecas' }, el('div', { class: 'npcs', role: 'group', 'aria-label': 'Seus personagens' }, npcs.map((n) => {
        const casa = c.pega('casas', n.casa)
        return el('button', { type: 'button', class: 'npc', 'aria-pressed': String(o.npc === n.id), 'data-chave': `npc-${n.id}`, title: n.jeito, aoclick: mexer(o, { npc: o.npc === n.id ? 0 : n.id }) }, icone('pessoa'), el('b', { texto: n.nome }), el('small', { texto: o.npc === n.id ? 'clique numa casa' : casa ? `${nomeDoOficio(n)}, mora aqui` : `${nomeDoOficio(n)}, sem casa` }))
      }))),
      controles(
        coluna(el('div', { class: 'campo' }, el('span', { class: 'campo__rot', texto: 'Personagem novo' }), el('div', { class: 'linha' }, el('input', { type: 'text', class: 'gr-campo', placeholder: 'Nome', maxlength: 40, 'aria-label': 'Nome do personagem novo', aoinput: (e) => { nome = e.target.value }, aokeydown: (e) => { if (e.key === 'Enter') criar() } }), botao({ texto: 'Criar', ao: criar })))),
        coluna(regua('Gente andando na rua', { min: 0, max: 400, passo: 20, valor: app.quanta, mostra: (v) => (v ? `até ${v}` : 'ninguém'), ao: naRegua(app, 'quanta') })),
        coluna(nota('Quantos moram em cada bairro, no que trabalham e a que horas saem ficam na ficha da zona: clique num lote, ou num bairro da lista à esquerda.'))),
    ]
  }

  function agua() {
    const o = app.op.agua
    const forma = o.forma[o.peca]
    const grossura = o.peca in o.raio && (o.peca === 'rio' || forma === 'pincel') ? [o.raio, o.peca === 'rio' ? 'Grossura do rio' : 'Tamanho do pincel', 1.5, 36] : o.peca in o.largura ? [o.largura, 'Largura', 1.2, 14] : null
    return [
      linhaDeDica(forma),
      pecas(quadros('Peça', PECAS_DA_AGUA.map(([id, nome, mini]) => [id, nome, minis[mini]]), o.peca, (peca) => { o.peca = peca; app.pegarPeca() })),
      controles(
        coluna(formas(FORMAS_DA_AGUA[o.peca], forma, (v) => mexer(o.forma, { [o.peca]: v })())),
        grossura && coluna(regua(grossura[1], { min: grossura[2], max: grossura[3], passo: 0.5, valor: grossura[0][o.peca], mostra: emQuadrados, ao: naRegua(grossura[0], o.peca) })),
        ['rio', 'lago', 'mar'].includes(o.peca) && coluna(escolha('Beira', BEIRAS, o.beira, (beira) => mexer(o, { beira })())),
        o.peca === 'muro' && coluna(nota('Onde uma rua atravessa a muralha, o portão se abre sozinho.'))),
    ]
  }

  function verde() {
    const o = app.op.verde
    const formasDoVerde = DE_MANCHA
    return [
      linhaDeDica(o.forma),
      pecas(quadros('Planta', Object.entries(PLANTAS).map(([id, p]) => [id, p.nome, minis[`planta:${id}`]]), o.tirar && o.todas ? null : o.grupo, (g) => mexer(o, { grupo: g, todas: false })())),
      controles(
        coluna(formas(formasDoVerde, o.forma, (forma) => mexer(o, { forma })()), o.forma === 'pincel' && regua('Tamanho do pincel', { min: 1.5, max: 40, passo: 0.5, valor: o.raio, mostra: emQuadrados, ao: naRegua(o, 'raio') })),
        coluna(escolha('O pincel', [['por', 'Planta', 'verde'], ['tirar', 'Tira', 'apagar']], o.tirar ? 'tirar' : 'por', (v) => mexer(o, { tirar: v === 'tirar' })()),
          o.tirar ? liga('Tirar todas as plantas e pedras', o.todas, (todas) => mexer(o, { todas })()) : regua('Quanto planta', { min: 0.15, max: 1, passo: 0.05, valor: o.quanto, mostra: (v) => (v < 0.4 ? 'poucas' : v > 0.75 ? 'muitas' : 'algumas'), ao: naRegua(o, 'quanto') })),
        coluna(nota(o.tirar ? `Só ${o.todas ? 'as plantas e as pedras saem: casas e ruas ficam' : `saem ${PLANTAS[o.grupo].nome.toLowerCase()}; o resto fica`}.` : 'Nada nasce em cima de casa, rua ou água.'))),
    ]
  }

  function vistas() {
    return [
      linhaDeDica(),
      el('div', { class: 'pecas' }, el('div', { class: 'vistas', role: 'group', 'aria-label': 'Vistas' }, Object.entries(VISTAS).map(([id, v]) => el('button', { type: 'button', class: 'vista', 'aria-pressed': String(app.vistaCor === id), 'data-chave': `vista-${id}`, aoclick: () => { app.vistaCor = app.vistaCor === id ? null : id; app.mudou('vista', 'barra') } },
        el('i', { class: 'vista__rampa', style: `background:linear-gradient(90deg, ${(v.rampa || Object.values(ZONAS).slice(0, 6).map((z) => z.cor)).join(', ')})` }), el('b', { texto: v.nome }))))),
      controles(
        coluna(liga('Nome dos bairros', app.mostra.nomes, (nomes) => mexerNaVista({ nomes })), liga('Cor das zonas', app.mostra.zonas, (zonas1) => mexerNaVista({ zonas: zonas1 }))),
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
