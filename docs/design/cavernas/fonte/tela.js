/**
 * A TELA: a câmera, os gestos do mestre em cima do mapa e o que se risca por cima dos azulejos (o anel do pincel, a
 * prévia do que vai sair, o que está escolhido). Só redesenha quando algo mudou.
 */
import { CELULAS, naLigacao } from './caverna.js'
import { PX, cenaDoMestre, oQueMudou } from './cena.js'
import { comprimento, entre } from './contas.js'
import { contornos } from './contorno.js'
import { noPonto } from './gestos.js'
import { criarVeu } from './veu.js'

const ZOOM_MAXIMO = PX * 2
/** A distância de onde a jogadora olha a ficha dela. */
const ZOOM_DELA = 30
const PASSO_DA_RODA = 0.0016
/** Quanto o dedo pode tremer e ainda ser um clique, em pixels. */
const TREMOR = 4
/** Altura que a barra das ferramentas cobre embaixo: a caverna inteira cabe acima dela. */
const BARRA = 66
/** De quanto em quanto tempo a pincelada cava enquanto o mouse anda, em milissegundos. */
const RITMO_DO_PINCEL = 50
const LATAO = '#f3ba66'
const BRASA = '#f0897f'
const CLARO = 'rgba(255, 250, 238, 0.85)'
const DE_PINCEL = ['cavar', 'encher', 'nivel', 'abismo', 'agua']
const DE_TRACO = ['salao', 'tunel', 'ponte']

export function criarTela({ canvas, mesa, azulejos, jogadora, aoRiscar }) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)')
  const veu = criarVeu()
  const camera = { x: 0, y: 0, z: 6 }
  const alvo = { x: 0, y: 0, z: 6 }
  let tamanho = { L: 1, A: 1, dpr: 1 }
  let pedido = 0
  let ultimo = 0
  let vendo = 'mestre'
  /** Onde o mestre estava olhando antes de passar para a tela da jogadora. */
  let deOndeSaiu = null
  let cena = null
  let mouse = null
  let arrasto = null
  /** A pincelada em andamento: o último ponto já cavado e os que ainda esperam a vez. */
  let pincel = null
  /** O traço em andamento: `livre` acompanha o arrasto; senão, cada clique é uma quina. */
  let traco = null
  let espaco = false
  /** Com Alt, o Cavar enche. */
  let alt = false
  let previa = null

  new ResizeObserver(medir).observe(canvas)
  medir()
  ouvirOMouse()

  return { pedir, trocarCaverna, verComo, inteira, zoom, tecla, soltarTecla, largarTraco, segurarAlt }

  // -------------------------------------------------------------- câmera

  function medir() {
    const caixa = canvas.getBoundingClientRect()
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const primeira = tamanho.L === 1
    tamanho = { L: Math.max(1, caixa.width), A: Math.max(1, caixa.height), dpr }
    Object.assign(canvas, { width: Math.round(tamanho.L * dpr), height: Math.round(tamanho.A * dpr) })
    if (primeira) inteira(true)
    // Mudar o tamanho apaga o canvas: sem redesenhar já, a tela pisca.
    else {
      cancelAnimationFrame(pedido)
      quadro(performance.now())
    }
  }

  function zoomDaCaverna() {
    return Math.min(tamanho.L / mesa.estado.largura, Math.max(1, tamanho.A - BARRA) / mesa.estado.altura)
  }

  function inteira(jaLa = false) {
    const z = zoomDaCaverna() * 0.98
    if (vendo === 'jogadora') Object.assign(alvo, jogadora.onde(performance.now()), { z: ZOOM_DELA })
    else Object.assign(alvo, { x: mesa.estado.largura / 2, y: mesa.estado.altura / 2 + BARRA / 2 / z, z })
    if (jaLa) Object.assign(camera, alvo)
    pedir()
  }

  /** Aproxima mantendo o ponto do mapa debaixo do cursor (ou do meio da tela). */
  function zoom(vezes, px = tamanho.L / 2, py = tamanho.A / 2) {
    const z = entre(alvo.z * vezes, zoomDaCaverna() * 0.7, ZOOM_MAXIMO)
    const [dx, dy] = [px - tamanho.L / 2, py - tamanho.A / 2]
    alvo.x += dx / alvo.z - dx / z
    alvo.y += dy / alvo.z - dy / z
    alvo.z = z
    segurar()
    pedir()
  }

  function deslocar(dx, dy) {
    alvo.x += dx / alvo.z
    alvo.y += dy / alvo.z
    segurar()
    pedir()
  }

  function segurar() {
    alvo.x = entre(alvo.x, 0, mesa.estado.largura)
    alvo.y = entre(alvo.y, 0, mesa.estado.altura)
  }

  function noMapa(px, py) {
    return [camera.x + (px - tamanho.L / 2) / camera.z, camera.y + (py - tamanho.A / 2) / camera.z]
  }

  // -------------------------------------------------------------- a caverna mudou

  function trocarCaverna(efeito) {
    if (vendo !== 'mestre') return
    const antes = cena
    cena = cenaDoMestre(mesa.estado)
    azulejos.trocarCena(cena, antes && oQueMudou(antes, cena), semMovimento.matches && efeito && !efeito.vivo ? { ...efeito, dura: 0 } : efeito)
    previa = null
  }

  function verComo(quem) {
    largarTraco()
    vendo = quem
    cena = null
    azulejos.limpar()
    if (quem === 'jogadora') {
      deOndeSaiu = { ...alvo }
      const ficha = jogadora.entrar(mesa.estado, deOndeSaiu)
      if (ficha) Object.assign(alvo, { x: ficha.x, y: ficha.y, z: ZOOM_DELA })
      Object.assign(camera, alvo)
    } else {
      jogadora.sair()
      Object.assign(alvo, deOndeSaiu)
      Object.assign(camera, deOndeSaiu)
      trocarCaverna(null)
    }
    arrumarCursor()
    pedir()
  }

  // -------------------------------------------------------------- mouse

  function ouvirOMouse() {
    canvas.addEventListener('pointerdown', aoDescer)
    canvas.addEventListener('pointermove', aoMover)
    canvas.addEventListener('pointerup', aoSubir)
    canvas.addEventListener('pointercancel', () => { arrasto = null; soltarPincel(); largarTraco() })
    canvas.addEventListener('pointerleave', () => { mouse = null; pedir() })
    canvas.addEventListener('dblclick', () => { if (traco) terminarTraco() })
    // Trocou de janela com a tecla no fundo: o `keyup` nunca chega e a ficha andaria sozinha.
    window.addEventListener('blur', () => { espaco = false; alt = false; jogadora.sair() })
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault()
      const passo = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY
      // A câmera dela não sai da ficha: a roda aproxima no meio, não no cursor.
      if (vendo === 'jogadora') zoom(Math.exp(-passo * PASSO_DA_RODA))
      else zoom(Math.exp(-passo * PASSO_DA_RODA), e.offsetX, e.offsetY)
    }, { passive: false })
  }

  function comPincel() {
    return vendo === 'mestre' && DE_PINCEL.includes(mesa.ferramenta)
  }

  function comTraco() {
    return vendo === 'mestre' && DE_TRACO.includes(mesa.ferramenta)
  }

  function enchendo() {
    return mesa.ferramenta === 'encher' || (alt && mesa.ferramenta === 'cavar')
  }

  function aoDescer(e) {
    if (arrasto) return
    canvas.focus({ preventScroll: true })
    canvas.setPointerCapture(e.pointerId)
    alt = e.altKey
    const mover = e.button !== 0 || espaco || !(comPincel() || comTraco())
    arrasto = { id: e.pointerId, x: e.offsetX, y: e.offsetY, mover, botao: e.button, andou: false }
    const p = noMapa(e.offsetX, e.offsetY)
    if (!mover && comPincel()) {
      pincel = { de: p, espera: [p], relogio: 0, enche: enchendo() }
      passarOPincel()
    } else if (!mover && !traco) traco = { livre: true, pontos: [p] }
    arrumarCursor()
  }

  function aoMover(e) {
    mouse = { x: e.offsetX, y: e.offsetY }
    alt = e.altKey
    if (arrasto && arrasto.id === e.pointerId) {
      if (!arrasto.andou && comprimento(e.offsetX - arrasto.x, e.offsetY - arrasto.y) > TREMOR) {
        arrasto.andou = true
        arrumarCursor()
      }
      if (pincel) {
        // O navegador junta vários movimentos num só: os pontos do meio também são da pincelada.
        for (const m of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) pincel.espera.push(noMapa(m.offsetX, m.offsetY))
        if (!pincel.relogio) pincel.relogio = setTimeout(passarOPincel, RITMO_DO_PINCEL)
      } else if (arrasto.andou && arrasto.mover) {
        camera.x = alvo.x -= (e.offsetX - arrasto.x) / alvo.z
        camera.y = alvo.y -= (e.offsetY - arrasto.y) / alvo.z
        segurar()
        Object.assign(camera, { x: alvo.x, y: alvo.y })
        Object.assign(arrasto, { x: e.offsetX, y: e.offsetY })
      } else if (arrasto.andou && traco && traco.livre) {
        const p = noMapa(e.offsetX, e.offsetY)
        const u = traco.pontos[traco.pontos.length - 1]
        if (mesa.ferramenta === 'ponte') traco.pontos = [traco.pontos[0], p]
        else if (comprimento(p[0] - u[0], p[1] - u[1]) > 0.4) traco.pontos.push(p)
        previa = null
      }
    }
    if (traco && !traco.livre) previa = null
    pedir()
  }

  function aoSubir(e) {
    if (!arrasto || arrasto.id !== e.pointerId) return
    const { mover, andou, botao } = arrasto
    arrasto = null
    arrumarCursor()
    if (pincel) {
      soltarPincel()
      return
    }
    const p = noMapa(e.offsetX, e.offsetY)
    if (mover) {
      if (!andou && botao === 0 && !espaco) tocar(p)
      return
    }
    if (!traco) return
    if (traco.livre && andou) terminarTraco()
    else if (traco.livre) {
      traco.livre = false
      previa = null
      aoRiscar(mesa.ferramenta)
    } else {
      // O segundo clique do duplo cai no mesmo lugar: não é quina nova.
      const u = traco.pontos[traco.pontos.length - 1]
      if (fechaNoComeco(p)) terminarTraco()
      else if (comprimento(p[0] - u[0], p[1] - u[1]) * camera.z > TREMOR) {
        traco.pontos.push(p)
        if (mesa.ferramenta === 'ponte') terminarTraco()
      }
      previa = null
    }
    pedir()
  }

  function passarOPincel() {
    pincel.relogio = 0
    if (!pincel.espera.length) return
    const pontos = [pincel.de, ...pincel.espera]
    pincel.espera = []
    pincel.de = pontos[pontos.length - 1]
    mesa.pincelar(pontos, pincel.enche)
  }

  function soltarPincel() {
    if (!pincel) return
    clearTimeout(pincel.relogio)
    passarOPincel()
    pincel = null
    mesa.soltarPincel()
  }

  function tocar([x, y]) {
    if (vendo === 'jogadora') jogadora.tocar(x, y)
    else if (mesa.ferramenta === 'luz') mesa.porLuz(x, y)
    else if (mesa.ferramenta === 'apagar') {
      const coisa = noPonto(mesa.estado, x, y)
      if (coisa) mesa.apagar(coisa, { x, y })
      else mesa.dizer('Não há nada para apagar aqui. Para fechar um buraco, use Encher.')
    } else mesa.escolher(noPonto(mesa.estado, x, y))
  }

  function fechaNoComeco(p) {
    return mesa.ferramenta === 'salao' && traco.pontos.length > 2 && comprimento(p[0] - traco.pontos[0][0], p[1] - traco.pontos[0][1]) * camera.z < 12
  }

  function terminarTraco() {
    const { pontos } = traco
    const [x, y] = pontos[pontos.length - 1]
    traco = null
    previa = null
    aoRiscar(null)
    // A onda sai de onde ele acabou de soltar.
    if (mesa.ferramenta === 'salao') mesa.porSalao(pontos, { x, y })
    else if (mesa.ferramenta === 'tunel') mesa.porTunel(pontos, { x, y })
    else if (pontos.length > 1) mesa.porPonte(pontos[0], pontos[pontos.length - 1])
    pedir()
  }

  function largarTraco() {
    if (pincel) {
      clearTimeout(pincel.relogio)
      pincel = null
      return mesa.largarPincel()
    }
    if (!traco) return false
    traco = null
    previa = null
    aoRiscar(null)
    pedir()
    return true
  }

  // -------------------------------------------------------------- teclado (só com o mapa em foco)

  function segurarAlt(ligado) {
    if (alt === ligado) return
    alt = ligado
    pedir()
  }

  function tecla(e) {
    if (e.key === ' ') {
      espaco = true
      arrumarCursor()
      return true
    }
    if (traco && e.key === 'Enter') {
      if (traco.pontos.length > 1) terminarTraco()
      return true
    }
    if (traco && e.key === 'Backspace') {
      if (traco.pontos.length > 1) traco.pontos.pop()
      else largarTraco()
      previa = null
      pedir()
      return true
    }
    if (vendo === 'jogadora') return jogadora.tecla(e.key, true)
    const rumo = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (rumo) deslocar(rumo[0] * 90, rumo[1] * 90)
    return Boolean(rumo)
  }

  function soltarTecla(e) {
    if (e.key === ' ') {
      espaco = false
      arrumarCursor()
    }
    if (vendo === 'jogadora') jogadora.tecla(e.key, false)
  }

  function arrumarCursor() {
    const mao = arrasto && arrasto.mover && arrasto.andou ? 'grabbing' : espaco ? 'grab' : null
    canvas.style.cursor = mao || (vendo === 'jogadora' || mesa.ferramenta === 'apagar' ? 'pointer' : comPincel() || comTraco() || mesa.ferramenta === 'luz' ? 'crosshair' : 'grab')
  }

  // -------------------------------------------------------------- o quadro

  function pedir() {
    if (!pedido) pedido = requestAnimationFrame(quadro)
  }

  function quadro(agora) {
    pedido = 0
    const dt = Math.min(60, agora - ultimo || 16)
    ultimo = agora
    let mexendo = false
    if (vendo === 'jogadora') {
      const andando = jogadora.quadro(agora)
      const p = jogadora.onde(agora)
      if (andando && p) Object.assign(alvo, { x: p.x, y: p.y })
      mexendo = andando
    }
    // A câmera persegue o alvo: a roda de várias voltas seguidas vira um movimento só.
    const k = semMovimento.matches ? 1 : 1 - Math.exp(-dt / 48)
    for (const eixo of ['x', 'y', 'z']) {
      const falta = alvo[eixo] - camera[eixo]
      if (Math.abs(falta) * (eixo === 'z' ? 200 / camera.z : camera.z) < 0.3) camera[eixo] = alvo[eixo]
      else {
        camera[eixo] += falta * k
        mexendo = true
      }
    }
    const { L, A, dpr } = tamanho
    const escala = camera.z * dpr
    const vista = { x: camera.x - (L * dpr) / 2 / escala, y: camera.y - (A * dpr) / 2 / escala, escala }
    ctx.fillStyle = '#0c0c0e'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    const { prontos } = azulejos.desenhar(ctx, vista)
    const naTela = vendo === 'jogadora' ? jogadora.cena() : cena
    const vivo = Boolean(naTela) && veu.desenhar(ctx, vista, naTela, agora)
    if (vendo === 'jogadora') jogadora.desenhar(ctx, vista, agora)
    else riscos(vista)
    canvas.toggleAttribute('data-pronto', prontos && !mexendo && !azulejos.ondaViva())
    if (mexendo || vivo || azulejos.ondaViva()) pedir()
  }

  // -------------------------------------------------------------- por cima do mapa do mestre

  function riscos({ x, y, escala }) {
    const { dpr } = tamanho
    const caminho = (p, fecha) => {
      ctx.beginPath()
      for (const [a, b] of p) ctx.lineTo((a - x) * escala, (b - y) * escala)
      if (fecha) ctx.closePath()
    }
    const roda = (a, b, r) => {
      ctx.beginPath()
      ctx.arc((a - x) * escala, (b - y) * escala, r, 0, Math.PI * 2)
    }
    Object.assign(ctx, { lineJoin: 'round', lineCap: 'round' })
    /** Risco claro com beira escura: aparece em cima de chão, rocha e abismo. */
    const riscar = (cor, grossura) => {
      ctx.strokeStyle = 'rgba(12, 10, 8, 0.65)'
      ctx.lineWidth = (grossura + 2) * dpr
      ctx.stroke()
      ctx.strokeStyle = cor
      ctx.lineWidth = grossura * dpr
      ctx.stroke()
    }
    const contornar = (coisa, cor, grossura = 2) => {
      const lista = { ligacao: mesa.estado.ligacoes, luz: mesa.estado.luzes, objeto: mesa.estado.objetos }[coisa.tipo]
      const v = lista && lista.find((c) => c.id === coisa.id)
      if (!v) return
      if (coisa.tipo === 'ligacao') caminho(cantosDaLigacao(v), true)
      else roda(v.x, v.y, (v.tipo === 'facho' ? v.raio : coisa.tipo === 'luz' ? 0.6 : 0.9) * escala)
      riscar(cor, grossura)
      if (v.tipo === 'facho') {
        caminho([[v.x, v.y], [v.x + Math.cos(v.giro) * v.comprimento, v.y + Math.sin(v.giro) * v.comprimento]], false)
        ctx.setLineDash([8 * dpr, 7 * dpr])
        riscar(cor, grossura)
        ctx.setLineDash([])
      }
    }
    if (mesa.escolhido) contornar(mesa.escolhido, LATAO)
    const p = mouse && noMapa(mouse.x, mouse.y)
    if (p && !arrasto && !traco && (mesa.ferramenta === 'mover' || mesa.ferramenta === 'apagar')) {
      const coisa = noPonto(mesa.estado, ...p)
      if (coisa) contornar(coisa, mesa.ferramenta === 'apagar' ? BRASA : CLARO, 1.5)
    }
    if (p && comPincel() && !(arrasto && arrasto.mover)) {
      roda(...p, (mesa.novo.pincel / 2) * escala)
      riscar((pincel ? pincel.enche : enchendo()) ? BRASA : LATAO, 1.75)
    }
    if (traco) riscarTraco({ caminho, riscar, roda })
  }

  function riscarTraco({ caminho, riscar, roda }) {
    const { dpr } = tamanho
    if (mesa.ferramenta === 'ponte') {
      riscarPonte({ caminho, riscar, roda })
      return
    }
    // O que vai sair, com a mesma conta do gesto: a beira torta, as colunas e tudo.
    if (!previa) previa = preverTraco()
    for (const volta of previa.voltas) caminhos(volta)
    for (const volta of previa.voltas) {
      caminho(volta, true)
      riscar(LATAO, 1.75)
    }
    caminho(previa.pontos, mesa.ferramenta === 'salao')
    ctx.setLineDash([3 * dpr, 6 * dpr])
    ctx.strokeStyle = CLARO
    ctx.lineWidth = 1.25 * dpr
    ctx.stroke()
    ctx.setLineDash([])
    if (traco.livre) return
    const fecha = mouse && fechaNoComeco(noMapa(mouse.x, mouse.y))
    for (const [i, q] of traco.pontos.entries()) {
      roda(...q, (!i && fecha ? 8 : 4) * dpr)
      ctx.fillStyle = LATAO
      ctx.fill()
      ctx.strokeStyle = 'rgba(12, 10, 8, 0.8)'
      ctx.lineWidth = 1.5 * dpr
      ctx.stroke()
    }

    function caminhos(volta) {
      caminho(volta, true)
      ctx.fillStyle = 'rgba(243, 186, 102, 0.13)'
      ctx.fill()
    }
  }

  function riscarPonte({ caminho, riscar, roda }) {
    const { dpr } = tamanho
    const fim = traco.pontos[1] || (mouse && noMapa(mouse.x, mouse.y))
    if (!fim) return
    if (!previa) {
      previa = mesa.preverPonte(traco.pontos[0], fim)
      if (previa.motivo) mesa.dizer(previa.motivo)
      else mesa.calar()
    }
    const { ligacao } = previa
    if (ligacao) {
      caminho(cantosDaLigacao(ligacao), true)
      ctx.fillStyle = 'rgba(243, 186, 102, 0.28)'
      ctx.fill()
      riscar(LATAO, 2)
    } else {
      caminho([traco.pontos[0], fim], false)
      ctx.setLineDash([8 * dpr, 7 * dpr])
      riscar(BRASA, 2)
      ctx.setLineDash([])
    }
    for (const q of ligacao ? [ligacao.a, ligacao.b] : [traco.pontos[0], fim]) {
      roda(...q, 4 * dpr)
      ctx.fillStyle = ligacao ? LATAO : BRASA
      ctx.fill()
    }
  }

  /** As voltas em torno das células que o gesto abriria. */
  function preverTraco() {
    const pontos = traco.livre || !mouse ? traco.pontos : [...traco.pontos, noMapa(mouse.x, mouse.y)]
    const { estado, caixa } = mesa.prever(pontos)
    if (!caixa) return { pontos, voltas: [] }
    const L = estado.largura * CELULAS
    const abriu = (i, j) => estado.nivel[j * L + i] !== mesa.estado.nivel[j * L + i]
    return { pontos, voltas: contornos(abriu, caixa.map((v) => v * CELULAS)).map(amaciar) }
  }
}

/** Tira a escadinha das células do risco da prévia: cada ponto vira a média da vizinhança dele. */
function amaciar(volta) {
  const n = volta.length
  const janela = Math.min(4, Math.floor(n / 6))
  let pontos = volta
  for (let vez = 0; vez < 2; vez += 1) {
    const de = pontos
    pontos = de.map((_, i) => {
      let [x, y] = [0, 0]
      for (let k = -janela; k <= janela; k += 1) {
        const p = de[(i + k + n) % n]
        x += p[0]
        y += p[1]
      }
      return [x / (janela * 2 + 1), y / (janela * 2 + 1)]
    })
  }
  return pontos
}

function cantosDaLigacao(l) {
  const { total, ux, uy } = naLigacao(l, 0, 0)
  const w = l.largura / 2 + 0.15
  return [[-0.3, -w], [total + 0.3, -w], [total + 0.3, w], [-0.3, w]].map(([t, u]) => [l.a[0] + ux * t - uy * u, l.a[1] + uy * t + ux * u])
}
