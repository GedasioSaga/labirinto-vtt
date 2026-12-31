/** AS ÁRVORES e o que mais nasce do chão: desenhadas uma vez por tamanho, com a luz da esquerda e o pé escuro. */
import { sorte } from '../../regras/mundo/base'
import type { Sorte } from '../../regras/mundo/base'
import { type Cor, type Pincel, clarear, css, escurecer, novaTela, pincelDe } from './cores'
import type { Carimbo, Planta } from './tipos'

const bola = (g: Pincel, x: number, y: number, r: number) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832) }

/** Copa em gomos: silhueta escura, corpo e brilhos em cima à esquerda. */
function copa(g: Pincel, L: number, s: Sorte, cor: Cor, chato = 1): void {
  const cx = L * 0.5, cy = L * 0.42, gomos: [number, number, number][] = []
  for (let i = 0; i < 6; i += 1) { const a = i / 6 * 6.28 + s(), d = L * s.entre(0.12, 0.2); gomos.push([cx + Math.cos(a) * d * 1.15, cy + Math.sin(a) * d * 0.85 * chato, L * s.entre(0.15, 0.21)]) }
  gomos.push([cx, cy, L * 0.24])
  g.fillStyle = css(escurecer(cor, 0.62)); g.beginPath(); for (const [x, y, r] of gomos) bola(g, x, y + L * 0.025, r + L * 0.03); g.fill()
  g.fillStyle = css(escurecer(cor, 0.22)); g.beginPath(); for (const [x, y, r] of gomos) bola(g, x, y, r); g.fill()
  g.fillStyle = css(cor); g.beginPath(); for (const [x, y, r] of gomos) bola(g, x - r * 0.24, y - r * 0.3, r * 0.72); g.fill()
  g.fillStyle = css(clarear(cor, 0.26)); g.beginPath(); for (const [x, y, r] of gomos) if (x < cx + L * 0.08) bola(g, x - r * 0.4, y - r * 0.5, r * 0.36); g.fill()
}
const sombra = (g: Pincel, L: number, y: number, r = 0.3) => { g.fillStyle = 'rgba(18,20,26,0.3)'; g.beginPath(); g.ellipse(L * 0.58, y, L * r, L * r * 0.38, 0, 0, 6.29); g.fill() }
const tronco = (g: Pincel, L: number, y0: number, y1: number, w: number, cor = '#4a3524') => { g.fillStyle = cor; g.fillRect(L * 0.5 - w * L / 2, y0, w * L, y1 - y0) }

const FORMAS: Record<Planta, (g: Pincel, L: number, s: Sorte, cor: Cor) => void> = {
  copa: (g, L, s, cor): void => { sombra(g, L, L * 0.79); tronco(g, L, L * 0.6, L * 0.8, 0.07); copa(g, L, s, cor) },
  pinheiro: (g, L, s, cor) => {
    sombra(g, L, L * 0.92, 0.22); tronco(g, L, L * 0.8, L * 0.93, 0.07)
    for (let i = 0; i < 4; i += 1) {
      const y = L * (0.04 + i * 0.185), h = L * 0.33, w = L * (0.13 + i * 0.062) * s.entre(0.92, 1.08)
      const f = (lado: number, c: Cor) => { g.fillStyle = css(c); g.beginPath(); g.moveTo(L * 0.5, y); g.lineTo(L * 0.5 + lado * w, y + h); g.lineTo(L * 0.5 + lado * w * 0.45, y + h * 0.9); g.lineTo(L * 0.5, y + h * 1.04); g.fill() }
      f(-1, i ? cor : clarear(cor, 0.2)); f(1, escurecer(cor, 0.45))
    }
  },
  palmeira: (g, L, _s, cor) => {
    sombra(g, L, L * 0.93, 0.22); g.lineCap = 'round'
    g.strokeStyle = '#6b4c30'; g.lineWidth = L * 0.06; g.beginPath(); g.moveTo(L * 0.52, L * 0.93); g.quadraticCurveTo(L * 0.42, L * 0.6, L * 0.5, L * 0.32); g.stroke()
    for (let i = 0; i < 8; i += 1) { const a = -0.3 + i / 8 * 6.28, x = L * 0.5 + Math.cos(a) * L * 0.36, y = L * 0.34 + Math.sin(a) * L * 0.2 + L * 0.06; g.strokeStyle = css(Math.cos(a) < 0.1 ? clarear(cor, 0.12) : escurecer(cor, 0.35)); g.lineWidth = L * 0.075; g.beginPath(); g.moveTo(L * 0.5, L * 0.32); g.quadraticCurveTo((x + L * 0.5) / 2, y - L * 0.16, x, y); g.stroke() }
  },
  acacia: (g, L, _s, cor) => { sombra(g, L, L * 0.86, 0.34); g.strokeStyle = '#5a4128'; g.lineWidth = L * 0.05; g.beginPath(); g.moveTo(L * 0.5, L * 0.87); g.lineTo(L * 0.48, L * 0.6); g.lineTo(L * 0.3, L * 0.44); g.moveTo(L * 0.48, L * 0.6); g.lineTo(L * 0.68, L * 0.44); g.stroke(); for (const [c, dy, r] of [[escurecer(cor, 0.5), 0.03, 0.4], [cor, 0, 0.37]] as const) { g.fillStyle = css(c); g.beginPath(); g.ellipse(L * 0.5, L * (0.4 + dy), L * r, L * 0.14, 0, 0, 6.29); g.fill() } g.fillStyle = css(clarear(cor, 0.25)); g.beginPath(); g.ellipse(L * 0.4, L * 0.35, L * 0.2, L * 0.06, -0.1, 0, 6.29); g.fill() },
  seca: (g, L, s, cor) => { sombra(g, L, L * 0.9, 0.18); g.strokeStyle = css(cor); g.lineCap = 'round'; const ramo = (x: number, y: number, a: number, c: number, w: number) => { if (c < L * 0.07) return; const nx = x + Math.cos(a) * c, ny = y + Math.sin(a) * c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); ramo(nx, ny, a - s.entre(0.3, 0.7), c * 0.66, w * 0.66); ramo(nx, ny, a + s.entre(0.3, 0.7), c * 0.62, w * 0.66) }; ramo(L * 0.5, L * 0.9, -1.57, L * 0.32, L * 0.075) },
  cacto: (g, L, _s, cor) => { sombra(g, L, L * 0.9, 0.2); g.lineCap = 'round'; const t = (c: Cor, dx: number, w: number) => { g.strokeStyle = css(c); g.lineWidth = L * w; g.beginPath(); g.moveTo(L * 0.5 + dx, L * 0.9); g.lineTo(L * 0.5 + dx, L * 0.25); g.moveTo(L * 0.5 + dx, L * 0.6); g.lineTo(L * 0.3 + dx, L * 0.56); g.lineTo(L * 0.3 + dx, L * 0.4); g.moveTo(L * 0.5 + dx, L * 0.7); g.lineTo(L * 0.7 + dx, L * 0.66); g.lineTo(L * 0.7 + dx, L * 0.46); g.stroke() }; t(escurecer(cor, 0.45), L * 0.02, 0.15); t(cor, -L * 0.015, 0.09) },
  junco: (g, L, s, cor) => { g.lineCap = 'round'; for (let i = 0; i < 7; i += 1) { const x = L * (0.2 + i * 0.1); g.strokeStyle = css(i % 2 ? cor : escurecer(cor, 0.35)); g.lineWidth = L * 0.05; g.beginPath(); g.moveTo(x, L * 0.85); g.quadraticCurveTo(x, L * 0.5, x + L * s.entre(-0.14, 0.14), L * s.entre(0.2, 0.45)); g.stroke() } },
  capim: (g, L, s, cor) => { g.lineCap = 'round'; for (let i = 0; i < 4; i += 1) { const x = L * (0.32 + i * 0.12); g.strokeStyle = css(cor, 0.85); g.lineWidth = L * 0.055; g.beginPath(); g.moveTo(x, L * 0.72); g.lineTo(x + L * (i - 1.5) * 0.06, L * s.entre(0.42, 0.55)); g.stroke() } },
  duna: (g, L, s, cor) => {
    const y = L * 0.58, h = L * s.entre(0.13, 0.2), x1 = L * s.entre(0.46, 0.58)
    g.fillStyle = css(escurecer(cor, 0.24), 0.75); g.beginPath(); g.moveTo(L * 0.04, y); g.quadraticCurveTo(x1 * 0.6, y - h * 1.1, x1, y - h); g.quadraticCurveTo(L * 0.8, y - h * 0.3, L * 0.97, y + L * 0.03); g.quadraticCurveTo(L * 0.6, y + L * 0.09, L * 0.04, y); g.fill()
    g.fillStyle = css(clarear(cor, 0.36), 0.95); g.beginPath(); g.moveTo(L * 0.04, y); g.quadraticCurveTo(x1 * 0.6, y - h * 1.1, x1, y - h); g.quadraticCurveTo(x1 * 0.98, y - h * 0.2, x1 * 0.82, y + L * 0.05); g.quadraticCurveTo(L * 0.3, y + L * 0.04, L * 0.04, y); g.fill()
    g.strokeStyle = css(escurecer(cor, 0.5), 0.6); g.lineWidth = Math.max(0.6, L * 0.012); g.beginPath(); g.moveTo(L * 0.04, y); g.quadraticCurveTo(x1 * 0.6, y - h * 1.1, x1, y - h); g.quadraticCurveTo(L * 0.8, y - h * 0.3, L * 0.97, y + L * 0.03); g.stroke()
  },
  pedra: (g, L, _s, cor) => { sombra(g, L, L * 0.72, 0.3); const p = [[0.22, 0.7], [0.28, 0.46], [0.46, 0.34], [0.66, 0.42], [0.78, 0.7]]; g.fillStyle = css(escurecer(cor, 0.4)); g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(L * x, L * y) : g.moveTo(L * x, L * y))); g.fill(); g.fillStyle = css(clarear(cor, 0.15)); g.beginPath(); g.moveTo(L * 0.22, L * 0.7); g.lineTo(L * 0.28, L * 0.46); g.lineTo(L * 0.46, L * 0.34); g.lineTo(L * 0.5, L * 0.7); g.fill() },
  // Ilha que flutua: a copa em cima e a rocha que afina embaixo.
  flutuante: (g, L, s, cor) => {
    g.fillStyle = 'rgba(40,40,56,0.22)'; g.beginPath(); g.ellipse(L * 0.54, L * 0.93, L * 0.26, L * 0.06, 0, 0, 6.29); g.fill()
    const y = L * 0.42; g.fillStyle = '#5d554f'; g.beginPath(); g.moveTo(L * 0.14, y); g.lineTo(L * 0.3, L * 0.62); g.lineTo(L * 0.42, L * 0.66); g.lineTo(L * 0.52, L * 0.84); g.lineTo(L * 0.62, L * 0.64); g.lineTo(L * 0.76, L * 0.58); g.lineTo(L * 0.88, y); g.fill()
    g.fillStyle = '#a69a8a'; g.beginPath(); g.moveTo(L * 0.14, y); g.lineTo(L * 0.3, L * 0.62); g.lineTo(L * 0.4, L * 0.6); g.lineTo(L * 0.44, y); g.fill()
    g.fillStyle = css(escurecer(cor, 0.2)); g.beginPath(); g.ellipse(L * 0.51, y, L * 0.38, L * 0.11, 0, 0, 6.29); g.fill(); g.fillStyle = css(clarear(cor, 0.2)); g.beginPath(); g.ellipse(L * 0.47, y - L * 0.02, L * 0.3, L * 0.075, 0, 0, 6.29); g.fill()
    g.save(); g.translate(L * 0.3, L * 0.08); FORMAS.copa(g, L * 0.4, s, [112, 138, 72]); g.restore()
  },
  nuvem: (g, L) => { for (const [c, dy, m] of [['rgba(120,116,128,0.5)', 0.05, 1], ['rgba(250,246,238,0.94)', 0, 0.94]] as const) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 6; i += 1) bola(g, L * (0.2 + i * 0.12), L * (0.55 + dy - 0.08 * Math.sin(i * 1.3 + 0.5)), L * (0.1 + 0.055 * Math.sin(i * 1.05 + 0.3)) * m); g.fill() } },
  escura: (g, L) => { for (const [c, dy, m] of [['rgba(16,18,38,0.72)', 0.05, 1], ['rgba(74,80,128,0.95)', 0, 0.92], ['rgba(132,140,190,0.8)', -0.05, 0.5]] as const) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 6; i += 1) bola(g, L * (0.2 + i * 0.12), L * (0.42 + dy - 0.07 * Math.sin(i * 1.3 + 0.5)), L * (0.11 + 0.055 * Math.sin(i * 1.05 + 0.3)) * m); g.fill() } },
  raio: (g, L, s) => { const p = [[L * 0.5, L * 0.04]]; for (let i = 1; i < 7; i += 1) p.push([L * 0.5 + s.entre(-0.13, 0.13) * L, L * (0.04 + i * 0.14)]); for (const [c, w] of [['rgba(150,160,255,0.35)', 0.12], ['rgba(226,232,255,0.95)', 0.035]] as const) { g.strokeStyle = c; g.lineWidth = L * w; g.lineJoin = 'round'; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.moveTo(p[3][0], p[3][1]); g.lineTo(p[3][0] + L * 0.18, p[3][1] + L * 0.2); g.stroke() } },
  onda: (g, L, _s, cor) => { g.strokeStyle = css(clarear(cor, 0.42), 0.8); g.lineWidth = Math.max(0.7, L * 0.045); g.lineCap = 'round'; for (let i = 0; i < 2; i += 1) { g.beginPath(); const y = L * (0.42 + i * 0.2), x = L * (0.12 + i * 0.16); g.moveTo(x, y); g.quadraticCurveTo(x + L * 0.14, y - L * 0.14, x + L * 0.28, y); g.quadraticCurveTo(x + L * 0.42, y - L * 0.14, x + L * 0.56, y); g.stroke() } },
  chama: (g, L) => { const f = (c: string, m: number) => { g.fillStyle = c; g.beginPath(); g.moveTo(L * 0.5, L * (0.9 - 0.78 * m)); g.bezierCurveTo(L * (0.5 + 0.34 * m), L * 0.5, L * (0.5 + 0.3 * m), L * 0.9, L * 0.5, L * 0.9); g.bezierCurveTo(L * (0.5 - 0.32 * m), L * 0.9, L * (0.5 - 0.22 * m), L * 0.55, L * 0.5, L * (0.9 - 0.78 * m)); g.fill() }; f('#c23c16', 1); f('#f08a2c', 0.68); f('#ffdb7a', 0.38) },
  cristal: (g, L, _s, cor) => { sombra(g, L, L * 0.86, 0.26); for (const [x, h, w] of [[0.36, 0.42, 0.1], [0.62, 0.36, 0.09], [0.49, 0.66, 0.13]]) { g.fillStyle = css(escurecer(cor, 0.35)); g.beginPath(); g.moveTo(L * x, L * (0.86 - h)); g.lineTo(L * (x + w), L * (0.92 - h * 0.72)); g.lineTo(L * (x + w * 0.8), L * 0.86); g.lineTo(L * x, L * 0.88); g.fill(); g.fillStyle = css(clarear(cor, 0.4)); g.beginPath(); g.moveTo(L * x, L * (0.86 - h)); g.lineTo(L * (x - w), L * (0.92 - h * 0.72)); g.lineTo(L * (x - w * 0.8), L * 0.86); g.lineTo(L * x, L * 0.88); g.fill() } },
  gelinho: (g, L, _s, cor) => { g.fillStyle = css(escurecer(cor, 0.25), 0.8); g.beginPath(); g.moveTo(L * 0.16, L * 0.7); g.lineTo(L * 0.36, L * 0.44); g.lineTo(L * 0.52, L * 0.54); g.lineTo(L * 0.68, L * 0.38); g.lineTo(L * 0.86, L * 0.7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.moveTo(L * 0.16, L * 0.7); g.lineTo(L * 0.36, L * 0.44); g.lineTo(L * 0.42, L * 0.7); g.moveTo(L * 0.5, L * 0.7); g.lineTo(L * 0.68, L * 0.38); g.lineTo(L * 0.7, L * 0.7); g.fill() },
}

export function pintarPlanta(forma: Planta, semente: number, larg: number, cor: Cor): Carimbo {
  const sub = larg < 26 ? 3 : 1, L = Math.max(3, Math.round(larg)) * sub
  const tela = novaTela(L, L), g = pincelDe(tela)
  FORMAS[forma](g, L, sorte(semente * 77 + 3), cor)
  if (sub === 1) return { tela, w: L, h: L, pe: 0 }
  const fim = novaTela(L / sub, L / sub), f = pincelDe(fim)
  f.imageSmoothingEnabled = true; f.imageSmoothingQuality = 'high'; f.drawImage(tela, 0, 0, L / sub, L / sub)
  return { tela: fim, w: L / sub, h: L / sub, pe: 0 }
}
