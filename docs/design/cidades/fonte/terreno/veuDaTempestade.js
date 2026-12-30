/**
 * A TEMPESTADE DE FERRO: uma cortina escura de areia que atravessa o mapa devagar, com faíscas nas pontas dos espinhos e
 * raios curtos de um para o outro. Vai por cima dos azulejos, num canvas pequeno que a tela estica: o mapa não se repinta.
 * Nunca há clarão de tela inteira, e são no máximo dois raios por segundo.
 */
import { paisagemNaTela } from '../azulejos.js'
import { entre, mistura, ruido, sorte } from '../contas.js'

/** Quantos pixels da tela cabem num do canvas da cortina. */
const GROSSO = 4
/** Lado do ladrilho de poeira, em pixels e em quadrados do mapa. */
const [LADO, NO_MAPA] = [256, 74]
/** Quadrados por segundo, da mais lenta à mais rápida. */
const ANDA = [3, 20]
const POEIRA = [22, 20, 26]
/** A luz do sol atravessa a beira da cortina cor de ferrugem. */
const NA_BEIRA = [128, 72, 46]
const [CADA_RAIO, DURA_O_RAIO] = [0.55, 0.2]
const MAIS_LONGO = 20
/** Segundos para a tempestade chegar quando ele a liga, e para sumir quando desliga. */
const [CHEGA_EM, SOME_EM] = [0.7, 0.35]

const mil = (v, periodo) => ((v % periodo) + periodo) % periodo
const tela = (L, A) => Object.assign(document.createElement('canvas'), { width: L, height: A })

/** Poeira que se repete sem emenda: o ruído da página tem período de 256, e cada oitava cabe um número inteiro de vezes nele. */
function ladrilho() {
  const c = tela(LADO, LADO)
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(LADO, LADO)
  const volta = (x, y, n) => {
    // Quatro cantos misturados: o fim do ladrilho encontra o começo.
    const [u, v] = [x / LADO, y / LADO]
    const em = (a, b) => ruido(a * n, b * n * 2.4)
    return mistura(mistura(em(u, v), em(u - 1, v), u), mistura(em(u, v - 1), em(u - 1, v - 1), u), v)
  }
  for (let y = 0; y < LADO; y += 1) for (let x = 0; x < LADO; x += 1) {
    const v = volta(x, y, 4) * 1.5 + volta(x + 31, y, 9) * 0.9 + volta(x, y + 57, 22) * 0.45
    img.data[(y * LADO + x) * 4 + 3] = entre((v + 0.42) * 255, 0, 255)
  }
  ctx.putImageData(img, 0, 0)
  return c
}

/** Um rolo de poeira: redondo, macio e comido por dentro. */
function rolo([r, g, b], n) {
  const c = tela(128, 128)
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(128, 128)
  for (let y = 0; y < 128; y += 1) for (let x = 0; x < 128; x += 1) {
    const d = Math.hypot(x - 64, y - 64) / 64
    const a = entre((1 - d) * 1.7, 0, 1) * entre(0.75 + ruido(x * 0.05 + n * 17, y * 0.05) * 1.3 + ruido(x * 0.14, y * 0.14 + n * 9) * 0.6, 0, 1)
    img.data.set([r, g, b, a * a * 255], (y * 128 + x) * 4)
  }
  ctx.putImageData(img, 0, 0)
  return c
}

export function criarVeuDaTempestade() {
  let tempo = null
  let ligada = false
  /** De 0 a 1: quanto dela já se vê. */
  let presente = 0
  /** Quanto a frente andou, em quadrados. Somado quadro a quadro: mexer na velocidade não a faz saltar. */
  let andou = 0
  let ultimo = null
  let onde = null
  let pronto = null
  let cortina = null
  return { trocar, viva: () => tempo !== null, desenhar, faiscar }

  /** `nova`: `{ forca, velocidade, faiscas, vento, pontas }`, ou `null` sem tempestade. `naHora`: trocou o mapa, nada dela fica na tela. */
  function trocar(nova, naHora = false) {
    ligada = Boolean(nova)
    if (nova) {
      if (!tempo) [presente, andou, ultimo] = [0, 0, null]
      tempo = nova
    } else if (naHora) tempo = null
  }

  /** Onde a frente está agora, medida no rumo do vento. */
  function ondeEsta({ largura, altura, borda = 0 }) {
    const volta = (tempo.vento * Math.PI) / 4
    const [co, si] = [Math.cos(volta), Math.sin(volta)]
    const cantos = [[-borda, -borda], [largura + borda, -borda], [-borda, altura + borda], [largura + borda, altura + borda]].map(([x, y]) => x * co + y * si)
    const [w0, w1] = [Math.min(...cantos), Math.max(...cantos)]
    const faixa = (w1 - w0) * 0.62
    // Quem liga a tempestade já a vê chegando: ela começa com a frente no meio do mapa.
    return { co, si, faixa, frente: w0 - 40 + mil(andou + (w1 - w0) * 0.55, w1 - w0 + faixa + 80) }
  }

  /** Quanto de poeira há num ponto (0 a 1). */
  function densa({ co, si, faixa, frente }, x, y) {
    const d = frente - (x * co + y * si)
    return entre(d / 26, 0, 1) * entre((faixa - d) / 50, 0, 1)
  }

  /** A cortina, por baixo da noite: escurece junto com o mapa. Parada, ela aparece e some sem se mexer. */
  function desenhar(ctx, { x, y, escala }, mapa, agora, parada) {
    const dt = ultimo === null ? 0 : entre(agora - ultimo, 0, 0.1)
    ultimo = agora
    presente = parada ? Number(ligada) : entre(presente + (ligada ? dt / CHEGA_EM : -dt / SOME_EM), 0, 1)
    if (!ligada && presente === 0) {
      tempo = null
      return
    }
    const t = parada ? 0 : agora
    if (!parada) andou += mistura(...ANDA, tempo.velocidade) * dt
    pronto ||= { poeira: ladrilho(), escuros: [0, 1, 2].map((n) => rolo(POEIRA, n)), claros: [3, 4].map((n) => rolo(NA_BEIRA, n)) }
    const { width, height } = ctx.canvas
    const [L, A] = [Math.ceil(width / GROSSO), Math.ceil(height / GROSSO)]
    if (!cortina || cortina.width !== L || cortina.height !== A) cortina = tela(L, A)
    const c = cortina.getContext('2d')
    onde = ondeEsta(mapa)
    const { co, si, faixa, frente } = onde
    const e = escala / GROSSO
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
    c.clearRect(0, 0, L, A)
    // Do mapa para cá, já girado: `u` corre com o vento, `v` atravessa.
    c.setTransform(co * e, si * e, -si * e, co * e, -x * e, -y * e)
    const raio = Math.hypot(mapa.largura, mapa.altura) + (mapa.borda || 0) * 2
    const corpo = c.createLinearGradient(frente - faixa, 0, frente, 0)
    const tinta = (a) => `rgba(${POEIRA},${a})`
    for (const [p, a] of [[0, 0], [0.22, 0.5], [0.6, 0.78], [0.9, 0.9], [0.97, 0.7], [1, 0]]) corpo.addColorStop(p, tinta(a))
    c.fillStyle = corpo
    c.fillRect(frente - faixa, -raio, faixa, raio * 2)
    // A poeira se abre em rasgos que correm mais que a frente.
    c.globalCompositeOperation = 'destination-out'
    for (const [k, corre, a] of [[1, 1.5, 0.62], [2.3, 0.8, 0.5]]) {
      const p = c.createPattern(pronto.poeira, 'repeat')
      const passo = (NO_MAPA * k) / LADO
      p.setTransform(new DOMMatrix([passo * 1.9, 0, 0, passo, mil(frente * corre, NO_MAPA * k * 1.9), 0]))
      // Tempestade forte tem menos rasgo: a cortina fecha.
      c.globalAlpha = a * mistura(1.1, 0.6, tempo.forca)
      c.fillStyle = p
      c.fillRect(frente - faixa, -raio, faixa, raio * 2)
    }
    // A frente: rolos de poeira que giram devagar, os de ferrugem adiante dos escuros.
    c.globalCompositeOperation = 'source-over'
    const [v0, v1] = [-raio, raio]
    const rolar = (folhas, cada, adiante, tamanho, a) => {
      for (let v = v0, k = 0; v < v1; v += cada, k += 1) {
        const h = (n) => sorte(731, k, folhas.length, n)
        const [r, lugar] = [mistura(...tamanho, h(1)), v + h(2) * cada]
        const u = frente + adiante + (h(3) - 0.5) * 22 + Math.sin(t * (0.12 + h(4) * 0.12) + h(5) * 6.3) * 5
        // Só o que aparece na tela.
        const [px, py] = [(u * co - lugar * si - x) * e, (u * si + lugar * co - y) * e]
        if (px < -r * e || py < -r * e || px > L + r * e || py > A + r * e) continue
        c.save()
        c.translate(u, lugar)
        c.rotate(h(6) * 6.3 + t * (h(7) - 0.5) * 0.12)
        c.globalAlpha = a
        c.drawImage(folhas[k % folhas.length], -r, -r, r * 2, r * 2)
        c.restore()
      }
    }
    rolar(pronto.claros, 17, -5, [16, 30], 0.55)
    rolar(pronto.escuros, 11, -19, [18, 34], 0.8)
    ctx.save()
    recortar(ctx, { x, y, escala }, mapa)
    ctx.globalAlpha = mistura(0.4, 1, tempo.forca) * presente * (2 - presente)
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(cortina, 0, 0, L * GROSSO, A * GROSSO)
    ctx.restore()
  }

  /** As faíscas e os raios, por cima da noite. */
  function faiscar(ctx, vista, mapa, t) {
    const { faiscas, pontas } = tempo
    if (!ligada || faiscas <= 0 || !pontas.length) return
    const { x, y, escala } = vista
    const [x1, y1] = [x + ctx.canvas.width / escala, y + ctx.canvas.height / escala]
    const aVista = pontas.filter(([a, b]) => a > x && b > y && a < x1 && b < y1 && densa(onde, a, b) > 0.35)
    if (!aVista.length) return
    ctx.save()
    recortar(ctx, vista, mapa)
    ctx.globalCompositeOperation = 'lighter'
    const grosso = entre(escala / 9, 0.7, 2.6)
    // Cada ponta tem a sua hora de estalar.
    const salta = Math.max(1, Math.floor(aVista.length / 160))
    for (let i = 0; i < aVista.length; i += salta) {
      const [a, b] = aVista[i]
      const vez = t * 2.2 + sorte(741, Math.round(a * 8), Math.round(b * 8)) * 9
      const k = Math.floor(vez)
      if (sorte(742, Math.round(a * 8), Math.round(b * 8), k) > faiscas * 0.3) continue
      const f = Math.sin((vez - k) * Math.PI)
      brilho(ctx, (a - x) * escala, (b - y) * escala, (2 + 3 * f) * grosso, 0.75 * f)
    }
    // Quanto mais deserto na tela, mais raios caem ao mesmo tempo, cada um na sua hora.
    const juntos = 1 + Math.min(3, Math.floor(aVista.length / 90))
    for (let r = 0; r < juntos; r += 1) {
      const vez = t / CADA_RAIO + r / juntos
      const k = Math.floor(vez) * 4 + r
      const idade = ((vez % 1) * CADA_RAIO) / DURA_O_RAIO
      if (idade < 1 && sorte(751, k) < faiscas * 1.3) raio(ctx, vista, aVista, k, idade, grosso)
    }
    ctx.restore()
  }

  function raio(ctx, { x, y, escala }, pontas, k, idade, grosso) {
    const [ax, ay] = pontas[Math.floor(sorte(752, k) * pontas.length)]
    // Até a vizinha mais perto o raio era um risquinho: ele procura a ponta que está à distância sorteada.
    const quero = mistura(6, MAIS_LONGO, sorte(753, k))
    let outra = null
    let longe = 0
    for (const p of pontas) {
      const d = Math.hypot(p[0] - ax, p[1] - ay)
      if (d > 2.5 && d < MAIS_LONGO && (!outra || Math.abs(d - quero) < Math.abs(longe - quero))) [longe, outra] = [d, p]
    }
    if (!outra) return
    const [bx, by] = outra
    // Dois desenhos por raio: ele treme uma vez antes de sumir.
    const vez = idade < 0.45 ? 0 : 1
    const n = 7
    const pontos = Array.from({ length: n + 1 }, (_, i) => {
      const s = i / n
      const torto = Math.sin(s * Math.PI) * longe * 0.2
      return [(ax + (bx - ax) * s + (sorte(754, k, vez, i) - 0.5) * 2 * torto - x) * escala, (ay + (by - ay) * s + (sorte(755, k, vez, i) - 0.5) * 2 * torto - y) * escala]
    })
    const forca = 1 - idade * idade
    Object.assign(ctx, { lineJoin: 'round', lineCap: 'round' })
    for (const [largura, cor] of [[7, `rgba(84,110,190,${0.22 * forca})`], [2.8, `rgba(140,170,240,${0.5 * forca})`], [1.1, `rgba(236,242,255,${0.95 * forca})`]]) {
      ctx.beginPath()
      for (const [a, b] of pontos) ctx.lineTo(a, b)
      ctx.lineWidth = largura * grosso
      ctx.strokeStyle = cor
      ctx.stroke()
    }
    for (const [a, b] of [pontos[0], pontos[n]]) brilho(ctx, a, b, 16 * grosso, 0.55 * forca)
  }

  function brilho(ctx, a, b, r, forca) {
    const g = ctx.createRadialGradient(a, b, 0, a, b, r)
    g.addColorStop(0, `rgba(214,226,255,${forca})`)
    g.addColorStop(0.3, `rgba(120,150,230,${forca * 0.4})`)
    g.addColorStop(1, 'rgba(60,80,160,0)')
    ctx.fillStyle = g
    ctx.fillRect(a - r, b - r, r * 2, r * 2)
  }

  function recortar(ctx, vista, mapa) {
    ctx.beginPath()
    ctx.rect(...paisagemNaTela(mapa, vista))
    ctx.clip()
  }
}
