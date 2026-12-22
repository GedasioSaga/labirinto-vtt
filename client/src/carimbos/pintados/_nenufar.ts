/**
 * A FOLHA DE NENÚFAR vista de cima (não é carimbo): o disco que boia, com a fenda e as nervuras em raio, de `nenufar.ts`.
 *
 * As nervuras saem do talo, que prende a folha perto da fenda e não no meio dela, e cada gomo entre duas estufa um pouco:
 * a metade do gomo que olha para a luz clareia e a outra escurece. É isso que faz o disco verde ler como folha, e não como
 * uma tampa. A beira que vira para cima mostra o avesso e faz sombra na própria folha.
 */
import { limitar01, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import type { Forma } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, sorteioDaPeca, VOLTA } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

export interface CoresDoNenufar {
  /** Do lado da sombra ao da luz. */
  readonly escada: readonly Rgb[]
  readonly nervura: Rgb
  /** O céu na cera da folha, só do lado da luz. */
  readonly luz: Rgb
  /** A mancha de folha velha, perto da beira. */
  readonly velha: Rgb
  /** O avesso, que aparece onde a beira vira. */
  readonly avesso: Rgb
  /** Em volta do talo: mais claro na folha nova, o verde que sobrou na seca. */
  readonly coracao: Rgb
}

/** Onde falta um pedaço: o rumo a partir da fenda (radianos), a distância do meio, a largura e o comprimento, em frações do raio. */
export type Falta = readonly [rumo: number, longe: number, largura: number, comprimento: number]
/** Onde a beira vira para cima: o rumo a partir da fenda e a meia abertura (radianos), e a largura (px). */
export type Virada = readonly [rumo: number, abertura: number, largura: number]
/** Para onde a folha afunda (radianos) e onde a água começa a cobri-la, do meio (0) à beira (1). */
export type Mergulho = readonly [rumo: number, linha: number]

export interface Nenufar {
  /** O meio do disco e o raio, em px do protótipo. */
  readonly x: number
  readonly y: number
  readonly raio: number
  /** Para onde a fenda abre, em radianos. */
  readonly rumo: number
  /** Meia abertura da fenda, em radianos. Perto de zero os lóbulos se encostam e sobra um risco. */
  readonly corte: number
  readonly nervuras: number
  readonly semente: number
  /** Largura sobre comprimento: 1 = redonda. */
  readonly oval?: number
  /** De 0 (nova) a 1: o quanto a beira amarelou. */
  readonly idade?: number
  /** O quanto a folha encolheu ao secar, em frações do raio: a beira entorta e os gomos estufam mais. */
  readonly murcha?: number
  readonly faltas?: readonly Falta[]
  readonly viradas?: readonly Virada[]
  readonly mergulho?: Mergulho
}

/** O talo prende a folha perto da fenda, a esta distância do meio, em frações do raio. */
const APICE = 0.14
/** O arredondado dos dois lóbulos da fenda, em frações do raio. */
const CANTO = 0.2
/** Quanto da abertura a fenda já tem logo ao sair do talo. */
const ABRE_CEDO = 0.55
/** O risco entre dois lóbulos que se encostam (px). */
const RISCO = 0.32

/** O maior dos dois, com a quina arredondada em `k`. */
function maximoSuave(a: number, b: number, k: number): number {
  const h = k - Math.abs(a - b)
  return Math.max(a, b) + (h > 0 ? (h * h) / (4 * k) : 0)
}

/** Além da folha inteira, só a beira de fora, sem a fenda nem as faltas: é por ela que a beira vira. */
interface FormaDoNenufar extends Forma {
  beira(x: number, y: number): number
}

function formaDoNenufar(f: Nenufar): FormaDoNenufar {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  const R = f.raio
  const { oval = 1, murcha = 0, faltas = [] } = f
  const apice = APICE * R
  const abre = Math.tan(f.corte)
  const inclina = Math.cos(f.corte)
  const canto = CANTO * R
  const sorte = sorteioDaPeca(f.semente, 6200)
  const [a2, a3, a5] = [1, 2, 3].map((k) => sorte(1, k) * VOLTA)
  const buracos = faltas.map(([rumo, longe, largura, comprimento]) => {
    const a = f.rumo + rumo
    return { x: f.x + Math.cos(a) * longe * R, y: f.y + Math.sin(a) * longe * R, co: Math.cos(a), si: Math.sin(a), l: largura * R, c: comprimento * R }
  })
  /** Do disco sem nada, no rumo da fenda. */
  const disco = (u: number, v: number): number => {
    const angulo = Math.atan2(v, u)
    let borda = 1 + 0.026 * Math.sin(2 * angulo + a2) + 0.018 * Math.sin(3 * angulo + a3) + 0.012 * Math.sin(5 * angulo + a5)
    if (murcha > 0) borda += murcha * (ruido(Math.cos(angulo) * 2.6 + a2, Math.sin(angulo) * 2.6 + a3) - 0.12)
    return Math.sqrt(u * u + v * v) - R * borda
  }
  const folga = R * (1.06 + murcha * 0.4)
  return {
    b: [f.x - folga, f.y - folga, f.x + folga, f.y + folga],
    beira: (x, y) => disco((x - f.x) * co + (y - f.y) * si, ((y - f.y) * co - (x - f.x) * si) / oval),
    d(x, y) {
      const dx = x - f.x
      const dy = y - f.y
      const u = dx * co + dy * si
      const v = (-dx * si + dy * co) / oval
      const w = u - apice
      const fenda = w <= 0 ? Math.sqrt(w * w + v * v) : (Math.abs(v) - w * abre * (ABRE_CEDO + ((1 - ABRE_CEDO) * w) / (R - apice))) * inclina - RISCO
      let d = maximoSuave(disco(u, v), -fenda, canto)
      for (const b of buracos) {
        const p = ((x - b.x) * b.co + (y - b.y) * b.si) / b.c
        const q = (-(x - b.x) * b.si + (y - b.y) * b.co) / b.l
        d = Math.max(d, (1 + 0.5 * ruido(x * 0.45, y * 0.45) - Math.sqrt(p * p + q * q)) * Math.min(b.c, b.l))
      }
      return d
    },
  }
}

// ---------- a cor ----------

/** Quanto cada coisa sobe ou desce a escada de tons: o gomo que estufa, a folha que cai para o lado da sombra, o sorteio de cada gomo, as fibras e o grão. */
const ESTUFA = 0.21
const CAI = 0.18
const SORTEIO_DO_GOMO = 0.15
const FIBRA = 0.16
const GRAO = 0.09
/** Onde a nervura se abre em duas e onde ela some, do talo (0) à beira (1). */
const FORQUILHA = 0.5
const FIM_DA_NERVURA = 0.9
/**
 * O pedaço que afundou some na água do mapa, seja ela qual for: a tinta de água é pouca e o vulto para onde ele começa,
 * porque com muita tinta ele saía azul no brejo.
 */
const DEBAIXO_DA_AGUA: Rgb = rgb('#40707e')
const COBERTO = 0.28
const AINDA_SE_VE = 0.4
/** O vulto que a folha deixa na água: o mesmo tom do capim e da pedra de margem. */
const AFUNDADO: Rgb = rgb('#1f4a56')
export const CORES_DA_AGUA: readonly Rgb[] = [DEBAIXO_DA_AGUA, AFUNDADO]

/** O quanto a água cobre um ponto da folha, de 0 a 1. */
function submersa({ x: fx, y: fy, raio, semente }: Nenufar, [rumo, linha]: Mergulho, x: number, y: number): number {
  const alem = (x - fx) * Math.cos(rumo) + (y - fy) * Math.sin(rumo) - linha * raio
  return passoSuave(-1.2, 3.4, alem + ruido(x * 0.1 + semente * 7.3, y * 0.1) * 5)
}

function risco(e: number, meia: number): number {
  const k = 1 - Math.abs(e) / meia
  return k > 0 ? Math.min(1, k * 1.7) : 0
}

/** A diferença entre dois rumos, de -π a π. */
function virar(a: number): number {
  return a - VOLTA * Math.round(a / VOLTA)
}

function texturaDoNenufar(f: Nenufar, forma: FormaDoNenufar, cores: CoresDoNenufar): Textura {
  const R = f.raio
  const n = f.nervuras
  const { idade = 0, murcha = 0, viradas = [], mergulho } = f
  const { escada, nervura, luz, velha, avesso, coracao } = cores
  const estufa = ESTUFA * (1 + 5 * murcha)
  const sorte = sorteioDaPeca(f.semente, 6300)
  // A nervura do meio sai para o lado contrário da fenda.
  const cf = -Math.cos(f.rumo)
  const sf = -Math.sin(f.rumo)
  const px = f.x - cf * APICE * R
  const py = f.y - sf * APICE * R
  const alcance = Math.PI - f.corte - 0.26
  const veios = Array.from({ length: n }, (_, i) => -alcance + (2 * alcance * i) / (n - 1) + (sorte(i, 1) - 0.5) * (1.3 / n))
  const tons = Array.from({ length: n + 1 }, (_, i) => (sorte(i, 2) - 0.5) * SORTEIO_DO_GOMO)
  const juntos = f.corte < 0.08
  // Dos dois lóbulos que se encostam, o do lado da sombra fica por baixo.
  const porBaixo = -sf * LUZ_X + cf * LUZ_Y > 0 ? -1 : 1
  const topo = escada.length - 1.001
  return (_u, _v, x, y, p, s) => {
    const dx = x - px
    const dy = y - py
    const rho = Math.sqrt(dx * dx + dy * dy) + 1e-6
    const frente = dx * cf + dy * sf
    const lado = -dx * sf + dy * cf
    const angulo = Math.atan2(lado, frente)
    const longe = rho / (R * (1 + (APICE * frente) / rho))
    let i = 0
    while (i < n && angulo > veios[i]) i += 1
    const antes = i === 0 ? -Math.PI + f.corte : veios[i - 1]
    const depois = i === n ? Math.PI - f.corte : veios[i]
    const q = ((angulo - antes) / (depois - antes)) * 2 - 1
    const paraALuz = (-dy * LUZ_X + dx * LUZ_Y) / rho
    const daLuz = (dx * LUZ_X + dy * LUZ_Y) / R
    const gomo = q * (1.45 - 0.45 * q * q) * paraALuz * estufa * Math.min(1, longe * 1.7)
    const fibra = ruido(angulo * R * 0.42 + p.su, rho * 0.07 + p.sv) * FIBRA * Math.min(1, longe * 2)
    const grao = ruido(x * 0.22 + p.su, y * 0.22 + p.sv) * GRAO + ruido(x * 0.8 + p.sv, y * 0.8 + p.su) * GRAO * 0.6
    let k = (0.47 + gomo + daLuz * CAI + tons[i] + fibra + grao - 0.1 * passoSuave(0.8, 1, longe)) * (escada.length - 1)
    k = k < 0 ? 0 : k > topo ? topo : k
    const de = Math.floor(k)
    const t = k - de
    // As nervuras: a de cada lado do gomo, com a sombrinha dela, e as duas forquilhas dentro dele.
    const some = 1 - passoSuave(FIM_DA_NERVURA - 0.1, FIM_DA_NERVURA + 0.06, longe)
    const meia = 0.72 - 0.4 * longe
    let veio = 0
    for (let j = i === 0 ? 0 : i - 1; j <= i && j < n; j += 1) {
      const e = (angulo - veios[j]) * rho
      veio = Math.max(veio, risco(e, meia))
      if (e * paraALuz < 0) s[3] -= 0.2 * risco(Math.abs(e) - meia - 0.3, 0.55) * Math.abs(paraALuz) * some
    }
    if (i > 0 && i < n && longe > FORQUILHA) {
      const naBeira = 1 - 0.58 * limitar01((longe - FORQUILHA) / (1 - FORQUILHA))
      veio = Math.max(veio, 0.62 * risco((Math.abs(q) - naBeira) * 0.5 * (depois - antes) * rho, 0.34))
    }
    veio *= some * 0.78
    const encera = limitar01((daLuz - 0.16) * 1.9) * limitar01(0.45 + gomo * 5 + fibra * 5) * 0.5 * some
    const amarelou = idade * limitar01((longe - 0.5) * 2.2 + ruido(x * 0.12 + p.sv, y * 0.12 + p.su) * 2.4 - 0.55)
    const doCoracao = limitar01(0.75 - longe * 1.7 + ruido(x * 0.16 + p.su, y * 0.16 + p.sv) * 1.1) * 0.6
    const talo = 1 - passoSuave(0.4, 2.2, rho)
    for (let c = 0; c < 3; c += 1) {
      let cor = escada[de][c] + (escada[de + 1][c] - escada[de][c]) * t
      cor += (coracao[c] - cor) * doCoracao
      cor += (velha[c] - cor) * amarelou
      cor += (luz[c] - cor) * encera
      s[c] = cor + (nervura[c] - cor) * Math.max(veio, talo * 0.8)
    }
    if (juntos && frente < 0) {
      const v = lado * porBaixo
      if (v > 0 && v < 3) s[3] -= 0.34 * (1 - v / 3)
    }
    for (const [rumo, abertura, largura] of viradas) {
      const a = virar(angulo + Math.PI - rumo) / abertura
      if (a * a >= 1) continue
      const w = largura * (1 - a * a) ** 0.75 * (1 + 0.5 * ruido(angulo * 3 + p.su, 0.5))
      const dentro = -forma.beira(x, y)
      const vira = passoSuave(w + 0.25, w - 0.25, dentro)
      const claro = (daLuz * R) / rho
      const sombra = 1 - limitar01(1 - (dentro - w) / 2.2) * (0.18 + 0.2 * Math.max(0, claro))
      // Da beira, na sombra, para a crista, na luz.
      const tom = 0.8 + 0.26 * limitar01(dentro / w) - 0.08 * claro
      for (let c = 0; c < 3; c += 1) s[c] = s[c] * sombra * (1 - vira) + avesso[c] * tom * vira
    }
    if (mergulho) {
      const fundo = submersa(f, mergulho, x, y)
      for (let c = 0; c < 3; c += 1) s[c] += (DEBAIXO_DA_AGUA[c] - s[c]) * COBERTO * fundo
      s[5] = 1 - (1 - AINDA_SE_VE) * fundo
    }
  }
}

/** Põe a folha na cena, por cima do que já está lá: o vulto dela na água e o disco. */
export function porNenufar(c: ContextoDoCarimbo, cena: Cena, f: Nenufar, cores: CoresDoNenufar): void {
  const forma = formaDoNenufar(f)
  const semente = f.semente * 2
  const { mergulho } = f
  const soOndeBoia: Textura | undefined = mergulho && ((_u, _v, x, y, _p, s) => {
    s[5] = 1 - submersa(f, mergulho, x, y)
  })
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: AFUNDADO }, { bisel: 0, contorno: 0, suave: 2.4, alfa: 0.48, dx: 1.8, dy: 1.7, semente, textura: soOndeBoia }))
  cena.partes.push(c.peca(forma, { classe: 'folha', rgb: cores.escada[2] }, { textura: texturaDoNenufar(f, forma, cores), bisel: 0.8, contorno: 0.17, semente: semente + 1, projeta: { dist: 1.8, forca: 0.32, suave: 1.2 } }))
}
