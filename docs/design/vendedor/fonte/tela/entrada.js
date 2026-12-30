// A página: a barra de cima, as duas telas do mesmo momento, o relógio e as pessoas de mentira que dão vida à loja.
import { TIPOS } from '../conta/tipos.js'
import { criarRobo } from '../conta/robo.js'
import { recorteDe } from '../conta/recorte.js'
import { deFabrica, igualAFabrica, tudoLigado } from '../conta/escolhas.js'
import { criarNucleo, botao, el, icone, trocar } from './nucleo.js'
import { criarSom } from './som.js'
import { criarPalco } from './palco.js'
import { criarJogadora } from './jogadora.js'
import { criarMestre } from './mestre.js'

const COMECO = { tipo: 'ferreiro', semente: 7 }
/** De quanto em quanto o tempo do lance anda, em ms. */
const TIQUE = 90
/** Uma pessoa de mentira que terminou volta a passear depois disto. */
const DESCANSO = 5200

const nucleo = criarNucleo(COMECO)
const som = criarSom()
const palco = criarPalco(nucleo, som)
const barra = el('header', { class: 'topo' })
const recado = el('div', { class: 'recado', role: 'status' })
const corpo = el('div', { class: 'corpo' })
document.body.append(barra, corpo, recado)

let calarRecado = 0
function avisar(texto, tom = '') {
  recado.textContent = texto
  recado.dataset.tom = tom
  recado.dataset.visivel = 'true'
  clearTimeout(calarRecado)
  calarRecado = setTimeout(() => { recado.dataset.visivel = 'false' }, 2600)
}

const casa = {
  robos: () => comRobos,
  verComo(quem) { nucleo.quem = quem; jogadora.trocarDePessoa(); mudarDeTela('jogadora') },
}
const jogadora = criarJogadora(nucleo, palco, avisar)
const mestre = criarMestre(nucleo, palco, avisar, casa)

// ---------------------------------------------------------------- pessoas de mentira
let comRobos = true
const robos = {}
function andarRobos(agora) {
  if (!comRobos || nucleo.tela !== 'mestre') return
  for (const quem of ['garoa', 'tordo']) {
    if (!nucleo.mundo.pessoas[quem].dentro) continue
    const r = (robos[quem] ??= { cerebro: criarRobo({ quem, perfil: 'calmo', semente: Math.floor(Math.random() * 1e6) }), em: agora + (quem === 'tordo' ? 6200 : 900), acao: null })
    if (agora < r.em) continue
    if (r.acao) { nucleo.fazer(r.acao); r.acao = null }
    const proximo = r.cerebro.proximo(recorteDe(nucleo.mundo, quem))
    if (proximo === null) { r.em = agora + DESCANSO; if (nucleo.mundo.pessoas[quem].negocio === null) r.cerebro = criarRobo({ quem, perfil: 'calmo', semente: Math.floor(Math.random() * 1e6) }); continue }
    r.acao = proximo.acao
    r.em = agora + proximo.demora
  }
}

// ---------------------------------------------------------------- as telas
function mudarDeTela(tela) {
  if (tela === nucleo.tela && corpo.childElementCount) return
  nucleo.tela = tela
  document.body.dataset.tela = tela
  if (tela === 'mestre') { jogadora.desmontar(); corpo.replaceChildren(mestre.no); mestre.montar() } else { for (const k of Object.keys(robos)) delete robos[k]; jogadora.montar(); corpo.replaceChildren(palco.no) }
  palco.ajustar()
  pintar()
}
const igualA = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const seg = (nome, opcoes, atual, mudar) => el('div', { class: 'gr-seg', role: 'radiogroup', 'aria-label': nome }, opcoes.map(([id, texto, ic]) => botao({ class: 'gr-seg__op', role: 'radio', k: `${nome}-${id}`, 'aria-checked': id === atual, ao: { click: () => mudar(id) } }, ic && icone(ic), texto)))
const chave = (nome, ligada, mudar) => botao({ class: 'gr-liga gr-liga--linha', role: 'switch', 'aria-checked': ligada, k: nome, ao: { click: mudar } }, el('span', { texto: nome }), el('i', { class: 'gr-liga__trilho' }))
function pintarBarra() {
  const daJogadora = nucleo.tela === 'jogadora'
  const simples = igualAFabrica(nucleo.mundo.escolhas)
  trocar(barra, [simples, nucleo.tela, nucleo.quem, nucleo.lista, nucleo.calmo, som.mudo, comRobos, nucleo.podeDesfazer(), nucleo.mundo.loja.tipo, nucleo.mundo.escolhas.cena.liga], () => [
    el('h1', { texto: 'O vendedor' }),
    seg('Tela', [['jogadora', 'Tela da jogadora'], ['mestre', 'Tela do mestre']], nucleo.tela, mudarDeTela),
    daJogadora && el('label', { class: 'topo__campo' }, el('span', { texto: 'Loja' }), el('select', { class: 'gr-texto', k: 'loja', valor: nucleo.mundo.loja.tipo, ao: { change: (e) => { jogadora.trocarDePessoa(); nucleo.fazer({ t: 'trocarTipo', tipo: e.target.value }) } } }, Object.entries(TIPOS).map(([id, t]) => el('option', { value: id, texto: t.nome, selected: id === nucleo.mundo.loja.tipo })))),
    daJogadora && el('span', { class: 'topo__campo' }, el('span', { texto: 'Você é' }), seg('Você é', Object.entries(nucleo.mundo.pessoas).map(([k, p]) => [k, p.nome]), nucleo.quem, (k) => { nucleo.quem = k; jogadora.trocarDePessoa(); pintar() })),
    seg('Mecânicas', [['simples', 'Só o simples'], ['tudo', 'Tudo ligado']], simples ? 'simples' : igualA(nucleo.mundo.escolhas, tudoLigado()) ? 'tudo' : null, (x) => { nucleo.fazer({ t: 'trocarEscolhas', escolhas: x === 'tudo' ? tudoLigado() : deFabrica() }); avisar(x === 'tudo' ? 'Tudo ligado: troca, fiado, encomenda, notícias, senha, fila.' : 'De volta ao de fábrica.') }),
    el('span', { class: 'topo__vao' }),
    daJogadora && seg('Ver como', [['cena', 'Cena', 'cena'], ['lista', 'Lista', 'lista']], nucleo.lista ? 'lista' : 'cena', (x) => { nucleo.lista = x === 'lista'; palco.ajustar(); pintar() }),
    !daJogadora && chave('Garoa e Tordo jogam sozinhos', comRobos, () => { comRobos = !comRobos; pintar() }),
    !daJogadora && botao({ class: 'gr-bt', k: 'desfazer', disabled: !nucleo.podeDesfazer(), ao: { click: () => { nucleo.desfazer(); avisar('Desfeito.') } } }, icone('desfazer'), 'Desfazer'),
    chave('Menos animação', nucleo.calmo, () => { nucleo.calmo = !nucleo.calmo; pintar() }),
    botao({ class: 'gr-bt gr-bt--so-ic', k: 'mudo', 'aria-pressed': som.mudo, 'aria-label': som.mudo ? 'Ligar o som' : 'Desligar o som', title: som.mudo ? 'Ligar o som' : 'Desligar o som', ao: { click: () => { som.mudo = !som.mudo; pintar() } } }, icone(som.mudo ? 'mudo' : 'som')),
  ])
}
let porPintar = false
function pintar() {
  porPintar = false
  document.body.dataset.calmo = nucleo.calmo
  if (nucleo.tela === 'jogadora') { palco.pintarLugar(nucleo.mundo.loja.tipo, nucleo.mundo.semente); jogadora.pintar() } else mestre.pintar()
  pintarBarra()
}
// Uma ação pode mudar o mundo várias vezes no mesmo quadro: pinta uma vez só.
nucleo.ouvir((eventos, acao) => {
  if (acao?.t === 'trocarEscolhas' || (acao?.t === 'configurar' && acao.chave === 'cena')) { nucleo.lista = !nucleo.mundo.escolhas.cena.liga; palco.ajustar() }
  if (!porPintar) { porPintar = true; requestAnimationFrame(pintar) }
})

addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nucleo.tela === 'jogadora' && jogadora.escapar()) e.preventDefault()
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && nucleo.tela === 'mestre' && !e.target.closest('input')) { e.preventDefault(); nucleo.desfazer() }
})

let ultimoTique = 0
function quadro(agora) {
  if (agora - ultimoTique > TIQUE) {
    ultimoTique = agora
    const l = nucleo.mundo.leilao
    if (l && l.fim === null) nucleo.fazer({ t: 'tempo' })
    andarRobos(agora)
  }
  palco.quadro(agora)
  if (nucleo.tela === 'jogadora') jogadora.quadro()
  else mestre.quadro()
  requestAnimationFrame(quadro)
}

mudarDeTela('jogadora')
requestAnimationFrame(quadro)
// O que o teste de tela lê: o mundo e a medida, sem mexer em nada.
window.vendedor = { nucleo, medida: () => palco.escala() }
