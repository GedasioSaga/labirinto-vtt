/**
 * O DESENHO DO TIRO DE CANHÃO (ideia 18), em canvas 2D por cima do mapa, igual no mestre e na jogadora. Cores e formas
 * do protótipo aprovado (`docs/design/imersao/canhao/mira.js` e `efeitos.js`): latão para a mira, brasa para a recusa
 * e para o aviso do canhão inimigo, creme para o anel que fecha. Puro sobre o contexto: quem chama é
 * `components/canhao/PalcoDoCanhao.tsx`, que dá a câmera (a mesma `data-camera` do canvas do mapa) e o relógio.
 */
import { espalhamento, type CanhaoResolvido, type FormaDoTiro, type Ponto, type RecusaDaMira } from '../../regras/canhao'
import type { ModeloDoCanhao } from '../../types/mapa/objetos'

export const LATAO = '#f3ba66'
export const BRASA = '#f0796c'
export const CREME = '#eceae4'
const CONTORNO = 'rgba(12, 12, 14, 0.72)'
const FUMACA = 'rgba(46, 42, 40, 0.55)'
const MANCHA = 'rgba(20, 16, 14, 0.5)'

/** O tiro que o palco desenha: o do mestre (tudo) ou o que chegou à jogadora (só o que ela vê). */
export interface TiroNaTela {
  readonly id: string
  readonly modelo: ModeloDoCanhao
  readonly forma: FormaDoTiro
  readonly voo: number
  readonly area: number
  readonly quedas: readonly Ponto[]
  readonly origem?: Ponto
  readonly faixa?: ReadonlyArray<readonly [Ponto, Ponto]>
  readonly tremor?: { readonly px: number; readonly s: number }
  /** `performance.now()` de quando a bala saiu (no mestre) ou chegou (na jogadora). */
  readonly inicio: number
}

export interface Camera {
  readonly x: number
  readonly y: number
  readonly escala: number
}

/** A mira do canhão pego, como o mestre a vê agora. */
export interface MiraNaTela {
  readonly canhao: CanhaoResolvido
  readonly origem: Ponto
  readonly frente: number
  readonly ponto: Ponto
  readonly casas: number
  readonly firmeza: number
  readonly recusa: RecusaDaMira | null
  /** 0 a 1: a volta de entrada da mira depois de pegar. */
  readonly entrada: number
}

/** Quanto cada bala espera depois da primeira (o leque solta em 0,035 s; a rajada, em 0,1 s). */
export function atrasoDaBala(forma: FormaDoTiro, i: number): number {
  if (forma === 'leque') return i * 0.035
  if (forma === 'rajada') return i * 0.1
  return 0
}
/** Quanto dura o que fica no chão depois da queda (fumaça; o jato queima 6 s), em s. */
export function duracaoDaQueda(forma: FormaDoTiro): number {
  return forma === 'jato' ? 6 : 2.4
}
/** O tiro inteiro, do disparo ao fim da fumaça, em s. */
export function duracaoDoTiro(t: Pick<TiroNaTela, 'forma' | 'voo' | 'quedas'>): number {
  return t.voo + atrasoDaBala(t.forma, Math.max(t.quedas.length - 1, 0)) + duracaoDaQueda(t.forma)
}

const naTela = (cam: Camera, p: Ponto): Ponto => ({ x: cam.x + p.x * cam.escala, y: cam.y + p.y * cam.escala })
const suave = (u: number) => 1 - Math.pow(1 - Math.min(Math.max(u, 0), 1), 3)

/** Um número fixo por bala (a fumaça de cada queda é sempre a mesma, nos dois lados). */
function semente(i: number, k: number): number {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** O anel do alcance (a faixa morta perto do pé hachurada) e a linha até a mira: reta tracejada ou a parábola do arco. */
export function desenharAlcance(c: CanvasRenderingContext2D, cam: Camera, mira: MiraNaTela, grid: number): void {
  const o = naTela(cam, mira.origem)
  const k = grid * cam.escala
  const inteira = mira.canhao.abertura >= 360
  const meia = (mira.canhao.abertura * Math.PI) / 360
  const de = inteira ? 0 : mira.frente - meia
  const ate = inteira ? Math.PI * 2 : mira.frente + meia
  c.save()
  c.globalAlpha = Math.min(1, mira.entrada * 1.6)
  const fundo = c.createRadialGradient(o.x, o.y, mira.canhao.min * k, o.x, o.y, mira.canhao.max * k)
  fundo.addColorStop(0, 'rgba(243, 186, 102, 0.03)')
  fundo.addColorStop(1, 'rgba(243, 186, 102, 0.13)')
  c.beginPath()
  c.arc(o.x, o.y, mira.canhao.max * k, de, ate)
  c.arc(o.x, o.y, mira.canhao.min * k, ate, de, true)
  c.closePath()
  c.fillStyle = fundo
  c.fill()
  c.setLineDash([6, 5])
  c.lineWidth = 1.5
  c.strokeStyle = 'rgba(243, 186, 102, 0.55)'
  c.stroke()
  if (mira.canhao.min >= 2) {
    c.beginPath()
    c.arc(o.x, o.y, mira.canhao.min * k, de, ate)
    if (!inteira) c.lineTo(o.x, o.y)
    c.closePath()
    c.fillStyle = 'rgba(240, 121, 108, 0.1)'
    c.fill()
  }
  c.setLineDash([8, 7])
  c.lineWidth = 2
  c.strokeStyle = mira.recusa === null ? 'rgba(236, 234, 228, 0.7)' : BRASA
  const p = naTela(cam, mira.ponto)
  c.beginPath()
  c.moveTo(o.x, o.y)
  if (mira.canhao.forma === 'arco') {
    const alto = (1.6 + 0.24 * mira.casas) * k * 0.8
    c.quadraticCurveTo((o.x + p.x) / 2, (o.y + p.y) / 2 - alto * 2, p.x, p.y)
  } else c.lineTo(p.x, p.y)
  c.stroke()
  c.restore()
}

/** A mira: o anel do espalho (fecha quando ela firma), as garras que entram girando e a cruz. A recusa sai numa pílula. */
export function desenharMira(c: CanvasRenderingContext2D, cam: Camera, mira: MiraNaTela, grid: number, agoraS: number): void {
  const p = naTela(cam, mira.ponto)
  const k = grid * cam.escala
  const u = mira.entrada
  const giro = -2 * Math.PI * Math.pow(1 - u, 1.4) * Math.cos(u * Math.PI * 0.58)
  const escala = 1.75 - 0.75 * suave(u)
  const espalho = mira.canhao.forma === 'leque' ? Math.max(mira.casas * Math.tan((espalhamento(mira.canhao, mira.casas, mira.firmeza) * Math.PI) / 360), 0.5) : espalhamento(mira.canhao, mira.casas, mira.firmeza)
  const raio = Math.max(10, (espalho + mira.canhao.area * 0.5) * k) * escala
  const cor = mira.recusa === null ? LATAO : BRASA
  const garras = mira.canhao.modelo === 'gigante' ? 8 : mira.canhao.modelo === 'morteiro' ? 6 : mira.canhao.modelo === 'jato' ? 5 : mira.canhao.modelo === 'antiaereo' ? 3 : 4
  const girando = mira.canhao.modelo === 'antiaereo' ? agoraS * 0.7 : 0
  c.save()
  c.translate(p.x, p.y)
  c.rotate(giro + girando)
  for (const [largura, tinta] of [[5.4, CONTORNO], [3, cor]] as const) {
    c.lineWidth = largura
    c.strokeStyle = tinta
    c.beginPath()
    c.arc(0, 0, raio, 0, Math.PI * 2)
    c.stroke()
    for (let i = 0; i < garras; i++) {
      const a = (i / garras) * Math.PI * 2
      c.beginPath()
      c.moveTo(Math.cos(a) * (raio + 4), Math.sin(a) * (raio + 4))
      c.lineTo(Math.cos(a) * (raio + 12), Math.sin(a) * (raio + 12))
      c.stroke()
    }
    c.beginPath()
    c.moveTo(-6, 0)
    c.lineTo(6, 0)
    c.moveTo(0, -6)
    c.lineTo(0, 6)
    c.stroke()
  }
  c.restore()
  if (mira.firmeza >= 0.98 && mira.recusa === null) {
    c.save()
    c.strokeStyle = 'rgba(255, 241, 210, 0.85)'
    c.lineWidth = 1.5
    c.beginPath()
    c.arc(p.x, p.y, raio + 3, 0, Math.PI * 2)
    c.stroke()
    c.restore()
  }
  if (mira.recusa !== null) pilula(c, mira.recusa, p.x, p.y - raio - 22, BRASA)
}

function pilula(c: CanvasRenderingContext2D, texto: string, x: number, y: number, cor: string): void {
  c.save()
  c.font = '600 12.5px system-ui, sans-serif'
  const w = c.measureText(texto).width + 20
  c.fillStyle = 'rgba(19, 19, 23, 0.9)'
  c.beginPath()
  c.roundRect(x - w / 2, y - 12, w, 24, 12)
  c.fill()
  c.fillStyle = cor
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(texto, x, y + 0.5)
  c.restore()
}

/** A faixa do aviso: os pedaços do caminho que a tela pode ver, com a linha que corre até a queda. */
function desenharFaixa(c: CanvasRenderingContext2D, cam: Camera, tiro: TiroNaTela, grid: number, t: number): void {
  if (tiro.faixa === undefined || t > tiro.voo + 0.3) return
  const largura = Math.max(tiro.area, 0.5) * 1.6 * grid * cam.escala
  const corre = Math.min(t / Math.max(tiro.voo, 0.1), 1)
  c.save()
  c.lineCap = 'round'
  for (const [a, b] of tiro.faixa) {
    const pa = naTela(cam, a)
    const pb = naTela(cam, b)
    c.strokeStyle = 'rgba(240, 100, 88, 0.2)'
    c.lineWidth = largura
    c.beginPath()
    c.moveTo(pa.x, pa.y)
    c.lineTo(pb.x, pb.y)
    c.stroke()
    c.strokeStyle = 'rgba(240, 100, 88, 0.95)'
    c.lineWidth = 2.5
    c.beginPath()
    c.moveTo(pa.x, pa.y)
    c.lineTo(pa.x + (pb.x - pa.x) * corre, pa.y + (pb.y - pa.y) * corre)
    c.stroke()
  }
  c.restore()
}

function bala(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = '#1b1a1c'
  c.strokeStyle = 'rgba(236, 234, 228, 0.35)'
  c.lineWidth = 1
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
  c.stroke()
}

/** Uma bala em voo: na reta corre do cano à queda; no arco sobe e desce, com a sombra no chão; sem a boca, só desce. */
function desenharVoo(c: CanvasRenderingContext2D, cam: Camera, tiro: TiroNaTela, q: Ponto, u: number, grid: number): void {
  const k = grid * cam.escala
  const pq = naTela(cam, q)
  const raio = Math.max(3, (tiro.modelo === 'gigante' ? 0.32 : tiro.forma === 'leque' || tiro.forma === 'rajada' ? 0.1 : 0.2) * k)
  if (tiro.forma === 'jato') {
    if (tiro.origem === undefined) return
    const po = naTela(cam, tiro.origem)
    for (let i = 0; i < 14; i++) {
      const s = (i / 14) * u
      const x = po.x + (pq.x - po.x) * s
      const y = po.y + (pq.y - po.y) * s
      c.fillStyle = i % 2 === 0 ? 'rgba(243, 154, 85, 0.75)' : 'rgba(240, 121, 60, 0.6)'
      c.beginPath()
      c.arc(x + (semente(i, 1) - 0.5) * 6, y + (semente(i, 2) - 0.5) * 6, (0.18 + 0.3 * s) * k, 0, Math.PI * 2)
      c.fill()
    }
    return
  }
  if (tiro.origem === undefined) {
    // Ela não vê o canhão: a bala aparece só na descida, já em cima da queda.
    if (tiro.forma !== 'arco' || u < 0.65) return
    const desce = (1 - u) / 0.35
    c.fillStyle = 'rgba(12, 12, 14, 0.35)'
    c.beginPath()
    c.ellipse(pq.x, pq.y, raio * (1.6 - desce * 0.6), raio * (0.9 - desce * 0.3), 0, 0, Math.PI * 2)
    c.fill()
    bala(c, pq.x, pq.y - desce * 2.2 * k, raio * (1 + desce * 0.5))
    return
  }
  const po = naTela(cam, tiro.origem)
  const x = po.x + (pq.x - po.x) * u
  const y = po.y + (pq.y - po.y) * u
  if (tiro.forma === 'arco') {
    const casas = Math.hypot(q.x - tiro.origem.x, q.y - tiro.origem.y) / grid
    const alto = (1.6 + 0.24 * casas) * k * 4 * u * (1 - u)
    c.fillStyle = 'rgba(12, 12, 14, 0.35)'
    c.beginPath()
    c.ellipse(x, y, raio * 1.3, raio * 0.8, 0, 0, Math.PI * 2)
    c.fill()
    bala(c, x, y - alto, raio * (1 + (alto / k) * 0.12))
    return
  }
  bala(c, x, y, raio)
}

/** A queda: clarão, anel, fumaça e a marca, cada especialidade do seu jeito (`efeitos.js:74-90` do protótipo). */
function desenharQueda(c: CanvasRenderingContext2D, cam: Camera, tiro: TiroNaTela, q: Ponto, i: number, s: number, grid: number): void {
  const k = grid * cam.escala
  const p = naTela(cam, q)
  const miuda = tiro.forma === 'leque'
  const area = Math.max(tiro.area, miuda ? 0.25 : 0.4) * k
  const noAr = tiro.modelo === 'antiaereo' ? 0.6 * k * (1 - Math.min(s / 1.5, 1)) : 0
  c.save()
  // A marca no chão (o órgão não marca; o jato deixa fogo).
  if (tiro.forma === 'jato') {
    const vida = 1 - s / 6
    for (let j = 0; j < 5; j++) {
      const bruxa = 0.75 + 0.25 * Math.sin(s * 9 + j * 2.1)
      c.fillStyle = `rgba(243, ${120 + j * 12}, 60, ${0.55 * vida * bruxa})`
      c.beginPath()
      c.arc(p.x + (semente(i, j) - 0.5) * area * 1.6, p.y + (semente(i, j + 7) - 0.5) * area * 1.6, area * (0.35 + 0.2 * semente(i, j + 3)), 0, Math.PI * 2)
      c.fill()
    }
  } else if (!miuda && tiro.modelo !== 'antiaereo') {
    c.fillStyle = MANCHA
    c.globalAlpha = Math.max(0, 1 - s / 2.4)
    c.beginPath()
    c.ellipse(p.x, p.y, Math.max(area, 0.6 * k), Math.max(area, 0.6 * k) * 0.82, semente(i, 9) * Math.PI, 0, Math.PI * 2)
    c.fill()
    c.globalAlpha = 1
  }
  // Clarão (0,25 s).
  if (s < 0.25) {
    const forca = (tiro.modelo === 'gigante' ? 0.9 : 0.7) * (1 - s / 0.25)
    const halo = c.createRadialGradient(p.x, p.y - noAr, 0, p.x, p.y - noAr, area * 2.2 + 12)
    halo.addColorStop(0, `rgba(255, 241, 210, ${forca})`)
    halo.addColorStop(1, 'rgba(255, 200, 120, 0)')
    c.fillStyle = halo
    c.beginPath()
    c.arc(p.x, p.y - noAr, area * 2.2 + 12, 0, Math.PI * 2)
    c.fill()
  }
  // Anel que abre (0,6 s), do tamanho da área.
  if (s < 0.6 && !miuda) {
    const u = suave(s / 0.6)
    c.strokeStyle = `rgba(243, 186, 102, ${0.8 * (1 - u)})`
    c.lineWidth = 3
    c.beginPath()
    c.arc(p.x, p.y - noAr, (area * 1.6 + 0.6 * k) * u, 0, Math.PI * 2)
    c.stroke()
  }
  // Fumaça que sobe e some.
  const nuvens = miuda ? 2 : tiro.modelo === 'gigante' ? 9 : 6
  for (let j = 0; j < nuvens; j++) {
    const u = Math.min(s / 2.2, 1)
    const a = semente(i, j) * Math.PI * 2
    const longe = area * (0.3 + 0.9 * semente(i, j + 11)) * suave(u)
    c.fillStyle = tiro.forma === 'jato' ? 'rgba(60, 40, 30, 0.35)' : FUMACA
    c.globalAlpha = 0.9 * (1 - u)
    c.beginPath()
    c.arc(p.x + Math.cos(a) * longe, p.y - noAr + Math.sin(a) * longe * 0.7 - u * 0.8 * k, (0.25 + 0.35 * u) * k * (miuda ? 0.5 : 1), 0, Math.PI * 2)
    c.fill()
  }
  c.restore()
}

/** Um tiro inteiro no instante `t` (s desde o início). Devolve quantas quedas já aconteceram. */
export function desenharTiro(c: CanvasRenderingContext2D, cam: Camera, tiro: TiroNaTela, grid: number, t: number): number {
  desenharFaixa(c, cam, tiro, grid, t)
  let caidas = 0
  tiro.quedas.forEach((q, i) => {
    const local = t - atrasoDaBala(tiro.forma, i)
    if (local < 0) return
    if (local < tiro.voo) desenharVoo(c, cam, tiro, q, local / tiro.voo, grid)
    else {
      caidas += 1
      if (local - tiro.voo < duracaoDaQueda(tiro.forma)) desenharQueda(c, cam, tiro, q, i, local - tiro.voo, grid)
    }
  })
  return caidas
}
