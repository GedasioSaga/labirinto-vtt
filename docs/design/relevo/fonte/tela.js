/**
 * A TELA: a câmera nos três jeitos de ver, os gestos do mestre em cima do mapa e a ordem do que se pinta: azulejos, o
 * que se mexe, fichas, pontes, fichas de cima da ponte, o véu (na jogadora) ou os riscos (no mestre).
 *
 * A câmera anda na medida da TELA (`vistas.js`): x, y é o ponto que fica no meio e z é quantos pixels tem um quadrado.
 */
import { comprimento, entre } from './contas.js'
import { PX, cenaDoMestre, mudancas } from './cena.js'
import { RAIO_DA_MONTANHA, alturaDaFicha, ladoDeCima, malhaDe, noPonto, quadradoDaPonte } from './relevo.js'
import { CRESCE, SUBIDA, doMapa, doPlano, lugarTocado, paraTela, ponteNaTela, tapado } from './vistas.js'
import { criarRiscos, quedaDaFicha } from './riscos.js'
import { PASSO_DO_VIVO, criarVivos } from './vivos.js'

const ZOOM_MAXIMO = PX * 2
/** A distância de onde a jogadora olha a ficha dela. */
const ZOOM_DELA = 28
const PASSO_DA_RODA = 0.0016
/** Quanto o dedo pode tremer e ainda ser um clique, em pixels. */
const TREMOR = 4
/** Altura que a barra das ferramentas cobre embaixo: o mapa inteiro cabe acima dela. */
const BARRA = 66
/** Ferramentas que riscam: arrastar com elas não anda no mapa. */
const DE_RISCAR = ['montanha', 'altura', 'penhasco', 'passagem', 'agua', 'material']

/** O que a barra de cima diz enquanto ele puxa. */
const AJUDA = {
  montanha: 'Puxe para o tamanho e solte. Esc desiste.',
  penhasco: 'Solte para erguer. F troca o lado alto, Esc desiste.',
  rio: 'Puxe pelos andares: ele corre do alto para o baixo e cai em cachoeira. Esc desiste.',
  lago: 'Pinte dentro de um andar só. Esc desiste.',
}

export function criarTela({ canvas, mesa, azulejos, jogadora, aoRiscar, aoQueda }) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)')
  const riscos = criarRiscos({ mesa })
  const vivos = criarVivos()
  const camera = { x: 0, y: 0, z: 6 }
  const alvo = { x: 0, y: 0, z: 6 }
  let tamanho = { L: 1, A: 1, dpr: 1 }
  let pedido = 0
  let ultimo = 0
  let relogioDoVivo = 0
  let vendo = 'mestre'
  let jeito = mesa.olhar.vista
  /** A altura que a névoa toma como perto, no jeito em andares: anda macia de um andar para o outro. */
  let foco = 0
  let deOndeSaiu = null
  let cena = null
  let mouse = null
  let arrasto = null
  /** O gesto em andamento, no formato de `riscos.traco`. */
  let traco = null
  /** O chão de quando o gesto começou: o relevo que sobe debaixo do pincel não pode puxar o próprio pincel. */
  let chaoDoGesto = null
  let espaco = false
  let inverte = false
  let quedaDita = null
  let medida = { cena: null, passa: 0 }

  new ResizeObserver(medir).observe(canvas)
  medir()
  ouvirOMouse()

  return { pedir, trocarRelevo, trocarJeito, novoMapa, verComo, inteira, zoom, tecla, soltarTecla, largarTraco, deslocar, virar }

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

  /** Quanto a montanha mais alta passa por cima do mapa na vista inclinada. */
  function sobra() {
    if (jeito !== 'inclinada' || vendo !== 'mestre' || !cena) return 0
    if (medida.cena !== cena) {
      let topo = 0
      for (let q = 0; q < cena.Z.length; q += 1) topo = Math.min(topo, Math.floor(q / cena.L) / 2 - cena.Z[q] * SUBIDA)
      medida = { cena, passa: -topo }
    }
    return medida.passa
  }
  function zoomDoMapa() {
    return Math.min(tamanho.L / mesa.estado.largura, Math.max(1, tamanho.A - BARRA) / (mesa.estado.altura + sobra()))
  }

  function inteira(jaLa = false) {
    if (vendo === 'jogadora') seguirAFicha(performance.now(), ZOOM_DELA)
    else {
      const z = zoomDoMapa() * 0.98
      Object.assign(alvo, { x: mesa.estado.largura / 2, y: (mesa.estado.altura - sobra()) / 2 + BARRA / 2 / z, z })
    }
    if (jaLa) Object.assign(camera, alvo)
    pedir()
  }

  function seguirAFicha(agora, z = alvo.z) {
    const p = jogadora.onde(agora)
    const [x, y] = paraTela({ vista: jeito, cx: p.x, cy: p.y }, p.x, p.y, p.z)
    Object.assign(alvo, { x, y, z })
  }

  /** Aproxima mantendo o ponto debaixo do cursor (ou do meio da tela). */
  function zoom(vezes, px = tamanho.L / 2, py = tamanho.A / 2) {
    const z = entre(alvo.z * vezes, zoomDoMapa() * 0.7, ZOOM_MAXIMO)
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
    alvo.y = entre(alvo.y, -sobra(), mesa.estado.altura)
  }

  /** Com a paralaxe, os andares abrem a partir de onde se olha; sem ela, a partir do meio do mapa. */
  function projecao() {
    const daCamera = mesa.olhar.paralaxe
    return { vista: jeito, cx: daCamera ? camera.x : mesa.estado.largura / 2, cy: daCamera ? camera.y : mesa.estado.altura / 2 }
  }

  function chaoDaCena(x, y) {
    if (!cena) return 0
    return cena.Z[entre(Math.floor(y * 2), 0, cena.A - 1) * cena.L + entre(Math.floor(x * 2), 0, cena.L - 1)]
  }

  function naCamera(px, py) {
    return [camera.x + (px - tamanho.L / 2) / camera.z, camera.y + (py - tamanho.A / 2) / camera.z]
  }
  function noMapa(px, py) {
    return doMapa(projecao(), ...naCamera(px, py), chaoDoGesto || chaoDaCena)
  }

  /** O que está debaixo do mouse: ficha e ponte ficam no alto delas, o resto fica no chão. */
  function mira(px, py) {
    const M = malhaDe(mesa.estado)
    const [sx, sy] = naCamera(px, py)
    const proj = projecao()
    const [x, y] = doMapa(proj, sx, sy, chaoDaCena)
    const ficha = mesa.estado.fichas.find((f) => {
      const [a, b] = paraTela(proj, f.x, f.y, alturaDaFicha(M, f))
      return comprimento(a - sx, b - sy) < 0.6
    })
    const achada = ponteNaTela(proj, sx, sy, M.pontes)
    const ponte = achada && achada.ponte
    const naPonte = achada && [achada.x, achada.y]
    const coisa = ficha ? { tipo: 'ficha', id: ficha.id } : ponte ? { tipo: 'ponte', id: ponte.id } : noPonto(mesa.estado, x, y, { pinceis: mesa.ferramenta === 'apagar' })
    return { x, y, coisa, ponte, naPonte }
  }

  /** Há uma ponte entre o olho e esta ficha? */
  function embaixoDaPonte(proj, f) {
    return ponteNaTela(proj, ...paraTela(proj, f.x, f.y, f.z), cena.pontes) !== null
  }

  // -------------------------------------------------------------- o relevo mudou

  function trocarRelevo(efeito) {
    if (vendo !== 'mestre') return
    const antes = cena
    cena = cenaDoMestre(mesa.estado)
    const outroMapa = !antes || antes.largura !== cena.largura || antes.altura !== cena.altura
    if (antes && outroMapa) azulejos.limpar()
    const caixas = outroMapa ? null : mudancas(antes, cena)
    vivos.trocarCena(cena, chaoDaCena)
    if (antes && outroMapa) inteira(true)
    if (caixas && !caixas.length) return
    azulejos.trocarCena(cena, caixas, efeito && !semMovimento.matches ? { ...noLugar(efeito), dura: efeito.dura } : null)
  }

  function noLugar({ x, y }) {
    const [a, b] = paraTela(projecao(), x, y, chaoDaCena(x, y))
    return { x: a, y: b }
  }

  function novoMapa() {
    largarTraco()
    trocarRelevo(null)
    inteira(true)
  }

  /** Outro jeito de ver, com o mesmo lugar no meio da tela e o mesmo zoom. */
  function trocarJeito() {
    if (jeito === mesa.olhar.vista) {
      pedir()
      return
    }
    const [x, y] = doMapa(projecao(), camera.x, camera.y, chaoDaCena)
    jeito = mesa.olhar.vista
    if (vendo === 'jogadora') seguirAFicha(performance.now())
    else {
      const proj = projecao()
      // Com a paralaxe o centro é o próprio ponto; a conta vale para os três jeitos.
      const [a, b] = paraTela(mesa.olhar.paralaxe ? { ...proj, cx: x, cy: y } : proj, x, y, chaoDaCena(x, y))
      Object.assign(alvo, { x: a, y: b })
    }
    Object.assign(camera, alvo)
    azulejos.trocarVista(jeito)
  }

  function verComo(quem) {
    largarTraco()
    cena = null
    azulejos.limpar()
    if (quem === 'jogadora') {
      vendo = quem
      deOndeSaiu = { ...alvo, jeito }
      jogadora.entrar(mesa.estado)
      cena = jogadora.cena()
      // A água e o fogo também: até o primeiro passo dela eles seriam os do mestre.
      vivos.trocarCena(cena, chaoDaCena)
      seguirAFicha(performance.now(), ZOOM_DELA)
      Object.assign(camera, alvo)
    } else {
      const andou = jogadora.sair()
      vendo = 'mestre'
      const { jeito: antes, ...onde } = deOndeSaiu
      Object.assign(alvo, onde)
      Object.assign(camera, onde)
      trocarRelevo(null)
      if (antes !== jeito) inteira(true)
      if (andou) mesa.guardarFicha(andou)
    }
    foco = focoDeAgora()
    arrumarCursor()
    pedir()
  }

  function focoDeAgora() {
    return vendo === 'jogadora' ? jogadora.altura() : chaoDaCena(...doMapa(projecao(), camera.x, camera.y, chaoDaCena))
  }

  // -------------------------------------------------------------- mouse

  function ouvirOMouse() {
    canvas.addEventListener('pointerdown', aoDescer)
    canvas.addEventListener('pointermove', aoMover)
    canvas.addEventListener('pointerup', aoSubir)
    canvas.addEventListener('pointercancel', () => { arrasto = null; largarTraco() })
    canvas.addEventListener('pointerleave', () => { mouse = null; pedir() })
    // Trocou de janela com a tecla no fundo: o `keyup` nunca chega e a ficha andaria sozinha.
    window.addEventListener('blur', () => { espaco = false; inverte = false; if (vendo === 'jogadora') jogadora.parar() })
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
    inverte = e.altKey
    const mover = e.button !== 0 || espaco || !riscando()
    arrasto = { id: e.pointerId, x: e.offsetX, y: e.offsetY, mover, botao: e.button, andou: false, leva: null }
    if (mover && e.button === 0 && !espaco && vendo === 'mestre' && mesa.ferramenta === 'mover') {
      const { coisa } = mira(e.offsetX, e.offsetY)
      if (coisa && (coisa.tipo === 'ficha' || coisa.tipo === 'peca')) arrasto.leva = coisa
    }
    if (!mover) comecarTraco(e.offsetX, e.offsetY)
    arrumarCursor()
    pedir()
  }

  function comecarTraco(px, py) {
    const antes = cena
    // Uma cópia do chão de agora: a cena troca durante a pincelada, este não.
    chaoDoGesto = (x, y) => antes.Z[entre(Math.floor(y * 2), 0, antes.A - 1) * antes.L + entre(Math.floor(x * 2), 0, antes.L - 1)]
    const [x, y] = noMapa(px, py)
    const f = mesa.ferramenta
    if (f === 'montanha') traco = { tipo: f, x, y, raio: mesa.novo.montanha.raio, semente: mesa.semente(), z: chaoDoGesto(x, y) }
    else if (f === 'passagem') traco = { tipo: f, a: [x, y], b: [x, y] }
    else traco = { tipo: f === 'agua' ? mesa.novo.agua.tipo : f, pontos: [[x, y]], lado: 1, virado: false }
    pincelar()
    dizerOTraco()
  }

  /** O pincel mostra o relevo de verdade enquanto anda; os outros gestos só valem ao soltar. */
  function pincelar() {
    if (traco.tipo === 'altura') mesa.pincelar([...traco.pontos], inverte)
    if (traco.tipo === 'material') mesa.tingir([...traco.pontos])
  }

  function aoMover(e) {
    mouse = { x: e.offsetX, y: e.offsetY }
    if (!traco) inverte = e.altKey
    if (arrasto && arrasto.id === e.pointerId) {
      if (!arrasto.andou && comprimento(e.offsetX - arrasto.x, e.offsetY - arrasto.y) > TREMOR) {
        arrasto.andou = true
        arrumarCursor()
      }
      if (arrasto.andou && arrasto.mover && !arrasto.leva && vendo === 'mestre') {
        alvo.x -= (e.offsetX - arrasto.x) / alvo.z
        alvo.y -= (e.offsetY - arrasto.y) / alvo.z
        segurar()
        Object.assign(camera, { x: alvo.x, y: alvo.y })
        Object.assign(arrasto, { x: e.offsetX, y: e.offsetY })
      } else if (arrasto.leva) arrasto.embaixo = e.shiftKey
      else if (arrasto.andou && traco) puxarTraco(e.offsetX, e.offsetY)
    }
    pedir()
  }

  function puxarTraco(px, py) {
    if (traco.tipo === 'montanha') {
      const [x, y] = doPlano(projecao(), ...naCamera(px, py), traco.z)
      traco.raio = entre(comprimento(x - traco.x, y - traco.y), ...RAIO_DA_MONTANHA)
      return
    }
    const p = noMapa(px, py)
    if (traco.tipo === 'passagem') traco.b = p
    else {
      const u = traco.pontos[traco.pontos.length - 1]
      if (comprimento(p[0] - u[0], p[1] - u[1]) < 0.4) return
      traco.pontos.push(p)
      traco.lado = ladoDeCima(traco.pontos) * (traco.virado ? -1 : 1)
      pincelar()
    }
  }

  function aoSubir(e) {
    if (!arrasto || arrasto.id !== e.pointerId) return
    const { mover, andou, botao, leva } = arrasto
    arrasto = null
    arrumarCursor()
    if (leva && andou) {
      const { x, y, ponte, naPonte } = mira(e.offsetX, e.offsetY)
      const emCima = ponte && leva.tipo === 'ficha' && !e.shiftKey
      mesa.levar({ ...leva, naPonte: emCima }, ...(emCima ? quadradoDaPonte(ponte, ...naPonte) : [x, y]))
    } else if (mover) {
      if (!andou && botao === 0 && !espaco) tocar(e.offsetX, e.offsetY)
    } else if (traco) terminarTraco(andou)
    pedir()
  }

  function tocar(px, py) {
    if (vendo === 'jogadora') {
      const [x, y] = noMapa(px, py)
      const lugares = [lugarTocado(projecao(), ...naCamera(px, py), cena.pontes, chaoDaCena)]
      // Vista de cima, a ponte e o chão embaixo dela são o mesmo ponto: se não dá para subir nela, ela passa por baixo.
      if (jeito !== 'inclinada' && lugares[0].piso !== null) lugares.push({ x, y, piso: null })
      jogadora.tocar(lugares)
      return
    }
    const { x, y, coisa } = mira(px, py)
    if (mesa.ferramenta !== 'apagar') mesa.escolher(coisa)
    else if (coisa) mesa.apagar(coisa, { x, y })
    else mesa.dizer('Não há nada para apagar aqui.')
  }

  function terminarTraco(andou) {
    const t = traco
    soltarTraco()
    if (t.tipo === 'montanha') mesa.porMontanha(t.x, t.y, t.raio, t.semente, { x: t.x, y: t.y })
    else if (t.tipo === 'altura' || t.tipo === 'material') mesa.fecharEnsaio()
    else if (t.tipo === 'passagem') mesa.porPassagem(t.a, t.b, { x: (t.a[0] + t.b[0]) / 2, y: (t.a[1] + t.b[1]) / 2 })
    else {
      // A onda sai de onde ele acabou de soltar.
      const [x, y] = t.pontos[t.pontos.length - 1]
      if (t.tipo === 'penhasco') mesa.porPenhasco(t.pontos, { x, y }, andou ? t.lado : null)
      else mesa.porAgua(t.pontos, { x, y })
    }
  }

  function soltarTraco() {
    traco = null
    chaoDoGesto = null
    aoRiscar(null)
    pedir()
  }

  /** Esc no meio do gesto: nada muda. */
  function largarTraco() {
    if (arrasto && arrasto.leva) {
      arrasto = null
      arrumarCursor()
      pedir()
      return true
    }
    if (!traco) return false
    arrasto = null
    soltarTraco()
    mesa.desistir()
    return true
  }

  function dizerOTraco(recusa = null) {
    aoRiscar(recusa || AJUDA[traco.tipo] || 'Solte para valer. Esc desiste.', recusa ? 'ruim' : '')
  }

  /** F: vira o penhasco que está sendo puxado ou o escolhido. */
  function virar() {
    if (traco && traco.tipo === 'penhasco') {
      traco.virado = !traco.virado
      traco.lado *= -1
      pedir()
    } else if (mesa.escolhido && mesa.escolhido.tipo === 'penhasco') mesa.virar(mesa.escolhido.id)
  }

  // -------------------------------------------------------------- teclado (só com o mapa em foco)

  function tecla(e) {
    if (e.key === ' ') {
      espaco = true
      arrumarCursor()
      return true
    }
    if (e.key === 'Alt' && !traco) {
      inverte = true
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
    if (e.key === 'Alt' && !traco) {
      inverte = false
      pedir()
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
    if (vendo === 'jogadora') {
      mexendo = jogadora.quadro(agora, dt)
      if (jogadora.cena() !== cena) {
        cena = jogadora.cena()
        vivos.trocarCena(cena, chaoDaCena)
      }
      seguirAFicha(agora)
    }
    mexendo = moverACamera(dt) || mexendo
    if (!cena) return
    const { L, A, dpr } = tamanho
    const escala = camera.z * dpr
    const janela = { x: camera.x - (L * dpr) / 2 / escala, y: camera.y - (A * dpr) / 2 / escala, escala }
    const proj = projecao()
    const v = {
      proj, escala, dpr, chao: chaoDaCena,
      naTela: (x, y, z) => {
        const [a, b] = paraTela(proj, x, y, z)
        return [(a - janela.x) * escala, (b - janela.y) * escala]
      },
      cresce: (z) => (jeito === 'andares' ? 1 + CRESCE * z : 1),
      tapado: (x, y, z) => tapado(proj, x, y, z, chaoDaCena),
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = '#0c0c0e'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    const { nivel, prontos } = azulejos.desenhar(ctx, janela, { ...proj, foco })
    const passo = Math.floor(agora / PASSO_DO_VIVO) * PASSO_DO_VIVO
    const vivo = vivos.desenhar(ctx, v, semMovimento.matches ? 0.35 : passo / 1000)
    const todas = vendo === 'jogadora' ? jogadora.fichas(agora) : fichasDoMestre()
    riscos.fichas(ctx, v, todas.filter((f) => !f.naPonte))
    const pontes = azulejos.pontes(ctx, janela, proj, nivel)
    for (const f of todas) if (!f.naPonte && embaixoDaPonte(proj, f)) riscos.anel(ctx, v, f)
    riscos.fichas(ctx, v, todas.filter((f) => f.naPonte))
    if (vendo === 'jogadora') porCimaDela(v, janela, todas)
    else porCimaDoMestre(v, todas)
    canvas.toggleAttribute('data-pronto', prontos && pontes && !mexendo && !azulejos.ondaViva())
    if (mexendo || azulejos.ondaViva()) pedir()
    else if (vivo && !semMovimento.matches) {
      relogioDoVivo ||= setTimeout(() => {
        relogioDoVivo = 0
        pedir()
      }, PASSO_DO_VIVO)
    }
  }

  /** A câmera persegue o alvo: a roda de várias voltas seguidas vira um movimento só. */
  function moverACamera(dt) {
    let mexendo = false
    const k = semMovimento.matches ? 1 : 1 - Math.exp(-dt / 48)
    for (const eixo of ['x', 'y', 'z']) {
      const falta = alvo[eixo] - camera[eixo]
      if (Math.abs(falta) * (eixo === 'z' ? 200 / camera.z : camera.z) < 0.3) camera[eixo] = alvo[eixo]
      else {
        camera[eixo] += falta * k
        mexendo = true
      }
    }
    if (jeito === 'andares' && cena) {
      const falta = focoDeAgora() - foco
      if (Math.abs(falta) < 0.05) foco += falta
      else {
        foco += falta * (semMovimento.matches ? 1 : 1 - Math.exp(-dt / 160))
        mexendo = true
      }
    }
    return mexendo
  }

  function fichasDoMestre() {
    const M = malhaDe(mesa.estado)
    const naMao = arrasto && arrasto.andou && arrasto.leva && arrasto.leva.tipo === 'ficha' && mouse ? arrasto.leva.id : null
    return mesa.estado.fichas.map((f) => {
      if (f.id !== naMao) return { ...f, z: alturaDaFicha(M, f), naPonte: f.camada !== 'chao' }
      const { x, y, ponte, naPonte } = mira(mouse.x, mouse.y)
      const emCima = ponte && !arrasto.embaixo
      const [a, b] = emCima ? naPonte : [x, y]
      const g = { ...f, x: a, y: b, camada: emCima ? ponte.id : 'chao', naPonte: true, naMao: true }
      return { ...g, z: alturaDaFicha(M, g) }
    })
  }

  function porCimaDoMestre(v, todas) {
    if (mesa.olhar.numeros) riscos.alturas(ctx, v)
    riscos.escolhido(ctx, v)
    const naMao = todas.find((f) => f.naMao)
    if (naMao) placaDaQueda(v, naMao, quedaDaFicha(mesa.estado, naMao))
    if (traco) {
      const recusa = riscos.traco(ctx, v, traco)
      if (traco.tipo === 'passagem' && traco.recusa !== recusa) {
        traco.recusa = recusa
        dizerOTraco(arrasto && arrasto.andou ? recusa : null)
      }
    } else if (mouse && !arrasto) {
      const m = mira(mouse.x, mouse.y)
      if (riscando()) riscos.pincel(ctx, v, [m.x, m.y], { inverte })
      else if (m.coisa) riscos.passando(ctx, v, m.coisa)
    }
  }

  function placaDaQueda(v, f, texto) {
    if (!texto) return
    const [px, py] = v.naTela(f.x, f.y, f.z)
    riscos.rotulo(ctx, v, [px, py - Math.max(26 * v.dpr, 1.35 * v.escala)], texto, '#f3ba66')
  }

  function porCimaDela(v, janela, todas) {
    jogadora.veuPorCima(ctx, janela, v)
    const texto = jogadora.aviso()
    placaDaQueda(v, todas[todas.length - 1], texto)
    if (texto !== quedaDita) {
      quedaDita = texto
      aoQueda(texto || '')
    }
  }
}
