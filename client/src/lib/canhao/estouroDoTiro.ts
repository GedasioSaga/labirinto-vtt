/**
 * O ESTOURO DO CANHÃO (`docs/design/imersao/canhao/efeitos.js`): o fogo e a fumaça da boca, a bala com a sombra e o rastro,
 * a queda com brasa, poeira, pedras que quicam, a marca que fica no chão, o fogo do jato, o clarão e as ondas do baque
 * que caiu fora da vista.
 *
 * Tudo é função do instante `t`: cada pedaço nasce sorteado pela semente do tiro e anda por uma conta fechada (velocidade
 * que o ar freia, altura que a gravidade puxa). Por isso o mesmo tiro é igual em toda tela, um quadro atrasado não muda
 * o desenho e nada fica guardado entre um quadro e outro além da lista de cada tiro.
 */
import { atrasoDaBala, type Ponto } from '../../regras/canhao'
import type { ModeloDoCanhao } from '../../types/mapa/objetos'
import type { TiroNaTela } from './desenhoDoTiro'
import { alturaDoArco } from './miraDoCanhao'
import { carimbar, carimbarMarca, limitar, naTela, sementeDe, sorteio, VOLTA, type Camera, type Nuvem } from './tintaDoCanhao'

type Pincel = CanvasRenderingContext2D

interface Pedaco {
  readonly tipo: Nuvem | 'pedra'
  readonly cor?: string
  /** Fogo e brasa somam luz; fumaça e poeira cobrem. */
  readonly soma: boolean
  /** Nasce nisto, em s do tiro. */
  readonly nasce: number
  readonly vida: number
  readonly x: number
  readonly y: number
  readonly vx: number
  readonly vy: number
  readonly alt: number
  readonly va: number
  readonly pesa: number
  readonly freio: number
  readonly gira: number
  readonly rola: number
  readonly r0: number
  readonly r1: number
}

/** O tamanho do estouro da boca por especialidade (`efeitos.js:62`). */
const FORCA_DA_BOCA: Readonly<Record<ModeloDoCanhao, number>> = { muralha: 1, morteiro: 0.9, orgao: 1.1, antiaereo: 0.45, jato: 0.5, gigante: 2.1 }
/** As alturas valem 80% na tela: o mapa é visto de cima. */
const ALTURA_NA_TELA = 0.8

export interface Ajuste {
  /** Movimento reduzido: poucas nuvens paradas, sem clarão, sem pedras. */
  readonly calmo?: boolean
  /** Outro clarão acabou de acender: este não acende (a tela nunca pisca mais de duas vezes por segundo). */
  readonly semClarao?: boolean
}

const listas = new Map<string, readonly Pedaco[]>()
const LISTAS_GUARDADAS = 24

type Nasce = Partial<Pedaco> & Pick<Pedaco, 'tipo' | 'x' | 'y' | 'vida' | 'r0' | 'r1'>

/** Os pedaços do tiro inteiro, em casas e segundos: a boca na hora 0 e cada queda na hora dela. */
function pedacosDe(tiro: TiroNaTela, grid: number, calmo: boolean): readonly Pedaco[] {
  const chave = [tiro.id, tiro.modelo, tiro.voo, tiro.quedas.length, tiro.boca?.x ?? '', tiro.boca?.y ?? '', calmo].join()
  const pronta = listas.get(chave)
  if (pronta !== undefined) return pronta
  const r = sorteio(sementeDe(tiro.id))
  const lista: Pedaco[] = []
  const solta = (o: Nasce): void => {
    lista.push({ soma: false, nasce: 0, vx: 0, vy: 0, alt: 0, va: 0, pesa: 0, freio: 2.2, gira: r() * VOLTA, rola: (r() - 0.5) * 1.4, ...o })
  }
  const jorro = (n: number, x: number, y: number, ang: number, abre: number, vel: number, o: Omit<Nasce, 'x' | 'y'>): void => {
    for (let i = 0; i < n; i++) {
      const a = ang + (r() - 0.5) * abre
      const v = vel * (0.35 + r() * 0.8)
      const varia = () => 0.7 + r() * 0.6
      solta({ ...o, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: o.vida * varia(), r0: o.r0 * varia(), r1: o.r1 * varia() })
    }
  }
  const pedras = (n: number, x: number, y: number, vel: number, nasce: number): void => {
    for (let i = 0; i < n; i++) {
      const a = r() * VOLTA
      const v = vel * (0.3 + r())
      solta({ tipo: 'pedra', cor: r() > 0.5 ? '#8f8a80' : '#b9b3a5', nasce, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, va: 4 + r() * 6, pesa: 17, freio: 0.8, vida: 1.1 + r() * 0.5, r0: 0.05 + r() * 0.09, r1: 0 })
    }
  }
  daBoca(tiro, grid, calmo, solta, jorro)
  tiro.quedas.forEach((q, i) => {
    const nasce = tiro.voo + atrasoDaBala(tiro.forma, i)
    daQueda(tiro, { x: q.x / grid, y: q.y / grid }, nasce, calmo, solta, jorro, pedras)
  })
  if (listas.size >= LISTAS_GUARDADAS) listas.delete(listas.keys().next().value ?? '')
  listas.set(chave, lista)
  return lista
}

type Solta = (o: Nasce) => void
type Jorro = (n: number, x: number, y: number, ang: number, abre: number, vel: number, o: Omit<Nasce, 'x' | 'y'>) => void
type Pedras = (n: number, x: number, y: number, vel: number, nasce: number) => void

/** Para onde o cano aponta, visto da boca do desenho. `null` = esta tela não vê o canhão. */
export function rumoDoTiro(tiro: TiroNaTela): number | null {
  const ate = tiro.quedas[0] ?? tiro.saidas?.[0]
  const de = tiro.origem
  return de === undefined || ate === undefined ? null : Math.atan2(ate.y - de.y, ate.x - de.x)
}

function daBoca(tiro: TiroNaTela, grid: number, calmo: boolean, solta: Solta, jorro: Jorro): void {
  const ang = rumoDoTiro(tiro)
  const boca = tiro.boca ?? tiro.origem
  if (ang === null || boca === undefined || tiro.modelo === 'jato') return
  const x = boca.x / grid
  const y = boca.y / grid
  const k = FORCA_DA_BOCA[tiro.modelo]
  const abre = tiro.modelo === 'orgao' ? 1.1 : 0.7
  if (calmo) {
    jorro(6, x, y, ang, abre, 1.2, { tipo: 'fumaca', vida: 0.9, r0: 0.4 * k, r1: 0.9 * k })
    return
  }
  solta({ tipo: 'fogo', soma: true, x: x + Math.cos(ang) * 0.3 * k, y: y + Math.sin(ang) * 0.3 * k, vida: 0.13, r0: 0.75 * k, r1: 1.1 * k })
  jorro(Math.round(5 * k) + 2, x, y, ang, abre * 0.7, 9 * k, { tipo: 'fogo', soma: true, vida: 0.16, r0: 0.4 * k, r1: 0.15 })
  jorro(Math.round(14 * Math.min(1.6, k)), x, y, ang, abre, 5.5 * k, { tipo: 'fumaca', vida: tiro.modelo === 'gigante' ? 2.2 : 1.15, r0: 0.28 * k, r1: k, freio: 3.2 })
  if (k <= 0.8) return
  for (const lado of [-1, 1]) jorro(4, x, y, ang + lado * 1.45, 0.5, 3.2 * k, { tipo: 'fumaca', vida: 0.8, r0: 0.2 * k, r1: 0.6 * k, freio: 3.4 })
  // O coice levanta a poeira de trás da peça.
  jorro(8, x - Math.cos(ang) * 1.2, y - Math.sin(ang) * 1.2, ang + Math.PI, 3, 1.6 * k, { tipo: 'poeira', vida: 0.9, r0: 0.2, r1: 0.7 * k })
}

function daQueda(tiro: TiroNaTela, q: Ponto, nasce: number, calmo: boolean, solta: Solta, jorro: Jorro, pedras: Pedras): void {
  const { x, y } = q
  if (tiro.modelo === 'jato') return
  if (tiro.modelo === 'orgao') {
    if (!calmo) pedras(2, x, y, 2, nasce)
    solta({ tipo: 'poeira', x, y, nasce, vida: calmo ? 0.7 : 0.4, r0: 0.15, r1: 0.45 })
    return
  }
  const ar = tiro.modelo === 'antiaereo'
  const k = ar ? 0.5 : Math.max(0.8, tiro.area * 0.72)
  if (calmo) {
    jorro(8, x, y, 0, VOLTA, k, { tipo: 'poeira', nasce, vida: 1, r0: 0.4 * k, r1: k })
    return
  }
  if (ar) {
    solta({ tipo: 'fogo', soma: true, x, y, nasce, alt: 0.6, vida: 0.12, r0: 0.5, r1: 0.7 })
    jorro(5, x, y, 0, VOLTA, 1.3, { tipo: 'escura', nasce, alt: 0.6, vida: 1.1, r0: 0.3, r1: 0.62 })
    return
  }
  solta({ tipo: 'fogo', soma: true, x, y, nasce, vida: 0.24, r0: 1.1 * k, r1: 1.9 * k })
  solta({ tipo: 'fogo', soma: true, x, y, nasce, vida: 0.14, r0: 0.7 * k, r1: 1.1 * k })
  jorro(Math.round(10 * k), x, y, 0, VOLTA, 6 * k, { tipo: 'brasa', soma: true, nasce, vida: 0.42, r0: 0.62 * k, r1: 0.2 })
  jorro(Math.round(12 + 9 * k), x, y, 0, VOLTA, 4.4 * k, { tipo: 'poeira', nasce, vida: 1 + 0.4 * k, r0: 0.45 * k, r1: 1.25 * k, freio: 3 })
  jorro(Math.round(4 + 3 * k), x, y, 0, VOLTA, 1.2 * k, { tipo: 'escura', nasce, vida: 1.2 + 0.4 * k, r0: 0.4 * k, r1: 0.95 * k, va: 1.2 })
  pedras(Math.round(7 * k) + 3, x, y, 3.2 * Math.sqrt(k), nasce)
}

/** A altura de um pedaço `t` s depois de nascer: sobe, cai, quica uma vez a 30% e para. */
function alturaEm(p: Pedaco, t: number): number {
  if (p.pesa === 0) return p.alt + p.va * t
  const cai = (2 * p.va) / p.pesa
  if (t < cai) return p.va * t - (p.pesa * t * t) / 2
  const v = p.va * 0.3
  const s = t - cai
  return Math.max(0, v * s - (p.pesa * s * s) / 2)
}

const efeito = (tiro: TiroNaTela, qual: 'fumaca' | 'clarao'): number => tiro.efeitos?.[qual] ?? 1

/** Os pedaços vivos no instante `t`: primeiro o que cobre, depois o que soma luz. */
export function desenharPedacos(c: Pincel, cam: Camera, tiro: TiroNaTela, grid: number, t: number, ajuste: Ajuste = {}): void {
  const z = grid * cam.escala
  const lista = pedacosDe(tiro, grid, ajuste.calmo === true)
  const fumaca = efeito(tiro, 'fumaca')
  const fogo = efeito(tiro, 'clarao')
  c.save()
  for (const soma of [false, true]) {
    const forca = soma ? fogo : fumaca
    if (soma) c.globalCompositeOperation = 'lighter'
    for (const p of lista) {
      const s = t - p.nasce
      if (p.soma !== soma || s < 0 || s >= p.vida) continue
      const u = s / p.vida
      const anda = (1 - Math.exp(-p.freio * s)) / p.freio
      const x = cam.x + (p.x + p.vx * anda) * z
      const y = cam.y + (p.y + p.vy * anda) * z - alturaEm(p, s) * z * ALTURA_NA_TELA
      if (p.tipo === 'pedra') {
        const r = p.r0 * z
        c.globalAlpha = u > 0.75 ? (1 - u) * 4 : 1
        c.fillStyle = p.cor ?? '#8f8a80'
        c.translate(x, y)
        c.rotate((p.gira + p.rola * s) * 3)
        c.fillRect(-r, -r * 0.7, r * 2, r * 1.4)
        c.rotate(-(p.gira + p.rola * s) * 3)
        c.translate(-x, -y)
        c.globalAlpha = 1
        continue
      }
      if (forca <= 0) continue
      const r = (p.r0 + (p.r1 - p.r0) * (1 - (1 - u) * (1 - u))) * z
      carimbar(c, p.tipo, x, y, r, p.gira + p.rola * s, (soma ? 1 - u * u : Math.min(1, u * 8 + 0.35) * (1 - u)) * forca)
    }
  }
  c.restore()
}

/** O que se vê de uma bala: até onde ela vai na tela, em quanto tempo e se ela some ali, ainda no ar (`saidas`). */
export interface Voo {
  readonly ate: Ponto
  readonly s: number
  readonly some: boolean
}

interface BalaNaTela {
  readonly x: number
  /** Já com a altura: onde a bala aparece. */
  readonly y: number
  readonly chaoY: number
  readonly alt: number
}

/** Onde a bala está em `u` (0 a 1 do voo): na reta corre do cano à queda; no arco sobe e desce; sem a boca, só desce. */
function ondeEstaABala(cam: Camera, tiro: TiroNaTela, { ate, some }: Voo, u: number, grid: number): BalaNaTela | null {
  const z = grid * cam.escala
  const q = naTela(cam, ate)
  if (tiro.origem === undefined) {
    // Ela não vê o canhão: a bala aparece só na descida, já em cima da queda.
    if (tiro.forma !== 'arco' || u < 0.65) return null
    const alt = ((1 - u) / 0.35) * 2.8
    return { x: q.x, y: q.y - alt * z * ALTURA_NA_TELA, chaoY: q.y, alt }
  }
  if (u < 0) return null
  const b = naTela(cam, tiro.boca ?? tiro.origem)
  const x = b.x + (q.x - b.x) * u
  const chaoY = b.y + (q.y - b.y) * u
  if (tiro.forma !== 'arco') return { x, y: chaoY, chaoY, alt: 0 }
  const casas = Math.hypot(ate.x - tiro.origem.x, ate.y - tiro.origem.y) / grid
  // A que some no caminho só sobe: a tela não sabe onde ela desce.
  const alt = alturaDoArco(casas) * (some ? u * (2 - u) : 4 * u * (1 - u))
  return { x, y: chaoY - alt * z * ALTURA_NA_TELA, chaoY, alt }
}

const TAMANHO_DA_BALA: Readonly<Partial<Record<ModeloDoCanhao, number>>> = { gigante: 2.3, orgao: 0.42, antiaereo: 0.6 }
/** A que cai fora da vista apaga nesta parte do fim do caminho. */
const APAGA_NO_FIM = 0.3
/** O rastro de fumaça: um sopro a cada tanto, e quanto cada um dura, em s. */
const RASTRO = { cada: 0.025, vida: 0.5 } as const

/** A fumaça que a bala deixa no caminho: some sozinha, também depois de ela cair. */
export function desenharRastro(c: Pincel, cam: Camera, tiro: TiroNaTela, voo: Voo, t: number, grid: number, ajuste: Ajuste = {}): void {
  const forca = efeito(tiro, 'fumaca')
  if (ajuste.calmo === true || forca <= 0 || tiro.forma === 'jato' || tiro.modelo === 'orgao') return
  const z = grid * cam.escala
  const [r0, r1] = tiro.modelo === 'gigante' ? [0.4, 0.9] : [0.15, 0.36]
  const ate = Math.min(t, voo.s)
  for (let s = Math.ceil(Math.max(t - RASTRO.vida, 0) / RASTRO.cada) * RASTRO.cada; s < ate; s += RASTRO.cada) {
    const b = ondeEstaABala(cam, tiro, voo, s / voo.s, grid)
    if (b === null) continue
    const u = (t - s) / RASTRO.vida
    carimbar(c, 'fumaca', b.x, b.y, (r0 + (r1 - r0) * (1 - (1 - u) * (1 - u))) * z, s * 91, Math.min(1, u * 8 + 0.35) * (1 - u) * 0.5 * forca)
  }
}

/** A bala: a sombra no chão, o risco da pressa no tiro reto e a esfera que cresce quando sobe. */
export function desenharBala(c: Pincel, cam: Camera, tiro: TiroNaTela, voo: Voo, u: number, grid: number, ajuste: Ajuste = {}): void {
  const z = grid * cam.escala
  const b = ondeEstaABala(cam, tiro, voo, u, grid)
  if (b === null) return
  const r = Math.max(2.5, 0.15 * z * (TAMANHO_DA_BALA[tiro.modelo] ?? 1)) * (1 + b.alt * 0.05)
  c.save()
  if (voo.some) c.globalAlpha = Math.min(1, (1 - u) / APAGA_NO_FIM)
  c.fillStyle = `rgba(0, 0, 0, ${b.alt > 0.5 ? 0.42 : 0.3})`
  c.beginPath()
  c.ellipse(b.x + (b.alt > 0.5 ? 0 : 2), b.chaoY + 3, r * 1.15, r * 0.7, 0, 0, VOLTA)
  c.fill()
  const de = tiro.boca ?? tiro.origem
  if (tiro.forma !== 'arco' && ajuste.calmo !== true && de !== undefined) {
    const a = Math.atan2(voo.ate.y - de.y, voo.ate.x - de.x)
    const saiu = Math.hypot(voo.ate.x - de.x, voo.ate.y - de.y) * cam.escala * u
    const risca = Math.min(z * (tiro.modelo === 'orgao' ? 0.5 : 1.1), saiu)
    c.strokeStyle = 'rgba(255, 226, 170, 0.55)'
    c.lineWidth = r * 1.1
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(b.x, b.y)
    c.lineTo(b.x - Math.cos(a) * risca, b.y - Math.sin(a) * risca)
    c.stroke()
  }
  const luz = c.createRadialGradient(b.x - r * 0.35, b.y - r * 0.4, 0, b.x, b.y, r)
  luz.addColorStop(0, '#8d8794')
  luz.addColorStop(0.5, '#46414a')
  luz.addColorStop(1, '#1d1a20')
  c.fillStyle = luz
  c.beginPath()
  c.arc(b.x, b.y, r, 0, VOLTA)
  c.fill()
  // A beira clara: no escuro a bala é a única coisa que se move, e tem de aparecer.
  c.strokeStyle = 'rgba(236, 234, 228, 0.4)'
  c.lineWidth = 1.2
  c.stroke()
  c.restore()
}

/** O jorro do jato: fogo que corre do cano à mira e fica mais largo e mais escuro no caminho. */
export function desenharJorro(c: Pincel, cam: Camera, tiro: TiroNaTela, ate: Ponto, t: number, dura: number, grid: number, ajuste: Ajuste = {}): void {
  const de = tiro.boca ?? tiro.origem
  if (de === undefined || t > dura) return
  const calmo = ajuste.calmo === true
  const z = grid * cam.escala
  const a = naTela(cam, de)
  const b = naTela(cam, ate)
  const lado = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2
  const chega = limitar(t / 0.18, 0, 1)
  const some = limitar((dura - t) / 0.25, 0, 1)
  const n = 20
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < n; i++) {
    const u = calmo ? i / n : (i / n + t * 2.4) % 1
    if (u > chega) continue
    const balanca = calmo ? 0 : Math.sin(i * 2.4 + t * 13) * 0.1 * u * z
    carimbar(c, u < 0.55 ? 'fogo' : 'brasa', a.x + (b.x - a.x) * u + Math.cos(lado) * balanca, a.y + (b.y - a.y) * u + Math.sin(lado) * balanca, z * (0.16 + 0.55 * u), i, (u < 0.1 ? u * 10 : 1) * 0.6 * some)
  }
  c.restore()
}

/** O que fica no chão: a marca queimada, que apaga só no fim, ou o fogo do jato. `s` = há quanto a bala caiu. */
export function desenharNoChao(c: Pincel, cam: Camera, tiro: TiroNaTela, q: Ponto, i: number, s: number, dura: number, grid: number, ajuste: Ajuste = {}): void {
  const z = grid * cam.escala
  const { x, y } = naTela(cam, q)
  const some = limitar((dura - s) / 0.8, 0, 1)
  if (tiro.modelo === 'orgao' || tiro.modelo === 'antiaereo') return
  if (tiro.modelo !== 'jato') {
    const giro = ((sementeDe(tiro.id) + i * 97) % 628) / 100
    carimbarMarca(c, x, y, Math.max(tiro.area, 0.5) * z * 1.25, giro, 0.85 * Math.min(1, s / 0.05) * some)
    return
  }
  const calmo = ajuste.calmo === true
  const cresce = limitar(s / 0.25, 0, 1)
  c.save()
  c.globalAlpha = 0.5 * some
  c.fillStyle = 'rgba(24, 14, 10, 0.6)'
  c.beginPath()
  c.ellipse(x, y, z * 0.5, z * 0.44, 0, 0, VOLTA)
  c.fill()
  c.globalAlpha = 1
  c.globalCompositeOperation = 'lighter'
  for (let j = 0; j < 3; j++) {
    const fase = (q.x / grid) * 5.3 + (q.y / grid) * 3.1 + j * 2.1
    const bruxa = calmo ? 0 : Math.sin(s * 5 + fase)
    const r = z * (0.5 - j * 0.1) * cresce * (1 + bruxa * 0.1)
    carimbar(c, j === 0 ? 'brasa' : 'fogo', x + (calmo ? 0 : Math.sin(s * 3.1 + fase) * z * 0.06), y - j * z * 0.14 - bruxa * z * 0.03, r, j, (0.62 - j * 0.08) * some)
  }
  c.restore()
}

/** O anel da queda: abre do meio até passar da área, uma vez. */
export function desenharAnelDaQueda(c: Pincel, cam: Camera, tiro: TiroNaTela, q: Ponto, s: number, grid: number, ajuste: Ajuste = {}): void {
  if (tiro.modelo === 'orgao' || tiro.modelo === 'antiaereo' || tiro.modelo === 'jato' || ajuste.calmo === true) return
  const u = s / (0.24 + 0.1 * Math.max(0.8, tiro.area * 0.72))
  if (u >= 1) return
  const p = naTela(cam, q)
  c.save()
  c.strokeStyle = `rgba(255, 240, 214, ${0.6 * (1 - u)})`
  c.lineWidth = 1 + 5 * (1 - u)
  c.beginPath()
  c.arc(p.x, p.y, Math.max(1, (tiro.area * 1.6 + 0.6) * (1 - (1 - u) * (1 - u)) * grid * cam.escala), 0, VOLTA)
  c.stroke()
  c.restore()
}

const FORCA_DO_CLARAO: Readonly<Partial<Record<ModeloDoCanhao, number>>> = { muralha: 0.7, morteiro: 0.7, orgao: 0.7, antiaereo: 0.4, gigante: 1 }
const CLARAO_CHEIO_S = 0.1
/** Quanto o clarão ainda brilha `s` depois de acender. */
const brilho = (forca: number, s: number): number => (s < 0 ? 0 : s < CLARAO_CHEIO_S ? forca : forca * Math.exp(-9 * (s - CLARAO_CHEIO_S)))

/**
 * O CLARÃO: um halo de 5,5 casas em volta da boca (e da queda do gigante) e um banho curto na tela toda. No escuro ele
 * acende o preto, e só o preto: o palco fica por cima da névoa, então nada do que ela não vê aparece.
 */
export function desenharClarao(c: Pincel, cam: Camera, tiro: TiroNaTela, t: number, grid: number, tela: { readonly largura: number; readonly altura: number }, ajuste: Ajuste = {}): void {
  const forca = efeito(tiro, 'clarao')
  if (ajuste.calmo === true || ajuste.semClarao === true || forca <= 0) return
  const z = grid * cam.escala
  let banho = 0
  const acende = (onde: Ponto, f: number): void => {
    if (f < 0.02) return
    banho = Math.max(banho, f)
    const p = naTela(cam, onde)
    const r = z * 5.5 * (0.5 + f * 0.5)
    const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
    g.addColorStop(0, `rgba(255, 226, 160, ${0.6 * f})`)
    g.addColorStop(0.4, `rgba(255, 190, 110, ${0.2 * f})`)
    g.addColorStop(1, 'rgba(255, 180, 100, 0)')
    c.fillStyle = g
    c.fillRect(p.x - r, p.y - r, r * 2, r * 2)
  }
  c.save()
  c.globalCompositeOperation = 'lighter'
  const boca = tiro.boca ?? tiro.origem
  if (boca !== undefined) acende(boca, brilho((FORCA_DO_CLARAO[tiro.modelo] ?? 0) * forca, t))
  if (tiro.modelo === 'gigante') for (const q of tiro.quedas) acende(q, brilho(0.9 * forca, t - tiro.voo))
  c.restore()
  if (banho < 0.02) return
  c.save()
  c.fillStyle = `rgba(255, 238, 206, ${0.13 * banho})`
  c.fillRect(-40, -40, tela.largura + 80, tela.altura + 80)
  c.restore()
}

/** O brilho do baque no escuro: quanto dura, em quanto acende (s) e a força no miolo. Fraco: é um reflexo na fumaça, não uma luz. */
const BRILHO_NO_ESCURO = { s: 1.5, acende: 0.07, forca: 0.46, calmo: 0.2 } as const
/** As nuvens contra a luz, em raios do brilho: sempre as mesmas, para o desenho não mudar de um tiro para o outro. */
const FUMACA_NO_ESCURO = [
  { x: -0.3, y: 0.14, r: 0.25, sobe: 0.14, gira: 0.4 },
  { x: 0.24, y: 0.17, r: 0.23, sobe: 0.1, gira: 2.1 },
  { x: -0.03, y: 0.02, r: 0.2, sobe: 0.34, gira: 3.9 },
  { x: -0.05, y: 0.28, r: 0.2, sobe: 0.05, gira: 5.2 },
  { x: 0.42, y: 0.04, r: 0.16, sobe: 0.22, gira: 1.2 },
  { x: -0.48, y: -0.02, r: 0.13, sobe: 0.2, gira: 2.8 },
] as const

/**
 * O BAQUE NO ESCURO: a bala dela caiu fora da vista, e um clarão fraco e largo acende atrás da fumaça no lugar em que ELA
 * mirou. Sai só da especialidade, da área e da força, que a tela já tinha: com inimigo, parede ou porta secreta ali, ou sem
 * nada, o desenho é o mesmo. Fica por cima do preto e não acende chão, parede nem ficha.
 */
export function desenharBrilhoNoEscuro(c: Pincel, cam: Camera, tiro: TiroNaTela, ponto: Ponto, s: number, grid: number, calmo: boolean): void {
  const forca = efeito(tiro, 'clarao')
  if (forca <= 0 || s < 0 || s >= BRILHO_NO_ESCURO.s) return
  const u = s / BRILHO_NO_ESCURO.s
  const luz = Math.min(1, s / BRILHO_NO_ESCURO.acende) * (calmo ? 1 - u : (1 - u) ** 1.7) * (calmo ? BRILHO_NO_ESCURO.calmo : BRILHO_NO_ESCURO.forca) * forca
  const { x, y } = naTela(cam, ponto)
  const raio = (3.2 + tiro.area * 1.8) * grid * cam.escala
  c.save()
  c.globalCompositeOperation = 'lighter'
  const g = c.createRadialGradient(x, y, 0, x, y, raio)
  g.addColorStop(0, `rgba(255, 200, 130, ${luz})`)
  g.addColorStop(0.3, `rgba(244, 150, 80, ${luz * 0.62})`)
  g.addColorStop(0.65, `rgba(210, 100, 50, ${luz * 0.2})`)
  g.addColorStop(1, 'rgba(200, 90, 40, 0)')
  c.fillStyle = g
  c.fillRect(x - raio, y - raio, raio * 2, raio * 2)
  c.globalCompositeOperation = 'source-over'
  const fumaca = efeito(tiro, 'fumaca')
  const anda = calmo ? 0 : 1 - (1 - u) ** 2
  if (fumaca > 0) {
    for (const n of FUMACA_NO_ESCURO) {
      carimbar(c, 'noite', x + n.x * raio * (1 + anda * 0.25), y + (n.y - n.sobe * anda) * raio, n.r * raio * (0.8 + anda * 0.5), n.gira + anda * 0.4, Math.min(1, s / 0.1) * Math.min(1, (1 - u) * 2) * 0.85 * Math.min(1, fumaca))
    }
  }
  c.restore()
}

/**
 * O baque que caiu fora da vista dela: ondas de som no lugar em que ELA mirou, sempre iguais. Nunca dizem onde a bala
 * parou de verdade, nem se havia alguém ou uma parede ali.
 */
export function desenharOndas(c: Pincel, cam: Camera, ponto: Ponto, s: number, calmo: boolean): void {
  const { x, y } = naTela(cam, ponto)
  c.save()
  c.lineWidth = 2
  for (let i = 0; i < 3; i++) {
    const u = (s - i * 0.13) / 0.8
    if (u <= 0 || u >= 1) continue
    c.strokeStyle = `rgba(236, 234, 228, ${0.6 * (1 - u)})`
    c.beginPath()
    const r = calmo ? 14 + i * 12 : 8 + u * 54
    for (const a of [-0.5, Math.PI - 0.5]) {
      c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
      c.arc(x, y, r, a, a + 1)
    }
    c.stroke()
  }
  c.restore()
}
