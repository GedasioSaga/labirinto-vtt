/** O ALTO DA TELA: desfazer, os números, o que falta, a hora, a pressa da cidade, a vista da jogadora, guardar e começar de novo. */
import { ESTILOS, LOJAS, OFICIOS, ZONAS } from '../catalogo.js'
import { numeros } from '../gente.js'
import { TAMANHOS_DE_CIDADE } from '../mundo.js'
import { zonaQueTraz } from './app.js'
import { botao, contador, el, escolha, icone, nota } from './dom.js'

const RITMOS = [['hora', 'Na hora'], ['devagar', 'Devagar'], ['parado', 'Pausado']]
const hora = (h) => `${String(Math.floor(h)).padStart(2, '0')}h${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`

/** Quantos ofícios que faltam aparecem na faixa; o resto fica na ficha da cidade. */
const NA_FAIXA = 4
const varios = (nome) => (/r$/.test(nome) ? `${nome}es` : `${nome}s`)

export function criarTopo({ app, topo, faltas, comecar, verComoJogadora, guarda }) {
  const { c } = app
  const nova = { cidade: 'vila', estilo: 'medieval', semente: c.mesa.semente }
  let sujo = true
  let contou = 0
  let pintadas = ''
  c.mesa.avisados.push(() => { sujo = true })

  const [desfazer, refazer] = [botao({ ic: 'desfazer', titulo: 'Desfazer (Ctrl+Z)', ao: () => app.desfazer() }), botao({ ic: 'refazer', titulo: 'Refazer (Ctrl+Y)', ao: () => app.refazer() })]
  const placar = el('p', { class: 'placar' })
  const espera = el('div', { class: 'espera' })
  const relogio = botao({ ic: 'parar', titulo: 'Parar o relógio', ao: () => { app.relogio = !app.relogio; pintarRelogio() } })
  const ponteiro = el('output', { class: 'hora' })
  const fita = el('input', { type: 'range', class: 'gr-regua', min: 0, max: 23.9, step: 0.1, 'aria-label': 'Hora do dia', aoinput: (e) => { app.hora = Number(e.target.value); app.relogio = false; pintarRelogio() } })
  const ritmo = el('div', { class: 'ritmo' })
  const jogadora = botao({ texto: 'Ver como jogadora', ic: 'vistas', chave: 'jogadora', ao: verComoJogadora })
  const folhaDe = (ic, nome) => el('details', { class: 'comeco' }, el('summary', { class: 'gr-bt' }, icone(ic), el('span', { texto: nome })), el('div', { class: 'comeco__folha' }))
  const [guardar, comeco] = [folhaDe('guardar', 'Guardar'), folhaDe('refaz', 'Começar de novo')]
  const arquivo = el('input', { type: 'file', accept: '.json,application/json', hidden: true, 'aria-label': 'Arquivo de uma cidade', aochange: (e) => { const [f] = e.target.files; e.target.value = ''; if (f) { guardar.open = false; guarda.abrirArquivo(f) } } })
  topo.append(el('div', { class: 'par' }, desfazer, refazer), el('h1', { texto: 'Construtor de cidade' }), placar, el('div', { class: 'relogio', title: 'A hora muda a luz e quem está na rua' }, relogio, fita, ponteiro), ritmo, espera, jogadora, guardar, comeco, arquivo)
  comeco.addEventListener('toggle', () => comeco.open && pintarComeco())
  guardar.addEventListener('toggle', () => guardar.open && pintarGuardar())
  app.ouvir('guardou', () => { if (guardar.open) pintarGuardar() })
  document.addEventListener('pointerdown', (e) => { for (const folha of [guardar, comeco]) if (folha.open && !folha.contains(e.target)) folha.open = false })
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
  function pintarGuardar() {
    const semLugar = guarda.estado === 'sem-lugar'
    const como = { 'sem-lugar': 'Este navegador não deixa guardar aqui. Salve num arquivo para não perder a cidade.', falhou: 'O navegador não conseguiu guardar a última mudança. Salve num arquivo para garantir.', guardando: 'Guardando agora.', pronta: 'Tudo o que você mexer fica guardado neste navegador.' }[guarda.estado] || `Guardada neste navegador às ${guarda.quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`
    guardar.lastChild.replaceChildren(
      el('h2', { texto: 'A sua cidade' }),
      el('p', { texto: como }),
      nota('Ao abrir esta página de novo, ela volta de onde parou.'),
      el('div', { class: 'linha' }, botao({ texto: 'Salvar num arquivo', ic: 'guardar', primario: true, ao: () => { guardar.open = false; guarda.salvarArquivo() } }), botao({ texto: 'Abrir arquivo', ic: 'abrir', parado: semLugar, ao: () => arquivo.click() })),
      nota('Abrir um arquivo põe a cidade dele no lugar desta. Para ficar com as duas, salve esta antes.'))
  }
  function pintarComeco() {
    const folha = comeco.lastChild
    const mexer = (partes) => { Object.assign(nova, partes); pintarComeco() }
    const temCoisa = c.mesa.t.ruas.size > 0
    folha.replaceChildren(
      el('h2', { texto: 'Começar com uma cidade pronta' }),
      escolha('Tamanho', TAMANHOS_DE_CIDADE.map(([id, nome]) => [id, nome]), nova.cidade, (cidade) => mexer({ cidade })),
      nota(`Nascem ${TAMANHOS_DE_CIDADE.find(([id]) => id === nova.cidade)[2]}. Depois, tudo se muda à mão.`),
      escolha('Estilo', Object.entries(ESTILOS).map(([id, e]) => [id, e.nome]), nova.estilo, (estilo) => mexer({ estilo })),
      contador('Semente', nova.semente, (semente) => mexer({ semente }), { min: 1, max: 999 }),
      nota('A mesma semente dá sempre o mesmo terreno e a mesma cidade.'),
      el('div', { class: 'linha' }, botao({ texto: 'Fazer a cidade', primario: true, ao: () => { comeco.open = false; comecar({ ...nova }) } }), botao({ texto: 'Só o terreno vazio', ao: () => { comeco.open = false; comecar({ ...nova, cidade: '' }) } })),
      temCoisa && nota('A cidade nova toma o lugar da de agora. Para ficar com as duas, salve esta num arquivo antes.') || '')
  }

  /** Os ofícios que faltam, como etiquetas: um clique põe na mão o que traz aquele ofício. */
  function pintarFaltas(faltam) {
    const chave = JSON.stringify(faltam)
    if (chave === pintadas) return
    pintadas = chave
    faltas.hidden = !faltam.length
    const resto = faltam.length - NA_FAIXA
    faltas.replaceChildren(el('span', { texto: 'Faltam' }), ...faltam.slice(0, NA_FAIXA).map(([o, q]) => {
      const loja = Object.values(LOJAS).find((l) => l[2] === o)
      const [nome] = OFICIOS[o].nome
      return el('button', { type: 'button', class: 'falta', title: `Pegar ${loja ? loja[1].toLowerCase() : `bairro: ${ZONAS[zonaQueTraz(o)].nome.toLowerCase()}`}`, aoclick: () => app.pegarOficio(o) }, el('b', { texto: String(q) }), ` ${q === 1 ? nome : varios(nome)}`)
    }), resto > 0 ? el('button', { type: 'button', class: 'falta', title: 'Ver a lista inteira na ficha da cidade', aoclick: () => app.selecionar([]) }, `e mais ${resto}`) : '')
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
    placar.replaceChildren(el('b', { texto: n.casas.toLocaleString('pt-BR') }), n.casas === 1 ? ' casa' : ' casas', el('b', { texto: n.moradores.toLocaleString('pt-BR') }), n.moradores === 1 ? ' morador' : ' moradores', el('b', { texto: n.trabalham.toLocaleString('pt-BR') }), n.trabalham === 1 ? ' trabalha' : ' trabalham')
    pintarFaltas(n.faltam)
    desfazer.disabled = !c.mesa.feitos.length
    refazer.disabled = !c.mesa.desfeitos.length
    desfazer.title = c.mesa.feitos.length ? `Desfazer: ${c.mesa.feitos[c.mesa.feitos.length - 1].nome.toLowerCase()} (Ctrl+Z)` : 'Nada para desfazer'
    const parada = c.mesa.desfeitos.length > 0 && app.ritmo !== 'parado' && c.quantasVagas() > 0
    espera.replaceChildren(...(parada ? [botao({ texto: 'Continuar a crescer', ic: 'andar', titulo: 'A cidade esperou porque você desfez algo. Continuar joga fora o que dava para refazer.', ao: () => { c.mesa.desfeitos = []; sujo = true; contou = 0 } })] : []))
  }
}
