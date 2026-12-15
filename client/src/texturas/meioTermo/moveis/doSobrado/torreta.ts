/**
 * A TORRETA DUPLA do sobrado (a versão `comTorreta`): o domo de ferro velho que a guarnição pôs no lugar da chaminé, com
 * os dois canos erguidos para cima à direita. De baixo para cima: o rufo de chumbo, o tambor rebitado em cima da
 * ardósia, o anel em que o domo gira, a meia bola de chapa em gomos, as duas fendas e os canos que saem delas.
 *
 * É uma meia bola de verdade: cada ponto da tela é levado para a casca dela, e de lá saem a luz, os gomos (a volta), a
 * emenda (a altura) e as fendas (a distância ao plano de cada cano). Os canos saem de onde a conta diz que furam a casca.
 */
import { hash } from '../../../ruido'
import { batida, escorrido, FERRUGEM, luzDeTraves, sujar, tingir as tingirFerro } from '../canhaoColossal'
import { capsula, elipse, elipseGirada, type Forma, type Ponto } from '../formas'
import { limitar, pintarPedra, suave } from '../pedraDeMuralha'
import { sombraNoTelhado, SOTAO, type Obra } from './obra'

/** Onde ela fica no telhado (`noTelhado`), o raio do domo e a altura do tambor e do anel, em casas. */
const LUGAR: Ponto = [1.04, 0.3]
const RAIO = 0.57
const TAMBOR = 0.15
const ANEL = 0.075
/** Quanto o círculo deitado achata na tela, quanto o que está em pé encolhe e a altura do domo, em raios. */
const ACHATA = 0.56
const ERGUE = 0.83
const ALTO = 0.74
/** Os gomos da volta inteira e a altura da emenda (fração da altura do domo). */
const GOMOS = 14
const EMENDA = 0.56
/** Para onde os canos apontam: a volta (0 = direita, para quem olha é positivo) e quanto eles se erguem. */
const VOLTA_DOS_CANOS = 0.09
const ERGUIDOS = 0.7
/** Quanto cada cano fica para o lado do meio, o comprimento dele do lado de fora e a grossura, em raios do domo. */
const DE_LADO = 0.39
const COMPRIDO = 1.7
const GROSSURA = 0.125
/** A fenda: meia largura, onde ela começa (a contar do eixo do domo, no rumo do cano) e a altura em que acaba. */
const MEIA_FENDA = 0.17
const COMECA_A_FENDA = 0.25
const ACABA_A_FENDA = 0.4

const COS = Math.cos(VOLTA_DOS_CANOS)
const SEN = Math.sin(VOLTA_DOS_CANOS)

/** A torreta na tela: o meio da base do domo e o raio dele, em px. */
interface Torreta {
  readonly x: number
  readonly y: number
  readonly r: number
}

/** Um ponto no espaço do domo (em raios: `u` para a direita, `v` para quem olha, `z` para cima), na tela. */
function naTela(t: Torreta, u: number, v: number, z: number): Ponto {
  return [t.x + t.r * u, t.y + t.r * (ACHATA * v - ERGUE * z)]
}

/** O rumo dos canos na tela (radianos). */
const RUMO = Math.atan2(ACHATA * Math.cos(ERGUIDOS) * SEN - ERGUE * Math.sin(ERGUIDOS), Math.cos(ERGUIDOS) * COS)

/** Onde o eixo de um cano fura a casca, na tela. `lado` = quanto ele fica para o lado do meio do domo. */
function furo(t: Torreta, lado: number): Ponto {
  const anda = Math.sqrt((1 - lado * lado) / (Math.cos(ERGUIDOS) ** 2 + (Math.sin(ERGUIDOS) / ALTO) ** 2))
  const longe = anda * Math.cos(ERGUIDOS)
  return naTela(t, longe * COS - lado * SEN, longe * SEN + lado * COS, anda * Math.sin(ERGUIDOS))
}

/** O último ponto achado no domo: a volta (radianos), a altura (0 a 1), a luz, onde ele está (`u`, `v`, em raios) e o quanto a casca está de frente ali. */
const PONTO = new Float64Array(6)

/** Leva o ponto (`u`, `v`) da tela, em raios a contar do meio da base, para a casca do domo. */
function acharNoDomo(u: number, v: number): void {
  const a2 = 1 / (ACHATA * ACHATA)
  const a = ERGUE * ERGUE * a2 + 1 / (ALTO * ALTO)
  const b = 2 * ERGUE * v * a2
  const c = u * u + v * v * a2 - 1
  const z = Math.max(0, (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a))
  const y = (v + ERGUE * z) / ACHATA
  const nz = z / (ALTO * ALTO)
  const n = 1 / Math.sqrt(u * u + y * y + nz * nz + 1e-6)
  PONTO[0] = Math.atan2(y, u)
  PONTO[1] = z / ALTO
  // A normal como quem olha a vê, contra a luz de cima à esquerda.
  PONTO[2] = (-0.62 * u - 0.48 * (y * ACHATA - nz * ERGUE) + 0.62 * (y * ERGUE + nz * ACHATA)) * n
  PONTO[3] = u
  PONTO[4] = y
  PONTO[5] = (y * ERGUE + nz * ACHATA) * n
}

/** Um tambor de raio `r`: o tampo redondo com o meio em `y` e a parede que desce `alto` px dele. */
function tamborRedondo(x: number, y: number, r: number, alto: number): Forma {
  const volta = (px: number): number => r * ACHATA * Math.sqrt(Math.max(0, 1 - ((px - x) / r) ** 2))
  const tampo = elipse(x, y, r, r * ACHATA)
  return { b: [x - r, y - r * ACHATA, x + r, y + alto + r * ACHATA], d: (px, py) => (py < y ? tampo.d(px, py) : Math.max(Math.abs(px - x) - r, py - y - alto - volta(px))) }
}

/** As sombras dela no telhado, o rufo, o tambor rebitado e o anel de giro. */
function pe(o: Obra, t: Torreta): void {
  const { g, tons } = o
  const { x, y, r } = t
  const tambor = r * 1.02
  const anel = r * 1.13
  const doAnel = ANEL * g
  const doTambor = TAMBOR * g
  sombraNoTelhado(o, elipse(x + 0.34 * g, y + doAnel + doTambor + 0.16 * g, r * 1.2, r * 0.74), 0.66)
  for (const lado of [-DE_LADO, DE_LADO]) {
    const [fx, fy] = furo(t, lado)
    sombraNoTelhado(o, capsula(fx + 0.3 * g, fy + 0.5 * g, fx + (Math.cos(RUMO) * COMPRIDO + 0.95) * r, fy + (Math.sin(RUMO) * COMPRIDO + 1.5) * r, GROSSURA * r), 0.5)
  }
  // O rufo: a chapa de chumbo que fecha a ardósia em volta do tambor.
  o.por(tamborRedondo(x, y + doAnel, r * 1.08, doTambor + 0.025 * g), (px, _py, s) => pintarPedra(s, tons.chumbo, -0.3 - 0.7 * ((px - x) / r)), { contorno: 0.32, projeta: { dist: 0.04 * g, forca: 0.35, suave: 0.03 * g } })
  o.por(tamborRedondo(x, y + doAnel, tambor, doTambor), (px, py, s, p) => {
    const u = limitar((px - x) / tambor, -1, 1)
    const fundo = Math.sqrt(1 - u * u)
    const desce = py - y - doAnel - tambor * ACHATA * fundo
    const volta = (Math.asin(u) / Math.PI) * 14
    const naChapa = volta - Math.floor(volta)
    let tom = 0.22 - 0.26 * u + batida(px, py, p) * 0.8 - (desce < 0.03 * g ? 0.14 : 0)
    if (naChapa < 0.06) tom -= 0.16
    else if (naChapa < 0.14) tom += 0.1
    // Os rebites, dois por chapa, um em cima do outro.
    const rx = (naChapa - 0.5) * fundo * ((tambor * Math.PI) / 14)
    const ry = Math.abs(desce - doTambor * 0.56) - doTambor * 0.24
    const longe = Math.sqrt(rx * rx + ry * ry) / g
    if (longe < 0.017) tom += 0.26
    else if (longe < 0.027) tom -= 0.12
    tingirFerro(s, tons.ferro, tom)
    sujar(s, FERRUGEM, 0.66 * escorrido(px * 1.2, py, 0.5, p))
  }, { contorno: 0.32 })
  // O anel em que o domo gira: a aba larga, acesa na beira, com um parafuso grande por palmo.
  o.por(tamborRedondo(x, y, anel, doAnel), (px, py, s, p) => {
    const u = limitar((px - x) / anel, -1, 1)
    const naFace = py > y + anel * ACHATA * Math.sqrt(1 - u * u)
    if (naFace) {
      tingirFerro(s, tons.ferro, 0.2 - 0.2 * u + batida(px, py, p) * 0.6)
      sujar(s, FERRUGEM, 0.3)
      return
    }
    const ex = (px - x) / anel
    const ey = (py - y) / (anel * ACHATA)
    const raio = Math.sqrt(ex * ex + ey * ey)
    let tom = 0.46 - 0.3 * ex + batida(px, py, p) * 0.7 + (raio > 0.97 ? 0.2 : raio < 0.9 ? -0.2 : 0)
    const volta = (Math.atan2(ey, ex) / (Math.PI * 2)) * 26
    const meio = Math.floor(volta) + 0.5
    const angulo = (meio / 26) * Math.PI * 2
    const rx = (ex - 0.945 * Math.cos(angulo)) * anel
    const ry = (ey - 0.945 * Math.sin(angulo)) * anel * ACHATA
    const longe = Math.sqrt(rx * rx + ry * ry * 1.6) / g
    if (longe < 0.02) tom += rx + ry < 0 ? 0.3 : 0.06
    else if (longe < 0.032) tom -= 0.16
    tingirFerro(s, tons.ferro, tom)
    sujar(s, FERRUGEM, 0.24 + hash(meio + 40, 2, 811) * 0.3)
  }, { contorno: 0.3 })
}

/** Quanto falta do ponto achado no domo para a beira da fenda mais perto, em raios (positivo = dentro dela). */
function dentroDaFenda(): number {
  const lado = Math.abs(Math.abs(PONTO[4] * COS - PONTO[3] * SEN) - DE_LADO)
  return Math.min(MEIA_FENDA - lado, PONTO[3] * COS + PONTO[4] * SEN - COMECA_A_FENDA, PONTO[1] - ACABA_A_FENDA)
}

/** A meia bola de chapa: os gomos, a emenda, a ferrugem que desce dela, as fendas, o botão do alto e a escotilha. */
function domo(o: Obra, t: Torreta): void {
  const { g, tons } = o
  const { x, y, r } = t
  const alto = elipse(x, y, r, r * Math.hypot(ACHATA, ERGUE * ALTO))
  const baixo = elipse(x, y, r, r * ACHATA)
  const bola: Forma = { b: [x - r, alto.b[1], x + r, y + r * ACHATA], d: (px, py) => (py < y ? alto.d(px, py) : baixo.d(px, py)) }
  o.por(bola, (px, py, s, p) => {
    acharNoDomo((px - x) / r, (py - y) / r)
    const altura = PONTO[1]
    const fenda = dentroDaFenda()
    if (fenda > 0) {
      pintarPedra(s, SOTAO, -1)
      return
    }
    const gomo = (PONTO[0] / (Math.PI * 2)) * GOMOS + 0.35
    const qual = Math.floor(gomo)
    const noGomo = gomo - qual
    const estreita = Math.max(0.2, Math.sqrt(1 - altura * altura))
    const deCima = altura > EMENDA
    const luz = suave(0.12, 1, PONTO[2])
    let tom = 0.5 * luz + batida(px, py, p) * 0.9 + (hash(qual, deCima ? 1 : 2, 812) - 0.5) * 0.1
    // A costura de cada gomo: o cordão aceso e a sombra dele. Some no alto e onde a casca vira de costas: ali viraria serrilha.
    const firme = suave(0.06, 0.34, PONTO[5]) * suave(0.97, 0.84, altura)
    const costura = 0.05 / estreita
    if (noGomo < costura) tom += 0.16 * firme
    else if (noGomo < costura * 2) tom -= 0.13 * firme
    const daEmenda = altura - EMENDA
    if (daEmenda > -0.035 && daEmenda < 0) tom -= 0.14 * firme
    else if (daEmenda >= 0 && daEmenda < 0.05) tom += 0.14 * firme
    // Os rebites da emenda, só em cima de cada costura e no meio do gomo.
    const metade = (gomo * 2 - Math.floor(gomo * 2) - 0.5) * ((estreita * r * Math.PI) / GOMOS)
    const doRebite = Math.hypot(metade, (daEmenda + 0.09) * r * 0.7) / g
    if (doRebite < 0.016) tom += 0.22 * firme
    else if (doRebite < 0.027) tom -= 0.1 * firme
    // A beira da fenda: a grossura da chapa, acesa, e a sombra fina em volta.
    if (fenda > -0.04) tom = 0.34 + 0.42 * luz
    else if (fenda > -0.07) tom -= 0.13
    tingirFerro(s, tons.ferro, tom)
    sujar(s, FERRUGEM, 0.16 + 0.6 * escorrido(gomo * 15, altura * -44, deCima ? 0.36 : 0.3 + 0.3 * suave(0.1, 0.5, altura), p))
  }, { contorno: 0.34, projeta: { dist: 0.03 * g, forca: 0.4, suave: 0.03 * g } })
  // O botão do alto, onde os gomos se encontram.
  const [bx, by] = naTela(t, 0, 0, ALTO)
  const rb = 0.13 * r
  o.por(elipse(bx, by, rb, rb * 0.72), (px, py, s) => tingirFerro(s, tons.ferro, 0.6 - 0.34 * ((px - bx + (py - by) * 1.3) / rb)), { contorno: 0.34, projeta: { dist: 0.03 * g, forca: 0.4, suave: 0.02 * g } })
  // A escotilha, do lado de cá: a tampa redonda, a alça e a sombra dela.
  const [ex, ey] = naTela(t, -0.45, 0.36, 0.8 * ALTO)
  const re = 0.19 * r
  o.por(elipseGirada(ex, ey, re, re * 0.78, -0.35), (px, py, s, p) => {
    const dx = (px - ex) / re
    const dy = (py - ey) / (re * 0.78)
    const longe = Math.sqrt(dx * dx + dy * dy)
    let tom = 0.5 - 0.16 * (dx + dy) + batida(px, py, p) * 0.5
    if (longe > 0.78) tom += dx + dy < 0 ? 0.14 : -0.14
    else if (longe > 0.66) tom -= 0.2
    else if (Math.abs(dy - dx * 0.2) < 0.12 && Math.abs(dx) < 0.42) tom += 0.2
    tingirFerro(s, tons.ferro, tom)
    sujar(s, FERRUGEM, 0.24)
  }, { contorno: 0.34, projeta: { dist: 0.04 * g, forca: 0.4, suave: 0.025 * g } })
}

/** A luz de través de um cano: o fio claro na quina de cima, a faixa comprida, o corpo e a luz devolvida embaixo. */
const LUZ_DO_CANO_ERGUIDO = luzDeTraves([[-1, 0.28], [-0.78, 0.6], [-0.42, 0.86], [-0.14, 0.6], [0.2, 0.28], [0.6, 0.06], [0.84, 0.02], [1, 0.14]])
/** As partes do cano: a luva, o colar dela, o tubo que afina e o reforço da boca: [até onde, grossura], em frações. */
const PARTES_DO_CANO: readonly Ponto[] = [[0.31, 1.16], [0.38, 1.42], [0.91, 1], [1, 1.2]]
/** Quanto a boca abre para quem olha (o eixo curto da elipse, em raios dela). */
const ABRE_A_BOCA = 0.42

/** Um cano, do furo na casca até a boca. */
function cano(o: Obra, t: Torreta, lado: number): void {
  const { g, tons } = o
  const { r } = t
  const de = furo(t, lado)
  const [co, se] = [Math.cos(RUMO), Math.sin(RUMO)]
  const comprido = COMPRIDO * r
  const grosso = GROSSURA * r
  const grossuraEm = (q: number): number => {
    let i = 0
    while (i < PARTES_DO_CANO.length - 1 && q > PARTES_DO_CANO[i][0]) i += 1
    return grosso * PARTES_DO_CANO[i][1] * (i === 2 ? 1.06 - 0.14 * q : 1)
  }
  const maior = grosso * 1.6
  const ponta: Ponto = [de[0] + co * comprido, de[1] + se * comprido]
  o.por({
    b: [de[0] - maior, ponta[1] - maior, ponta[0] + maior, de[1] + maior],
    d(px, py) {
      const aoLongo = (px - de[0]) * co + (py - de[1]) * se
      const deTraves = (py - de[1]) * co - (px - de[0]) * se
      const meia = grossuraEm(aoLongo / comprido)
      const q = deTraves / meia
      // A raiz é redonda: é o corte do cano na casca.
      const raiz = q > -1 && q < 1 ? ABRE_A_BOCA * meia * Math.sqrt(1 - q * q) : 0
      return Math.max(Math.abs(deTraves) - meia, -aoLongo - raiz, aoLongo - comprido)
    },
  }, (px, py, s, p) => {
    const q = ((px - de[0]) * co + (py - de[1]) * se) / comprido
    const deTraves = ((py - de[1]) * co - (px - de[0]) * se) / grossuraEm(q)
    let tom = LUZ_DO_CANO_ERGUIDO(deTraves) * 0.82 + batida(q * 60 + lado * 30, deTraves * 5, p) * 0.7
    for (const [onde] of PARTES_DO_CANO) {
      if (q > onde && q < onde + 0.02) tom -= 0.2
      else if (q <= onde && q > onde - 0.016) tom += 0.12
    }
    tingirFerro(s, tons.ferro, tom - 0.2 * suave(0.86, 1, q) - 0.4 * suave(0.16, -0.04, q))
    sujar(s, FERRUGEM, q < 0.4 ? 0.34 : 0.16)
  }, { contorno: 0.34, projeta: { dist: 0.07 * g, forca: 0.4, suave: 0.04 * g } })
  // A boca: o aro de metal claro e, dentro dele, o buraco quase preto.
  const daBoca = grosso * 1.2
  o.por(elipseGirada(ponta[0], ponta[1], daBoca * ABRE_A_BOCA, daBoca, RUMO), (px, py, s) => {
    const a = ((px - ponta[0]) * co + (py - ponta[1]) * se) / (daBoca * ABRE_A_BOCA)
    const b = ((py - ponta[1]) * co - (px - ponta[0]) * se) / daBoca
    if (a * a + b * b < 0.5) pintarPedra(s, SOTAO, -1)
    else tingirFerro(s, tons.ferro, 0.88 - 0.22 * b)
  }, { contorno: 0.2 })
}

/** A torreta inteira, no lugar da chaminé. */
export function torreta(o: Obra): void {
  const [x, y] = o.noTelhado(LUGAR[0], LUGAR[1])
  const t: Torreta = { x, y, r: RAIO * o.g }
  pe(o, t)
  domo(o, t)
  cano(o, t, -DE_LADO)
  cano(o, t, DE_LADO)
}
