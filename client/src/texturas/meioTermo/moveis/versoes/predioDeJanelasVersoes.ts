/**
 * AS VERSÕES do PRÉDIO DE JANELINHAS (14/12/2026). O bloco é o mesmo (`erguerPredio` de `../predioDeJanelas.ts`):
 *
 * - `apagado`: ninguém mora mais ali. Nenhuma janela acesa, cinco de vidro quebrado, mais vãos tapados e sem o varal.
 * - `comCupula`: no lugar das chaminés, uma cúpula vermelha de chapa, de três casas, com os gomos, as duas voltas de
 *   emenda e o colar de ferro no alto. Ela nasce atrás do parapeito, que esconde o pé dela.
 *
 * A cúpula é uma meia bola achatada de verdade: cada ponto da tela é levado para a superfície dela, e de lá saem a luz,
 * os gomos (a longitude) e as voltas (a altura).
 */
import { hash, type Rgb } from '../../../ruido'
import { batida, escorrido, FERRUGEM, sujar, tingir as tingirFerro } from '../canhaoColossal'
import { elipse, type Forma } from '../formas'
import { materialDaPeca, type MontarMovel } from '../contexto'
import { ruido } from '../motor'
import { limitar, pintarPedra, suave, tingir, tomNoMaterial, type TomDaPedra } from '../pedraDeMuralha'
import { ACESO, caixaDeAr, chamine, erguerPredio, LUZ_DO_CANO_EM_PE, sombraNoPiso, type Obra } from '../predioDeJanelas'
import type { VersoesDesenhadas } from '.'

/** As medidas da cúpula em casas: o raio, a altura e o tambor em que ela assenta. */
const RAIO = 1.5
const ALTURA = 0.76
const TAMBOR = 0.1
/** Quanto o círculo deitado achata na tela, e quanto o que está em pé encolhe. */
const ACHATA = 0.33
const ERGUE = 0.944
/** Em quantos gomos a volta inteira se parte, e a que altura ficam as emendas (fração da altura). */
const GOMOS = 22
const EMENDAS: readonly number[] = [0.36, 0.76]
/** A tinta vermelha velha, escrita para a cobertura de ferro; o lugar em que ela lascou mostra o zarcão. */
const VERMELHO: TomDaPedra = { meio: [0x80, 0x45, 0x48], claro: [0xb4, 0x6c, 0x67], escuro: [0x5e, 0x3b, 0x47] }
const DESBOTADO: Rgb = [0xc0, 0x92, 0x8c]
const FULIGEM: Rgb = [0x45, 0x38, 0x42]

/** O último ponto achado na cúpula: a longitude, a altura (0 na base, 1 no alto) e a luz. */
const PONTO = new Float64Array(3)

/** Leva o ponto (`u`, `v`) da tela, em raios a contar do meio da base, para a superfície da cúpula. */
function acharNaCupula(u: number, v: number, h: number): void {
  const a2 = 1 / (ACHATA * ACHATA)
  const a = ERGUE * ERGUE * a2 + 1 / (h * h)
  const b = 2 * ERGUE * v * a2
  const c = u * u + v * v * a2 - 1
  const z = Math.max(0, (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a))
  const y = (v + ERGUE * z) / ACHATA
  const nz = z / (h * h)
  const n = 1 / Math.sqrt(u * u + y * y + nz * nz + 1e-6)
  PONTO[0] = Math.atan2(y, u)
  PONTO[1] = z / h
  // A normal como quem olha a vê, contra a luz de cima à esquerda.
  PONTO[2] = (-0.62 * u - 0.48 * (y * ACHATA - nz * ERGUE) + 0.62 * (y * ERGUE + nz * ACHATA)) * n
}

/** A cúpula inteira: a sombra, o tambor, a meia bola e o colar do alto. */
function cupula(o: Obra): void {
  const { c, gt, tons } = o
  const vermelho = tomNoMaterial(VERMELHO, c.m.cobertura, materialDaPeca('ferro').rgb)
  const [cx, chao] = o.emCima(-0.06, 0.68)
  const R = RAIO * gt
  const h = ALTURA / RAIO
  const cy = chao - TAMBOR * gt
  const baixo = R * ACHATA
  const cima = R * Math.hypot(ACHATA, ERGUE * h)
  sombraNoPiso(o, elipse(cx + 0.3 * gt, chao + 0.1 * gt, R * 1.02, baixo * 1.04))

  // O tambor: o anel de ferro em que a chapa assenta, com um parafuso por gomo.
  const rt = R * 1.035
  const curva = (px: number): number => baixo * 1.035 * Math.sqrt(Math.max(0, 1 - ((px - cx) / rt) ** 2))
  const tambor: Forma = { b: [cx - rt, cy, cx + rt, chao + baixo * 1.035], d: (px, py) => Math.max(Math.abs(px - cx) - rt, cy - py, py - chao - curva(px)) }
  o.por(tambor, (px, py, s, p) => {
    const desce = (py - cy - curva(px)) / (TAMBOR * gt)
    const u = limitar((px - cx) / rt, -1, 1)
    const t = 0.3 - 0.24 * u + batida(px, py, p) * 0.8 + (desce < 0.28 ? 0.22 : desce > 0.8 ? -0.14 : 0)
    tingirFerro(s, tons.ferro, t)
    sujar(s, FERRUGEM, 0.7 * escorrido(px, py, 0.6, p))
  }, { contorno: 0.3 })

  const alto = elipse(cx, cy, R, cima)
  const pe = elipse(cx, cy, R, baixo)
  const bola: Forma = { b: [cx - R, cy - cima, cx + R, cy + baixo], d: (px, py) => (py < cy ? alto.d(px, py) : pe.d(px, py)) }
  o.por(bola, (px, py, s, p) => {
    acharNaCupula((px - cx) / R, (py - cy) / R, h)
    const altura = PONTO[1]
    const gomo = (PONTO[0] / (Math.PI * 2)) * GOMOS
    const qual = Math.floor(gomo)
    const noGomo = gomo - qual
    const volta = altura < EMENDAS[0] ? 0 : altura < EMENDAS[1] ? 1 : 2
    // A pincelada corre do alto para a beira, como a chuva.
    const risco = ruido(gomo * 2.3 + 3, altura * 1.1 + 2) * 0.6 + ruido(gomo * 6.1, altura * 2.4) * 0.35
    let m = (PONTO[2] - 0.56) * 2.3 + risco + (hash(qual, volta, 991) - 0.5) * 0.42 + batida(px, py, p) * 0.9
    // A costura entre os gomos: um cordão aceso do lado da luz, com a sombra do outro.
    const largo = 0.05 / Math.max(0.16, Math.sqrt(1 - altura * altura))
    if (noGomo < largo) m += 0.62
    else if (noGomo < largo * 2.4) m -= 0.55
    for (const onde of EMENDAS) {
      const daEmenda = altura - onde - (hash(qual, 3, 992) - 0.5) * 0.012
      if (daEmenda > -0.014 && daEmenda < 0.006) m -= 0.8
      else if (daEmenda >= 0.006 && daEmenda < 0.026) m += 0.5
    }
    pintarPedra(s, vermelho, limitar(m, -1, 1))
    // O sol e a chuva desbotaram o lado que olha para a luz.
    const gasto = PONTO[2] - 0.86 + risco * 0.3
    if (gasto > 0) tingir(s, DESBOTADO, Math.min(0.5, gasto * 3.4))
    tingir(s, FULIGEM, 0.5 * suave(0.86, 0.97, altura + risco * 0.12))
    sujar(s, FERRUGEM, 0.6 * escorrido(gomo * 22, altura * -60, volta === 0 ? 0.56 : 0.4, p))
    if (altura < 0.05) s[3] -= 0.14
  }, { contorno: 0.34 })

  colar(o, cx, cy - ERGUE * ALTURA * gt)
}

/** O colar de ferro no alto da cúpula: o pescoço, a aba larga e a boca escura. `x`, `y` = o alto da chapa. */
function colar(o: Obra, x: number, y: number): void {
  const { gt, tons } = o
  const [rp, ra] = [0.2 * gt, 0.3 * gt]
  const aba = y - 0.15 * gt
  const pescoco: Forma = {
    b: [x - rp, aba, x + rp, y + rp * 0.34 + 0.02 * gt],
    d: (px, py) => Math.max(Math.abs(px - x) - rp, aba - py, py - y - 0.02 * gt - rp * 0.34 * Math.sqrt(Math.max(0, 1 - ((px - x) / rp) ** 2))),
  }
  o.por(pescoco, (px, py, s, p) => {
    tingirFerro(s, tons.ferro, LUZ_DO_CANO_EM_PE(limitar((px - x) / rp, -1, 1)) * 0.8 + batida(px, py, p) * 0.7 - 0.16 * suave(y - 0.02 * gt, y - 0.1 * gt, py))
    sujar(s, FERRUGEM, 0.4)
  }, { contorno: 0.32, projeta: { dist: 0.06 * gt, forca: 0.4, suave: 0.04 * gt } })
  // A aba: a grossura dela, a tampa e a boca.
  o.por(elipse(x, aba + 0.035 * gt, ra, ra * 0.36), (px, py, s, p) => {
    tingirFerro(s, tons.ferro, LUZ_DO_CANO_EM_PE(limitar((px - x) / ra, -1, 1)) * 0.7 + batida(px, py, p) * 0.6)
    sujar(s, FERRUGEM, 0.34)
  }, { contorno: 0.34, projeta: { dist: 0.04 * gt, forca: 0.42, suave: 0.02 * gt } })
  o.por(elipse(x, aba, ra, ra * 0.36), (px, py, s, p) => {
    const ex = (px - x) / ra
    const ey = (py - aba) / (ra * 0.36)
    const r = Math.sqrt(ex * ex + ey * ey)
    let t = 0.56 + batida(px, py, p) * 0.8 - 0.16 * ex
    if (r < 0.64) t = ey < -0.1 ? 0.14 : 0.02
    else if (r < 0.74) t -= 0.2
    else if (r > 0.92) t += 0.14
    tingirFerro(s, tons.ferro, t)
  }, { contorno: 0.2 })
}

/** A cobertura com a cúpula: ela no meio, uma caixa de ar pequena à esquerda e uma chaminé só à direita. */
function coberturaComCupula(o: Obra): void {
  const [ax, ay] = o.emCima(-1.97, 0.62)
  const [bx, by] = o.emCima(1.94, 0.6)
  caixaDeAr(o, ax, ay, 0.52)
  chamine(o, bx, by, 0.11, 0.7)
  cupula(o)
}

const apagado: MontarMovel = (c, cena) => erguerPredio(c, cena, { ...ACESO, acesas: 0, tapadas: 7 / 63, quebradas: 5 / 63, varal: false })

const comCupula: MontarMovel = (c, cena) => erguerPredio(c, cena, { ...ACESO, emCima: coberturaComCupula })

export const versoesDoPredioDeJanelas: VersoesDesenhadas = { apagado, comCupula }
