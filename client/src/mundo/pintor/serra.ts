/**
 * AS SERRAS DESENHADAS: cada montanha é um pequeno relevo de verdade (picos com quinas que descem, vales entre elas), visto
 * de cima e um pouco de frente, com a luz vindo da esquerda. A quina que tapa o que está atrás ganha um traço escuro da
 * própria cor: é o que dá a cara de pintada à mão. O relevo é feito uma vez; a cor e o tamanho mudam por estilo e por zoom.
 */
import { criarRuido, entre, sorte, suave } from '../../regras/mundo/base'
import type { Ruido } from '../../regras/mundo/base'
import { type Pincel, css, mistoCor, novaTela, pincelDe, rgb } from './cores'
import type { Carimbo, FormaDeSerra, NomeDaRocha, Rocha } from './tipos'

const RW = 168, RH = 104
interface Relevo { h: Float32Array; r: Ruido }
const relevos = new Map<string, Relevo>()

function relevo(forma: FormaDeSerra, semente: number): Relevo {
  const chave = `${forma}${semente}`
  const guardado = relevos.get(chave)
  if (guardado) return guardado
  const s = sorte(semente * 7919 + 13), r = criarRuido(semente * 31 + 5)
  const h = new Float32Array(RW * RH)
  const picos: { x: number; y: number; h: number; r: number; giro: number; q: number; fase: number }[] = []
  const n = forma === 'pico' ? s.inteiro(2, 4) : 1
  for (let i = 0; i < n; i += 1) {
    const maior = i === 0
    picos.push({
      x: maior ? s.entre(-0.14, 0.14) : s.entre(0.24, 0.52) * (i % 2 ? 1 : -1), y: maior ? s.entre(-0.12, 0.02) : s.entre(-0.1, 0.24),
      h: maior ? 1 : s.entre(0.42, 0.72), r: maior ? s.entre(0.66, 0.8) : s.entre(0.38, 0.5), giro: s() * 6.28, q: s.inteiro(4, 6), fase: s() * 9,
    })
  }
  for (let j = 0; j < RH; j += 1) for (let i = 0; i < RW; i += 1) {
    const x = (i / (RW - 1)) * 2 - 1, y = ((j / (RH - 1)) * 2 - 1) * 0.72
    const wx = x + r.fbm(x * 2.6, y * 2.6, 3) * 0.17, wy = y + r.fbm(x * 2.6 + 9, y * 2.6 + 4, 3) * 0.17
    let alto = 0
    for (const p of picos) {
      const dx = wx - p.x, dy = (wy - p.y) * 1.2, d = Math.hypot(dx, dy) / p.r
      if (d >= 1.25) continue
      let v: number
      if (forma === 'colina') v = suave(1.05, 0, d) * 0.42
      else {
        const a = Math.atan2(dy, dx) * p.q / 2 + p.giro + r.n(dx * 5 + p.fase, dy * 5) * 0.8
        const quina = Math.abs(Math.sin(a)), fundo = suave(0.02, 0.4, d)
        v = 1 - d * (0.82 + 0.5 * quina * fundo)
        v = v > 0 ? (forma === 'vulcao' ? v ** 1.35 : v ** 1.12) : 0
        if (forma === 'vulcao' && d < 0.2) v = Math.min(v, 0.62 + (d - 0.13) * 1.1)
      }
      alto = Math.max(alto, v * p.h)
    }
    const beira = suave(1, 0.8, Math.abs(x)) * suave(0.72, 0.56, Math.abs(y))
    const miudo = forma === 'colina' ? r.fbm(x * 5, y * 5, 2) * 0.05 : (r.crista(x * 4.4 + 3, y * 5.4, 4) - 0.36) * 0.19
    h[j * RW + i] = Math.max(0, alto + miudo * suave(0.02, 0.35, alto)) * beira
  }
  const pronto = { h, r }
  relevos.set(chave, pronto)
  return pronto
}

export const ROCHAS: Record<NomeDaRocha | 'papel', Rocha> = {
  rocha: { sombra: rgb('#35333c'), meio: rgb('#7c7469'), luz: rgb('#d3c7ae'), neve: rgb('#f7f8f4'), neveSombra: rgb('#8fa0b8'), linha: rgb('#231f26'), nevaEm: 0.62 },
  fria: { sombra: rgb('#424d63'), meio: rgb('#8c98a8'), luz: rgb('#dfe6ea'), neve: rgb('#ffffff'), neveSombra: rgb('#93aac8'), linha: rgb('#2b3446'), nevaEm: 0.24 },
  gelo: { sombra: rgb('#6d8bb0'), meio: rgb('#b9cfe0'), luz: rgb('#f3f9fc'), neve: rgb('#ffffff'), neveSombra: rgb('#a7c2da'), linha: rgb('#4a6488'), nevaEm: 0.05 },
  areia: { sombra: rgb('#7a4f33'), meio: rgb('#bd8c56'), luz: rgb('#f0cf94'), neve: rgb('#f6dcab'), neveSombra: rgb('#c08f5c'), linha: rgb('#53331f'), nevaEm: 0.9 },
  cinza: { sombra: rgb('#1d1719'), meio: rgb('#4a3d3c'), luz: rgb('#8d7a72'), neve: rgb('#93847c'), neveSombra: rgb('#4a3d3c'), linha: rgb('#110c0e'), nevaEm: 1.4 },
  papel: { sombra: rgb('#3c3024'), meio: rgb('#7d6b50'), luz: rgb('#cdb68a'), neve: rgb('#dcc79c'), neveSombra: rgb('#7d6b50'), linha: rgb('#241a12'), nevaEm: 1.4 },
  verde: { sombra: rgb('#33472a'), meio: rgb('#6c8443'), luz: rgb('#b4c06e'), neve: rgb('#c6cd80'), neveSombra: rgb('#6c8443'), linha: rgb('#26351f'), nevaEm: 1.4 },
}

/**
 * Pinta uma montanha com `larg` pixels. Devolve a tela e onde fica o pé dela.
 * Coluna por coluna, da frente para o fundo: o que já foi pintado tapa o que vem atrás.
 */
export function pintarMontanha(forma: FormaDeSerra, semente: number, larg: number, tinta: Rocha, op: { lava?: boolean; alto?: number } = {}): Carimbo {
  const { h, r } = relevo(forma, semente)
  const W = Math.max(8, Math.round(larg)), sub = W < 90 ? 2 : 1, w = W * sub
  const kY = w * 0.3, kH = w * (op.alto || 0.62), base = Math.round(w * 0.62 + kY * 0.72), H = Math.ceil((base + kY * 0.78 + 2) / sub) * sub
  const tela = novaTela(w, H), g = pincelDe(tela), img = g.createImageData(w, H), px = img.data
  const passos = Math.max(48, Math.round(kY * 1.44 * 2.4)), nevaEm = tinta.nevaEm
  const em = (fx: number, fy: number) => {
    if (fx < 0 || fy < 0 || fx >= RW - 1 || fy >= RH - 1) return 0
    const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, k = j * RW + i
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + RW] * (1 - u) + h[k + RW + 1] * u) * v
  }
  for (let x = 0; x < w; x += 1) {
    const fx = (x + 0.5) / w * (RW - 1)
    let topo = H, antes = -1, altAntes = 0
    for (let p = passos; p >= 0; p -= 1) {
      const fy = p / passos * (RH - 1), alt = em(fx, fy)
      if (alt < 0.012) { continue }
      const y = ((fy / (RH - 1)) * 2 - 1) * 0.72, sy = Math.round(base + y * kY - alt * kH)
      if (sy >= topo) { antes = -1; continue }
      const e = 1.15, hx = (em(fx + e, fy) - em(fx - e, fy)) * 15, hy = (em(fx, fy + e) - em(fx, fy - e)) * 11
      const n = 1 / Math.sqrt(hx * hx + hy * hy + 1)
      let luz = (hx * 0.86 + hy * 0.16 + 0.5) * n
      const grao = r.n(fx * 0.42, fy * 0.8 + alt * 9)
      luz = entre(0.14 + luz * 0.82 + grao * 0.09, 0, 1)
      const ehNeve = alt > nevaEm + grao * 0.13 + (r.n(fx * 0.13, fy * 0.13) * 0.1) - (hx > 0 ? 0.03 : -0.02)
      let c: number[]
      if (ehNeve) c = mistoCor(tinta.neveSombra, tinta.neve, suave(0.24, 0.6, luz))
      else c = luz < 0.45 ? mistoCor(tinta.sombra, tinta.meio, suave(0.05, 0.45, luz)) : mistoCor(tinta.meio, tinta.luz, suave(0.45, 0.92, luz))
      // Tapou de repente algo bem mais ao fundo: é a crista de uma quina, e ela leva o traço.
      const quina = antes < 0 && topo < H && alt - altAntes > -1
      const fio = Math.max(1, Math.round(w / 150))
      const alfa = Math.round(255 * suave(0.012, 0.13, alt))
      for (let yy = Math.max(0, sy); yy < topo; yy += 1) {
        const k = (yy * w + x) * 4, naLinha = quina && yy > topo - 1 - fio
        const t = naLinha ? 0.55 : 0
        px[k] = c[0] + (tinta.linha[0] - c[0]) * t; px[k + 1] = c[1] + (tinta.linha[1] - c[1]) * t; px[k + 2] = c[2] + (tinta.linha[2] - c[2]) * t; px[k + 3] = alfa
      }
      topo = Math.max(0, sy); antes = p; altAntes = alt
    }
    if (topo < H && topo > 0) for (let q = 0; q < Math.max(1, Math.round(w / 130)); q += 1) { const k = ((topo + q) * w + x) * 4; if (px[k + 3] > 150) { px[k] = px[k] * 0.45 + tinta.linha[0] * 0.55; px[k + 1] = px[k + 1] * 0.45 + tinta.linha[1] * 0.55; px[k + 2] = px[k + 2] * 0.45 + tinta.linha[2] * 0.55 } }
  }
  g.putImageData(img, 0, 0)
  const pe = (base + kY * 0.42) / sub
  if (forma === 'vulcao' && op.lava) lavaNoCone(g, w, base, kH, semente)
  if (sub === 1) return { tela, w: W, h: H, pe }
  const fim = novaTela(W, H / sub), f = pincelDe(fim)
  f.imageSmoothingEnabled = true; f.imageSmoothingQuality = 'high'; f.drawImage(tela, 0, 0, W, H / sub)
  return { tela: fim, w: W, h: H / sub, pe }
}

/** A cratera acesa e os fios de lava que descem pelas quinas. */
function lavaNoCone(g: Pincel, w: number, base: number, kH: number, semente: number): void {
  const s = sorte(semente + 5), cx = w * 0.5, cy = base - kH * 0.6
  g.save()
  g.globalCompositeOperation = 'source-atop'
  g.lineCap = 'round'; g.lineJoin = 'round'
  for (let i = 0; i < 7; i += 1) {
    const lado = (i - 3) / 3, pts = [[cx + lado * w * 0.05, cy + w * 0.015]]
    let x = pts[0][0], y = pts[0][1]
    for (let j = 0; j < 9; j += 1) { x += (lado * 0.032 + s.entre(-0.024, 0.024)) * w; y += w * s.entre(0.03, 0.055); pts.push([x, y]) }
    for (const [cor, larg] of [['rgba(120,22,10,0.55)', 0.03], ['rgba(226,72,20,0.95)', 0.014], ['rgba(255,196,84,0.95)', 0.0055]] as const) {
      g.strokeStyle = cor; g.lineWidth = w * larg * (1 - Math.abs(lado) * 0.3)
      g.beginPath(); pts.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke()
    }
  }
  const b = g.createRadialGradient(cx, cy, 0, cx, cy, w * 0.13)
  b.addColorStop(0, css([255, 224, 130], 1)); b.addColorStop(0.35, css([248, 128, 38], 0.95)); b.addColorStop(1, css([170, 30, 10], 0))
  g.fillStyle = b; g.fillRect(cx - w * 0.14, cy - w * 0.12, w * 0.28, w * 0.24)
  g.restore()
}
