/**
 * O PINCEL DOS FUNDOS DA CENA (26/12/2026): as cores do traço Meio-Termo e as formas que se repetem (tábua, árvore,
 * telhado, trilho, pedra), saídas do protótipo que o dono aprovou (`docs/design/mecanicas/veiculos/prototipo-movimento.html`).
 * O contorno é sempre o tom escuro da própria cor, nunca preto; a luz vem de cima e da esquerda.
 *
 * Tudo é medido em CASAS. A folha emenda nela mesma nos dois sentidos: o que passa da beirada é desenhado também do
 * outro lado (`carimbar`), para o fundo repetir embaixo do mapa e, depois, correr atrás do veículo sem linha de emenda.
 */

export type Ctx = CanvasRenderingContext2D
export type Ponto = readonly [number, number]

/** O ladrilho em casas. O meio (`MEIO`) é por onde passa o veículo: o trilho, a rua, o rio e a ponte ficam ali. */
export const LARGURA = 40
export const ALTURA = 30
export const MEIO = ALTURA / 2
/** Pontos da imagem por casa: 40 x 30 casas dão 2048 x 1536, múltiplos do grão de 256, que assim emenda. */
export const PONTOS_POR_CASA = 51.2

export interface Folha {
  readonly c: HTMLCanvasElement
  readonly x: Ctx
  /** Pontos por casa desta folha (a miniatura usa menos). */
  readonly res: number
}

/** Uma luz do desenho (lampião, janela): à noite ela acende por cima do escuro. */
export interface LuzDoFundo {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly cor: string
  readonly forca?: number
}

export const COR = {
  grama: '#8cbf80', gramaLuz: '#a2cc92', gramaSom: '#76ac6d', terra: '#dda56c', terraSom: '#c78d58', praca: '#dcd0b6', pracaSom: '#bcae94',
  amarelo: '#f0d266', branco: '#f3efe2', rosa: '#e8a2c4', madeiraClara: '#e2b98a', madeira: '#b9895f', madeiraEscura: '#8d6239',
  reboco: '#efe7cf', pedra: '#c3c0b2', folha: '#55ae74', folhaEscura: '#469a63', palha: '#d6b56a', telhaAzul: '#43639a', telhaAzulClara: '#7189a6',
  telhaMadeira: '#867a6a', telhaTerracota: '#b56e50', telhaVerde: '#7f9a64', carvalho: '#a07b51', nogueira: '#775739', ferro: '#5d6164',
  latao: '#b89552', vinho: '#8f4a49', ocre: '#b2904f', lenha: '#6e5745',
} as const

/* ------------------------------------------------------------ contas e cor */

const { PI, sin, cos, max, min, round, floor, abs, sqrt } = Math
export const limitar = (v: number, a: number, b: number): number => max(a, min(b, v))
export const suave = (a: number, b: number, v: number): number => {
  const t = limitar((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Sorteio que sai sempre igual para a mesma semente. */
export function sorteio(semente: number): () => number {
  let s = semente >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Rgb = [number, number, number]
export const rgb = (h: string): Rgb => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const hex = (c: readonly number[]): string => `#${c.map((v) => round(limitar(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`
export function mistura(a: string, b: string, t: number): string {
  const x = rgb(a)
  const y = rgb(b)
  return hex(x.map((v, i) => v + ((y[i] ?? v) - v) * t))
}
export function alfa(h: string, a: number): string {
  const c = rgb(h)
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`
}
/** A mesma cor mais clara ou mais escura (`dl`), mais ou menos viva (`ds`) e girada (`dh`, em graus): o matiz que o mestre escolheu fica. */
export function noTom(h: string, dl: number, ds = 0, dh = 0): string {
  const [r, g, b] = rgb(h).map((v) => v / 255) as Rgb
  const alto = max(r, g, b)
  const baixo = min(r, g, b)
  const d = alto - baixo
  const l = (alto + baixo) / 2
  const s = d === 0 ? 0 : d / (1 - abs(2 * l - 1))
  let m = 0
  if (d > 0) m = alto === r ? ((g - b) / d + 6) % 6 : alto === g ? (b - r) / d + 2 : (r - g) / d + 4
  const matiz = (((m * 60 + dh) % 360) + 360) % 360
  const l2 = limitar(l + dl, 0, 1)
  const s2 = limitar(d === 0 ? 0 : s + ds, 0, 1)
  const c = (1 - abs(2 * l2 - 1)) * s2
  const p = c * (1 - abs(((matiz / 60) % 2) - 1))
  const q = l2 - c / 2
  const faixa = floor(matiz / 60)
  const cru: readonly Rgb[] = [[c, p, 0], [p, c, 0], [0, c, p], [0, p, c], [p, 0, c], [c, 0, p]]
  return hex((cru[faixa] ?? [0, 0, 0]).map((v) => (v + q) * 255))
}

export interface Tons {
  readonly base: string
  readonly luz: string
  readonly som: string
  readonly traco: string
}
const tonsGuardados = new Map<string, Tons>()
/** Realce, sombra e contorno de uma cor: a luz puxa para o amarelo, a sombra esfria um pouco. */
export function tons(h: string): Tons {
  const guardado = tonsGuardados.get(h)
  if (guardado !== undefined) return guardado
  const t = { base: h, luz: mistura(h, '#fff2c8', 0.3), som: mistura(h, '#2b2338', 0.24), traco: mistura(h, '#221a1c', 0.5) }
  tonsGuardados.set(h, t)
  return t
}

/* ------------------------------------------------------------ respiro e folha */

/** Desenho grande sai em pedaços: a cada `FATIA_MS` a página volta a atender (nenhuma travada na tela da jogadora). */
const FATIA_MS = 8
let desde = 0
export function respiro(): Promise<void> | undefined {
  if (performance.now() - desde < FATIA_MS) return undefined
  return new Promise((pronto) => {
    setTimeout(() => {
      desde = performance.now()
      pronto()
    }, 0)
  })
}

export function tela(w: number, h: number): { c: HTMLCanvasElement; x: Ctx } | null {
  const c = document.createElement('canvas')
  c.width = max(1, round(w))
  c.height = max(1, round(h))
  const x = c.getContext('2d')
  return x === null ? null : { c, x }
}

export function novaFolha(res: number): Folha | null {
  const t = tela(LARGURA * res, ALTURA * res)
  if (t === null) return null
  t.x.scale(res, res)
  return { ...t, res }
}

/**
 * Desenha `fn` na folha e, se a caixa de `meia` em volta de (x, y) passa da beirada, também do outro lado. `fn` desenha
 * em coordenadas da folha e pode rodar até quatro vezes: o sorteio de dentro dela nasce nela.
 */
export function carimbar(f: Folha, x: number, y: number, meiaL: number, meiaA: number, fn: (c: Ctx) => void): void {
  for (const ox of [0, LARGURA, -LARGURA]) {
    if (x + ox + meiaL < 0 || x + ox - meiaL > LARGURA) continue
    for (const oy of [0, ALTURA, -ALTURA]) {
      if (y + oy + meiaA < 0 || y + oy - meiaA > ALTURA) continue
      f.x.save()
      f.x.translate(ox, oy)
      fn(f.x)
      f.x.restore()
    }
  }
}

/* ------------------------------------------------------------ grão e ruído */

type Grao = 'fino' | 'grosso'
const LADO_DO_GRAO = 256
const graos: Partial<Record<Grao, HTMLCanvasElement>> = {}

/** Ruído em cinza que emenda nele mesmo: passado por cima dá a textura de papel, madeira e pedra. */
function grao(tipo: Grao): HTMLCanvasElement | null {
  const guardado = graos[tipo]
  if (guardado !== undefined) return guardado
  const n = LADO_DO_GRAO
  const t = tela(n, n)
  if (t === null) return null
  const im = t.x.createImageData(n, n)
  const r = sorteio(tipo === 'fino' ? 3 : 9)
  const receita: readonly (readonly [number, number])[] = tipo === 'fino' ? [[128, 0.6], [64, 0.4]] : [[8, 0.55], [16, 0.3], [32, 0.15]]
  const camadas = receita.map(([k, p]) => ({ k, p, v: Float32Array.from({ length: k * k }, () => r()) }))
  const s = (v: number) => v * v * (3 - 2 * v)
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      let v = 0
      for (const { k, p, v: g } of camadas) {
        const u = (i / n) * k
        const w = (j / n) * k
        const a = floor(u)
        const b = floor(w)
        const fu = s(u - a)
        const fw = s(w - b)
        const a1 = (a + 1) % k
        const b1 = (b + 1) % k
        const em = (q: number) => g[q] ?? 0
        v += p * ((em(b * k + a) * (1 - fu) + em(b * k + a1) * fu) * (1 - fw) + (em(b1 * k + a) * (1 - fu) + em(b1 * k + a1) * fu) * fw)
      }
      const q = round(limitar(0.5 + (v - 0.5) * (tipo === 'fino' ? 1.1 : 1.9), 0, 1) * 255)
      const o = (j * n + i) * 4
      im.data[o] = q
      im.data[o + 1] = q
      im.data[o + 2] = q
      im.data[o + 3] = 255
    }
  }
  t.x.putImageData(im, 0, 0)
  graos[tipo] = t.c
  return t.c
}

/** Passa o grão na folha inteira. `vezes` = 1 ou 2 (o tamanho do grão): com outro número a folha não emenda. */
export function passarGrao(f: Folha, tipo: Grao, forca: number, vezes: 1 | 2 = 1): void {
  const g = grao(tipo)
  if (g === null) return
  const p = f.x.createPattern(g, 'repeat')
  if (p === null) return
  p.setTransform(new DOMMatrix().scale((vezes * f.res) / PONTOS_POR_CASA))
  f.x.save()
  f.x.setTransform(1, 0, 0, 1, 0, 0)
  f.x.globalCompositeOperation = 'soft-light'
  f.x.globalAlpha = forca
  f.x.fillStyle = p
  f.x.fillRect(0, 0, f.c.width, f.c.height)
  f.x.restore()
}

/** Ruído macio que emenda: `u` e `v` andam de 0 a 1 na folha; `nx` e `ny` são as células da primeira oitava. */
export function ruidoQueEmenda(semente: number, nx: number, ny: number): (u: number, v: number, oitavas: number) => number {
  const r = sorteio(semente)
  const tabela = Float32Array.from({ length: 4096 }, () => r())
  const em = (i: number, j: number, mi: number, mj: number, o: number) => {
    const a = ((i % mi) + mi) % mi
    const b = ((j % mj) + mj) % mj
    return tabela[(Math.imul(a + 1, 7919) ^ Math.imul(b + 1, 104729) ^ Math.imul(o + 1, 1299709)) & 4095] ?? 0
  }
  return (u, v, oitavas) => {
    let soma = 0
    let peso = 0.5
    let total = 0
    let mi = nx
    let mj = ny
    for (let o = 0; o < oitavas; o += 1) {
      const px = u * mi
      const py = v * mj
      const xi = floor(px)
      const yi = floor(py)
      let fx = px - xi
      let fy = py - yi
      fx = fx * fx * (3 - 2 * fx)
      fy = fy * fy * (3 - 2 * fy)
      const a = em(xi, yi, mi, mj, o) * (1 - fx) + em(xi + 1, yi, mi, mj, o) * fx
      const b = em(xi, yi + 1, mi, mj, o) * (1 - fx) + em(xi + 1, yi + 1, mi, mj, o) * fx
      soma += (a * (1 - fy) + b * fy) * peso
      total += peso
      peso *= 0.5
      mi *= 2
      mj *= 2
    }
    return soma / total
  }
}

/** O mesmo ruído, torcido por outros dois: some o quadriculado que ele tem de nascença, e continua emendando. */
export function ruidoTorcido(semente: number, nx: number, ny: number, torce = 0.6): (u: number, v: number, oitavas: number) => number {
  const base = ruidoQueEmenda(semente, nx, ny)
  const lado = ruidoQueEmenda(semente + 501, max(2, round(nx * 0.75)), max(2, round(ny * 0.75)))
  const alto = ruidoQueEmenda(semente + 502, max(2, round(nx * 0.75)), max(2, round(ny * 0.75)))
  return (u, v, oitavas) => base(u + ((lado(u, v, 2) - 0.5) * 2 * torce) / nx, v + ((alto(u, v, 2) - 0.5) * 2 * torce) / ny, oitavas)
}

/** Pinta ponto a ponto numa folhinha de `pontos` por casa e a estica na folha, com a beirada repetida para emendar. */
export async function porPonto(f: Folha, pontos: number, cor: (u: number, v: number, sai: number[]) => void): Promise<void> {
  const k = min(pontos, f.res)
  const w = round(LARGURA * k)
  const h = round(ALTURA * k)
  const t = tela(w + 2, h + 2)
  if (t === null) return
  const im = t.x.createImageData(w + 2, h + 2)
  const sai = [0, 0, 0, 255]
  for (let j = 0; j < h + 2; j += 1) {
    const v = ((j - 1 + h) % h) / h
    for (let i = 0; i < w + 2; i += 1) {
      sai[3] = 255
      cor(((i - 1 + w) % w) / w, v, sai)
      const o = (j * (w + 2) + i) * 4
      im.data[o] = sai[0] ?? 0
      im.data[o + 1] = sai[1] ?? 0
      im.data[o + 2] = sai[2] ?? 0
      im.data[o + 3] = sai[3] ?? 255
    }
    if (j % 8 === 0) await respiro()
  }
  t.x.putImageData(im, 0, 0)
  f.x.save()
  f.x.imageSmoothingQuality = 'high'
  const px = LARGURA / w
  const py = ALTURA / h
  // Meio ponto para dentro: o centro de cada ponto cai no lugar dele, e a beirada repetida entra na conta da emenda.
  f.x.drawImage(t.c, -px * 1, -py * 1, (w + 2) * px, (h + 2) * py)
  f.x.restore()
}

/* ------------------------------------------------------------ formas */

export function mancha(x: Ctx, cx: number, cy: number, rx: number, ry: number, cor: string, a: number, miolo = 0.35): void {
  x.save()
  x.translate(cx, cy)
  x.scale(rx, ry)
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, alfa(cor, a))
  g.addColorStop(miolo, alfa(cor, a * 0.75))
  g.addColorStop(1, alfa(cor, 0))
  x.fillStyle = g
  x.fillRect(-1, -1, 2, 2)
  x.restore()
}

/** Manchas macias espalhadas na folha inteira, já emendadas. */
export function manchas(f: Folha, semente: number, quantas: number, raio: readonly [number, number], achatado: number, cores: readonly string[], a: readonly [number, number]): void {
  const r = sorteio(semente)
  for (let i = 0; i < quantas; i += 1) {
    const cx = r() * LARGURA
    const cy = r() * ALTURA
    const rx = raio[0] + r() * (raio[1] - raio[0])
    const cor = cores[floor(r() * cores.length)] ?? COR.grama
    const forca = a[0] + r() * (a[1] - a[0])
    carimbar(f, cx, cy, rx, rx * achatado, (x) => mancha(x, cx, cy, rx, rx * achatado, cor, forca))
  }
}

export function caixa(x: Ctx, a: number, b: number, w: number, h: number, r = 0): void {
  x.beginPath()
  x.roundRect(a, b, w, h, r)
}
export function bola(x: Ctx, a: number, b: number, r: number): void {
  x.beginPath()
  x.arc(a, b, r, 0, PI * 2)
}
/** Uma curva fechada que passa macia pelos pontos. */
export function forma(x: Ctx, pts: readonly Ponto[]): void {
  const n = pts.length
  const de = (i: number): Ponto => pts[((i % n) + n) % n] ?? [0, 0]
  const meio = (a: Ponto, b: Ponto): Ponto => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  x.beginPath()
  const i0 = meio(de(n - 1), de(0))
  x.moveTo(i0[0], i0[1])
  for (let i = 0; i < n; i += 1) {
    const q = meio(de(i), de(i + 1))
    x.quadraticCurveTo(de(i)[0], de(i)[1], q[0], q[1])
  }
  x.closePath()
}
export function poligono(x: Ctx, pts: readonly Ponto[]): void {
  x.beginPath()
  pts.forEach((p, i) => (i === 0 ? x.moveTo(p[0], p[1]) : x.lineTo(p[0], p[1])))
  x.closePath()
}
export function linha(x: Ctx, pts: readonly Ponto[], cor: string, larg: number, ponta: CanvasLineCap = 'round'): void {
  x.beginPath()
  pts.forEach((p, i) => (i === 0 ? x.moveTo(p[0], p[1]) : x.lineTo(p[0], p[1])))
  x.strokeStyle = cor
  x.lineWidth = larg
  x.lineCap = ponta
  x.lineJoin = 'round'
  x.stroke()
}
/** Um fio que passa macio pelos pontos, sem quina. */
export function fio(x: Ctx, pts: readonly Ponto[], cor: string, larg: number): void {
  const primeiro = pts[0]
  const ultimo = pts[pts.length - 1]
  if (primeiro === undefined || ultimo === undefined) return
  x.beginPath()
  x.moveTo(primeiro[0], primeiro[1])
  for (let i = 1; i < pts.length - 1; i += 1) {
    const p = pts[i] ?? ultimo
    const q = pts[i + 1] ?? ultimo
    x.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
  }
  x.lineTo(ultimo[0], ultimo[1])
  x.strokeStyle = cor
  x.lineWidth = larg
  x.lineCap = 'round'
  x.lineJoin = 'round'
  x.stroke()
}

/** Uma forma redonda e torta, em volta de (cx, cy). */
export function torta(cx: number, cy: number, rx: number, ry: number, r: () => number, solto = 0.3, lados = 9): Ponto[] {
  const vira = r() * PI * 2
  return Array.from({ length: lados }, (_, i): Ponto => {
    const a = vira + (i / lados) * PI * 2
    const k = 1 - solto / 2 + r() * solto
    return [cx + cos(a) * rx * k, cy + sin(a) * ry * k]
  })
}

export interface OpcoesDePintar {
  readonly traco?: number
  readonly sombra?: number
  readonly corDoTraco?: string
}
/** Pinta e contorna o caminho aberto, com sombra caindo para baixo e para a direita. `res` = pontos por casa. */
export function pintar(x: Ctx, res: number, cor: string, { traco = 0.045, sombra = 0, corDoTraco }: OpcoesDePintar = {}): void {
  const t = tons(cor)
  x.save()
  if (sombra > 0) {
    x.shadowColor = 'rgba(34,24,30,0.42)'
    x.shadowBlur = sombra * res * 1.1
    x.shadowOffsetX = sombra * res * 0.55
    x.shadowOffsetY = sombra * res * 0.75
  }
  x.fillStyle = t.base
  x.fill()
  x.restore()
  if (traco > 0) {
    x.strokeStyle = corDoTraco ?? t.traco
    x.lineWidth = traco
    x.lineJoin = 'round'
    x.stroke()
  }
}

/* ------------------------------------------------------------ peças */

/** Tábuas no sentido do comprimento, cada uma com um tom, com fresta escura e um fio de luz. */
export function tabuas(x: Ctx, a: number, b: number, w: number, h: number, cor: string, larg: number, semente: number, emPe = false): void {
  const r = sorteio(semente)
  const t = tons(cor)
  x.save()
  if (emPe) {
    x.transform(0, 1, 1, 0, 0, 0)
    ;[a, b, w, h] = [b, a, h, w]
  }
  x.beginPath()
  x.rect(a, b, w, h)
  x.clip()
  for (let j = b; j < b + h - 0.001; j += larg) {
    let i = a - r() * 4.6
    while (i < a + w) {
      const c = 2.4 + r() * 2.2
      const k = r()
      x.fillStyle = k > 0.5 ? mistura(cor, t.luz, (k - 0.5) * 0.64) : mistura(cor, t.som, (0.5 - k) * 0.7)
      x.fillRect(i, j, c, larg)
      x.fillStyle = alfa(t.luz, 0.35)
      x.fillRect(i, j + larg * 0.05, c, larg * 0.09)
      x.fillStyle = alfa(t.traco, 0.5)
      x.fillRect(i, j + larg * 0.93, c, larg * 0.07)
      x.fillRect(i + c - 0.03, j, 0.03, larg)
      x.fillStyle = alfa(t.som, 0.22)
      for (let q = 0; q < 2; q += 1) x.fillRect(i + r() * c * 0.6, j + larg * (0.25 + r() * 0.5), c * (0.15 + r() * 0.3), 0.022)
      x.fillStyle = alfa(t.traco, 0.55)
      if (larg > 0.2) for (const q of [0.09, c - 0.12]) for (const p of [0.24, 0.7]) x.fillRect(i + q, j + larg * p, 0.035, 0.035)
      i += c
    }
  }
  x.restore()
}

export interface CorDaCopa {
  readonly cor?: string
  readonly claro?: string
}
/** Copa de árvore vista de cima: tufos escuros embaixo, claros do lado da luz. */
export function arvore(x: Ctx, cx: number, cy: number, r: number, semente: number, { cor = COR.folhaEscura, claro = COR.folha }: CorDaCopa = {}): void {
  const s = sorteio(semente)
  const n = 9
  const t = tons(cor)
  x.save()
  x.translate(cx, cy)
  mancha(x, r * 0.34, r * 0.42, r * 1.12, r * 1.05, '#1f2a22', 0.5, 0.62)
  const tufos = Array.from({ length: n }, (_, i): [number, number, number] => {
    const a = (i / n) * PI * 2 + s() * 0.4
    const d = r * (0.56 + s() * 0.12)
    return [cos(a) * d, sin(a) * d, r * (0.36 + s() * 0.1)]
  })
  const camada = (tinta: string, solta: number, miolo: number, puxa: number, vezes: number) => {
    x.fillStyle = tinta
    for (const [a, b, q] of tufos) {
      bola(x, a - r * puxa, b - r * puxa, q * vezes + solta)
      x.fill()
    }
    bola(x, -r * puxa, -r * puxa, r * miolo)
    x.fill()
  }
  camada(t.traco, r * 0.035, 0.72, 0, 1)
  camada(mistura(cor, t.som, 0.5), 0, 0.7, 0, 1)
  camada(cor, 0, 0.6, 0.06, 0.82)
  x.fillStyle = claro
  for (let i = 0; i < 8; i += 1) {
    const a = PI * (0.75 + s() * 1.05)
    const d = r * s() * 0.56
    bola(x, cos(a) * d - r * 0.08, sin(a) * d - r * 0.1, r * (0.15 + s() * 0.13))
    x.fill()
  }
  const luz = tons(claro).luz
  x.lineCap = 'round'
  x.lineWidth = r * 0.05
  for (let i = 0; i < 46; i += 1) {
    const a = s() * PI * 2
    const d = r * sqrt(s()) * 0.86
    const px = cos(a) * d
    const py = sin(a) * d
    const naLuz = -px - py + (s() - 0.5) * r > 0
    x.strokeStyle = alfa(naLuz ? luz : t.traco, naLuz ? 0.5 : 0.3)
    const de = s() * 6
    x.beginPath()
    x.arc(px, py, r * 0.07, de, de + 2)
    x.stroke()
  }
  x.restore()
}

/** Pinheiro visto de cima: uma estrela de galhos em camadas, com neve se `neve`. */
export function pinheiro(x: Ctx, cx: number, cy: number, r: number, semente: number, cor: string, neve: string | null): void {
  const s = sorteio(semente)
  const t = tons(cor)
  x.save()
  x.translate(cx, cy)
  mancha(x, r * 0.4, r * 0.5, r * 1.15, r * 1.05, '#24303f', 0.42, 0.55)
  const estrela = (raio: number, pontas: number, vira: number, puxa: number): Ponto[] =>
    Array.from({ length: pontas * 2 }, (_, i): Ponto => {
      const a = vira + (i / (pontas * 2)) * PI * 2
      const k = i % 2 === 0 ? raio * (0.9 + s() * 0.16) : raio * 0.62
      return [cos(a) * k - r * puxa, sin(a) * k - r * puxa]
    })
  const camadas: readonly (readonly [number, number])[] = [[1, 0], [0.74, 0.05], [0.48, 0.09], [0.24, 0.12]]
  camadas.forEach(([k, puxa], i) => {
    const pts = estrela(r * k, 11 - i * 2, s() * 3, puxa)
    poligono(x, pts)
    x.fillStyle = mistura(t.som, tons(cor).luz, i * 0.24)
    x.fill()
    x.strokeStyle = alfa(t.traco, 0.55)
    x.lineWidth = r * 0.045
    x.lineJoin = 'round'
    x.stroke()
    if (neve !== null) {
      for (const [a, b] of pts) {
        if (a + b > r * 0.35 || s() > 0.86) continue
        x.fillStyle = alfa(neve, 0.92)
        x.beginPath()
        x.ellipse(a * 0.84, b * 0.84, r * 0.15, r * 0.1, Math.atan2(b, a), 0, PI * 2)
        x.fill()
      }
    }
  })
  if (neve !== null) {
    x.fillStyle = neve
    bola(x, -r * 0.13, -r * 0.13, r * 0.13)
    x.fill()
  }
  x.restore()
}

export function moita(x: Ctx, cx: number, cy: number, r: number, semente: number, cor = '#5f9f5c', claro = '#7cb871'): void {
  const s = sorteio(semente)
  for (let i = 0; i < 3; i += 1) arvore(x, cx + (i - 1) * r * 0.85, cy + (s() - 0.5) * r * 0.4, r * (0.62 + s() * 0.2), semente + i, { cor, claro })
}

/** Telhado de duas águas visto de cima: a água da luz mais clara, fiadas de telha, cumeeira e chaminé. */
export function telhado(x: Ctx, res: number, a: number, b: number, w: number, h: number, cor: string, semente: number, comChamine = true): void {
  const t = tons(cor)
  const r = sorteio(semente)
  const deita = w >= h
  caixa(x, a, b, w, h, 0.08)
  pintar(x, res, cor, { traco: 0.07, sombra: 0.34 })
  x.save()
  caixa(x, a, b, w, h, 0.08)
  x.clip()
  x.fillStyle = mistura(cor, t.luz, 0.34)
  if (deita) x.fillRect(a, b, w, h / 2)
  else x.fillRect(a, b, w / 2, h)
  x.fillStyle = mistura(cor, t.som, 0.42)
  if (deita) x.fillRect(a, b + h / 2, w, h / 2)
  else x.fillRect(a + w / 2, b, w / 2, h)
  const fiada = 0.24
  const lado = deita ? h : w
  const comp = deita ? w : h
  for (let i = 0; i * fiada < lado; i += 1) {
    const p = i * fiada
    x.fillStyle = alfa(t.traco, 0.34)
    if (deita) x.fillRect(a, b + p, w, 0.035)
    else x.fillRect(a + p, b, 0.035, h)
    for (let k = (i % 2) * 0.16; k < comp; k += 0.32) {
      const larga = r() > 0.8 ? 0.3 : 0.03
      x.fillStyle = r() > 0.72 ? alfa(r() > 0.5 ? t.luz : t.traco, 0.2) : alfa(t.traco, 0.16)
      if (deita) x.fillRect(a + k, b + p, larga, fiada)
      else x.fillRect(a + p, b + k, fiada, larga)
    }
  }
  x.restore()
  const eixo: readonly Ponto[] = deita ? [[a, b + h / 2], [a + w, b + h / 2]] : [[a + w / 2, b], [a + w / 2, b + h]]
  linha(x, eixo, t.traco, 0.14, 'butt')
  linha(x, eixo.map(([p, q]): Ponto => (deita ? [p, q - 0.02] : [p - 0.02, q])), t.luz, 0.07, 'butt')
  if (!comChamine) return
  const cx = a + w * (0.2 + r() * 0.55)
  const cy = b + h * (0.18 + r() * 0.14)
  caixa(x, cx, cy, 0.42, 0.42, 0.05)
  pintar(x, res, COR.pedra, { traco: 0.05, sombra: 0.16 })
  caixa(x, cx + 0.11, cy + 0.11, 0.2, 0.2, 0.03)
  x.fillStyle = '#4a4340'
  x.fill()
}

/** Pedra solta vista de cima: a sombra, o corpo, a face da luz e um risco. */
export function pedra(x: Ctx, res: number, cx: number, cy: number, r: number, cor: string, semente: number): void {
  const s = sorteio(semente)
  const t = tons(cor)
  forma(x, torta(cx, cy, r, r * 0.82, s, 0.32, 8))
  pintar(x, res, mistura(cor, t.som, 0.35), { traco: max(0.03, r * 0.07), sombra: r * 0.28 })
  forma(x, torta(cx - r * 0.12, cy - r * 0.15, r * 0.74, r * 0.58, s, 0.3, 8))
  x.fillStyle = cor
  x.fill()
  forma(x, torta(cx - r * 0.24, cy - r * 0.27, r * 0.44, r * 0.32, s, 0.3, 7))
  x.fillStyle = alfa(t.luz, 0.75)
  x.fill()
  if (r > 0.3) linha(x, [[cx + r * 0.1, cy - r * 0.35], [cx + r * 0.22, cy], [cx + r * 0.08, cy + r * 0.34]], alfa(t.traco, 0.4), r * 0.05)
}

/** Capim e flor miúda, espalhados por sorteio, com as cores da grama escolhida. */
export function capim(f: Folha, quanto: number, semente: number, grama: string, vale?: (a: number, b: number) => boolean, flores = true): void {
  const r = sorteio(semente)
  const escuro = alfa(mistura(grama, '#2f4a2c', 0.32), 0.75)
  const claro = alfa(mistura(grama, '#fff8d8', 0.34), 0.75)
  const x = f.x
  x.lineCap = 'round'
  for (let i = 0; i < quanto; i += 1) {
    const a = r() * LARGURA
    const b = 0.2 + r() * (ALTURA - 0.25)
    const k = r()
    if (vale !== undefined && !vale(a, b)) continue
    if (k > 0.93 && flores) {
      x.fillStyle = [COR.branco, COR.amarelo, COR.rosa][floor(r() * 3)] ?? COR.branco
      for (let q = 0; q < 3; q += 1) {
        bola(x, a + r() * 0.3, b + r() * 0.3, 0.035 + r() * 0.02)
        x.fill()
      }
      continue
    }
    x.strokeStyle = k > 0.5 ? escuro : claro
    x.lineWidth = 0.035
    x.beginPath()
    for (let q = -1; q < 2; q += 1) {
      x.moveTo(a + q * 0.05, b)
      x.lineTo(a + q * 0.1, b - 0.12 - r() * 0.08)
    }
    x.stroke()
  }
}

const CORES_DA_BRITA = ['#8f8a80', '#a8a296', '#bdb6a8', '#787268', '#99917f'] as const
/** Pedrinhas miúdas num retângulo. */
export function brita(x: Ctx, a: number, b: number, w: number, h: number, quanto: number, semente: number, cores: readonly string[] = CORES_DA_BRITA, vale?: (a: number, b: number) => boolean): void {
  const r = sorteio(semente)
  for (let i = 0; i < quanto; i += 1) {
    const px = a + r() * w
    const py = b + r() * h
    const k = floor(r() * cores.length)
    const q = 0.035 + r() * 0.05
    const vira = r() * 3
    if (vale !== undefined && !vale(px, py)) continue
    x.fillStyle = cores[k] ?? '#8f8a80'
    x.beginPath()
    x.ellipse(px, py, q, q * 0.75, vira, 0, PI * 2)
    x.fill()
  }
}

/** Blocos de pedra em fiadas, da esquerda à direita da folha inteira: emenda na beirada. `y` = topo da primeira fiada. */
export function fiadas(x: Ctx, y: number, quantas: number, alto: number, larg: readonly [number, number], cor: string, semente: number, varia = 1): void {
  const r = sorteio(semente)
  const claro = mistura(cor, '#fff4da', 0.32)
  const escuro = mistura(cor, '#2b2338', 0.3)
  for (let j = 0; j < quantas; j += 1) {
    // As larguras de uma fiada somam a folha: sorteia e reparte.
    const partes: number[] = []
    let soma = 0
    while (soma < LARGURA) {
      const w = larg[0] + r() * (larg[1] - larg[0])
      partes.push(w)
      soma += w
    }
    const k = LARGURA / soma
    let a = 0
    for (const parte of partes) {
      const w = parte * k
      const v = r()
      x.fillStyle = v > 0.5 ? mistura(cor, claro, (v - 0.5) * 1.6 * varia) : mistura(cor, escuro, (0.5 - v) * 1.5 * varia)
      x.beginPath()
      x.roundRect(a + 0.025, y + j * alto + 0.025, w - 0.05, alto - 0.05, min(0.09, alto * 0.2))
      x.fill()
      a += w
    }
  }
}

/** Um trilho deitado na folha inteira: o leito de brita, os dormentes e as duas barras. */
export function trilho(x: Ctx, y: number, semente: number, leito = '#a39b8c', comLeito = true, pedrinhas: readonly string[] = CORES_DA_BRITA): void {
  const r = sorteio(semente)
  if (comLeito) {
    x.fillStyle = mistura(leito, '#5f574e', 0.25)
    x.fillRect(0, y - 2.1, LARGURA, 4.2)
    x.fillStyle = leito
    x.fillRect(0, y - 1.94, LARGURA, 3.88)
    brita(x, 0, y - 2.1, LARGURA, 4.2, LARGURA * 58, semente + 1, pedrinhas)
  }
  const passo = 0.625
  for (let i = 0; i < LARGURA / passo; i += 1) {
    const k = r()
    const cor = mistura(COR.lenha, k > 0.5 ? COR.carvalho : '#574437', abs(k - 0.5) * 0.9)
    const a = i * passo + 0.18
    const desvio = (r() - 0.5) * 0.08
    x.fillStyle = 'rgba(40,32,30,0.35)'
    x.fillRect(a + 0.03, y - 1.56 + desvio, 0.27, 3.2)
    x.fillStyle = cor
    x.fillRect(a, y - 1.6 + desvio, 0.27, 3.2)
    x.fillStyle = alfa(tons(cor).luz, 0.4)
    x.fillRect(a, y - 1.6 + desvio, 0.07, 3.2)
    x.fillStyle = alfa(tons(cor).traco, 0.4)
    x.fillRect(a + 0.225, y - 1.6 + desvio, 0.045, 3.2)
  }
  for (const s of [-1, 1]) {
    x.fillStyle = 'rgba(40,32,30,0.3)'
    x.fillRect(0, y + s * 1.05 - 0.04, LARGURA, 0.24)
    x.fillStyle = '#5b5552'
    x.fillRect(0, y + s * 1.05 - 0.1, LARGURA, 0.2)
    x.fillStyle = '#cfd0c9'
    x.fillRect(0, y + s * 1.05 - 0.07, LARGURA, 0.08)
  }
}

/** Um lampião visto de cima, com a sombra curta no chão. */
export function lampiao(x: Ctx, res: number, cx: number, cy: number): void {
  x.fillStyle = 'rgba(30,30,34,0.26)'
  poligono(x, [[cx - 0.07, cy], [cx + 0.55, cy + 1.1], [cx + 0.72, cy + 1.02], [cx + 0.1, cy - 0.06]])
  x.fill()
  bola(x, cx, cy, 0.2)
  pintar(x, res, COR.ferro, { traco: 0.05 })
  bola(x, cx, cy, 0.11)
  x.fillStyle = COR.amarelo
  x.fill()
}
