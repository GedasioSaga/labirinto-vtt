// A entrada: monta a página, liga as peças, o teclado e o que se arrasta do computador. As duas telas dividem o mesmo quadro.
import { ICONES } from '../arte/icones.js'
import { CENAS, IDS_DE_CENA } from '../conta/cenas.js'
import { encher } from '../conta/exemplo.js'
import { IDS_DE_INTENCAO, INTENCOES } from '../conta/intencoes.js'
import { apagar, cravar, ligarNaTrilha, moldeDe, mover, mudar, mudarCamada } from '../conta/mapa.js'
import { recorte } from '../conta/quemve.js'
import { criarBandeja } from './bandeja.js'
import { criarCartao } from './cartao.js'
import { criarGaveta } from './gaveta.js'
import { criarJogadora } from './jogadora.js'
import { criarLista } from './lista.js'
import { acabouGesto, app, avisar, botao, botaoIc, desfazer, el, evento, fazer, ic, lerImagem, liga, ouvir, ouvirEfeitos, podeDesfazer, podeRefazer, recado, recomecar, refazer, repor, seg } from './nucleo.js'
import { iconeSvg } from './pintura.js'
import { criarQuadro } from './quadro.js'
import { criarSom } from './som.js'
import { vistaDela, vistaDoMestre } from './vistas.js'

const MESA_CHEIA = 300
const FALA_POR = 6500
/** As mesmas larguras do estilo.css. */
const LARGURA_DA_LISTA = 328
const LARGURA_DA_GAVETA = 392
const som = criarSom()
const canvas = el('canvas', { class: 'mapa', tabindex: '0', 'aria-label': 'O mapa' })
const topo = el('header', { class: 'topo' })
const palco = el('main', { class: 'palco' }, canvas)
document.body.prepend(topo, palco)
document.body.append(document.querySelector('.recado'))

// ---------------------------------------------------------------- cravar
/** Pega um pino da bandeja: ele passa a andar na ponta do mouse. `null`: larga. */
function pegar(qual, { extra = null, serie = false, puxando = false } = {}) {
  app.mao = qual ? { qual, extra, serie, puxando } : null
  if (qual) { app.aberto = null; app.gaveta = null; app.sel = new Set(); app.ligando = null }
  const molde = qual ? { ...moldeDe(app.mundo.mapa, qual), ...extra } : null
  q.porMao(molde && { ...molde, foto: molde.naCabeca ? molde.imagem : null })
  avisar()
}
/** O pino entra no mapa e o cartão abre dele, com o cursor no nome. */
function cravarAqui(x, y, { qual, extra = null, serie = false, abrir = true }) {
  const r = cravar(app.mundo.mapa, qual, app.cena, x, y, extra ?? {})
  som.tocar('crava')
  if (!serie) { app.mao = null; q.porMao(null) }
  app.sel = new Set()
  if (abrir && !serie) app.aberto = r.id
  fazer(r.mapa)
  q.animar(r.id, 'crava')
  if (app.aberto === r.id) cartao.focarNome()
  return r.id
}
const soltarNoMapa = (x, y) => { const { qual, extra } = app.mao; cravarAqui(x, y, { qual, extra }) }

function abrirPino(id, gaveta = null) { app.sel = new Set(); app.aberto = id; app.gaveta = gaveta; avisar() }
/** Vai até o pino, acende e abre. Se ele mora noutra cena, troca de cena. */
function irAte(id, gaveta = null) {
  const p = app.mundo.mapa.pinos[id]
  app.cena = p.cena
  if (!app.mundo.mapa.camadas.find((c) => c.id === p.camada).ligada) fazer(mudarCamada(app.mundo.mapa, p.camada, { ligada: true }))
  abrirPino(id, gaveta)
  q.irPara(p.x, p.y)
  q.animar(id, 'abana', { graus: 10 })
}
function terminar(maisUm) {
  acabouGesto()
  const p = app.mundo.mapa.pinos[app.aberto]
  app.aberto = null; app.gaveta = null; app.ligando = null
  canvas.focus({ preventScroll: true })
  if (maisUm && p) { pegar(p.intencao); return }
  avisar()
}

// ---------------------------------------------------------------- o quadro e seus gestos
const mestre = () => app.tela === 'mestre'
const gestos = {
  tocar(id, shift) {
    if (!mestre()) { jogadora.tocar(id); return }
    if (app.ligando) { fazer(ligarNaTrilha(app.mundo.mapa, app.ligando, id)); som.tocar('tira', 0.6); return }
    if (shift) { if (app.aberto) { app.sel.add(app.aberto); app.aberto = null; app.gaveta = null } if (app.sel.has(id)) app.sel.delete(id); else app.sel.add(id); avisar(); return }
    q.fecharLeque()
    abrirPino(id)
  },
  chao(x, y) { if (!mestre()) { jogadora.chao(x, y); return } if (app.aberto || app.sel.size) { app.aberto = null; app.gaveta = null; app.sel = new Set(); acabouGesto(); avisar() } },
  cravar(x, y, shift) { const { qual, extra, serie } = app.mao; const varios = serie || shift; if (varios) app.mao = { ...app.mao, serie: true }; cravarAqui(x, y, { qual, extra, serie: varios }) },
  doisCliques(x, y) { const { ultimo } = app.mundo.mapa; if (mestre() && ultimo) cravarAqui(x, y, { qual: ultimo }) },
  menu(x, y, cx, cy) { if (!mestre()) jogadora.menu(x, y, cx, cy); else if (app.mao) pegar(null) },
  monte() { if (!app.ligando) return false; recado('Aproxime o mapa para ligar um pino do monte.'); return true },
  podeMover: (id) => mestre() && !app.mundo.mapa.pinos[id].preso,
  podeMoverFicha: (id) => (mestre() ? true : id === 'eu'),
  pegar: (id) => (app.sel.has(id) ? [...app.sel] : [id]),
  mover(ids, dx, dy) { fazer(mover(app.mundo.mapa, ids, dx, dy), 'arrastar', 'mover') },
  soltar(id) { acabouGesto(); q.animar(id, 'abana', { graus: 5 }); som.tocar('crava', 0.5); avisar() },
  moverFicha(id, x, y) { evento({ tipo: 'andar', quem: id === 'eu' ? app.quem : id, x, y }, 'andar') },
  soltarFicha() { avisar() },
  laco(ids) { if (!mestre()) return; app.sel = new Set(ids); app.aberto = null; app.gaveta = null; avisar(); if (!ids.length) recado('Nenhum pino dentro do laço.') },
}
const q = criarQuadro(canvas, { gestos })
q.canvas = canvas
q.folga = { cima: 6, baixo: 104, lado: 0, esquerda: 0 }

const cartao = criarCartao({ q, som, aoTerminar: terminar })
const gaveta = criarGaveta({ som, irAte })
const bandeja = criarBandeja({ q, pegar, soltarNoMapa })
const lista = criarLista({ irAte, som })
const jogadora = criarJogadora({ q, som, aoChamar: (c) => { falas.push({ texto: `${c.quem} chama o grupo: ${c.nome.toLowerCase()}.`, icone: 'fala', forte: true, em: performance.now() }); chamado = c } })
let chamado = null

// ---------------------------------------------------------------- o que acontece na mesa, contado para o mestre
let falas = []
const fala = el('div', { class: 'falas', role: 'log', 'aria-live': 'polite' })
function contar(efeitos) {
  const { pinos } = app.mundo.mapa
  const { pessoas } = app.mundo.jogo
  const ditas = new Set()
  for (const e of efeitos) {
    const p = pinos[e.pino]
    const nome = p?.nome ? `“${p.nome}”` : 'um pino'
    const quem = e.para.length === Object.keys(pessoas).length ? 'O grupo' : e.para.length ? e.para.map((x) => pessoas[x].nome).join(' e ') : e.quem ? pessoas[e.quem].nome : ''
    const texto = { cartao: `${quem} leu ${nome}.`, texto: `${quem} leu ${nome}.`, foto: `${quem} viu a foto de ${nome}.`, item: `${quem} ganhou ${e.item}.`, porta: `Abriu ${CENAS[e.cena]?.portas.find((d) => d.id === e.porta)?.nome.toLowerCase()}.`, area: `Apareceu ${CENAS[e.cena]?.areas.find((a) => a.id === e.area)?.nome.toLowerCase()}.`, cena: `${quem} foi para ${CENAS[e.cena]?.nome.toLowerCase()}.`, batalha: `Batalha em ${nome}. No programa, a luta abre aqui.`, achou: `${quem} achou ${nome}.`, trancado: `${quem} tentou abrir ${nome}.`, destrancou: `${quem} destrancou ${nome}.`, aviso: `Aviso de ${nome}${p?.nomeMeu ? `: ${p.nomeMeu}` : ''}.` }[e.tipo]
    if (!texto || ditas.has(texto)) continue
    ditas.add(texto)
    falas.push({ texto, icone: { item: 'bau', porta: 'porta', area: 'lua', cena: 'passagem', batalha: 'espadas', achou: 'lupa', trancado: 'cadeado', destrancou: 'chave', aviso: 'exclamacao' }[e.tipo] ?? 'carta', forte: e.tipo === 'aviso' || e.tipo === 'batalha', em: performance.now() })
    if (mestre() && p?.cena === app.cena && e.tipo !== 'aviso') q.animar(e.pino, 'abana', { graus: 7 })
  }
  falas = falas.slice(-4)
  setTimeout(montarFalas, FALA_POR + 100)
}
function montarFalas() {
  falas = falas.filter((f) => performance.now() - f.em < FALA_POR)
  fala.hidden = !mestre()
  repor(fala, falas.map((f) => el('p', { class: 'fala', 'data-forte': f.forte, 'data-nova': performance.now() - f.em < 80 && !app.calmo }, iconeSvg(f.icone, ICONES), el('span', { texto: f.texto }))))
}
ouvirEfeitos((efeitos) => { contar(efeitos); jogadora.efeitos(efeitos); if (mestre()) for (const e of efeitos) { if (e.tipo === 'som') som.tocar(e.som, 0.7); if (app.espelho && e.para.includes(app.quem) && ['cartao', 'texto', 'foto'].includes(e.tipo)) noEspelho = { pino: e.pino, ate: performance.now() + 5000 } } })

// ---------------------------------------------------------------- o espelho: a tela dela, pequena, na tela do mestre
let noEspelho = null
const telaDoEspelho = el('canvas', { class: 'espelho__mapa' })
const cartaDoEspelho = el('p', { class: 'espelho__carta', hidden: true })
const espelho = el('aside', { class: 'espelho', 'aria-label': 'A tela dela', hidden: true })
const qe = criarQuadro(telaDoEspelho, { vivo: false })
const PESSOAS = Object.entries(app.mundo.jogo.pessoas).map(([id, p]) => [id, p.nome, p.cor])
const deQuem = (k) => seg('Tela de quem', PESSOAS.map(([id, nome, cor]) => [id, el('i', { class: 'bola', estilo: { '--cor': cor } }), nome]), app.quem, (v) => { app.quem = v; jogadora.esquecerConhecidos(); avisar() }, k)
function montarEspelho(porQue) {
  espelho.hidden = !mestre() || !app.espelho
  if (espelho.hidden) return
  qe.trocarVista(vistaDela(recorte(app.mundo, app.quem)))
  if (porQue !== 'tudo') return
  const p = noEspelho && performance.now() < noEspelho.ate ? app.mundo.mapa.pinos[noEspelho.pino] : null
  cartaDoEspelho.hidden = !p
  if (p) { cartaDoEspelho.replaceChildren(el('strong', { texto: p.nome || 'Sem nome' }), p.texto.slice(0, 90)); setTimeout(() => { cartaDoEspelho.hidden = true }, 5000) }
  repor(espelho, el('div', { class: 'espelho__topo' }, deQuem('espelho'), el('span', { class: 'vao' }), botaoIc('Fechar o espelho', 'fechar', () => { app.espelho = false; avisar() }, { class: 'bt-ic bt-ic--mini', k: 'fechar-espelho' })), telaDoEspelho, cartaDoEspelho)
}

// ---------------------------------------------------------------- topo
const ajuda = el('dialog', { class: 'ajuda', 'aria-label': 'Ajuda' })
const TECLAS = [['1 a 9, 0 e -', 'pegam cada pino da bandeja'], ['R', 'repete o último pino'], ['Shift + clique no mapa', 'crava vários seguidos'], ['Dois cliques no mapa', 'cravam o último ali mesmo'], ['Enter no nome', 'termina o cartão; com Ctrl, já pega outro igual'], ['Shift + arrastar', 'laça vários pinos'], ['C e V', 'copiam e colam só o estilo'], ['L e /', 'abrem a lista e a busca'], ['Setas', 'empurram o pino escolhido'], ['Del', 'apaga'], ['Ctrl+Z', 'volta um gesto'], ['F', 'mostra o mapa inteiro']]
function abrirAjuda() {
  repor(ajuda, el('h2', { texto: 'Como mexer' }), el('p', { texto: 'Pegue um pino na bandeja e clique no mapa. Escreva o nome e aperte Enter. Para arrastar uma imagem do seu computador, solte ela em cima do mapa.' }),
    el('dl', { class: 'teclas' }, TECLAS.map(([t, d]) => [el('dt', {}, el('kbd', { texto: t })), el('dd', { texto: d })])),
    el('h3', { texto: 'Os sinais em cada pino, só na sua tela' }),
    el('ul', { class: 'sinais' }, el('li', {}, el('i', { class: 'sinal sinal--tracejado' }), 'escondido: ninguém achou ainda'), el('li', {}, el('i', { class: 'sinal sinal--bolinhas' }), 'as cores de quem já abriu'), el('li', {}, iconeSvg('cadeado', ICONES), 'trancado'), el('li', {}, ic('certo'), 'já usado'), el('li', {}, iconeSvg('pena', ICONES), 'só você vê')),
    botao('Entendi', null, () => ajuda.close(), { class: 'gr-bt gr-bt--primario', autofocus: true }))
  ajuda.showModal()
}
const menuDeTeste = el('div', { class: 'menu-topo', hidden: true })
function montarMenu() {
  repor(menuDeTeste,
    botao(`Encher ${CENAS[app.cena].nome.toLowerCase()} com ${MESA_CHEIA} pinos`, null, () => { const r = encher(app.mundo, app.cena, MESA_CHEIA); fazer(r.mapa); q.enquadrar(); recado(`${MESA_CHEIA} pinos. Afaste e aproxime o mapa: eles se juntam e se soltam. Ctrl+Z volta.`); menuDeTeste.hidden = true }, { k: 'encher' }),
    botao(`Passar 10 minutos de jogo (agora: ${app.mundo.jogo.minutos})`, 'tocar', () => evento({ tipo: 'tempo', minutos: 10 }), { k: 'tempo' }),
    botao('Voltar ao começo', 'repete', () => { recomecar(); jogadora.esquecerConhecidos(); q.enquadrar(); menuDeTeste.hidden = true; recado('Tudo como no começo.') }, { k: 'recomecar' }))
}
function trocarTela(tela) {
  Object.assign(app, { tela, mao: null, aberto: null, gaveta: null, sel: new Set(), ligando: null })
  q.porMao(null); q.fecharLeque(); q.sel = new Set()
  if (tela === 'jogadora') app.cena = app.mundo.jogo.pessoas[app.quem].cena
  avisar()
  if (tela === 'mestre' && chamado?.cena === app.cena) { for (let i = 0; i < 3; i++) q.onda(chamado.x, chamado.y, chamado.cor, { t0: performance.now() + 200 + i * 260, dura: 1000, raio: 64 }) }
  chamado = null
}
function montarTopo() {
  const m = mestre()
  repor(topo,
    el('h1', { texto: 'Pinos' }),
    seg('Tela', [['mestre', 'Tela do mestre'], ['jogadora', 'Tela da jogadora']], app.tela, trocarTela, 'tela'),
    m ? seg('Cena', IDS_DE_CENA.map((c) => [c, CENAS[c].nome]), app.cena, (c) => { app.cena = c; app.aberto = null; app.gaveta = null; app.sel = new Set(); avisar(); q.enquadrar() }, 'cena') : [deQuem('quem'), el('span', { class: 'topo__cena', texto: CENAS[app.cena].nome })],
    el('span', { class: 'vao' }),
    m ? [botaoIc('Desfazer (Ctrl+Z)', 'desfazer', desfazer, { k: 'desfazer', disabled: !podeDesfazer() }), botaoIc('Refazer (Ctrl+Shift+Z)', 'refazer', refazer, { k: 'refazer', disabled: !podeRefazer() }), el('span', { class: 'topo__risco' }),
      botaoIc('Espelho: ver a tela dela aqui', 'espelho', () => { app.espelho = !app.espelho; avisar() }, { k: 'espelho', 'aria-pressed': String(app.espelho) })] : null,
    botaoIc(som.mudo ? 'Ligar o som' : 'Sem som', som.mudo ? 'mudo' : 'som', () => { som.mudo = !som.mudo; montarTopo() }, { k: 'som', 'aria-pressed': String(som.mudo) }),
    liga('Menos movimento', app.calmo, (v) => { app.calmo = v; avisar() }, { class: 'gr-liga gr-liga--linha', k: 'calmo' }),
    botaoIc('Para experimentar', 'experimentar', () => { menuDeTeste.hidden = !menuDeTeste.hidden; if (!menuDeTeste.hidden) menuDeTeste.querySelector('button').focus() }, { k: 'teste' }),
    botaoIc('Ajuda (?)', 'ajuda', abrirAjuda, { k: 'ajuda' }),
    m ? botao('Lista', 'lista', () => { app.lista = !app.lista; avisar(); if (app.lista) lista.focar() }, { k: 'lista', 'aria-pressed': String(app.lista) }) : null)
}

palco.append(fala, lista.no, gaveta.no, espelho, bandeja.no, lista.lote, cartao.no, ...jogadora.nos, menuDeTeste)
document.body.append(ajuda)

// ---------------------------------------------------------------- redesenhar
let [cenaDeAntes, gavetaDeAntes] = [null, null]
ouvir((porQue) => {
  document.body.dataset.tela = app.tela
  document.body.dataset.calmo = String(app.calmo)
  palco.dataset.gaveta = String(mestre() && app.gaveta !== null)
  palco.dataset.lista = String(mestre() && app.lista)
  q.calmo = app.calmo
  // Quem manda na cena da tela dela é onde ela está.
  if (!mestre()) app.cena = app.mundo.jogo.pessoas[app.quem].cena
  const pesado = porQue === 'tudo'
  if (mestre()) {
    q.sel = app.sel
    q.folga.lado = app.lista ? LARGURA_DA_LISTA : 0
    q.folga.esquerda = app.gaveta ? LARGURA_DA_GAVETA : 0
    q.trocarVista(vistaDoMestre(app))
    // A gaveta abriu em cima do pino: o mapa anda só o bastante para ele aparecer ao lado dela.
    if (app.gaveta && !gavetaDeAntes) { const { x, y } = app.mundo.mapa.pinos[app.aberto]; if (q.cabeca(app.aberto).x < LARGURA_DA_GAVETA + 40) q.irPara(x, y, q.cam.e) }
    gavetaDeAntes = app.gaveta
  }
  if (pesado) { montarTopo(); montarMenu() }
  if (pesado || porQue === 'texto') { cartao.desenhar(porQue); gaveta.desenhar(porQue) } else cartao.colocar()
  if (pesado) bandeja.desenhar()
  if (pesado || porQue === 'texto') lista.desenhar(porQue)
  jogadora.desenhar(porQue)
  montarEspelho(porQue)
  if (pesado || porQue === 'andar') montarFalas()
  if (cenaDeAntes !== app.cena) { if (cenaDeAntes) { palco.dataset.troca = 'sim'; requestAnimationFrame(() => requestAnimationFrame(() => { palco.dataset.troca = 'nao' })); if (!app.aberto) q.enquadrar() } cenaDeAntes = app.cena }
})
q.aoPintar = () => { if (mestre()) cartao.colocar(); else jogadora.colocar() }

// ---------------------------------------------------------------- teclado
const POR_TECLA = Object.fromEntries(IDS_DE_INTENCAO.map((id) => [INTENCOES[id].tecla, id]))
const noCampo = (alvo) => alvo instanceof HTMLElement && (alvo.matches('input:not([type="range"]):not([type="color"]), textarea, select') || alvo.isContentEditable)
const escolhidos = () => (app.aberto ? [app.aberto] : [...app.sel])
function escapar() {
  if (!menuDeTeste.hidden) { menuDeTeste.hidden = true; return }
  if (!mestre()) { jogadora.escapar(); return }
  if (bandeja.fecharPrateleira()) return
  if (app.mao) { pegar(null); return }
  if (app.ligando) { app.ligando = null; avisar(); return }
  if (q.fecharLeque()) return
  if (app.gaveta) { app.gaveta = null; avisar(); return }
  if (app.aberto) { terminar(false); return }
  if (app.sel.size) { app.sel = new Set(); avisar(); return }
  if (app.lista) { app.lista = false; avisar() }
}
// Quem abre pelo teclado abre dezenas de vezes: o painel aparece na hora, sem deslizar.
addEventListener('keydown', () => { document.body.dataset.tecla = 'true' }, true)
addEventListener('pointerdown', () => { document.body.dataset.tecla = 'false' }, true)
addEventListener('keydown', (e) => {
  if (ajuda.open) return
  const comando = e.ctrlKey || e.metaKey
  const tecla = e.key.toLowerCase()
  if (e.key === 'Escape') { e.preventDefault(); escapar(); return }
  if (mestre() && comando && (tecla === 'z' || tecla === 'y')) { e.preventDefault(); if (tecla === 'y' || e.shiftKey) refazer(); else desfazer(); return }
  if (noCampo(e.target) || !mestre()) { if (!noCampo(e.target) && tecla === 'f' && !comando) q.enquadrar(); return }
  if (comando) { if (tecla === 'd' && app.aberto) { e.preventDefault(); cartao.duplicarEste() } if (tecla === 'a') { e.preventDefault(); app.sel = new Set(q.vista.pinos.map((p) => p.id)); app.aberto = null; app.gaveta = null; avisar() } return }
  if (e.altKey) return
  const meu = e.shiftKey && /^Digit[1-9]$/.test(e.code) ? app.mundo.mapa.meus[Number(e.code.slice(5)) - 1] : null
  if (meu) { pegar(`meu:${meu.id}`); return }
  const intencao = !e.shiftKey && POR_TECLA[e.key]
  if (intencao) { e.preventDefault(); pegar(app.mao?.qual === intencao ? null : intencao); return }
  const ids = escolhidos()
  const seta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
  if (seta && ids.length && !e.target.closest('[role="listbox"], [role="radiogroup"]')) { e.preventDefault(); const p = e.shiftKey ? 1 : 0.25; fazer(mover(app.mundo.mapa, ids, seta[0] * p, seta[1] * p), 'setas', 'mover'); return }
  if (e.key === 'Enter' && app.mao && e.target === canvas) { e.preventDefault(); gestos.cravar(...q.meio, false); return }
  if ((e.key === 'Delete' || e.key === 'Backspace') && ids.length) { e.preventDefault(); if (app.aberto) cartao.apagarEste(); else { som.tocar('tira'); app.sel = new Set(); fazer(apagar(app.mundo.mapa, ids)); recado(`${ids.length} pinos saíram do mapa. Ctrl+Z traz de volta.`) } return }
  if (tecla === 'r' && app.mundo.mapa.ultimo) pegar(app.mundo.mapa.ultimo)
  else if (tecla === 'c' && app.aberto) cartao.copiarEstilo()
  else if (tecla === 'v' && app.estilo && ids.length) { fazer(mudar(app.mundo.mapa, ids, app.estilo.estilo)); recado('Estilo colado.') }
  else if (tecla === 'l') { app.lista = !app.lista; avisar() }
  else if (e.key === '/') { e.preventDefault(); app.lista = true; avisar(); lista.focar() }
  else if (tecla === 'f') q.enquadrar()
  else if (e.key === '?') abrirAjuda()
  else if (e.key === '+' || e.key === '=') q.ampliar(1.25)
})
addEventListener('pointerdown', (e) => { if (!menuDeTeste.hidden && !menuDeTeste.contains(e.target) && !e.target.closest('[data-k="teste"]')) menuDeTeste.hidden = true })

// ---------------------------------------------------------------- imagem que vem do computador
/** Cada imagem solta vira um pino com a foto na cabeça e o nome do arquivo. Várias soltas juntas caem lado a lado. */
async function daImagem(arquivos, x, y) {
  let caiu = 0
  for (const a of arquivos) {
    const imagem = await lerImagem(a)
    if (!imagem) continue
    const nome = a.name.replace(/\.[a-z0-9]+$/i, '').replaceAll('_', ' ').replaceAll('-', ' ').slice(0, 60)
    cravarAqui(x + caiu * 2.4, y, { qual: 'algo', extra: { nome: nome === 'image' ? '' : nome, imagem, naCabeca: true, forma: 'papel' }, abrir: arquivos.length === 1 })
    caiu++
  }
  if (!caiu) recado('Isso não é uma imagem. Vale foto, desenho ou print.', 'ruim')
}
palco.addEventListener('dragover', (e) => { if (mestre()) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; palco.dataset.solta = 'true' } })
palco.addEventListener('dragleave', (e) => { if (!palco.contains(e.relatedTarget)) palco.dataset.solta = 'false' })
palco.addEventListener('drop', (e) => { e.preventDefault(); palco.dataset.solta = 'false'; if (!mestre()) return; const c = canvas.getBoundingClientRect(); daImagem([...e.dataTransfer.files], ...q.mundo(e.clientX - c.left, e.clientY - c.top)) })
addEventListener('paste', (e) => { if (!mestre() || noCampo(e.target)) return; const f = [...(e.clipboardData?.files ?? [])]; if (f.length) daImagem(f, ...q.meio) })

// Para o passeio (fonte/passeio.cjs) olhar o estado e montar a mesa de 100.
window.pinos = { app, q, encherAte: (n) => fazer(encher(app.mundo, app.cena, n).mapa) }
avisar()
