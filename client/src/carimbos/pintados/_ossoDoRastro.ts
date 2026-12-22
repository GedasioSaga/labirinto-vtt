/**
 * O OSSO visto de cima (não é carimbo): o que `ossoAvulso.ts` e `caveiraSolta.ts` têm em comum. Um osso é um VOLUME, a
 * altura dele em cada ponto do chão: a haste, os nós e a cúpula são calombos que se fundem, e a silhueta, a luz e o
 * escuro do encontro de duas partes saem da mesma conta. Com peças coladas, o nó lia como balão preso num cano.
 *
 * O tom é uma escada de cinco cores de osso, com patamar em cada degrau: planos de tinta, não um degradê de plástico.
 */
import { limitar01, misturar, rgb, type Rgb } from '../../texturas/ruido'
import { poligono, type Caixa, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, ruido, type Cena, type OpcoesDaPeca, type Textura } from '../../texturas/meioTermo/moveis/motor'
import type { ContextoDoCarimbo } from './pintura'

// ---------- o volume ----------

/** A altura (px) em cada ponto do chão; negativa fora do osso. */
export type Volume = (x: number, y: number) => number

/** Um calombo de base elíptica. `cheio` de 0 (redondo) a 1 (tampo largo e beira a pique). */
export function calombo(cx: number, cy: number, rx: number, ry: number, alto: number, giro = 0, cheio = 0): Volume {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return (x, y) => {
    const dx = x - cx
    const dy = y - cy
    const u = (dx * co + dy * si) / rx
    const v = (dy * co - dx * si) / ry
    const q = u * u + v * v
    return alto * (1 - q * (1 + cheio * (q - 1)))
  }
}

/** Duas partes fundidas: perto do encontro (`macio` px de diferença) uma vira a outra numa curva. */
export function fundir(a: Volume, b: Volume, macio: number): Volume {
  return (x, y) => {
    const za = a(x, y)
    const zb = b(x, y)
    const h = macio - Math.abs(za - zb)
    return Math.max(za, zb) + (h > 0 ? (h * h) / (4 * macio) : 0)
  }
}

/** Várias partes fundidas com a mesma maciez. */
export function juntar(macio: number, ...partes: readonly Volume[]): Volume {
  return partes.reduce((z, parte) => fundir(z, parte, macio))
}

/** Quanto a parede de um corte cai a cada px. */
const QUEDA_DO_CORTE = 1.8

/** O volume com uma mordida redonda. */
function morder(z: Volume, cx: number, cy: number, r: number): Volume {
  return (x, y) => Math.min(z(x, y), (Math.hypot(x - cx, y - cy) - r) * QUEDA_DO_CORTE)
}

/** A distância até a linha quebrada (um ponto só = até ele). */
function ateALinha(pontos: readonly Ponto[], x: number, y: number): number {
  let menor = Math.hypot(x - pontos[0][0], y - pontos[0][1])
  for (let i = 1; i < pontos.length; i += 1) {
    const [ax, ay] = pontos[i - 1]
    const dx = pontos[i][0] - ax
    const dy = pontos[i][1] - ay
    const h = limitar01(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-9))
    menor = Math.min(menor, Math.hypot(x - ax - dx * h, y - ay - dy * h))
  }
  return menor
}

// ---------- o pouso ----------

/** Onde o desenho cai na cena: o meio dele (px), o rumo (radianos), o tamanho e de que lado. */
export interface Pouso {
  readonly x: number
  readonly y: number
  readonly rumo: number
  readonly tamanho?: number
  readonly espelhado?: boolean
}

/** Um desenho pousado: o volume na cena, a caixa dele e, por baixo, a que distância dele o ponto está. */
export interface Pousado {
  readonly z: Volume
  readonly longe: Volume
  readonly caixa: Caixa
  readonly naCena: (p: Ponto) => Ponto
}

/** Leva para a cena um desenho com o meio em (0, 0). Ele cabe a `folga` px da linha dos `pontos` (um ponto = um disco). */
export function pousar(desenho: Volume, pontos: readonly Ponto[], folga: number, em: Pouso): Pousado {
  const { x: x0, y: y0, tamanho: e = 1 } = em
  const l = em.espelhado ? -1 : 1
  const co = Math.cos(em.rumo)
  const si = Math.sin(em.rumo)
  const naCena = ([u, v]: Ponto): Ponto => [x0 + (u * co - v * l * si) * e, y0 + (u * si + v * l * co) * e]
  const linha = pontos.map(naCena)
  const R = folga * e
  const xs = linha.map(([x]) => x)
  const ys = linha.map(([, y]) => y)
  return {
    naCena,
    z(x, y) {
      const dx = x - x0
      const dy = y - y0
      return e * desenho((dx * co + dy * si) / e, ((dy * co - dx * si) * l) / e)
    },
    longe: (x, y) => ateALinha(linha, x, y) - R,
    caixa: [Math.min(...xs) - R, Math.min(...ys) - R, Math.max(...xs) + R, Math.max(...ys) + R],
  }
}

/** Passo da diferença que tira a inclinação do volume (px). */
const PASSO = 0.25
/** A inclinação mínima na conta da distância: no alto do calombo ela é zero. */
const INCLINACAO_MINIMA = 0.25
/** A que distância do osso a conta inteira deixa de valer a pena (px). */
const LONGE = 2.5
/** De quantos em quantos px o volume é medido: medir em cada pixel da imagem custava mais que o dobro e saía igual. */
const MALHA = 0.4
/** A sobra da malha em volta da caixa, para a sombra (px). */
const SOBRA = 1.6

/** A altura e a inclinação num ponto, e a silhueta que sai delas. */
interface Relevo {
  a: number
  gx: number
  gy: number
  readonly ler: (x: number, y: number) => void
  readonly forma: Forma
}

/** Mede o volume numa malha fina; quem lê entre dois nós recebe a média deles. */
function relevoDe({ z, longe, caixa }: Pousado): Relevo {
  const x0 = caixa[0] - SOBRA
  const y0 = caixa[1] - SOBRA
  const W = Math.ceil((caixa[2] + SOBRA - x0) / MALHA) + 1
  const H = Math.ceil((caixa[3] + SOBRA - y0) / MALHA) + 1
  const altura = new Float32Array(W * H)
  const emX = new Float32Array(W * H)
  const emY = new Float32Array(W * H)
  for (let j = 0; j < H; j += 1) {
    for (let i = 0; i < W; i += 1) {
      const x = x0 + i * MALHA
      const y = y0 + j * MALHA
      const n = j * W + i
      const fora = longe(x, y)
      const a = fora > LONGE ? -fora : z(x, y)
      altura[n] = a
      emX[n] = fora > LONGE ? 1 : (z(x + PASSO, y) - a) / PASSO
      emY[n] = fora > LONGE ? 0 : (z(x, y + PASSO) - a) / PASSO
    }
  }
  const r: Relevo = {
    a: 0,
    gx: 0,
    gy: 0,
    ler(x, y) {
      const u = (x - x0) / MALHA
      const v = (y - y0) / MALHA
      const i = Math.floor(u)
      const j = Math.floor(v)
      if (i < 0 || j < 0 || i >= W - 1 || j >= H - 1) {
        r.a = -LONGE
        r.gx = 1
        r.gy = 0
        return
      }
      const n = j * W + i
      const [fu, fv] = [u - i, v - j]
      const [p, q, s, t] = [(1 - fu) * (1 - fv), fu * (1 - fv), (1 - fu) * fv, fu * fv]
      r.a = altura[n] * p + altura[n + 1] * q + altura[n + W] * s + altura[n + W + 1] * t
      r.gx = emX[n] * p + emX[n + 1] * q + emX[n + W] * s + emX[n + W + 1] * t
      r.gy = emY[n] * p + emY[n + 1] * q + emY[n + W] * s + emY[n + W + 1] * t
    },
    forma: {
      b: caixa,
      d(x, y) {
        r.ler(x, y)
        return -r.a / Math.max(INCLINACAO_MINIMA, Math.sqrt(r.gx * r.gx + r.gy * r.gy))
      },
    },
  }
  return r
}

// ---------- a cor ----------

/** Os cinco tons, do escuro ao claro, e a mancha de terra e de tempo. */
export interface CorDoOsso {
  readonly tons: readonly [Rgb, Rgb, Rgb, Rgb, Rgb]
  readonly mancha: Rgb
}

export const OSSO: CorDoOsso = { tons: [rgb('#6f6450'), rgb('#8d8066'), rgb('#bfb291'), rgb('#e2d8bd'), rgb('#f2ebd8')], mancha: rgb('#a48a62') }
/** O escuro de dentro: a órbita, o tutano, a racha. */
export const OCO: Rgb = rgb('#54473a')
/** O piso de luz do osso: pardo acinzentado; com o da nogueira a beira na sombra saía avermelhada. */
export const PISO_DO_OSSO: Rgb = [0x4a, 0x42, 0x3a]

/** A luz dos móveis (`motor.ts`). */
const LX = -0.62
const LY = -0.48
const LZ = 0.62
/** Quanto cada degrau da escada olha para a luz, comparado com o tampo de nível (0). */
const DEGRAUS = [-0.95, -0.55, -0.22, 0.02, 0.28] as const

/** Quanto a inclinação olha para a luz, comparada com a do tampo de nível. */
export function luzDaInclinacao(gx: number, gy: number): number {
  return (-gx * LX - gy * LY + LZ) / Math.sqrt(gx * gx + gy * gy + 1) - LZ
}

/** A cor da escada em `t`: parada em cada degrau, passando macio de um ao outro. */
function corDaLuz(tons: CorDoOsso['tons'], t: number): Rgb {
  if (t <= DEGRAUS[0]) return tons[0]
  for (let i = 1; i < DEGRAUS.length; i += 1) {
    if (t > DEGRAUS[i]) continue
    const k = (t - DEGRAUS[i - 1]) / (DEGRAUS[i] - DEGRAUS[i - 1])
    return misturar(tons[i - 1], tons[i], k * k * (3 - 2 * k))
  }
  return tons[4]
}

/** Um risco fino: a linha, a meia largura no meio (px) e quanto escurece. Afina nas duas pontas. */
export interface Risco {
  readonly pontos: readonly Ponto[]
  readonly meia: number
  readonly fundo: number
}

export interface PinturaDoOsso {
  /** De 0 a 1: quanto a mancha de terra toma o osso. */
  readonly sujo?: number
  readonly riscos?: readonly Risco[]
  /** O quanto de escuro há em cada ponto, de 0 a 1 (a órbita, o nariz). */
  readonly oco?: Volume
}

/** O quanto o risco pega o ponto, de 0 a 1. */
function noRisco({ pontos, meia }: Risco, x: number, y: number): number {
  const trechos = pontos.length - 1
  let k = 0
  for (let i = 0; i < trechos; i += 1) {
    const [ax, ay] = pontos[i]
    const dx = pontos[i + 1][0] - ax
    const dy = pontos[i + 1][1] - ay
    const h = limitar01(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-9))
    const daPonta = 2 * Math.abs((i + h) / trechos - 0.5)
    k = Math.max(k, 1 - Math.hypot(x - ax - dx * h, y - ay - dy * h) / (meia * (1 - 0.7 * daPonta * daPonta)))
  }
  return Math.min(1, k * 1.8)
}

function texturaDoOsso(r: Relevo, cor: CorDoOsso, o: PinturaDoOsso): Textura {
  const { sujo = 0.35, riscos = [], oco } = o
  return (_u, _v, x, y, p, s) => {
    r.ler(x, y)
    const c = corDaLuz(cor.tons, luzDaInclinacao(r.gx, r.gy) + ruido(x * 0.34 + p.su, y * 0.34 + p.sv) * 0.12)
    // A terra pega em manchas largas e na beira, onde o osso encosta no chão.
    const beira = Math.max(0, 1 - r.a / 1.4)
    const mancha = limitar01((ruido(x * 0.14 + p.sv, y * 0.14 + p.su) + 0.06) * 2.6) * sujo + beira * 0.2 * sujo
    const escuro = oco === undefined ? 0 : oco(x, y)
    for (let i = 0; i < 3; i += 1) {
      const sujado = c[i] + (cor.mancha[i] - c[i]) * mancha
      s[i] = sujado + (OCO[i] - sujado) * escuro
    }
    s[3] += ruido(x * 0.9 + p.su, y * 0.9 + p.sv) * 0.05
    for (const risco of riscos) s[3] -= risco.fundo * noRisco(risco, x, y)
  }
}

/** A sombra curta do osso no chão: quanto é macia (px) e escura, e a força do contato. */
const SUAVE_DA_SOMBRA = 0.9
const FORCA_DA_SOMBRA = 0.3
const FORCA_DO_CONTATO = 0.25

/** Põe um osso na cena, com o contato e a sombra curta dele no chão (`alto` px; 0 = a sombra é a do programa). */
export function porVolume(c: ContextoDoCarimbo, cena: Cena, osso: Pousado, cor: CorDoOsso, alto: number, pintura: PinturaDoOsso, opcoes: OpcoesDaPeca): void {
  const r = relevoDe(osso)
  cena.sombras.push(contato(r.forma, FORCA_DO_CONTATO))
  if (alto > 0) cena.sombras.push({ forma: r.forma, z: alto, suave: SUAVE_DA_SOMBRA, forca: FORCA_DA_SOMBRA })
  cena.partes.push(c.peca(r.forma, { classe: 'liso', rgb: cor.tons[3] }, { bisel: 0, contorno: 0.24, textura: texturaDoOsso(r, cor, pintura), ...opcoes }))
}

// ---------- o osso comprido ----------

/**
 * O feitio de uma ponta: dois nós lado a lado; a bola do fêmur com o calombo ao lado; o prato largo da canela; o gancho
 * do cotovelo; o cabo do osso fino; ou partida em lascas.
 */
export type FeitioDaPonta = 'nos' | 'bola' | 'prato' | 'gancho' | 'cabo' | 'partida'

export interface Ponta {
  readonly feitio: FeitioDaPonta
  /** O raio do nó, em meias hastes. */
  readonly no: number
  /** O nó maior fica do outro lado. */
  readonly virada?: true
}

export interface OssoComprido {
  /** De ponta a ponta, com os nós (px). */
  readonly comprimento: number
  /** Meia largura da haste no lugar mais fino. */
  readonly haste: number
  /** A flecha da curva, em fração do comprimento: 0 = reto. */
  readonly curva: number
  readonly comeco: Ponta
  readonly fim: Ponta
}

export interface OssoNaCena extends Pousado {
  /** Do osso (ao longo, de 0 a 1; de través, em meias hastes) para a cena. */
  readonly ponto: (t: number, v: number) => Ponto
  /** O canal do tutano que cada quebra abre. */
  readonly tutanos: readonly Forma[]
}

/** Quanto a haste engrossa do meio para a ponta. */
const ENGROSSA = 0.55
/** Até onde a ponta passa do meio dos nós dela, em raios de nó. */
const SOBRA_DO_NO = 1.05
/** A quebra, em meias hastes: uma lasca comprida, uma curta e o vão entre elas (de través, até onde vai). */
const LASCAS: readonly Ponto[] = [[-1.7, -1.4], [-0.74, 1.6], [-0.1, -0.3], [0.5, 0.8], [1.7, -1.3]]
/** O canal do tutano aberto pela quebra, em meias hastes a partir da ponta (ao longo, de través). */
const TUTANO: readonly Ponto[] = [[0.4, -0.34], [-0.7, -0.48], [-2.1, -0.14], [-1.2, 0.3], [0, 0.2]]
/** Osso mais fino que isto (meia haste, px) não mostra o tutano: a mancha escura comia a ponta. */
const HASTE_COM_TUTANO = 1.5

function naLinha(pontos: readonly Ponto[], t: number): number {
  for (let i = 1; i < pontos.length; i += 1) {
    if (t > pontos[i][0] && i < pontos.length - 1) continue
    const [ax, ay] = pontos[i - 1]
    return ay + ((t - ax) / (pontos[i][0] - ax)) * (pontos[i][1] - ay)
  }
  return 0
}

/** A haste com uma ponta: `u` = o fim da haste no desenho, `fora` = para que lado a ponta olha. */
function comPonta(haste: Volume, ponta: Ponta, h: number, u: number, fora: -1 | 1): Volume {
  const r = ponta.no * h
  const l = ponta.virada ? -1 : 1
  const no = (au: number, av: number, ru: number, rv: number, alto: number): Volume => calombo(u + fora * au * r, av * r * l, ru * r, rv * r, alto * r)
  switch (ponta.feitio) {
    case 'partida':
      return haste
    case 'nos':
      return fundir(haste, fundir(no(0.1, -0.76, 1, 0.92, 0.95), no(-0.1, 0.8, 0.9, 0.84, 0.86), 0.6), 1.7)
    case 'bola':
      return fundir(haste, fundir(no(0.12, -0.96, 1.06, 1.04, 1.04), no(-0.3, 0.72, 0.94, 0.72, 0.76), 1.1), 1.9)
    case 'prato':
      return fundir(haste, fundir(no(0.08, -0.62, 0.72, 1, 0.86), no(0, 0.72, 0.66, 0.9, 0.76), 1.5), 2.6)
    case 'gancho':
      return morder(fundir(haste, fundir(no(0.1, 0.1, 1.16, 0.86, 0.96), no(-1.1, -0.36, 0.7, 0.62, 0.62), 0.9), 1.6), u - fora * 0.3 * r, -1.02 * r * l, 0.52 * r)
    case 'cabo':
      return fundir(haste, fundir(no(0, 0, 0.98, 0.9, 0.88), no(0.8, 0.42, 0.46, 0.38, 0.34), 0.7), 1.4)
  }
}

export function ossoComprido(o: OssoComprido, em: Pouso): OssoNaCena {
  const h = o.haste
  const sobra = (p: Ponta): number => (p.feitio === 'partida' ? 0 : p.no * h * SOBRA_DO_NO)
  const ladoDe = (p: Ponta): number => (p.virada ? -1 : 1)
  const L = o.comprimento - sobra(o.comeco) - sobra(o.fim)
  // O meio do osso inteiro, com os nós, cai no meio do desenho.
  const inicio = (L + sobra(o.fim) - sobra(o.comeco)) / 2
  const arco = (u: number): number => {
    const t = limitar01(u / L)
    return o.curva * L * (4 * t * (1 - t) - 0.5)
  }
  const haste: Volume = (u, v) => {
    const daPonta = Math.min(1, Math.abs((2 * u) / L - 1))
    const w = h * (1 + ENGROSSA * daPonta * daPonta * daPonta)
    const passa = Math.max(0, -u, u - L)
    return 0.95 * (w - (v * v + passa * passa) / w)
  }
  const inteiro = comPonta(comPonta(haste, o.comeco, h, 0, -1), o.fim, h, L, 1)
  const desenho: Volume = (x, y) => {
    const u = x + inicio
    const v = y - arco(u)
    let a = inteiro(u, v)
    if (o.fim.feitio === 'partida') a = Math.min(a, (L + h * naLinha(LASCAS, (v / h) * ladoDe(o.fim)) - u) * QUEDA_DO_CORTE)
    if (o.comeco.feitio === 'partida') a = Math.min(a, (u + h * naLinha(LASCAS, (v / h) * ladoDe(o.comeco))) * QUEDA_DO_CORTE)
    return a
  }
  const noDesenho = (u: number, v: number): Ponto => [u - inicio, v + arco(u)]
  const folga = Math.max(1.6 * h, ...[o.comeco, o.fim].map((p) => (p.feitio === 'partida' ? 2 : 2.05 * p.no) * h)) + 0.5
  const posto = pousar(desenho, [noDesenho(0, 0), noDesenho(L / 2, 0), noDesenho(L, 0)], folga, em)
  const tutano = (p: Ponta, u: number, fora: -1 | 1): Forma[] =>
    p.feitio === 'partida' && h >= HASTE_COM_TUTANO ? [poligono(TUTANO.map(([au, av]) => posto.naCena(noDesenho(u + fora * au * h, av * h * ladoDe(p)))))] : []
  return { ...posto, ponto: (t, v) => posto.naCena(noDesenho(t * L, v * h)), tutanos: [...tutano(o.comeco, 0, -1), ...tutano(o.fim, L, 1)] }
}

// ---------- a costela ----------

export interface Costela {
  /** O raio do arco (px), quanto ele abre (radianos) e quanto fecha para a ponta (fração do raio por radiano). */
  readonly raio: number
  readonly abre: number
  readonly fecha: number
  /** Meia largura no lugar mais largo (px). */
  readonly meia: number
  /** A ponta de lá quebrou. */
  readonly partida?: true
}

/** Quanto a costela é mais baixa que larga: ela é uma fita, não um cano. */
const CHATA = 0.62
/** Em quantos trechos o arco é medido para saber se o ponto está longe dele. */
const TRECHOS_DO_ARCO = 6

/** A meia largura ao longo da costela: o colo junto da cabeça, o corpo largo e a ponta rombuda. */
function larguraDaCostela(t: number): number {
  return 0.68 + 0.36 * Math.sin(Math.PI * t * 0.82) - 0.1 * t * t
}

/** A costela é o arco de uma espiral: a distância até ele sai de uma conta só, sem andar pelos trechos de uma linha. */
export function costela(o: Costela, em: Pouso): OssoNaCena {
  const meio = o.abre / 2
  const m = o.meia
  const raioEm = (ang: number): number => o.raio * (1 - o.fecha * ang)
  const noArco = (ang: number, fora: number): Ponto => [(raioEm(ang) + fora) * Math.cos(ang), (raioEm(ang) + fora) * Math.sin(ang)]
  // O meio da caixa do arco cai no meio do desenho.
  const recuo = (o.raio * (1 + Math.cos(Math.min(Math.PI, meio)))) / 2
  const [cx, cy] = noArco(-meio, 0)
  const [tx, ty] = noArco(-meio + (3.1 * m) / o.raio, m * 0.7)
  const cabeca = fundir(calombo(cx, cy, m * 1.02, m * 1.16, m * 0.86, -meio), calombo(tx, ty, m * 0.9, m * 0.8, m * 0.8), 0.8)
  const corpo: Volume = (x, y) => {
    const ang = Math.atan2(y, x)
    const t = (ang + meio) / o.abre
    const w = m * larguraDaCostela(limitar01(t))
    const passa = Math.max(0, -t, t - 1) * o.abre * o.raio
    const fora = Math.abs(Math.hypot(x, y) - raioEm(ang))
    const a = CHATA * (w - (fora * fora * (fora / w) + passa * passa) / w)
    return o.partida ? Math.min(a, ((meio - ang) * o.raio + m * naLinha(LASCAS, (Math.hypot(x, y) - raioEm(ang)) / m)) * QUEDA_DO_CORTE) : a
  }
  const inteira = fundir(corpo, cabeca, 1.2)
  const noDesenho = ([x, y]: Ponto): Ponto => [x - recuo, y]
  const linha = Array.from({ length: TRECHOS_DO_ARCO + 1 }, (_, i) => noDesenho(noArco(-meio + (i / TRECHOS_DO_ARCO) * o.abre, 0)))
  const posta = pousar((x, y) => inteira(x + recuo, y), linha, m * 2.2, em)
  return { ...posta, ponto: (t, v) => posta.naCena(noDesenho(noArco(-meio + t * o.abre, v * m))), tutanos: [] }
}
