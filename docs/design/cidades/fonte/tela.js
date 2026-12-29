/**
 * A TELA: a câmera, os gestos do mestre em cima do mapa e o que se risca por cima dos azulejos (o traço que ele
 * está puxando, as casas que vão sair, o que está escolhido). Só redesenha quando algo mudou.
 */
import { comprimento, curva, entre, enxugar, medirLinha } from './contas.js'
import { cantosDaCasa, casasNoCaminho, estaAberta, linhaDaRua, lugarDaCasa, noPonto } from './cidade.js'
import { PX } from './cena.js'

const ZOOM_MAXIMO = PX * 2
/** A distância de onde a jogadora olha a ficha dela. */
const ZOOM_DELA = 26
const PASSO_DA_RODA = 0.0016
/** Quanto o dedo pode tremer e ainda ser um clique, em pixels. */
const TREMOR = 4
/** Altura que a barra das ferramentas cobre embaixo: a cidade inteira cabe acima dela. */
const BARRA = 66
const LATAO = '#f3ba66'
const BRASA = '#f0897f'
const TINTA_DO_CHAO = { paralelepipedo: '#a39d92', cascalho: '#b9a888', 'terra-batida': '#c2a06d', lajotas: '#cfc8b8' }
const DE_RISCAR = ['bairro', 'rua', 'muralha']

export function criarTela({ canvas, mesa, conta, azulejos, jogadora, aoRiscar }) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)')
  const camera = { x: 0, y: 0, z: 6 }
  const alvo = { x: 0, y: 0, z: 6 }
  let tamanho = { L: 1, A: 1, dpr: 1 }
  let pedido = 0
  let ultimo = 0
  let vendo = 'mestre'
  /** Onde o mestre estava olhando antes de passar para a tela da jogadora. */
  let deOndeSaiu = null
  /** O mapa que está na tela. O da mesa pode já ser outro: a conta ainda não entregou a cena nova. */
  let mapa = { largura: mesa.estado.largura, altura: mesa.estado.altura }
  let naTela = null
  /** A troca de cena à espera da vez, e quantas vezes a vista mudou (resposta de outra vista não vale). */
  let pendente = null
  let mostrando = false
  let estadia = 0
  let mouse = null
  let arrasto = null
  /** O traço em andamento: `livre` acompanha o arrasto; senão, cada clique é uma quina. */
  let traco = null
  let espaco = false
  let previa = null

  new ResizeObserver(medir).observe(canvas)
  medir()
  ouvirOMouse()

  return { pedir, trocarCidade, verComo, inteira, zoom, tecla, soltarTecla, largarTraco, deslocar, meio: () => ({ x: camera.x, y: camera.y }) }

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

  function zoomDaCidade() {
    return Math.min(tamanho.L / mapa.largura, Math.max(1, tamanho.A - BARRA) / mapa.altura)
  }
  function zoomMinimo() {
    return zoomDaCidade() * 0.7
  }

  function inteira(jaLa = false) {
    const z = zoomDaCidade() * 0.98
    if (vendo === 'jogadora') {
      if (jogadora.chegou()) Object.assign(alvo, jogadora.onde(performance.now()), { z: ZOOM_DELA })
    } else Object.assign(alvo, { x: mapa.largura / 2, y: mapa.altura / 2 + BARRA / 2 / z, z })
    if (jaLa) Object.assign(camera, alvo)
    pedir()
  }

  /** Aproxima mantendo o ponto do mapa debaixo do cursor (ou do meio da tela). */
  function zoom(vezes, px = tamanho.L / 2, py = tamanho.A / 2) {
    const z = entre(alvo.z * vezes, zoomMinimo(), ZOOM_MAXIMO)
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
    alvo.x = entre(alvo.x, 0, mapa.largura)
    alvo.y = entre(alvo.y, 0, mapa.altura)
  }

  function noMapa(px, py) {
    return [camera.x + (px - tamanho.L / 2) / camera.z, camera.y + (py - tamanho.A / 2) / camera.z]
  }

  // -------------------------------------------------------------- a cidade mudou

  function trocarCidade(efeito) {
    if (vendo !== 'mestre') return
    previa = null
    pendente = { efeito }
    if (!mostrando) mostrar()
  }

  /** Pede à conta a cena da cidade de agora. Uma por vez: gestos seguidos viram uma troca só. */
  function mostrar() {
    const { efeito } = pendente
    const minha = estadia
    const versao = azulejos.novaVersao()
    pendente = null
    mostrando = true
    conta.mostrar(mesa.estado, { versao, semQuintal: mesa.obra() !== null }, ({ largura, altura, caixas }) => {
      if (minha !== estadia) return
      mostrando = false
      const outroMapa = !naTela || naTela.largura !== largura || naTela.altura !== altura
      const primeira = !naTela
      mapa = { largura, altura }
      naTela = mapa
      if (outroMapa && !primeira) {
        azulejos.limpar(versao)
        inteira(true)
      }
      azulejos.trocarCena(mapa, outroMapa ? null : caixas, semMovimento.matches && efeito ? { ...efeito, dura: 0 } : efeito, versao)
      if (pendente) mostrar()
      pedir()
    })
  }

  function verComo(quem) {
    largarTraco()
    vendo = quem
    naTela = null
    estadia += 1
    pendente = null
    mostrando = false
    azulejos.limpar()
    conta.limpar()
    if (quem === 'jogadora') {
      deOndeSaiu = { ...alvo }
      jogadora.entrar(mesa.estado, (ficha) => {
        Object.assign(alvo, { x: ficha.x, y: ficha.y, z: ZOOM_DELA })
        Object.assign(camera, alvo)
        pedir()
      })
    } else {
      jogadora.irEmbora()
      Object.assign(alvo, deOndeSaiu)
      Object.assign(camera, deOndeSaiu)
      trocarCidade(null)
    }
    arrumarCursor()
    pedir()
  }

  // -------------------------------------------------------------- mouse

  function ouvirOMouse() {
    canvas.addEventListener('pointerdown', aoDescer)
    canvas.addEventListener('pointermove', aoMover)
    canvas.addEventListener('pointerup', aoSubir)
    canvas.addEventListener('pointercancel', () => { arrasto = null; largarTraco() })
    canvas.addEventListener('pointerleave', () => { mouse = null; pedir() })
    canvas.addEventListener('dblclick', aoClicarDuasVezes)
    // Trocou de janela com a tecla no fundo: o `keyup` nunca chega e a ficha andaria sozinha.
    window.addEventListener('blur', () => { espaco = false; jogadora.sair() })
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault()
      const passo = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY
      // A câmera dela não sai da ficha: a roda aproxima no meio, não no cursor.
      if (vendo === 'jogadora') zoom(Math.exp(-passo * PASSO_DA_RODA))
      else zoom(Math.exp(-passo * PASSO_DA_RODA), e.offsetX, e.offsetY)
    }, { passive: false })
  }

  function riscando() {
    return vendo === 'mestre' && DE_RISCAR.includes(mesa.ferramenta)
  }

  function aoDescer(e) {
    if (arrasto) return
    canvas.focus({ preventScroll: true })
    canvas.setPointerCapture(e.pointerId)
    const mover = e.button !== 0 || espaco || !riscando()
    arrasto = { id: e.pointerId, x: e.offsetX, y: e.offsetY, mover, botao: e.button, andou: false }
    if (!mover && !traco) traco = { livre: true, pontos: [noMapa(e.offsetX, e.offsetY)] }
    arrumarCursor()
  }

  function aoMover(e) {
    mouse = { x: e.offsetX, y: e.offsetY }
    if (arrasto && arrasto.id === e.pointerId) {
      if (!arrasto.andou && comprimento(e.offsetX - arrasto.x, e.offsetY - arrasto.y) > TREMOR) {
        arrasto.andou = true
        arrumarCursor()
      }
      if (arrasto.andou && arrasto.mover) {
        camera.x = alvo.x -= (e.offsetX - arrasto.x) / alvo.z
        camera.y = alvo.y -= (e.offsetY - arrasto.y) / alvo.z
        segurar()
        Object.assign(camera, { x: alvo.x, y: alvo.y })
        Object.assign(arrasto, { x: e.offsetX, y: e.offsetY })
      } else if (arrasto.andou && traco && traco.livre) {
        const p = noMapa(e.offsetX, e.offsetY)
        const u = traco.pontos[traco.pontos.length - 1]
        if (comprimento(p[0] - u[0], p[1] - u[1]) > 0.4) {
          traco.pontos.push(p)
          previa = null
        }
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
    const p = noMapa(e.offsetX, e.offsetY)
    if (mover) {
      if (!andou && botao === 0 && !espaco) tocar(p)
      return
    }
    if (traco.livre && andou) terminarTraco()
    else if (traco.livre) {
      traco.livre = false
      previa = null
      aoRiscar(traco)
    } else {
      // O segundo clique do duplo cai no mesmo lugar: não é quina nova.
      const u = traco.pontos[traco.pontos.length - 1]
      if (fechaNoComeco(p)) terminarTraco(true)
      else if (comprimento(p[0] - u[0], p[1] - u[1]) * camera.z > TREMOR) traco.pontos.push(p)
      previa = null
      if (traco) aoRiscar(traco)
    }
    pedir()
  }

  function aoClicarDuasVezes(e) {
    if (traco) {
      terminarTraco()
      return
    }
    if (vendo !== 'mestre' || mesa.ferramenta !== 'mover') return
    const coisa = noPonto(mesa.estado, ...noMapa(e.offsetX, e.offsetY))
    if (coisa && coisa.tipo === 'casa') mesa.abrir(coisa.id, !estaAberta(mesa.estado.casas.find((c) => lugarDaCasa(c).n === coisa.id)))
  }

  function tocar([x, y]) {
    if (vendo === 'jogadora') jogadora.tocar(x, y)
    else if (mesa.ferramenta === 'apagar') {
      const coisa = noPonto(mesa.estado, x, y)
      if (!coisa) mesa.dizer('Não há nada para apagar aqui.')
      // Um bairro inteiro nunca some num clique solto: o botão dele fica no cartão.
      else if (coisa.tipo === 'bairro') mesa.dizer('Clique numa casa, numa rua ou na muralha. Para apagar o bairro inteiro, escolha o bairro com Mover.')
      else mesa.apagar(coisa, { x, y })
    } else mesa.escolher(noPonto(mesa.estado, x, y))
  }

  function fechaNoComeco(p) {
    return (mesa.ferramenta !== 'rua' && traco.pontos.length > 2 && comprimento(p[0] - traco.pontos[0][0], p[1] - traco.pontos[0][1]) * camera.z < 12)
  }

  function terminarTraco(fechar = false) {
    const pontos = fechar ? [...traco.pontos, traco.pontos[0]] : traco.pontos
    const fim = pontos[pontos.length - 1]
    traco = null
    previa = null
    aoRiscar(null)
    // A onda sai de onde ele acabou de soltar.
    const onde = { x: fim[0], y: fim[1] }
    if (mesa.ferramenta === 'bairro') mesa.porBairro(pontos, onde)
    else if (mesa.ferramenta === 'rua') mesa.porRua(pontos, onde)
    else mesa.porMuralha(pontos, onde)
    pedir()
  }

  function largarTraco() {
    if (!traco) return false
    traco = null
    previa = null
    aoRiscar(null)
    pedir()
    return true
  }

  // -------------------------------------------------------------- teclado (só com o mapa em foco)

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
    canvas.style.cursor = mao || (vendo === 'jogadora' ? 'pointer' : riscando() ? 'crosshair' : mesa.ferramenta === 'apagar' ? 'pointer' : 'grab')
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
    const vazia = vendo === 'jogadora' && !jogadora.chegou()
    if (vendo === 'jogadora' && !vazia) {
      const andando = jogadora.quadro(agora)
      const p = jogadora.onde(agora)
      if (andando) Object.assign(alvo, { x: p.x, y: p.y })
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
    // Trocando de vista a tela fica escura: nada da cidade do mestre pode aparecer na dela.
    const { prontos } = vazia ? { prontos: false } : azulejos.desenhar(ctx, vista)
    if (vazia) ctx.fillRect(0, 0, canvas.width, canvas.height)
    else if (vendo === 'jogadora') jogadora.desenhar(ctx, vista, agora)
    else if (!outroMapaNaMesa()) riscos(vista)
    canvas.toggleAttribute('data-pronto', prontos && !mexendo && !azulejos.ondaViva() && !mostrando && !pendente)
    if (mexendo || azulejos.ondaViva()) pedir()
  }

  /** A mesa já tem outra cidade e a tela ainda mostra a de antes: riscar por cima apontaria para o lugar errado. */
  function outroMapaNaMesa() {
    return mapa.largura !== mesa.estado.largura || mapa.altura !== mesa.estado.altura
  }

  // -------------------------------------------------------------- por cima do mapa do mestre

  function riscos({ x, y, escala }) {
    const { dpr } = tamanho
    const caminho = (p, fecha) => {
      ctx.beginPath()
      for (const [a, b] of p) ctx.lineTo((a - x) * escala, (b - y) * escala)
      if (fecha) ctx.closePath()
    }
    Object.assign(ctx, { lineJoin: 'round', lineCap: 'round' })
    /** Risco claro com beira escura: aparece em cima de telha, grama e pedra. */
    const riscar = (cor, grossura) => {
      ctx.strokeStyle = 'rgba(12, 10, 8, 0.65)'
      ctx.lineWidth = (grossura + 2) * dpr
      ctx.stroke()
      ctx.strokeStyle = cor
      ctx.lineWidth = grossura * dpr
      ctx.stroke()
    }
    const contornar = (coisa, cor, grossura = 2) => {
      const lista = { casa: mesa.estado.casas, rua: mesa.estado.ruas, muralha: mesa.estado.muralhas, bairro: mesa.estado.bairros }[coisa.tipo]
      const v = lista.find((c) => (coisa.tipo === 'casa' ? lugarDaCasa(c).n : c.id) === coisa.id)
      if (!v) return
      if (coisa.tipo === 'casa') {
        caminho(cantosDaCasa(v, 0.12), true)
        riscar(cor, grossura)
      } else if (coisa.tipo === 'bairro') {
        caminho(v.contorno, true)
        ctx.setLineDash([9 * dpr, 7 * dpr])
        riscar(cor, grossura)
        ctx.setLineDash([])
      } else {
        const linha = coisa.tipo === 'rua' ? linhaDaRua(v) : v.fechada ? [...v.p, v.p[0]] : v.p
        for (const lado of [1, -1]) {
          caminho(paralela(linha, (lado * v.largura) / 2), false)
          riscar(cor, grossura)
        }
      }
    }
    if (mesa.escolhido) contornar(mesa.escolhido, LATAO)
    if (mouse && !arrasto && !traco && (mesa.ferramenta === 'mover' || mesa.ferramenta === 'apagar')) {
      const coisa = noPonto(mesa.estado, ...noMapa(mouse.x, mouse.y))
      if (coisa && coisa.tipo !== 'bairro') contornar(coisa, mesa.ferramenta === 'apagar' ? BRASA : 'rgba(255, 250, 238, 0.85)', 1.5)
    }
    if (traco) riscarTraco({ caminho, riscar, x, y, escala })
  }

  function riscarTraco({ caminho, riscar, x, y, escala }) {
    const { dpr } = tamanho
    const tipo = mesa.ferramenta
    if (!previa) previa = preverTraco(tipo)
    const { linha, saem } = previa
    // As casas do caminho desbotam: é o que ele vai perder se soltar agora.
    ctx.fillStyle = 'rgba(236, 228, 206, 0.62)'
    for (const c of saem) {
      caminho(cantosDaCasa(c), true)
      ctx.fill()
    }
    if (tipo === 'bairro') {
      caminho(linha, true)
      ctx.fillStyle = 'rgba(243, 186, 102, 0.16)'
      ctx.fill()
      ctx.setLineDash([9 * dpr, 7 * dpr])
      riscar(LATAO, 2)
      ctx.setLineDash([])
    } else {
      const largura = mesa.novo[tipo].largura
      caminho(linha, false)
      ctx.strokeStyle = 'rgba(12, 10, 8, 0.5)'
      ctx.lineWidth = largura * escala + 3 * dpr
      ctx.stroke()
      ctx.strokeStyle = tipo === 'rua' ? TINTA_DO_CHAO[mesa.novo.rua.chao] : '#b9b3a6'
      ctx.lineWidth = largura * escala
      ctx.stroke()
    }
    if (!traco.livre || tipo !== 'rua') {
      const cabeca = traco.pontos[0]
      const fecha = mouse && fechaNoComeco(noMapa(mouse.x, mouse.y))
      for (const p of traco.livre ? [cabeca] : traco.pontos) {
        ctx.beginPath()
        ctx.arc((p[0] - x) * escala, (p[1] - y) * escala, (p === cabeca && fecha ? 8 : 4) * dpr, 0, Math.PI * 2)
        ctx.fillStyle = LATAO
        ctx.fill()
        ctx.strokeStyle = 'rgba(12, 10, 8, 0.8)'
        ctx.lineWidth = 1.5 * dpr
        ctx.stroke()
      }
    }
  }

  /** O traço como vai ficar (a mesma conta do gesto) e as casas no caminho dele. */
  function preverTraco(tipo) {
    const pontos = traco.livre || !mouse ? traco.pontos : [...traco.pontos, noMapa(mouse.x, mouse.y)]
    if (tipo === 'bairro') return { linha: pontos, saem: [] }
    const enxuto = enxugar(pontos, tipo === 'rua' ? 0.6 : 1.5)
    const linha = tipo === 'rua' && enxuto.length > 1 ? curva(enxuto) : enxuto
    const saem = linha.length > 1 && medirLinha(linha).total > 1 ? casasNoCaminho(mesa.estado, linha, mesa.novo[tipo].largura, tipo === 'muralha') : []
    return { linha, saem }
  }
}

/** A linha deslocada para o lado: as duas beiras de uma rua ou de um muro. */
function paralela(linha, d) {
  return linha.map((p, i) => {
    const a = linha[Math.max(0, i - 1)]
    const b = linha[Math.min(linha.length - 1, i + 1)]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    return [p[0] - ((b[1] - a[1]) / l) * d, p[1] + ((b[0] - a[0]) / l) * d]
  })
}
