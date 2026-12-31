/**
 * A FICHA DA ESQUERDA: tudo o que dá para mudar no que está escolhido. Sem nada escolhido ela é a cidade. A zona junta
 * numa ficha só a cara das casas e a gente que mora nelas; é a mesma coisa vista de dois lados.
 */
import * as g from '../gestos.js'
import * as t from '../terreno.js'
import * as b from '../bairro.js'
import { BEIRAS, CHAOS, ESTILOS, LAVOURAS, LOJAS, MEIOS_DE_PRACA, OBRAS, OFICIOS, PLANTAS, PONTES, RUAS, SOLTAS, TELHADOS, MATERIAIS, CORES_DE_TELHADO, TRACADOS, ZONAS, tituloDaZona, zonaDeLote } from '../catalogo.js'
import { fichaDaGente, mudarGenteDaZona, mudarNpc, mudarPessoa, nomeDoOficio, npcsDaCasa, numeros, outroNome, porNpc, quantosMoram, rotina } from '../gente.js'
import { tituloDaCasa, vestirCasa } from '../vestir.js'
import { linhaDaRua } from '../cidade.js'
import { zonaQueTraz } from './app.js'
import { TAMANHO_DA_PLANTA } from './ferramentas.js'
import { botao, contador, cores, el, escolha, icone, liga, linha, lista, nota, quadros, regua, secao, texto, SE_QUISER } from './dom.js'

const TIPOS_DE_CASA = Object.keys(ZONAS).filter(zonaDeLote)
/** A lista de "o que funciona nela": a de costume é a que a casa sorteou; "nada" é escolha dele. */
export const LOJAS_NA_LISTA = [['costume', 'A de costume'], ['nada', 'Nada'], ...Object.entries(LOJAS).map(([id, [, nome]]) => [id, nome]).sort((a, z) => a[1].localeCompare(z[1], 'pt'))]
/** A miniatura do chão que fica vazio: capim com a beira tracejada. */
export const MINI_VAZIO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 184 116"><path fill="#7f8b5c" d="M0 0h184v116H0z"/><path fill="#76824f" d="M0 74q46-18 92 0t92 0v42H0z"/><path fill="none" stroke="#fff3da" stroke-width="4" stroke-dasharray="13 10" stroke-linejoin="round" d="M32 24h120v68H32z"/></svg>')}`
/** O que pode nascer num bairro ou num quarteirão, com a miniatura de cada um. */
export const queNascem = (minis, estilo, comVazio = true) => [...TIPOS_DE_CASA.map((id) => [id, ZONAS[id].nome, minis[`zona:${id}:${estilo}`]]), ...(comVazio ? [['vazio', ZONAS.vazio.nome, MINI_VAZIO]] : [])]
const emPalavras = (n, um, varios) => `${n} ${n === 1 ? um : varios}`
const porCento = (v) => `${Math.round(v * 100)}%`
const quadrados = (v) => `${String(Math.round(v * 10) / 10).replace('.', ',')} quadrados`
const comMaiuscula = (s) => s[0].toUpperCase() + s.slice(1)
const nomeComum = (id, ela = false) => comMaiuscula(OFICIOS[id].nome[ela ? 1 : 0])
const OFICIOS_EM_ORDEM = Object.keys(OFICIOS).map((id) => [id, nomeComum(id)]).sort((a, b) => a[1].localeCompare(b[1], 'pt'))
/** A régua das torres da muralha, em quadrados entre uma e outra. */
export const ENTRE_TORRES = { min: 8, max: 60, passo: 1 }
/** Quanto a faixa dos lados passa da beira da rua, para pegar os lotes dos dois lados. */
const DOS_LADOS = 6
const TELHA_QUE_SE_ESCOLHE = new Set(MATERIAIS.map(([id]) => id))
const amostraDeCor = (estilo, id) => ESTILOS[estilo].cores[id][1].slice(0, 4).map(([, cor]) => cor)

/** As paletas do estilo, cada uma com os tons dela. */
export const paletas = (rotulo, estilo, valor, ao) => el('div', { class: 'campo' }, el('span', { class: 'campo__rot', texto: rotulo }),
  el('div', { class: 'paletas', role: 'group', 'aria-label': rotulo }, Object.entries(ESTILOS[estilo].cores).map(([id, [nome]]) => el('button', { type: 'button', class: 'paleta', 'aria-pressed': String(id === valor), title: nome, 'data-chave': `${rotulo}-${id}`, aoclick: () => ao(id) },
    el('span', { class: 'paleta__tons', 'aria-hidden': 'true' }, amostraDeCor(estilo, id).map((cor) => el('i', { style: `background:${cor}` }))), el('span', { texto: nome })))))

export function criarFichas({ app, painel, minis, mapa }) {
  const { c } = app
  let suja = true
  let pronta = 0
  /** Quem está aberto na lista de moradores. */
  let aberta = null
  painel.addEventListener('focusout', () => { suja = true })
  painel.addEventListener('change', () => { suja = true })
  for (const oQue of ['sel', 'pedido', 'barra']) app.ouvir(oQue, () => { suja = true })
  c.mesa.avisados.push(() => { suja = true })

  /** A ficha se refaz no máximo quatro vezes por segundo, e nunca debaixo da mão dele. */
  function quadro(agora) {
    if (!suja || app.jogadora || agora - pronta < 90) return
    const foco = document.activeElement
    if (painel.contains(foco) && ((foco.type === 'range' && foco.matches(':active')) || foco.type === 'text')) return
    if (painel.contains(foco) && foco.tagName === 'SELECT' && foco.matches(':open')) return
    if (!app.sel.length && agora - pronta < 420) return
    suja = false
    pronta = agora
    app.sel = app.sel.filter((s) => c.pega(s.tabela, s.id))
    const chave = painel.contains(foco) ? foco.dataset.chave : null
    const [corpo] = painel.children
    const [rolou, qual] = [corpo ? corpo.scrollTop : 0, painel.dataset.qual]
    const nova = (app.sel.map((s) => s.tabela + s.id).join() || 'cidade') + (app.quarteirao ? '|quarteirao' : '')
    painel.replaceChildren(el('div', { class: 'ficha__corpo' }, conteudo()))
    painel.dataset.qual = nova
    if (nova === qual) painel.firstChild.scrollTop = rolou
    if (chave) painel.querySelector(`[data-chave="${CSS.escape(chave)}"]`)?.focus({ preventScroll: true })
  }

  function conteudo() {
    if (!app.sel.length) return daCidade()
    if (app.sel.length > 1) return deVarios()
    const [{ tabela, id }] = app.sel
    const r = c.pega(tabela, id)
    if (app.quarteirao && tabela === 'zonas') return doQuarteirao(r)
    return { zonas: daZona, casas: daCasa, ruas: daRua, areas: daArea, aguas: daAgua, obras: daObra, muros: doMuro, plantas: daPlanta }[tabela](r)
  }

  const cabeca = (titulo, sub, cor) => el('header', { class: 'ficha__cabeca' }, cor && el('i', { class: 'ponto', style: `background:${cor}` }), el('div', {}, el('h2', { texto: titulo }), sub && el('p', { texto: sub })), botao({ ic: 'fechar', titulo: 'Fechar a ficha', ao: () => app.selecionar([]) }))
  const dado = (n, nome) => el('div', { class: 'dado' }, el('b', { texto: String(n) }), el('span', { texto: nome }))
  const apagar = (oQue) => botao({ texto: oQue, ic: 'apagar', perigo: true, ao: app.apagarSelecao })
  /** Régua que mostra a forma nova no mapa enquanto ele puxa e só vale quando solta. */
  const reguaDaForma = (rotulo, r, tabela, campo, limites, gesto) => regua(rotulo, { ...limites, valor: r[campo], mostra: quadrados, ao: (v) => { app.previa = { tabela, r: { ...r, [campo]: v } } }, solta: (v) => { app.previa = null; app.agir(gesto(v)) } })
  const pedir = (tipo, frase, id) => {
    app.pedido = { tipo, frase, id }
    app.mudou('pedido')
  }
  const nomeDe = (rotulo, tabela, r) => texto(rotulo, r.nome, (nome) => app.agir(g.darNome(c, tabela, r.id, nome)), SE_QUISER)
  /** Onde ele está: o bairro, o quarteirão e a casa. Cada passo é um clique para subir ou descer. */
  function trilha(z, onde, casa = null) {
    const passo = (nome, aqui, ao) => el('li', {}, aqui ? el('b', { 'aria-current': 'true', texto: nome }) : el('button', { type: 'button', class: 'trilha__bt', 'data-chave': `trilha-${nome}`, aoclick: ao }, nome))
    const irAoBairro = () => app.selecionar([{ tabela: 'zonas', id: z.id }])
    const irAoQuarteirao = () => {
      irAoBairro()
      if (!app.pegarQuarteirao([casa.x, casa.y])) app.dizer('As ruas não fecham um quarteirão aqui.', 'ruim')
    }
    return el('ol', { class: 'trilha', 'aria-label': 'Onde você está' }, passo('Bairro', onde === 'bairro', irAoBairro), (casa || onde === 'quarteirao') && passo('Quarteirão', onde === 'quarteirao', irAoQuarteirao), casa && passo('Casa', true))
  }

  // -------------------------------------------------------------- a cidade

  function daCidade() {
    const n = numeros(c)
    const zonas = [...n.porZona].map(([id, v]) => [c.pega('zonas', id), v]).filter(([z]) => z).sort((a, b) => b[1].moradores - a[1].moradores)
    return [
      el('header', { class: 'ficha__cabeca' }, el('div', {}, el('h2', { texto: 'A cidade' }), el('p', { texto: n.casas ? 'Clique em qualquer coisa do mapa para mudar.' : 'Ainda não há casa. Desenhe um bairro para começar.' }))),
      el('div', { class: 'dados' }, dado(n.casas, n.casas === 1 ? 'casa' : 'casas'), dado(n.moradores, n.moradores === 1 ? 'morador' : 'moradores'), dado(zonas.length, zonas.length === 1 ? 'bairro' : 'bairros')),
      secao('Ofícios que faltam', n.faltam.length
        ? [el('ul', { class: 'faltam' }, n.faltam.slice(0, 7).map(([o, q]) => el('li', {}, el('span', { texto: `${nomeComum(o)}` }), el('b', { texto: q === 1 ? 'falta 1' : `faltam ${q}` }), botao({ texto: ondeSeFaz(o), titulo: `Pegar na mão o que traz ${OFICIOS[o].nome[0]}`, chave: `falta-${o}`, ao: () => app.pegarOficio(o) }))))]
        : nota(n.moradores > 40 ? 'A cidade tem todos os ofícios de que precisa.' : 'Com mais de 40 moradores, a lista do que falta aparece aqui.')),
      zonas.length > 0 && secao('Bairros', el('ul', { class: 'bairros' }, zonas.slice(0, 40).map(([z, v]) => el('li', {}, el('button', { type: 'button', class: 'bairro', 'data-chave': `bairro-${z.id}`, aoclick: () => irAoBairro(z.id) }, el('i', { class: 'ponto', style: `background:${ZONAS[z.tipo].cor}` }), el('span', { texto: tituloDaZona(z) }), el('small', { texto: `${emPalavras(v.casas, 'casa', 'casas')}, ${emPalavras(v.moradores, 'pessoa', 'pessoas')}` })))))),
    ]
  }
  const ondeSeFaz = (o) => { const loja = Object.values(LOJAS).find((l) => l[2] === o); return `Pôr ${loja ? loja[1].toLowerCase() : ZONAS[zonaQueTraz(o)].nome.toLowerCase()}` }
  function irAoBairro(id) {
    app.selecionar([{ tabela: 'zonas', id }])
    const caixa = b.caixaDoBairro(c, id)
    if (caixa) mapa().irPara((caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2)
  }

  // -------------------------------------------------------------- a zona, com a gente dentro

  function daZona(z) {
    const gente = fichaDaGente(z)
    const casas = [...c.mesa.t.casas.values()].filter((o) => o.zona === z.id)
    const moram = casas.reduce((s, o) => s + app.moradores(o).length, 0)
    const mudar = (partes, nome) => app.agirNoBairro(b.mudarBairro(c, z.id, partes, nome || 'Mudar o bairro'), z.id)
    const daGente = (partes) => { if (app.agir(mudarGenteDaZona(c, z.id, partes))) app.mudou('mudouGente') }
    const vazio = z.tipo === 'vazio'
    const verde = z.verde ?? ZONAS[z.tipo].verde
    const [menos, mais] = z.andares || ZONAS[z.tipo].andares
    const pesos = Object.entries(gente.oficios).sort((a, b) => b[1] - a[1])
    const total = pesos.reduce((s, [, p]) => s + p, 0) || 1
    return [
      trilha(z, 'bairro'),
      cabeca(tituloDaZona(z), vazio ? 'Nada nasce aqui até você encher.' : z.nome ? `${ZONAS[z.tipo].nome}, ${emPalavras(casas.length, 'casa', 'casas')}` : z.p ? 'Puxe as bolinhas da beira para mudar a forma. Clique de novo no mapa para pegar só o quarteirão.' : 'Pintado na beira das ruas. Clique de novo no mapa para pegar só o quarteirão.', ZONAS[z.tipo].cor),
      !vazio && el('div', { class: 'dados' }, dado(casas.length, casas.length === 1 ? 'casa' : 'casas'), dado(moram, moram === 1 ? 'morador' : 'moradores'), dado(casas.length ? (moram / casas.length).toFixed(1).replace('.', ',') : '0', 'por casa')),
      nomeDe('Nome do bairro', 'zonas', z),
      secao('O que nasce aqui', quadros('O que nasce', queNascem(minis, z.estilo, Boolean(z.p)), z.tipo, (tipo) => { if (tipo !== z.tipo && mudar({ tipo })) app.mudou('trocouZona') }, { pequenos: true })),
      z.p && secao('As ruas e a forma',
        !vazio && escolha('Como as ruas nascem', TRACADOS, z.tracado, (tracado) => mudar({ tracado }, 'Mudar as ruas do bairro')),
        liga('Beira arredondada', z.curva, (curva) => app.agirNoBairro(b.mudarForma(c, z.id, { curva }, 'Mudar a beira do bairro'), z.id)),
        linha(botao({ texto: 'Aumentar', ic: 'mais', titulo: 'Pintar para fora da beira', ao: () => app.mexerNaBeira(z.id, true) }), botao({ texto: 'Diminuir', ic: 'menos', titulo: 'Pintar por cima da beira', ao: () => app.mexerNaBeira(z.id, false) }))),
      !vazio && secao('Quem mora aqui',
        regua('Pessoas por casa, no mínimo', { min: 0, max: 30, valor: gente.porCasa[0], solta: (v) => daGente({ porCasa: [v, Math.max(v, gente.porCasa[1])] }) }),
        regua('Pessoas por casa, no máximo', { min: 0, max: 30, valor: gente.porCasa[1], solta: (v) => daGente({ porCasa: [Math.min(v, gente.porCasa[0]), v] }) }),
        el('p', { class: 'campo__rot', texto: 'No que trabalham' }),
        el('ul', { class: 'oficios' }, pesos.map(([o, p]) => el('li', {}, el('span', { texto: nomeComum(o) }), el('small', { texto: porCento(p / total) }), regua(nomeComum(o), { min: 0, max: 10, valor: p, mostra: () => '', solta: (v) => daGente({ oficios: trocarPeso(gente.oficios, o, v) }) })))),
        lista('Pôr outro ofício', [['', 'Escolher'], ...OFICIOS_EM_ORDEM.filter(([o]) => !(o in gente.oficios))], '', (o) => o && daGente({ oficios: { ...gente.oficios, [o]: 3 } })),
        regua('A que horas saem', { min: -4, max: 6, valor: gente.sai, mostra: desvio, solta: (sai) => daGente({ sai }) }),
        regua('A que horas voltam', { min: -4, max: 6, valor: gente.volta, mostra: desvio, solta: (volta) => daGente({ volta }) }),
        regua('Riqueza', { min: 0, max: 1, passo: 0.05, valor: gente.riqueza, mostra: (v) => (v < 0.3 ? 'pobre' : v > 0.7 ? 'rico' : 'comum'), solta: (riqueza) => daGente({ riqueza }) }),
        regua('Perigo', { min: 0, max: 1, passo: 0.05, valor: gente.perigo, mostra: (v) => (v < 0.3 ? 'seguro' : v > 0.6 ? 'perigoso' : 'comum'), solta: (perigo) => daGente({ perigo }) }),
        z.gente && linha(botao({ texto: 'Voltar à gente de costume', ic: 'desfazer', ao: () => mudar({ gente: null }, 'Voltar à gente de costume') }))),
      !vazio && secao('Como são as casas',
        escolha('Estilo', Object.entries(ESTILOS).map(([id, e]) => [id, e.nome]), z.estilo, (estilo) => mudar({ estilo }, 'Mudar o estilo do bairro')),
        paletas('Cores dos telhados', z.estilo, z.cores, (v) => mudar({ cores: v }, 'Mudar as cores do bairro')),
        contador('Andares, no mínimo', menos, (v) => mudar({ andares: [v, Math.max(v, mais)] }, 'Mudar os andares do bairro'), { min: 1, max: 12 }),
        contador('Andares, no máximo', mais, (v) => mudar({ andares: [Math.min(v, menos), v] }, 'Mudar os andares do bairro'), { min: 1, max: 12 }),
        regua('Tamanho das casas', { min: 0, max: 1, passo: 0.05, valor: z.tamanho, mostra: (v) => (v < 0.35 ? 'menores' : v > 0.65 ? 'maiores' : 'misturadas'), solta: (tamanho) => mudar({ tamanho }, 'Mudar o tamanho das casas') }),
        regua('Aperto entre elas', { min: 0, max: 1, passo: 0.05, valor: z.aperto, mostra: (v) => (v < 0.35 ? 'soltas' : v > 0.65 ? 'coladas' : 'comum'), solta: (aperto) => mudar({ aperto }, 'Mudar o aperto das casas') }),
        regua('Quintal', { min: 0, max: 1, passo: 0.05, valor: z.quintal, mostra: porCento, solta: (quintal) => mudar({ quintal }, 'Mudar os quintais') }),
        regua('Árvores no quintal', { min: 0, max: 1, passo: 0.05, valor: verde, mostra: porCento, solta: (v) => mudar({ verde: v }, 'Mudar as árvores dos quintais') }),
        regua('Casas tortas', { min: 0, max: 1, passo: 0.05, valor: z.torto || 0, mostra: (v) => (v < 0.1 ? 'em linha' : v > 0.6 ? 'bem tortas' : 'um pouco'), solta: (torto) => mudar({ torto }, 'Entortar as casas') }),
        nota('O que você moveu, trancou ou mudou à mão fica como está.')),
      secao('Na vista da jogadora', liga('A jogadora conhece este bairro', z.conhecida, (conhecida) => app.agir(b.mudarBairro(c, z.id, { conhecida }, conhecida ? 'Mostrar o bairro à jogadora' : 'Esconder o bairro da jogadora'))), nota('Conhecido, ele aparece para ela na memória, com o nome que você escreveu.')),
      linha(botao({ texto: 'Refazer', ic: 'refaz', titulo: 'Outras ruas e outras casas', ao: () => app.agirNoBairro(b.refazerBairro(c, z.id), z.id) }), !z.p && botao({ texto: 'Dar contorno', ic: 'laco', titulo: 'Desenha uma beira que se puxa, em volta do que você pintou', ao: () => app.agirNoBairro(b.darForma(c, z.id), z.id) && app.mudou('sel') }), botao({ texto: 'Apagar o bairro', ic: 'apagar', perigo: true, ao: app.apagarSelecao })),
    ]
  }

  function doQuarteirao(z) {
    const { m } = app.quarteirao
    const casas = c.casas.perto(m.caixa).map((o) => o.casa).filter((o) => m.dentro(o.x, o.y))
    const moram = casas.reduce((s, o) => s + app.moradores(o).length, 0)
    const encher = (tipo) => {
      const jeito = { tipo, estilo: z.estilo, cores: z.cores }
      if (!app.agir(b.encherPedaco(c, m, jeito))) return
      app.pressa = m.caixa
      app.mudou('trocouZona')
    }
    const tipos = new Set(casas.map((o) => o.uso))
    return [
      trilha(z, 'quarteirao'),
      cabeca('Quarteirão', `${tituloDaZona(z)}. O resto do bairro não muda.`, ZONAS[z.tipo].cor),
      el('div', { class: 'dados' }, dado(casas.length, casas.length === 1 ? 'casa' : 'casas'), dado(moram, moram === 1 ? 'morador' : 'moradores')),
      secao('Encher só este com', quadros('Encher só este', queNascem(minis, z.estilo), casas.length ? (tipos.size === 1 ? [...tipos][0] : null) : 'vazio', encher, { pequenos: true }), nota('As casas que você mexeu ou trancou ficam.')),
      linha(botao({ texto: 'Refazer só este', ic: 'refaz', ao: () => { if (app.agir(g.refazerPedaco(c, m))) app.pressa = m.caixa } }), botao({ texto: 'Apagar as casas', ic: 'apagar', perigo: true, ao: app.apagarSelecao })),
    ]
  }
  const desvio = (v) => (v ? `${Math.abs(v)} h mais ${v < 0 ? 'cedo' : 'tarde'}` : 'na hora do ofício')
  function trocarPeso(oficios, o, v) {
    const novos = { ...oficios, [o]: v }
    if (!v) delete novos[o]
    return Object.keys(novos).length ? novos : oficios
  }

  // -------------------------------------------------------------- a casa

  function daCasa(o) {
    const z = c.pega('zonas', o.zona)
    const gente = app.moradores(o)
    const npcs = npcsDaCasa(c, o.id)
    const mudar = (partes, nome) => app.agir(g.mudarCasa(c, o.id, partes, nome))
    const parado = o.trancada
    const virar = () => { const lugar = g.encaixe(c, o.x, o.y, o.w, o.d, o.giro); return lugar.rua ? app.agir(g.moverCasa(c, o.id, lugar)) : app.dizer('Não há rua perto desta casa.', 'ruim') }
    return [
      trilha(z, 'casa', o),
      cabeca(tituloDaCasa(o), `${ZONAS[o.uso].nome}, ${o.w} por ${o.d} quadrados. Puxe os lados dela para mudar o tamanho.`, ZONAS[o.uso].cor),
      linha(botao({ texto: o.trancada ? 'Destrancar' : 'Trancar', ic: o.trancada ? 'tranca' : 'destranca', ligado: Boolean(o.trancada), titulo: 'Trancada, nada mexe nela', chave: 'trancar', ao: () => mudar({ trancada: !o.trancada }, o.trancada ? 'Destrancar a casa' : 'Trancar a casa') }),
        botao({ texto: o.aberta ? 'Pôr o telhado' : 'Abrir por dentro', ic: 'vistas', ligado: Boolean(o.aberta), chave: 'abrir', ao: () => mudar({ aberta: !o.aberta }, o.aberta ? 'Pôr o telhado' : 'Abrir a casa') })),
      el('div', { class: 'acoes' },
        botao({ texto: 'Girar', ic: 'girar', titulo: 'Um quarto de volta. A tecla R gira aos poucos', parado, ao: () => app.agir(g.girarCasa(c, o.id, o.giro + Math.PI / 2)) && app.mudou('girou') }),
        botao({ texto: 'Menor', ic: 'menos', titulo: 'Casa menor', parado, ao: () => mudar(g.outraMedida(o, -1), 'Diminuir a casa') }),
        botao({ texto: 'Maior', ic: 'mais', titulo: 'Casa maior', parado, ao: () => mudar(g.outraMedida(o, 1), 'Aumentar a casa') }),
        botao({ texto: 'Trocar', ic: 'refaz', titulo: 'Outra casa do mesmo tamanho', parado, ao: () => mudar({ semente: o.semente + 1, ...vestirCasa(z, { w: o.w, d: o.d, semente: o.semente + 1 }) }, 'Trocar a casa') }),
        botao({ texto: 'Copiar', ic: 'copiar', titulo: 'Copiar (Ctrl+C)', ao: app.copiarSelecao }),
        botao({ texto: 'Apagar', ic: 'apagar', titulo: 'Apagar (Delete)', perigo: true, parado, ao: app.apagarSelecao })),
      linha(botao({ texto: 'Virar para a rua', ic: 'ruas', titulo: 'Encosta na rua mais perto, de frente para ela', parado, ao: virar })),
      secao(`Quem mora aqui (${gente.length + npcs.length})`,
        npcs.map((n) => el('div', { class: 'morador morador--npc' }, icone('pessoa'), el('div', {}, el('b', { texto: n.nome }), el('small', { texto: `${nomeDoOficio(n)}, personagem seu` })), botao({ ic: 'fechar', titulo: `Tirar ${n.nome} desta casa`, ao: () => app.agir(mudarNpc(c, n.id, { casa: 0 })) }))),
        gente.map((p) => morador(o, p)),
        contador('Quantos moram', gente.length, (v) => app.agir(quantosMoram(c, o.id, v)), { max: 40 }),
        lista('Pôr um personagem seu', [['', 'Escolher'], ...[...c.mesa.t.npcs.values()].filter((n) => n.casa !== o.id).map((n) => [n.id, n.nome])], '', (id) => id && app.agir(porNpc(c, Number(id), o.id)))),
      secao('A casa',
        texto('Nome', o.nome, (nome) => mudar({ nome }, 'Dar nome à casa'), SE_QUISER),
        lista('O que funciona nela', LOJAS_NA_LISTA, o.loja === undefined ? 'costume' : o.loja || 'nada', (id) => mudar({ loja: id === 'costume' ? undefined : id === 'nada' ? '' : id }, 'Mudar o que funciona na casa')),
        lista('Para que serve', TIPOS_DE_CASA.map((id) => [id, ZONAS[id].nome]), o.uso, (uso) => mudar({ uso }, 'Mudar para que a casa serve')),
        contador('Andares', o.andares, (andares) => mudar({ andares }, 'Mudar os andares'), { min: 1, max: 20 })),
      secao('O telhado',
        quadros('Forma do telhado', TELHADOS.map(([id, nome]) => [id, nome, minis[`telhado:${id}`]]), o.telhado.forma, (forma) => mudar({ telhado: { forma } }, 'Mudar o telhado'), { pequenos: true }),
        TELHA_QUE_SE_ESCOLHE.has(o.telhado.material) && escolha('Feito de', MATERIAIS, o.telhado.material, (material) => mudar({ telhado: { material } }, 'Mudar a telha')),
        cores('Cor do telhado', CORES_DE_TELHADO, o.telhado.cor, (cor) => mudar({ telhado: { cor } }, 'Mudar a cor do telhado')),
        liga('Virar a cumeeira', o.telhado.atraves, (atraves) => mudar({ telhado: { atraves } }, 'Virar a cumeeira'))),
      linha(botao({ texto: 'Refazer só este quarteirão', ic: 'refaz', ao: () => refazerAqui(o) })),
    ]
  }
  function refazerAqui(o) {
    const m = g.manchaDoQuarteirao(c, o.x, o.y)
    if (!m) return
    if (!app.agir(g.refazerPedaco(c, m))) return
    app.pressa = m.caixa
    app.dizer('Quarteirão refeito. O que você mexeu à mão ficou.')
  }
  function morador(o, p) {
    const chave = `${o.id}|${p.k}`
    const aberto = aberta === chave
    const mudar = (partes) => app.agir(mudarPessoa(c, o.id, p.k, partes))
    return el('div', { class: `morador${aberto ? ' morador--aberto' : ''}` },
      el('button', { type: 'button', class: 'morador__bt', 'aria-expanded': String(aberto), 'data-chave': `morador-${p.k}`, aoclick: () => { aberta = aberto ? null : chave; suja = true } }, el('b', { texto: p.nome }), el('small', { texto: `${nomeDoOficio(p)}, ${p.idade} anos` }), icone('seta')),
      aberto && el('div', { class: 'morador__corpo' },
        el('ol', { class: 'rotina' }, rotina(c, o, p).map(([h, f]) => el('li', {}, el('b', { texto: h }), el('span', { texto: f })))),
        nota(comMaiuscula(`${p.jeito}.`)),
        el('div', { class: 'com-botao' }, texto('Nome', p.nome, (nome) => nome && mudar({ nome })), botao({ texto: 'Trocar o nome', ic: 'refaz', titulo: 'Sorteia outro nome', ao: () => mudar({ nome: outroNome(p) }) })),
        lista('Ofício', [['crianca', 'Criança'], ...OFICIOS_EM_ORDEM], p.oficio, (oficio) => mudar({ oficio })),
        texto('Jeito', p.jeito, (jeito) => mudar({ jeito })),
        contador('Sai às', p.sai, (sai) => mudar({ sai }), { max: 23, mostra: (v) => `${v}h` }),
        contador('Volta às', p.volta, (volta) => mudar({ volta }), { max: 29, mostra: (v) => `${v % 24}h` })))
  }

  // -------------------------------------------------------------- rua, água, muro, área, planta

  function daRua(r) {
    const mudar = (partes, nome) => app.agir(g.mudarRua(c, r.id, partes, nome))
    const linhaDela = linhaDaRua(r)
    const dosLados = g.manchaDoTraco(linhaDela, r.largura / 2 + DOS_LADOS)
    return [
      cabeca(r.nome || RUAS.find((v) => v.chao === r.chao)?.nome || 'Rua', r.da ? 'Nasceu com o bairro. Se você mexer nela, ela passa a ser sua e fica quando o bairro se refaz.' : 'Puxe os pontos claros para mudar a forma. Dois cliques num ponto tiram ele.'),
      nomeDe('Nome da rua', 'ruas', r),
      secao('O chão', quadros('Tipo de rua', RUAS.map((v) => [v.chao + v.id, v.nome, minis[`rua:${v.id}`]]), r.chao + (RUAS.find((v) => v.chao === r.chao && Math.abs(v.largura - r.largura) < 0.5) || {}).id, (id) => { const v = RUAS.find((x) => x.chao + x.id === id); mudar({ chao: v.chao, largura: v.largura }, 'Mudar o tipo da rua') }, { pequenos: true }),
        reguaDaForma('Largura', r, 'ruas', 'largura', { min: 1.2, max: 10, passo: 0.2 }, (largura) => g.mudarRua(c, r.id, { largura })),
        lista('Feita de', CHAOS, r.chao, (chao) => mudar({ chao }, 'Mudar o chão da rua')),
        liga('Reta entre os pontos', r.reta, (reta) => mudar({ reta }, 'Mudar o traço da rua')),
        lista('Quando passa pela água', PONTES, r.travessia || 'auto', (travessia) => mudar({ travessia }, 'Mudar a ponte'))),
      secao('O que nasce dos dois lados', el('div', { class: 'fichas' }, [...TIPOS_DE_CASA.map((id) => [id, ZONAS[id].nome, ZONAS[id].cor]), ['nada', 'Nada', '#6b665c']].map(([id, nome, cor]) => el('button', { type: 'button', class: 'chapa', 'data-chave': `lado-${id}`, aoclick: () => { if (app.agir(id === 'nada' ? g.apagarZona(c, dosLados) : g.pintarZona(c, dosLados, app.jeito(id)))) app.pressa = dosLados.caixa } }, el('i', { class: 'ponto', style: `background:${cor}` }), nome)))),
      secao('Mexer na rua', linha(botao({ texto: 'Dividir', ic: 'dividir', ao: () => pedir('dividir', 'Clique no lugar onde a rua vira duas.', r.id) }), botao({ texto: 'Juntar com outra', ic: 'juntar', ao: () => pedir('juntar', 'Clique na rua que se junta a esta. As pontas precisam estar perto.', r.id) })),
        linha(botao({ texto: 'Apagar um trecho', ic: 'apagar', ao: () => pedir('trecho', 'Clique no começo do trecho.', r.id) }), apagar('Apagar a rua'))),
    ]
  }
  function daArea(a) {
    const mudar = (partes, nome) => app.agir(b.mudarLugar(c, a.id, partes, nome))
    const praca = a.tipo === 'praca'
    return [
      cabeca(a.nome || (praca ? 'Praça' : 'Plantação'), 'Puxe os pontos claros para mudar a forma.', ZONAS[a.tipo].cor),
      nomeDe(praca ? 'Nome da praça' : 'Nome da plantação', 'areas', a),
      praca ? secao('No meio', quadros('No meio da praça', MEIOS_DE_PRACA.map(([id, nome]) => [id, nome, minis[`solta:${id}`]]), a.meio, (meio) => mudar({ meio }, 'Mudar o meio da praça'), { pequenos: true }), liga('Barracas de feira', a.barracas, (barracas) => mudar({ barracas }, 'Mudar as barracas')), liga('Árvores na praça', a.arvores, (arvores) => mudar({ arvores }, 'Mudar as árvores da praça')))
        : secao('O que se planta', quadros('Lavoura', LAVOURAS.map(([id, nome]) => [id, nome, minis[`lavoura:${id}`]]), a.lavoura, (lavoura) => mudar({ lavoura }, 'Mudar a lavoura'), { pequenos: true }), regua('Direção das fileiras', { min: 0, max: 175, passo: 5, valor: Math.round((((a.giro * 180) / Math.PI) % 180) / 5) * 5, mostra: (v) => `${v} graus`, solta: (v) => mudar({ giro: (v * Math.PI) / 180 }, 'Virar as fileiras') }), liga('Cerca em volta', a.cerca, (cerca) => mudar({ cerca }, 'Mudar a cerca'))),
      linha(botao({ texto: 'Copiar', ic: 'copiar', ao: app.copiarSelecao }), apagar(praca ? 'Apagar a praça' : 'Apagar a plantação')),
    ]
  }
  function daAgua(a) {
    const mudar = (partes, nome) => app.agir(t.mudarAgua(c, a.id, partes, nome))
    const nome = { mar: 'Mar', rio: 'Rio', lago: 'Lago', terra: 'Terra' }[a.qual] || (a.faz === 'terra' ? 'Terra' : 'Água')
    return [
      cabeca(a.nome || nome, 'Puxe os pontos claros para mudar a forma. A cidade se arruma em volta.', a.faz === 'terra' ? '#8aa95e' : '#4a96b2'),
      nomeDe(`Nome ${nome === 'Terra' || nome === 'Água' ? 'da' : 'do'} ${nome.toLowerCase()}`, 'aguas', a),
      secao('A forma', a.raio ? reguaDaForma('Grossura', a, 'aguas', 'raio', { min: 1.5, max: 30, passo: 0.5 }, (raio) => t.mudarAgua(c, a.id, { raio })) : nota('Clique num ponto pequeno entre dois grandes para pôr mais um.'),
        a.faz !== 'terra' && escolha('Beira', BEIRAS, a.beira || 'praia', (beira) => mudar({ beira }, 'Mudar a beira'))),
      linha(botao({ texto: 'Copiar', ic: 'copiar', ao: app.copiarSelecao }), apagar(`Apagar ${nome === 'Terra' || nome === 'Água' ? 'a' : 'o'} ${nome.toLowerCase()}`)),
    ]
  }
  function daObra(o) {
    const nome = OBRAS[o.feitio].nome
    return [
      cabeca(o.nome || nome, 'Puxe os pontos claros para mudar a forma.'),
      nomeDe(`Nome do ${nome.toLowerCase()}`, 'obras', o),
      secao('A forma', reguaDaForma('Largura', o, 'obras', 'largura', { min: 1.4, max: 14, passo: 0.2 }, (largura) => t.mudarLinha(c, 'obras', o.id, { largura }, `Mudar o ${nome.toLowerCase()}`)),
        lista('Feito de', [['cascalho', 'Pedra solta'], ['lajotas', 'Laje de pedra'], ['terra-batida', 'Terra e madeira'], ['paralelepipedo', 'Pedra cortada']], o.chao, (chao) => app.agir(t.mudarLinha(c, 'obras', o.id, { chao }, `Mudar o ${nome.toLowerCase()}`)))),
      linha(botao({ texto: 'Copiar', ic: 'copiar', ao: app.copiarSelecao }), apagar(`Apagar o ${nome.toLowerCase()}`)),
    ]
  }
  function doMuro(m) {
    return [
      cabeca(m.nome || 'Muralha', 'Onde uma rua atravessa, o portão se abre sozinho.'),
      nomeDe('Nome da muralha', 'muros', m),
      secao('A forma', reguaDaForma('Grossura', m, 'muros', 'largura', { min: 1.2, max: 6, passo: 0.2 }, (largura) => t.mudarLinha(c, 'muros', m.id, { largura }, 'Mudar a grossura')),
        regua('Uma torre a cada', { ...ENTRE_TORRES, valor: m.cadaTorre, mostra: quadrados, solta: (cadaTorre) => app.agir(t.mudarLinha(c, 'muros', m.id, { cadaTorre }, 'Mudar as torres')) }),
        liga('Fechada em volta', m.fechada, (fechada) => app.agir(t.mudarLinha(c, 'muros', m.id, { fechada }, 'Fechar a muralha')))),
      linha(botao({ texto: 'Copiar', ic: 'copiar', ao: app.copiarSelecao }), apagar('Apagar a muralha')),
    ]
  }
  function daPlanta(p) {
    const solta = p.grupo === 'solta'
    const nome = solta ? SOLTAS.find((s) => s.id === p.qual).nome : PLANTAS[p.grupo].nome.replace(/s$/, '')
    return [
      cabeca(nome, solta ? 'Arraste para mover.' : 'Para mexer em várias, arraste uma caixa ou use o pincel em Verde.'),
      !solta && secao('O que é', quadros('Tipo de planta', Object.entries(PLANTAS).map(([id, v]) => [id, v.nome, minis[`planta:${id}`]]), p.grupo, (grupo) => app.agir(t.mudarPlanta(c, p.id, { grupo, peca: PLANTAS[grupo].pecas[p.id % PLANTAS[grupo].pecas.length], r: PLANTAS[grupo].raio * p.tam }, 'Trocar a planta')), { pequenos: true }),
        regua('Tamanho', { min: TAMANHO_DA_PLANTA[0], max: TAMANHO_DA_PLANTA[1], passo: 0.05, valor: p.tam, mostra: porCento, solta: (v) => app.agir(t.mudarPlanta(c, p.id, { tam: v, r: (p.r / p.tam) * v }, 'Mudar o tamanho')) })),
      linha(botao({ texto: 'Girar', ic: 'girar', ao: () => app.agir(t.mudarPlanta(c, p.id, { giro: p.giro + Math.PI / 4 }, 'Girar')) }), botao({ texto: 'Copiar', ic: 'copiar', ao: app.copiarSelecao }), apagar('Apagar')),
    ]
  }

  // -------------------------------------------------------------- várias

  function deVarios() {
    const NOMES = { casas: ['casa', 'casas'], plantas: ['planta', 'plantas'], ruas: ['rua', 'ruas'], areas: ['mancha', 'manchas'], aguas: ['água', 'águas'], obras: ['obra', 'obras'], muros: ['muralha', 'muralhas'], zonas: ['bairro', 'bairros'] }
    const conta = new Map()
    for (const s of app.sel) conta.set(s.tabela, (conta.get(s.tabela) || 0) + 1)
    const casas = app.sel.filter((s) => s.tabela === 'casas').map((s) => s.id)
    const nasCasas = (nome, partes) => app.agir(g.fazer(c, nome, null, () => {
      for (const id of casas) if (!c.pega('casas', id).trancada || 'trancada' in partes) g.mudarCasa(c, id, typeof partes === 'function' ? partes(c.pega('casas', id)) : partes)
      return true
    }))
    const trancadas = casas.every((id) => c.pega('casas', id).trancada)
    return [
      cabeca(`${app.sel.length} coisas escolhidas`, [...conta].map(([qual, n]) => `${n} ${NOMES[qual][n > 1 ? 1 : 0]}`).join(', ')),
      linha(botao({ texto: 'Copiar', ic: 'copiar', ao: app.copiarSelecao }), botao({ texto: 'Girar', ic: 'girar', ao: () => app.girar(Math.PI / 12) }), apagar('Apagar')),
      nota('Arraste qualquer uma para mover todas. A bolinha dourada gira o grupo.'),
      casas.length > 0 && secao('As casas escolhidas',
        linha(botao({ texto: trancadas ? 'Destrancar todas' : 'Trancar todas', ic: trancadas ? 'tranca' : 'destranca', ao: () => nasCasas(trancadas ? 'Destrancar as casas' : 'Trancar as casas', { trancada: !trancadas }) })),
        linha(botao({ texto: 'Um andar a menos', ic: 'menos', ao: () => nasCasas('Tirar um andar', (o) => ({ andares: Math.max(1, o.andares - 1) })) }), botao({ texto: 'Um andar a mais', ic: 'mais', ao: () => nasCasas('Pôr um andar', (o) => ({ andares: Math.min(20, o.andares + 1) })) })),
        cores('Cor dos telhados', CORES_DE_TELHADO, null, (cor) => nasCasas('Mudar a cor dos telhados', { telhado: { cor } }))),
      conta.has('plantas') && conta.size > 1 && linha(botao({ texto: 'Ficar só com as casas', ao: () => app.selecionar(app.sel.filter((s) => s.tabela === 'casas')) }), botao({ texto: 'Ficar só com as plantas', ao: () => app.selecionar(app.sel.filter((s) => s.tabela === 'plantas')) })),
    ]
  }

  return { quadro }
}
