// A TELA DA JOGADORA: anda, acha, abre o cartão, anota, marca como resolvido e chama o grupo. Só mexe com o recorte dela: o que o mestre guarda
// não passa por aqui.
import { ICONES } from '../arte/icones.js'
import { CENAS } from '../conta/cenas.js'
import { apelido, cartaoPara, doApelido, recorte } from '../conta/quemve.js'
import { partesDoTexto } from '../conta/regras.js'
import { app, avisar, botao, botaoIc, el, evento, ic, noJogo, recado, repor } from './nucleo.js'
import { iconeSvg, miniatura } from './pintura.js'
import { vistaDela } from './vistas.js'

const CASAS_POR_SEGUNDO = 8
const CHAMADOS = [['olhem', 'Olhem aqui', 'olho', '#f3ba66'], ['vamos', 'Quero ir lá', 'pegadas', '#8fc79a'], ['cuidado', 'Cuidado', 'perigo', '#ef8f80']]

export function criarJogadora({ q, som, aoChamar }) {
  const carta = el('section', { class: 'carta', role: 'dialog', 'aria-label': 'Cartão', hidden: true })
  const barra = el('div', { class: 'dela' })
  const diario = el('aside', { class: 'diario', 'aria-label': 'Diário', inert: true })
  const inteira = el('button', { type: 'button', class: 'inteira', hidden: true, 'aria-label': 'Fechar a foto', ao: { click: () => { inteira.hidden = true } } })
  const menu = el('div', { class: 'chamar', role: 'menu', hidden: true })
  /** O cartão aberto: { id (apelido), modo, parte, trancado, errou, dados }. */
  let [aberto, noDiario, chamando, passo, montada] = [null, false, null, 0, null]
  /** Os pinos que esta pessoa já tinha na tela, para o novo chamar atenção uma vez só. */
  const conhecidos = new Map()

  const eu = () => app.mundo.jogo.pessoas[app.quem]
  const daVez = () => recorte(app.mundo, app.quem)
  const idDe = (k) => doApelido(app.mundo, k, app.quem)

  // ---------------------------------------------------------------- andar
  function andarAte(x, y) {
    cancelAnimationFrame(passo)
    const cena = eu().cena
    let antes = performance.now()
    const um = () => {
      const p = eu()
      if (p.cena !== cena || app.tela !== 'jogadora' || aberto) return
      const t = performance.now()
      const [dx, dy] = [x - p.x, y - p.y]
      const falta = Math.hypot(dx, dy)
      const anda = Math.min(falta, (CASAS_POR_SEGUNDO * Math.min(60, t - antes)) / 1000)
      antes = t
      if (falta < 0.02) return
      evento({ tipo: 'andar', quem: app.quem, x: p.x + (dx / falta) * anda, y: p.y + (dy / falta) * anda }, 'andar')
      passo = requestAnimationFrame(um)
    }
    passo = requestAnimationFrame(um)
  }

  // ---------------------------------------------------------------- o cartão
  function abrir(id, modo) {
    const dados = cartaoPara(app.mundo, id, app.quem)
    aberto = { id: dados.id, modo, parte: 0, trancado: false, dados }
    som.tocar('papel', 0.8)
  }
  function fechar() { if (!aberto) return false; aberto = null; avisar(); q.canvas.focus({ preventScroll: true }); return true }
  function tocar(k) {
    const id = idDe(k)
    if (!id) return
    const antes = aberto
    evento({ tipo: 'tocar', pino: id, quem: app.quem })
    // Pino sem frase de toque, ou que já gastou a sua: abre assim mesmo o que ela já leu, senão parece quebrado.
    if (aberto === antes && eu().cena === app.mundo.mapa.pinos[id].cena) { const p = app.mundo.mapa.pinos[id]; if (p.texto || p.imagem) { abrir(id, 'cartao'); avisar() } else { q.animar(k, 'abana'); recado(p.nome ? `${p.nome}.` : 'Nada acontece.') } }
  }
  function trancado(id, jeito, errou) { const p = app.mundo.mapa.pinos[id]; aberto = { id: apelido(app.mundo, id, app.quem), modo: 'trancado', jeito, errou, dados: { nome: p.nomeNoMapa ? p.nome : '', forma: p.forma, cor: p.cor, material: p.material, icone: p.icone } }; som.tocar('trancado') }

  function miolo() {
    const { modo, dados, parte } = aberto
    const id = idDe(aberto.id)
    const topo = (texto) => el('div', { class: 'carta__topo' }, miniatura({ ...dados, foto: null }, 52), el('h2', { texto }), botaoIc('Fechar (Esc)', 'fechar', fechar, { class: 'bt-ic bt-ic--tinta', k: 'fechar-carta' }))
    if (modo === 'trancado') {
      return [topo(dados.nome || 'Trancado'), el('div', { class: 'carta__tranca' }, iconeSvg('cadeado', ICONES),
        aberto.jeito === 'senha' ? el('form', { class: 'senha', ao: { submit: (e) => { e.preventDefault(); const resposta = new FormData(e.target).get('resposta'); if (resposta.trim()) evento({ tipo: 'tentar', pino: id, quem: app.quem, resposta }) } } }, el('label', { for: 'resposta', texto: aberto.errou ? 'Não é essa. Tente outra palavra.' : 'Está trancado. Qual é a palavra?' }), el('div', { class: 'linha' }, el('input', { id: 'resposta', name: 'resposta', class: 'carta__campo', autocomplete: 'off', k: 'resposta', maxlength: 40 }), el('button', { type: 'submit', class: 'bt-lacre', texto: 'Tentar' }))) : el('p', { class: 'carta__texto', texto: 'Está trancado, e nada do que você carrega abre.' }))]
    }
    const partes = partesDoTexto(dados.texto)
    const porPartes = modo === 'texto' && partes.length > 1
    const mostra = porPartes ? partes.slice(0, parte + 1) : partes
    const falta = porPartes && parte < partes.length - 1
    const { jogo } = app.mundo
    const chaveDaNota = `${app.quem}.${id}`
    const quemResolveu = (jogo.resolvidos[id] ?? []).map((x) => jogo.pessoas[x].nome)
    return [
      dados.imagem ? el('button', { type: 'button', class: 'carta__foto', 'aria-label': 'Ver a imagem inteira', ao: { click: () => verInteira(dados.imagem) } }, el('img', { src: dados.imagem, alt: '' })) : null,
      topo(dados.nome || 'Sem nome'),
      mostra.map((t, i) => el('p', { class: 'carta__texto', 'data-chega': porPartes && i === parte && parte > 0 && !app.calmo, texto: t })),
      falta ? el('button', { type: 'button', class: 'bt-lacre carta__segue', k: 'segue', ao: { click: () => { aberto.parte++; som.tocar('papel', 0.5); avisar() } } }, 'Continuar', el('span', { class: 'carta__pontos', texto: `${parte + 1} de ${partes.length}` })) : null,
      el('label', { class: 'carta__nota' }, el('span', { texto: 'Sua nota, só você lê' }), el('textarea', { rows: 1, k: 'nota', placeholder: 'Escreva uma lembrança', value: jogo.notas[chaveDaNota] ?? '', ao: { change: (e) => noJogo({ notas: { ...app.mundo.jogo.notas, [chaveDaNota]: e.target.value.trim() } }) } })),
      el('div', { class: 'carta__pe' },
        el('button', { type: 'button', class: 'carta__bt', k: 'resolvido', 'aria-pressed': String(quemResolveu.length > 0), ao: { click: () => resolver(id) } }, ic('certo'), quemResolveu.length ? 'Resolvido' : 'Marcar como resolvido'),
        el('button', { type: 'button', class: 'carta__bt', k: 'chamar', ao: { click: () => { const p = app.mundo.mapa.pinos[id]; fechar(); chamar(p.x, p.y, 'olhem') } } }, ic('chama'), 'Chamar o grupo')),
      quemResolveu.length ? el('span', { class: 'carimbo', 'data-bate': aberto.bateu && !app.calmo, texto: 'Resolvido' }) : null,
    ]
  }
  function resolver(id) {
    const { resolvidos } = app.mundo.jogo
    const tem = (resolvidos[id] ?? []).length > 0
    aberto.bateu = !tem
    if (!tem) som.tocar('carimbo')
    noJogo({ resolvidos: { ...resolvidos, [id]: tem ? [] : [app.quem] } })
  }
  function verInteira(url) { inteira.replaceChildren(el('img', { src: url, alt: '' })); inteira.hidden = false; inteira.focus() }
  function colocarCarta() {
    if (carta.hidden) return
    const c = q.cabeca(aberto.id)
    const [W, H] = q.tamanho
    const [w, h] = [carta.offsetWidth, carta.offsetHeight]
    const cx = c?.x ?? W / 2
    const direita = cx < W / 2
    const x = c ? Math.max(12, Math.min(W - w - 12, direita ? cx + c.r + 34 : cx - c.r - 34 - w)) : (W - w) / 2
    const y = Math.max(12, Math.min(H - h - 96, (c?.y ?? H / 2) - h * 0.4))
    carta.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
    carta.style.setProperty('--origem', c ? `${Math.round(c.x - x)}px ${Math.round(c.y - y)}px` : '50% 50%')
  }

  // ---------------------------------------------------------------- chamar o grupo
  function chamar(x, y, tipo) {
    const [, nome, , cor] = CHAMADOS.find((c) => c[0] === tipo)
    menu.hidden = true; chamando = null
    som.tocar('chama')
    for (let i = 0; i < 3; i++) q.onda(x, y, cor, { t0: performance.now() + i * 260, dura: 1000, raio: 64 })
    recado(`Você chamou o grupo: ${nome.toLowerCase()}.`)
    aoChamar({ x, y, nome, cor, quem: eu().nome, cena: eu().cena })
    avisar('andar')
  }
  function abrirMenu(x, y, cx, cy) {
    repor(menu, CHAMADOS.map(([tipo, nome, icone]) => el('button', { type: 'button', role: 'menuitem', class: 'chamar__op', 'data-tipo': tipo, ao: { click: () => chamar(x, y, tipo) } }, iconeSvg(icone, ICONES), nome)))
    const c = q.canvas.getBoundingClientRect()
    menu.style.transform = `translate(${Math.min(c.width - 180, cx - c.left + 6)}px, ${Math.min(c.height - 230, cy - c.top + 6)}px)`
    menu.hidden = false
    menu.querySelector('button').focus({ preventScroll: true })
  }

  // ---------------------------------------------------------------- barra e diário
  function montarBarra(r) {
    repor(barra,
      el('span', { class: 'dela__eu' }, el('span', { class: 'pessoa__ficha', estilo: { '--cor': r.eu.cor }, texto: r.eu.nome[0] }), r.eu.nome),
      el('div', { class: 'dela__tem', 'aria-label': 'O que você tem' }, r.eu.tem.slice(-5).map((t) => el('span', { class: 'etiqueta etiqueta--clara', texto: t }))),
      botao('Diário', 'livro', () => { noDiario = !noDiario; avisar() }, { k: 'diario', 'aria-expanded': String(noDiario) }), r.diario.length ? el('span', { class: 'dela__conta', texto: String(r.diario.length) }) : null,
      botao(chamando ? 'Clique no lugar' : 'Chamar o grupo', 'chama', () => { chamando = !chamando; avisar() }, { k: 'chamar-barra', 'aria-pressed': String(Boolean(chamando)) }))
  }
  function montarDiario(r) {
    diario.inert = !noDiario
    diario.dataset.aberta = String(noDiario)
    if (!noDiario) return
    repor(diario, el('div', { class: 'diario__topo' }, el('h2', { texto: 'Diário' }), botaoIc('Fechar', 'fechar', () => { noDiario = false; avisar() }, { class: 'bt-ic bt-ic--tinta', k: 'fechar-diario' })),
      el('div', { class: 'diario__folhas rola', 'data-rola': 'diario' }, r.diario.length ? r.diario.map((d) => el('article', { class: 'folha', 'data-resolvido': d.resolvido }, el('h3', {}, iconeSvg(d.icone, ICONES), d.nome), partesDoTexto(d.texto).map((t) => el('p', { texto: t })), d.nota ? el('p', { class: 'folha__nota', texto: d.nota }) : null, el('footer', { texto: `${d.cena}${d.resolvido ? ', resolvido' : ''}` }))) : el('p', { class: 'diario__vazio', texto: 'Ainda em branco. As pistas e missões que você ler ficam guardadas aqui.' })))
  }

  /** Pino que ela nunca teve na tela: finca, faz uma onda e fica com o ponto de novo até ela abrir. */
  function saudar(r) {
    const chave = `${app.quem}.${r.cena}`
    const ja = conhecidos.get(chave)
    conhecidos.set(chave, new Set(r.pinos.map((p) => p.id)))
    if (!ja) return
    r.pinos.filter((p) => !ja.has(p.id)).slice(0, 6).forEach((p, i) => {
      q.animar(p.id, app.calmo ? 'surge' : 'crava', { t0: performance.now() + i * 90 })
      if (!app.calmo) for (const espera of [260, 900]) q.onda(p.x, p.y, '#ffd27a', { t0: performance.now() + espera + i * 90, dura: 1100, raio: 40 })
    })
  }

  // ---------------------------------------------------------------- o que o mestre mandou acontecer
  function efeitos(lista) {
    if (app.tela !== 'jogadora') return
    const { mapa } = app.mundo
    let espera = 0
    for (const e of lista) {
      if (!e.para.includes(app.quem)) continue
      if (e.tipo === 'som') setTimeout(() => som.tocar(e.som), (espera += 90) - 90)
      else if (e.tipo === 'cartao' || e.tipo === 'texto') abrir(e.pino, e.tipo)
      else if (e.tipo === 'foto') { const { imagem } = mapa.pinos[e.pino]; if (imagem) verInteira(imagem); else abrir(e.pino, 'cartao') }
      else if (e.tipo === 'item') recado(`Você ganhou: ${e.item}.`)
      else if (e.tipo === 'area') recado(`Agora dá para ver ${CENAS[e.cena].areas.find((a) => a.id === e.area).nome.toLowerCase()}.`)
      else if (e.tipo === 'achou') { som.tocar('achou'); recado('Você achou alguma coisa.') }
      else if (e.tipo === 'trancado') trancado(e.pino, e.jeito, e.errou)
      else if (e.tipo === 'batalha') recado('Batalha! No programa, a luta abre daqui.', 'ruim')
      else if (e.tipo === 'cena') aberto = null
    }
  }
  function desenhar(porQue) {
    const ver = app.tela === 'jogadora'
    barra.hidden = !ver
    if (!ver) { carta.hidden = true; diario.dataset.aberta = 'false'; diario.inert = true; menu.hidden = true; inteira.hidden = true; aberto = null; montada = null; noDiario = false; chamando = null; return }
    const r = daVez()
    q.trocarVista(vistaDela(r, aberto?.id ?? null))
    saudar(r)
    if (porQue === 'andar') return
    montarBarra(r); montarDiario(r)
    carta.hidden = aberto === null
    if (aberto) {
      const abriu = montada !== aberto.dados.id + aberto.modo
      montada = aberto.dados.id + aberto.modo
      repor(carta, el('div', { class: 'carta__papel', 'data-abre': abriu && !app.calmo, 'data-erra': Boolean(aberto.errou) && !app.calmo }, miolo()))
      colocarCarta()
      if (abriu) (carta.querySelector('#resposta') ?? carta.querySelector('[data-k="segue"]') ?? carta.querySelector('[data-k="fechar-carta"]'))?.focus({ preventScroll: true })
      else if (aberto.modo === 'trancado') carta.querySelector('#resposta')?.select()
    } else montada = null
  }
  return {
    nos: [carta, barra, diario, menu, inteira], desenhar, efeitos, colocar: colocarCarta, tocar,
    esquecerConhecidos: () => conhecidos.clear(),
    chao(x, y) { if (!menu.hidden) { menu.hidden = true; return } if (chamando) { chamar(x, y, 'olhem'); return } if (fechar()) return; andarAte(x, y) },
    menu: abrirMenu,
    escapar() { if (!inteira.hidden) { inteira.hidden = true; return true } if (!menu.hidden) { menu.hidden = true; return true } if (chamando) { chamando = null; avisar(); return true } if (fechar()) return true; if (noDiario) { noDiario = false; avisar(); return true } return false },
    get aberto() { return aberto },
  }
}
