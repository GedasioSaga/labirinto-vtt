/**
 * As MEDIDAS do barril quebrado (`../barrilQuebrado.ts`) e a FORMA do toco: as do barril de pé, as da quebra, as
 * cores fixas e a luz; o perfil do barril, a silhueta arrastada e as contas do toco (a volta, o topo quebrado, a
 * palha de dentro, a tampa caída e a sombra da borda). Saíram de `barrilQuebrado.ts` na Fase 3 da arrumação
 * (11/12/2026), sem mudar nada.
 */
import { hash, type Rgb } from '../../../ruido'
import type { Caixa, Forma, Ponto } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import type { Pipa } from '../pipaDeitada'

// ---------- o barril de pé (as medidas de `barril.ts`: o toco é o mesmo barril) ----------

export const ALTURA = 0.62
export const PONTA = 0.84
export const ADUELAS = 9
export const ARO_DA_PONTA = 2.4
export const ARO_DO_QUARTO = 2.1
export const LUGAR_DO_ARO_DO_QUARTO = 0.22
export const TOM_DO_CORPO = 0.8
export const ARO_DO_TAMPO = 1
export const TOPO_DAS_ADUELAS = 1.6
export const TABUA_DO_FUNDO = 0.55
export const RAIO_DO_BATOQUE = 1.7
export const BATOQUE_X = 0.42
export const BATOQUE_Y = 0.3
export const TOM_DO_FUNDO = 0.9
export const TOM_DO_BATOQUE = 0.66

// ---------- o barril quebrado ----------

/**
 * O toco tem o tamanho do barril de pé: o barril ocupa 0,7 casa (`TAMANHO_EM_CASAS` de `mobilia.ts`) e o quebrado,
 * uma casa inteira, onde os cacos se espalham em volta. A altura é a do barril (a da grade, como lá); os aros, as
 * aduelas e a tampa têm as medidas dele, em px.
 */
export const TAMANHO_DO_BARRIL = 0.7
/** O meio do toco, em frações da meia pegada: um pouco para trás à esquerda; os cacos caem para a frente e para a direita. */
export const MEIO_DO_TOCO: Ponto = [-0.1, -0.1]
/** Até onde todas as aduelas ficaram (fração da altura do barril): acima do aro do quarto de baixo, que ficou no lugar. */
export const ALTURA_DO_TOCO = 0.34
/** A grossura da aduela (px do protótipo): a borda quebrada vista de cima. */
export const GROSSURA_DA_ADUELA = 2.3
/** As aduelas na volta inteira. */
export const VOLTA = 2 * ADUELAS
/**
 * Quanto cada aduela sobrou acima do toco (fração da altura do barril), pela volta do objeto a partir do oeste (a
 * 0 é a do oeste, a 4 a da frente, a 9 a do leste e a 13 a de trás): baixas na frente, para ver dentro; as de trás
 * à esquerda ficaram espetadas.
 */
export const SOBRA_DAS_ADUELAS: readonly number[] = [0.08, 0.03, 0.06, 0.01, 0.04, 0, 0.05, 0.02, 0.09, 0.06, 0.17, 0.1, 0.24, 0.15, 0.3, 0.38, 0.2, 0.11]
/** A quebra é torta: quanto o topo sobe de uma beira da aduela à outra (fração da altura, com o lado). */
export const TORTO_DAS_ADUELAS: readonly number[] = [0.05, -0.04, 0.06, 0.03, -0.05, 0.04, -0.06, 0.05, -0.07, 0.06, -0.1, 0.08, -0.12, 0.1, -0.14, 0.08, -0.12, 0.07]
/** Os dentes da quebra (as fibras que ficaram), por aduela, e a altura deles (fração da altura do barril). */
export const DENTES_NA_QUEBRA = 4
export const DENTE = 0.035
/**
 * A palha dentro do toco: a beira fica abaixo da borda mais baixa (px do protótipo), o meio um
 * pouco abaulado, e os tufos sobem e descem a ruga.
 */
export const PALHA_ABAIXO_DA_BORDA = 3
export const BOJO_DA_PALHA = 1.2
export const RUGA_DA_PALHA = 1.3
/** A palha de dentro fica na sombra do barril: mais escura que a do chão. */
export const TOM_DA_PALHA_DE_DENTRO = 0.84
/** A tampa caída fica deitada na palha, um nada acima do alto dela (px do protótipo). */
export const TAMPA_ACIMA_DA_PALHA = 1.4

/** A madeira de dentro, na quebra: o cerne claro dos destroços (`destrocos.ts`). */
export const CERNE: Rgb = [0xcf, 0xae, 0x7c]
export const QUANTO_DE_CERNE = 0.55
/** A palha do recheio: a do feno (`feno.ts`), amarelo contido, com o fio seco e o verde. */
export const TOM_DA_PALHA: Rgb = [0xc4, 0xa7, 0x69]
export const FIO_SECO: Rgb = [0xd2, 0xbb, 0x84]
export const FIO_VERDE: Rgb = [0xa8, 0x9a, 0x5c]
export const PALHA: MaterialDaPeca = { classe: 'palha', rgb: TOM_DA_PALHA }
/** A marca que o aro deixa na aduela: ferrugem escura. */
export const FERRUGEM: Rgb = [0x5a, 0x48, 0x3a]

/** A luz do motor no chão e na tela (`motor.ts`): de cima à esquerda, 38° acima do chão. */
export const LUZ_X = -0.62
export const LUZ_Y = -0.48
export const LUZ_Z = 0.62
export const CHAO_X = -0.79
export const CHAO_Y = -0.61
/** Quanto a sombra anda no chão por px de altura (a tangente da altura da luz). */
export const SOMBRA_POR_ALTURA = Math.hypot(LUZ_X, LUZ_Y) / LUZ_Z

// ---------- a forma do barril (as contas de `barril.ts`) ----------

/** O barril NA TELA: os meios-eixos da barriga, a altura e a queda do bojo. */
export interface Geometria {
  readonly A: number
  readonly B: number
  readonly H: number
  readonly k: number
}

export function limitar(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v
}

/** O raio na altura `t`, em fração do da barriga: o perfil do barril de pé. */
export function fator(g: Geometria, t: number): number {
  const u = limitar((2 * t) / g.H - 1, -1, 1)
  return Math.sqrt(1 - g.k * u * u)
}

/** Quanto o fator muda por px de altura. */
export function decliveDoFator(g: Geometria, t: number): number {
  const u = limitar((2 * t) / g.H - 1, -1, 1)
  return ((-g.k * u) / fator(g, t)) * (2 / g.H)
}

export function distanciaAElipse(px: number, py: number, rx: number, ry: number): number {
  const k0 = Math.sqrt((px * px) / (rx * rx) + (py * py) / (ry * ry))
  const k1 = Math.sqrt((px * px) / (rx * rx * rx * rx) + (py * py) / (ry * ry * ry * ry))
  return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry)
}

export const RAZAO_AUREA = (Math.sqrt(5) - 1) / 2
export const PASSOS_DA_BUSCA = 16

/** As voltas do barril de `t0` a `t1` px de altura, cada uma posta em (dx t, dy t): a silhueta da 3/4 e a sombra. */
export function voltasArrastadas(g: Geometria, dx: number, dy: number, t0: number, t1: number): Forma {
  const b: Caixa = [Math.min(dx * t0, dx * t1) - g.A, Math.min(dy * t0, dy * t1) - g.B, Math.max(dx * t0, dx * t1) + g.A, Math.max(dy * t0, dy * t1) + g.B]
  const naAltura = (x: number, y: number, t: number): number => {
    const f = fator(g, t)
    return distanciaAElipse(x - dx * t, y - dy * t, g.A * f, g.B * f)
  }
  return {
    b,
    d(x, y) {
      let a = t0
      let c = t1
      let m1 = c - RAZAO_AUREA * (c - a)
      let m2 = a + RAZAO_AUREA * (c - a)
      let d1 = naAltura(x, y, m1)
      let d2 = naAltura(x, y, m2)
      for (let i = 0; i < PASSOS_DA_BUSCA; i += 1) {
        if (d1 <= d2) {
          c = m2
          m2 = m1
          d2 = d1
          m1 = c - RAZAO_AUREA * (c - a)
          d1 = naAltura(x, y, m1)
        } else {
          a = m1
          m1 = m2
          d1 = d2
          m2 = a + RAZAO_AUREA * (c - a)
          d2 = naAltura(x, y, m2)
        }
      }
      return Math.min(d1, d2, naAltura(x, y, t0), naAltura(x, y, t1))
    },
  }
}

// ---------- o toco ----------

/** Um pedaço da tampa caída, no referencial do objeto (relativo ao meio do toco) e a conta dele na tela. */
export interface PedacoDaTampa {
  /** Onde ficou o meio da tampa inteira para este pedaço, a direção das tábuas e a altura no meio. */
  readonly x: number
  readonly y: number
  readonly co: number
  readonly si: number
  readonly h: number
  readonly gx: number
  readonly gy: number
  /** O pedaço guarda o lado `lado` da racha, que corre na junta a `corte` px do meio, através das tábuas. */
  readonly corte: number
  readonly lado: number
  /** A altura na tela: h = c0 + a X + b Y, com (X, Y) o chão da tela a partir do meio do toco. */
  readonly c0: number
  readonly a: number
  readonly b: number
  /** A luz da inclinação, já pronta. */
  readonly luz: number
  readonly batoque: boolean
  readonly semente: number
}

/** O toco montado: as medidas na tela e o que há dentro. */
export interface Toco extends Geometria {
  /** O meio do toco na tela. */
  readonly cx: number
  readonly cy: number
  readonly R: number
  /** A grossura da aduela, a altura do toco e o fator dela. */
  readonly w: number
  readonly T0: number
  readonly fT0: number
  /** Os quartos de volta do giro: a volta da tela mais `q` x 4,5 aduelas é a do objeto. */
  readonly q: number
  readonly palha: number
  readonly bojoDaPalha: number
  readonly raioDaTampa: number
  readonly tabua: number
  readonly tampas: readonly PedacoDaTampa[]
  readonly pipa: Pipa
  readonly pipaDeDentro: Pipa
  readonly larguraDaAduela: number
  readonly quebra: Rgb
  readonly palhaRgb: Rgb
  readonly tampaRgb: Rgb
  readonly batoqueRgb: Rgb
}

/** A volta da tela (em aduelas, 0 no oeste) de um ponto da frente e de trás com seno `s` do ângulo. */
export function voltaDaFrente(s: number): number {
  return (Math.asin(s) / Math.PI + 0.5) * ADUELAS
}

export function voltaDeTras(s: number): number {
  return (1.5 - Math.asin(s) / Math.PI) * ADUELAS
}

/** A volta da tela levada ao objeto, entre 0 e a volta inteira. */
export function voltaNoObjeto(t: Toco, volta: number): number {
  const v = volta + (t.q * ADUELAS) / 2
  return v - Math.floor(v / VOLTA) * VOLTA
}

/** A altura do topo quebrado na volta `volta` do objeto: a sobra da aduela, a quebra torta e os dentes. */
export function alturaNaVolta(t: Toco, volta: number): number {
  const v = volta - Math.floor(volta / VOLTA) * VOLTA
  const j = Math.min(VOLTA - 1, Math.floor(v))
  const fase = v - j
  const quebra = Math.max(0, SOBRA_DAS_ADUELAS[j] + TORTO_DAS_ADUELAS[j] * (fase - 0.5))
  const d = fase * DENTES_NA_QUEBRA
  const k = Math.floor(d)
  const dente = hash(j, k, 5101) * (1 - Math.abs(2 * (d - k) - 1))
  return t.T0 + t.H * (quebra + DENTE * dente)
}

/** O ponto do chão da tela (a partir do meio do toco) no referencial do objeto. */
export function noObjeto(t: Toco, X: number, Y: number): [number, number] {
  return t.q === 1 ? [Y, -X] : t.q === 2 ? [-X, -Y] : t.q === 3 ? [-Y, X] : [X, Y]
}

/** A altura da palha no ponto do objeto: abaulada no meio, com os tufos (os meios-eixos do objeto trocam no giro de lado). */
export function alturaDaPalha(t: Toco, xo: number, yo: number): number {
  const deLado = t.q % 2 === 1
  const rn = Math.hypot(xo / (deLado ? t.B : t.A), yo / (deLado ? t.A : t.B))
  return t.palha + t.bojoDaPalha * (1 - rn * rn) + ruido(xo * 0.4 + 3.1, yo * 0.4 + 1.7) * RUGA_DA_PALHA
}

/** O pedaço de tampa mais alto que cobre o ponto do objeto, ou -1. */
export function tampaEm(t: Toco, xo: number, yo: number): number {
  let qual = -1
  let alto = -Infinity
  for (let i = 0; i < t.tampas.length; i += 1) {
    const pedaco = t.tampas[i]
    if (!naTampa(t, pedaco, xo, yo)) continue
    const h = pedaco.h + pedaco.gx * (xo - pedaco.x) + pedaco.gy * (yo - pedaco.y)
    if (h > alto) {
      alto = h
      qual = i
    }
  }
  return qual
}

/** O ponto do chão da tela, na altura `h`, fica dentro da parede? */
export function dentroDaParede(t: Toco, X: number, Y: number, h: number): boolean {
  const f = fator(t, h)
  const rx = t.A * f - t.w
  const ry = t.B * f - t.w
  return (X * X) / (rx * rx) + (Y * Y) / (ry * ry) < 1
}

export function naTampa(t: Toco, p: PedacoDaTampa, xo: number, yo: number): boolean {
  const dx = xo - p.x
  const dy = yo - p.y
  const v = -dx * p.si + dy * p.co
  return dx * dx + dy * dy <= t.raioDaTampa * t.raioDaTampa && p.lado * (v - p.corte) >= 0
}

/**
 * A sombra da borda dentro do toco: o ponto do chão da tela (X, Y), na altura `h`, fica na sombra se a parede do
 * lado da luz é alta o bastante. A distância até ela, contra a luz, sai da elipse de dentro na altura do toco.
 */
export function sombraDaBorda(t: Toco, X: number, Y: number, h: number): number {
  const ax = t.A * t.fT0 - t.w
  const ay = t.B * t.fT0 - t.w
  const qa = (CHAO_X * CHAO_X) / (ax * ax) + (CHAO_Y * CHAO_Y) / (ay * ay)
  const qb = 2 * ((X * CHAO_X) / (ax * ax) + (Y * CHAO_Y) / (ay * ay))
  const qc = (X * X) / (ax * ax) + (Y * Y) / (ay * ay) - 1
  const delta = qb * qb - 4 * qa * qc
  if (delta <= 0) return 0
  const ate = (-qb + Math.sqrt(delta)) / (2 * qa)
  const wx = X + CHAO_X * ate
  const wy = Y + CHAO_Y * ate
  const parede = alturaNaVolta(t, voltaNoObjeto(t, (Math.atan2(wx / t.A, wy / t.B) / Math.PI + 0.5) * ADUELAS))
  return limitar(((parede - h) * SOMBRA_POR_ALTURA - ate) / 1.2 + 0.5, 0, 1)
}
