/** Os desenhos avulsos: símbolos de mapa, serra a bico de pena, redemoinho, furacão e o monstro do mar. */
import { acaso, sorte } from '../../regras/mundo/base'
import type { Disco } from '../../regras/mundo/tipos'
import type { TipoDeLugar } from '../../types/mapa/mundo'
import { type Cor, type Pincel, css, rgb } from './cores'
import type { EstiloDoPintor, FormaDeSerra } from './tipos'

/** Símbolo pequeno de cada lugar, para os estilos que não desenham castelo. */
export function simbolo(g: Pincel, estilo: EstiloDoPintor, tipo: TipoDeLugar, x: number, y: number, t: number): void {
  const claro = estilo.base === 'papel' ? '#fbefd2' : '#ffffff', escuro = estilo.base === 'papel' ? '#241a12' : estilo.natural ? '#1a2444' : estilo.base === 'reino' ? '#6e1f1b' : '#231d1d'
  g.save(); g.translate(x, y); g.lineWidth = Math.max(0.7, t * 0.26); g.strokeStyle = claro; g.fillStyle = escuro; g.lineJoin = 'round'
  const disco = (q: number) => { g.beginPath(); g.arc(0, 0, q, 0, 6.29) }
  if (tipo === 'capital') { disco(t); g.stroke(); g.fill(); g.fillStyle = claro; disco(t * 0.66); g.fill(); g.fillStyle = estilo.base === 'altitude' ? '#b32a22' : escuro; g.beginPath(); for (let i = 0; i < 10; i += 1) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? t * 0.24 : t * 0.6; g.lineTo(Math.cos(a) * q, Math.sin(a) * q) } g.fill() }
  else if (tipo === 'cidade') { g.beginPath(); g.rect(-t * 0.8, -t * 0.8, t * 1.6, t * 1.6); g.stroke(); g.fill() }
  else if (tipo === 'porto') { disco(t * 0.95); g.stroke(); g.fill(); g.strokeStyle = claro; g.lineWidth = t * 0.2; g.beginPath(); g.moveTo(0, -t * 0.55); g.lineTo(0, t * 0.5); g.moveTo(-t * 0.5, t * 0.08); g.quadraticCurveTo(-t * 0.4, t * 0.56, 0, t * 0.52); g.quadraticCurveTo(t * 0.4, t * 0.56, t * 0.5, t * 0.08); g.moveTo(-t * 0.28, -t * 0.28); g.lineTo(t * 0.28, -t * 0.28); g.stroke() }
  else if (tipo === 'fortaleza') { g.beginPath(); g.moveTo(-t, t * 0.8); g.lineTo(-t, -t * 0.8); g.lineTo(-t * 0.5, -t * 0.8); g.lineTo(-t * 0.5, -t * 0.35); g.lineTo(-t * 0.22, -t * 0.35); g.lineTo(-t * 0.22, -t * 0.8); g.lineTo(t * 0.22, -t * 0.8); g.lineTo(t * 0.22, -t * 0.35); g.lineTo(t * 0.5, -t * 0.35); g.lineTo(t * 0.5, -t * 0.8); g.lineTo(t, -t * 0.8); g.lineTo(t, t * 0.8); g.closePath(); g.stroke(); g.fill() }
  else if (tipo === 'vila') { disco(t); g.stroke(); g.fill() }
  else if (tipo === 'ruina') { g.beginPath(); for (const [a, h] of [[-0.8, 0.5], [-0.1, 1], [0.6, 0.72]]) g.rect(t * a, t * (0.8 - h * 1.5), t * 0.36, t * h * 1.5); g.stroke(); g.fill() }
  else if (tipo === 'mina') { g.strokeStyle = claro; g.lineWidth = t * 0.62; g.lineCap = 'round'; const c = () => { g.beginPath(); g.moveTo(-t * 0.7, t * 0.8); g.lineTo(t * 0.5, -t * 0.5); g.moveTo(t * 0.7, t * 0.8); g.lineTo(-t * 0.5, -t * 0.5); g.moveTo(-t * 0.9, -t * 0.2); g.quadraticCurveTo(-t * 0.6, -t * 0.8, 0, -t * 0.8); g.stroke() }; c(); g.strokeStyle = escuro; g.lineWidth = t * 0.28; c() }
  else if (tipo === 'torre') { g.beginPath(); g.moveTo(-t * 0.42, t); g.lineTo(-t * 0.42, -t * 0.4); g.lineTo(0, -t * 1.2); g.lineTo(t * 0.42, -t * 0.4); g.lineTo(t * 0.42, t); g.closePath(); g.stroke(); g.fill() }
  else if (tipo === 'templo') { g.beginPath(); g.moveTo(-t, -t * 0.3); g.lineTo(0, -t); g.lineTo(t, -t * 0.3); g.closePath(); g.rect(-t * 0.8, -t * 0.1, t * 0.34, t); g.rect(-t * 0.17, -t * 0.1, t * 0.34, t); g.rect(t * 0.46, -t * 0.1, t * 0.34, t); g.stroke(); g.fill() }
  else { g.fillStyle = claro; g.strokeStyle = escuro; g.beginPath(); g.moveTo(0, -t * 1.1); g.lineTo(t * 0.72, 0); g.lineTo(0, t * 1.1); g.lineTo(-t * 0.72, 0); g.closePath(); g.fill(); g.stroke() }
  g.restore()
}

/** Serra a bico de pena: contorno, fio da crista e hachura só do lado da sombra. */
export function serraDePena(g: Pincel, x: number, y: number, t: number, v: number, forma: FormaDeSerra, estilo: EstiloDoPintor): void {
  const s = sorte(v * 97 + Math.round(t)), h = t * (forma === 'colina' ? 0.36 : 0.74), tinta = estilo.costa || '#2b2623', topo = [x + t * s.entre(-0.07, 0.07), y - h], pe = [[x - t * 0.5, y], [x + t * 0.5, y + t * 0.02]]
  const lado = (a: Cor, b: Cor, n: number): Cor[] => { const p = [a]; for (let i = 1; i < n; i += 1) { const u = i / n; p.push([a[0] + (b[0] - a[0]) * u + s.entre(-0.03, 0.03) * t, a[1] + (b[1] - a[1]) * u ** 0.86 + s.entre(-0.03, 0.03) * t]) } p.push(b); return p }
  const E = lado(topo, pe[0], 6), D = lado(topo, pe[1], 6), C = lado(topo, [x + t * 0.08, y + t * 0.03], 5)
  g.lineJoin = 'round'; g.lineCap = 'round'
  g.fillStyle = 'rgba(247,240,222,0.92)'; g.beginPath(); E.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); [...D].reverse().forEach(([a, b]) => g.lineTo(a, b)); g.fill()
  g.fillStyle = 'rgba(92,78,72,0.4)'; g.beginPath(); C.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); [...D].reverse().forEach(([a, b]) => g.lineTo(a, b)); g.fill()
  g.strokeStyle = tinta; g.lineWidth = Math.max(0.7, t * 0.026); g.beginPath(); [...E].reverse().forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); D.forEach(([a, b]) => g.lineTo(a, b)); g.stroke()
  g.lineWidth *= 0.7; g.beginPath(); C.slice(0, 5).forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); for (let i = 1; i < 6; i += 1) { const u = i / 6, a = D[Math.min(6, i)], b = C[Math.min(5, i)]; g.moveTo(a[0], a[1]); g.lineTo(a[0] + (b[0] - a[0]) * 0.62, a[1] + (b[1] - a[1]) * 0.62 + t * 0.09 * u) } for (const q of [2, 4]) { g.moveTo(E[q][0], E[q][1]); g.lineTo(E[q][0] + t * 0.07, E[q][1] + t * 0.09) } g.stroke()
}

/** Redemoinho mágico: braços de luz em espiral e ilhas de cristal no meio. */
export function desenharRedemoinho(g: Pincel, c: Disco, estilo: EstiloDoPintor, semente: number): void {
  const papel = !estilo.bonito && !estilo.natural, cor: Cor = estilo.base === 'papel' ? [92, 56, 30] : papel ? [80, 60, 110] : [150, 92, 230], claro: Cor = papel ? cor : [226, 190, 255]
  g.save(); g.translate(c.x, c.y); g.scale(1, 0.84); g.lineCap = 'round'
  if (!papel) { const b = g.createRadialGradient(0, 0, 0, 0, 0, c.r); b.addColorStop(0, 'rgba(206,150,255,0.95)'); b.addColorStop(0.28, 'rgba(120,58,200,0.8)'); b.addColorStop(0.68, 'rgba(58,30,120,0.5)'); b.addColorStop(1, 'rgba(30,24,80,0)'); g.fillStyle = b; g.beginPath(); g.arc(0, 0, c.r, 0, 6.29); g.fill() }
  for (let k = 0; k < 9; k += 1) for (const [l, a, q] of papel ? [[0.8, 0.8, cor]] as const : [[4.6, 0.16, cor], [1.1, 0.72, claro]] as const) {
    g.strokeStyle = css(q, a); g.beginPath(); const f = k / 9 * 6.283, longo = 0.72 + acaso(semente, k, 5) * 0.28
    for (let i = 0; i <= 34; i += 1) { const u = i / 34, t = f + u * 3.1, d = c.r * (0.1 + u * 0.88 * longo) + Math.sin(u * 9 + k) * c.r * 0.012; g.lineWidth = l; if (i) g.lineTo(Math.cos(t) * d, Math.sin(t) * d); else g.moveTo(Math.cos(t) * d, Math.sin(t) * d) } g.stroke()
  }
  if (estilo.bonito) for (let i = 0; i < 5; i += 1) {
    const a = i * 2.4 + acaso(semente, i, 8), d = i ? c.r * (0.24 + acaso(semente, i, 9) * 0.26) : 0, x = Math.cos(a) * d, y = Math.sin(a) * d, t = c.r * (i ? 0.13 : 0.25)
    g.fillStyle = '#2a2140'; g.beginPath(); g.ellipse(x, y + t * 0.3, t * 0.9, t * 0.4, 0, 0, 6.29); g.fill(); g.fillStyle = '#5a4a80'; g.beginPath(); g.ellipse(x, y + t * 0.12, t * 0.86, t * 0.34, 0, 0, 6.29); g.fill()
    for (const [dx, h, w] of [[-0.38, 0.9, 0.2], [0.36, 0.75, 0.18], [0, 1.6, 0.26]]) { g.fillStyle = '#6d3fb0'; g.beginPath(); g.moveTo(x + dx * t, y - h * t); g.lineTo(x + (dx + w) * t, y); g.lineTo(x + dx * t, y + t * 0.1); g.fill(); g.fillStyle = '#d9b4ff'; g.beginPath(); g.moveTo(x + dx * t, y - h * t); g.lineTo(x + (dx - w) * t, y); g.lineTo(x + dx * t, y + t * 0.1); g.fill() }
  }
  g.restore()
}
/** Furacão: nuvem em espiral com o olho limpo. */
export function desenharFuracao(g: Pincel, c: Disco, estilo: EstiloDoPintor): void {
  g.save(); g.translate(c.x, c.y)
  if (estilo.base === 'papel' || estilo.base === 'altitude' || estilo.base === 'reino') { g.strokeStyle = css(rgb(estilo.costa || '#333333'), 0.65); g.lineWidth = 1; for (let k = 0; k < 4; k += 1) { g.beginPath(); for (let i = 0; i <= 30; i += 1) { const u = i / 30, t = k * 1.571 + u * 3.6, d = c.r * (0.1 + 0.72 * u); if (i) g.lineTo(Math.cos(t) * d, Math.sin(t) * d); else g.moveTo(Math.cos(t) * d, Math.sin(t) * d) } g.stroke() } g.restore(); return }
  const s = sorte(41); for (let k = 0; k < 260; k += 1) { const u = s() ** 0.75, braco = Math.floor(s() * 3), t = braco * 2.094 + u * 4.4 + s.entre(-0.42, 0.42), d = c.r * (0.13 + u * 0.82), x = Math.cos(t) * d, y = Math.sin(t) * d, q = c.r * (0.05 + 0.1 * (1 - u) * s() + 0.03), b = g.createRadialGradient(x, y, 0, x, y, q); b.addColorStop(0, `rgba(248,252,255,${0.5 * (1 - u * 0.65)})`); b.addColorStop(1, 'rgba(220,234,246,0)'); g.fillStyle = b; g.beginPath(); g.arc(x, y, q, 0, 6.29); g.fill() }
  const b = g.createRadialGradient(0, 0, 0, 0, 0, c.r * 0.12); b.addColorStop(0, 'rgba(24,70,110,0.95)'); b.addColorStop(0.7, 'rgba(24,70,110,0.7)'); b.addColorStop(1, 'rgba(24,70,110,0)'); g.fillStyle = b; g.beginPath(); g.arc(0, 0, c.r * 0.12, 0, 6.29); g.fill(); g.restore()
}
/** Serpente do mar: a cabeça com crista, três voltas do corpo saindo da água e a ponta do rabo. */
export function desenharMonstro(g: Pincel, x: number, y: number, t: number, estilo: EstiloDoPintor): void {
  const papel = !estilo.bonito && !estilo.natural, tinta = papel ? css(rgb(estilo.costa || '#3a2c20'), 0.9) : '#123a3a', corpo = papel ? css(rgb(estilo.mar.raso), 1) : '#4c9682', barriga = papel ? null : '#a9d8b4'
  g.save(); g.translate(x, y); g.scale(t / 100, t / 100); g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = 2.6; g.strokeStyle = tinta
  const volta = (cx: number, R: number, e: number) => {
    g.fillStyle = corpo; g.beginPath(); g.arc(cx, 0, R, Math.PI, 0); g.lineTo(cx + R - e, 0); g.arc(cx, 0, R - e, 0, Math.PI, true); g.closePath(); g.fill()
    if (barriga) { g.fillStyle = barriga; g.beginPath(); g.arc(cx, 0, R - e * 0.62, Math.PI, 0); g.lineTo(cx + R - e, 0); g.arc(cx, 0, R - e, 0, Math.PI, true); g.closePath(); g.fill() }
    g.beginPath(); g.arc(cx, 0, R, Math.PI, 0); g.moveTo(cx - R + e, 0); g.arc(cx, 0, R - e, Math.PI, 0); g.stroke()
    g.beginPath(); for (let i = 1; i < 6; i += 1) { const a = Math.PI + i * Math.PI / 6; g.moveTo(cx + Math.cos(a - 0.12) * R, Math.sin(a - 0.12) * R); g.lineTo(cx + Math.cos(a) * (R + 5), Math.sin(a) * (R + 5)); g.lineTo(cx + Math.cos(a + 0.12) * R, Math.sin(a + 0.12) * R) } g.fillStyle = tinta; g.fill()
  }
  volta(28, 12, 8); volta(2, 17, 11)
  // Pescoço em S, cabeça virada para a esquerda e boca aberta.
  g.fillStyle = corpo; g.beginPath(); g.moveTo(-40, 0); g.bezierCurveTo(-46, -22, -22, -28, -30, -42); g.bezierCurveTo(-34, -50, -48, -48, -60, -40); g.lineTo(-58, -36); g.lineTo(-46, -37); g.lineTo(-57, -31); g.bezierCurveTo(-48, -28, -42, -32, -40, -36); g.bezierCurveTo(-40, -26, -62, -18, -53, 0); g.closePath(); g.fill(); g.stroke()
  g.fillStyle = tinta; g.beginPath(); g.moveTo(-32, -46); g.lineTo(-22, -54); g.lineTo(-26, -42); g.lineTo(-17, -44); g.lineTo(-26, -34); g.closePath(); g.fill(); g.beginPath(); g.arc(-43, -42, 1.9, 0, 6.29); g.fill()
  g.fillStyle = corpo; g.beginPath(); g.moveTo(46, 0); g.quadraticCurveTo(46, -14, 58, -20); g.lineTo(54, -26); g.lineTo(70, -24); g.lineTo(64, -11); g.lineTo(61, -16); g.quadraticCurveTo(53, -10, 53, 0); g.closePath(); g.fill(); g.stroke()
  g.strokeStyle = papel ? tinta : 'rgba(214,244,242,0.85)'; g.lineWidth = 1.8; for (const [a, l] of [[-46, 13], [-12, 8], [16, 6], [38, 7], [50, 9]]) { g.beginPath(); g.moveTo(a - l, 2.5); g.quadraticCurveTo(a, -1, a + l, 2.5); g.moveTo(a - l * 0.6, 6.5); g.quadraticCurveTo(a, 4, a + l * 0.6, 6.5); g.stroke() }
  g.restore()
}
/** Cratera de mar: paredões em degraus que descem até o escuro. */
export function desenharCratera(g: Pincel, c: Disco, estilo: EstiloDoPintor): void {
  const papel = estilo.base === 'papel' || estilo.base === 'reino', fundo = papel ? [52, 34, 20] : [3, 14, 28], traco = papel ? css(rgb(estilo.costa || '#2a211a'), 0.5) : css(rgb(estilo.mar.beira), 0.4)
  g.save(); g.translate(c.x, c.y); g.lineJoin = 'round'
  const volta = (f: number, k: number) => { g.beginPath(); for (let i = 0; i <= 60; i += 1) { const a = i / 60 * Math.PI * 2, d = c.r * f * (1 + Math.sin(a * 5 + k * 2.1) * 0.02 + Math.sin(a * 9 + k) * 0.024 + Math.sin(a * 17 + k * 3) * 0.012), x = Math.cos(a) * d, y = Math.sin(a) * d * 0.94 + k * c.r * 0.018; if (i) g.lineTo(x, y); else g.moveTo(x, y) } g.closePath() }
  ;[[0.93, 0.26], [0.76, 0.34], [0.58, 0.44], [0.4, 0.6]].forEach(([f, a], k) => {
    volta(f, k); g.fillStyle = css(fundo, a); g.fill(); g.strokeStyle = traco; g.lineWidth = 1.1; g.stroke()
    g.strokeStyle = css(fundo, papel ? 0.32 : 0.5); g.lineWidth = 0.7; g.beginPath(); for (let i = 0; i < 64; i += 1) { const t = i / 64 * Math.PI * 2 + k, l = 0.045 + acaso(7, i, k) * 0.06; g.moveTo(Math.cos(t) * c.r * f, Math.sin(t) * c.r * f * 0.94 + k * c.r * 0.018); g.lineTo(Math.cos(t) * c.r * (f - l), Math.sin(t) * c.r * (f - l) * 0.94 + k * c.r * 0.018) } g.stroke()
  })
  g.restore()
}
