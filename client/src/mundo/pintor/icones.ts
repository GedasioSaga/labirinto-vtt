/** OS ÍCONES NOSSOS, numa caixa de 100 por 100: o ícone grande de cada tema, o do brasão e o da legenda. */
import type { TemaDoReino } from '../../types/mapa/mundo'
import type { Reino } from '../../regras/mundo/tipos'
import { type Pincel, novaTela, pincelDe } from './cores'

const ICONES: Record<TemaDoReino, (g: Pincel) => void> = {
  neve: (g) => { g.lineWidth = 7; g.beginPath(); for (let i = 0; i < 6; i += 1) { const c = Math.cos(i * Math.PI / 3 + 0.52), s = Math.sin(i * Math.PI / 3 + 0.52); g.moveTo(50, 50); g.lineTo(50 + c * 42, 50 + s * 42); for (const d of [20, 31]) for (const v of [0.8, -0.8]) { const a = i * Math.PI / 3 + 0.52 + v; g.moveTo(50 + c * d, 50 + s * d); g.lineTo(50 + c * d + Math.cos(a) * 13, 50 + s * d + Math.sin(a) * 13) } } g.stroke() },
  mata: (g) => { g.beginPath(); for (const [x, y, r] of [[50, 30, 20], [32, 42, 17], [68, 42, 17], [40, 54, 15], [60, 54, 15]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.29) } g.moveTo(45, 55); g.lineTo(43, 84); g.lineTo(32, 92); g.lineTo(68, 92); g.lineTo(57, 84); g.lineTo(55, 55); g.fill() },
  agua: (g) => { g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(12, 78); g.bezierCurveTo(2, 40, 34, 8, 68, 20); g.bezierCurveTo(92, 30, 86, 62, 62, 60); g.bezierCurveTo(46, 57, 48, 38, 62, 40); g.moveTo(24, 82); g.bezierCurveTo(20, 52, 34, 30, 56, 28); g.moveTo(16, 90); g.quadraticCurveTo(50, 70, 86, 86); g.stroke() },
  areia: (g) => { g.beginPath(); g.arc(50, 50, 18, 0, 6.29); g.fill(); g.beginPath(); for (let i = 0; i < 12; i += 1) { const a = i * Math.PI / 6, b = 0.14, r = i % 2 ? 36 : 45; g.moveTo(50 + Math.cos(a - b) * 23, 50 + Math.sin(a - b) * 23); g.lineTo(50 + Math.cos(a) * r, 50 + Math.sin(a) * r); g.lineTo(50 + Math.cos(a + b) * 23, 50 + Math.sin(a + b) * 23) } g.fill() },
  fogo: (g) => { g.beginPath(); g.moveTo(54, 6); g.bezierCurveTo(58, 28, 84, 40, 80, 66); g.bezierCurveTo(78, 88, 62, 94, 50, 94); g.bezierCurveTo(34, 94, 20, 84, 20, 64); g.bezierCurveTo(20, 50, 30, 44, 32, 30); g.bezierCurveTo(40, 36, 42, 44, 42, 50); g.bezierCurveTo(52, 40, 56, 24, 54, 6); g.moveTo(50, 88); g.bezierCurveTo(62, 86, 66, 74, 60, 64); g.bezierCurveTo(56, 70, 52, 70, 50, 58); g.bezierCurveTo(40, 66, 34, 80, 50, 88); g.fill('evenodd') },
  tempestade: (g) => { g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); for (let k = 0; k < 2; k += 1) for (let i = 0; i <= 40; i += 1) { const a = i / 40 * 5.2 + k * Math.PI, r = 6 + i / 40 * 36, x = 50 + Math.cos(a) * r, y = 50 + Math.sin(a) * r; if (i) g.lineTo(x, y); else g.moveTo(x, y) } g.stroke() },
  pedra: (g) => { g.beginPath(); g.moveTo(4, 84); g.lineTo(30, 38); g.lineTo(39, 52); g.lineTo(56, 16); g.lineTo(76, 54); g.lineTo(82, 46); g.lineTo(97, 84); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(56, 22); g.lineTo(50, 44); g.lineTo(58, 56); g.lineTo(52, 80); g.moveTo(30, 44); g.lineTo(27, 58); g.lineTo(33, 80); g.stroke(); g.globalCompositeOperation = 'source-over' },
  ar: (g) => { g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(8, 38); g.lineTo(58, 38); g.bezierCurveTo(78, 38, 76, 12, 58, 14); g.bezierCurveTo(48, 15, 48, 26, 56, 27); g.moveTo(8, 54); g.lineTo(78, 54); g.bezierCurveTo(98, 54, 96, 30, 80, 32); g.moveTo(8, 70); g.lineTo(54, 70); g.bezierCurveTo(72, 70, 70, 94, 54, 91); g.bezierCurveTo(46, 89, 47, 81, 54, 80); g.stroke() },
  magia: (g) => { g.beginPath(); for (let i = 0; i < 8; i += 1) { const a = i * Math.PI / 4 - Math.PI / 2, r = i % 2 ? 13 : i % 4 ? 32 : 45; g.lineTo(50 + Math.cos(a) * r, 50 + Math.sin(a) * r) } g.fill(); g.beginPath(); for (const [x, y, r] of [[80, 20, 6], [20, 78, 7], [82, 80, 4]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.29) } g.fill() },
  luz: (g) => { g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(50, 58, 21, Math.PI, 0); g.fill(); g.beginPath(); for (let i = 0; i < 7; i += 1) { const a = Math.PI + i * Math.PI / 6; g.moveTo(50 + Math.cos(a) * 29, 58 + Math.sin(a) * 29); g.lineTo(50 + Math.cos(a) * (i % 2 ? 40 : 47), 58 + Math.sin(a) * (i % 2 ? 40 : 47)) } g.moveTo(8, 68); g.lineTo(92, 68); g.moveTo(22, 81); g.lineTo(78, 81); g.stroke() },
  flor: (g) => { g.beginPath(); for (let i = 0; i < 5; i += 1) { const a = i * 1.2566 - 1.57; g.moveTo(50, 50); g.ellipse(50 + Math.cos(a) * 24, 50 + Math.sin(a) * 24, 20, 14, a, 0, 6.29) } g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(50, 50, 9, 0, 6.29); g.fill(); g.globalCompositeOperation = 'source-over'; g.beginPath(); g.arc(50, 50, 5, 0, 6.29); g.fill() },
  lama: (g) => { g.beginPath(); g.moveTo(50, 8); g.bezierCurveTo(60, 32, 78, 44, 78, 64); g.bezierCurveTo(78, 82, 66, 92, 50, 92); g.bezierCurveTo(34, 92, 22, 82, 22, 64); g.bezierCurveTo(22, 44, 40, 32, 50, 8); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(50, 62, 15, 2.5, 3.6, true); g.stroke(); g.globalCompositeOperation = 'source-over' },
}

export function desenharIcone(g: Pincel, id: TemaDoReino, x: number, y: number, t: number, cor: string): void { g.save(); g.translate(x - t / 2, y - t / 2); g.scale(t / 100, t / 100); g.fillStyle = cor; g.strokeStyle = cor; g.lineJoin = 'round'; ICONES[id](g); g.restore() }

/** Escudo simples: campo na cor do reino, faixa e o ícone do tema; ou a imagem que ele escolheu. */
export function desenharBrasao(g: Pincel, r: Pick<Reino, 'id' | 'cor' | 'tema'>, x: number, y: number, t: number, imagem?: ImageBitmap | null): void {
  g.save(); g.translate(x - t / 2, y - t / 2); g.scale(t / 100, t / 100)
  const escudo = () => { g.beginPath(); g.moveTo(12, 8); g.quadraticCurveTo(50, 0, 88, 8); g.lineTo(88, 50); g.bezierCurveTo(88, 76, 66, 90, 50, 98); g.bezierCurveTo(34, 90, 12, 76, 12, 50); g.closePath() }
  escudo(); g.lineWidth = 11; g.strokeStyle = '#241c16'; g.lineJoin = 'round'; g.stroke()
  g.lineWidth = 5; g.strokeStyle = '#d9c48e'; g.stroke()
  g.save(); escudo(); g.clip(); g.fillStyle = r.cor; g.fillRect(0, 0, 100, 100)
  if (imagem) { const e = Math.max(80 / imagem.width, 96 / imagem.height); g.drawImage(imagem, 50 - imagem.width * e / 2, 50 - imagem.height * e / 2, imagem.width * e, imagem.height * e) } else {
    g.fillStyle = 'rgba(20,14,12,0.34)'; const p = r.id % 4; if (p === 0) g.fillRect(50, 0, 50, 100); else if (p === 1) g.fillRect(0, 60, 100, 40); else if (p === 2) { g.beginPath(); g.moveTo(0, 0); g.lineTo(100, 100); g.lineTo(0, 100); g.fill() } else { g.beginPath(); g.moveTo(0, 100); g.lineTo(50, 46); g.lineTo(100, 100); g.fill() }
  }
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, 0, 40, 100); g.restore()
  if (!imagem) { const tela = novaTela(100, 100), i = pincelDe(tela); desenharIcone(i, r.tema, 50, 50, 100, '#fff6df'); g.drawImage(tela, 24, 20, 52, 52) }
  g.restore()
}
