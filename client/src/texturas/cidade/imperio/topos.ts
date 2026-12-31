/**
 * O QUE SE VÊ EM CIMA de cada corpo da capital, ponto a ponto. Cada função escreve a cor em `P` (`P[3]` é quanto cobre; `P[4]`, que parte da
 * altura da peça há ali: a areia da arena fica no chão). O detalhe que não cabe num pixel vira a média, para não cintilar de longe.
 *
 * A luz vem de cima à esquerda: `c.luzU` e `c.luzV` dizem quanto uma água virada para +u ou +v da peça olha para o sol.
 */
import { entre, suave, type Caixa, type Ponto } from '../../../regras/cidade/contas'
import type { Cor, TopoDoCorpo } from '../../../regras/cidade/imperio/tiposDasObras'
import { ruido } from '../../../regras/cidade/mar/curvas'
import { areia, grao, mancha, por, risco, riscos, tinta, vezes, type Folha, type Lugar } from './tintasDoPonto'

const VOLTA = Math.PI * 2

/** Um corpo com as contas que não mudam de ponto para ponto. */
export interface CorpoPronto {
  readonly f: number
  readonly x: number
  readonly y: number
  readonly w: number
  readonly d: number
  /** Metade da frente e do fundo. */
  readonly a: number
  readonly b: number
  readonly co: number
  readonly si: number
  readonly luzU: number
  readonly luzV: number
  readonly tom: Cor
  readonly cumeeira: Cor
  readonly detalhe: Cor
  readonly areia: Cor
  readonly telhado: Cor
  readonly aguas: number
  readonly cai: number
  readonly gomos: number
  readonly muro: number
  readonly sobe: number
  readonly anel?: Cor
  readonly listra?: Cor
  readonly ameias?: boolean
  readonly coberta?: boolean
  readonly boca?: boolean
  /** Até onde ele pinta, sem a sombra. */
  readonly corpo?: Caixa
}
export type PintaTopo = (P: Folha, c: CorpoPronto, l: Lugar) => void

/** Para que lado a água desce neste ponto: `{ nu, nv, desce, ao, cume }` (cume = distância até a cumeeira ou espigão). */
const aguas = { nu: 0, nv: 0, desce: 0, ao: 0, cume: 0, fundo: 1 }
function qualAgua(c: CorpoPronto, u: number, v: number): typeof aguas {
  const { a, b } = c
  const o = aguas
  if (c.aguas === 1) {
    // Meia-água: desce toda para um lado (`cai`: 0 = +v, 1 = -u, 2 = -v, 3 = +u).
    const deU = c.cai % 2 === 1
    const s = c.cai === 0 || c.cai === 3 ? 1 : -1
    o.nu = deU ? s : 0
    o.nv = deU ? 0 : s
    o.fundo = deU ? c.w : c.d
    o.desce = o.fundo / 2 + s * (deU ? u : v)
    o.ao = deU ? v : u
    o.cume = o.desce
    return o
  }
  const deitado = a >= b
  const [du, dv] = [a - Math.abs(u), b - Math.abs(v)]
  const paraV = c.aguas === 2 ? deitado : dv < du
  o.nu = paraV ? 0 : u < 0 ? -1 : 1
  o.nv = paraV ? (v < 0 ? -1 : 1) : 0
  o.fundo = Math.min(a, b)
  o.desce = o.fundo - (paraV ? dv : du)
  if (c.aguas === 2) o.desce = Math.abs(paraV ? v : u)
  o.ao = paraV ? u : v
  const reta = deitado ? Math.abs(v) : Math.abs(u)
  o.cume = c.aguas === 2 ? reta : Math.min(Math.abs(du - dv) * 0.7071, (deitado ? Math.abs(u) <= a - b : Math.abs(v) <= b - a) ? reta : 99)
  return o
}
const sol = (c: CorpoPronto, nu: number, nv: number): number => nu * c.luzU + nv * c.luzV

export const TOPOS: Readonly<Record<TopoDoCorpo, PintaTopo>> = {
  /** Telha de barro em canal. */
  telha(P, c, { u, v, borda, x, y, passo }) {
    const g = qualAgua(c, u, v)
    const luz = 1 + 0.24 * sol(c, g.nu, g.nv) - 0.05 * (g.desce / g.fundo)
    tinta(P, c.tom, luz * mancha(x, y))
    if (passo < 0.3) vezes(P, 1 + (grao(Math.floor(g.ao / 0.5), Math.floor(g.desce / 0.7) + 91 * (g.nu + 2 * g.nv)) - 0.5) * 0.16)
    vezes(P, 1 - 0.22 * riscos(g.ao + 0.25, 0.5, 0.09, passo))
    vezes(P, 1 - 0.1 * riscos(g.desce, 0.7, 0.05, passo))
    vezes(P, 1 - 0.2 * risco(g.cume - 0.34, 0.12, passo))
    por(P, c.cumeeira, 0.8 * risco(g.cume, 0.2, passo))
    vezes(P, 1 - 0.3 * (1 - suave(0.02, 0.3, borda)))
  },
  /** Telhado curvo: a água afunda no meio, a cumeeira é grossa e clara, a quina sobe. */
  curva(P, c, { u, v, borda, x, y, passo }) {
    const g = qualAgua(c, u, v)
    const t = entre(g.desce / g.fundo, 0, 1)
    tinta(P, c.tom, (1.05 + 0.3 * sol(c, g.nu, g.nv) * (0.75 + 0.35 * t) - 0.16 * Math.sin(t * Math.PI) + 0.05 * t) * mancha(x, y))
    vezes(P, 1 - 0.3 * riscos(g.ao, 0.6, 0.11, passo))
    if (passo < 0.2) por(P, c.cumeeira, 0.12 * riscos(g.ao + 0.3, 0.6, 0.07, passo))
    vezes(P, 1 - 0.3 * risco(g.cume - 0.42, 0.13, passo))
    por(P, c.cumeeira, 0.92 * risco(g.cume, 0.27, passo))
    // A beira: a fiada de telhas redondas clara e o friso escuro por baixo dela.
    por(P, c.cumeeira, 0.5 * risco(borda - 0.34, 0.14, passo))
    vezes(P, 1 - 0.42 * (1 - suave(0.02, 0.24, borda)))
  },
  /** Terraço de barro com parapeito: o lado do sol joga sombra para dentro. */
  terraco(P, c, { u, v, borda, x, y, passo }) {
    const luz = mancha(x, y) * (1 + (grao(Math.floor(c.x * 4), Math.floor(c.y * 4)) - 0.5) * 0.06)
    tinta(P, c.tom, luz)
    const { muro } = c
    if (borda < muro) {
      tinta(P, c.cumeeira, luz * (1.02 - 0.16 * (1 - suave(0, 0.12, borda))))
      if (c.ameias) vezes(P, 1 - 0.3 * entre(riscos((c.a - Math.abs(u) < c.b - Math.abs(v) ? v : u) + 0.4, 1.3, 0.24, passo), 0, 1))
      return
    }
    // A quina de dentro virada contra a luz.
    const [du, dv] = [c.a - Math.abs(u), c.b - Math.abs(v)]
    const doSol = du < dv ? sol(c, Math.sign(u), 0) : sol(c, 0, Math.sign(v))
    if (doSol > 0) vezes(P, 1 - 0.36 * doSol * (1 - suave(muro, muro + 0.75, borda)))
    vezes(P, 1 - 0.05 * Math.max(riscos(u, 2.2, 0.06, passo), riscos(v, 2.2, 0.06, passo)))
    // A boca da escada, num canto que muda de casa para casa.
    if (c.boca) {
      const [su, sv] = [grao(Math.floor(c.x * 8), 3) < 0.5 ? -1 : 1, grao(Math.floor(c.y * 8), 5) < 0.5 ? -1 : 1]
      const d = Math.max(Math.abs(u - su * c.a * 0.42) - 0.62, Math.abs(v - sv * c.b * 0.4) - 0.5)
      vezes(P, 1 - 0.5 * (1 - suave(-passo * 0.5, passo * 0.5, d)))
    }
  },
  /** Pedra lisa: base, terraço nobre, cornija, topo de arco. */
  plano(P, c, { u, v, borda, x, y, passo }) {
    tinta(P, c.tom, mancha(x, y))
    if (passo < 0.4) vezes(P, 1 + (grao(Math.floor(u / 1.6 + 500), Math.floor(v / 1.6 + 500)) - 0.5) * 0.07)
    vezes(P, 1 - 0.1 * Math.max(riscos(u, 1.6, 0.05, passo), riscos(v, 1.6, 0.05, passo)))
    const [du, dv] = [c.a - Math.abs(u), c.b - Math.abs(v)]
    const doSol = du < dv ? sol(c, Math.sign(u), 0) : sol(c, 0, Math.sign(v))
    // A quina que olha para o sol brilha; a outra escurece: é o que dá altura à pedra.
    vezes(P, 1 + 0.2 * doSol * (1 - suave(0.1, 0.4, borda)))
    vezes(P, 1 - 0.12 * risco(borda - 0.5, 0.06, passo))
    if (c.ameias && borda < 0.5) vezes(P, 1 - 0.34 * riscos((du < dv ? v : u) + 0.4, 1.2, 0.22, passo))
  },
  cupula(P, c, { u, v, borda, x, y, passo }) {
    const [nu, nv] = [u / c.a, v / c.b]
    const r = Math.sqrt(nu * nu + nv * nv)
    const z = Math.sqrt(Math.max(0, 1 - r * r))
    const luz = 0.7 + 0.42 * Math.max(0, sol(c, nu, nv) * 0.85 + z * 0.6) - 0.1 * r * r
    tinta(P, c.tom, luz * (1 + ruido(x * 1.4, y * 1.4) * 0.03))
    const { gomos } = c
    const ang = (Math.atan2(nv, nu) / VOLTA) * gomos
    const fio = Math.abs(ang - Math.round(ang)) * (VOLTA / gomos) * r * c.a
    if (r > 0.12) vezes(P, 1 - 0.2 * risco(fio, 0.07, passo))
    if (c.anel) por(P, c.anel, 0.75 * risco(borda - 0.4, 0.22, passo))
    // O brilho não é um ponto branco: é a cor dela mais clara, do lado do sol.
    const brilho = Math.hypot(nu - c.luzU * 0.42, nv - c.luzV * 0.42)
    por(P, c.tom.map((k) => Math.min(250, k * 1.35 + 18)), 0.55 * (1 - suave(0.02, 0.36, brilho)))
    por(P, c.cumeeira, 0.9 * (1 - suave(c.a * 0.09, c.a * 0.09 + passo + 0.05, r * c.a)))
    vezes(P, 1 - 0.26 * (1 - suave(0, 0.22, borda)))
  },
  /** Abóbada: redonda de través, com as nervuras que cruzam em cada tramo. */
  abobada(P, c, { u, v, borda, x, y, passo }) {
    const deitado = c.a >= c.b
    const [ao, at, meia, longo] = deitado ? [u, v, c.b, c.a] : [v, u, c.a, c.b]
    const t = at / meia
    const n = deitado ? sol(c, 0, t) : sol(c, t, 0)
    tinta(P, c.tom, (1.04 + 0.3 * n - 0.14 * t * t) * mancha(x, y))
    const tramo = (2 * longo) / Math.max(1, Math.round(longo / meia))
    const dentro = ((ao + longo) % tramo) - tramo / 2
    por(P, c.cumeeira, 0.5 * risco((Math.abs(dentro) * (2 * meia)) / tramo - Math.abs(at), 0.14, passo))
    por(P, c.cumeeira, 0.75 * risco(tramo / 2 - Math.abs(dentro), 0.24, passo))
    vezes(P, 1 - 0.3 * (1 - suave(0.02, 0.28, borda)))
  },
  /** A arquibancada oval, a galeria de cima e a areia. `coberta`: a galeria tem telhado. */
  oval(P, c, { u, v, x, y, passo }) {
    const [nu, nv] = [u / c.a, v / c.b]
    const r = Math.sqrt(nu * nu + nv * nv)
    const fundo = 0.47
    const lado = Math.min(c.a, c.b)
    if (r < fundo) {
      areia(P, c.areia, x, y)
      P[4] = 0
      // A sombra do paredão do lado do sol.
      const s = Math.hypot((u + c.luzU * 1.9) / c.a, (v + c.luzV * 1.9) / c.b)
      vezes(P, 1 - 0.34 * suave(fundo - 0.02, fundo + 0.02, s))
      vezes(P, 1 - 0.3 * (1 - suave(0, 0.25, (fundo - r) * lado)))
      return
    }
    const d = (1 - r) * lado
    const ang = Math.atan2(nv, nu)
    const [iu, iv] = [-nu / r, -nv / r]
    const inclina = sol(c, iu, iv)
    if (d < 2.3) {
      // O anel de fora, com um arco a cada passo.
      const arcos = c.coberta ? 64 : 44
      const t = (ang / VOLTA) * arcos
      tinta(P, c.coberta ? c.telhado : c.tom, (1.04 - 0.24 * inclina * (d < 1.15 ? 1 : -0.5)) * mancha(x, y))
      vezes(P, 1 - (c.coberta ? 0.2 : 0.3) * entre(risco(((t - Math.round(t)) * VOLTA * r * lado) / arcos, c.coberta ? 0.1 : 0.26, passo), 0, 1) * (c.coberta || d < 1 ? 1 : 0.3))
      por(P, c.cumeeira, 0.75 * risco(d - 1.15, 0.2, passo))
      vezes(P, 1 - 0.35 * (1 - suave(0, 0.25, d)))
      vezes(P, 1 - 0.3 * risco(d - 2.2, 0.14, passo))
      return
    }
    const desce = d - 2.3
    tinta(P, c.tom, (0.93 + 0.2 * inclina) * mancha(x, y))
    vezes(P, 1 - 0.2 * riscos(desce, 0.62, 0.13, passo))
    const total = (1 - fundo) * lado - 2.3
    // Dois passeios em volta e as escadas que descem até a areia.
    for (const k of [0.34, 0.68]) {
      por(P, c.cumeeira, 0.55 * risco(desce - total * k, 0.3, passo))
      vezes(P, 1 - 0.3 * risco(desce - total * k + 0.4, 0.12, passo))
    }
    const escadas = (ang / VOLTA) * 24
    por(P, c.cumeeira, 0.6 * risco(((escadas - Math.round(escadas)) * VOLTA * r * lado) / 24, 0.2, passo))
    vezes(P, 1 - 0.4 * (1 - suave(0, 0.3, total - desce)))
  },
  /** A pista comprida: uma ponta redonda, a outra com as cocheiras, arquibancada em volta. */
  pista(P, c, { u, v, borda, x, y, passo }) {
    const ARQUIBANCADA = 6.4
    const [cu, redonda] = [-(c.a - c.b), u < -(c.a - c.b)]
    const cocheira = !redonda && c.a - u < c.b - Math.abs(v)
    if (borda >= ARQUIBANCADA || (cocheira && borda >= 4)) {
      areia(P, c.areia, x, y)
      P[4] = 0
      // Os sulcos das rodas seguem a volta da pista.
      const raia = redonda ? Math.hypot(u - cu, v) : Math.abs(v)
      vezes(P, 1 - 0.07 * riscos(raia + ruido(x * 0.3, y * 0.3) * 0.4, 1.15, 0.2, passo))
      const daBeira = borda - (cocheira ? 4 : ARQUIBANCADA)
      const n: Ponto = redonda ? [(u - cu) / (Math.hypot(u - cu, v) || 1), v / (Math.hypot(u - cu, v) || 1)] : cocheira ? [1, 0] : [0, Math.sign(v)]
      const doSol = Math.max(0, sol(c, ...n))
      vezes(P, 1 - 0.36 * doSol * (1 - suave(1.2 * doSol, 1.9 * doSol + 0.05, daBeira)))
      return
    }
    if (cocheira) {
      // As cocheiras: doze boxes com a boca para a pista.
      tinta(P, c.coberta ? c.telhado : c.cumeeira, 0.98 * mancha(x, y))
      vezes(P, 1 - 0.3 * riscos(v, 1.9, 0.12, passo))
      vezes(P, 1 - 0.35 * (1 - suave(3, 3.9, 6.9 - borda)))
      vezes(P, 1 - 0.3 * (1 - suave(0, 0.3, borda)))
      return
    }
    const n: Ponto = redonda ? [-(u - cu) / (Math.hypot(u - cu, v) || 1), -v / (Math.hypot(u - cu, v) || 1)] : [0, -Math.sign(v)]
    const inclina = sol(c, ...n)
    const ao = redonda ? Math.atan2(v, u - cu) * c.b : u
    if (borda < 1.7) {
      tinta(P, c.coberta ? c.telhado : c.tom, (1.04 - 0.2 * inclina * (borda < 0.85 ? 1 : -0.5)) * mancha(x, y))
      vezes(P, 1 - 0.26 * riscos(ao, c.coberta ? 0.6 : 2.4, c.coberta ? 0.1 : 0.4, passo) * (c.coberta || borda < 0.8 ? 1 : 0.25))
      por(P, c.cumeeira, 0.7 * risco(borda - 0.85, 0.16, passo))
      vezes(P, 1 - 0.34 * (1 - suave(0, 0.25, borda)))
      return
    }
    tinta(P, c.tom, (0.93 + 0.2 * inclina) * mancha(x, y))
    vezes(P, 1 - 0.2 * riscos(borda, 0.62, 0.13, passo))
    por(P, c.cumeeira, 0.55 * risco(borda - 4, 0.24, passo))
    por(P, c.cumeeira, 0.6 * riscos(ao, 7.4, 0.2, passo))
    vezes(P, 1 - 0.38 * (1 - suave(0, 0.3, ARQUIBANCADA - borda)))
  },
  coluna(P, c, { u, v, borda, passo }) {
    const l = c.a || 1
    tinta(P, c.tom, 1 + 0.26 * sol(c, u / l, v / l))
    vezes(P, 1 - 0.34 * (1 - suave(0, Math.max(0.12, passo * 0.6), borda)))
  },
  /** Pano esticado: barraca, toldo. `listra` é a segunda cor. */
  lona(P, c, { u, v, borda, passo }) {
    const g = qualAgua(c, u, v)
    tinta(P, c.tom, 1 + 0.26 * sol(c, g.nu, g.nv) - 0.08 * Math.sin((g.desce / g.fundo) * Math.PI))
    if (c.listra) por(P, c.listra, 0.85 * suave(-0.5 * passo - 0.02, 0.5 * passo + 0.02, Math.abs(((g.ao / 1.3) % 1 + 1) % 1 - 0.5) - 0.25))
    por(P, c.cumeeira, 0.6 * risco(g.cume, 0.1, passo))
    vezes(P, 1 - 0.32 * (1 - suave(0, 0.2, borda)))
  },
  /** Escadaria que sobe para o fundo da peça. */
  escada(P, c, { u, v, x, y, passo }) {
    tinta(P, c.tom, 1.02 * mancha(x, y))
    vezes(P, 1 - 0.24 * riscos(v, 0.7, 0.1, passo))
    por(P, c.cumeeira, 0.7 * risco(c.a - Math.abs(u) - 0.3, 0.22, passo))
  },
  /** O portal alto do deserto: laje com o nicho fundo aberto para a frente. */
  iwan(P, c, l) {
    const { u, v, borda, passo } = l
    TOPOS.terraco(P, c, l)
    const nicho = Math.max(Math.abs(u) - c.a * 0.5, -(v - c.b * 0.1))
    const redondo = Math.hypot(u, Math.min(0, v - c.b * 0.45)) - c.a * 0.5
    const d = Math.max(nicho, v < c.b * 0.45 ? redondo : -9)
    if (d < passo) {
      const k = 1 - suave(-passo * 0.5, passo * 0.5, d)
      por(P, c.detalhe, 0.72 * k)
      vezes(P, 1 - 0.4 * k * (1 - suave(-c.b * 0.1, c.b, v)))
    }
    por(P, c.detalhe, 0.6 * risco(borda - 0.75, 0.2, passo))
  },
  /** Ripas com trepadeira: o chão aparece entre elas. */
  pergola(P, _c, { u, v, x, y, passo }) {
    const ripa = Math.max(riscos(u, 1.1, 0.14, passo), riscos(v, 2.4, 0.16, passo))
    const folha = suave(-0.1, 0.35, ruido(x * 1.6, y * 1.6) + 0.12)
    tinta(P, [150, 122, 92], 1)
    por(P, [112, 138, 84], folha)
    P[3] = entre(Math.max(ripa, folha * 0.85), 0, 1)
  },
  /** Túmulo de terra coberto de relva. */
  monte(P, c, { u, v, borda, x, y }) {
    const [nu, nv] = [u / c.a, v / c.b]
    tinta(P, [134, 152, 96], 1.02 + 0.3 * sol(c, nu, nv) + ruido(x * 1.5, y * 1.5) * 0.12)
    vezes(P, 1 - 0.26 * (1 - suave(0, 0.4, borda)))
  },
  /** Mastro na ponta de cá e o pano para o lado do vento. */
  bandeira(P, c, { u, v, passo }) {
    const t = (u + c.a) / c.w
    const onda = Math.sin(t * 7 + c.x)
    tinta(P, c.tom, 1 + 0.18 * onda)
    P[3] = 1 - suave(c.b * (0.78 - 0.2 * t) - passo * 0.5, c.b * (0.78 - 0.2 * t) + passo * 0.5, Math.abs(v - onda * 0.12))
    if (t < 0.12) tinta(P, [120, 96, 70], 1)
  },
  /** O canal d'água entre dois parapeitos, visto de cima. */
  aqueduto(P, c, { v, x, y, passo }) {
    tinta(P, c.tom, mancha(x, y) * (1.04 + 0.12 * sol(c, 0, Math.sign(v)) * suave(0.7, 1, Math.abs(v) / c.b)))
    vezes(P, 1 - 0.18 * riscos(x * c.co + y * c.si, 1.5, 0.05, passo))
    const agua = 1 - suave(0.42 - passo * 0.5, 0.42 + passo * 0.5, Math.abs(v))
    por(P, [96, 146, 152], 0.92 * agua)
    if (agua > 0 && v * c.luzV > 0) vezes(P, 1 - 0.22 * agua)
    vezes(P, 1 - 0.3 * (1 - suave(0, 0.2, c.b - Math.abs(v))))
  },
}
