/**
 * O TERRENO: de onde vêm a costa, as serras e as ilhas. Cada continente é uma placa que anda para um lado: na frente dela
 * nasce a cordilheira comprida e, no mar, o arco de ilhas; atrás ficam as planícies, os golfos e as penínsulas.
 * O nível do mar sai da conta das áreas, por isso "quanto de mar" é sempre o que foi pedido. O que ele desenha à mão entra
 * depois do nível: nenhum outro canto do mundo se mexe.
 */
import type { EscolhasDoMundo, GestoDoMundo } from '../../types/mapa/mundo'
import type { Ruido, Sorte } from './base'
import type { Disco, Serra } from './tipos'
import { ALT, FINA, LARG, acaso, amostra, contornos, cortarCantos, criarRuido, distancias, entre, noTraco, repartir, sorte, suave } from './base'

const MARGEM = 92

type Ponto = [number, number]
interface Bola { x: number; y: number; r: number; a: number }
interface Braco { pts: number[]; r: number }
interface Golfo extends Braco { fundo: number }
interface SerraDaPlaca { pts: number[]; largura: number; altura: number }
interface Placa { cx: number; cy: number; R: number; espinha: Ponto[]; lobos: Bola[]; peninsulas: Braco[]; golfos: Golfo[]; serras: SerraDaPlaca[] }
interface IlhaSolta { x: number; y: number; r: number; a: number; longa: number }
export interface Pedaco { id: number; terra: boolean; area: number; borda: boolean; x: number; y: number }
export interface Especiais { crateras: Disco[]; redemoinho: Disco[]; furacao: Disco[] }
export interface Terreno { nota: Float32Array; serras: Serra[]; lugares: Especiais; ruido: Ruido; ruidoB: Ruido }

/** Espalha `n` centros na folha e afasta uns dos outros. */
function centros(s: Sorte, n: number, mundi: boolean) {
  const p: Ponto[] = []
  for (let i = 0; i < n; i += 1) p.push([s.entre(0.12, 0.88) * LARG, s.entre(mundi ? 0.2 : 0.18, 0.82) * ALT])
  for (let v = 0; v < 60; v += 1) for (const a of p) {
    let fx = 0, fy = 0
    for (const b of p) { if (a === b) continue; const dx = a[0] - b[0], dy = (a[1] - b[1]) * 1.15, d = Math.hypot(dx, dy) || 1; const f = 9e5 / (d * d * d); fx += dx * f; fy += dy * f }
    a[0] = entre(a[0] + entre(fx, -26, 26), LARG * 0.17, LARG * 0.83); a[1] = entre(a[1] + entre(fy, -20, 20), ALT * 0.22, ALT * 0.78)
  }
  return p
}

/** O esqueleto de um continente: a espinha, os lobos, as penínsulas, a serra da frente e a do meio. */
function placa(s: Sorte, cx: number, cy: number, rx: number, ry: number): Placa {
  const n = s.inteiro(4, 6)
  let ang = s() * Math.PI * 2
  const esp: Ponto[] = [[0, 0]]
  for (let i = 1; i < n; i += 1) { ang += s.entre(-0.95, 0.95); const [x, y] = esp[i - 1]; esp.push([x + Math.cos(ang), y + Math.sin(ang)]) }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (const [x, y] of esp) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  const mx = Math.max(x1 - x0, 1.1), my = Math.max(y1 - y0, 1.1)
  const R = Math.min(rx, ry)
  const espinha = esp.map(([x, y]): Ponto => [cx + ((x - (x0 + x1) / 2) / mx) * 2 * (rx - R * 0.42), cy + ((y - (y0 + y1) / 2) / my) * 2 * (ry - R * 0.42)])
  const lobos = espinha.map(([x, y], i) => ({ x, y, r: R * s.entre(0.4, 0.68) * (i === 0 || i === n - 1 ? 0.8 : 1), a: 1 }))
  for (let i = 0; i < n - 1; i += 1) lobos.push({ x: (espinha[i][0] + espinha[i + 1][0]) / 2, y: (espinha[i][1] + espinha[i + 1][1]) / 2, r: R * s.entre(0.36, 0.52), a: 1 })
  const frente = s() < 0.5 ? 1 : -1
  const peninsulas: Braco[] = []
  for (let i = 0, q = s.inteiro(3, 5); i < q; i += 1) {
    const k = s.inteiro(0, n - 2), t = s(), [ax, ay] = espinha[k], [bx, by] = espinha[k + 1]
    const x = ax + (bx - ax) * t, y = ay + (by - ay) * t
    const a = Math.atan2(by - ay, bx - ax) + (s() < 0.5 ? 1 : -1) * s.entre(0.7, 1.9), L = R * s.entre(0.75, 1.15)
    const curva = s.entre(-0.7, 0.7), pts: number[] = []
    for (let j = 0; j <= 6; j += 1) { const u = j / 6; pts.push(x + Math.cos(a + curva * u) * L * u, y + Math.sin(a + curva * u) * L * u) }
    peninsulas.push({ pts, r: R * s.entre(0.13, 0.24) })
  }
  // Golfos: o mar entra fundo, de fora para dentro, e afina. São eles que tiram a cara de mancha redonda.
  const golfos: Golfo[] = []
  for (let i = 0, q = s.inteiro(3, 5), a0 = s() * 6.28; i < q; i += 1) {
    const a = a0 + (i / q) * Math.PI * 2 + s.entre(-0.45, 0.45), curva = s.entre(-0.5, 0.5), pts: number[] = [], funda = s.entre(0.28, 0.72)
    for (let j = 0; j <= 5; j += 1) { const u = j / 5, d = funda + (1.25 - funda) * u; pts.push(cx + Math.cos(a + curva * (1 - u)) * rx * d, cy + Math.sin(a + curva * (1 - u)) * ry * d) }
    golfos.push({ pts, r: R * s.entre(0.15, 0.3), fundo: s.entre(0.8, 1.5) })
  }
  // A serra da frente corre ao lado da espinha, perto da costa para onde a placa anda; a do meio atravessa e se desmancha.
  const serras: SerraDaPlaca[] = []
  const lado = (desvio: number, de: number, ate: number) => {
    const pts: number[] = []
    for (let j = de; j <= ate; j += 1) {
      const a = espinha[Math.max(0, j - 1)], b = espinha[Math.min(n - 1, j + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      pts.push(espinha[j][0] - ((b[1] - a[1]) / d) * desvio, espinha[j][1] + ((b[0] - a[0]) / d) * desvio)
    }
    return pts
  }
  serras.push({ pts: lado(frente * R * s.entre(0.26, 0.36), 0, n - 1), largura: s.entre(46, 62), altura: s.entre(0.88, 1) })
  const k = s.inteiro(1, n - 2), [ex, ey] = espinha[k], a = Math.atan2(espinha[k + 1][1] - espinha[k - 1][1], espinha[k + 1][0] - espinha[k - 1][0]) + Math.PI / 2 + s.entre(-0.5, 0.5)
  const L = R * s.entre(0.55, 0.85)
  serras.push({ pts: [ex + Math.cos(a) * L * -0.15 * frente, ey + Math.sin(a) * L * -0.15 * frente, ex - Math.cos(a) * L * 0.5 * frente, ey - Math.sin(a) * L * 0.5 * frente + s.entre(-30, 30), ex - Math.cos(a + 0.35) * L * frente, ey - Math.sin(a + 0.35) * L * frente], largura: s.entre(34, 46), altura: s.entre(0.62, 0.84) })
  const maior = peninsulas.reduce((m, p) => (p.r > m.r ? p : m))
  serras.push({ pts: maior.pts.slice(4), largura: 26, altura: s.entre(0.5, 0.72) })
  return { cx, cy, R, espinha, lobos, peninsulas, golfos, serras }
}

/** Torce o traço com ruído e o reparte: nenhuma serra nasce reta. */
function torcer(pts: number[], ruido: Ruido, forca: number, k: number): Float32Array {
  const liso = repartir(cortarCantos(new Float32Array(pts), 3, false), 22)
  const saida = new Float32Array(liso.length)
  for (let i = 0; i < liso.length; i += 2) {
    saida[i] = liso[i] + ruido.fbm(liso[i] / 170 + k, liso[i + 1] / 170, 3) * forca
    saida[i + 1] = liso[i + 1] + ruido.fbm(liso[i] / 170 - k, liso[i + 1] / 170 + 40, 3) * forca
  }
  return saida
}

/** O quanto o canto da folha afunda, para sobrar mar em volta. `borda` deixa o continente sair pela folha. */
function daBorda(x: number, y: number, borda: string): number {
  const oeste = borda === 'oeste' ? 999 : x, leste = borda === 'leste' ? 999 : LARG - x, norte = borda === 'norte' ? 999 : y, sul = borda === 'sul' ? 999 : ALT - y
  return 1 - suave(MARGEM * 0.4, MARGEM * 3.4, Math.min(oeste, leste, norte, sul))
}

export function fazerTerreno(semente: number, e: EscolhasDoMundo, gestos: readonly GestoDoMundo[] = []): Terreno {
  const s = sorte(semente)
  const ruido = criarRuido(embaralhado(semente, 1)), ruidoB = criarRuido(embaralhado(semente, 2))
  const { w, h, passo } = FINA
  const mundi = e.tamanho === 'mundi'
  const quantos = e.continentes
  const cs: Ponto[] = quantos === 1 ? [[LARG * 0.5, ALT * 0.5]] : centros(s, quantos, mundi)
  const placas = cs.map(([x, y], i) => {
    if (quantos === 1) return placa(s, x + (e.borda === 'leste' ? 160 : e.borda === 'oeste' ? -160 : 0), y, LARG * 0.42, ALT * 0.41)
    let perto = Infinity
    cs.forEach(([a, b], j) => { if (i !== j) perto = Math.min(perto, Math.hypot(a - x, (b - y) * 1.1)) })
    const R = entre(perto * 0.56, 130, 430) * s.entre(0.8, 1.12)
    return placa(s, x, y, Math.min(R * s.entre(0.95, 1.35), Math.min(x, LARG - x) - 40), Math.min(R, Math.min(y, ALT - y) - 40))
  })
  const forca = e.montanhas
  const serras: Serra[] = placas.flatMap((p, i) => p.serras.filter((_, j) => j === 0 || forca > (j === 1 ? 0.25 : 0.45)).map((r, j) => ({
    id: `serra-da-placa-${i}-${p.serras.indexOf(r)}`, pts: torcer(r.pts, ruido, 78 * Math.min(1, p.R / 420), i * 3 + j), largura: r.largura * (0.72 + forca * 0.6) * entre(p.R / 480, 0.55, 1), altura: r.altura * (0.6 + forca * 0.5), propria: true,
  })))

  // 1. A nota de cada ponto: perto dos lobos é terra, longe é mar. As coordenadas são torcidas antes, e o ruído recorta. A forma
  // grande sai numa malha de 8 u; só o recorte fino, e só perto da costa, é feito célula por célula.
  const nota = new Float32Array(w * h)
  const Rm = placas.reduce((m, p) => m + p.R, 0) / placas.length
  const fr = 1 / (Rm * 0.9), fg = 1 / entre(Rm * 0.62, 110, 300), aT = Rm * 0.32, recorte = e.recorte, ganho = 0.48 + recorte * 0.16
  const penas = placas.flatMap((p) => p.peninsulas), golfos = placas.flatMap((p) => p.golfos)
  if (e.marInterior) { const p = placas[0], [gx, gy] = p.espinha[1], a = s() * 3.14, l = Rm * s.entre(0.3, 0.42); golfos.push({ pts: [gx - Math.cos(a) * l, gy - Math.sin(a) * l, gx + s.entre(-40, 40), gy + s.entre(-30, 30), gx + Math.cos(a) * l, gy + Math.sin(a) * l], r: Rm * s.entre(0.2, 0.28), fundo: 1.5 }) }
  const P4 = 4, W4 = Math.ceil(w / P4) + 2, H4 = Math.ceil(h / P4) + 2
  const base = new Float32Array(W4 * H4), aspero = new Float32Array(W4 * H4)
  const ganhoBaixo = [1, ganho, ganho * ganho]
  for (let y = 0; y < H4; y += 1) for (let x = 0; x < W4; x += 1) {
    const px = x * P4 * passo, py = y * P4 * passo, k = y * W4 + x
    if (daBorda(px, py, e.borda) >= 1) { base[k] = -3; continue }
    const tx = px + ruido.fbm(px * fr, py * fr, 3) * aT + ruidoB.fbm(px / 95, py / 95, 2) * 20
    const ty = py + ruido.fbm(px * fr + 51.3, py * fr - 27.7, 3) * aT + ruidoB.fbm(px / 95 + 9.4, py / 95 + 71, 2) * 20
    let um = -2, dois = -2
    for (const P of placas) {
      let soma = 0
      for (const l of P.lobos) { const dx = (tx - l.x) / l.r, dy = (ty - l.y) / l.r, d = dx * dx + dy * dy; if (d < 5.5) { const v = 1 - d / 5.5; soma += v * v * v } }
      const v = 1.15 * (1 - Math.exp(-soma * 1.1)) - 0.62
      if (v > um) { dois = um; um = v } else if (v > dois) dois = v
    }
    let v = um - Math.max(0, dois + 0.5) * 1.25
    for (const q of penas) { const [d, onde] = distRapida(q.pts, tx, ty), r = q.r * (1.5 - onde * 0.85); if (d < r) { const t = 1 - d / r; v = Math.max(v, v + t * (0.85 - v) * suave(0, 0.75, t)) } }
    for (const q of golfos) { const [d, onde] = distRapida(q.pts, tx, ty), r = q.r * (0.62 + onde * 0.75); if (d < r) { const t = 1 - d / r; v -= t * t * (3 - 2 * t) * q.fundo } }
    aspero[k] = 0.72 + 0.5 * suave(-0.35, 0.4, ruidoB.n(px / 330, py / 330 + 5))
    const g = aspero[k]
    let fx = tx * fg + 3, fy = ty * fg, amp = 1
    for (let o = 0; o < 3; o += 1) { v += ruido.n(fx, fy) * amp * (0.5 + recorte * 0.38); amp = ganhoBaixo[Math.min(2, o + 1)] * (o === 0 ? g : g * g); fx = fx * 2.03 + 17.3; fy = fy * 2.03 - 9.1 }
    const b = daBorda(px + (tx - px) * 0.6, py + (ty - py) * 0.6, e.borda), b2 = daBorda(px, py, e.borda)
    base[k] = v - b * b * 1.7 - b2 * b2 * b2 * 2
  }
  for (let y = 0; y < h; y += 1) {
    const gy = (y + 0.5) / P4, j = Math.floor(gy), v = gy - j
    for (let x = 0; x < w; x += 1) {
      const gx = (x + 0.5) / P4, i = Math.floor(gx), u = gx - i, k = j * W4 + i
      nota[y * w + x] = (base[k] * (1 - u) + base[k + 1] * u) * (1 - v) + (base[k + W4] * (1 - u) + base[k + W4 + 1] * u) * v
    }
  }

  // 2. A serra ergue o chão por onde passa: vira ponta de península em vez de parar na praia.
  for (const r of serras) noTraco(r.pts, r.largura * 1.7, FINA, (i, d, onde) => {
    const t = 1 - d / (r.largura * 1.7), ponta = suave(0, 0.1, onde) * (1 - suave(0.86, 1, onde))
    const x = (i % w) * passo, y = Math.floor(i / w) * passo
    const livre = 1 - daBorda(x, y, e.borda)
    nota[i] = Math.max(nota[i] + t * t * 0.3 * livre, -0.5 + t * (1.15 + 0.3 * ruidoB.n(x / 60, y / 60)) * ponta * livre * (r.altura > 0.6 ? 1 : 0.8))
  })

  // 3. O nível do mar: a nota que deixa de fora a parte pedida da folha.
  const amostras: number[] = []
  for (let i = 0; i < nota.length; i += 37) amostras.push(nota[i])
  amostras.sort((a, b) => a - b)
  const nivel = amostras[Math.floor(entre(e.mar, 0.25, 0.94) * (amostras.length - 1))]
  const g2 = 0.5 + recorte * 0.55, alcance = 0.42 * g2 + 0.12
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * w + x, v = nota[i] - nivel
    nota[i] = v
    if (v > alcance || v < -alcance) continue
    const px = (x + 0.5) * passo, py = (y + 0.5) * passo, a = aspero[Math.floor(y / P4) * W4 + Math.floor(x / P4)]
    const lx = px + ruidoB.n(px / 46, py / 46) * 13, ly = py + ruidoB.n(px / 46 + 33, py / 46 + 8) * 13
    nota[i] = v + (ruido.n(lx / 54, ly / 54) * 0.21 + ruido.n(lx / 26 + 7, ly / 26) * 0.125 * a + ruido.n(px / 12.5, py / 12.5 + 3) * 0.07 * a + ruido.n(px / 6.2, py / 6.2) * 0.035 * a) * g2 * a
  }

  // 4. Ilhas: um arco na frente de cada placa e as soltas perto da costa.
  const longe = distancias(nota.map((v) => (v > 0 ? 1 : 0)), w, h)
  const ilhas = semearIlhas(semente, e, placas, longe)
  for (const il of ilhas) noTraco([il.x, il.y], il.r * 1.9, FINA, (i) => {
    const px = ((i % w) + 0.5) * passo, py = (Math.floor(i / w) + 0.5) * passo
    const c = Math.cos(il.a), n = Math.sin(il.a), dx = px - il.x, dy = py - il.y
    const u = (dx * c + dy * n) / (il.r * il.longa), v = (-dx * n + dy * c) / il.r
    const d = Math.sqrt(u * u + v * v) + ruidoB.fbm(px / 34, py / 34, 4, 0.56) * 0.85
    if (d < 1) nota[i] = Math.max(nota[i], (1 - d) * 0.5)
  })

  // No mundo inteiro, a calota do sul corre de ponta a ponta e a do norte vem em pedaços.
  if (mundi) for (let y = 0; y < h; y += 1) {
    const py = (y + 0.5) * passo, beira = Math.min(py, ALT - py)
    if (beira > 190) continue
    for (let x = 0; x < w; x += 1) {
      const px = (x + 0.5) * passo, sul = py > ALT / 2, alto = (sul ? 96 : 70) + ruido.fbm(px / 210, sul ? 40 : 90, 4) * (sul ? 90 : 120) + ruidoB.fbm(px / 40, py / 40, 4, 0.55) * 34
      if (beira < alto) nota[y * w + x] = Math.max(nota[y * w + x], Math.min(0.4, (alto - beira) * 0.012))
    }
  }

  // 5. Crateras de mar: um círculo de água com a borda erguida.
  const lugares = lugaresEspeciais(semente, e, nota, longe)
  for (const c of lugares.crateras) noTraco([c.x, c.y], c.r * 1.45, FINA, (i, d) => {
    const px = (i % w) * passo, py = Math.floor(i / w) * passo, t = d / c.r + ruidoB.fbm(px / 28, py / 28, 3) * 0.09
    if (t < 1) nota[i] = -0.16 - (1 - t) * 1.1
    else if (t < 1.4 && nota[i] > -0.3) nota[i] = Math.max(nota[i], (1.4 - t) * 0.5 * (0.6 + ruidoB.n(px / 40, py / 40)))
  })

  limparMiudezas(nota, e)

  // 6. A mão do mestre, na ordem em que ele desenhou. O ruído é o do lugar: a costa nova sai com o mesmo recorte da antiga.
  const erguidas: Serra[] = [], tiradas = new Set<string>()
  for (const g of gestos) {
    if (g.tipo === 'terra' || g.tipo === 'mar') {
      const sinal = g.tipo === 'terra' ? 1 : -1
      noTraco(g.pts, g.raio * 1.5, FINA, (i, d) => {
        const px = ((i % w) + 0.5) * passo, py = (Math.floor(i / w) + 0.5) * passo
        const t = 1 - d / g.raio + ruidoB.fbm(px / 58, py / 58, 5, 0.4 + recorte * 0.18) * (0.42 + recorte * 0.5)
        if (t > 0) nota[i] = sinal > 0 ? Math.max(nota[i], Math.min(0.5, t * 0.6)) : Math.min(nota[i], -Math.min(0.5, t * 0.6))
      })
    } else if (g.tipo === 'ilha') {
      noTraco([g.x, g.y], g.raio * 1.9, FINA, (i, d) => {
        const px = ((i % w) + 0.5) * passo, py = (Math.floor(i / w) + 0.5) * passo
        const t = 1 - d / g.raio + ruidoB.fbm(px / 40, py / 40, 5, 0.58) * 0.8
        if (t > 0) nota[i] = Math.max(nota[i], t * 0.5)
      })
    } else if (g.tipo === 'serra') erguidas.push({ id: g.id, dele: g.id, pts: new Float32Array(g.pts), largura: g.largura, altura: g.altura, propria: false })
    else if (g.tipo === 'tirar') tiradas.add(g.id)
    else if (g.tipo === 'aplainar') { for (const r of [...serras, ...erguidas]) (r.cortes ||= []).push(g) }
  }
  for (const r of erguidas) noTraco(r.pts, r.largura * 1.2, FINA, (i, d) => { nota[i] = Math.max(nota[i], (1 - d / (r.largura * 1.2)) * 0.34 + ruidoB.n((i % w) / 14, i / w / 14) * 0.08) })
  // A que ele tirou fica sem altura, no lugar dela na lista: o nível do mar já contou com ela, e a costa não se mexe.
  return { nota, serras: [...serras.map((r) => (tiradas.has(r.id) ? { ...r, altura: 0 } : r)), ...erguidas], lugares, ruido, ruidoB }
}

/** Cada pedaço ligado de água ou de terra da malha fina: a área e se encosta na borda da folha. */
export function pedacos(nota: Float32Array, w: number, h: number): { de: Int32Array; lista: Pedaco[] } {
  const de = new Int32Array(w * h).fill(-1), lista: Pedaco[] = [], pilha = new Int32Array(w * h)
  for (let i = 0; i < nota.length; i += 1) {
    if (de[i] >= 0) continue
    const terra = nota[i] > 0, id = lista.length
    let n = 0, area = 0, borda = false, sx = 0, sy = 0
    pilha[n] = i; n += 1; de[i] = id
    while (n > 0) {
      n -= 1
      const k = pilha[n], x = k % w, y = (k - x) / w
      area += 1; sx += x; sy += y
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) borda = true
      if (x > 0 && de[k - 1] < 0 && nota[k - 1] > 0 === terra) { de[k - 1] = id; pilha[n] = k - 1; n += 1 }
      if (x < w - 1 && de[k + 1] < 0 && nota[k + 1] > 0 === terra) { de[k + 1] = id; pilha[n] = k + 1; n += 1 }
      if (y > 0 && de[k - w] < 0 && nota[k - w] > 0 === terra) { de[k - w] = id; pilha[n] = k - w; n += 1 }
      if (y < h - 1 && de[k + w] < 0 && nota[k + w] > 0 === terra) { de[k + w] = id; pilha[n] = k + w; n += 1 }
    }
    lista.push({ id, terra, area, borda, x: (sx / area + 0.5) * FINA.passo, y: (sy / area + 0.5) * FINA.passo })
  }
  return { de, lista }
}

/** Poça e pedrinha do tamanho de um ponto sujam o mapa: a poça vira chão e a pedrinha vira mar. */
function limparMiudezas(nota: Float32Array, e: EscolhasDoMundo): void {
  const { de, lista } = pedacos(nota, FINA.w, FINA.h)
  const menorLago = 90 + (1 - e.lagos) * 420
  const some = lista.map((p) => (p.terra ? p.area < 10 : !p.borda && p.area < menorLago))
  for (let i = 0; i < nota.length; i += 1) if (some[de[i]]) nota[i] = lista[de[i]].terra ? -0.05 : 0.05
}

const embaralhado = (semente: number, k: number) => Math.floor(acaso(semente, k, 991) * 2147483647)

function distRapida(p: ArrayLike<number>, x: number, y: number): [number, number] {
  let m = Infinity, o = 0
  const n = p.length / 2 - 1
  for (let i = 0; i < n; i += 1) {
    const ax = p[2 * i], ay = p[2 * i + 1], bx = p[2 * i + 2] - ax, by = p[2 * i + 3] - ay
    let t = ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by)
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const dx = x - ax - bx * t, dy = y - ay - by * t, d = dx * dx + dy * dy
    if (d < m) { m = d; o = (i + t) / n }
  }
  return [Math.sqrt(m), o]
}

function semearIlhas(semente: number, e: EscolhasDoMundo, placas: readonly Placa[], longe: Float32Array): IlhaSolta[] {
  const s = sorte(embaralhado(semente, 5))
  const lista: IlhaSolta[] = []
  const cabe = (x: number, y: number, d: number) => x > MARGEM && y > MARGEM && x < LARG - MARGEM && y < ALT - MARGEM && amostra(longe, FINA, x, y) * FINA.passo > d
  for (const p of placas) {
    // O arco: a placa mergulha e a fila de vulcões aparece no mar, em curva, com ilhas maiores no meio.
    const arcos = Math.round(e.ilhas * 2.6)
    for (let k = 0; k < arcos; k += 1) {
      let base: [number, number, number] | null = null
      for (let t = 0; t < 40 && !base; t += 1) {
        const a = s() * Math.PI * 2, d = p.R * s.entre(0.7, 1.6), x = p.cx + Math.cos(a) * d * 1.2, y = p.cy + Math.sin(a) * d
        if (cabe(x, y, 34) && amostra(longe, FINA, x, y) * FINA.passo < 150) base = [x, y, a]
      }
      if (!base) continue
      const raio = s.entre(150, 330), n = s.inteiro(6, 11), dir = base[2] + Math.PI + s.entre(-0.5, 0.5), ox = base[0] + Math.cos(dir) * raio, oy = base[1] + Math.sin(dir) * raio
      let ang = dir + Math.PI - 0.5 * s.entre(0.7, 1.3)
      for (let i = 0; i < n; i += 1) {
        const m = 1 - Math.abs(i / (n - 1) - 0.42) * 1.25, r = (7 + 19 * m * s.entre(0.6, 1.2)) * (0.8 + e.ilhas * 0.4)
        const x = ox + Math.cos(ang) * raio + s.entre(-8, 8), y = oy + Math.sin(ang) * raio + s.entre(-8, 8)
        if (cabe(x, y, r * 0.8 + 6)) lista.push({ x, y, r, a: ang + Math.PI / 2 + s.entre(-0.4, 0.4), longa: s.entre(1.2, 2) })
        ang += (r * 2.3 + s.entre(8, 22)) / raio
      }
    }
    for (let k = 0, q = Math.round(e.ilhas * 26 * entre(p.R / 480, 0.4, 1)); k < q; k += 1) {
      const a = s() * Math.PI * 2, d = p.R * s.entre(0.5, 1.7), x = p.cx + Math.cos(a) * d * 1.35, y = p.cy + Math.sin(a) * d
      const r = s() < 0.16 ? s.entre(24, 46) : s.entre(6, 16)
      if (cabe(x, y, r + 7) && amostra(longe, FINA, x, y) * FINA.passo < 130) lista.push({ x, y, r, a: s() * 3.14, longa: s.entre(1, 1.8) })
    }
  }
  return lista
}

/** Crateras, redemoinho e furacão ficam onde fazem sentido: a cratera come a costa, os outros moram no mar aberto. */
function lugaresEspeciais(semente: number, e: EscolhasDoMundo, nota: Float32Array, longe: Float32Array): Especiais {
  const s = sorte(embaralhado(semente, 6))
  const crateras: Disco[] = [], achados: { redemoinho: Disco[]; furacao: Disco[] } = { redemoinho: [], furacao: [] }
  const { w, passo } = FINA
  const em = (x: number, y: number) => nota[Math.floor(y / passo) * w + Math.floor(x / passo)]
  for (let k = 0; k < e.crateras; k += 1) for (let t = 0; t < 80; t += 1) {
    const x = s.entre(0.16, 0.84) * LARG, y = s.entre(0.18, 0.82) * ALT, r = s.entre(44, 82)
    if (Math.abs(em(x, y)) > 0.35 || crateras.some((c) => Math.hypot(c.x - x, c.y - y) < 320)) continue
    crateras.push({ x, y, r }); break
  }
  const noMar = (r: number) => {
    let melhor: (Disco & { d: number }) | null = null
    for (let t = 0; t < 90; t += 1) {
      const x = s.entre(0.1, 0.9) * LARG, y = s.entre(0.14, 0.86) * ALT, d = amostra(longe, FINA, x, y) * passo
      const folga = Math.min(d, x - 60, y - 60, LARG - 60 - x, ALT - 60 - y)
      const outros = [...crateras, ...achados.redemoinho, ...achados.furacao].some((c) => Math.hypot(c.x - x, c.y - y) < 260)
      if (folga > r * 1.05 && !outros && (!melhor || d < melhor.d)) melhor = { x, y, r, d }
    }
    return melhor
  }
  if (e.redemoinho) { const m = noMar(72) || noMar(46); if (m) achados.redemoinho.push(m) }
  if (e.furacao) { const m = noMar(84) || noMar(52); if (m) achados.furacao.push(m) }
  return { crateras, ...achados }
}

/** Lago de poucos pontos vira um risco solto no mapa: não vale desenhar. Ilhota pequena, sim. */
function ehPoca(a: Float32Array, nota: Float32Array): boolean {
  if (a.length > 120) return false
  let area = 0, x = 0, y = 0
  for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) { area += a[j] * a[i + 1] - a[i] * a[j + 1]; x += a[i]; y += a[i + 1] }
  return Math.abs(area / 2) < 420 && amostra(nota, FINA, x * 2 / a.length, y * 2 / a.length) < 0
}
/** A linha da costa, já recortada para olhar de perto: cada volta ganha pontos do meio com um desvio que vem do lugar. */
export function costaDoCampo(nota: Float32Array, semente: number): Float32Array[] {
  return contornos(nota, FINA.w, FINA.h, 0, FINA.passo).filter((a) => a.length >= 16 && !ehPoca(a, nota)).map((anel) => {
    const liso = cortarCantos(anel, 1, true)
    const n = liso.length / 2, saida = new Float32Array(n * 4)
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n, x0 = liso[2 * i], y0 = liso[2 * i + 1], x1 = liso[2 * j], y1 = liso[2 * j + 1]
      const d = (acaso(semente, Math.round(x0 * 16), Math.round(y0 * 16)) - 0.5) * 0.55
      saida[4 * i] = x0; saida[4 * i + 1] = y0; saida[4 * i + 2] = (x0 + x1) / 2 - (y1 - y0) * d; saida[4 * i + 3] = (y0 + y1) / 2 + (x1 - x0) * d
    }
    return saida
  })
}
