/**
 * A VISTA DO JOGADOR: a arte pronta, desenhada por código como no protótipo (`docs/design/imersao/vista/arte.js`):
 * as três paisagens do lado de fora (vistas de cima) e o retrato do farol. Tudo sai sempre igual (semente fixa) e
 * fica guardado depois da primeira vez. As paisagens saem em meia resolução: o lado de fora é desfocado de propósito,
 * e a conta por ponto em tamanho cheio passava de 200 ms na página da jogadora.
 */
import type { IdDaPaisagem, IdDoRetrato } from '../../types/map'

type Cor = [number, number, number]
type Ctx = CanvasRenderingContext2D

/** O tamanho do quadro do retrato (o mesmo do protótipo). As divisas e o ajuste da imagem são frações dele. */
export const RETRATO_L = 640
export const RETRATO_A = 1000
const PAISAGEM_L = 1000
const PAISAGEM_A = 690
const MEIA = 0.5

function sorteio(semente: number): () => number {
  let s = semente >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function tela(w: number, h: number): { c: HTMLCanvasElement; ctx: Ctx } | null {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  return ctx === null ? null : { c, ctx }
}

const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const suave = (a: number, b: number, v: number) => {
  const t = limitar((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const rgb = (hex: string): Cor => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
const mistura = (a: Cor, b: Cor, t: number): Cor => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const css = (c: Cor, a = 1) => `rgba(${c.map((v) => Math.round(limitar(v, 0, 255))).join(',')},${a})`
const clarear = (hex: string, t: number) => css(mistura(rgb(hex), [255, 250, 240], t))
const escurecer = (hex: string, t: number) => css(mistura(rgb(hex), [14, 12, 16], t))

/** Ruído macio de várias oitavas, sempre igual para a mesma semente. */
function ruido(semente: number): (x: number, y: number, oitavas?: number) => number {
  const r = sorteio(semente)
  const t = new Float32Array(65536)
  for (let i = 0; i < t.length; i += 1) t[i] = r()
  const em = (i: number) => t[i] ?? 0
  const um = (x: number, y: number) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    let fx = x - xi
    let fy = y - yi
    fx = fx * fx * (3 - 2 * fx)
    fy = fy * fy * (3 - 2 * fy)
    const l0 = (yi & 255) << 8
    const l1 = ((yi + 1) & 255) << 8
    const c0 = xi & 255
    const c1 = (xi + 1) & 255
    const a = em(l0 | c0) + (em(l0 | c1) - em(l0 | c0)) * fx
    const b = em(l1 | c0) + (em(l1 | c1) - em(l1 | c0)) * fx
    return a + (b - a) * fy
  }
  return (x, y, oitavas = 5) => {
    let soma = 0
    let peso = 0.5
    let total = 0
    for (let i = 0; i < oitavas; i += 1) {
      soma += um(x, y) * peso
      total += peso
      x = x * 2.03 + 17.3
      y = y * 2.03 + 9.1
      peso *= 0.5
    }
    return soma / total
  }
}

/** Pinta ponto a ponto em meia resolução; `cor` recebe a coordenada do tamanho cheio. */
function porPonto(w: number, h: number, cor: (x: number, y: number) => Cor): { c: HTMLCanvasElement; ctx: Ctx } | null {
  const lw = Math.round(w * MEIA)
  const lh = Math.round(h * MEIA)
  const t = tela(lw, lh)
  if (t === null) return null
  const img = t.ctx.createImageData(lw, lh)
  let i = 0
  for (let y = 0; y < lh; y += 1) {
    for (let x = 0; x < lw; x += 1) {
      const k = cor(x / MEIA, y / MEIA)
      img.data[i] = k[0]
      img.data[i + 1] = k[1]
      img.data[i + 2] = k[2]
      img.data[i + 3] = 255
      i += 4
    }
  }
  t.ctx.putImageData(img, 0, 0)
  t.ctx.scale(MEIA, MEIA)
  return t
}

function brilho(ctx: Ctx, x: number, y: number, r: number, cor: Cor, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, css(cor, a))
  g.addColorStop(0.45, css(cor, a * 0.36))
  g.addColorStop(1, css(cor, 0))
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

function mancha(ctx: Ctx, x: number, y: number, raio: number, r: () => number, solto: number): void {
  ctx.beginPath()
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2
    const k = raio * (1 - solto / 2 + r() * solto)
    const px = x + Math.cos(a) * k
    const py = y + Math.sin(a) * k * 0.86
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

function poligono(ctx: Ctx, pontos: Array<[number, number]>): void {
  ctx.beginPath()
  pontos.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
  ctx.closePath()
}

/* ------------------------------------------------------------ as paisagens, vistas de cima */

function ceuAlto(): HTMLCanvasElement | null {
  const w = PAISAGEM_L
  const h = PAISAGEM_A
  const n = ruido(11)
  const chao = ruido(29)
  const em = (x: number, y: number) => {
    const torce = n(x / 210 + 40, y / 210, 2) * 1.5
    return n(x / 118 + torce, y / 92 + torce * 0.6, 6)
  }
  const longe = rgb('#1f4258')
  const campo = rgb('#3f6a62')
  const seco = rgb('#6f7a5c')
  const agua = rgb('#7fb3cb')
  const nuvemSombra = rgb('#8aa1ba')
  const nuvemLuz = rgb('#f4f6f7')
  return (
    porPonto(w, h, (x, y) => {
      const t = chao(x / 34, y / 34, 4)
      let c = mistura(longe, campo, suave(0.3, 0.68, t))
      c = mistura(c, seco, suave(0.58, 0.8, chao(x / 22 + 80, y / 30, 3)) * 0.5)
      const leito = h * 0.56 + 58 * Math.sin(x / 92) + 24 * Math.sin(x / 31 + 1)
      c = mistura(c, agua, 1 - suave(2.5, 6.5, Math.abs(y - leito)))
      c = mistura(c, longe, 0.34)
      c = mistura(c, rgb('#12283a'), suave(0.5, 0.68, em(x - 20, y - 26)) * 0.5)
      const v = em(x, y)
      const luz = limitar((v - em(x - 7, y - 9)) * 7 + 0.5, 0, 1)
      return mistura(c, mistura(nuvemSombra, nuvemLuz, luz), suave(0.5, 0.64, v) * 0.97)
    })?.c ?? null
  )
}

function marComNeblina(): HTMLCanvasElement | null {
  const w = PAISAGEM_L
  const h = PAISAGEM_A
  const n = ruido(53)
  const fundo = rgb('#123441')
  const raso = rgb('#2f6470')
  const crista = rgb('#b8d3d2')
  const nevoa = rgb('#a9b9bd')
  const t = porPonto(w, h, (x, y) => {
    const onda = n(x / 60 + n(x / 90, y / 60, 2) * 3, y / 15, 5)
    let k = mistura(fundo, raso, suave(0.3, 0.74, onda))
    k = mistura(k, crista, suave(0.68, 0.8, onda) * 0.5)
    return mistura(k, nevoa, suave(0.42, 0.78, n(x / 210 + 9, y / 120 + 31, 4)) * 0.74)
  })
  if (t === null) return null
  const { ctx } = t
  const r = sorteio(8)
  for (let i = 0; i < 12; i += 1) {
    const x = 40 + r() * (w - 80)
    const y = 40 + r() * (h - 80)
    const raio = 8 + r() * 17
    brilho(ctx, x, y, raio * 2.1, [214, 230, 228], 0.5)
    mancha(ctx, x, y, raio, r, 0.34)
    ctx.fillStyle = '#27343a'
    ctx.fill()
    mancha(ctx, x - raio * 0.2, y - raio * 0.22, raio * 0.6, r, 0.34)
    ctx.fillStyle = '#4d5f64'
    ctx.fill()
  }
  return t.c
}

function telhado(ctx: Ctx, r: () => number, x: number, y: number, w: number, h: number, cor: string): void {
  ctx.fillStyle = 'rgba(0,0,0,.42)'
  ctx.fillRect(x + 5, y + 7, w, h)
  const deitado = w > h * 0.95
  const claro = clarear(cor, 0.12 + r() * 0.06)
  const escuro = escurecer(cor, 0.36)
  ctx.fillStyle = claro
  if (deitado) ctx.fillRect(x, y, w, h / 2)
  else ctx.fillRect(x, y, w / 2, h)
  ctx.fillStyle = escuro
  if (deitado) ctx.fillRect(x, y + h / 2, w, h / 2)
  else ctx.fillRect(x + w / 2, y, w / 2, h)
  ctx.strokeStyle = 'rgba(8,10,16,.2)'
  ctx.lineWidth = 1
  ctx.beginPath()
  if (deitado) for (let k = 8; k < h; k += 8) { ctx.moveTo(x, y + k); ctx.lineTo(x + w, y + k) }
  else for (let k = 8; k < w; k += 8) { ctx.moveTo(x + k, y); ctx.lineTo(x + k, y + h) }
  ctx.stroke()
  ctx.strokeStyle = clarear(cor, 0.34)
  ctx.lineWidth = 1.6
  ctx.beginPath()
  if (deitado) { ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2) } else { ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h) }
  ctx.stroke()
  if (r() < 0.5) {
    const cx = x + 8 + r() * (w - 24)
    const cy = y + 6 + r() * (h * 0.3)
    ctx.fillStyle = 'rgba(0,0,0,.35)'
    ctx.fillRect(cx + 2, cy + 3, 10, 9)
    ctx.fillStyle = '#5b5560'
    ctx.fillRect(cx, cy, 10, 9)
    ctx.fillStyle = '#1b1a20'
    ctx.fillRect(cx + 2.5, cy + 2.5, 5, 4)
  }
  if (r() < 0.3) {
    const jx = x + w * (0.25 + r() * 0.5)
    const jy = y + h * (0.62 + r() * 0.2)
    brilho(ctx, jx, jy, 26, [255, 196, 112], 0.55)
    ctx.fillStyle = '#ffdb98'
    ctx.fillRect(jx - 4, jy - 3, 8, 6)
  }
}

function telhadosANoite(): HTMLCanvasElement | null {
  const menor = 0.56
  const t = tela(1500, 1040)
  if (t === null) return null
  const { c, ctx } = t
  const w = c.width / menor
  const h = c.height / menor
  ctx.scale(menor, menor)
  const r = sorteio(21)
  ctx.fillStyle = '#10151f'
  ctx.fillRect(0, 0, w, h)
  ctx.save()
  ctx.translate(w / 2, h / 2)
  ctx.rotate(-0.14)
  ctx.translate(-w / 2, -h / 2)
  const cores = ['#33455f', '#3b4b66', '#5a4448', '#664f46', '#37485a', '#46405a']
  const luzes: Array<[number, number]> = []
  let y = -170
  let fila = 0
  while (y < h + 170) {
    const altura = 64 + r() * 22
    const rua = fila % 2 === 0 ? 12 : 44
    let x = -190 + r() * 40
    while (x < w + 190) {
      const largura = 48 + r() * 58
      if (r() < 0.07) {
        for (let k = 0; k < 4; k += 1) {
          const ax = x + 8 + r() * (largura - 16)
          const ay = y + 10 + r() * (altura - 20)
          ctx.fillStyle = '#16261f'
          ctx.beginPath()
          ctx.arc(ax + 2, ay + 3, 14, 0, 7)
          ctx.fill()
          ctx.fillStyle = '#27423a'
          ctx.beginPath()
          ctx.arc(ax, ay, 12, 0, 7)
          ctx.fill()
        }
      } else {
        telhado(ctx, r, x, y, largura, altura, cores[Math.floor(r() * cores.length)] ?? '#33455f')
      }
      x += largura + (r() < 0.22 ? 22 : 4)
    }
    if (rua > 20) for (let x2 = -100 + r() * 90; x2 < w + 100; x2 += 130 + r() * 90) luzes.push([x2, y + altura + rua / 2])
    y += altura + rua
    fila += 1
  }
  for (const [lx, ly] of luzes) {
    brilho(ctx, lx, ly, 92, [255, 170, 84], 0.46)
    ctx.fillStyle = '#ffe3ac'
    ctx.beginPath()
    ctx.arc(lx, ly, 2.6, 0, 7)
    ctx.fill()
  }
  ctx.restore()
  return c
}

/* ------------------------------------------------------------ o retrato: o farol de pé */

function janelaAcesa(ctx: Ctx, x: number, y: number, w: number, h: number, redonda = false): void {
  brilho(ctx, x, y, Math.max(w, h) * 2.4, [255, 190, 104], 0.5)
  const desenha = (dx: number) => {
    ctx.beginPath()
    if (redonda) ctx.arc(x, y, w / 2 + dx, 0, 7)
    else {
      ctx.moveTo(x - w / 2 - dx, y + h / 2 + dx)
      ctx.lineTo(x - w / 2 - dx, y - h / 2 + w / 2)
      ctx.arc(x, y - h / 2 + w / 2, w / 2 + dx, Math.PI, 0)
      ctx.lineTo(x + w / 2 + dx, y + h / 2 + dx)
      ctx.closePath()
    }
  }
  desenha(4)
  ctx.fillStyle = '#77685c'
  ctx.fill()
  desenha(0)
  const g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2)
  g.addColorStop(0, '#ffe6ac')
  g.addColorStop(1, '#f3a64f')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#7b5a3c'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(x, y - h / 2 + 1)
  ctx.lineTo(x, y + h / 2)
  ctx.moveTo(x - w / 2, y + 1)
  ctx.lineTo(x + w / 2, y + 1)
  ctx.stroke()
}

function linhas(ctx: Ctx, cor: string, largura: number, traco: (ctx: Ctx) => void): void {
  ctx.strokeStyle = cor
  ctx.lineWidth = largura
  ctx.beginPath()
  traco(ctx)
  ctx.stroke()
}

function ceuEMarDoFarol(ctx: Ctx, r: () => number): void {
  const ceu = ctx.createLinearGradient(0, 0, 0, 760)
  ceu.addColorStop(0, '#1b2946')
  ceu.addColorStop(0.42, '#4b5b80')
  ceu.addColorStop(0.72, '#a1808a')
  ceu.addColorStop(0.92, '#e6a878')
  ceu.addColorStop(1, '#f2c592')
  ctx.fillStyle = ceu
  ctx.fillRect(0, 0, 640, 760)
  for (let i = 0; i < 60; i += 1) {
    ctx.fillStyle = `rgba(255,248,230,${0.2 + r() * 0.5})`
    ctx.beginPath()
    ctx.arc(r() * 640, r() * 270, 0.6 + r() * 1.1, 0, 7)
    ctx.fill()
  }
  ctx.save()
  ctx.filter = 'blur(9px)'
  for (let i = 0; i < 26; i += 1) {
    const y = 330 + r() * 370
    ctx.fillStyle = y > 560 ? 'rgba(255,206,160,.3)' : 'rgba(190,178,200,.2)'
    ctx.beginPath()
    ctx.ellipse(r() * 640, y, 70 + r() * 120, 5 + r() * 11, 0, 0, 7)
    ctx.fill()
  }
  ctx.restore()
  const mar = ctx.createLinearGradient(0, 742, 0, 1000)
  mar.addColorStop(0, '#8a7f8c')
  mar.addColorStop(0.16, '#43566d')
  mar.addColorStop(1, '#15222f')
  ctx.fillStyle = mar
  ctx.fillRect(0, 742, 640, 258)
  ctx.lineCap = 'round'
  for (let i = 0; i < 130; i += 1) {
    const y = 750 + r() * r() * 250
    ctx.strokeStyle = `rgba(255,214,170,${(0.05 + r() * 0.2) * (1 - (y - 750) / 320)})`
    ctx.lineWidth = 1 + (y - 750) / 140
    const x = r() * 640
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + 14 + r() * 44, y)
    ctx.stroke()
  }
}

function pedraEGruta(ctx: Ctx, r: () => number): void {
  poligono(ctx, [[20, 1000], [48, 930], [92, 900], [118, 846], [176, 812], [214, 790], [430, 786], [482, 818], [520, 868], [574, 902], [604, 950], [628, 1000]])
  const pedra = ctx.createLinearGradient(120, 780, 520, 1000)
  pedra.addColorStop(0, '#7d7368')
  pedra.addColorStop(0.5, '#544d4a')
  pedra.addColorStop(1, '#2d2b30')
  ctx.fillStyle = pedra
  ctx.fill()
  ctx.save()
  ctx.clip()
  for (let i = 0; i < 64; i += 1) {
    const x = r() * 640
    const y = 786 + r() * 220
    mancha(ctx, x, y, 14 + r() * 34, r, 0.7)
    ctx.fillStyle = x < 300 ? 'rgba(196,176,150,.1)' : 'rgba(16,14,20,.16)'
    ctx.fill()
  }
  for (let i = 0; i < 44; i += 1) {
    mancha(ctx, 190 + r() * 270, 786 + r() * 13, 6 + r() * 8, r, 0.6)
    ctx.fillStyle = r() < 0.5 ? '#5d7a52' : '#77905f'
    ctx.fill()
  }
  ctx.restore()
  brilho(ctx, 322, 936, 150, [120, 196, 214], 0.4)
  ctx.beginPath()
  ctx.moveTo(246, 1000)
  ctx.lineTo(246, 928)
  ctx.bezierCurveTo(252, 872, 392, 872, 398, 928)
  ctx.lineTo(398, 1000)
  ctx.closePath()
  const gruta = ctx.createLinearGradient(0, 880, 0, 1000)
  gruta.addColorStop(0, '#143039')
  gruta.addColorStop(1, '#4f97a5')
  ctx.fillStyle = gruta
  ctx.fill()
  ctx.strokeStyle = '#8a7b6c'
  ctx.lineWidth = 7
  ctx.stroke()
  linhas(ctx, '#2a3136', 4, (c) => {
    for (let x = 266; x < 396; x += 22) { c.moveTo(x, 892); c.lineTo(x, 1000) }
    c.moveTo(250, 940)
    c.lineTo(394, 940)
  })
}

function corpoDaTorre(ctx: Ctx): void {
  for (const lado of [-1, 1]) {
    const g = ctx.createLinearGradient(322, 0, 322 + lado * 330, 0)
    g.addColorStop(0, 'rgba(255,224,150,.6)')
    g.addColorStop(1, 'rgba(255,224,150,0)')
    ctx.fillStyle = g
    poligono(ctx, [[322, 186], [322 + lado * 330, 110], [322 + lado * 330, 268], [322, 206]])
    ctx.fill()
  }
  const meia = (y: number) => 60 + ((y - 280) / 530) * 42
  poligono(ctx, [[322 - meia(280), 280], [322 + meia(280), 280], [322 + meia(812), 812], [322 - meia(812), 812]])
  const corpo = ctx.createLinearGradient(220, 0, 424, 0)
  corpo.addColorStop(0, '#d9c9ae')
  corpo.addColorStop(0.3, '#f1e6cf')
  corpo.addColorStop(0.62, '#c9b59c')
  corpo.addColorStop(1, '#7d6b66')
  ctx.fillStyle = corpo
  ctx.fill()
  ctx.save()
  ctx.clip()
  for (const [a, b] of [[388, 480], [584, 690]] as const) {
    const listra = ctx.createLinearGradient(220, 0, 424, 0)
    listra.addColorStop(0, '#a5473c')
    listra.addColorStop(0.32, '#c8604d')
    listra.addColorStop(1, '#61302f')
    ctx.fillStyle = listra
    ctx.fillRect(200, a, 250, b - a)
  }
  linhas(ctx, 'rgba(70,48,40,.16)', 1.4, (c) => {
    for (let y = 292, k = 0; y < 812; y += 15, k += 1) {
      c.moveTo(210, y)
      c.quadraticCurveTo(322, y + 9, 434, y)
      for (let x = 224 + (k % 2) * 15; x < 430; x += 30) { c.moveTo(x, y + 4); c.lineTo(x, y + 18) }
    }
  })
  ctx.restore()
  for (const y of [388, 482, 584, 692]) {
    linhas(ctx, '#6b5a50', 7, (c) => { c.moveTo(322 - meia(y) - 4, y); c.quadraticCurveTo(322, y + 11, 322 + meia(y) + 4, y) })
    linhas(ctx, '#e6d8bd', 3, (c) => { c.moveTo(322 - meia(y) - 4, y - 2); c.quadraticCurveTo(322, y + 9, 322 + meia(y) - 20, y - 1) })
  }
}

function janelasEPorta(ctx: Ctx): void {
  janelaAcesa(ctx, 294, 340, 17, 42)
  janelaAcesa(ctx, 322, 342, 17, 46)
  janelaAcesa(ctx, 350, 340, 17, 42)
  janelaAcesa(ctx, 322, 436, 44, 44, true)
  janelaAcesa(ctx, 286, 534, 24, 46)
  janelaAcesa(ctx, 354, 534, 24, 46)
  janelaAcesa(ctx, 322, 636, 30, 50)
  ctx.fillStyle = '#5a4234'
  ctx.fillRect(268, 664, 108, 9)
  linhas(ctx, '#463229', 3, (c) => {
    for (let x = 272; x < 376; x += 12) { c.moveTo(x, 648); c.lineTo(x, 666) }
    c.moveTo(268, 648)
    c.lineTo(376, 648)
  })
  brilho(ctx, 322, 762, 92, [255, 186, 100], 0.4)
  ctx.fillStyle = '#6f5f54'
  ctx.beginPath()
  ctx.moveTo(288, 814)
  ctx.lineTo(288, 748)
  ctx.arc(322, 748, 34, Math.PI, 0)
  ctx.lineTo(356, 814)
  ctx.fill()
  ctx.fillStyle = '#7a4a2c'
  ctx.beginPath()
  ctx.moveTo(295, 814)
  ctx.lineTo(295, 750)
  ctx.arc(322, 750, 27, Math.PI, 0)
  ctx.lineTo(349, 814)
  ctx.fill()
  linhas(ctx, '#4d2d1b', 2, (c) => { for (const x of [308, 322, 336]) { c.moveTo(x, 728); c.lineTo(x, 814) } })
  ctx.fillStyle = '#e9c064'
  ctx.beginPath()
  ctx.arc(342, 780, 3.4, 0, 7)
  ctx.fill()
  const degraus = ['#a89a86', '#8e8172', '#75695e']
  degraus.forEach((cor, k) => {
    const l = 46 + k * 12
    ctx.fillStyle = cor
    ctx.fillRect(322 - l, 812 + k * 8, l * 2, 9)
  })
  for (const x of [268, 376]) {
    brilho(ctx, x, 738, 34, [255, 200, 120], 0.8)
    ctx.fillStyle = '#ffe9b4'
    ctx.fillRect(x - 4, 732, 8, 12)
  }
}

function galeriaELanterna(ctx: Ctx): void {
  ctx.fillStyle = '#5f5048'
  poligono(ctx, [[238, 262], [406, 262], [386, 288], [258, 288]])
  ctx.fill()
  ctx.fillStyle = '#8c7a6a'
  ctx.fillRect(234, 254, 176, 11)
  linhas(ctx, '#3d3538', 3, (c) => {
    for (let x = 238; x <= 408; x += 14) { c.moveTo(x, 226); c.lineTo(x, 256) }
    c.moveTo(236, 226)
    c.lineTo(408, 226)
  })
  brilho(ctx, 322, 196, 190, [255, 222, 146], 0.85)
  const vidro = ctx.createLinearGradient(0, 146, 0, 254)
  vidro.addColorStop(0, '#fff4cf')
  vidro.addColorStop(1, '#f7c266')
  ctx.fillStyle = vidro
  ctx.fillRect(280, 148, 84, 106)
  ctx.strokeStyle = '#4c3f3c'
  ctx.lineWidth = 4
  ctx.strokeRect(280, 148, 84, 106)
  linhas(ctx, '#4c3f3c', 4, (c) => {
    for (const x of [301, 322, 343]) { c.moveTo(x, 148); c.lineTo(x, 254) }
    c.moveTo(280, 200)
    c.lineTo(364, 200)
  })
  const cupula = ctx.createLinearGradient(264, 0, 380, 0)
  cupula.addColorStop(0, '#b4524a')
  cupula.addColorStop(0.35, '#cf6f5c')
  cupula.addColorStop(1, '#5c2b30')
  ctx.fillStyle = cupula
  ctx.beginPath()
  ctx.moveTo(264, 150)
  ctx.quadraticCurveTo(284, 92, 322, 84)
  ctx.quadraticCurveTo(360, 92, 380, 150)
  ctx.closePath()
  ctx.fill()
  linhas(ctx, '#3d3538', 4, (c) => { c.moveTo(322, 86); c.lineTo(322, 46); c.moveTo(306, 60); c.lineTo(344, 60) })
  ctx.fillStyle = '#3d3538'
  poligono(ctx, [[344, 52], [358, 60], [344, 68]])
  ctx.fill()
}

function farol(): HTMLCanvasElement | null {
  const t = tela(RETRATO_L, RETRATO_A)
  if (t === null) return null
  const r = sorteio(5)
  ceuEMarDoFarol(t.ctx, r)
  pedraEGruta(t.ctx, r)
  corpoDaTorre(t.ctx)
  janelasEPorta(t.ctx)
  galeriaELanterna(t.ctx)
  return t.c
}

/** Os retratos prontos que o programa desenha. A mina e o observatório do protótipo ficam para depois. */
export const RETRATOS_PRONTOS: readonly IdDoRetrato[] = ['farol']
const RETRATOS: Partial<Record<IdDoRetrato, () => HTMLCanvasElement | null>> = { farol }
const PAISAGENS: Record<IdDaPaisagem, () => HTMLCanvasElement | null> = { ceuAlto, telhados: telhadosANoite, mar: marComNeblina }

const guardadas = new Map<string, HTMLCanvasElement | null>()
function guardada(chave: string, fazer: () => HTMLCanvasElement | null): HTMLCanvasElement | null {
  if (!guardadas.has(chave)) guardadas.set(chave, fazer())
  return guardadas.get(chave) ?? null
}

/** O retrato pronto, em `RETRATO_L` x `RETRATO_A`; `null` sem canvas (teste) ou se ainda não existe. */
export function retratoPronto(id: IdDoRetrato): HTMLCanvasElement | null {
  const fazer = RETRATOS[id]
  return fazer === undefined ? null : guardada(`retrato:${id}`, fazer)
}

/** A paisagem do lado de fora (meia resolução); `null` sem canvas. */
export function paisagemPronta(id: IdDaPaisagem): HTMLCanvasElement | null {
  return guardada(`paisagem:${id}`, PAISAGENS[id])
}
