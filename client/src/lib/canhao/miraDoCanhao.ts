/**
 * A MIRA DE CADA CANHÃO (`docs/design/imersao/canhao/mira.js:165-334`): as garras que fecham, uma para cada
 * especialidade, o ponteiro que dá a volta na entrada, a linha até onde a bala cai, o fio entre o mouse e a peça (é o
 * peso dela, à vista) e o anel que diz "fechou". Puro sobre o contexto: quem chama é `components/canhao/PalcoDoCanhao.tsx`.
 */
import { espalhamento, type CanhaoResolvido, type Ponto, type RecusaDaMira } from '../../regras/canhao'
import type { ModeloDoCanhao } from '../../types/mapa/objetos'
import type { AlcanceNaTela } from './alcanceDoCanhao'
import { ALTURA_DA_PILULA, lugarDaPilula, type Caixa } from './lugarDaPilula'
import { entradaDaMira } from './pesoDoCanhao'
import { BRASA, CREME, LATAO, limitar, MARFIM, naTela, risco, TINTA, VOLTA, type Camera } from './tintaDoCanhao'

type Pincel = CanvasRenderingContext2D
const GRAU = Math.PI / 180

/** A mira do canhão pego, como esta tela a vê agora. */
export interface MiraNaTela extends AlcanceNaTela {
  readonly canhao: CanhaoResolvido
  readonly origem: Ponto
  /** De onde a linha da mira sai no desenho (`TiroNaTela.boca`). */
  readonly boca: Ponto
  readonly frente: number
  /** Onde ela mira. É o que vai no tiro. */
  readonly ponto: Ponto
  readonly casas: number
  /** Onde a bala vai parar: antes da parede que esta tela conhece. Sem parede no caminho, o MESMO objeto `ponto`. */
  readonly cai: Ponto
  readonly firmeza: number
  readonly recusa: RecusaDaMira | null
  /** 0 a 1: a volta de entrada da mira depois de pegar. */
  readonly entrada: number
  /** Quanto o anel já rolou, em radianos: roda para o lado em que a mira anda. */
  readonly giro: number
  /** Onde o mouse pede. Ausente = ele ainda não se mexeu. */
  readonly pedido?: Ponto
  /** O lugar que o clique marcou: a mira vai até lá e atira; a marca fica até a bala cair. */
  readonly marcado?: Ponto
  /** Onde a bala do lugar marcado para, pela mesma conta do `cai`: a parede que esta tela conhece. */
  readonly marcadoCai?: Ponto
  /** A bala está no ar ou o canhão recarrega: a mira se recolhe. `u` = quanto da recarga já foi (ausente = sem conta). */
  readonly recolhida?: { readonly u?: number }
  /** Há quantos segundos a mira fechou (o anel que abre uma vez). */
  readonly fechouHa?: number
  /** Movimento reduzido: a mira já entra no lugar e nada gira; o anel que fecha continua, porque ele é a informação. */
  readonly parada?: boolean
}

interface Traco {
  readonly r: number
  readonly giro: number
  readonly ang: number
  readonly z: number
  readonly area: number
  readonly max: number
  readonly d: number
  readonly meia: number
  readonly cor: string
  readonly fechada: boolean
  readonly fora: boolean
  readonly entra: number
}

/** As garras que fecham: cunhas de latão em volta, com a ponta para o meio. Cheias = a mira fechou. */
function garras(c: Pincel, n: number, r: number, tam: number, giro: number, cor: string, cheias: boolean): void {
  for (let i = 0; i < n; i++) {
    c.save()
    c.rotate(giro + (i / n) * VOLTA)
    c.translate(r, 0)
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(tam, -tam * 0.42)
    c.lineTo(tam * 0.8, 0)
    c.lineTo(tam, tam * 0.42)
    c.closePath()
    c.lineWidth = 2.4
    c.strokeStyle = TINTA
    c.stroke()
    if (cheias) {
      c.fillStyle = cor
      c.fill()
    } else {
      c.lineWidth = 1.4
      c.strokeStyle = cor
      c.stroke()
      c.fillStyle = 'rgba(20,16,10,0.55)'
      c.fill()
    }
    c.restore()
  }
}

const arco = (c: Pincel, cor: string, l: number, r: number, a: number, b: number, alfa?: number): void => risco(c, cor, l, (k) => k.arc(0, 0, Math.max(r, 0.5), a, b), alfa)
const LADOS = [-1, 1] as const

function areaDaQueda(c: Pincel, r: number, fora: boolean, forca: number): void {
  c.beginPath()
  c.arc(0, 0, r, 0, VOLTA)
  c.fillStyle = fora ? 'rgba(240,121,108,0.1)' : `rgba(243,186,102,${forca})`
  c.fill()
}

/** Cada mira devolve o raio de fora, em px: é por onde o ponteiro da entrada corre. */
const MIRAS: Readonly<Record<ModeloDoCanhao, (c: Pincel, o: Traco) => number>> = {
  muralha(c, o) {
    for (let i = 0; i < 4; i++) arco(c, o.cor, 2.4, o.r + 9, o.giro + (i * VOLTA) / 4 + 0.2, o.giro + ((i + 1) * VOLTA) / 4 - 0.2)
    garras(c, 4, o.r, 11, o.giro, o.cor, o.fechada)
    // A cruz fica no rumo do cano, com os riscos da régua.
    c.save()
    c.rotate(o.ang)
    const ate = Math.max(10, o.r * 0.72)
    risco(c, o.cor, 1.6, (k) => { for (const s of LADOS) { k.moveTo(s * 5, 0); k.lineTo(s * ate, 0); k.moveTo(0, s * 5); k.lineTo(0, s * ate) } })
    c.restore()
    return o.r + 9
  },
  morteiro(c, o) {
    const fora = o.area * o.z
    areaDaQueda(c, fora, o.fora, 0.14)
    // O tracejado roda a meio giro: inteiro, a 60 quadros por segundo, pareceria andar para trás.
    c.setLineDash([9, 7])
    c.lineDashOffset = -o.giro * 0.5 * fora
    arco(c, o.cor, 2, fora, 0, VOLTA)
    c.setLineDash([])
    c.lineDashOffset = 0
    garras(c, 6, o.r, 10, -o.giro, o.cor, o.fechada)
    arco(c, o.cor, 1.8, o.r, 0, VOLTA, 0.55)
    risco(c, o.cor, 2, (k) => { for (const d of LADOS) { k.moveTo(-6, d * 4 - 6); k.lineTo(0, d * 4); k.lineTo(6, d * 4 - 6) } })
    return fora
  },
  orgao(c, o) {
    // A mira é no rumo: um pente de nove dentes que se aperta.
    c.save()
    c.rotate(o.ang)
    c.translate(-o.d, 0)
    const { meia } = o
    const fora = o.max * o.z
    const boca = 0.3 * o.z
    c.beginPath()
    c.moveTo(0, 0)
    c.arc(0, 0, fora, -meia, meia)
    c.closePath()
    c.fillStyle = o.fora ? 'rgba(240,121,108,0.11)' : 'rgba(243,186,102,0.18)'
    c.fill()
    risco(c, o.cor, 2, (k) => {
      for (const s of LADOS) {
        k.moveTo(Math.cos(meia) * boca, s * Math.sin(meia) * boca)
        k.lineTo(Math.cos(meia) * fora, s * Math.sin(meia) * fora)
      }
      k.moveTo(Math.cos(-meia) * fora, Math.sin(-meia) * fora)
      k.arc(0, 0, fora, -meia, meia)
    })
    const dente = o.fechada ? 15 : 10
    risco(c, o.cor, 2.4, (k) => {
      for (let i = 0; i < 9; i++) {
        const a = ((i + 0.5) / 9 - 0.5) * 2 * meia + o.entra * 0.02 * (i - 4)
        k.moveTo(Math.cos(a) * o.d * 0.9, Math.sin(a) * o.d * 0.9)
        k.lineTo(Math.cos(a) * (o.d * 0.9 + dente), Math.sin(a) * (o.d * 0.9 + dente))
      }
    })
    c.restore()
    garras(c, 2, 15, 9, o.giro + o.ang + Math.PI / 2, o.cor, o.fechada)
    return 30
  },
  antiaereo(c, o) {
    const r = Math.max(13, o.r * 0.8)
    for (let i = 0; i < 3; i++) arco(c, o.cor, 2.2, r + 7, o.giro * 1.5 + (i * VOLTA) / 3, o.giro * 1.5 + (i * VOLTA) / 3 + 1.15)
    for (let i = 0; i < 3; i++) arco(c, o.cor, 1.4, r + 1, -o.giro * 2 + (i * VOLTA) / 3, -o.giro * 2 + (i * VOLTA) / 3 + 0.7, 0.8)
    garras(c, 3, r - 5, 8, o.giro - Math.PI / 2, o.cor, o.fechada)
    risco(c, o.cor, 1.8, (k) => { k.moveTo(-3, 0); k.lineTo(3, 0); k.moveTo(0, -3); k.lineTo(0, 3) })
    return r + 7
  },
  jato(c, o) {
    c.save()
    c.rotate(o.ang)
    const b = Math.max(9, o.area * o.z * 0.9)
    risco(c, o.cor, 2.2, (k) => { k.moveTo(b * 1.3, 0); k.quadraticCurveTo(b * 0.2, -b * 1.2, -b * 1.5, 0); k.quadraticCurveTo(b * 0.2, b * 1.2, b * 1.3, 0) })
    risco(c, o.cor, 1.5, (k) => { k.moveTo(b * 0.6, 0); k.quadraticCurveTo(0, -b * 0.5, -b * 0.7, 0); k.quadraticCurveTo(0, b * 0.5, b * 0.6, 0) }, 0.8)
    c.restore()
    garras(c, 5, b + 8 + o.r * 0.5, 9, o.giro, o.cor, o.fechada)
    return b + 20 + o.r * 0.5
  },
  gigante(c, o) {
    const fora = o.area * o.z
    areaDaQueda(c, fora, o.fora, 0.13)
    // A engrenagem: um dente a cada 15 graus, e por isso roda a meio giro.
    risco(c, o.cor, 2.6, (k) => {
      const n = 24
      for (let i = 0; i <= n; i++) {
        const a = o.giro * 0.5 + (i / n) * VOLTA
        const w = (VOLTA / n) * 0.25
        const p = (b: number, q: number): [number, number] => [Math.cos(b) * q, Math.sin(b) * q]
        if (i === 0) k.moveTo(...p(a - w, fora))
        else k.lineTo(...p(a - w, fora))
        k.lineTo(...p(a - w * 0.8, fora + 9))
        k.lineTo(...p(a + w * 0.8, fora + 9))
        k.lineTo(...p(a + w, fora))
      }
    })
    arco(c, o.cor, 1.3, fora - 8, 0, VOLTA, 0.6)
    garras(c, 8, o.r, 15, -o.giro * 1.4, o.cor, o.fechada)
    for (const meiaVolta of [0, Math.PI]) arco(c, o.cor, 3, o.r * 0.5 + 6, o.giro * 2 + meiaVolta, o.giro * 2 + meiaVolta + 2.2)
    risco(c, o.cor, 2.2, (k) => { for (const s of LADOS) { k.moveTo(s * 6, 0); k.lineTo(s * o.r * 0.5, 0); k.moveTo(0, s * 6); k.lineTo(0, s * o.r * 0.5) } })
    return fora + 5
  },
}

/**
 * O ponteiro da entrada: dá uma volta inteira, arrasta um rastro do tamanho da pressa e encaixa do lado do cano, bem onde
 * a linha do tiro entra na mira. É ele que deixa a volta visível: o resto da mira é igual dos quatro lados.
 */
function ponteiro(c: Pincel, u: number, e: ReturnType<typeof entradaDaMira>, r: number, ang: number, cor: string): void {
  const some = limitar((1 - u) / 0.14, 0, 1)
  const fim = ang + Math.PI + e.giro
  const rabo = Math.min(170 * GRAU * e.pressa, VOLTA + e.giro)
  const n = 16
  const alfa = c.globalAlpha
  c.save()
  c.lineCap = 'butt'
  for (let i = 0; i < n; i++) {
    const a = fim - rabo * (1 - i / n)
    const b = fim - rabo * (1 - (i + 1) / n) + 0.01
    const f = (i + 1) / n
    for (const [largura, tinta, forca] of [[5 + 4 * f, TINTA, 0.5], [1.5 + 3.5 * f, cor, 0.95]] as const) {
      c.globalAlpha = alfa * some * f * f * forca
      c.strokeStyle = tinta
      c.lineWidth = largura
      c.beginPath()
      c.arc(0, 0, r, a, b)
      c.stroke()
    }
  }
  c.globalAlpha = alfa * some
  c.rotate(fim)
  c.translate(r, 0)
  c.beginPath()
  c.moveTo(-9, 0)
  c.lineTo(7, -7.5)
  c.lineTo(7, 7.5)
  c.closePath()
  c.lineJoin = 'round'
  c.strokeStyle = TINTA
  c.lineWidth = 3
  c.stroke()
  c.fillStyle = MARFIM
  c.fill()
  c.restore()
}

/** A altura do arco no meio do voo, em casas: sobe com a distância (`contas.js`). A bala e a linha usam a mesma. */
export const alturaDoArco = (casas: number): number => 1.6 + 0.24 * casas
/** A linha tracejada corre para a mira, em px por segundo. */
const LINHA_CORRE_PX_S = 34

/** A linha do cano até a queda: reta que para na parede (com o X onde bate) ou o arco da bala por cima. */
function trajeto(c: Pincel, cam: Camera, mira: MiraNaTela, z: number, t: number): void {
  if (mira.canhao.forma === 'leque') return
  const a = naTela(cam, mira.boca)
  const b = naTela(cam, mira.cai)
  const cor = mira.recusa === null ? LATAO : BRASA
  const corre = mira.parada === true ? 0 : -t * LINHA_CORRE_PX_S
  if (mira.canhao.forma === 'arco') {
    const alto = alturaDoArco(mira.casas) * z * 0.8
    c.setLineDash([2, 6])
    risco(c, cor, 1.2, (k) => { k.moveTo(a.x, a.y); k.lineTo(b.x, b.y) }, 0.45)
    c.setLineDash([8, 7])
    c.lineDashOffset = corre
    risco(c, cor, 1.8, (k) => {
      for (let i = 0; i <= 26; i++) {
        const u = i / 26
        const x = a.x + (b.x - a.x) * u
        const y = a.y + (b.y - a.y) * u - alto * 4 * u * (1 - u)
        if (i === 0) k.moveTo(x, y)
        else k.lineTo(x, y)
      }
    }, 0.75)
  } else {
    c.setLineDash([8, 7])
    c.lineDashOffset = corre
    risco(c, cor, 1.8, (k) => { k.moveTo(a.x, a.y); k.lineTo(b.x, b.y) }, 0.75)
    c.setLineDash([])
    if (mira.cai !== mira.ponto) risco(c, BRASA, 3, (k) => { k.moveTo(b.x - 6, b.y - 6); k.lineTo(b.x + 6, b.y + 6); k.moveTo(b.x + 6, b.y - 6); k.lineTo(b.x - 6, b.y + 6) })
  }
  c.setLineDash([])
  c.lineDashOffset = 0
}

/** O lugar marcado no clique: fica parado no chão até a bala cair, mexa o mouse ou não. */
function marca(c: Pincel, x: number, y: number): void {
  risco(c, MARFIM, 2.4, (k) => {
    for (const q of [0.25, 0.75, 1.25, 1.75]) {
      const a = q * Math.PI
      k.moveTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5)
      k.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12)
    }
  }, 0.95)
}

export function arcoDaRecarga(c: Pincel, x: number, y: number, r: number, u: number): void {
  c.save()
  c.lineCap = 'round'
  for (const [largura, cor, ate] of [[5, 'rgba(12,12,14,0.62)', 1], [2.4, 'rgba(236,234,228,0.2)', 1], [2.4, LATAO, limitar(u, 0.01, 1)]] as const) {
    c.strokeStyle = cor
    c.lineWidth = largura
    c.beginPath()
    c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + VOLTA * ate)
    c.stroke()
  }
  c.restore()
}

/** A menos disto da beira do alcance a distância aparece, em casas; no meio ela taparia o nome de quem está embaixo. */
const BEIRA_CASAS = 1.2
const FECHOU_DURA_S = 0.28
const RECOLHIDA_ALFA = 0.26
const CINZA_DA_RECARGA = '#b9a88c'

/** Desenha a mira, a linha, o fio do peso e a pílula. As pílulas fogem das `caixas` que estão por cima do mapa. */
export function desenharMira(c: Pincel, cam: Camera, mira: MiraNaTela, grid: number, agoraS: number, tela: Pick<Caixa, 'largura' | 'altura'>, caixas: readonly Caixa[]): void {
  const { canhao } = mira
  const z = grid * cam.escala
  const parada = mira.parada === true
  const recolhida = mira.recolhida !== undefined
  const u = mira.entrada
  const e = parada ? { giro: 0, escala: 1, alfa: limitar(u * 6, 0, 1), pressa: 0 } : entradaDaMira(u)
  if (!recolhida) trajeto(c, cam, mira, z, agoraS)
  if (mira.marcado !== undefined) {
    const m = naTela(cam, mira.marcado)
    marca(c, m.x, m.y)
  }
  const p = naTela(cam, mira.ponto)
  const fora = mira.recusa !== null
  if (mira.pedido !== undefined && !recolhida) {
    // O fio entre onde o mouse pede e onde a peça está: é o peso, visível.
    const q = naTela(cam, mira.pedido)
    const cor = fora ? BRASA : CREME
    if (Math.hypot(q.x - p.x, q.y - p.y) > 14 && canhao.forma !== 'leque') risco(c, cor, 1.2, (k) => { k.moveTo(q.x, q.y); k.lineTo(p.x, p.y) }, 0.5)
    if (fora) risco(c, BRASA, 2.4, (k) => { k.arc(q.x, q.y, 12, 0, VOLTA); k.moveTo(q.x - 8.4, q.y - 8.4); k.lineTo(q.x + 8.4, q.y + 8.4) })
    else risco(c, cor, 1.6, (k) => k.arc(q.x, q.y, 3.2, 0, VOLTA), 0.9)
  }
  const espalho = espalhamento(canhao, mira.casas, mira.firmeza)
  const bate = mira.cai !== mira.ponto
  const cor = fora || bate ? BRASA : recolhida ? CINZA_DA_RECARGA : LATAO
  const ang = Math.atan2(mira.ponto.y - mira.origem.y, mira.ponto.x - mira.origem.x)
  const r = canhao.forma === 'leque' ? 14 : Math.max(8, espalho * z)
  c.save()
  c.translate(p.x, p.y)
  c.globalAlpha = e.alfa * (recolhida ? RECOLHIDA_ALFA : 1)
  c.scale(e.escala, e.escala)
  const porFora = MIRAS[canhao.modelo](c, {
    r, giro: e.giro + (parada ? 0 : mira.giro), ang, z, area: canhao.area, max: canhao.max, d: mira.casas * z,
    meia: (espalho * Math.PI) / 360, cor, fechada: mira.firmeza >= FIRMOU && !fora && !recolhida, fora, entra: 1 - u,
  })
  if (u < 1 && !parada) ponteiro(c, u, e, porFora, ang, cor)
  c.restore()
  // Fechou: um anel só, uma vez.
  const f = mira.fechouHa === undefined ? 1 : mira.fechouHa / FECHOU_DURA_S
  if (f < 1 && !parada && !recolhida) {
    c.save()
    c.globalAlpha = (1 - f) * 0.9
    c.strokeStyle = MARFIM
    c.lineWidth = 2.5
    c.beginPath()
    c.arc(p.x, p.y, Math.max(16, r) + 8 + f * 16, 0, VOLTA)
    c.stroke()
    c.restore()
  }
  if (mira.recolhida?.u !== undefined) arcoDaRecarga(c, p.x, p.y, 19, mira.recolhida.u)
  const beira = !recolhida && canhao.forma !== 'leque' && (mira.casas > canhao.max - BEIRA_CASAS || mira.casas < canhao.min + BEIRA_CASAS)
  const texto = recolhida ? '' : (mira.recusa ?? (beira ? `${Math.round(mira.casas)} casas` : ''))
  if (texto === '') return
  const onde = lugarDaPilula(p, limitar(r, 6, 46), larguraDaPilula(c, texto), tela, caixas)
  pilula(c, texto, onde.x, onde.y, fora ? '#ffb1a8' : CREME)
}

/** A firmeza em que a mira conta como fechada: as garras enchem e o anel claro abre. */
export const FIRMOU = 0.98

const LETRA_DA_PILULA = '600 12.5px system-ui, sans-serif'
export function larguraDaPilula(c: Pincel, texto: string): number {
  c.save()
  c.font = LETRA_DA_PILULA
  const { width } = c.measureText(texto)
  c.restore()
  return width + 20
}

export function pilula(c: Pincel, texto: string, x: number, y: number, cor: string): void {
  const w = larguraDaPilula(c, texto)
  c.save()
  c.font = LETRA_DA_PILULA
  c.fillStyle = 'rgba(19, 19, 23, 0.9)'
  c.beginPath()
  c.roundRect(x - w / 2, y - ALTURA_DA_PILULA / 2, w, ALTURA_DA_PILULA, ALTURA_DA_PILULA / 2)
  c.fill()
  c.fillStyle = cor
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(texto, x, y + 0.5)
  c.restore()
}
