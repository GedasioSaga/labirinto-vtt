/**
 * O TRÂNSITO NA TELA: os carros por cima dos azulejos. Quem anda no chão some embaixo de copa, viaduto e plataforma (é a
 * mesma máscara do véu da água); quem anda no alto só some embaixo da via que passa por cima dele. À noite, faróis.
 */
import { PX } from '../cena.js'
import { viradaPara } from '../porto.js'

const NO_MAXIMO = 90
/** Carro com menos pixels que isto é só um ponto que treme. */
const MENOR_CARRO = 7
const CARRO = 3
const SOMBRA_DO_CHAO = [0.12, 0.16]
/** Quanto o farol alcança e abre, em quadrados. */
const FAROL = [6.5, 3.6]
/** Até onde, do meio dele, chegam o carro mais comprido (o vagão) e a luz do farol. */
const [ALCANCE_DO_CARRO, ALCANCE_DO_FAROL] = [8, 9]

export function criarCarrosNaTela(telinhas) {
  const camada = document.createElement('canvas').getContext('2d')
  const farol = pintarFarol()
  let aVista = []

  return { desenhar, acender }

  /**
   * Devolve se há algum andando à vista, ou `null` se daqui nem daria para ver um carro. `cobrir` pinta o que está por
   * cima do chão; quem sai do mapa some atrás da beira dele.
   */
  function desenhar(ctx, vista, mapa, carros, cobrir) {
    const { x, y, escala } = vista
    const [L, A] = [ctx.canvas.width, ctx.canvas.height]
    aVista = []
    if (CARRO * escala < MENOR_CARRO) return null
    const folga = 9 * escala
    for (const c of carros) {
      const [px, py] = [(c.x - x) * escala, (c.y - y) * escala]
      if (px > -folga && py > -folga && px < L + folga && py < A + folga && aVista.length < NO_MAXIMO) aVista.push({ ...c, px, py })
    }
    const baixos = aVista.filter((c) => !c.z)
    ctx.save()
    soNoMapa(ctx, vista, mapa)
    if (baixos.length) {
      limpar(L, A)
      for (const c of baixos) por(camada, c, escala)
      recortar(vista, cobrir)
      ctx.drawImage(camada.canvas, 0, 0)
    }
    for (const c of aVista.filter((v) => v.z).sort((a, b) => a.z - b.z)) {
      ctx.save()
      porFora(ctx, c, vista, ALCANCE_DO_CARRO)
      por(ctx, c, escala)
      ctx.restore()
    }
    ctx.restore()
    return aVista.length > 0
  }

  /** Os faróis e as lanternas, somados por cima da noite. */
  function acender(ctx, vista, mapa, cobrir, quanto) {
    if (!aVista.length || quanto <= 0) return
    const { escala } = vista
    limpar(ctx.canvas.width, ctx.canvas.height)
    for (const c of aVista) if (!c.z) luzes(camada, c, escala)
    recortar(vista, cobrir)
    ctx.save()
    soNoMapa(ctx, vista, mapa)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = quanto
    ctx.drawImage(camada.canvas, 0, 0)
    for (const c of aVista) if (c.z && !c.peca.startsWith('vagao')) {
      ctx.save()
      porFora(ctx, c, vista, ALCANCE_DO_FAROL)
      luzes(ctx, c, escala)
      ctx.restore()
    }
    ctx.restore()
  }

  function limpar(L, A) {
    if (camada.canvas.width !== L || camada.canvas.height !== A) Object.assign(camada.canvas, { width: L, height: A })
    camada.globalCompositeOperation = 'source-over'
    camada.clearRect(0, 0, L, A)
  }
  function recortar(vista, cobrir) {
    camada.globalCompositeOperation = 'destination-out'
    cobrir(camada, vista)
  }

  function por(alvo, { peca, giro, px, py }, escala) {
    const virada = viradaPara(peca, giro)
    const t = telinhas(virada.peca)
    const s = escala / PX
    alvo.imageSmoothingQuality = 'medium'
    for (const [img, dx, dy] of [[t.sombra, ...SOMBRA_DO_CHAO], [t.barco, 0, 0]]) {
      alvo.save()
      alvo.translate(px + dx * escala, py + dy * escala)
      alvo.rotate(virada.giro)
      alvo.drawImage(img, t.x * s, t.y * s, img.width * s, img.height * s)
      alvo.restore()
    }
  }

  function luzes(alvo, { giro, px, py }, escala) {
    alvo.save()
    alvo.translate(px, py)
    alvo.rotate(giro)
    alvo.drawImage(farol, 1.2 * escala, (-FAROL[1] / 2) * escala, FAROL[0] * escala, FAROL[1] * escala)
    alvo.fillStyle = 'rgb(255, 70, 52)'
    for (const lado of [-0.5, 0.36]) alvo.fillRect(-1.5 * escala, lado * escala, 0.16 * escala, 0.16 * escala)
    alvo.restore()
  }
}

function soNoMapa(ctx, { x, y, escala }, { largura, altura }) {
  ctx.beginPath()
  ctx.rect(-x * escala, -y * escala, largura * escala, altura * escala)
  ctx.clip()
}

/**
 * Só pinta fora dos pedaços da via que passa por cima. O recorte é do tamanho do carro, e só entra o pedaço que chega nele:
 * um recorte da tela inteira por carro custava dezenas de milissegundos por quadro com o mapa andando.
 */
function porFora(ctx, { tapam, px, py }, { x, y, escala }, alcance) {
  if (!tapam || !tapam.length) return
  const r = alcance * escala
  for (const p of tapam) {
    const [us, vs] = [p.map(([a]) => (a - x) * escala), p.map(([, b]) => (b - y) * escala)]
    if (Math.max(...us) < px - r || Math.min(...us) > px + r || Math.max(...vs) < py - r || Math.min(...vs) > py + r) continue
    ctx.beginPath()
    ctx.rect(px - r, py - r, r * 2, r * 2)
    p.forEach(([a, b], i) => (i ? ctx.lineTo((a - x) * escala, (b - y) * escala) : ctx.moveTo((a - x) * escala, (b - y) * escala)))
    ctx.closePath()
    ctx.clip('evenodd')
  }
}

function pintarFarol() {
  const ctx = Object.assign(document.createElement('canvas'), { width: 96, height: 54 }).getContext('2d')
  for (const y of [21, 33]) {
    const tinta = ctx.createRadialGradient(0, y, 2, 0, y, 92)
    tinta.addColorStop(0, 'rgba(255, 238, 200, 0.62)')
    tinta.addColorStop(0.4, 'rgba(255, 230, 184, 0.22)')
    tinta.addColorStop(1, 'rgba(255, 226, 176, 0)')
    ctx.fillStyle = tinta
    ctx.beginPath()
    ctx.moveTo(0, y - 2)
    ctx.lineTo(96, y - 19)
    ctx.lineTo(96, y + 19)
    ctx.lineTo(0, y + 2)
    ctx.fill()
  }
  return ctx.canvas
}
