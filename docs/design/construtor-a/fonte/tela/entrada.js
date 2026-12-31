/** A ABERTURA: abre a cidade guardada ou faz o terreno, acende os pintores, monta a tela e liga o teclado. */
import { dosDados } from '../arquivo.js'
import { criarPonte } from '../ponte.js'
import { cidadeAosPoucos, terrenoAosPoucos, COMECO } from '../mundo.js'
import { VISTAS, ZONAS, zonaDeLote } from '../catalogo.js'
import { criarApp, CATEGORIAS } from './app.js'
import { criarAzulejos, comFolego } from './azulejos.js'
import { criarBarra } from './barra.js'
import { criarBarrinha } from './barrinha.js'
import { criarCamada } from './camada.js'
import { criarExperimente } from './experimente.js'
import { criarFerramentas } from './ferramentas.js'
import { criarFichas } from './fichas.js'
import { criarGuarda, lerGuardada, voltarATela } from './guardar.js'
import { criarJogadora } from './jogadora.js'
import { criarMapa } from './mapa.js'
import { criarPasseio } from './passeio.js'
import { criarDesenhos } from './sobre.js'
import { criarTopo } from './topo.js'
import { botao, el } from './dom.js'

const O_BALAO_FICA = 3600
const um = (s) => document.querySelector(s)
/** O endereço com "#semente=…" pede uma cidade nova; sem ele, volta a que estava guardada. */
const pedido = new URLSearchParams(location.hash.slice(1))
const VISTAS_A_MAO = Object.entries(VISTAS)

abrir()

async function abrir() {
  const pecas = JSON.parse(um('#pecas').textContent)
  const respirar = comFolego()
  const guardada = pedido.size ? null : await lerGuardada()
  const c = await aosPoucos(guardada ? dosDados(guardada) : terrenoAosPoucos(Number(pedido.get('semente')) || 7), respirar)
  const app = criarApp(c)
  if (guardada) voltarATela(app, guardada.tela)
  // O pedido vale uma vez: recarregar a página depois traz a cidade como ela ficou.
  if (pedido.size) esquecerOPedido()
  const [canvas, vistas, sobre] = ['#mapa', '#cores', '#sobre'].map((s) => um(s))
  let mapa = null
  const azulejos = criarAzulejos({ mapa: { largura: c.mesa.largura, altura: c.mesa.altura }, codigoDoMotor: um('#motor').textContent, aoMudar: () => mapa && mapa.pedir() })
  for (const grupo of ['objetos', 'ladrilhos']) pecas[grupo] = await abrirImagens(pecas[grupo], respirar)
  await azulejos.aprontar(pecas)
  const ponte = criarPonte(c, (diferenca, caixas) => azulejos.mudar(diferenca, caixas))
  while (!ponte.vazia()) {
    ponte.passar()
    await respirar()
  }
  const ferramentas = criarFerramentas(app)
  const passeio = criarPasseio(app)
  const camada = criarCamada({ app, ctx: vistas.getContext('2d'), passeio })
  const desenhos = criarDesenhos({ app, sobre: sobre.getContext('2d'), camada, passeio, ferramentas })
  const fichas = criarFichas({ app, painel: um('#ficha'), minis: pecas.minis, mapa: () => mapa })
  criarBarra({ app, gaveta: um('#gaveta'), categorias: um('#categorias'), minis: pecas.minis })
  const barrinha = criarBarrinha({ app, no: um('#barrinha'), mapa: () => mapa, ferramentas })
  let topo = null
  mapa = criarMapa({ app, canvas, vistas: vistas.getContext('2d'), sobre: sobre.getContext('2d'), azulejos, ponte, ferramentas, desenhos, aoQuadro: (agora) => { fichas.quadro(agora); barrinha.quadro(agora); if (topo) topo.quadro(agora) } })
  ferramentas.ligar(mapa)
  if (guardada?.tela?.vista) mapa.voltar(guardada.tela.vista)
  const guarda = await criarGuarda({ app, mapa, tudoNovo: !guardada })
  topo = criarTopo({ app, topo: um('#topo'), faltas: um('#faltas'), comecar, verComoJogadora, guarda })
  app.irPara = mapa.irPara
  app.girar = ferramentas.girarNaMao
  criarExperimente({ app, cartao: um('#experimente') })
  balao()
  legenda()
  convite()
  vistasAMao()
  um('#perto').append(...[['mais', 'Chegar perto (+)', () => mapa.zoom(1.35)], ['menos', 'Afastar (-)', () => mapa.zoom(1 / 1.35)], ['inteira', 'Ver o mapa inteiro (0)', mapa.inteira]].map(([ic, titulo, ao]) => botao({ ic, titulo, ao })))
  for (const oQue of ['sel', 'vista', 'barra', 'pedido']) app.ouvir(oQue, desenhos.sujar)
  teclado()
  document.body.classList.add('pronta')
  if (pedido.get('cidade')) await fazerACidade(pedido.get('cidade'), pedido.get('estilo') || 'medieval')
  // Quem confere a página de fora precisa saber que ela abriu e olhar a cidade por dentro.
  window.construtor = { app, c, mapa, ferramentas, azulejos, ponte, guarda, pronta: true }

  // -------------------------------------------------------------- começar

  function comecar({ cidade, estilo, semente }) {
    const limpo = !guardada && !c.mesa.t.ruas.size && !c.mesa.feitos.length && semente === c.mesa.semente
    if (limpo && cidade) return void fazerACidade(cidade, estilo)
    location.hash = new URLSearchParams({ semente, ...(cidade ? { cidade, estilo } : {}) })
    location.reload()
  }
  async function fazerACidade(tamanho, estilo) {
    app.ocupada = 'Fazendo as ruas e os bairros'
    pintarEspera()
    app.op.estilo = estilo
    await aosPoucos(cidadeAosPoucos(c, c.mesa.semente, tamanho, estilo), respirar)
    app.ocupada = ''
    app.ritmo = 'hora'
    mapa.irPara(COMECO[0], COMECO[1], tamanho === 'vila' ? 7 : tamanho === 'cidade' ? 4.6 : 2.4)
    app.trocarCategoria('selecionar')
    pintarEspera()
  }
  function pintarEspera() {
    const no = um('#espera')
    no.hidden = !app.ocupada
    no.textContent = app.ocupada
  }

  // -------------------------------------------------------------- jogadora

  function verComoJogadora() {
    if (app.jogadora) app.jogadora = null
    else {
      app.selecionar([])
      app.pedido = null
      app.jogadora = criarJogadora(app, ondeElaComeca())
      const [x, y] = app.jogadora.onde()
      mapa.irPara(x, y, 20)
      app.dizer('Ela só vê o que a ficha dela alcança. Clique no chão para andar e numa casa para olhar.')
    }
    document.body.classList.toggle('jogadora', Boolean(app.jogadora))
    app.mudou('largar', 'barra')
    mapa.pedir()
    topo.pintarJogadora()
  }
  /** Ela começa na rua mais perto do meio da tela. */
  function ondeElaComeca() {
    const [x0, y0, x1, y1] = mapa.janela()
    const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2]
    let melhor = [Infinity, COMECO]
    for (const rua of c.mesa.t.ruas.values()) for (const p of c.partes(rua).chao.flat()) {
      const d = Math.hypot(p[0] - mx, p[1] - my)
      if (d < melhor[0]) melhor = [d, p]
    }
    return melhor[1]
  }

  // -------------------------------------------------------------- recados

  /** O mapa vazio diz por onde se começa. Some no primeiro traço. */
  function convite() {
    const no = um('#convite')
    no.append(el('h2', { texto: 'Desenhe o primeiro bairro' }), el('p', { texto: 'Arraste no mapa dando a volta num pedaço de terra e solte. As ruas, as casas e a gente nascem dentro dele.' }), botao({ texto: 'Começar com uma cidade pronta', ic: 'zonas', ao: () => topo.abrirComeco() }))
    const pintar = () => { no.hidden = Boolean(c.mesa.t.zonas.size || c.mesa.t.ruas.size || app.ocupada || app.jogadora) }
    c.mesa.avisados.push(pintar)
    app.ouvir('largar', pintar)
    // O primeiro traço passa por baixo dele: enquanto a mão desenha, ele sai da frente.
    um('#sobre').addEventListener('pointerdown', () => { no.hidden = true })
    addEventListener('pointerup', () => setTimeout(pintar, 0))
    pintar()
  }
  /** As cinco vistas num clique só, em cima do zoom. */
  function vistasAMao() {
    const botoes = VISTAS_A_MAO.map(([id, v]) => botao({ ic: id, titulo: `Vista: ${v.nome.toLowerCase()}`, ligado: false, chave: `a-mao-${id}`, ao: () => { app.vistaCor = app.vistaCor === id ? null : id; app.mudou('vista', 'barra') } }))
    um('#perto').append(...botoes, el('i', { class: 'perto__risco' }))
    app.ouvir('vista', () => VISTAS_A_MAO.forEach(([id], k) => botoes[k].setAttribute('aria-pressed', String(app.vistaCor === id))))
  }
  function balao() {
    const no = um('#balao')
    let some = 0
    const pintar = () => {
      const { aviso } = app
      const frase = app.pedido ? app.pedido.frase : aviso ? aviso.frase : ''
      no.replaceChildren(el('span', { texto: frase }), app.pedido ? botao({ texto: 'Cancelar', titulo: 'Esc', ao: () => { app.pedido = null; app.mudou('pedido') } }) : '')
      no.dataset.tom = app.pedido ? 'pedido' : aviso ? aviso.tom : 'bom'
      no.classList.add('visivel')
      clearTimeout(some)
      if (!app.pedido) some = setTimeout(() => no.classList.remove('visivel'), O_BALAO_FICA)
    }
    app.ouvir('aviso', pintar)
    app.ouvir('pedido', () => {
      if (app.pedido) pintar()
      else {
        no.classList.remove('visivel')
      }
    })
  }
  function legenda() {
    const no = um('#legenda')
    const pintar = () => {
      const v = VISTAS[app.vistaCor]
      no.hidden = !v || Boolean(app.jogadora)
      if (!v) return
      no.replaceChildren(el('b', { texto: v.nome }), v.categorias
        ? el('ul', {}, Object.entries(ZONAS).filter(([id]) => zonaDeLote(id)).map(([, z]) => el('li', {}, el('i', { class: 'ponto', style: `background:${z.cor}` }), z.nome)))
        : el('div', { class: 'legenda__rampa' }, el('span', { texto: v.pouco }), el('i', { style: `background:linear-gradient(90deg, ${v.rampa.join(', ')})` }), el('span', { texto: v.muito })), botao({ ic: 'fechar', titulo: 'Tirar as cores', ao: () => { app.vistaCor = null; app.mudou('vista', 'barra') } }))
    }
    app.ouvir('vista', pintar)
    pintar()
  }

  // -------------------------------------------------------------- teclado

  function teclado() {
    const escrevendo = (e) => e.target.matches('input[type=text], select')
    addEventListener('keydown', (e) => {
      if (escrevendo(e)) {
        if (e.key === 'Escape') e.target.blur()
        return
      }
      const ctrl = e.ctrlKey || e.metaKey
      const k = e.key.toLowerCase()
      const naBarra = e.target.matches('button, input, summary')
      if (ctrl) {
        const faz = { z: () => (e.shiftKey ? app.refazer() : app.desfazer()), y: app.refazer, d: app.duplicar, c: app.copiarSelecao, x: () => { app.copiarSelecao(); app.apagarSelecao() }, v: () => { if (app.guardado) { app.pedido = { tipo: 'colar', frase: 'Clique onde colar. Com Shift, cola mais de uma vez.' }; app.mudou('pedido') } } }[k]
        if (!faz || app.jogadora || app.ocupada) return
        e.preventDefault()
        faz()
        return
      }
      // Dentro de um botão ou régua, espaço, Enter e setas são dele.
      if (naBarra && ([' ', 'Enter'].includes(e.key) || (e.key.startsWith('Arrow') && e.target.type === 'range'))) return
      if (mapa.tecla(e, true)) return e.preventDefault()
      if (e.key === 'Escape') return app.jogadora ? verComoJogadora() : ferramentas.esc()
      if (e.key === 'Enter') return void ferramentas.terminar()
      if (e.key === '+' || e.key === '=') return mapa.zoom(1.35)
      if (e.key === '-') return mapa.zoom(1 / 1.35)
      if (e.key === '0') return mapa.inteira()
      if (app.jogadora || app.ocupada) return
      if (e.key === 'Backspace' && ferramentas.voltarUmPonto()) return
      if (e.key === 'Delete' || e.key === 'Backspace') return void app.apagarSelecao()
      if (k === 'r') return void ferramentas.girarNaMao((e.shiftKey ? -1 : 1) * (Math.PI / 12))
      if (k === 'm') {
        app.op.agua.peca = 'muro'
        return void app.trocarCategoria('agua')
      }
      const gaveta = CATEGORIAS.find(([, , , tecla], n) => tecla.toLowerCase() === k || String(n + 1) === k)
      if (gaveta) app.trocarCategoria(gaveta[0])
    })
    addEventListener('keyup', (e) => mapa.tecla(e, false))
    addEventListener('blur', mapa.soltarTeclas)
  }
}

function esquecerOPedido() {
  try {
    history.replaceState(null, '', location.href.split('#')[0])
  } catch {
    location.hash = ''
  }
}

/** O pintor quer os pontos de cada peça, não a imagem embrulhada. */
async function abrirImagens(lista, respirar) {
  const chegando = lista.map(async ({ url, ...resto }) => {
    const img = new Image()
    img.src = url
    await img.decode()
    return { img, resto }
  })
  const abertas = []
  for (const vem of chegando) {
    const { img, resto } = await vem
    const ctx = new OffscreenCanvas(resto.w, resto.h).getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0)
    abertas.push({ ...resto, pixels: ctx.getImageData(0, 0, resto.w, resto.h).data })
    await respirar()
  }
  return abertas
}

async function aosPoucos(passos, respirar) {
  for (;;) {
    const { done, value } = passos.next()
    if (done) return value
    await respirar()
  }
}
