// A página: a barra de cima, as duas telas do mesmo momento, o relógio e as pessoas de mentira que dão vida à loja.
import { CENAS } from '../conta/loja.js'
import { criarRobo } from '../conta/robo.js'
import { recorteDe } from '../conta/recorte.js'
import { deFabrica, igualAFabrica, tudoLigado } from '../conta/escolhas.js'
import { criarNucleo, botao, el, icone, trocar } from './nucleo.js'
import { guardarImagem } from './fotos.js'
import { criarSom } from './som.js'
import { criarPalco } from './palco.js'
import { criarJogadora } from './jogadora.js'
import { criarMestre } from './mestre.js'

const COMECO = { semente: 7 }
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

const jogadora = criarJogadora(nucleo, palco, avisar)
const mestre = criarMestre(nucleo, palco, avisar, { verComo(quem) { nucleo.quem = quem; jogadora.trocarDePessoa(); mudarDeTela('jogadora', quem) } })

// ---------------------------------------------------------------- pessoas de mentira
let comRobos = true
const robos = {}
function andarRobos(agora) {
  if (!comRobos || nucleo.tela !== 'mestre' || nucleo.mundo.loja.estoque.length === 0) return
  for (const quem of ['garoa', 'tordo']) {
    if (!nucleo.mundo.pessoas[quem].dentro) continue
    const r = (robos[quem] ??= { cerebro: criarRobo({ quem, perfil: 'calmo', semente: Math.floor(Math.random() * 1e6) }), em: agora + (quem === 'tordo' ? 9200 : 3400), acao: null })
    if (agora < r.em) continue
    if (r.acao) { nucleo.fazer(r.acao); r.acao = null }
    const proximo = r.cerebro.proximo(recorteDe(nucleo.mundo, quem))
    if (proximo === null) { r.em = agora + DESCANSO; if (nucleo.mundo.pessoas[quem].negocio === null) r.cerebro = criarRobo({ quem, perfil: 'calmo', semente: Math.floor(Math.random() * 1e6) }); continue }
    r.acao = proximo.acao
    r.em = agora + proximo.demora
  }
}

// ---------------------------------------------------------------- as telas
/** `vendo`: de quem o mestre pediu para ver a tela. A conversa dessa pessoa continua aberta. */
function mudarDeTela(tela, vendo = null) {
  if (tela === nucleo.tela && corpo.childElementCount) return
  if (tela === 'jogadora') pararRobos(vendo)
  nucleo.tela = tela
  document.body.dataset.tela = tela
  if (tela === 'mestre') { jogadora.desmontar(); corpo.replaceChildren(mestre.no); mestre.montar() } else { jogadora.montar(); corpo.replaceChildren(palco.no) }
  palco.ajustar()
  pintar()
  const conversa = vendo && nucleo.mundo.pessoas[vendo].negocio
  if (conversa && conversa.fim === null) avisar(`${nucleo.mundo.pessoas[vendo].nome} está no meio de uma pechincha. Siga por ela, ou deixe no preço da etiqueta.`)
}
/** Fora da tela do mestre as pessoas de mentira param. A pechincha delas se encerra junto: aberta, ela trancaria a vitrine de quem chega. */
function pararRobos(menos) {
  for (const quem of Object.keys(robos)) {
    delete robos[quem]
    if (quem !== menos && nucleo.mundo.pessoas[quem].negocio) nucleo.fazer({ t: 'largarPechincha', quem })
  }
}
const igualA = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const seg = (nome, opcoes, atual, mudar) => el('div', { class: 'gr-seg', role: 'radiogroup', 'aria-label': nome }, opcoes.map(([id, texto, ic]) => botao({ class: 'gr-seg__op', role: 'radio', k: `${nome}-${id}`, 'aria-checked': id === atual, ao: { click: () => mudar(id) } }, ic && icone(ic), texto)))
const chave = (nome, ligada, mudar) => botao({ class: 'gr-liga gr-liga--linha', role: 'switch', 'aria-checked': ligada, k: nome, ao: { click: mudar } }, el('span', { texto: nome }), el('i', { class: 'gr-liga__trilho' }))
function pintarBarra() {
  const daJogadora = nucleo.tela === 'jogadora'
  const simples = igualAFabrica(nucleo.mundo.escolhas)
  trocar(barra, [simples, nucleo.tela, nucleo.quem, nucleo.lista, nucleo.calmo, som.mudo, comRobos, nucleo.podeDesfazer(), nucleo.mundo.cena, igualA(nucleo.mundo.escolhas, tudoLigado())], () => [
    el('h1', { texto: 'A loja' }),
    seg('Tela', [['mestre', 'Tela do mestre'], ['jogadora', 'Tela da jogadora']], nucleo.tela, mudarDeTela),
    daJogadora && el('span', { class: 'topo__campo' }, el('span', { texto: 'Você é' }), seg('Você é', Object.entries(nucleo.mundo.pessoas).map(([k, p]) => [k, p.nome]), nucleo.quem, (k) => { nucleo.quem = k; jogadora.trocarDePessoa(); pintar() })),
    seg('Regras', [['simples', 'Só o simples'], ['tudo', 'Tudo ligado']], simples ? 'simples' : igualA(nucleo.mundo.escolhas, tudoLigado()) ? 'tudo' : null, (x) => { nucleo.fazer({ t: 'trocarEscolhas', escolhas: x === 'tudo' ? tudoLigado() : deFabrica() }); avisar(x === 'tudo' ? 'Tudo ligado: troca, fiado, encomenda, notícias, senha, fila.' : 'De volta ao de fábrica.') }),
    el('span', { class: 'topo__vao' }, el('span', { class: 'topo__cena', texto: CENAS[nucleo.mundo.cena] })),
    daJogadora && seg('Ver como', [['cena', 'Vitrine', 'cena'], ['lista', 'Lista', 'lista']], nucleo.lista ? 'lista' : 'cena', (x) => { nucleo.lista = x === 'lista'; palco.ajustar(); pintar() }),
    !daJogadora && chave('Garoa e Tordo jogam sozinhos', comRobos, () => { comRobos = !comRobos; pintar() }),
    !daJogadora && botao({ class: 'gr-bt', k: 'desfazer', title: 'Ctrl+Z', disabled: !nucleo.podeDesfazer(), ao: { click: () => { nucleo.desfazer(); avisar('Desfeito.') } } }, icone('desfazer'), 'Desfazer'),
    chave('Menos animação', nucleo.calmo, () => { nucleo.calmo = !nucleo.calmo; pintar() }),
    botao({ class: 'gr-bt gr-bt--so-ic', k: 'mudo', 'aria-pressed': som.mudo, 'aria-label': som.mudo ? 'Ligar o som' : 'Desligar o som', title: som.mudo ? 'Ligar o som' : 'Desligar o som', ao: { click: () => { som.mudo = !som.mudo; pintar() } } }, icone(som.mudo ? 'mudo' : 'som')),
  ])
}
let porPintar = false
function pintar() {
  porPintar = false
  document.body.dataset.calmo = nucleo.calmo
  if (nucleo.tela === 'jogadora') jogadora.pintar()
  else mestre.pintar()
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
  requestAnimationFrame(quadro)
}

/** As imagens de prova vêm dentro da página. Têm de estar com o pintor antes da primeira pintura, senão a coisa sai como sem imagem. */
const deProva = Object.entries(JSON.parse(document.getElementById('imagens').textContent))
Promise.all(deProva.map(async ([nome, url]) => [nome, await (await fetch(url)).blob()])).then((prontas) => {
  for (const [nome, blob] of prontas) guardarImagem(nome, blob)
  mudarDeTela('mestre')
  requestAnimationFrame(quadro)
})
// O que o passeio lê para medir e desenhar o gráfico do movimento.
window.loja = { nucleo, palco }
