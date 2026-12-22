/**
 * CAVALETE DE MADEIRA DE PÉS CRUZADOS (22/12/2026, item 16 do goal, família "Madeira de obra"): o do carpinteiro e o da
 * barreira, visto de cima. Uma barra roliça deitada no encontro de dois pés em X, com a corda enrolada na junta, um pino de
 * ferro redondo no meio dela e a espiral do corte nas duas pontas da barra.
 *
 * A 25% de zoom sobra um traço claro com um X em cada ponta, e a sombra fina e paralela dele. Os cavaletes de hoje vêm com
 * couro, com ferros de prisioneiro ou com estacas pontudas; este é só madeira e corda, e por isso serve de barreira, de
 * apoio de tábua, de sela e de barril.
 *
 * Em cada pé, a metade de fora desce ao chão (escura, com a sombra presa nela) e a de dentro sobe (clara, com o corte à
 * vista): é o que faz o X ter altura em vez de ser riscado no piso.
 *
 * Corre no lado maior da pegada. Esticado, só a barra cresce: os pés ficam do mesmo tamanho, junto das pontas. Materiais:
 * `madeira` e `ferragens` (o pino). Lê `c.giro` (a luz) e `c.variante` (o jeito que sai do id). As outras versões estão em
 * `versoes/cavaleteDeMadeiraVersoes.ts`.
 */
import { hash, misturar, passoSuave, type Rgb } from '../../ruido'
import { capsula, elipse, elipseGirada, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type Projecao } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { aoComprido, pauRolico, porCor, porRolico, type TonsDaCerca } from './apoioDasCercas'
import { liso } from './apoioDosLivrosEPapeis'
import { doJeito } from './apoioDoCais'
import { CORTE, ESCURO_DA_PONTE, madeirasDaPonte, ponteDaPegada, porPrancha, vezes, type MadeirasDaPonte, type Ponta, type Ponte } from './apoioDasPontes'
import { comTeto, porCordao } from './apoioDaMadeiraDeObra'

// ---------- as medidas (px do protótipo, na pegada de fábrica: 1,8 x 0,6 casa) ----------

/** A altura do alto da barra, em casas. */
export const ALTURA_DO_CAVALETE = 0.5
const MEIA_DE_FABRICA = 16.8
/** O raio da barra. */
export const RAIO_DA_BARRA = 5.2
/** O pé em X: quanto ele abre ao comprido e de través, do encontro à ponta, e a meia largura do pau. */
export const PE = { abre: 10.6, alcanca: 13.5, meia: 3.3 } as const
/** Do encontro do pé à ponta da barra. */
export const PASSA_DO_PE = 15.5
/** A altura da ponta de cima dos pés, e quanto aparece do corte dela (px). */
const NO_ALTO = 27
const CORTE_DO_PE = 2.9
/** Quanto um pau clareia do chão ao alto, e onde ele tem a cor de fábrica: mais escuro no pé, o X sumia na terra. */
const CLAREIA = 0.38
const COR_DE_FABRICA = 0.56

export interface Oficina {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly P: Ponte
  readonly mad: MadeirasDaPonte
  readonly tons: TonsDaCerca
  readonly k: number
  readonly sem: number
}

/** O canal mais claro de um pau lavrado e do alto da barra, antes da luz. */
export const TETO_DO_PAU = 188
const TETO_DA_BARRA = 212

/** Os tons da barra roliça, da sombra à luz: a madeira nova, com o alto puxado para o creme do corte. */
function tonsDaBarra(mad: MadeirasDaPonte): TonsDaCerca {
  const escada = [
    vezes(misturar(mad.gasta, mad.novaEscura, 0.4), 0.8),
    misturar(mad.novaEscura, mad.nova, 0.12),
    misturar(mad.novaEscura, mad.nova, 0.72),
    misturar(mad.nova, CORTE, 0.22),
    misturar(mad.nova, CORTE, 0.5),
  ].map((cor) => comTeto(cor, TETO_DA_BARRA))
  const topo = comTeto(misturar(mad.nova, CORTE, 0.8), TETO_DA_BARRA)
  return { escada, casca: escada.slice(0, 4), topo, anel: misturar(mad.novaEscura, mad.nova, 0.4), racha: vezes(mad.gasta, 0.66) }
}

export function abrirOficina(c: ContextoDoMovel, cena: Cena, sem: number): Oficina {
  cena.corDoPiso = ESCURO_DA_PONTE
  const mad = madeirasDaPonte(c.m.madeira)
  return { c, cena, P: ponteDaPegada(c, cena), mad, tons: tonsDaBarra(mad), k: Math.max(0.6, Math.min(1, c.hh / MEIA_DE_FABRICA)), sem: doJeito(c, sem) }
}

// ---------- os paus ----------

/** Um pau lavrado de `pe` (no chão) a `alto`: escuro embaixo, claro em cima, e a sombra dele no chão, que se afasta com a altura. */
export interface Pau {
  readonly pe: Ponto
  readonly alto: Ponto
  readonly meia: number
  /** A altura de cada ponta (px). */
  readonly z: Ponto
  readonly sem: number
  readonly pontas?: readonly [Ponta, Ponta]
  readonly tom?: number
  /** O corte claro à vista na ponta de cima. */
  readonly corte?: boolean
  readonly projeta?: Projecao
}

const PEDACOS_DA_SOMBRA = 4

export function porPau(o: Oficina, { pe, alto, meia, z, sem, pontas = ['serrada', 'serrada'], tom = 1, corte = false, projeta }: Pau): Forma {
  const { P, cena, mad, tons } = o
  const comprido = Math.hypot(alto[0] - pe[0], alto[1] - pe[1])
  const [ex, ey] = [(alto[0] - pe[0]) / comprido, (alto[1] - pe[1]) / comprido]
  const em = (t: number): Ponto => [pe[0] + (alto[0] - pe[0]) * t, pe[1] + (alto[1] - pe[1]) * t]
  for (let i = 0; i < PEDACOS_DA_SOMBRA; i += 1) {
    const [de, ate] = [em(i / PEDACOS_DA_SOMBRA), em((i + 1) / PEDACOS_DA_SOMBRA)]
    const alt = z[0] + ((z[1] - z[0]) * (i + 0.5)) / PEDACOS_DA_SOMBRA
    cena.sombras.push({ forma: capsula(de[0], de[1], ate[0], ate[1], meia * 0.86), z: alt, solta: true, suave: 1 + alt * 0.05, forca: 0.32 })
  }
  const sobe = Math.max(0, Math.min(1, (z[1] - z[0]) / NO_ALTO))
  const forma = porPrancha(P, {
    a: (pe[0] + alto[0]) / 2,
    b: (pe[1] + alto[1]) / 2,
    ang: Math.atan2(ey, ex),
    meio: comprido / 2,
    meia,
    cor: comTeto(vezes(misturar(mad.novaEscura, mad.nova, 0.62), tom), TETO_DO_PAU),
    sem: o.sem + sem,
    pontas,
    // Na ponta em lascas o filete claro do corte estourava em branco.
    corte: pontas.includes('lascada') ? 0.6 : 0.8,
    bisel: 1.5,
    roida: 0.5,
    veio: 0.8,
    noLugar: (a, b) => sobe * (((a - pe[0]) * ex + (b - pe[1]) * ey) / comprido - COR_DE_FABRICA) * CLAREIA,
    projeta,
  })
  if (corte) {
    const noCorte = (u: number, v: number): Ponto => [alto[0] - ex * u - ey * v, alto[1] - ey * u + ex * v]
    const face = meia - 0.2
    const quadrado = poligono([noCorte(0.1, -face), noCorte(CORTE_DO_PE, -face + 0.3), noCorte(CORTE_DO_PE * 0.9, face - 0.1), noCorte(0, face - 0.3)])
    P.por(quadrado, liso(vezes(tons.topo, 0.95)), { bisel: 0.6, contorno: 0.22 }, (a, b, s) => {
      s[3] += 0.22 * ruido(a * 0.5 + sem, b * 0.5)
    })
  }
  return forma
}

/** Um pé em X com o encontro em (a, b): `fora` = para que lado da barra ele desce ao chão (-1 ou 1). */
export interface PeEmX {
  readonly a: number
  readonly b?: number
  readonly fora: number
  readonly abre?: number
  readonly alcanca?: number
  readonly sem: number
}

/** As pontas dos dois paus de um pé: do chão, de um lado, ao alto, do outro. */
function pausDoPe(o: Oficina, { a, b = 0, fora, abre = PE.abre, alcanca = PE.alcanca, sem }: PeEmX): readonly [Pau, Pau] {
  const treme = (i: number): number => (hash(i, o.sem + sem, 5701) - 0.5) * 1.8
  const alcance = alcanca * o.k
  const pau = (lado: number, i: number): Pau => ({
    pe: [a + fora * abre + treme(i), b + lado * alcance],
    alto: [a - fora * abre * 0.94 + treme(i + 2), b - lado * alcance * 0.97],
    meia: PE.meia * o.k,
    z: [0, NO_ALTO],
    sem: sem + i * 5,
    corte: true,
    projeta: { dist: 2, forca: 0.44, suave: 1.2 },
  })
  return [pau(-1, 0), pau(1, 1)]
}

export function porPeEmX(o: Oficina, q: PeEmX): void {
  for (const pau of pausDoPe(o, q)) {
    o.cena.sombras.push(contato(elipse(pau.pe[0], pau.pe[1], 3.1, 2.7), 0.36))
    porPau(o, pau)
  }
}

// ---------- a barra ----------

export interface Barra {
  readonly de: Ponto
  readonly ate: Ponto
  readonly r: number
  /** A altura do alto dela em cada ponta (px). */
  readonly z: Ponto
  readonly sem: number
  /** Px que aparecem do corte em cada ponta. */
  readonly corte?: readonly [number, number]
}

/** De uma volta da espiral à outra (px). */
const ENTRE_VOLTAS = 1.9

/** O corte da ponta da barra, visto de quina: a face clara, com a espiral de um fio só e uma racha curta. */
function porCorteEmEspiral(o: Oficina, [x0, y0]: Ponto, rumo: number, r: number, fundo: number, sem: number): void {
  const { P, tons } = o
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const forma = elipseGirada(x0, y0, fundo, r, rumo)
  const racha = hash(o.sem + sem, 1, 5711) * Math.PI * 2
  P.por(forma, liso(tons.topo), { bisel: 0.7, contorno: 0.22 }, (a, b, s) => {
    const [dx, dy] = [a - x0, b - y0]
    // Desfaz o achatado: a espiral é redonda na face de verdade.
    const u = ((dx * co + dy * si) * r) / fundo
    const v = dy * co - dx * si
    const longe = Math.hypot(u, v)
    const ang = Math.atan2(v, u)
    const volta = longe / ENTRE_VOLTAS - ang / (Math.PI * 2) + 0.4 * ruido(u * 0.3 + sem, v * 0.3)
    const doFio = Math.abs(volta - Math.round(volta)) * ENTRE_VOLTAS
    let cor: Rgb = misturar(tons.topo, tons.anel, 0.62 * passoSuave(0.62, 0.16, doFio) * passoSuave(r, r * 0.8, longe))
    if (longe < 0.9) cor = misturar(cor, tons.anel, 0.7)
    let da = ang - racha
    da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2
    if (longe > 1.4) cor = misturar(cor, tons.racha, 0.6 * passoSuave(0.55, 0.15, Math.abs(da) * longe))
    porCor(s, cor, 1)
  })
}

/** A barra roliça, no ar: a sombra fina e paralela, a madeira em faces e os dois cortes. */
export function porBarra(o: Oficina, { de, ate, r, z, sem, corte = [3.3, 3.3] }: Barra): void {
  const { c, cena, tons } = o
  const semente = (o.sem + sem) % 97
  const pedacos = z[0] === z[1] ? 1 : 5
  const em = (t: number): Ponto => [de[0] + (ate[0] - de[0]) * t, de[1] + (ate[1] - de[1]) * t]
  for (let i = 0; i < pedacos; i += 1) {
    const alt = z[0] + ((z[1] - z[0]) * (i + 0.5)) / pedacos
    cena.sombras.push({ forma: pauRolico({ de: em(i / pedacos), ate: em((i + 1) / pedacos), r: r * 0.94, sem: semente }), z: alt, solta: true, suave: 1.6, forca: 0.33 })
  }
  porRolico(c, cena, tons, { de, ate, r, sem: semente, descascado: true, projeta: { dist: 3.2, forca: 0.44, suave: 1.6 } })
  const rumo = Math.atan2(ate[1] - de[1], ate[0] - de[0])
  if (corte[0] > 0) porCorteEmEspiral(o, de, rumo + Math.PI, r * 0.97, corte[0], sem + 1)
  if (corte[1] > 0) porCorteEmEspiral(o, ate, rumo, r * 0.97, corte[1], sem + 2)
}

// ---------- a junta ----------

/** Onde passam as voltas da corda, do pino para os dois lados (px), e a grossura dela. */
const VOLTAS = [-5.7, -3.8, 3.8, 5.7]
export const RAIO_DA_CORDA = 1.05

export interface Junta {
  readonly x: Ponto
  /** Para onde corre a barra (rad). */
  readonly rumo: number
  readonly r: number
  readonly sem: number
  readonly voltas?: readonly number[]
  /** A ponta que sobrou do nó, no referencial da junta. */
  readonly sobra?: readonly Ponto[]
}

/** O pardo da ferrugem que tira o azul do ferro: ao lado da madeira laranja, o pino lia como pedra azul. */
const FERRUGEM_DO_PINO = [0x72, 0x5f, 0x4e] as const

/** O pino: a cabeça redonda de ferro fosco. */
function porPino(o: Oficina, [a, b]: Ponto, r: number): void {
  const cor = misturar(vezes(o.c.m.ferragens.rgb, 1.12), FERRUGEM_DO_PINO, 0.34)
  o.P.por(elipse(a, b, r, r), liso(cor), { bisel: r * 0.85, contorno: 0.34, metal: 0.04, projeta: { dist: 1, forca: 0.44, suave: 0.8 } })
}

/** A corda enrolada na junta, por cima da barra e em volta dos pés, com o pino no meio. */
export function porJunta(o: Oficina, { x: [x0, y0], rumo, r, sem, voltas = VOLTAS, sobra }: Junta): void {
  const { P } = o
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const em = (u: number, v: number): Ponto => [x0 + u * co - v * si, y0 + u * si + v * co]
  if (sobra !== undefined) porCordao(P, { pontos: sobra.map(([u, v]) => em(u, v)), r: RAIO_DA_CORDA * 0.94, sem: o.sem + sem + 7, tom: 0.95 })
  voltas.forEach((u, i) => {
    const pende = 0.3 + 0.7 * hash(i, o.sem + sem, 5721)
    const fora = r + 0.5
    const pontos = [em(u - pende, -fora), em(u - pende * 0.2, -r * 0.35), em(u + pende * 0.3, r * 0.4), em(u + pende, fora)]
    porCordao(P, { pontos, r: RAIO_DA_CORDA, sem: o.sem + sem + i, tom: 0.95 + 0.09 * hash(i, o.sem + sem, 5722) })
  })
  porPino(o, [x0, y0], 2.35)
}

/** Onde fica o encontro de cada pé, na pegada deitada. */
export const encontros = (c: Pick<ContextoDoMovel, 'hw'>): readonly [number, number] => {
  const x = Math.max(9, c.hw - 1.8 - PASSA_DO_PE)
  return [-x, x]
}

export const montarCavaleteDeMadeira: MontarMovel = aoComprido((c, cena) => {
  const o = abrirOficina(c, cena, 83)
  const [xa, xb] = encontros(c)
  const r = RAIO_DA_BARRA * o.k
  porPeEmX(o, { a: xa, fora: -1, sem: 10 })
  porPeEmX(o, { a: xb, fora: 1, sem: 30 })
  porBarra(o, { de: [xa - PASSA_DO_PE + 2.6, -0.3], ate: [xb + PASSA_DO_PE - 2.6, 0.3], r, z: [22, 22], sem: 50 })
  porJunta(o, { x: [xa, -0.2], rumo: 0, r, sem: 60 })
  porJunta(o, { x: [xb, 0.2], rumo: 0, r, sem: 70, sobra: [[-6.6, r], [-8, r + 3.6 * o.k], [-5.6, r + 7 * o.k]] })
})
