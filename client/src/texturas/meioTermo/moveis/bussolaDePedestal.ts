/**
 * BÚSSOLA DE PEDESTAL (14/12/2026, as peças de torre militar em ruína), de 3 x 3 casas, vista de frente: uma esfera de
 * vidro de 2 casas presa por três aros de latão cruzados, assentada num copo de latão sobre um pedestal octogonal baixo
 * de mármore, com uma marca de rumo em forma de onda em cada face. Dentro do vidro, a agulha de 1,6 casa, vermelho-tijolo
 * e marfim, e no fundo uma ilhazinha de pedra.
 *
 * DE FRENTE na 3/4 (perfil `EM_PE`) e DE CIMA na vista de cima (15/12/2026, a crítica: a de cima repetia a de frente):
 * o octógono com as 8 ondas em volta, a esfera com os aros como meridianos, a ilha e a agulha vistas do alto e a sombra
 * para baixo à direita. O meio da esfera é o MEIO DA PEGADA em qualquer tamanho e nas duas vistas: é dele
 * que a luz sai e é nele que a agulha gira. Os aros estão pouco inclinados: a metade da frente de cada um passa por fora
 * do círculo da agulha, e por isso a agulha que gira por cima da parte parada nunca cobre um aro da frente.
 *
 * VERSÕES: `girando` (a 1ª, aqui), `apontando` e `apagada` (`versoes/bussolaDePedestalVersoes.ts`). GIRANDO: o vidro aceso
 * por dentro; `montarBussolaDePedestal` é a parte parada, sem a agulha, e a agulha gira por cima dela
 * (`PECAS_QUE_GIRAM_DA_BUSSOLA_DE_PEDESTAL`, no animador `girar` que já existe). `montarBussolaDePedestalInteira` é tudo
 * numa imagem só (a da paleta e a de "menos movimento"). APONTANDO: a agulha parada, virada para baixo e inclinada.
 * APAGADA: o vidro fosco, sem luz, e um dos aros caído no chão.
 *
 * MATERIAIS: `esfera` (os aros, o copo e o pino da agulha) e `pedestal` (o mármore). O vidro, a agulha e a ilha têm cor
 * própria. ESCALA: o desenho é feito em 168 x 168 (56 por casa) e cresce inteiro com o lado mais justo, centrado.
 */
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import type { Rgb } from '../../ruido'
import { batida, naEscala, por, sujar, tingir as porTom, tonsDe, type EscalaDeTons, type Pintura, type Prancheta } from './canhaoColossal'
import { materialDaPeca, type MontarMovel } from './contexto'
import { agulha, LUZ_X, LUZ_Y, miolo, pele, REFLEXO_DA_GRANDE, type Esfera, type EstadoDoVidro } from './doBussola/vidro'
import { anel, caixa, cadeia, dentroDe, elipse, elipseGirada, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido } from './motor'
import { corNoMaterial, mancha, pintarPedra, pisoDaCor, suave, tingir, tomNoMaterial, type TomDaPedra } from './pedraDeMuralha'

// ---------- as medidas (px do desenho: 56 por casa; origem no meio da pegada, y para baixo) ----------

const LADO = 168
const ESFERA: Esfera = { cx: 0, cy: 0, r: 56 }
/**
 * Os aros: o raio, a meia grossura e cada um pelo eixo em que tomba (graus na tela) e quanto tomba (graus). O primeiro é
 * a moldura, quase de frente; o segundo é o meridiano, que passa em pé pela frente da esfera; o terceiro é o equador,
 * deitado e inclinado. Três aros que se cruzam: é o que faz a esfera ler como armilar e não como dois círculos.
 */
const RAIO_DO_ARO = 59.5
const MEIO_ARO = 2.3
interface Aro {
  readonly eixo: number
  readonly tomba: number
}
const AROS: readonly Aro[] = [{ eixo: 0, tomba: 6 }, { eixo: 90, tomba: 64 }, { eixo: -14, tomba: -70 }]
/** O aro que cai no chão na versão apagada. */
const ARO_QUE_CAI = 1
/** A agulha: de ponta a ponta (1,6 casa) e a largura no meio. */
const AGULHA = { comprimento: 89.6, largura: 8.4 } as const
/** O copo de latão: a boca (y, meia largura), o pé (y, meia largura). */
const COPO = { boca: 43.5, meiaBoca: 37, pe: 60, meiaPe: 23 } as const
/** O pedestal octogonal: as três fiadas [de, até, meia frente, meia largura], de cima para baixo. */
const FIADAS: readonly (readonly [number, number, number, number])[] = [[58.5, 65.5, 19, 46], [65.5, 79.5, 16.5, 40], [79.5, 84, 20, 48]]
const PISO = 84

// ---------- as cores ----------

/** O mármore, um degrau mais escuro que o da pedra, como a ruína pede: a face acesa, a de frente, a da sombra e o tampo. */
const MARMORE_NA_LUZ: TomDaPedra = { meio: [0x96, 0x8a, 0x8c], claro: [0xa8, 0x9c, 0x9c], escuro: [0x76, 0x6a, 0x72] }
const MARMORE_DE_FRENTE: TomDaPedra = { meio: [0x78, 0x6c, 0x76], claro: [0x8a, 0x7e, 0x86], escuro: [0x5e, 0x52, 0x60] }
const MARMORE_NA_SOMBRA: TomDaPedra = { meio: [0x5e, 0x54, 0x62], claro: [0x6e, 0x64, 0x70], escuro: [0x4c, 0x42, 0x52] }
const MARMORE_DO_TAMPO: TomDaPedra = { meio: [0x92, 0x86, 0x88], claro: [0xa2, 0x96, 0x96], escuro: [0x78, 0x6c, 0x74] }
const ESCURO_DO_MARMORE: Rgb = [0x4c, 0x42, 0x52]
const SUJO: Rgb = [0x4a, 0x40, 0x4a]
const AZINHAVRE: Rgb = [0x5c, 0x66, 0x62]
/** O vidro aceso por dentro e a luz que sai da ilha (domo: o meio e os dois raios). */
const VIDRO_DE_DENTRO: Rgb = [0x4c, 0x41, 0x50]
const BEIRA_DO_VIDRO: Rgb = [0x29, 0x25, 0x31]
const LUA_DO_VIDRO: Rgb = [0xb8, 0x9c, 0x7a]
const HALO_DA_ILHA: Rgb = [0xc0, 0xa2, 0x7c]
interface Halo {
  readonly x: number
  readonly y: number
  readonly rx: number
  readonly ry: number
}
const HALO: Halo = { x: -1, y: 34, rx: 33, ry: 30 }
/** De cima, a ilha fica no meio do vidro e a luz sai dela em roda. */
const HALO_DE_CIMA: Halo = { x: 2, y: 3, rx: 34, ry: 32 }
/** A ilha de pedra: ardósia, de cor própria, para ler contra o vidro em qualquer pedestal. */
const ILHA: TomDaPedra = { meio: [0x58, 0x5a, 0x68], claro: [0x7a, 0x7c, 0x88], escuro: [0x3c, 0x3a, 0x4a] }

interface Tons {
  readonly latao: EscalaDeTons
  readonly luz: TomDaPedra
  readonly frente: TomDaPedra
  readonly sombra: TomDaPedra
  readonly tampo: TomDaPedra
}

// ---------- os aros ----------

const GRAU = Math.PI / 180

function eixosDo(aro: Aro): { u: Ponto; v: Ponto; cosT: number; frente: 1 | -1 } {
  const a = aro.eixo * GRAU
  return { u: [Math.cos(a), Math.sin(a)], v: [-Math.sin(a), Math.cos(a)], cosT: Math.cos(aro.tomba * GRAU), frente: aro.tomba > 0 ? 1 : -1 }
}

function faixaDoAro(aro: Aro): Forma {
  const { cosT } = eixosDo(aro)
  const a = aro.eixo * GRAU
  const fora = elipseGirada(ESFERA.cx, ESFERA.cy, RAIO_DO_ARO + MEIO_ARO, RAIO_DO_ARO * cosT + MEIO_ARO, a)
  return menos(fora, elipseGirada(ESFERA.cx, ESFERA.cy, RAIO_DO_ARO - MEIO_ARO, RAIO_DO_ARO * cosT - MEIO_ARO, a))
}

/** A metade da frente (lado = 1) ou a de trás (lado = -1) de um aro. */
function metadeDoAro(aro: Aro, lado: 1 | -1): Forma {
  const { v, frente } = eixosDo(aro)
  const R = RAIO_DO_ARO + MEIO_ARO + 1
  const corte: Forma = { b: [-R, -R, R, R], d: (x, y) => -((x - ESFERA.cx) * v[0] + (y - ESFERA.cy) * v[1]) * frente * lado }
  return dentroDe(faixaDoAro(aro), corte)
}

function pintarAro(aro: Aro, tons: EscalaDeTons, deTras: boolean): Pintura {
  const { u, v, cosT } = eixosDo(aro)
  return (x, y, s, p) => {
    const [dx, dy] = [x - ESFERA.cx, y - ESFERA.cy]
    const r = Math.sqrt(dx * dx + dy * dy) || 1
    const pu = (dx * u[0] + dy * u[1]) / RAIO_DO_ARO
    const pv = (dx * v[0] + dy * v[1]) / (RAIO_DO_ARO * cosT)
    const atraves = ((Math.sqrt(pu * pu + pv * pv) - 1) * RAIO_DO_ARO) / MEIO_ARO
    const deFora = (dx * LUZ_X + dy * LUZ_Y) / r
    const tom = 0.33 + 0.26 * deFora + 0.2 * (1 - atraves * atraves) + batida(x * 2, y * 2, p) * 0.6
    porTom(s, tons, deTras ? tom * 0.62 : tom)
    // O azinhavre junta embaixo, onde a mão não limpa.
    sujar(s, AZINHAVRE, 0.4 * suave(0.2, 0.9, dy / RAIO_DO_ARO) * suave(-0.05, 0.25, ruido(x * 0.12 + aro.eixo, y * 0.12)))
  }
}

/** Onde dois aros se cruzam de verdade, do lado de quem olha: a reta comum dos dois planos, na frente. */
function cruzamentos(): Ponto[] {
  const normal = (aro: Aro): [number, number, number] => {
    const a = aro.eixo * GRAU
    const t = aro.tomba * GRAU
    return [Math.sin(a) * Math.sin(t), -Math.cos(a) * Math.sin(t), Math.cos(t)]
  }
  const pontos: Ponto[] = []
  for (let i = 0; i < AROS.length; i += 1) {
    for (let j = i + 1; j < AROS.length; j += 1) {
      const [a, b] = [normal(AROS[i]), normal(AROS[j])]
      let d = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
      const n = Math.hypot(d[0], d[1], d[2])
      d = d.map((q) => q / n)
      if (d[2] < 0) d = d.map((q) => -q)
      pontos.push([ESFERA.cx + d[0] * RAIO_DO_ARO, ESFERA.cy + d[1] * RAIO_DO_ARO])
    }
  }
  return pontos
}

function rebite(pr: Prancheta, x: number, y: number, r: number, tons: EscalaDeTons): void {
  por(pr, elipse(x, y, r, r), (px, py, s) => porTom(s, tons, 0.46 + (0.5 * ((px - x) * LUZ_X + (py - y) * LUZ_Y)) / r), { contorno: 0.36, projeta: { dist: 0.7, forca: 0.34 } })
}

// ---------- o pedestal ----------

function pintarMarmore(tom: TomDaPedra, sal: number): Pintura {
  return (x, y, s) => {
    pintarPedra(s, tom, mancha(x, y, sal) * 0.7)
    // O veio: o zero de um ruído torto vira um fio escuro, comprido e desigual.
    const veio = Math.abs(ruido(x * 0.05 + ruido(x * 0.018 + sal, y * 0.02) * 2.4 + sal, y * 0.075 - x * 0.02))
    tingir(s, tom.escuro, 0.6 * suave(0.05, 0.006, veio))
    tingir(s, SUJO, 0.45 * suave(PISO - 9, PISO, y))
  }
}

/** Quanto do fundo do octógono aparece: a vista é de frente, um pouco de cima. */
const ESCORCO = 0.13

/**
 * Uma fiada do octógono: a face de frente, as duas de viés (a acesa à esquerda, a da sombra à direita), que sobem para
 * trás, e o tampo, um octógono achatado que só aparece onde nada o cobre.
 */
function fiada(pr: Prancheta, tons: Tons, [y0, y1, f, w]: readonly [number, number, number, number], sal: number, comTampo: boolean): void {
  const sobe = (w - f) * ESCORCO
  if (comTampo) {
    const fundo = 2 * f * ESCORCO
    const tampo = poligono([[-f, y0 + 0.8], [f, y0 + 0.8], [w, y0 - sobe + 0.8], [w, y0 - sobe - fundo], [f, y0 - 2 * sobe - fundo], [-f, y0 - 2 * sobe - fundo], [-w, y0 - sobe - fundo], [-w, y0 - sobe + 0.8]])
    por(pr, tampo, pintarMarmore(tons.tampo, sal + 7), { contorno: 0.24 })
  }
  const faces: readonly (readonly [Forma, TomDaPedra])[] = [
    [poligono([[-w, y0 - sobe], [-f, y0], [-f, y1], [-w, y1 - sobe]]), tons.luz],
    [poligono([[f, y0], [w, y0 - sobe], [w, y1 - sobe], [f, y1]]), tons.sombra],
    [caixa(-f, y0, f, y1, 0), tons.frente],
  ]
  for (const [n, [forma, tom]] of faces.entries()) {
    por(pr, forma, pintarMarmore(tom, sal + n), { bisel: 0.7, contorno: 0.3, projeta: { dist: 0.9, forca: 0.3 } })
  }
  // A quina de cima de cada face pega a luz: é ela que desenha o octógono.
  por(pr, poligono([[-w, y0 - sobe], [-f, y0], [f, y0], [w, y0 - sobe], [w, y0 - sobe + 1.1], [f, y0 + 1.1], [-f, y0 + 1.1], [-w, y0 - sobe + 1.1]]), (_x, _y, s) => tingir(s, tons.tampo.claro, 1), { contorno: 0, alfa: 0.55 })
}

/** A marca de rumo em onda, cavada na face: a beira de baixo pega luz, o fundo é escuro. `aperta` = o escorço da face; `inclina` = quanto a face sobe por px. */
function onda(pr: Prancheta, cx: number, cy: number, aperta: number, inclina: number, tons: Tons, sal: number): void {
  const pontos: Ponto[] = []
  for (let i = 0; i <= 12; i += 1) {
    const f = i / 12 - 0.5
    pontos.push([cx + f * 12 * aperta, cy + 1.6 * Math.sin(f * 2 * Math.PI * 1.25 + sal) - f * 0.8 + f * 12 * aperta * inclina])
  }
  const sulco = cadeia(pontos, 0.72)
  por(pr, { b: [sulco.b[0], sulco.b[1], sulco.b[2] + 1, sulco.b[3] + 1], d: (x, y) => sulco.d(x - 0.7, y - 0.7) }, (_x, _y, s) => tingir(s, tons.tampo.claro, 1), { contorno: 0, alfa: 0.45 })
  por(pr, sulco, (_x, _y, s) => tingir(s, ESCURO_DO_MARMORE, 1), { contorno: 0, alfa: 0.78 })
}

/** O pedestal: a base larga, o fuste mais estreito e o capitel; uma onda de rumo em cada face que se vê do fuste. */
function pedestal(pr: Prancheta, tons: Tons): void {
  const [capitel, fuste, base] = FIADAS
  fiada(pr, tons, base, 37, true)
  fiada(pr, tons, fuste, 34, false)
  fiada(pr, tons, capitel, 31, true)
  const [y0, y1, f, w] = fuste
  const sobe = (w - f) * ESCORCO
  const yc = (y0 + y1) / 2
  const inclina = sobe / (w - f)
  onda(pr, (-w - f) / 2, yc - sobe / 2, 0.62, inclina, tons, 0.4)
  onda(pr, 0, yc, 1, 0, tons, 1.3)
  onda(pr, (w + f) / 2, yc - sobe / 2, 0.62, -inclina, tons, 2.2)
}

/**
 * O vidro aceso por dentro: o fundo violeta, a beira grossa e a lua do outro lado, e a luz pintada que sai da ilha,
 * um halo em domo com a beira definida (não um borrão no meio da bola). Apagado, o vidro fosco de sempre.
 */
function mioloComHalo(pr: Prancheta, estado: EstadoDoVidro, halo: Halo = HALO, deCima = false): void {
  if (estado !== 'aceso') {
    miolo(pr, ESFERA, estado, 3)
    return
  }
  const e = ESFERA
  por(pr, elipse(e.cx, e.cy, e.r, e.r), (x, y, s) => {
    const [u, v] = [(x - e.cx) / e.r, (y - e.cy) / e.r]
    const d = Math.sqrt(u * u + v * v)
    tingir(s, VIDRO_DE_DENTRO, 1)
    tingir(s, BEIRA_DO_VIDRO, suave(0.74, 1.01, d))
    const lado = Math.max(0, (u * 0.62 + v * 0.78) / Math.max(d, 1e-3))
    tingir(s, LUA_DO_VIDRO, 0.8 * lado * lado * suave(0.4, 0.7, d) * suave(0.98, 0.8, d))
    // O halo: um domo que nasce da ilha, claro junto da pedra e mais ralo no alto, com a beira firme.
    const [hx, hy] = [(x - halo.x) / halo.rx, (y - halo.y) / halo.ry]
    const dh = Math.sqrt(hx * hx + hy * hy) + ruido(x * 0.05 + 3, y * 0.05) * 0.03
    const dentro = suave(1, 0.95, dh)
    // De frente a luz é mais forte junto da pedra, embaixo; de cima, no meio, em cima da ilha.
    const junto = deCima ? suave(1, 0.15, dh) : suave(0.2, 1.05, (y - halo.y + halo.ry) / halo.ry)
    const forte = 0.42 + 0.4 * junto - 0.18 * suave(0.55, 0.95, dh)
    tingir(s, HALO_DA_ILHA, dentro * forte)
    tingir(s, HALO_DA_ILHA, 0.3 * suave(1.12, 1, dh) * (1 - dentro))
    s[4] = 0.5 * dentro * forte
  }, { contorno: 0.32, ...(deCima ? { projeta: SOMBRA_DA_ESFERA_NO_TAMPO } : {}) })
}

/** O copo de latão em que a esfera assenta: o corpo afunilado e a boca, com a sombra da esfera dentro. */
function copo(pr: Prancheta, tons: Tons): void {
  const corpo = poligono([[-COPO.meiaBoca, COPO.boca], [COPO.meiaBoca, COPO.boca], [COPO.meiaPe, COPO.pe], [-COPO.meiaPe, COPO.pe]])
  por(pr, corpo, (x, y, s, p) => {
    const q = x / COPO.meiaBoca
    porTom(s, tons.latao, 0.36 - 0.3 * q + 0.1 * Math.cos(q * 3) - 0.18 * suave(COPO.boca, COPO.pe, y) + batida(x * 2, y * 2, p) * 0.6)
    sujar(s, AZINHAVRE, 0.45 * suave(0.0, 0.3, ruido(x * 0.1, y * 0.14 + 3)))
  }, { bisel: 0.8, contorno: 0.32, projeta: { dist: 1.4, forca: 0.34 } })
  por(pr, elipse(0, COPO.boca, COPO.meiaBoca + 1.5, 3), (x, _y, s, p) => porTom(s, tons.latao, 0.62 - 0.3 * (x / COPO.meiaBoca) + batida(x * 2, 0, p) * 0.5), { contorno: 0.32, projeta: { dist: 0.8, forca: 0.3 } })
  for (const x of [-26, 0, 26]) rebite(pr, x * 0.82, COPO.boca + 7.5, 1.5, tons.latao)
}

/** A ilhazinha de pedra no fundo do vidro: dois morros desiguais, a luz em cima, à esquerda. */
function ilha(pr: Prancheta): void {
  const contorno: Ponto[] = [[-27, 47], [-22, 38], [-15, 33], [-11, 27], [-6, 26], [-2, 31], [4, 32], [9, 29], [13, 33], [19, 39], [24, 47]]
  por(pr, poligono(contorno), (x, y, s) => {
    const m = mancha(x * 2, y * 2, 5) * 0.5 + ((x + 3) * LUZ_X + (y - 30) * LUZ_Y) * -0.035
    pintarPedra(s, ILHA, m)
    tingir(s, ILHA.escuro, 0.6 * suave(36, 46, y))
    // As fendas da pedra, poucas e tortas.
    tingir(s, ILHA.escuro, 0.7 * suave(0.04, 0.0, Math.abs(ruido(x * 0.2, y * 0.06 + 2))))
  }, { contorno: 0.34, alfa: 0.9, bisel: 0.8 })
}

// ---------- a peça ----------

export interface EstadoDaBussola {
  readonly vidro: EstadoDoVidro
  /** A agulha parada (graus da ponta vermelha, quanto encurta, transparência) ou nada (a que gira vem por cima). */
  readonly agulha: { readonly angulo: number; readonly encurta: number; readonly alfa: number; readonly deCima?: { readonly angulo: number; readonly encurta: number } } | null
  readonly aroNoChao: boolean
}

/** A agulha da que gira, em repouso: a ponta vermelha para cima, à direita. */
const ANGULO_EM_REPOUSO = -38

const GIRANDO_PARADA: EstadoDaBussola = { vidro: 'aceso', agulha: null, aroNoChao: false }
/** APONTANDO: de frente, a ponta vermelha desce 26 graus fora do prumo (inclinada para a frente); de cima, aponta o sul, encurtada pela inclinação. */
export const APONTANDO: EstadoDaBussola = { vidro: 'aceso', agulha: { angulo: 116, encurta: 0.84, alfa: 1, deCima: { angulo: 90, encurta: 0.9 } }, aroNoChao: false }
export const APAGADA: EstadoDaBussola = { vidro: 'fosco', agulha: { angulo: 152, encurta: 0.95, alfa: 0.42 }, aroNoChao: true }

function prancheta(c: Parameters<MontarMovel>[0], cena: Parameters<MontarMovel>[1]): Prancheta {
  return { c, cena, k: Math.min(c.w, c.h) / LADO }
}

function tonsDe2(c: Parameters<MontarMovel>[0]): Tons {
  const padrao = materialDaPeca('marmore').rgb
  const pedra = c.m.pedestal
  return {
    latao: tonsDe(c.m.esfera.rgb),
    luz: tomNoMaterial(MARMORE_NA_LUZ, pedra, padrao),
    frente: tomNoMaterial(MARMORE_DE_FRENTE, pedra, padrao),
    sombra: tomNoMaterial(MARMORE_NA_SOMBRA, pedra, padrao),
    tampo: tomNoMaterial(MARMORE_DO_TAMPO, pedra, padrao),
  }
}

/**
 * O aro solto, deitado no chão em volta do pé do pedestal. A metade da frente passa por cima da pedra e a de trás
 * some atrás dela. As duas metades se cruzam um pouco no eixo, para a união não deixar costura nas pontas.
 * Fica inteiro dentro da pegada: a beira da frente, com a sombra, para antes da última linha.
 */
function aroCaido(pr: Prancheta, tons: Tons): void {
  const [cx, cy, a] = [8, 73.5, -3 * GRAU]
  const ry = 6.4
  const t = Math.tan(a)
  const pe = FIADAS.map(([y0, y1, , w]) => caixa(-w, y0, w, y1, 0)).reduce((x, y) => uniao(x, y))
  const lado = (sinal: 1 | -1): Forma =>
    poligono([[cx - 70, cy - 70 * t - 3 * sinal], [cx + 70, cy + 70 * t - 3 * sinal], [cx + 70, cy + 30 * sinal], [cx - 70, cy + 30 * sinal]])
  const faixa = menos(elipseGirada(cx, cy, RAIO_DO_ARO + MEIO_ARO, ry + MEIO_ARO, a), elipseGirada(cx, cy, RAIO_DO_ARO - MEIO_ARO, ry - MEIO_ARO, a))
  const visivel = uniao(dentroDe(faixa, lado(1)), menos(dentroDe(faixa, lado(-1)), pe))
  // A sombra é de aro, não de prato: só a faixa escurece o chão e o miolo fica limpo.
  const [sx, sy, sry] = [cx + 1, cy + 1.6, ry - 0.6]
  const sombra = menos(elipseGirada(sx, sy, RAIO_DO_ARO + MEIO_ARO + 0.8, sry + MEIO_ARO, a), elipseGirada(sx, sy, RAIO_DO_ARO - MEIO_ARO - 0.8, sry - MEIO_ARO, a))
  pr.cena.sombras.push(contato(naEscala(sombra, pr.k), 0.3))
  por(pr, visivel, (x, y, s, p) => {
    const embaixo = y - cy - (x - cx) * t
    porTom(s, tons.latao, (embaixo > 0 ? 0.5 : 0.3) + 0.2 * Math.cos(((x - cx) / RAIO_DO_ARO) * 1.6) + batida(x * 2, y * 2, p) * 0.6)
    sujar(s, AZINHAVRE, 0.4 * suave(0, 0.3, ruido(x * 0.1, y * 0.2)))
  }, { contorno: 0.34, projeta: { dist: 1, forca: 0.34 } })
}

function bussolaNo(estado: EstadoDaBussola): MontarMovel {
  return (c, cena) => (c.vista === 'tres-quartos' ? bussolaDeFrente : bussolaDeCima)(c, cena, estado)
}

/** A 3/4: a bússola de frente, um pouco de cima. */
function bussolaDeFrente(c: Parameters<MontarMovel>[0], cena: Parameters<MontarMovel>[1], estado: EstadoDaBussola): void {
  const pr = prancheta(c, cena)
  const tons = tonsDe2(c)
  const disco = elipse(ESFERA.cx, ESFERA.cy, ESFERA.r, ESFERA.r)
  cena.corDoPiso = pisoDaCor(corNoMaterial(ESCURO_DO_MARMORE, c.m.pedestal, materialDaPeca('marmore').rgb))
  cena.sombras.push(contato(naEscala(caixa(-50, PISO - 3, 50, PISO + 1.5, 2), pr.k), 0.34))
  pedestal(pr, tons)
  const aros = AROS.filter((_, i) => !(estado.aroNoChao && i === ARO_QUE_CAI))
  for (const aro of aros) por(pr, metadeDoAro(aro, -1), pintarAro(aro, tons.latao, true), { contorno: 0.32 })
  mioloComHalo(pr, estado.vidro)
  for (const aro of aros) por(pr, dentroDe(metadeDoAro(aro, -1), disco), pintarAro(aro, tons.latao, true), { contorno: 0, alfa: estado.vidro === 'fosco' ? 0.12 : 0.26 })
  ilha(pr)
  if (estado.agulha !== null) {
    agulha(pr, { cx: ESFERA.cx, cy: ESFERA.cy, ...AGULHA, angulo: estado.agulha.angulo, encurta: estado.agulha.encurta, alfa: estado.agulha.alfa, pino: tons.latao })
  }
  pele(pr, ESFERA, estado.vidro, REFLEXO_DA_GRANDE)
  for (const aro of aros) por(pr, metadeDoAro(aro, 1), pintarAro(aro, tons.latao, false), { contorno: 0.34, projeta: { dist: 1.3, forca: 0.36, suave: 1 } })
  if (!estado.aroNoChao) for (const [x, y] of cruzamentos()) rebite(pr, x, y, 2.6, tons.latao)
  copo(pr, tons)
  if (estado.aroNoChao) aroCaido(pr, tons)
}

// ---------- a vista de cima (15/12/2026) ----------

/**
 * O octógono do pedestal visto do alto: o apótema (do meio à face) da base e o do capitel. De cima a base passa da
 * esfera, para as 8 ondas de rumo aparecerem em volta dela, uma em cada face, no tampo da base.
 */
const APOTEMA_DA_BASE = 74
const APOTEMA_DO_CAPITEL = 64.5
const RAIO_DAS_ONDAS = 69.2
/**
 * Os dois meridianos vistos do alto (o equador é o círculo de fora). Tombam o bastante para a metade de cima de cada
 * um passar por fora do círculo da agulha (meia agulha = 44,8): a agulha que gira por cima nunca cobre um aro de cima.
 */
const MERIDIANOS_DE_CIMA: readonly Aro[] = [{ eixo: 32, tomba: 35 }, { eixo: -46, tomba: -35 }]
const EQUADOR: Aro = { eixo: 0, tomba: 0 }
/** O meridiano que cai no chão na versão apagada. */
const MERIDIANO_QUE_CAI = 1
/** A altura (px) do tampo do pedestal e a do alto da esfera, para as sombras no chão, e onde o aro caído fica. */
const ALTO_DO_PEDESTAL = 34
const ALTO_DA_ESFERA = 92
const ARO_CAIDO_DE_CIMA = { x: 16, y: 20 } as const
/** A sombra que a esfera faz no tampo do pedestal, para baixo à direita. */
const SOMBRA_DA_ESFERA_NO_TAMPO = { dist: 7, forca: 0.36, suave: 3 } as const

function octogono(apotema: number): Forma {
  const R = apotema / Math.cos(Math.PI / 8)
  const pontos: Ponto[] = []
  for (let i = 0; i < 8; i += 1) {
    const t = Math.PI / 8 + (i * Math.PI) / 4
    pontos.push([Math.cos(t) * R, Math.sin(t) * R])
  }
  return poligono(pontos)
}

/** A onda de rumo cavada no tampo da base, ao longo da face que olha para `angulo` (radianos). */
function ondaDeCima(pr: Prancheta, angulo: number, tons: Tons, sal: number): void {
  const [nx, ny] = [Math.cos(angulo), Math.sin(angulo)]
  const pontos: Ponto[] = []
  for (let i = 0; i <= 14; i += 1) {
    const f = i / 14 - 0.5
    const fora = RAIO_DAS_ONDAS + 1.5 * Math.sin(f * 2 * Math.PI * 1.25 + sal)
    pontos.push([nx * fora - ny * f * 19, ny * fora + nx * f * 19])
  }
  const sulco = cadeia(pontos, 0.72)
  // A parede do sulco que olha para a luz (embaixo, à direita) acende; o fundo é escuro.
  por(pr, { b: [sulco.b[0], sulco.b[1], sulco.b[2] + 1, sulco.b[3] + 1], d: (x, y) => sulco.d(x - 0.7, y - 0.7) }, (_x, _y, s) => tingir(s, tons.tampo.claro, 1), { contorno: 0, alfa: 0.45 })
  por(pr, sulco, (_x, _y, s) => tingir(s, ESCURO_DO_MARMORE, 1), { contorno: 0, alfa: 0.78 })
}

/** O pedestal visto do alto: a base, com as 8 ondas, e o capitel por cima, um degrau mais claro. */
function pedestalDeCima(pr: Prancheta, tons: Tons): void {
  por(pr, octogono(APOTEMA_DA_BASE), pintarMarmore(tons.tampo, 37), { bisel: 1.6, contorno: 0.3 })
  for (let i = 0; i < 8; i += 1) ondaDeCima(pr, (i * Math.PI) / 4, tons, 0.4 + i * 0.9)
  por(pr, octogono(APOTEMA_DO_CAPITEL), pintarMarmore(tons.luz, 31), { bisel: 1.2, contorno: 0.3, projeta: { dist: 2.2, forca: 0.32, suave: 1 } })
}

/** A ilhazinha no fundo do vidro, vista do alto: dois morros, cada um aceso do lado da luz. */
function ilhaDeCima(pr: Prancheta): void {
  const contorno: Ponto[] = [[-23, 4], [-20, -6], [-12, -13], [-2, -11], [6, -15], [16, -11], [21, -2], [18, 8], [9, 14], [-3, 11], [-14, 13]]
  const morros: readonly Ponto[] = [[-9, -2], [9, -4]]
  por(pr, poligono(contorno), (x, y, s) => {
    let m = mancha(x * 2, y * 2, 5) * 0.35 - 0.25
    for (const [mx, my] of morros) {
      const perto = suave(13, 3, Math.hypot(x - mx, y - my))
      m += perto * (0.35 + (0.5 * ((x - mx) * LUZ_X + (y - my) * LUZ_Y)) / 9)
    }
    pintarPedra(s, ILHA, m)
    tingir(s, ILHA.escuro, 0.7 * suave(0.04, 0.0, Math.abs(ruido(x * 0.2, y * 0.06 + 2))))
  }, { contorno: 0.34, alfa: 0.85, bisel: 0.8 })
}

/** Onde as metades de cima dos dois meridianos se cruzam (o rebite). */
function cruzamentosDeCima(a: Aro, b: Aro): Ponto[] {
  const ea = eixosDo(a)
  const eb = eixosDo(b)
  const fora = (p: Ponto): number => {
    const pu = (p[0] * eb.u[0] + p[1] * eb.u[1]) / RAIO_DO_ARO
    const pv = (p[0] * eb.v[0] + p[1] * eb.v[1]) / (RAIO_DO_ARO * eb.cosT)
    return pu * pu + pv * pv - 1
  }
  const ponto = (t: number): Ponto => {
    const [cu, sv] = [Math.cos(t) * RAIO_DO_ARO, Math.sin(t) * RAIO_DO_ARO * ea.cosT]
    return [ea.u[0] * cu + ea.v[0] * sv, ea.u[1] * cu + ea.v[1] * sv]
  }
  const achados: Ponto[] = []
  const PASSOS = 720
  for (let i = 0; i < PASSOS; i += 1) {
    const [t0, t1] = [(i / PASSOS) * 2 * Math.PI, ((i + 1) / PASSOS) * 2 * Math.PI]
    if (Math.sign(fora(ponto(t0))) === Math.sign(fora(ponto(t1)))) continue
    const p = ponto((t0 + t1) / 2)
    const deCimaEmA = Math.sin((t0 + t1) / 2) * ea.frente > 0
    const deCimaEmB = (p[0] * eb.v[0] + p[1] * eb.v[1]) * eb.frente > 0
    if (deCimaEmA && deCimaEmB) achados.push([ESFERA.cx + p[0], ESFERA.cy + p[1]])
  }
  return achados
}

/** O aro solto, deitado no chão: entra por baixo do pedestal e aparece na beira de baixo, à direita. */
function aroCaidoDeCima(pr: Prancheta, tons: Tons): void {
  const { x: cx, y: cy } = ARO_CAIDO_DE_CIMA
  const [fora, dentro] = [RAIO_DO_ARO + MEIO_ARO, RAIO_DO_ARO - MEIO_ARO]
  const base = octogono(APOTEMA_DA_BASE)
  pr.cena.sombras.push(contato(naEscala(menos(anel(cx + 1, cy + 1.2, fora + 0.8, fora + 0.8, dentro - 0.8, dentro - 0.8), base), pr.k), 0.3))
  por(pr, menos(anel(cx, cy, fora, fora, dentro, dentro), base), (x, y, s, p) => {
    const r = Math.hypot(x - cx, y - cy) || 1
    porTom(s, tons.latao, 0.42 + (0.22 * ((x - cx) * LUZ_X + (y - cy) * LUZ_Y)) / r + batida(x * 2, y * 2, p) * 0.6)
    sujar(s, AZINHAVRE, 0.4 * suave(0, 0.3, ruido(x * 0.1, y * 0.2)))
  }, { contorno: 0.34, projeta: { dist: 1, forca: 0.34 } })
}

/** A vista de cima: o pedestal, a esfera com o equador e os dois meridianos, a ilha e a agulha vistas do alto. */
function bussolaDeCima(c: Parameters<MontarMovel>[0], cena: Parameters<MontarMovel>[1], estado: EstadoDaBussola): void {
  const pr = prancheta(c, cena)
  const tons = tonsDe2(c)
  const disco = elipse(ESFERA.cx, ESFERA.cy, ESFERA.r, ESFERA.r)
  cena.corDoPiso = pisoDaCor(corNoMaterial(ESCURO_DO_MARMORE, c.m.pedestal, materialDaPeca('marmore').rgb))
  // No chão: o pé do pedestal, a coluna arrastada até o tampo e a esfera, solta no alto, para baixo à direita.
  cena.sombras.push(contato(naEscala(octogono(APOTEMA_DA_BASE + 1), pr.k), 0.34))
  cena.sombras.push({ forma: naEscala(octogono(APOTEMA_DA_BASE), pr.k), z: ALTO_DO_PEDESTAL * pr.k })
  cena.sombras.push({ forma: naEscala(elipse(0, 0, 58, 58), pr.k), z: ALTO_DA_ESFERA * pr.k, solta: true })
  if (estado.aroNoChao) aroCaidoDeCima(pr, tons)
  pedestalDeCima(pr, tons)
  const meridianos = MERIDIANOS_DE_CIMA.filter((_, i) => !(estado.aroNoChao && i === MERIDIANO_QUE_CAI))
  for (const aro of meridianos) por(pr, metadeDoAro(aro, -1), pintarAro(aro, tons.latao, true), { contorno: 0.32 })
  mioloComHalo(pr, estado.vidro, HALO_DE_CIMA, true)
  for (const aro of meridianos) por(pr, dentroDe(metadeDoAro(aro, -1), disco), pintarAro(aro, tons.latao, true), { contorno: 0, alfa: estado.vidro === 'fosco' ? 0.12 : 0.26 })
  ilhaDeCima(pr)
  if (estado.agulha !== null) {
    const { angulo, encurta } = estado.agulha.deCima ?? estado.agulha
    agulha(pr, { cx: ESFERA.cx, cy: ESFERA.cy, ...AGULHA, angulo, encurta, alfa: estado.agulha.alfa, pino: tons.latao })
  }
  pele(pr, ESFERA, estado.vidro, REFLEXO_DA_GRANDE)
  por(pr, faixaDoAro(EQUADOR), pintarAro(EQUADOR, tons.latao, false), { contorno: 0.34, projeta: { dist: 1.6, forca: 0.36, suave: 1 } })
  for (const aro of meridianos) por(pr, metadeDoAro(aro, 1), pintarAro(aro, tons.latao, false), { contorno: 0.34, projeta: { dist: 1.3, forca: 0.36, suave: 1 } })
  if (meridianos.length === 2) for (const [x, y] of cruzamentosDeCima(meridianos[0], meridianos[1])) rebite(pr, x, y, 2.6, tons.latao)
}

/** GIRANDO, a parte parada: tudo menos a agulha. */
export const montarBussolaDePedestal: MontarMovel = bussolaNo(GIRANDO_PARADA)

/** A agulha sozinha, em repouso (a peça que gira), com o pino. */
export const montarBussolaDePedestalQueMexe: MontarMovel = (c, cena) => {
  agulha(prancheta(c, cena), { cx: ESFERA.cx, cy: ESFERA.cy, ...AGULHA, angulo: ANGULO_EM_REPOUSO, pino: tonsDe(c.m.esfera.rgb) })
}

/** GIRANDO, inteira numa imagem só (a de `MONTADORES` e a de "menos movimento"). */
export const montarBussolaDePedestalInteira: MontarMovel = (c, cena) => {
  montarBussolaDePedestal(c, cena)
  montarBussolaDePedestalQueMexe(c, cena)
}

export const montarBussolaDePedestalApontando: MontarMovel = bussolaNo(APONTANDO)
export const montarBussolaDePedestalApagada: MontarMovel = bussolaNo(APAGADA)

/** A agulha dá uma volta a cada 7 s, procurando o rumo, em volta do meio da esfera (o meio da pegada). */
export const ANIMACAO_DA_BUSSOLA_DE_PEDESTAL: AnimacaoDoMovel = { animador: 'girar', pivo: { x: 0.5, y: 0.5 }, periodoMs: 7000 }

export const PECAS_QUE_GIRAM_DA_BUSSOLA_DE_PEDESTAL: readonly { readonly montar: MontarMovel; readonly animacao: AnimacaoDoMovel }[] = [
  { montar: montarBussolaDePedestalQueMexe, animacao: ANIMACAO_DA_BUSSOLA_DE_PEDESTAL },
]
