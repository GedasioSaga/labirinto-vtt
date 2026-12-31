/** O ALTO DA TELA: desfazer, os números, a hora, a pressa da cidade, a vista da jogadora e o começo de novo. */
import { ESTILOS } from '../catalogo.js'
import { numeros } from '../gente.js'
import { TAMANHOS_DE_CIDADE } from '../mundo.js'
import { botao, contador, el, escolha, icone, nota } from './dom.js'

const RITMOS = [['hora', 'Na hora'], ['devagar', 'Devagar'], ['parado', 'Pausado']]
const hora = (h) => `${String(Math.floor(h)).padStart(2, '0')}h${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`

export function criarTopo({ app, topo, comecar, verComoJogadora }) {
  const { c } = app
  const guarda = { cidade: 'vila', estilo: 'medieval', semente: c.mesa.semente }
  let sujo = true
  let contou = 0
  c.mesa.avisados.push(() => { sujo = true })

  const [desfazer, refazer] = [botao({ ic: 'desfazer', titulo: 'Desfazer (Ctrl+Z)', ao: () => app.desfazer() }), botao({ ic: 'refazer', titulo: 'Refazer (Ctrl+Y)', ao: () => app.refazer() })]
  const placar = el('p', { class: 'placar' })
  const espera = el('div', { class: 'espera' })
  const relogio = botao({ ic: 'parar', titulo: 'Parar o relógio', ao: () => { app.relogio = !app.relogio; pintarRelogio() } })
  const ponteiro = el('output', { class: 'hora' })
  const fita = el('input', { type: 'range', class: 'gr-regua', min: 0, max: 23.9, step: 0.1, 'aria-label': 'Hora do dia', aoinput: (e) => { app.hora = Number(e.target.value); app.relogio = false; pintarRelogio() } })
  const ritmo = el('div', { class: 'ritmo' })
  const jogadora = botao({ texto: 'Ver como jogadora', ic: 'vistas', chave: 'jogadora', ao: verComoJogadora })
  const comeco = el('details', { class: 'comeco' }, el('summary', { class: 'gr-bt' }, icone('refaz'), el('span', { texto: 'Começar de novo' })), el('div', { class: 'comeco__folha' }))
  topo.append(el('div', { class: 'par' }, desfazer, refazer), el('h1', { texto: 'Construtor de cidade' }), placar, el('div', { class: 'relogio', title: 'A hora muda a luz e quem está na rua' }, relogio, fita, ponteiro), ritmo, espera, jogadora, comeco)
  comeco.addEventListener('toggle', () => comeco.open && pintarComeco())
  document.addEventListener('pointerdown', (e) => { if (comeco.open && !comeco.contains(e.target)) comeco.open = false })
  pintarRitmo()
  pintarRelogio()
  return { quadro, abrirComeco: () => { comeco.open = true }, pintarJogadora: () => { jogadora.setAttribute('aria-pressed', String(Boolean(app.jogadora))); jogadora.lastChild.textContent = app.jogadora ? 'Voltar a construir' : 'Ver como jogadora' } }

  function pintarRitmo() {
    ritmo.replaceChildren(escolha('A cidade cresce', RITMOS, app.ritmo, (v) => { app.ritmo = v; pintarRitmo() }))
  }
  function pintarRelogio() {
    relogio.replaceChildren(icone(app.relogio ? 'parar' : 'andar'))
    const frase = app.relogio ? 'Parar o relógio' : 'Pôr o relógio para andar'
    relogio.title = frase
    relogio.setAttribute('aria-label', frase)
  }
  function pintarComeco() {
    const folha = comeco.lastChild
    const mexer = (partes) => { Object.assign(guarda, partes); pintarComeco() }
    const temCoisa = c.mesa.t.ruas.size > 0
    folha.replaceChildren(
      el('h2', { texto: 'Começar com uma cidade pronta' }),
      escolha('Tamanho', TAMANHOS_DE_CIDADE.map(([id, nome]) => [id, nome]), guarda.cidade, (cidade) => mexer({ cidade })),
      nota(`Nascem ${TAMANHOS_DE_CIDADE.find(([id]) => id === guarda.cidade)[2]}. Depois, tudo se muda à mão.`),
      escolha('Estilo', Object.entries(ESTILOS).map(([id, e]) => [id, e.nome]), guarda.estilo, (estilo) => mexer({ estilo })),
      contador('Semente', guarda.semente, (semente) => mexer({ semente }), { min: 1, max: 999 }),
      nota('A mesma semente dá sempre o mesmo terreno e a mesma cidade.'),
      el('div', { class: 'linha' }, botao({ texto: 'Fazer a cidade', primario: true, ao: () => { comeco.open = false; comecar({ ...guarda }) } }), botao({ texto: 'Só o terreno vazio', ao: () => { comeco.open = false; comecar({ ...guarda, cidade: '' }) } })),
      temCoisa && nota('A cidade de agora se perde: este protótipo não guarda nada.') || '')
  }

  function quadro(agora) {
    ponteiro.textContent = hora(app.hora)
    if (document.activeElement !== fita || app.relogio) {
      fita.value = app.hora
    }
    fita.style.setProperty('--cheio', `${(app.hora / 23.9) * 100}%`)
    if (!sujo || agora - contou < 350) return
    sujo = false
    contou = agora
    const n = numeros(c)
    placar.replaceChildren(el('b', { texto: n.casas.toLocaleString('pt-BR') }), n.casas === 1 ? ' casa' : ' casas', el('b', { texto: n.moradores.toLocaleString('pt-BR') }), n.moradores === 1 ? ' morador' : ' moradores', n.faltam.length ? el('span', { class: 'placar__falta', texto: `faltam ${n.faltam.length === 1 ? '1 ofício' : `${n.faltam.length} ofícios`}` }) : '')
    desfazer.disabled = !c.mesa.feitos.length
    refazer.disabled = !c.mesa.desfeitos.length
    desfazer.title = c.mesa.feitos.length ? `Desfazer: ${c.mesa.feitos[c.mesa.feitos.length - 1].nome.toLowerCase()} (Ctrl+Z)` : 'Nada para desfazer'
    const parada = c.mesa.desfeitos.length > 0 && app.ritmo !== 'parado' && c.quantasVagas() > 0
    espera.replaceChildren(...(parada ? [botao({ texto: 'Continuar a crescer', ic: 'andar', titulo: 'A cidade esperou porque você desfez algo. Continuar joga fora o que dava para refazer.', ao: () => { c.mesa.desfeitos = []; sujo = true; contou = 0 } })] : []))
  }
}
