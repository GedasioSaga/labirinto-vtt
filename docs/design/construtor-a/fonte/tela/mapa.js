/**
 * O MAPA NA TELA: a câmera, o relógio de cada quadro e o caminho do mouse até a ferramenta. Aqui também a cidade cresce:
 * algumas casas por quadro, nunca tantas que o mapa engasgue.
 */
import { entre } from '../../../cidades/fonte/contas.js'
import { crescer } from '../gestos.js'
import { continuarRuas } from '../bairro.js'
import { COMECO } from '../mundo.js'

/** Quantos pixels da tela tem um quadrado, de perto e ao abrir. */
const [PERTO, AO_ABRIR] = [58, 15]
/** Casas por segundo no jeito devagar: um tanto fixo mais um pouco do que espera, para a cidade grande não levar a tarde. */
const [NASCEM, DA_FILA] = [5, 0.06]
/** Quanto a cidade cresce por quadro no jeito "na hora", em ms. */
const FOLEGO = 7
/** Quanto um gesto gasta traçando lotes antes de responder, em ms: o resto fica para os quadros seguintes. */
const FOLEGO_DO_GESTO = 14
/** Andar menos que isto, em pixels, é clique. */
const TREMIDA = 5
/** Espaço entre os painéis e o que se pendura no mapa, em pixels. */
const BEIRA = 12

export function criarMapa({ app, canvas, vistas, sobre, azulejos, ponte, ferramentas, desenhos, aoQuadro }) {
  const { c } = app
  const dpr = () => Math.min(2, window.devicePixelRatio || 1)
  const vista = { x: 0, y: 0, escala: 1 }
  const ctx = canvas.getContext('2d', { alpha: false })
  let sujo = true
  let levando = null
  let espaco = false
  let restoDeCasa = 0
  let antes = performance.now()
  const teclas = new Set()
  /** O pedaço da tela que os painéis deixam livre, em pixels: `[x0, y0, x1, y1]`. */
  let semPaineis = [0, 0, 1, 1]
  const mapa = { vista, irPara, zoom, inteira, pedir: () => { sujo = true }, naTela, folga: () => (7 * dpr()) / vista.escala, dpr, janela, livre: () => semPaineis, janelaLivre, voltar, tecla, soltarTeclas }

  c.folego = FOLEGO_DO_GESTO
  medir()
  vista.escala = AO_ABRIR * dpr()
  irPara(COMECO[0] + 8, COMECO[1] - 2)
  new ResizeObserver(medir).observe(canvas)
  new ResizeObserver(medirPaineis).observe(document.querySelector('.pe'))

  const chao = sobre.canvas
  chao.addEventListener('pointerdown', desce)
  chao.addEventListener('pointermove', move)
  chao.addEventListener('pointerup', sobe)
  chao.addEventListener('pointercancel', () => { levando = null; ferramentas.largar() })
  chao.addEventListener('dblclick', (e) => ferramentas.duplo(lugar(e)))
  chao.addEventListener('pointerleave', () => ferramentas.saiu())
  chao.addEventListener('contextmenu', (e) => e.preventDefault())
  chao.addEventListener('wheel', rodar, { passive: false })
  requestAnimationFrame(quadro)
  return mapa

  function medir() {
    const { clientWidth: w, clientHeight: h } = canvas.parentElement
    for (const cv of [canvas, vistas.canvas, sobre.canvas]) {
      cv.width = Math.max(1, Math.round(w * dpr()))
      cv.height = Math.max(1, Math.round(h * dpr()))
    }
    prender()
    medirPaineis()
  }
  function medirPaineis() {
    const { clientWidth: w, clientHeight: h } = canvas.parentElement
    const [esquerda, embaixo] = app.jogadora ? [0, 0] : [document.querySelector('#ficha').offsetWidth + BEIRA, document.querySelector('.pe').offsetHeight + BEIRA]
    semPaineis = [esquerda + BEIRA, BEIRA, w - BEIRA, h - embaixo - BEIRA]
  }
  /** O mesmo pedaço livre, em quadrados do mapa. */
  function janelaLivre() {
    const lado = dpr() / vista.escala
    const [x0, y0, x1, y1] = semPaineis
    return [vista.x + x0 * lado, vista.y + y0 * lado, vista.x + x1 * lado, vista.y + y1 * lado]
  }

  /** O mapa nunca some da tela, e sempre sobra um pouco de beira para puxar o que está no canto. */
  function prender() {
    const { width: L, height: A } = canvas
    const { largura, altura } = c.mesa
    vista.escala = entre(vista.escala, Math.min(L / largura, A / altura) * 0.92, PERTO * dpr())
    const [vw, vh] = [L / vista.escala, A / vista.escala]
    vista.x = vw > largura ? (largura - vw) / 2 : entre(vista.x, -vw * 0.25, largura - vw * 0.75)
    vista.y = vh > altura ? (altura - vh) / 2 : entre(vista.y, -vh * 0.25, altura - vh * 0.75)
    sujo = true
  }
  function irPara(x, y, escala) {
    if (escala) vista.escala = escala * dpr()
    prender()
    const [mx, my] = meioLivre()
    vista.x = x - mx / vista.escala
    vista.y = y - my / vista.escala
    prender()
  }
  /** A câmera de onde ele parou, ao abrir a cidade guardada. */
  function voltar({ x, y, escala }) {
    if (![x, y, escala].every(Number.isFinite)) return
    Object.assign(vista, { x, y, escala: escala * dpr() })
    prender()
  }
  /** O meio do pedaço de mapa que os painéis deixam à vista. */
  function meioLivre() {
    const { clientWidth: w, clientHeight: h } = canvas.parentElement
    const [esquerda, embaixo] = app.jogadora ? [0, h] : [document.querySelector('#ficha').offsetWidth, h - document.querySelector('.pe').offsetHeight]
    return [((esquerda + w) / 2) * dpr(), (embaixo / 2) * dpr()]
  }
  function zoom(vezes, [px, py] = [canvas.width / 2, canvas.height / 2]) {
    const [x, y] = [vista.x + px / vista.escala, vista.y + py / vista.escala]
    vista.escala *= vezes
    prender()
    vista.x = x - px / vista.escala
    vista.y = y - py / vista.escala
    prender()
  }
  function inteira() {
    vista.escala = 0.001
    prender()
  }
  function janela(folga = 0) {
    return [vista.x - folga, vista.y - folga, vista.x + canvas.width / vista.escala + folga, vista.y + canvas.height / vista.escala + folga]
  }
  /** Um ponto do mapa em pixels da página: é onde se pendura um balão. */
  function naTela(x, y) {
    return [((x - vista.x) * vista.escala) / dpr(), ((y - vista.y) * vista.escala) / dpr()]
  }
  function lugar(e) {
    const r = chao.getBoundingClientRect()
    return { x: vista.x + ((e.clientX - r.left) * dpr()) / vista.escala, y: vista.y + ((e.clientY - r.top) * dpr()) / vista.escala, px: e.clientX, py: e.clientY, shift: e.shiftKey, alt: e.altKey, ctrl: e.ctrlKey }
  }

  function desce(e) {
    if (levando || app.ocupada) return
    chao.setPointerCapture(e.pointerId)
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur()
    if (e.button === 1 || e.button === 2 || espaco) {
      levando = { x: e.clientX, y: e.clientY, andou: false, botao: e.button }
      chao.dataset.levando = 'sim'
      e.preventDefault()
    } else if (e.button === 0) ferramentas.desce(lugar(e))
  }
  function move(e) {
    if (levando) {
      const [dx, dy] = [e.clientX - levando.x, e.clientY - levando.y]
      if (!levando.andou && Math.hypot(dx, dy) < TREMIDA) return
      vista.x -= (dx * dpr()) / vista.escala
      vista.y -= (dy * dpr()) / vista.escala
      Object.assign(levando, { x: e.clientX, y: e.clientY, andou: true })
      prender()
      return
    }
    // O pincel precisa do caminho inteiro do mouse, não só de onde ele estava a cada quadro.
    const pontos = e.getCoalescedEvents ? e.getCoalescedEvents() : []
    ferramentas.move((pontos.length ? pontos : [e]).map(lugar))
    chao.dataset.cursor = ferramentas.cursor()
  }
  function sobe(e) {
    if (levando) {
      if (!levando.andou && levando.botao === 2) ferramentas.direito(lugar(e))
      levando = null
      delete chao.dataset.levando
    } else if (e.button === 0) ferramentas.sobe(lugar(e))
  }
  function rodar(e) {
    e.preventDefault()
    const r = chao.getBoundingClientRect()
    const passo = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY
    zoom(Math.exp(-entre(passo, -240, 240) * 0.0016), [(e.clientX - r.left) * dpr(), (e.clientY - r.top) * dpr()])
  }

  function quadro(agora) {
    requestAnimationFrame(quadro)
    const dt = Math.min(0.1, (agora - antes) / 1000)
    antes = agora
    andarComAsSetas(dt)
    if (!app.ocupada && !c.lotesEmDia()) {
      c.atualizarLotes(performance.now() + FOLEGO)
      desenhos.sujar()
    } else if (!app.ocupada && c.porAbrir.size && !c.mesa.desfeitos.length) continuarRuas(c, performance.now() + FOLEGO)
    else if (!app.ocupada) crescerUmPouco(dt)
    if (ponte.passar()) sujo = true
    if (app.relogio && !app.jogadora) app.hora = (app.hora + dt / 45) % 24
    if (sujo || azulejos.trocando()) {
      ctx.fillStyle = '#0c0c0e'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      azulejos.desenhar(ctx, vista)
      desenhos.sujar()
      sujo = false
    }
    desenhos.quadro(mapa, dt, agora)
    aoQuadro(agora)
  }

  function crescerUmPouco(dt) {
    // Com um "refazer" à espera, nascer casa jogaria fora o que ele desfez: a cidade espera ele decidir.
    if (app.ritmo === 'parado' || c.mesa.desfeitos.length || ferramentas.ocupada()) return
    if (app.pressa) {
      // O bairro que ele acabou de desenhar se enche já; o resto da cidade espera a vez dele.
      const ate = performance.now() + FOLEGO
      const nascidas = crescer(c, 1e6, app.pressa, ate)
      if (!nascidas.length && performance.now() < ate) app.pressa = null
      return avisar(nascidas)
    }
    const fila = c.quantasVagas()
    if (!fila) return
    if (app.ritmo === 'hora') return avisar(crescer(c, 1e6, null, performance.now() + FOLEGO))
    restoDeCasa = Math.min(12, restoDeCasa + dt * (NASCEM + fila * DA_FILA))
    if (restoDeCasa < 1) return
    avisar(crescer(c, Math.floor(restoDeCasa), null, performance.now() + FOLEGO))
    restoDeCasa %= 1
  }
  function avisar(ids) {
    if (!ids.length) return
    desenhos.nasceram(ids)
    app.mudou('nasceu')
  }

  function andarComAsSetas(dt) {
    if (!teclas.size) return
    const passo = (900 * dpr() * dt) / vista.escala
    vista.x += (teclas.has('ArrowRight') - teclas.has('ArrowLeft')) * passo
    vista.y += (teclas.has('ArrowDown') - teclas.has('ArrowUp')) * passo
    prender()
  }

  /** `true` se a tecla era do mapa. */
  function tecla(e, desceu) {
    if (e.key === ' ') espaco = desceu
    else if (e.key.startsWith('Arrow')) teclas[desceu ? 'add' : 'delete'](e.key)
    else return false
    chao.dataset.cursor = espaco ? 'mao' : ferramentas.cursor()
    return true
  }
  function soltarTeclas() {
    teclas.clear()
    espaco = false
  }
}
