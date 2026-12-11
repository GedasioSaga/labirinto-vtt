/**
 * O PÉ E O ESQUELETO DA MONTANHA (16/11/2026), tirados de `montanha.ts` na Fase 3 da arrumação (11/12/2026) sem mudar
 * nada: a forma do pé em volta da crista (`distanciaAoPe`) e os pedaços de crista, os esporões e os ramos que o
 * campo de altura lê.
 */
import { hash, limitar01 } from '../../../ruido'
import { ruido } from '../motor'
import type { Relevo } from './relevos'

// ---------- o pé ----------

/** A crista em px do objeto. */
export interface CristaEmPx {
  readonly n: number
  readonly x: Float64Array
  readonly y: Float64Array
  readonly h: Float64Array
  readonly r: Float64Array
}

/** A emenda das cápsulas do pé (fração do raio médio): branda, o maciço sai inteiro, sem cintura entre os cumes. */
const UNIAO_DO_PE = 0.32
/** A beira torta: o empurrão largo (fração do raio médio) e a onda dele, e o recorte miúdo e a onda dele. */
const TORCE_A_BEIRA = 0.08
const ONDA_DA_BEIRA_LARGA = 0.42
const BEIRA_IRREGULAR = 0.045
const ONDA_DA_BEIRA = 0.11
/** A elipse da caixa (fração dela) que o pé nunca passa: a imagem não estoura a pegada. */
const TETO_DA_CAIXA = 0.96

/** O mínimo suave de a e b (a emenda sem quina). */
export function minimoSuave(a: number, b: number, k: number): number {
  const t = limitar01(0.5 + (0.5 * (b - a)) / k)
  return b + (a - b) * t - k * t * (1 - t)
}

export function maximoSuave(a: number, b: number, k: number): number {
  return -minimoSuave(-a, -b, k)
}

/**
 * A DISTÂNCIA AO PÉ, no objeto (negativa dentro): a união suave das cápsulas da crista, com o ponto empurrado por um
 * ruído largo (a beira não sai paralela à crista) e a distância recortada por um miúdo (a beira irregular), presa na
 * elipse da caixa. As ondas são largas perto da largura do maciço: nenhuma faz lobo.
 */
export function distanciaAoPe(c: CristaEmPx, hw: number, hh: number, raio: number, s: number, xo: number, yo: number): number {
  const kw = 1 / (ONDA_DA_BEIRA_LARGA * raio)
  const xw = xo + TORCE_A_BEIRA * raio * ruido(xo * kw + s + 13, yo * kw)
  const yw = yo + TORCE_A_BEIRA * raio * ruido(xo * kw + s + 57, yo * kw + 31)
  const k = UNIAO_DO_PE * raio
  let d = Number.POSITIVE_INFINITY
  for (let i = 0; i < c.n - 1; i += 1) {
    const ax = c.x[i]
    const ay = c.y[i]
    const ex = c.x[i + 1] - ax
    const ey = c.y[i + 1] - ay
    const l2 = ex * ex + ey * ey
    let t = l2 > 0 ? ((xw - ax) * ex + (yw - ay) * ey) / l2 : 0
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const dx = xw - ax - ex * t
    const dy = yw - ay - ey * t
    const di = Math.sqrt(dx * dx + dy * dy) - (c.r[i] + (c.r[i + 1] - c.r[i]) * t)
    d = i === 0 ? di : minimoSuave(d, di, k)
  }
  const rho = Math.sqrt((xo / hw) * (xo / hw) + (yo / hh) * (yo / hh))
  d = maximoSuave(d, (rho - TETO_DA_CAIXA) * Math.min(hw, hh), k * 0.5)
  // O recorte miúdo depois da caixa: onde ela apara, a beira também sai torta (não um arco de elipse).
  const kb = 1 / (ONDA_DA_BEIRA * raio)
  return d + BEIRA_IRREGULAR * raio * (ruido(xo * kb + s * 3, yo * kb) + 0.5 * ruido(xo * kb * 2.3 + 5, yo * kb * 2.3 + s))
}

// ---------- o esqueleto: a crista e os esporões ----------

/** Um pedaço de crista, na TELA: de (ax, ay) na altura ha a (bx, by) na altura hb (px). */
export interface Pedaco {
  readonly ax: number
  readonly ay: number
  readonly bx: number
  readonly by: number
  readonly ha: number
  readonly hb: number
}

/** O passo dos pedaços da crista principal (fração do raio médio) e o quanto ela serpenteia de lado. */
const PASSO_DA_CRISTA = 0.07
const SERPENTEIO_DA_CRISTA = 0.035
/** O esporão desce mais depressa junto da crista e deita perto do pé (o perfil côncavo de uma serra). */
const QUEDA_DO_ESPORAO = 1.25
/** Quanto o rumo de um galho vira a cada pedaço (radianos, para os dois lados). */
const SERPENTEIO = 0.45
/** Até onde o esporão vai: para esta fração do raio médio antes da beira do pé (o resto é a saia). */
const FOLGA_DO_ESPORAO = 0.03
/** O esporão mais curto que ainda entra (fração do raio médio). */
const ESPORAO_MINIMO = 0.12
/** O quanto o esporão se inclina para a ponta mais perto da crista (radianos, nas pontas): leque aberto, não espinha de peixe reta. */
const INCLINACAO_PARA_A_PONTA = 0.85
/** Os ramos: a abertura (radianos) e o comprimento (fração do que falta do pai). */
const ABERTURA_MINIMA = 0.55
const ABERTURA_MAXIMA = 0.95
const RAMO_DO_RESTO = 0.62
/** O ramo mais curto que ainda solta raminho (fração do raio médio). */
const RAMO_COM_RAMINHO = 0.22

function alturaNoGalho(h0: number, u: number): number {
  return h0 * (1 - u) ** QUEDA_DO_ESPORAO
}

/** Leva o ponto do objeto para a tela (o giro de `girarCena`). */
export function naTela(x: number, y: number, q: number): [number, number] {
  return q === 1 ? [-y, x] : q === 2 ? [-x, -y] : q === 3 ? [y, -x] : [x, y]
}

/** O ponto da tela de volta no objeto. */
export function noObjeto(x: number, y: number, q: number): [number, number] {
  return q === 1 ? [y, -x] : q === 2 ? [-x, -y] : q === 3 ? [-y, x] : [x, y]
}

/** O que monta o esqueleto precisa saber: o pé, o giro e o raio médio. */
export interface Molde {
  readonly pe: (x: number, y: number) => number
  readonly q: number
  readonly raio: number
  readonly pedacos: Pedaco[]
}

/** Quanto dá para andar de (x, y) no rumo `ang` sem passar da folga do pé (px; no máximo `ate`). */
function alcanceNoPe(m: Molde, x: number, y: number, ang: number, ate: number): number {
  const passo = 0.02 * m.raio
  const folga = -FOLGA_DO_ESPORAO * m.raio
  const [c, s] = [Math.cos(ang), Math.sin(ang)]
  let r = 0
  while (r + passo <= ate && m.pe(x + c * (r + passo), y + s * (r + passo)) < folga) r += passo
  return r
}

/**
 * Um GALHO do esqueleto (nível 1 o esporão, 2 o ramo, 3 o raminho): de (x, y) na altura h0 até o chão, em pedaços
 * que serpenteiam, e os filhos dele, alternados de lado. O comprimento para antes da beira do pé.
 */
function galho(m: Molde, x: number, y: number, rumo: number, comprimento: number, h0: number, nivel: number, semente: number): void {
  const L = alcanceNoPe(m, x, y, rumo, comprimento)
  if (L < (nivel === 1 ? ESPORAO_MINIMO : ESPORAO_MINIMO * 0.5) * m.raio) return
  const pedacos = nivel === 1 ? 5 : nivel === 2 ? 3 : 2
  const passo = L / pedacos
  const pontos: [number, number, number][] = [[x, y, rumo]]
  let ang = rumo
  for (let k = 1; k <= pedacos; k += 1) {
    ang += SERPENTEIO * (hash(k, semente, 3101) - 0.5)
    const [px, py] = pontos[k - 1]
    pontos.push([px + Math.cos(ang) * passo, py + Math.sin(ang) * passo, ang])
    const [ax, ay] = naTela(px, py, m.q)
    const [bx, by] = naTela(pontos[k][0], pontos[k][1], m.q)
    m.pedacos.push({ ax, ay, bx, by, ha: alturaNoGalho(h0, (k - 1) / pedacos), hb: alturaNoGalho(h0, k / pedacos) })
  }
  if (nivel >= 3 || (nivel === 2 && L < RAMO_COM_RAMINHO * m.raio)) return
  const filhos = nivel === 1 ? 2 : 1
  for (let f = 0; f < filhos; f += 1) {
    const u = filhos === 1 ? 0.42 + 0.16 * hash(f, semente, 3102) : 0.28 + f * 0.3 + 0.1 * hash(f, semente, 3102)
    const k = Math.min(pedacos - 1, Math.floor(u * pedacos))
    const resto = u * pedacos - k
    const [px, py] = pontos[k]
    const [qx, qy, angulo] = pontos[k + 1]
    const lado = (f + semente) % 2 === 0 ? 1 : -1
    const abertura = lado * (ABERTURA_MINIMA + (ABERTURA_MAXIMA - ABERTURA_MINIMA) * hash(f, semente, 3103))
    const tamanho = (1 - u) * L * RAMO_DO_RESTO * (0.8 + 0.35 * hash(f, semente, 3104))
    galho(m, px + (qx - px) * resto, py + (qy - py) * resto, angulo + abertura, tamanho, alturaNoGalho(h0, u) * 0.96, nivel + 1, semente * 7 + f * 13 + 5)
  }
}

/** Um ponto ao longo da crista principal: onde, a altura, o rumo e a distância andada desde a primeira ponta. */
interface AoLongo {
  readonly x: number
  readonly y: number
  readonly h: number
  readonly rumo: number
  readonly s: number
}

/**
 * O ESQUELETO na tela: a crista principal em pedaços que serpenteiam (os cumes ficam no lugar) e os esporões de cada
 * lado. Cada cume ganha um esporão de cada lado (o cume vira pirâmide de três ou quatro arestas, não ponto com
 * raios); os outros se espalham, alternados entre os lados, e se inclinam para a ponta mais perto.
 */
export function esqueleto(relevo: Relevo, c: CristaEmPx, m: Molde, s: number): void {
  const ao: AoLongo[] = []
  let andado = 0
  for (let i = 0; i < c.n - 1; i += 1) {
    const ex = c.x[i + 1] - c.x[i]
    const ey = c.y[i + 1] - c.y[i]
    const len = Math.hypot(ex, ey)
    const rumo = Math.atan2(ey, ex)
    const partes = Math.max(2, Math.ceil(len / (PASSO_DA_CRISTA * m.raio)))
    let [px, py] = [c.x[i], c.y[i]]
    for (let k = 1; k <= partes; k += 1) {
      const u = k / partes
      // De lado, só no meio do trecho: as pontas (cumes e colos) ficam no lugar.
      const lado = SERPENTEIO_DA_CRISTA * m.raio * Math.sin(Math.PI * u) * 2 * ruido(i * 3.7 + u * 2.3 + s, s * 0.5)
      const qx = c.x[i] + ex * u - Math.sin(rumo) * lado
      const qy = c.y[i] + ey * u + Math.cos(rumo) * lado
      const ha = c.h[i] + (c.h[i + 1] - c.h[i]) * ((k - 1) / partes)
      const hb = c.h[i] + (c.h[i + 1] - c.h[i]) * u
      const [ax, ay] = naTela(px, py, m.q)
      const [bx, by] = naTela(qx, qy, m.q)
      m.pedacos.push({ ax, ay, bx, by, ha, hb })
      andado += Math.hypot(qx - px, qy - py)
      ao.push({ x: qx, y: qy, h: hb, rumo, s: andado })
      px = qx
      py = qy
    }
  }
  const total = andado
  const pontoEm = (alvo: number): AoLongo => ao.find((p) => p.s >= alvo) ?? ao[ao.length - 1]
  // Os cumes (os picos da lista) e as distâncias deles na crista.
  const cumes: number[] = []
  for (let i = 1; i < c.n - 1; i += 1) {
    if (c.h[i] > c.h[i - 1] && c.h[i] > c.h[i + 1]) cumes.push(ao.find((p) => Math.hypot(p.x - c.x[i], p.y - c.y[i]) < 0.5)?.s ?? 0)
  }
  const espaco = total / (relevo.esporoes + 0.5)
  for (const lado of [1, -1] as const) {
    const lugares = [...cumes]
    for (let k = 0; k < relevo.esporoes; k += 1) {
      const alvo = (k + (lado === 1 ? 0.6 : 1.1)) * espaco
      if (alvo < 0.06 * total || alvo > 0.94 * total) continue
      if (lugares.every((l) => Math.abs(l - alvo) > 0.55 * espaco)) lugares.push(alvo)
    }
    lugares.forEach((alvo, n) => {
      const p = pontoEm(alvo + espaco * 0.12 * (hash(n, lado + 2, s) - 0.5))
      const meio = (p.s / total - 0.5) * 2
      const inclina = INCLINACAO_PARA_A_PONTA * meio * Math.abs(meio) ** 0.4 + 0.3 * (hash(n, lado + 5, s) - 0.5)
      // A normal do lado, puxada para a ponta mais perto (o leque se abre nas pontas da serra).
      const rumo = p.rumo + lado * (Math.PI / 2) - lado * inclina
      galho(m, p.x, p.y, rumo, 2 * m.raio, p.h * 0.95, 1, s * 31 + n * 17 + (lado === 1 ? 3 : 9))
    })
  }
}
