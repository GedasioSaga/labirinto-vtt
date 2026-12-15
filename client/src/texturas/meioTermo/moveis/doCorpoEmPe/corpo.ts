/**
 * O CORPO REDONDO EM PÉ (14/12/2026): a conta comum da chaminé (`chamineIndustrial.ts`), da caldeira em sino
 * (`caldeiraColossal.ts`) e do tambor (`tamborQuimico.ts`). Não é um objeto: não tem registro nem ficha.
 *
 * O PROBLEMA. Uma chaminé de três casas de altura, vista de cima, é uma porção de círculos; na 3/4, ela é quase toda
 * parede, e a 3/4 derivada da casa só pinta uma parede lisa embaixo do tampo.
 *
 * A SAÍDA. O corpo é descrito UMA vez pelo PERFIL: a linha que, girada em volta do eixo, faz a pele dele (a distância do
 * eixo e a altura do chão, do pé para o alto, e pela boca para dentro). Cada vista é um OLHAR, o mesmo de
 * `tubosEmDuasVistas.ts`: o ponto a `z` px do chão aparece `z` px mais para cima na 3/4. `olharOCorpo` acha, para cada
 * ponto da tela, que ponto da pele aparece ali (em que lado da volta, quanto andou pelo perfil e para onde está virado);
 * a pele é desenhada desenrolada, uma vez só, e a mesma emenda e o mesmo escorrido saem no lugar certo nas duas vistas.
 */
import { elipse, menos, type Forma, type Ponto } from '../formas'
import { SOMBRA_X, SOMBRA_Y, type Sombra } from '../motor'
import { LUZ, type Olhar } from '../tubosEmDuasVistas'

/** Um ponto do perfil: a distância do eixo e a altura do chão (px). */
export type PontoDoPerfil = readonly [number, number]
export type Perfil = readonly PontoDoPerfil[]
/** Um ponto no espaço: na planta (px, na tela) e a altura do chão. */
export type Ponto3 = readonly [number, number, number]

/** Onde o ponto do espaço aparece na tela. */
export function noOlhar(p: Ponto3, olhar: Olhar): Ponto {
  return [p[0], p[1] - olhar * p[2]]
}

// ---------- a silhueta ----------

/** Dois discos e tudo o que há entre eles (as duas tangentes). */
export function discosLigados(ax: number, ay: number, ra: number, bx: number, by: number, rb: number): Forma {
  const h = Math.hypot(bx - ax, by - ay)
  if (h <= Math.abs(ra - rb) + 1e-6) return ra >= rb ? elipse(ax, ay, ra, ra) : elipse(bx, by, rb, rb)
  const [ux, uy] = [(bx - ax) / h, (by - ay) / h]
  const b = (ra - rb) / h
  const a = Math.sqrt(1 - b * b)
  return {
    b: [Math.min(ax - ra, bx - rb), Math.min(ay - ra, by - rb), Math.max(ax + ra, bx + rb), Math.max(ay + ra, by + rb)],
    d(x, y) {
      const de = Math.abs((x - ax) * uy - (y - ay) * ux)
      const ao = (x - ax) * ux + (y - ay) * uy
      const k = ao * a - de * b
      if (k < 0) return Math.sqrt(de * de + ao * ao) - ra
      if (k > a * h) return Math.sqrt(de * de + (ao - h) * (ao - h)) - rb
      return de * a + ao * b - ra
    },
  }
}

/** Um círculo, pela conta mais curta que há. */
function circulo(cx: number, cy: number, r: number): Forma {
  return {
    b: [cx - r, cy - r, cx + r, cy + r],
    d(x, y) {
      const dx = x - cx
      const dy = y - cy
      return Math.sqrt(dx * dx + dy * dy) - r
    },
  }
}

function meiaLarguraDoDisco(yc: number, r: number, y: number): number {
  const dy = y - yc
  return dy * dy < r * r ? Math.sqrt(r * r - dy * dy) : 0
}

/** A meia largura, na linha `y` da tela, de dois discos postos no eixo e de tudo o que há entre eles. */
function meiaLarguraDosDois(ya: number, ra: number, yb: number, rb: number, y: number): number {
  const h = Math.abs(yb - ya)
  if (h <= Math.abs(ra - rb)) return ra >= rb ? meiaLarguraDoDisco(ya, ra, y) : meiaLarguraDoDisco(yb, rb, y)
  const b = ((ra - rb) / h) * (yb > ya ? 1 : -1)
  const [ta, tb] = [ya + b * ra, yb + b * rb]
  const t = (y - ta) / (tb - ta)
  if (t >= 0 && t <= 1) return Math.sqrt(1 - b * b) * (ra + (rb - ra) * t)
  return Math.max(meiaLarguraDoDisco(ya, ra, y), meiaLarguraDoDisco(yb, rb, y))
}

const LINHAS_DA_SILHUETA = 240

/**
 * A silhueta do corpo com o eixo em (cx, cy). De cima é um círculo. Na 3/4 ela é a mesma dos dois lados do eixo: basta
 * saber a meia largura de cada linha da tela, e ela fica numa tabela. Só acima do disco mais alto e abaixo do mais baixo
 * vale o próprio disco.
 */
export function silhuetaDoCorpo(perfil: Perfil, cx: number, cy: number, olhar: Olhar): Forma {
  const largo = Math.max(...perfil.map((p) => p[0]))
  if (olhar === 0) return circulo(cx, cy, largo)
  const doAlto = perfil.reduce((a, b) => (b[0] + b[1] > a[0] + a[1] ? b : a))
  const doPe = perfil.reduce((a, b) => (b[0] - b[1] > a[0] - a[1] ? b : a))
  const [yAlto, yPe] = [cy - doAlto[1], cy - doPe[1]]
  const [y0, y1] = [yAlto - doAlto[0], yPe + doPe[0]]
  const passo = (y1 - y0) / LINHAS_DA_SILHUETA
  const meia = Float64Array.from({ length: LINHAS_DA_SILHUETA + 1 }, (_, i) => perfil.slice(1).reduce((m, p, j) => Math.max(m, meiaLarguraDosDois(cy - perfil[j][1], perfil[j][0], cy - p[1], p[0], y0 + i * passo)), 0))
  // A distância de través, corrigida pela inclinação da beira naquela linha.
  const inclina = Float64Array.from({ length: LINHAS_DA_SILHUETA }, (_, i) => 1 / Math.hypot(1, (meia[i + 1] - meia[i]) / passo))
  return {
    b: [cx - largo, y0, cx + largo, y1],
    d(x, y) {
      const dx = x < cx ? cx - x : x - cx
      const q = (y - y0) / passo
      let d = Infinity
      if (q > 1 && q < LINHAS_DA_SILHUETA - 1) {
        const i = Math.floor(q)
        d = (dx - meia[i] - (meia[i + 1] - meia[i]) * (q - i)) * inclina[i]
      }
      if (y < yAlto) d = Math.min(d, Math.sqrt(dx * dx + (y - yAlto) * (y - yAlto)) - doAlto[0])
      if (y > yPe) d = Math.min(d, Math.sqrt(dx * dx + (y - yPe) * (y - yPe)) - doPe[0])
      return d
    },
  }
}

/**
 * O perfil de uma cinta que abraça o corpo entre `de` e `ate` px andados pelo perfil dele, `alto` px mais grossa que a
 * pele, e o perfil do corpo dali para cima (o que a tapa por trás).
 */
export function cintaNoPerfil(perfil: Perfil, de: number, ate: number, alto: number): { cinta: Perfil; acima: Perfil } {
  const andado = andadoNoPerfil(perfil)
  const em = (s: number): { p: PontoDoPerfil; n: PontoDoPerfil; i: number } => {
    const i = Math.min(perfil.length - 1, Math.max(1, andado.findIndex((a) => a >= s)))
    const [[r0, z0], [r1, z1]] = [perfil[i - 1], perfil[i]]
    const l = andado[i] - andado[i - 1]
    const t = (s - andado[i - 1]) / l
    return { p: [r0 + (r1 - r0) * t, z0 + (z1 - z0) * t], n: [(z1 - z0) / l, (r0 - r1) / l], i }
  }
  const fora = (s: number, quanto: number): PontoDoPerfil => {
    const { p, n } = em(s)
    return [p[0] + n[0] * quanto, p[1] + n[1] * quanto]
  }
  const quina = Math.min(alto, (ate - de) * 0.3)
  const fim = em(ate)
  return {
    cinta: [fora(de, 0), fora(de + quina * 0.3, alto * 0.75), fora(de + quina, alto), fora(ate - quina, alto), fora(ate - quina * 0.3, alto * 0.75), fora(ate, 0)],
    acima: [fim.p, ...perfil.slice(fim.i)],
  }
}

/**
 * A silhueta de uma cinta que abraça o corpo a meia altura: só o que sobra dela em volta do corpo, que continua a subir
 * por dentro (`acima` = o perfil do corpo dali para o alto).
 */
export function silhuetaDaCinta(cinta: Perfil, acima: Perfil, olhar: Olhar): Forma {
  return menos(silhuetaDoCorpo(cinta, 0, 0, olhar), silhuetaDoCorpo(acima, 0, 0, olhar))
}

/** A sombra do corpo no chão: do pé (de raio `pe`) até o alto dele, para baixo à direita. */
export function sombraDoCorpo(cx: number, cy: number, pe: number, topo: PontoDoPerfil, suave: number, forca: number): Sombra {
  const [r, z] = topo
  return { forma: discosLigados(cx, cy, pe, cx + SOMBRA_X * z, cy + SOMBRA_Y * z, r), z: 0, suave, forca }
}

// ---------- o ponto da pele que aparece num ponto da tela ----------

/** O que `olharOCorpo` achou (um só, reescrito a cada ponto). */
export interface VistoNoCorpo {
  /** A distância do eixo, a altura do chão e quanto andou pelo perfil (px). */
  r: number
  z: number
  s: number
  /** Em que lado da volta está: 0 = de frente para quem olha, positivo para a direita (radianos). */
  ang: number
  /** Para que lado fica, na planta (comprimento 1). */
  ux: number
  uy: number
  /** Para onde a pele está virada: para fora do eixo e para cima (comprimento 1). */
  nr: number
  nz: number
}

export function novoVistoNoCorpo(): VistoNoCorpo {
  return { r: 0, z: 0, s: 0, ang: 0, ux: 0, uy: 1, nr: 1, nz: 0 }
}

type Par = readonly [number, number]

/** Um pedaço do perfil, entre dois pontos dele. */
interface Pedaco {
  readonly r0: number
  readonly z0: number
  readonly dr: number
  readonly dz: number
  readonly l: number
  readonly s: number
  readonly rMin: number
  readonly rMax: number
  readonly zMin: number
  readonly zMax: number
  /** Entre que linhas da tela ele pode aparecer na 3/4, a partir do eixo. */
  readonly yMin: number
  readonly yMax: number
  /** Nele, a distância do eixo na altura z é `a` + `b` z (não vale para o pedaço deitado). */
  readonly a: number
  readonly b: number
  /** A normal no começo e no fim: entre dois pedaços quase em linha ela gira aos poucos. */
  readonly n0: Par
  readonly n1: Par
}

const DEITADO = 1e-4
/** Dois pedaços que dobram menos que isto (o cosseno do ângulo) se arredondam um no outro; mais que isto é quina. */
const QUASE_EM_LINHA = 0.7

/** Os pedaços do perfil, do que chega mais alto para o mais baixo: é nessa ordem que o olhar os encontra. */
function pedacosDoPerfil(perfil: Perfil): Pedaco[] {
  const normais = perfil.slice(1).map(([r, z], i): Par => {
    const [dr, dz] = [r - perfil[i][0], z - perfil[i][1]]
    const l = Math.hypot(dr, dz) || 1
    return [dz / l, -dr / l]
  })
  /** A normal no ponto em que o pedaço `i` encontra o `j`; na quina viva, a do próprio pedaço (`meu`). */
  const naDobra = (i: number, j: number, meu: Par): Par => {
    if (i < 0 || j >= normais.length) return meu
    const [a, b] = [normais[i], normais[j]]
    if (a[0] * b[0] + a[1] * b[1] < QUASE_EM_LINHA) return meu
    const l = Math.hypot(a[0] + b[0], a[1] + b[1])
    return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]
  }
  let s = 0
  const pedacos = perfil.slice(1).map(([r1, z1], i): Pedaco => {
    const [r0, z0] = perfil[i]
    const [dr, dz] = [r1 - r0, z1 - z0]
    const l = Math.hypot(dr, dz)
    const b = Math.abs(dz) < DEITADO ? 0 : dr / dz
    const pedaco: Pedaco = {
      r0,
      z0,
      dr,
      dz,
      l,
      s,
      rMin: Math.min(r0, r1),
      rMax: Math.max(r0, r1),
      zMin: Math.min(z0, z1),
      zMax: Math.max(z0, z1),
      yMin: -Math.max(r0, r1) - Math.max(z0, z1),
      yMax: Math.max(r0, r1) - Math.min(z0, z1),
      a: r0 - b * z0,
      b,
      n0: naDobra(i - 1, i, normais[i]),
      n1: naDobra(i, i + 1, normais[i]),
    }
    s += l
    return pedaco
  })
  return pedacos.sort((a, b) => b.zMax - a.zMax || b.zMin - a.zMin)
}

/** Quanto se anda pelo perfil, do pé até cada ponto dele (px). */
export function andadoNoPerfil(perfil: Perfil): number[] {
  let s = 0
  return perfil.map((p, i) => {
    if (i > 0) s += Math.hypot(p[0] - perfil[i - 1][0], p[1] - perfil[i - 1][1])
    return s
  })
}

/** Em que altura o raio do olhar por (x, y0 + z, z) encontra o pedaço (o encontro mais alto), ou NaN. */
function encontroNaTresQuartos(p: Pedaco, x: number, y0: number): number {
  if (Math.abs(p.dz) < DEITADO) {
    const y = y0 + p.z0
    const r = Math.sqrt(x * x + y * y)
    return r < p.rMin || r > p.rMax ? NaN : p.z0
  }
  const a = 1 - p.b * p.b
  const b = y0 - p.a * p.b
  const c = x * x + y0 * y0 - p.a * p.a
  if (Math.abs(a) < 1e-6) {
    const z = -c / (2 * b)
    return z >= p.zMin && z <= p.zMax ? z : NaN
  }
  const disc = b * b - a * c
  if (disc < 0) return NaN
  const raiz = a > 0 ? Math.sqrt(disc) : -Math.sqrt(disc)
  const alta = (-b + raiz) / a
  if (alta >= p.zMin && alta <= p.zMax) return alta
  const baixa = (-b - raiz) / a
  return baixa >= p.zMin && baixa <= p.zMax ? baixa : NaN
}

/**
 * Prepara o olhar sobre o corpo com o eixo em (cx, cy): a função devolvida escreve em `visto` o ponto da pele que
 * aparece em (X, Y). Na 3/4 o raio do olhar passa por (X, Y + z, z): em cada pedaço do perfil isso é uma equação do
 * segundo grau em `z`, e vale o ponto mais alto. Fora da silhueta (a beira suavizada pinta até 1 pixel dela) vale o
 * ponto da pele que passa mais perto.
 */
export function olharOCorpo(perfil: Perfil, cx: number, cy: number, olhar: Olhar, visto: VistoNoCorpo): (X: number, Y: number) => void {
  const pedacos = pedacosDoPerfil(perfil)
  const n = pedacos.length
  const escrever = (p: Pedaco, t: number, x: number, y: number): void => {
    const q = t < 0 ? 0 : t > 1 ? 1 : t
    const r = Math.sqrt(x * x + y * y) || 1e-6
    visto.r = p.r0 + p.dr * q
    visto.z = p.z0 + p.dz * q
    visto.s = p.s + p.l * q
    visto.ux = x / r
    visto.uy = y / r
    visto.ang = Math.atan2(x, y)
    const nr = p.n0[0] + (p.n1[0] - p.n0[0]) * q
    const nz = p.n0[1] + (p.n1[1] - p.n0[1]) * q
    const l = Math.sqrt(nr * nr + nz * nz) || 1
    visto.nr = nr / l
    visto.nz = nz / l
  }
  if (olhar === 0) {
    const deFora = pedacos.reduce((a, b) => (b.rMax > a.rMax ? b : a))
    const deDentro = pedacos.reduce((a, b) => (b.rMin < a.rMin ? b : a))
    return (X, Y) => {
      const x = X - cx
      const y = Y - cy
      const r = Math.sqrt(x * x + y * y)
      let melhor = -Infinity
      let onde: Pedaco | undefined
      for (let i = 0; i < n; i += 1) {
        const p = pedacos[i]
        if (p.zMax <= melhor) break
        if (r < p.rMin || r > p.rMax || p.rMax - p.rMin < DEITADO) continue
        const z = p.z0 + (p.dz * (r - p.r0)) / p.dr
        if (z <= melhor) continue
        melhor = z
        onde = p
      }
      if (onde !== undefined) {
        escrever(onde, (r - onde.r0) / onde.dr, x, y)
        return
      }
      const porFora = r >= deFora.rMax
      const p = porFora ? deFora : deDentro
      escrever(p, porFora === p.dr > 0 ? 1 : 0, x, y)
    }
  }
  return (X, Y) => {
    const x = X - cx
    const y0 = Y - cy
    const largo = Math.abs(x)
    let melhor = -Infinity
    let onde: Pedaco | undefined
    for (let i = 0; i < n; i += 1) {
      const p = pedacos[i]
      if (p.zMax <= melhor) break
      if (largo > p.rMax || y0 < p.yMin || y0 > p.yMax) continue
      const z = encontroNaTresQuartos(p, x, y0)
      if (!(z > melhor)) continue
      melhor = z
      onde = p
    }
    if (onde === undefined) {
      // Fora da silhueta: o ponto em que o raio passa mais perto da pele.
      let menor = Infinity
      for (let i = 0; i < n; i += 1) {
        const p = pedacos[i]
        const livre = Math.abs(p.b) < 1 ? (p.b * Math.abs(x)) / Math.sqrt(1 - p.b * p.b) - y0 : p.b > 0 ? p.zMax : p.zMin
        const z = livre < p.zMin ? p.zMin : livre > p.zMax ? p.zMax : livre
        const longe = Math.abs(Math.sqrt(x * x + (y0 + z) * (y0 + z)) - (p.a + p.b * z))
        if (longe >= menor) continue
        menor = longe
        onde = p
        melhor = z
      }
    }
    if (onde === undefined) return
    const y = y0 + melhor
    const t = Math.abs(onde.dz) < DEITADO ? (Math.sqrt(x * x + y * y) - onde.r0) / (onde.dr || 1) : (melhor - onde.z0) / onde.dz
    escrever(onde, t, x, y)
  }
}

// ---------- a luz ----------

type Vetor = readonly [number, number, number]

/**
 * A luz da pele em cada olhar. De cima é a do motor. Na 3/4 a parede de frente para quem olha ficaria toda na sombra (a
 * luz vem de trás dela): ali ela ganha um resto de claridade, e o claro da esquerda passa ao escuro da direita aos
 * poucos, que é o que faz o corpo parecer redondo.
 */
export const LUZ_EM_PE: readonly Vetor[] = [LUZ, [-0.62, 0.15, 0.62]]
/** Em que lado da volta corre a faixa clara comprida (radianos, 0 = de frente): de cima, do lado da luz; na 3/4, a um quarto da largura. */
export const LADO_DA_FAIXA: readonly number[] = [-2.48, -0.54]

/** A luz num ponto da pele: a direta e quanto ela vem ao longo do perfil (para cima) e em volta do corpo. */
export interface LuzNoCorpo {
  direta: number
  sobe: number
  volta: number
}

export function novaLuzNoCorpo(): LuzNoCorpo {
  return { direta: 0, sobe: 0, volta: 0 }
}

export function iluminar(v: VistoNoCorpo, olhar: Olhar, luz: LuzNoCorpo): void {
  const L = LUZ_EM_PE[olhar]
  const paraFora = v.ux * L[0] + v.uy * L[1]
  luz.direta = v.nr * paraFora + v.nz * L[2]
  luz.sobe = v.nr * L[2] - v.nz * paraFora
  luz.volta = v.uy * L[0] - v.ux * L[1]
}
