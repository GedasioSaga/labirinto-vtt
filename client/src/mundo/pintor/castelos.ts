/**
 * CASTELOS, CIDADES E MARCOS, vistos de frente e um pouco de cima. A torre redonda tem a luz à esquerda e a sombra à direita,
 * o telhado também, e a muralha da frente tapa o pé das casas: é a mesma luz das serras.
 */
import { sorte } from '../../regras/mundo/base'
import type { Sorte } from '../../regras/mundo/base'
import type { TipoDeLugar } from '../../types/mapa/mundo'
import { type Cor, type Pincel, clarear, css, escurecer, mistoCor, novaTela, pincelDe, rgb } from './cores'
import type { Carimbo, JeitoDasCasas } from './tipos'

type Teto = 'cone' | 'cupula' | 'ameia'
interface Arquitetura { parede: Cor; telhado: Cor; chao: Cor; teto: Teto }

const T = (parede: string, telhado: string, chao: string, teto: Teto = 'cone'): Arquitetura => ({ parede: rgb(parede), telhado: rgb(telhado), chao: rgb(chao), teto })
const ARQUITETURAS: Record<JeitoDasCasas, Arquitetura> = {
  comum: T('#cfc2a6', '#3f618c', '#6d7f45'), mata: T('#c4b592', '#5d7a3c', '#4f6b35'), neve: T('#dfe4e8', '#5b7fa6', '#e9eff3'), areia: T('#e4c48e', '#c8892f', '#d9b272', 'cupula'), fogo: T('#6a5550', '#8f2a1a', '#4a3a38'),
  agua: T('#d5dedd', '#2b8396', '#4d8a80'), tempestade: T('#8e90a8', '#3b3f6e', '#5a6070'), pedra: T('#a89f93', '#5a5450', '#857b6d'), ar: T('#e9e2d2', '#c39a4c', '#b9b294'), magia: T('#c4b3d2', '#6d3f92', '#7a6a88'), luz: T('#efe4c4', '#d1a23c', '#a9aa5c'), flor: T('#ecd9cd', '#c45f74', '#94a25c'), lama: T('#b39873', '#7a4a2c', '#7f6a48'),
}
const redondo = (g: Pincel, x: number, w: number, cor: Cor) => { const b = g.createLinearGradient(x, 0, x + w, 0); b.addColorStop(0, css(clarear(cor, 0.12))); b.addColorStop(0.3, css(clarear(cor, 0.34))); b.addColorStop(0.62, css(escurecer(cor, 0.22))); b.addColorStop(1, css(escurecer(cor, 0.58))); return b }

/** Torre com o pé em (x, y): largura w, altura h. */
function torre(g: Pincel, x: number, y: number, w: number, h: number, a: Arquitetura, op: { teto?: Teto; agudo?: number; bandeira?: boolean } = {}): void {
  const e = x - w / 2, topo = y - h
  g.fillStyle = redondo(g, e, w, a.parede); g.fillRect(e, topo, w, h)
  g.fillStyle = css(escurecer(a.parede, 0.62)); g.fillRect(e - w * 0.09, topo, w * 1.18, w * 0.1)
  if (w > 4) { g.fillStyle = css(escurecer(a.parede, 0.8)); for (let i = 0; i < Math.min(3, Math.floor(h / (w * 1.4))); i += 1) g.fillRect(x - w * 0.09, topo + w * (0.55 + i * 1.15), w * 0.17, w * 0.34) }
  const teto = op.teto || a.teto
  if (teto === 'ameia') { g.fillStyle = redondo(g, e - w * 0.1, w * 1.2, a.parede); g.fillRect(e - w * 0.1, topo - w * 0.18, w * 1.2, w * 0.22); for (let i = 0; i < 4; i += 1) g.fillRect(e - w * 0.1 + i * w * 0.33, topo - w * 0.36, w * 0.2, w * 0.2) }
  else if (teto === 'cupula') {
    const r = w * 0.6, b = g.createRadialGradient(x - r * 0.4, topo - r * 0.7, r * 0.05, x, topo - r * 0.35, r * 1.15); b.addColorStop(0, css(clarear(a.telhado, 0.62))); b.addColorStop(0.45, css(a.telhado)); b.addColorStop(1, css(escurecer(a.telhado, 0.55)))
    g.fillStyle = b; g.beginPath(); g.moveTo(x - r, topo); g.bezierCurveTo(x - r * 1.25, topo - r * 0.8, x - r * 0.4, topo - r * 1.1, x, topo - r * 1.65); g.bezierCurveTo(x + r * 0.4, topo - r * 1.1, x + r * 1.25, topo - r * 0.8, x + r, topo); g.fill()
    g.fillStyle = css(clarear(a.telhado, 0.4)); g.fillRect(x - w * 0.03, topo - r * 2, w * 0.06, r * 0.45)
  } else {
    const hh = w * (op.agudo || 1.35), l = w * 0.66
    g.fillStyle = css(clarear(a.telhado, 0.2)); g.beginPath(); g.moveTo(x, topo - hh); g.lineTo(x - l, topo + w * 0.06); g.quadraticCurveTo(x - l * 0.3, topo + w * 0.17, x + l * 0.1, topo + w * 0.15); g.fill()
    g.fillStyle = css(escurecer(a.telhado, 0.42)); g.beginPath(); g.moveTo(x, topo - hh); g.lineTo(x + l * 0.1, topo + w * 0.15); g.quadraticCurveTo(x + l * 0.6, topo + w * 0.15, x + l, topo + w * 0.06); g.fill()
    g.fillStyle = css(a.telhado); g.beginPath(); g.moveTo(x, topo - hh); g.lineTo(x - l * 0.18, topo + w * 0.15); g.lineTo(x + l * 0.24, topo + w * 0.15); g.fill()
    if (op.bandeira) { g.strokeStyle = css(escurecer(a.parede, 0.7)); g.lineWidth = Math.max(0.6, w * 0.05); g.beginPath(); g.moveTo(x, topo - hh); g.lineTo(x, topo - hh - w * 0.6); g.stroke(); g.fillStyle = '#c8463a'; g.beginPath(); g.moveTo(x, topo - hh - w * 0.6); g.lineTo(x + w * 0.55, topo - hh - w * 0.44); g.lineTo(x, topo - hh - w * 0.26); g.fill() }
  }
}
function muro(g: Pincel, x0: number, x1: number, y: number, h: number, a: Arquitetura): void {
  const b = g.createLinearGradient(x0, 0, x1, 0); b.addColorStop(0, css(clarear(a.parede, 0.2))); b.addColorStop(1, css(escurecer(a.parede, 0.34)))
  g.fillStyle = b; g.fillRect(x0, y - h, x1 - x0, h)
  const n = Math.max(3, Math.round((x1 - x0) / (h * 0.5))), p = (x1 - x0) / n
  for (let i = 0; i < n; i += 1) g.fillRect(x0 + i * p, y - h * 1.24, p * 0.58, h * 0.28)
  g.fillStyle = css(escurecer(a.parede, 0.55), 0.6); g.fillRect(x0, y - h * 0.94, x1 - x0, h * 0.07)
}
function casa(g: Pincel, x: number, y: number, w: number, a: Arquitetura, s: Sorte): void {
  const h = w * 0.55, t = mistoCor(a.telhado, [176, 92, 58], s() * 0.55), virada = s() < 0.5 ? 1 : -1
  g.fillStyle = css(clarear(a.parede, 0.16)); g.fillRect(x - w / 2, y - h, w * 0.5, h)
  g.fillStyle = css(escurecer(a.parede, 0.34)); g.fillRect(x, y - h, w * 0.5, h)
  const c = virada > 0 ? x - w * 0.25 : x + w * 0.25
  g.fillStyle = css(virada > 0 ? escurecer(t, 0.3) : clarear(t, 0.18)); g.beginPath(); g.moveTo(x - w * 0.58, y - h); g.lineTo(x - w * 0.36, y - h * 1.95); g.lineTo(x + w * 0.36, y - h * 1.95); g.lineTo(x + w * 0.58, y - h); g.fill()
  g.fillStyle = css(virada > 0 ? clarear(a.parede, 0.24) : escurecer(a.parede, 0.4)); g.beginPath(); g.moveTo(c, y - h * 1.9); g.lineTo(c - w * 0.27, y - h * 0.96); g.lineTo(c + w * 0.27, y - h * 0.96); g.fill()
}
function monte(g: Pincel, cx: number, y: number, rx: number, ry: number, cor: Cor): void {
  const b = g.createRadialGradient(cx - rx * 0.4, y - ry * 0.5, 0, cx, y, rx); b.addColorStop(0, css(clarear(cor, 0.2), 0.95)); b.addColorStop(0.62, css(cor, 0.9)); b.addColorStop(1, css(escurecer(cor, 0.3), 0))
  g.save(); g.translate(0, y); g.scale(1, ry / rx); g.translate(0, -y); g.fillStyle = b; g.beginPath(); g.arc(cx, y, rx, 0, 6.29); g.fill(); g.restore()
}

/** Tudo cabe numa caixa de 100 por 100, com o chão em y = 84. */
const FORMAS: Record<TipoDeLugar, (g: Pincel, a: Arquitetura, s: Sorte) => void> = {
  capital: (g, a, s) => {
    monte(g, 50, 80, 50, 17, a.chao)
    for (const [x, y, w, h] of [[34, 56, 6, 26], [66, 56, 6, 24], [42, 54, 7, 34], [58, 54, 7, 32]]) torre(g, x, y, w, h, a, { agudo: 1.7 })
    g.fillStyle = redondo(g, 38, 24, a.parede); g.fillRect(38, 36, 24, 26)
    torre(g, 50, 40, 9, 24, a, { agudo: 2, bandeira: true })
    for (const [x, y, w] of [[20, 66, 8], [29, 63, 8], [72, 63, 8], [81, 66, 8], [37, 66, 8], [62, 66, 8], [25, 72, 8], [45, 68, 7], [55, 68, 7], [75, 71, 8], [35, 73, 8], [66, 73, 8]]) casa(g, x + s.entre(-1, 1), y, w, a, s)
    torre(g, 13, 74, 6.4, 17, a); torre(g, 87, 74, 6.4, 17, a)
    muro(g, 13, 40, 82, 8, a); muro(g, 60, 87, 82, 8, a); muro(g, 40, 60, 84, 9, a)
    torre(g, 28, 83, 5.4, 15, a, { teto: 'ameia' }); torre(g, 72, 83, 5.4, 15, a, { teto: 'ameia' }); torre(g, 42, 85, 7, 19, a); torre(g, 58, 85, 7, 19, a)
    g.fillStyle = '#2b1f1a'; g.beginPath(); g.arc(50, 78.5, 3.2, Math.PI, 0); g.rect(46.8, 78.5, 6.4, 6); g.fill()
  },
  cidade: (g, a, s) => {
    monte(g, 50, 78, 46, 17, a.chao)
    torre(g, 56, 60, 10, 26, a, { agudo: 1.7, bandeira: true }); torre(g, 40, 62, 8, 18, a)
    for (let i = 0; i < 11; i += 1) casa(g, 22 + (i % 6) * 11.4 + s.entre(-2, 2), 65 + Math.floor(i / 6) * 8, 11, a, s)
    muro(g, 15, 85, 83, 8, a); torre(g, 15, 84, 7, 15, a); torre(g, 85, 84, 7, 15, a); torre(g, 50, 85, 9, 14, a, { teto: 'ameia' })
    g.fillStyle = '#2b1f1a'; g.beginPath(); g.arc(50, 80, 2.8, Math.PI, 0); g.rect(47.2, 80, 5.6, 5); g.fill()
  },
  porto: (g, a, s) => {
    monte(g, 48, 74, 44, 16, a.chao)
    torre(g, 26, 66, 9, 30, { ...a, parede: rgb('#e6ddca') }, { agudo: 0.9 }); g.fillStyle = '#ffdf8a'; g.beginPath(); g.arc(26, 39, 4, 0, 6.29); g.fill()
    for (let i = 0; i < 7; i += 1) casa(g, 40 + (i % 4) * 14 + s.entre(-2, 2), 64 + Math.floor(i / 4) * 11, 15, a, s)
    g.strokeStyle = '#6b4a2c'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(30, 80); g.lineTo(76, 80); g.moveTo(40, 80); g.lineTo(40, 91); g.moveTo(62, 80); g.lineTo(62, 91); g.stroke()
    veleiro(g, 84, 88, 24)
  },
  vila: (g, a, s) => { monte(g, 50, 72, 44, 20, a.chao); for (const [x, y, w] of [[30, 58, 24], [62, 56, 26], [46, 72, 28], [76, 74, 24], [20, 76, 22]]) casa(g, x, y, w, a, s) },
  fortaleza: (g, a) => { monte(g, 50, 78, 46, 18, mistoCor(a.chao, [120, 110, 98], 0.5)); torre(g, 50, 62, 22, 34, a, { teto: 'ameia' }); muro(g, 18, 82, 82, 18, a); for (const x of [18, 82]) torre(g, x, 84, 14, 32, a, { teto: 'ameia' }); g.fillStyle = '#241a16'; g.beginPath(); g.arc(50, 74, 5, Math.PI, 0); g.rect(45, 74, 10, 9); g.fill() },
  ruina: (g, a) => {
    const p = { ...a, parede: rgb('#a79f8e') }
    monte(g, 50, 78, 42, 15, mistoCor(a.chao, [130, 122, 104], 0.4))
    for (const [x, h, w] of [[20, 26, 7], [35, 44, 8], [64, 34, 8], [80, 18, 7]]) { g.fillStyle = redondo(g, x - w / 2, w, p.parede); g.beginPath(); g.moveTo(x - w / 2, 80); g.lineTo(x - w / 2, 80 - h); g.lineTo(x, 80 - h - 5); g.lineTo(x + w * 0.2, 80 - h + 3); g.lineTo(x + w / 2, 80 - h); g.lineTo(x + w / 2, 80); g.fill() }
    g.fillStyle = css(escurecer(p.parede, 0.15)); g.fillRect(30, 34, 22, 6); g.fillStyle = css(escurecer(p.parede, 0.5)); g.fillRect(44, 34, 8, 6)
    g.fillStyle = css(escurecer(p.parede, 0.3)); for (const [x, y, w] of [[46, 80, 13], [56, 84, 9], [28, 85, 11]]) g.fillRect(x, y - 5, w, 5)
  },
  mina: (g) => { g.fillStyle = '#6f6457'; g.beginPath(); g.moveTo(8, 82); g.lineTo(28, 42); g.lineTo(46, 26); g.lineTo(66, 40); g.lineTo(92, 82); g.fill(); g.fillStyle = '#a8998a'; g.beginPath(); g.moveTo(8, 82); g.lineTo(28, 42); g.lineTo(46, 26); g.lineTo(42, 82); g.fill(); g.fillStyle = '#1c1512'; g.beginPath(); g.arc(50, 64, 14, Math.PI, 0); g.rect(36, 64, 28, 18); g.fill(); g.strokeStyle = '#8a6236'; g.lineWidth = 5; g.beginPath(); g.moveTo(36, 83); g.lineTo(36, 54); g.lineTo(64, 54); g.lineTo(64, 83); g.stroke() },
  torre: (g, a): void => { monte(g, 50, 82, 30, 11, a.chao); torre(g, 50, 82, 20, 50, a, { agudo: 1.5, bandeira: true }) },
  templo: (g, a) => { const p = clarear(a.parede, 0.2); g.fillStyle = css(escurecer(p, 0.3)); g.fillRect(10, 76, 80, 7); g.fillStyle = css(p); g.fillRect(14, 70, 72, 7); for (let i = 0; i < 6; i += 1) { g.fillStyle = redondo(g, 18 + i * 12, 6, p); g.fillRect(18 + i * 12, 42, 6, 28) } g.fillStyle = css(escurecer(p, 0.18)); g.fillRect(13, 36, 74, 7); g.fillStyle = css(clarear(a.telhado, 0.12)); g.beginPath(); g.moveTo(10, 36); g.lineTo(50, 14); g.lineTo(50, 36); g.fill(); g.fillStyle = css(escurecer(a.telhado, 0.35)); g.beginPath(); g.moveTo(90, 36); g.lineTo(50, 14); g.lineTo(50, 36); g.fill() },
  misterio: (g) => { const b = g.createRadialGradient(50, 62, 2, 50, 62, 40); b.addColorStop(0, 'rgba(190,150,255,0.75)'); b.addColorStop(1, 'rgba(120,80,220,0)'); g.fillStyle = b; g.fillRect(8, 20, 84, 74); for (const [x, y, h] of [[24, 64, 26], [38, 54, 24], [60, 54, 25], [76, 64, 27], [32, 80, 30], [67, 80, 31]]) { g.fillStyle = '#4b4660'; g.fillRect(x, y - h, 9, h); g.fillStyle = '#9d97b4'; g.fillRect(x, y - h, 4, h) } g.fillStyle = '#e9dcff'; g.beginPath(); g.moveTo(50, 40); g.lineTo(55, 54); g.lineTo(50, 68); g.lineTo(45, 54); g.fill() },
}
export function veleiro(g: Pincel, x: number, y: number, t: number, casco = '#5a3a24'): void {
  g.fillStyle = casco; g.beginPath(); g.moveTo(x - t * 0.5, y - t * 0.2); g.quadraticCurveTo(x - t * 0.3, y + t * 0.06, x, y + t * 0.05); g.quadraticCurveTo(x + t * 0.32, y + t * 0.05, x + t * 0.52, y - t * 0.24); g.fill()
  g.strokeStyle = '#3d281a'; g.lineWidth = t * 0.035; g.beginPath(); for (const m of [-0.18, 0.14]) { g.moveTo(x + t * m, y - t * 0.16); g.lineTo(x + t * m, y - t * 0.95) } g.stroke()
  for (const [m, h, w] of [[-0.18, 0.6, 0.3], [0.14, 0.72, 0.36]]) for (const [c, l] of [['#f3ead2', 0], ['#cbbd9c', 1]] as const) { g.fillStyle = c; g.beginPath(); const e = x + t * (m - w / 2 + l * w * 0.55); g.moveTo(e, y - t * (0.28 + h)); g.quadraticCurveTo(e + t * w * 0.62, y - t * (0.26 + h * 0.5), e, y - t * 0.26); g.lineTo(x + t * (m + w / 2), y - t * 0.26); g.quadraticCurveTo(x + t * (m + w * 0.66), y - t * (0.26 + h * 0.5), x + t * (m + w / 2), y - t * (0.28 + h)); g.fill() }
}

/** Devolve a tela do marco com `larg` pixels; o pé fica em 84% da altura. */
export function pintarMarco(forma: TipoDeLugar, semente: number, larg: number, arquitetura: JeitoDasCasas): Carimbo {
  const sub = larg < 90 ? 2 : 1, L = Math.max(6, Math.round(larg)), tela = novaTela(L * sub, L * sub), g = pincelDe(tela)
  g.scale(L * sub / 100, L * sub / 100)
  FORMAS[forma](g, ARQUITETURAS[arquitetura], sorte(semente))
  if (sub === 1) return { tela, w: L, h: L, pe: 0 }
  const fim = novaTela(L, L), f = pincelDe(fim)
  f.imageSmoothingEnabled = true; f.imageSmoothingQuality = 'high'; f.drawImage(tela, 0, 0, L, L)
  return { tela: fim, w: L, h: L, pe: 0 }
}
