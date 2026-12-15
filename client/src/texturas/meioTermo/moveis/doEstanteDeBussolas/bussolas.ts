/**
 * AS BÚSSOLAS DA ESTANTE (`../estanteDeBussolas.ts`) e o que mais mora nos nichos: as nove bússolas, todas diferentes,
 * a etiqueta de papel, a corrente, os cacos de vidro e a marca no pó. Não é um objeto.
 *
 * Cada bússola é desenhada de frente, em px do desenho (56 por casa), a partir de `x` (o meio dela) e `chao` (a linha
 * em que ela pousa na tábua). TODAS as agulhas apontam a ponta vermelha para baixo na folha, que é a FRENTE da estante:
 * com cada estante virada para o meio da sala, as agulhas da sala inteira apontam para o mesmo lugar.
 */
import type { Rgb } from '../../../ruido'
import { batida, por, sujar, tingir as porTom, type EscalaDeTons, type Pintura, type Prancheta } from '../canhaoColossal'
import { estrela, LUZ_X, LUZ_Y, miolo, pele, REFLEXO_DA_GRANDE, REFLEXO_DA_PEQUENA, type Esfera } from '../doBussola/vidro'
import { agulhaQueAponta, DE_FERRO, DE_LATAO, type TomDaAgulha } from './agulha'
import { anel, barra, caixa, capsula, dentroDe, elipse, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { ruido } from '../motor'
import { suave, tingir } from '../pedraDeMuralha'

export interface TonsDaEstante {
  readonly latao: EscalaDeTons
  readonly madeira: EscalaDeTons
  /**
   * A largura da agulha no desenho da bússola (px antes de ela crescer): a estante a passa para cada uma dar 2 px na
   * mesa (segunda crítica, 15/12/2026: nas pequenas a agulha sumia). Sem ela, a fina de antes.
   */
  readonly agulha?: number
}

/** Para onde a ponta vermelha aponta, em graus da tela: para baixo, a frente da estante. */
export const PARA_A_FRENTE = 90

const AZINHAVRE: Rgb = [0x5c, 0x66, 0x62]
const SOMBRA: Rgb = [0x1e, 0x17, 0x1c]
/** O papel da etiqueta: creme apagado, para ler na beira escura da tábua sem acender. */
const PAPEL: Rgb = [0xc4, 0xb6, 0x94]
const PAPEL_GASTO: Rgb = [0x62, 0x52, 0x42]
const CACO: Rgb = [0xb2, 0xac, 0xb8]
const VELUDO: Rgb = [0x56, 0x28, 0x2e]
const VELUDO_NA_LUZ: Rgb = [0x8a, 0x50, 0x4e]
const AGUA: Rgb = [0x2a, 0x2e, 0x3c]
const AGUA_NA_LUZ: Rgb = [0x58, 0x5e, 0x70]
const CORTICA: Rgb = [0x74, 0x5c, 0x46]
const PO_DA_TABUA: Rgb = [0x86, 0x7e, 0x82]

// ---------- as tintas ----------

/** O latão em cúpula: o lado que olha para a luz acende, e o azinhavre junta em manchas. */
export function latao(tons: EscalaDeTons, cx: number, cy: number, r: number, base = 0.42): Pintura {
  return (x, y, s, p) => {
    porTom(s, tons, base + (0.36 * ((x - cx) * LUZ_X + (y - cy) * LUZ_Y)) / r + batida(x * 4, y * 4, p) * 0.4)
    sujar(s, AZINHAVRE, 0.34 * suave(0.1, 0.36, ruido(x * 0.8 + cx, y * 0.8 + cy)))
  }
}

/** O latão de uma haste ou de uma faixa em pé: a luz de través, o lado esquerdo aceso. */
export function lataoDeTraves(tons: EscalaDeTons, cx: number, meia: number, base = 0.38): Pintura {
  return (x, y, s, p) => {
    const t = (x - cx) / meia
    porTom(s, tons, base - 0.26 * t - 0.12 * t * t + batida(x * 4, y * 4, p) * 0.3)
  }
}

/** A nogueira de frente: o veio no rumo da tábua (deitada ou em pé) e a luz do alto, à esquerda, na estante toda. */
export function madeira(tons: EscalaDeTons, tom: number, deitada: boolean, sal: number): Pintura {
  return (x, y, s, p) => {
    const [a, b] = deitada ? [x, y] : [y, x]
    const veio = ruido(a * 0.05 + sal, b * 0.9 + sal * 1.7) * 0.07 + ruido(a * 0.2 + sal * 2.3, b * 2.6 + sal) * 0.03
    porTom(s, tons, tom + veio - x * 0.0006 - y * 0.0022 + batida(x * 2.5, y * 2.5, p) * 0.22)
  }
}

/** A madeira torneada de uma coluna em pé: a luz de través e o veio ao comprido. */
function torneado(tons: EscalaDeTons, cx: number, meia: number, sal: number): Pintura {
  return (x, y, s) => {
    const t = (x - cx) / meia
    porTom(s, tons, 0.3 - 0.2 * t - 0.1 * t * t + ruido(y * 0.4 + sal, t * 2 + sal) * 0.06)
  }
}

/** A sombra que a peça faz no fundo do nicho, caída para baixo, à direita. */
export function sombraNoFundo(pr: Prancheta, forma: Forma, dx: number, dy: number, forca: number, borrao = 0.6): void {
  const [x0, y0, x1, y1] = forma.b
  const f: Forma = { b: [x0 + dx - borrao, y0 + dy - borrao, x1 + dx + borrao, y1 + dy + borrao], d: (x, y) => forma.d(x - dx, y - dy) }
  por(pr, f, (_x, _y, s) => tingir(s, SOMBRA, 1), { contorno: 0, alfa: forca, suave: borrao })
}

/**
 * Até onde a ponta da agulha chega no vidro de `e`: o meio comprimento da agulha de antes, que com a largura da mesa ia
 * até a beira livre do vidro. A ponta vermelha ficou desse tamanho; a cauda é que encurtou (terceira crítica).
 */
function alcanceNoVidro(e: Esfera, t: TonsDaEstante): number {
  return ((e.r * (t.agulha === undefined ? 1.5 : 1.78)) / 2) * 0.92
}

/** A bola de vidro escuro com a agulha para a frente e o reflexo. */
function vidro(pr: Prancheta, e: Esfera, t: TonsDaEstante, sal: number, grande = false): void {
  miolo(pr, e, 'escuro', sal)
  // Com a agulha larga ela vai até a beira livre do vidro, para ler comprida e em pé, e não como um losango.
  agulhaQueAponta(pr, { cx: e.cx, cy: e.cy, alcance: alcanceNoVidro(e, t), largura: t.agulha ?? Math.max(0.42, e.r * 0.28), angulo: PARA_A_FRENTE, pino: t.latao })
  pele(pr, e, 'escuro', grande ? REFLEXO_DA_GRANDE : REFLEXO_DA_PEQUENA)
}

/** Um retângulo girado de `ang` radianos em volta de (cx, cy). */
export function retangulo(cx: number, cy: number, meiaL: number, meiaA: number, ang: number): Forma {
  const [c, s] = [Math.cos(ang), Math.sin(ang)]
  const canto = (u: number, v: number): Ponto => [cx + u * c - v * s, cy + u * s + v * c]
  return poligono([canto(-meiaL, -meiaA), canto(meiaL, -meiaA), canto(meiaL, meiaA), canto(-meiaL, meiaA)])
}

// ---------- as nove bússolas ----------

/** ESFERA SIMPLES: a bola de vidro num pé torneado de latão, com o copo que a segura por baixo. */
export function esferaSimples(pr: Prancheta, x: number, chao: number, t: TonsDaEstante): void {
  const e: Esfera = { cx: x, cy: chao - 6.0, r: 3.1 }
  const pe = uniao(elipse(x, chao - 0.6, 2.7, 0.7), caixa(x - 2.7, chao - 0.6, x + 2.7, chao - 0.05, 0.25))
  const haste = uniao(caixa(x - 0.6, chao - 3.0, x + 0.6, chao - 0.6, 0.2), elipse(x, chao - 1.75, 1.05, 0.55))
  sombraNoFundo(pr, uniao(elipse(e.cx, e.cy, e.r, e.r), haste), 1.3, 0.8, 0.42)
  por(pr, pe, lataoDeTraves(t.latao, x, 2.7, 0.34), { contorno: 0.34, bisel: 0.3 })
  por(pr, haste, lataoDeTraves(t.latao, x, 1.05, 0.4), { contorno: 0.34, bisel: 0.25 })
  vidro(pr, e, t, 21)
  por(pr, elipse(x, e.cy + e.r - 0.2, 1.75, 0.6), latao(t.latao, x, e.cy + e.r, 1.75, 0.44), { contorno: 0.34, projeta: { dist: 0.3, forca: 0.3 } })
}

/** AMPULHETA: dois pratos de madeira torneada, duas colunas e, no lugar da areia, duas bolas com o colar de latão. */
export function ampulheta(pr: Prancheta, x: number, chao: number, t: TonsDaEstante): void {
  // As bolas cresceram (15/12/2026) para a agulha larga caber em pé; os pratos afinaram e o botão do alto saiu.
  const r = 2.05
  const bolas: readonly Esfera[] = [{ cx: x, cy: chao - 3.15, r }, { cx: x, cy: chao - 7.75, r }]
  const pratoDeBaixo = caixa(x - 4.1, chao - 1.1, x + 4.1, chao - 0.05, 0.4)
  const pratoDeCima = caixa(x - 4.1, chao - 10.75, x + 4.1, chao - 9.75, 0.4)
  const colunas = uniao(capsula(x - 3.25, chao - 10.0, x - 3.25, chao - 0.8, 0.42), capsula(x + 3.25, chao - 10.0, x + 3.25, chao - 0.8, 0.42))
  sombraNoFundo(pr, uniao(uniao(pratoDeCima, colunas), uniao(elipse(x, bolas[0].cy, r, r), elipse(x, bolas[1].cy, r, r))), 1.2, 0.8, 0.4)
  for (const [i, e] of bolas.entries()) vidro(pr, e, t, 31 + i * 3)
  por(pr, caixa(x - 1.2, chao - 5.75, x + 1.2, chao - 5.15, 0.25), latao(t.latao, x, chao - 5.45, 1.2, 0.46), { contorno: 0.34 })
  for (const lado of [-1, 1]) {
    por(pr, capsula(x + lado * 3.25, chao - 10, x + lado * 3.25, chao - 0.8, 0.42), torneado(t.madeira, x + lado * 3.25, 0.42, 7 + lado), { contorno: 0.34, projeta: { dist: 0.4, forca: 0.3 } })
  }
  por(pr, pratoDeCima, madeira(t.madeira, 0.36, true, 3), { contorno: 0.34, bisel: 0.35, projeta: { dist: 0.4, forca: 0.3 } })
  por(pr, pratoDeBaixo, madeira(t.madeira, 0.3, true, 5), { contorno: 0.34, bisel: 0.35 })
}

/** A corrente de elos de (x, y0) a (x, y1): um elo de frente, um de lado, alternados. */
export function corrente(pr: Prancheta, x: number, y0: number, y1: number, tons: EscalaDeTons): void {
  const n = Math.max(1, Math.round((y1 - y0) / 1.05))
  const passo = (y1 - y0) / n
  for (let i = 0; i < n; i += 1) {
    const cy = y0 + (i + 0.5) * passo
    const elo = i % 2 === 0 ? anel(x, cy, 0.5, passo * 0.68, 0.2, passo * 0.68 - 0.3) : caixa(x - 0.17, cy - passo * 0.7, x + 0.17, cy + passo * 0.7, 0.17)
    por(pr, elo, latao(tons, x, cy, 0.7, 0.4), { contorno: 0.3 })
  }
}

/** PENDENTE DE CORRENTE: a bola num estojo de latão, pendurada da tábua de cima por uma corrente de elos. */
export function pendente(pr: Prancheta, x: number, teto: number, chao: number, t: TonsDaEstante): void {
  const cy = chao - 5.2
  const argola = cy - 3.15 - 0.7
  sombraNoFundo(pr, uniao(elipse(x, cy, 3.15, 3.15), caixa(x - 0.4, teto, x + 0.4, argola)), 1.4, 1.0, 0.36, 0.8)
  corrente(pr, x, teto - 0.2, argola - 0.6, t.latao)
  por(pr, anel(x, argola, 0.85, 0.8, 0.4, 0.36), latao(t.latao, x, argola, 0.85, 0.46), { contorno: 0.36 })
  por(pr, elipse(x, cy, 3.15, 3.15), latao(t.latao, x, cy, 3.15, 0.36), { contorno: 0.36, bisel: 0.35 })
  vidro(pr, { cx: x, cy, r: 2.5 }, t, 43)
  por(pr, anel(x, cy, 3.15, 3.15, 2.55, 2.55), latao(t.latao, x, cy, 3.15, 0.44), { contorno: 0.34, bisel: 0.25 })
}

/** MINÚSCULA: a bolinha do tamanho de uma unha, num aro de latão, deitada numa almofada de veludo. */
export function minuscula(pr: Prancheta, x: number, chao: number, t: TonsDaEstante): void {
  const almofada = caixa(x - 3.0, chao - 1.45, x + 3.0, chao - 0.05, 0.65)
  sombraNoFundo(pr, almofada, 0.8, 0.5, 0.36)
  por(pr, almofada, (px, py, s) => {
    tingir(s, VELUDO, 1)
    tingir(s, VELUDO_NA_LUZ, 0.55 * suave(0.6, -0.3, ((px - x) * 0.4 + (py - chao + 0.75)) / 1.3))
    // O afundado do botão no meio, onde a bolinha pesa.
    tingir(s, SOMBRA, 0.35 * suave(1.4, 0.2, Math.hypot((px - x - 0.2) * 0.6, py - chao + 0.95)))
  }, { contorno: 0.34, bisel: 0.5 })
  // Continua a menor da estante, mas com o vidro em que a agulha de 2 px na mesa cabe em pé (15/12/2026).
  const e: Esfera = { cx: x + 0.2, cy: chao - 3.0, r: 1.6 }
  por(pr, elipse(e.cx, e.cy, 1.95, 1.95), latao(t.latao, e.cx, e.cy, 1.95, 0.44), { contorno: 0.36, projeta: { dist: 0.35, forca: 0.3 } })
  vidro(pr, e, t, 51)
}

/**
 * A bússola de três agulhas: o vidro, o aro e o pé, e as agulhas abertas em leque. [graus a partir da frente, tom], de
 * baixo para cima; a vermelha, por cima de todas, aponta reto para a frente e é a única com o pino. A de ferro vai para o
 * lado da lua do vidro (embaixo à direita, onde ele clareia) e a de latão para o lado escuro: cada uma se recorta no fundo.
 */
const TRES_AGULHAS: readonly (readonly [number, TomDaAgulha | undefined])[] = [[-42, DE_FERRO], [42, DE_LATAO], [0, undefined]]
/** As duas de baixo são mais finas que a vermelha: abertas em leque, as três se contam sem virar um borrão no pino. */
const FINA_DE_BAIXO = 0.9
/** O vidro tão grande quanto o vão deixa (o alto do aro fica a ~0,25 px do teto do nicho depois de crescer). */
const VIDRO_DAS_TRES = { acimaDoChao: 4.6, r: 3.1, aro: 0.4 } as const
/** O pé redondo e largo, que leva a bússola inteira a ~0,25 casa de largura depois de ela crescer. */
const PE_DAS_TRES = { meia: 4.6, alto: 0.9 } as const

/**
 * TRÊS AGULHAS (15/12/2026, a terceira crítica: as três bolinhas iguais numa bandeja liam como três globos, não como uma
 * bússola de três agulhas): uma bússola só, de vidro, no aro e no pé de latão, com três agulhas no mesmo pino, a
 * vermelha, a de latão e a de ferro, todas com a ponta para a frente, abertas um pouco para as três se verem.
 */
export function tresAgulhas(pr: Prancheta, x: number, chao: number, t: TonsDaEstante): void {
  const e: Esfera = { cx: x, cy: chao - VIDRO_DAS_TRES.acimaDoChao, r: VIDRO_DAS_TRES.r }
  const P = PE_DAS_TRES
  const pe = uniao(elipse(x, chao - P.alto, P.meia, 0.6), caixa(x - P.meia, chao - P.alto, x + P.meia, chao - 0.05, 0.3))
  const colar = uniao(caixa(x - 0.9, e.cy + e.r - 0.3, x + 0.9, chao - P.alto, 0.2), elipse(x, chao - P.alto - 0.35, 1.4, 0.45))
  const ra = e.r + VIDRO_DAS_TRES.aro
  sombraNoFundo(pr, uniao(uniao(pe, colar), elipse(e.cx, e.cy, ra, ra)), 1.3, 0.8, 0.42)
  por(pr, pe, (px, py, s, p) => {
    porTom(s, t.latao, 0.34 - (0.12 * (px - x)) / P.meia + 0.1 * suave(0.35, 0, Math.abs(py - (chao - P.alto))) + batida(px * 4, py * 4, p) * 0.35)
    sujar(s, AZINHAVRE, 0.36 * suave(1.6, 0.2, Math.min(px - x + P.meia, x + P.meia - px)) * suave(0, 0.3, ruido(px * 0.5, py * 0.5)))
  }, { contorno: 0.36, bisel: 0.35 })
  por(pr, colar, lataoDeTraves(t.latao, x, 1.4, 0.4), { contorno: 0.34, bisel: 0.25 })
  miolo(pr, e, 'escuro', 61)
  const alcance = alcanceNoVidro(e, t)
  const largura = t.agulha ?? Math.max(0.42, e.r * 0.28)
  for (const [graus, tom] of TRES_AGULHAS) {
    const deBaixo = tom !== undefined
    agulhaQueAponta(pr, { cx: e.cx, cy: e.cy, alcance, largura: largura * (deBaixo ? FINA_DE_BAIXO : 1), angulo: PARA_A_FRENTE + graus, tom, pino: t.latao, semPino: deBaixo })
  }
  pele(pr, e, 'escuro', REFLEXO_DA_PEQUENA)
  por(pr, anel(e.cx, e.cy, ra, ra, e.r - 0.1, e.r - 0.1), latao(t.latao, e.cx, e.cy, ra, 0.44), { contorno: 0.36, bisel: 0.3, projeta: { dist: 0.35, forca: 0.3 } })
}

/** O raio do anel que cerca a bola gigante e o do anel do horizonte (de frente e de cima). */
const MERIDIANO = { r: 9.6, meio: 0.6 } as const
const HORIZONTE = { rx: 10.6, ry: 2.5, meio: 0.55 } as const

/**
 * ENORME: a bola de vidro que ocupa dois nichos, no anel de frente (o meridiano), cortada pelo anel do horizonte, que
 * as duas pernas do berço seguram; o pé largo de latão e a coluna torneada embaixo. `quebrada`: o vidro em estrela.
 */
export function gigante(pr: Prancheta, x: number, chao: number, t: TonsDaEstante, quebrada: boolean): void {
  const e: Esfera = { cx: x, cy: chao - 12.7, r: 8.5 }
  const meridiano = anel(e.cx, e.cy, MERIDIANO.r + MERIDIANO.meio, MERIDIANO.r + MERIDIANO.meio, MERIDIANO.r - MERIDIANO.meio, MERIDIANO.r - MERIDIANO.meio)
  const horizonte = anel(e.cx, e.cy, HORIZONTE.rx + HORIZONTE.meio, HORIZONTE.ry + HORIZONTE.meio, HORIZONTE.rx - HORIZONTE.meio, HORIZONTE.ry - HORIZONTE.meio)
  const R = HORIZONTE.rx + 2
  // A metade de trás do horizonte (em cima) e a da frente (embaixo) se cobrem 0,6 no meio, para a emenda não marcar.
  const deTras = dentroDe(horizonte, { b: [e.cx - R, e.cy - R, e.cx + R, e.cy + 0.6], d: (_x, y) => y - (e.cy + 0.3) })
  const daFrente = dentroDe(horizonte, { b: [e.cx - R, e.cy - 0.6, e.cx + R, e.cy + R], d: (_x, y) => e.cy - 0.3 - y })
  const pernas = uniao(barra(e.cx - HORIZONTE.rx + 0.2, e.cy + 0.6, x - 5.6, chao - 0.9, 1.05), barra(e.cx + HORIZONTE.rx - 0.2, e.cy + 0.6, x + 5.6, chao - 0.9, 1.05))
  const pe = uniao(elipse(x, chao - 0.95, 6.6, 1.25), caixa(x - 6.6, chao - 0.95, x + 6.6, chao - 0.05, 0.4))
  const coluna = uniao(uniao(caixa(x - 1.0, chao - 4.6, x + 1.0, chao - 1.1, 0.3), elipse(x, chao - 2.7, 1.75, 1.05)), elipse(x, chao - 4.3, 2.3, 0.75))
  sombraNoFundo(pr, uniao(uniao(meridiano, elipse(e.cx, e.cy, e.r, e.r)), uniao(pernas, coluna)), 2.0, 1.3, 0.44, 1.1)
  por(pr, meridiano, latao(t.latao, e.cx, e.cy, MERIDIANO.r, 0.4), { contorno: 0.36, bisel: 0.35, projeta: { dist: 0.6, forca: 0.32 } })
  por(pr, deTras, (px, py, s, p) => porTom(s, t.latao, 0.26 + 0.1 * ((px - e.cx) * LUZ_X) / HORIZONTE.rx + batida(px * 3, py * 3, p) * 0.3), { contorno: 0.34 })
  por(pr, pe, lataoDeTraves(t.latao, x, 6.6, 0.36), { contorno: 0.36, bisel: 0.4 })
  por(pr, coluna, lataoDeTraves(t.latao, x, 2.3, 0.4), { contorno: 0.34, bisel: 0.3 })
  miolo(pr, e, 'escuro', 71)
  agulhaQueAponta(pr, { cx: e.cx, cy: e.cy, alcance: (12.6 / 2) * 0.9, largura: 2.3, angulo: PARA_A_FRENTE, pino: t.latao })
  pele(pr, e, 'escuro', REFLEXO_DA_GRANDE)
  if (quebrada) estrela(pr, e, e.cx + 3.2, e.cy - 3.4, 8.2, 0.42)
  por(pr, daFrente, latao(t.latao, e.cx, e.cy - 4, HORIZONTE.rx, 0.44), { contorno: 0.36, bisel: 0.3, projeta: { dist: 0.6, forca: 0.34 } })
  por(pr, pernas, lataoDeTraves(t.latao, x, 9, 0.4), { contorno: 0.36, bisel: 0.3, projeta: { dist: 0.5, forca: 0.32 } })
  // O botão no alto do meridiano e os dois pinos onde o horizonte encontra o meridiano.
  por(pr, elipse(e.cx, e.cy - MERIDIANO.r - 0.9, 0.95, 0.85), latao(t.latao, e.cx, e.cy - MERIDIANO.r - 0.9, 0.95, 0.48), { contorno: 0.36, projeta: { dist: 0.4, forca: 0.3 } })
  for (const lado of [-1, 1]) {
    const px = e.cx + lado * MERIDIANO.r
    por(pr, elipse(px, e.cy, 0.85, 0.85), latao(t.latao, px, e.cy, 0.85, 0.5), { contorno: 0.36 })
  }
}

/** CAIXA QUADRADA: a caixa de madeira posta de pé, com a janela redonda de vidro, as quinas e a alça de latão. */
export function caixaQuadrada(pr: Prancheta, x: number, chao: number, t: TonsDaEstante): void {
  const [L, H] = [4.3, 8.4]
  const frente = caixa(x - L, chao - H, x + L, chao - 0.05, 0.45)
  const tampo = caixa(x - L, chao - H - 0.85, x + L, chao - H + 0.25, 0.3)
  const janela: Esfera = { cx: x + 0.1, cy: chao - H / 2 - 0.1, r: 2.85 }
  const alca = menos(anel(x, chao - H - 0.85, 1.6, 1.25, 1.0, 0.7), { b: [x - 2, chao - H - 1, x + 2, chao - H + 1], d: (_x, y) => chao - H - 0.85 - y })
  sombraNoFundo(pr, uniao(frente, tampo), 1.4, 0.9, 0.44)
  por(pr, alca, latao(t.latao, x, chao - H - 1.6, 1.6, 0.44), { contorno: 0.34 })
  por(pr, tampo, madeira(t.madeira, 0.44, true, 9), { contorno: 0.34, bisel: 0.25 })
  por(pr, frente, (px, py, s, p) => {
    const beira = Math.min(px - (x - L), x + L - px, py - (chao - H), chao - py)
    porTom(s, t.madeira, 0.27 + ruido(px * 0.9 + 9, py * 0.06) * 0.06 + 0.07 * suave(0.6, 0, beira) - 0.0035 * (px - x) - 0.004 * (py - chao + H) + batida(px * 3, py * 3, p) * 0.2)
  }, { contorno: 0.36, bisel: 0.5 })
  vidro(pr, janela, t, 81)
  por(pr, anel(janela.cx, janela.cy, janela.r + 0.75, janela.r + 0.75, janela.r - 0.1, janela.r - 0.1), latao(t.latao, janela.cx, janela.cy, janela.r + 0.75, 0.44), { contorno: 0.36, bisel: 0.3, projeta: { dist: 0.35, forca: 0.3 } })
  // As quatro quinas de latão, em esquadro.
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const [qx, qy] = [x + sx * (L - 0.75), chao - H / 2 + sy * (H / 2 - 0.75)]
    const quina = menos(caixa(qx - 0.75, qy - 0.75, qx + 0.75, qy + 0.75, 0.15), elipse(qx - sx * 0.85, qy - sy * 0.85, 0.75, 0.75))
    por(pr, quina, latao(t.latao, qx, qy, 1, 0.42), { contorno: 0.34 })
  }
}

/** DE BOLSO: a caixinha redonda deitada, com a tampa aberta de pé atrás dela e a corrente largada ao lado. */
export function deBolso(pr: Prancheta, x: number, chao: number, t: TonsDaEstante): void {
  const [rx, ry] = [3.5, 1.2]
  const face = chao - 1.25
  const caixinha = uniao(elipse(x, chao - 0.6, rx, ry), caixa(x - rx, face, x + rx, chao - 0.6))
  const dobradica = face - ry
  const tampa = elipse(x, dobradica - 2.75, 2.9, 2.8)
  sombraNoFundo(pr, uniao(tampa, caixinha), 1.3, 0.9, 0.42)
  // A tampa de pé: o latão de fora na beira e o polido de dentro, côncavo, na sombra, que devolve a luz embaixo.
  por(pr, tampa, latao(t.latao, x, dobradica - 2.75, 2.9, 0.38), { contorno: 0.36, bisel: 0.3 })
  por(pr, elipse(x, dobradica - 2.75, 2.3, 2.2), (px, py, s, p) => {
    const [u, v] = [(px - x) / 2.3, (py - dobradica + 2.75) / 2.2]
    porTom(s, t.latao, 0.16 + 0.22 * suave(0.2, 0.95, u * 0.45 + v * 0.6) - 0.08 * suave(0.6, 1, Math.hypot(u, v)) + batida(px * 4, py * 4, p) * 0.3)
  }, { contorno: 0.3 })
  por(pr, capsula(x - 1.1, dobradica, x + 1.1, dobradica, 0.42), latao(t.latao, x, dobradica, 1.1, 0.46), { contorno: 0.34 })
  por(pr, caixinha, lataoDeTraves(t.latao, x, rx, 0.36), { contorno: 0.36, bisel: 0.3, projeta: { dist: 0.4, forca: 0.32 } })
  // O mostrador deitado: o vidro achatado e a agulha que foge para quem olha.
  por(pr, elipse(x, face, rx - 0.45, ry - 0.3), (px, py, s) => {
    tingir(s, [0x3a, 0x3a, 0x4a], 1)
    tingir(s, [0x6a, 0x70, 0x82], 0.5 * suave(0.2, -0.6, (px - x) / rx + (py - face) / ry))
  }, { contorno: 0.32 })
  agulhaQueAponta(pr, { cx: x, cy: face, alcance: t.agulha === undefined ? 1.2 : 1.35, largura: t.agulha ?? 0.62, angulo: PARA_A_FRENTE, pino: t.latao })
  // O anel da corrente no lado e a corrente largada na tábua, para a direita.
  por(pr, anel(x + rx + 0.55, face + 0.2, 0.75, 0.6, 0.35, 0.28), latao(t.latao, x + rx + 0.5, face, 0.75, 0.46), { contorno: 0.34 })
  const elos: readonly Ponto[] = [[x + rx + 1.6, chao - 0.6], [x + rx + 2.6, chao - 0.35], [x + rx + 3.7, chao - 0.5], [x + rx + 4.7, chao - 0.3], [x + rx + 5.6, chao - 0.55]]
  for (const [i, [ex, ey]] of elos.entries()) {
    const elo = i % 2 === 0 ? anel(ex, ey, 0.62, 0.42, 0.3, 0.16) : caixa(ex - 0.6, ey - 0.15, ex + 0.6, ey + 0.15, 0.15)
    por(pr, elo, latao(t.latao, ex, ey, 0.6, 0.4), { contorno: 0.3, projeta: { dist: 0.25, forca: 0.3 } })
  }
}

/** DE PRATO: a tigela rasa de latão em três pés, com água escura e a agulha boiando numa rodela de cortiça. */
export function dePrato(pr: Prancheta, x: number, chao: number, t: TonsDaEstante): void {
  const boca = chao - 3.4
  const [rx, ry] = [6.2, 1.7]
  const bojo = uniao(elipse(x, boca, rx, ry), poligono([[x - rx, boca], [x + rx, boca], [x + rx * 0.62, chao - 1.0], [x - rx * 0.62, chao - 1.0]]))
  const fundo = elipse(x, chao - 1.0, rx * 0.62, 0.55)
  sombraNoFundo(pr, uniao(bojo, fundo), 1.3, 0.8, 0.42)
  for (const px of [x - 3.3, x + 3.3, x + 0.35]) {
    por(pr, caixa(px - 0.42, chao - 1.3, px + 0.42, chao - 0.05, 0.3), lataoDeTraves(t.latao, px, 0.42, 0.34), { contorno: 0.34 })
  }
  por(pr, uniao(bojo, fundo), (px, py, s, p) => {
    // A barriga redonda: acesa à esquerda, escura embaixo à direita.
    const u = (px - x) / rx
    porTom(s, t.latao, 0.4 - 0.24 * u - 0.05 * (py - boca) + batida(px * 4, py * 4, p) * 0.3)
    sujar(s, AZINHAVRE, 0.38 * suave(0.5, 2.2, py - boca) * suave(0, 0.3, ruido(px * 0.6, py * 0.6)))
  }, { contorno: 0.36, bisel: 0.35 })
  // A água, a cortiça e a agulha deitada na cortiça, fugindo para quem olha.
  por(pr, elipse(x, boca, rx - 0.6, ry - 0.45), (px, py, s) => {
    tingir(s, AGUA, 1)
    tingir(s, AGUA_NA_LUZ, 0.45 * suave(0.35, -0.5, (px - x) / rx + (py - boca) / ry))
  }, { contorno: 0.3 })
  por(pr, elipse(x + 0.2, boca + 0.05, 1.6, 0.6), (px, py, s) => tingir(s, CORTICA, 0.9 + 0.1 * ruido(px * 3, py * 3)), { contorno: 0.32, projeta: { dist: 0.2, forca: 0.3 } })
  agulhaQueAponta(pr, { cx: x + 0.2, cy: boca - 0.05, alcance: t.agulha === undefined ? 1.45 : 1.6, largura: t.agulha ?? 0.6, angulo: PARA_A_FRENTE, pino: t.latao })
  por(pr, dentroDe(anel(x, boca, rx, ry, rx - 0.6, ry - 0.45), { b: [x - rx, boca - ry, x + rx, boca + ry], d: (px) => (px - x) * 0.2 - 0.4 }), latao(t.latao, x, boca, rx, 0.52), { contorno: 0, alfa: 0.7 })
}

// ---------- o resto do nicho ----------

export interface Etiqueta {
  readonly x: number
  /** O alto da beira da tábua, onde a etiqueta é pregada. */
  readonly y: number
  readonly largura: number
  readonly giro: number
  /** Rasgada: só sobra a tachinha e um farrapo. Pendurada: presa por um canto só, caída. */
  readonly estado?: 'rasgada' | 'pendurada'
}

/** A etiqueta de papel, sem letra: o papel velho, mais escuro na beira, um canto dobrado e a tachinha de latão. */
export function etiqueta(pr: Prancheta, et: Etiqueta, alto: number, tons: EscalaDeTons, sal: number): void {
  const [cx, cy] = [et.x, et.y + alto / 2]
  const meia = et.largura / 2
  const giro = et.estado === 'pendurada' ? 0.42 : et.giro
  const [ox, oy] = et.estado === 'pendurada' ? [meia * 0.9, alto * 0.55] : [0, 0]
  const tachinha: Ponto = et.estado === 'pendurada' ? [cx - meia * 0.72, cy - alto * 0.18] : [cx - meia * 0.62, cy - alto * 0.05]
  if (et.estado !== 'rasgada') {
    const papel = menos(retangulo(cx + ox, cy + oy, meia, alto / 2 - 0.05, giro), poligono([[cx + ox + meia - 0.75, cy + oy + alto], [cx + ox + meia + 1, cy + oy + alto], [cx + ox + meia + 1, cy + oy - 0.2]]))
    por(pr, papel, (px, py, s) => {
      const beira = Math.min(Math.abs(px - cx - ox) - meia, Math.abs(py - cy - oy) - alto / 2)
      tingir(s, PAPEL, 1)
      tingir(s, PAPEL_GASTO, 0.45 * suave(-0.5, 0, beira) + 0.25 * suave(0.1, 0.5, ruido(px * 0.7 + sal, py * 0.7)))
    }, { contorno: 0.3, projeta: { dist: 0.3, forca: 0.32 } })
  } else {
    por(pr, poligono([[tachinha[0] - 0.5, tachinha[1] - 0.3], [tachinha[0] + 0.7, tachinha[1] - 0.2], [tachinha[0] + 0.4, tachinha[1] + 0.5], [tachinha[0] - 0.3, tachinha[1] + 0.35]]), (_x, _y, s) => tingir(s, PAPEL_GASTO, 1), { contorno: 0.3 })
  }
  por(pr, elipse(tachinha[0], tachinha[1], 0.32, 0.3), latao(tons, tachinha[0], tachinha[1], 0.32, 0.5), { contorno: 0.36 })
}

/** Cacos de vidro: cada um um polígono de três ou quatro pontas, claro e meio transparente, com o fio aceso. */
export function cacos(pr: Prancheta, lista: readonly (readonly Ponto[])[], alfa = 0.62): void {
  for (const caco of lista) {
    por(pr, poligono(caco), (px, py, s) => tingir(s, CACO, 0.75 + 0.25 * ruido(px * 2, py * 2)), { contorno: 0.32, alfa, projeta: { dist: 0.3, forca: 0.3 } })
  }
}

/** Onde a bússola levada ficava: a madeira limpa no formato da base, cercada do pó que juntou em volta. */
export function marcaNoPo(pr: Prancheta, x: number, chao: number, meia: number, tons: EscalaDeTons): void {
  // O pó que juntou em volta, claro e cinza, e dentro dele a madeira que ficou limpa, mais escura e mais quente.
  por(pr, elipse(x, chao, meia + 1.1, 0.78), (_x, _y, s) => tingir(s, PO_DA_TABUA, 1), { contorno: 0, alfa: 0.5, suave: 0.5 })
  por(pr, elipse(x, chao, meia, 0.46), (px, py, s) => porTom(s, tons, 0.1 + 0.03 * ruido(px, py)), { contorno: 0, alfa: 0.9, suave: 0.15 })
}

/** A corrente rompida que ficou no teto do nicho, com o último elo aberto. */
export function correnteRompida(pr: Prancheta, x: number, teto: number, comprimento: number, tons: EscalaDeTons): void {
  corrente(pr, x, teto - 0.2, teto + comprimento, tons)
  por(pr, menos(anel(x + 0.15, teto + comprimento + 0.55, 0.5, 0.6, 0.2, 0.3), caixa(x + 0.15, teto + comprimento + 0.4, x + 0.8, teto + comprimento + 1.3)), latao(tons, x, teto + comprimento + 0.5, 0.6, 0.42), { contorno: 0.3 })
}
