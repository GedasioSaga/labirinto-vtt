// ACHAR E ARRUMAR: a lista ao lado do mapa (só as linhas à vista existem na página), as camadas e a tira que muda vários pinos de uma vez.
import { CORES } from '../arte/pinos.js'
import { ESTADOS, procurar } from '../conta/busca.js'
import { CENAS } from '../conta/cenas.js'
import { IDS_DE_INTENCAO, INTENCOES } from '../conta/intencoes.js'
import { apagar, mudar, mudarCamada } from '../conta/mapa.js'
import { estadoDoMestre, palavraDoEstado } from '../conta/quemve.js'
import { app, avisar, botao, botaoIc, el, fazer, ic, recado, repor } from './nucleo.js'
import { miniatura } from './pintura.js'

const LINHA = 46
const SOBRA = 6

export function criarLista({ irAte, som }) {
  const filtro = { texto: '', cena: 'aqui', intencao: '', estado: '' }
  const cabeca = el('div', { class: 'lista__cabeca' })
  const rolo = el('div', { class: 'lista__rolo rola', role: 'listbox', 'aria-label': 'Pinos', tabindex: '0', 'aria-multiselectable': 'true' })
  const cheio = el('div', { class: 'lista__cheio' })
  const vazio = el('div', { class: 'lista__vazio', hidden: true })
  const camadas = el('div', { class: 'camadas' })
  rolo.append(cheio)
  const no = el('aside', { class: 'lista', 'aria-label': 'Lista de pinos', inert: true }, cabeca, rolo, vazio, camadas)
  const lote = el('div', { class: 'lote', role: 'toolbar', 'aria-label': 'Mudar vários pinos', hidden: true })
  let achados = []
  let cursor = 0

  function linha(p, i) {
    const e = estadoDoMestre(app.mundo, p)
    const estado = palavraDoEstado(e)
    const onde = filtro.cena === 'aqui' ? '' : `${CENAS[p.cena].nome}, `
    return el('div', { class: 'pino-linha', role: 'option', 'aria-selected': String(app.sel.has(p.id) || app.aberto === p.id), 'data-cursor': i === cursor, estilo: { transform: `translateY(${i * LINHA}px)` }, 'data-id': p.id },
      miniatura({ ...p, foto: p.naCabeca ? p.imagem : null }, 38, 1), el('span', { class: 'pino-linha__nome', texto: p.nome || p.nomeMeu || INTENCOES[p.intencao].nome }), el('span', { class: 'pino-linha__sub' }, `${onde}${ESTADOS[estado].toLowerCase()}`, e.vistoPor.map((q) => el('i', { estilo: { '--cor': app.mundo.jogo.pessoas[q].cor } }))))
  }
  function linhas() {
    const [de, ate] = [Math.max(0, Math.floor(rolo.scrollTop / LINHA) - SOBRA), Math.min(achados.length, Math.ceil((rolo.scrollTop + rolo.clientHeight) / LINHA) + SOBRA)]
    cheio.replaceChildren(...achados.slice(de, ate).map((p, k) => linha(p, de + k)))
  }
  rolo.addEventListener('scroll', linhas, { passive: true })
  const escolher = (p, e) => {
    if (e.shiftKey || e.ctrlKey) { if (app.aberto) { app.sel.add(app.aberto); app.aberto = null; app.gaveta = null } if (app.sel.has(p.id)) app.sel.delete(p.id); else app.sel.add(p.id); avisar(); return }
    irAte(p.id)
  }
  rolo.addEventListener('click', (e) => { const l = e.target.closest('.pino-linha'); if (!l) return; cursor = achados.findIndex((p) => p.id === l.dataset.id); escolher(achados[cursor], e) })
  const teclasDaLista = (e) => {
    const passo = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[e.key]
    if (passo) { e.preventDefault(); cursor = Math.max(0, Math.min(achados.length - 1, cursor + passo)); const topo = cursor * LINHA; if (topo < rolo.scrollTop) rolo.scrollTop = topo; else if (topo + LINHA > rolo.scrollTop + rolo.clientHeight) rolo.scrollTop = topo + LINHA - rolo.clientHeight; linhas() }
    if (e.key === 'Enter' && achados[cursor]) { e.preventDefault(); escolher(achados[cursor], e) }
  }
  rolo.addEventListener('keydown', teclasDaLista)

  function montarCabeca() {
    const escolha = (nome, chave, opcoes) => el('select', { class: 'gr-texto', 'aria-label': nome, k: `filtro-${chave}`, value: filtro[chave], ao: { change: (e) => { filtro[chave] = e.target.value; cursor = 0; rolo.scrollTop = 0; desenhar('tudo') } } }, opcoes.map(([v, t]) => el('option', { value: v, texto: t })))
    repor(cabeca,
      el('div', { class: 'lista__topo' }, el('h2', { texto: 'Pinos' }), el('span', { class: 'lista__conta', texto: String(achados.length) }), el('span', { class: 'vao' }), botao('Escolher todos', null, () => { app.sel = new Set(achados.filter((p) => p.cena === app.cena).map((p) => p.id)); app.aberto = null; app.gaveta = null; avisar() }, { class: 'gr-bt gr-bt--mini', k: 'todos', disabled: achados.length < 2 }), botaoIc('Fechar a lista (L)', 'fechar', () => { app.lista = false; avisar() }, { k: 'fechar-lista' })),
      el('div', { class: 'busca' }, ic('busca'), el('input', { class: 'gr-texto', type: 'search', placeholder: 'Procurar pelo nome ou pelo texto', 'aria-label': 'Procurar pino', k: 'busca-pino', value: filtro.texto, autocomplete: 'off', spellcheck: 'false', ao: { input: (e) => { filtro.texto = e.target.value; cursor = 0; rolo.scrollTop = 0; desenhar('tudo') }, keydown: teclasDaLista } }), filtro.texto ? null : el('kbd', { texto: '/' })),
      el('div', { class: 'lista__filtros' }, escolha('Onde', 'cena', [['aqui', 'Nesta cena'], ['', 'Todas as cenas']]), escolha('Tipo', 'intencao', [['', 'Todo tipo'], ...IDS_DE_INTENCAO.map((id) => [id, INTENCOES[id].nome])]), escolha('Estado', 'estado', [['', 'Todo estado'], ...Object.entries(ESTADOS)])))
  }
  function montarCamadas() {
    const { mapa } = app.mundo
    const quantos = {}
    for (const id of mapa.ordem) if (mapa.pinos[id].cena === app.cena) quantos[mapa.pinos[id].camada] = (quantos[mapa.pinos[id].camada] ?? 0) + 1
    repor(camadas, el('div', { class: 'camadas__topo' }, el('span', { class: 'camadas__nome', texto: 'Camadas' }), el('span', { texto: 'eu vejo' }), el('span', { texto: 'eles veem' })), mapa.camadas.map((c) => el('div', { class: 'camada', 'data-ligada': c.ligada }, el('i', { estilo: { '--cor': c.cor } }), el('span', { class: 'camada__nome' }, c.nome, el('small', { texto: String(quantos[c.id] ?? 0) })),
      el('button', { type: 'button', role: 'switch', class: 'chavinha', 'aria-checked': String(c.ligada), 'aria-label': `${c.nome}: eu vejo`, k: `cam-${c.id}`, ao: { click: () => fazer(mudarCamada(mapa, c.id, { ligada: !c.ligada })) } }, el('span', { class: 'gr-liga__trilho' })),
      el('button', { type: 'button', role: 'switch', class: 'chavinha', 'aria-checked': String(c.paraEles), 'aria-label': `${c.nome}: eles veem`, k: `eles-${c.id}`, ao: { click: () => fazer(mudarCamada(mapa, c.id, { paraEles: !c.paraEles })) } }, el('span', { class: 'gr-liga__trilho' })))))
  }

  /** Vários escolhidos: a tira que muda todos de uma vez, num gesto só. */
  function montarLote() {
    const ids = [...app.sel]
    lote.hidden = app.tela !== 'mestre' || ids.length < 2
    if (lote.hidden) return
    const todos = (pedaco, dito) => { fazer(mudar(app.mundo.mapa, ids, pedaco)); if (dito) recado(dito) }
    const escolha = (nome, opcoes, fn, k) => el('select', { class: 'gr-texto', 'aria-label': nome, k, value: '', ao: { change: (e) => fn(e.target.value) } }, [['', nome], ...opcoes].map(([v, t]) => el('option', { value: v, texto: t })))
    const todosEscondidos = ids.every((id) => app.mundo.mapa.pinos[id].escondido)
    repor(lote,
      el('strong', { class: 'lote__conta', texto: `${ids.length} pinos` }),
      el('div', { class: 'cores cores--mini' }, CORES.map((cor) => el('button', { type: 'button', class: 'cor', k: `lote-${cor}`, 'aria-label': `Todos na cor ${cor}`, estilo: { '--cor': cor }, ao: { click: () => todos({ cor }) } }))),
      botao(todosEscondidos ? 'Mostrar' : 'Esconder', todosEscondidos ? 'olho' : 'cego', () => todos({ escondido: !todosEscondidos }), { class: 'gr-bt gr-bt--mini', k: 'lote-esconder' }),
      escolha('Quem vê', [['todos', 'Todos'], ['mestre', 'Só eu']], (modo) => todos((p) => ({ quem: { ...p.quem, modo } })), 'lote-quem'),
      escolha('Camada', app.mundo.mapa.camadas.map((c) => [c.id, c.nome]), (camada) => todos({ camada }), 'lote-camada'),
      botao('Colar estilo', 'pincel', () => todos(app.estilo.estilo, 'Estilo colado em todos.'), { class: 'gr-bt gr-bt--mini', k: 'lote-estilo', disabled: !app.estilo, title: app.estilo ? 'Cola o estilo copiado (V)' : 'Copie antes o estilo de um pino (C)' }),
      botao('Apagar', 'lixo', () => { som.tocar('tira'); app.sel = new Set(); fazer(apagar(app.mundo.mapa, ids)); recado(`${ids.length} pinos saíram do mapa. Ctrl+Z traz de volta.`) }, { class: 'gr-bt gr-bt--mini gr-bt--sair', k: 'lote-apagar' }),
      botaoIc('Soltar todos (Esc)', 'fechar', () => { app.sel = new Set(); avisar() }, { k: 'lote-soltar' }))
  }

  function desenhar(porQue) {
    montarLote()
    const ver = app.tela === 'mestre' && app.lista
    no.inert = !ver
    no.dataset.aberta = String(ver)
    if (!ver || porQue === 'andar') return
    achados = procurar(app.mundo, { texto: filtro.texto, cena: filtro.cena === 'aqui' ? app.cena : null, intencao: filtro.intencao || null, estado: filtro.estado || null })
    cursor = Math.min(cursor, Math.max(0, achados.length - 1))
    cheio.style.height = `${achados.length * LINHA}px`
    montarCabeca()
    vazio.hidden = achados.length > 0
    rolo.hidden = achados.length === 0
    if (!achados.length) { const filtrando = filtro.texto || filtro.intencao || filtro.estado; repor(vazio, el('p', { texto: filtrando ? 'Nenhum pino com isso.' : 'Esta cena ainda não tem pinos. Pegue um na bandeja e clique no mapa.' }), filtrando ? botao('Limpar a busca', null, () => { Object.assign(filtro, { texto: '', intencao: '', estado: '' }); desenhar('tudo') }, { class: 'gr-bt gr-bt--mini', k: 'limpar' }) : null) }
    linhas()
    montarCamadas()
  }
  return { no, lote, desenhar, focar() { cabeca.querySelector('[data-k="busca-pino"]')?.focus() } }
}
