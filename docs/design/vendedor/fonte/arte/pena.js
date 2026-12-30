// A PENA: tudo o que se vê é desenhado por aqui, em curvas, com a receita do estilo da casa: cor em massa, luz de cima à esquerda, sombra
// embaixo à direita e contorno no tom escuro da própria cor, nunca preto. O desenho vira uma lista de passos, que sai no canvas (a página)
// ou em SVG (a folha de provas, sem navegador).

// ---------------------------------------------------------------- cor, em OKLab: clarear e escurecer sem sujar
const paraLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const deLinear = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)
const guardadas = new Map()
function lab(hex) {
  let x = guardadas.get(hex)
  if (x) return x
  const [r, g, b] = [1, 3, 5].map((i) => paraLinear(parseInt(hex.slice(i, i + 2), 16) / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  x = [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
  guardadas.set(hex, x)
  return x
}
function hex([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
  return `#${rgb.map((v) => Math.round(Math.min(1, Math.max(0, deLinear(Math.max(0, v)))) * 255).toString(16).padStart(2, '0')).join('')}`
}
const tons = new Map()
/** A mesma cor mais clara (d > 0, puxando para o quente) ou mais escura (d < 0, puxando para o frio). */
export function tom(cor, d) {
  const chave = `${cor}${d}`
  let x = tons.get(chave)
  if (x) return x
  const [L, a, b] = lab(cor)
  x = hex([Math.min(0.985, Math.max(0.13, L + d)), a * (d < 0 ? 1.04 : 0.95) + (d > 0 ? 0.004 : 0.002), b * (d < 0 ? 0.92 : 1) + d * 0.045])
  if (tons.size > 6000) tons.clear()
  tons.set(chave, x)
  return x
}
export function mistura(a, b, t) { const [x, y] = [lab(a), lab(b)]; return hex(x.map((v, i) => v + (y[i] - v) * t)) }
/** O contorno: a própria cor com 58% da luz, e nunca abaixo do piso do estilo. */
export function contorno(cor) { const [L, a, b] = lab(cor); return hex([Math.max(0.24, L * 0.58), a * 0.95 + 0.004, b * 0.85]) }
export const alfa = (cor, a) => `${cor}${Math.round(Math.min(1, Math.max(0, a)) * 255).toString(16).padStart(2, '0')}`

// ---------------------------------------------------------------- formas, sempre em curvas absolutas
const n = (v) => Math.round(v * 100) / 100
export const pol = (pontos, fecha = true) => `M${pontos.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}${fecha ? 'Z' : ''}`
export function liso(p, fecha = true, tensao = 1) {
  const m = p.length
  const pega = (i) => (fecha ? p[(i + m) % m] : p[Math.min(m - 1, Math.max(0, i))])
  let d = `M${n(p[0][0])} ${n(p[0][1])}`
  for (let i = 0; i < (fecha ? m : m - 1); i++) {
    const [a, b, c, e] = [pega(i - 1), pega(i), pega(i + 1), pega(i + 2)]
    const k = tensao / 6
    d += `C${n(b[0] + (c[0] - a[0]) * k)} ${n(b[1] + (c[1] - a[1]) * k)} ${n(c[0] - (e[0] - b[0]) * k)} ${n(c[1] - (e[1] - b[1]) * k)} ${n(c[0])} ${n(c[1])}`
  }
  return d + (fecha ? 'Z' : '')
}
export function elipse(cx, cy, rx, ry = rx, giro = 0) {
  const k = 0.5523
  const [co, se] = [Math.cos((giro * Math.PI) / 180), Math.sin((giro * Math.PI) / 180)]
  const q = (x, y) => `${n(cx + x * rx * co - y * ry * se)} ${n(cy + x * rx * se + y * ry * co)}`
  return `M${q(1, 0)}C${q(1, k)} ${q(k, 1)} ${q(0, 1)}C${q(-k, 1)} ${q(-1, k)} ${q(-1, 0)}C${q(-1, -k)} ${q(-k, -1)} ${q(0, -1)}C${q(k, -1)} ${q(1, -k)} ${q(1, 0)}Z`
}
/** Retângulo com cantos redondos; `r` é um número ou os quatro cantos (cima-esquerda, cima-direita, baixo-direita, baixo-esquerda). */
export function ret(x, y, w, h, r = 0) {
  const [a, b, c, d] = (Array.isArray(r) ? r : [r, r, r, r]).map((v) => Math.min(v, w / 2, h / 2))
  const k = 0.45
  return `M${n(x + a)} ${n(y)}L${n(x + w - b)} ${n(y)}C${n(x + w - b * k)} ${n(y)} ${n(x + w)} ${n(y + b * k)} ${n(x + w)} ${n(y + b)}L${n(x + w)} ${n(y + h - c)}C${n(x + w)} ${n(y + h - c * k)} ${n(x + w - c * k)} ${n(y + h)} ${n(x + w - c)} ${n(y + h)}L${n(x + d)} ${n(y + h)}C${n(x + d * k)} ${n(y + h)} ${n(x)} ${n(y + h - d * k)} ${n(x)} ${n(y + h - d)}L${n(x)} ${n(y + a)}C${n(x)} ${n(y + a * k)} ${n(x + a * k)} ${n(y)} ${n(x + a)} ${n(y)}Z`
}
/** Espelha uma metade (pontos do eixo de cima para o de baixo, pela direita) em volta de x = `eixo`. */
export const espelhar = (metade, eixo = 50) => [...metade, ...[...metade].reverse().filter(([x]) => Math.abs(x - eixo) > 0.01).map(([x, y]) => [2 * eixo - x, y])]
function caixa(d) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  let i = 0
  for (const v of d.match(/-?\d+(?:\.\d+)?/g)) {
    const num = Number(v)
    if (i++ % 2 === 0) { if (num < x0) x0 = num; if (num > x1) x1 = num } else { if (num < y0) y0 = num; if (num > y1) y1 = num }
  }
  return [x0, y0, x1, y1]
}

// ---------------------------------------------------------------- a pena
export function criarPena() {
  const passos = []
  const pena = {
    passos,
    cheio(d, tinta, o = {}) { passos.push({ t: 'c', d, tinta, op: o.op ?? 1, borrao: o.borrao ?? 0, modo: o.modo }); return pena },
    traco(d, cor, esp, o = {}) { passos.push({ t: 't', d, tinta: cor, esp, op: o.op ?? 1, ponta: o.ponta ?? 'round', trace: o.trace, borrao: o.borrao ?? 0, modo: o.modo, dx: o.dx ?? 0, dy: o.dy ?? 0 }); return pena },
    grupo(o, fn) { passos.push({ t: 'g', x: o.x ?? 0, y: o.y ?? 0, giro: o.giro ?? 0, ex: o.ex ?? 1, ey: o.ey ?? o.ex ?? 1, px: o.px ?? 0, py: o.py ?? 0, op: o.op ?? 1, corta: o.corta }); fn(pena); passos.push({ t: 'f' }); return pena },
    /** A massa da casa: gradiente do claro para o escuro, fio de luz dentro da borda de cima e contorno na própria cor. */
    volume(d, cor, o = {}) {
      const [x0, y0, x1, y1] = caixa(d)
      const f = o.forca ?? 1
      const larg = o.larg ?? Math.min(6, Math.max(1.4, Math.min(x1 - x0, y1 - y0) * 0.13))
      pena.cheio(d, linear(x0, y0, x0 + (x1 - x0) * 0.75, y1, [[0, tom(cor, 0.055 * f)], [0.5, cor], [1, tom(cor, -0.075 * f)]]))
      if (o.dentro || larg > 0) {
        pena.grupo({ corta: d }, () => {
          if (o.dentro) o.dentro(pena)
          if (larg > 0) {
            pena.traco(d, tom(cor, -0.15), larg * 1.7, { op: 0.42 * f, dx: -larg * 0.42, dy: -larg * 0.5 })
            pena.traco(d, tom(cor, 0.17), larg * 0.9, { op: 0.6 * f, dx: larg * 0.42, dy: larg * 0.45 })
          }
        })
      }
      if (o.esp !== 0) pena.traco(d, o.contorno ?? contorno(cor), o.esp ?? 1.7)
      return pena
    },
    /** Sombra que a coisa deita embaixo dela. */
    chao(cx, cy, rx, ry, op = 0.3) { return pena.cheio(elipse(cx, cy, rx, ry), radial(cx, cy, rx, [[0, alfa('#2c1f1c', op)], [0.6, alfa('#2c1f1c', op * 0.6)], [1, alfa('#2c1f1c', 0)]])) },
    /** Brilho curto de coisa polida. */
    brilho(d, esp = 1.6, op = 0.7, cor = '#fffaf0') { return pena.traco(d, cor, esp, { op }) },
  }
  return pena
}
export const linear = (x1, y1, x2, y2, paradas) => ({ g: 'l', p: [x1, y1, x2, y2], s: paradas })
export const radial = (cx, cy, r, paradas) => ({ g: 'r', p: [cx, cy, r], s: paradas })

/** Veio de madeira dentro de uma forma: riscos compridos, quase paralelos, com um nó de vez em quando. */
export function veios(pena, x, y, w, h, cor, r, o = {}) {
  const deitado = o.deitado ?? w > h
  const [comp, larg] = deitado ? [w, h] : [h, w]
  const quantos = o.n ?? Math.max(2, Math.round(larg / 9))
  for (let i = 0; i < quantos; i++) {
    const base = ((i + 0.5 + (r() - 0.5) * 0.7) / quantos) * larg
    const pts = []
    for (let k = 0; k <= 5; k++) { const ao = (k / 5) * comp; const de = base + (r() - 0.5) * larg * 0.06; pts.push(deitado ? [x + ao, y + de] : [x + de, y + ao]) }
    pena.traco(liso(pts, false), tom(cor, r() < 0.6 ? -0.09 : 0.06), 0.8 + r() * 1.3, { op: 0.25 + r() * 0.3 })
  }
  if (r() < (o.no ?? 0.35)) {
    const [cx, cy] = [x + w * (0.2 + r() * 0.6), y + h * (0.25 + r() * 0.5)]
    const [rx, ry] = deitado ? [7, 3.2] : [3.2, 7]
    pena.traco(elipse(cx, cy, rx, ry), tom(cor, -0.12), 1.1, { op: 0.5 }).cheio(elipse(cx, cy, rx * 0.45, ry * 0.45), tom(cor, -0.13), { op: 0.55 })
  }
}

// ---------------------------------------------------------------- saídas
const caminhos = new Map()
function caminho(d) {
  let c = caminhos.get(d)
  if (c === undefined) { c = new Path2D(d); if (caminhos.size > 3000) caminhos.clear(); caminhos.set(d, c) }
  return c
}
function tintaDoCanvas(ctx, t) {
  if (typeof t === 'string') return t
  const g = t.g === 'l' ? ctx.createLinearGradient(...t.p) : ctx.createRadialGradient(t.p[0], t.p[1], 0, t.p[0], t.p[1], t.p[2])
  for (const [onde, cor] of t.s) g.addColorStop(onde, cor)
  return g
}
/** Pinta os passos num canvas. `fixo`: guarda as curvas (cenário e mercadoria); o vendedor muda a cada quadro e não guarda. */
export function noCanvas(ctx, passos, fixo = false) {
  const pilha = []
  let op = 1
  for (const p of passos) {
    if (p.t === 'g') {
      pilha.push(op)
      op *= p.op
      ctx.save()
      ctx.translate(p.x + p.px, p.y + p.py)
      if (p.giro) ctx.rotate((p.giro * Math.PI) / 180)
      if (p.ex !== 1 || p.ey !== 1) ctx.scale(p.ex, p.ey)
      ctx.translate(-p.px, -p.py)
      if (p.corta) ctx.clip(fixo ? caminho(p.corta) : new Path2D(p.corta))
      continue
    }
    if (p.t === 'f') { ctx.restore(); op = pilha.pop(); continue }
    ctx.globalAlpha = op * p.op
    if (p.modo) ctx.globalCompositeOperation = p.modo
    if (p.borrao) ctx.filter = `blur(${p.borrao}px)`
    const c = fixo ? caminho(p.d) : new Path2D(p.d)
    if (p.t === 'c') { ctx.fillStyle = tintaDoCanvas(ctx, p.tinta); ctx.fill(c) }
    else {
      ctx.strokeStyle = tintaDoCanvas(ctx, p.tinta)
      ctx.lineWidth = p.esp
      ctx.lineCap = p.ponta
      ctx.lineJoin = 'round'
      if (p.trace) ctx.setLineDash(p.trace)
      if (p.dx || p.dy) { ctx.translate(p.dx, p.dy); ctx.stroke(c); ctx.translate(-p.dx, -p.dy) } else ctx.stroke(c)
      if (p.trace) ctx.setLineDash([])
    }
    if (p.modo) ctx.globalCompositeOperation = 'source-over'
    if (p.borrao) ctx.filter = 'none'
  }
  ctx.globalAlpha = 1
}

const MODOS = { multiply: 'multiply', screen: 'screen', overlay: 'overlay', 'soft-light': 'soft-light' }
/** Os mesmos passos em SVG, para conferir o desenho sem abrir navegador. */
export function emSvg(passos, w, h, fundo = '') {
  const defs = []
  let corpo = ''
  const tinta = (t) => {
    if (typeof t === 'string') return t
    const id = `t${defs.length}`
    const paradas = t.s.map(([o, c]) => `<stop offset="${o}" stop-color="${c.slice(0, 7)}" stop-opacity="${c.length > 7 ? parseInt(c.slice(7), 16) / 255 : 1}"/>`).join('')
    defs.push(t.g === 'l' ? `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${t.p[0]}" y1="${t.p[1]}" x2="${t.p[2]}" y2="${t.p[3]}">${paradas}</linearGradient>` : `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${t.p[0]}" cy="${t.p[1]}" r="${t.p[2]}">${paradas}</radialGradient>`)
    return `url(#${id})`
  }
  const cor = (c) => (c.startsWith('#') && c.length > 7 ? [c.slice(0, 7), parseInt(c.slice(7), 16) / 255] : [c, 1])
  for (const p of passos) {
    if (p.t === 'g') {
      const tr = `translate(${p.x + p.px} ${p.y + p.py}) rotate(${p.giro}) scale(${p.ex} ${p.ey}) translate(${-p.px} ${-p.py})`
      let corta = ''
      if (p.corta) { const id = `c${defs.length}`; defs.push(`<clipPath id="${id}"><path d="${p.corta}"/></clipPath>`); corta = ` clip-path="url(#${id})"` }
      corpo += `<g transform="${tr}" opacity="${p.op}"${corta}>`
      continue
    }
    if (p.t === 'f') { corpo += '</g>'; continue }
    let filtro = ''
    if (p.borrao) { const id = `b${defs.length}`; defs.push(`<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${p.borrao}"/></filter>`); filtro = ` filter="url(#${id})"` }
    const modo = p.modo ? ` style="mix-blend-mode:${MODOS[p.modo]}"` : ''
    const [c, a] = cor(tinta(p.tinta))
    corpo += p.t === 'c' ? `<path d="${p.d}" fill="${c}" opacity="${p.op * a}"${filtro}${modo}/>`
      : `<path d="${p.d}" fill="none" stroke="${c}" stroke-width="${p.esp}" stroke-linecap="${p.ponta}" stroke-linejoin="round" opacity="${p.op * a}"${p.trace ? ` stroke-dasharray="${p.trace.join(' ')}"` : ''}${p.dx || p.dy ? ` transform="translate(${p.dx} ${p.dy})"` : ''}${filtro}${modo}/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs.join('')}</defs>${fundo}${corpo}</svg>`
}
