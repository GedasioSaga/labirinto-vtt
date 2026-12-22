/**
 * AS VERSÕES DO TAPETE LISO (22/12/2026). Mesma pegada, mesmo tecido, e todas esticam sem deformar:
 *
 * - COM FILETE (a de sempre, `tapeteLiso.ts`): o campo liso com a moldura fina.
 * - LOSANGOS: a malha de losangos tom sobre tom no campo inteiro. O número de losangos se ajusta ao tamanho, sempre
 *   inteiro, para nenhum sair cortado na beira.
 * - PASSADEIRA: as faixas claras correm pelos dois lados compridos até as pontas, o meio tem a espinha de peixe e as
 *   pontas têm franja. É a que se estica do portão ao trono.
 * - CANTO DOBRADO: o canto de cima, à esquerda, virado para dentro, mostrando o avesso. O chão aparece onde o canto
 *   estava.
 */
import { misturar } from '../../../ruido'
import { caixa, type Forma } from '../formas'
import type { Textura } from '../motor'
import type { MontarMovel } from '../contexto'
import { cobre, tingir } from '../tapete'
import { luzDoPano, LUZ_X, LUZ_Y, pintarFiletes, pintarFranja, segurarLuz, TETO_COM_CHANFRO, type Filete } from '../apoioDosTapetes'
import { comecarPanoReto, FILETES_DO_LISO, medirPanoReto, texDoPanoReto, type PanoReto } from '../tapeteLiso'
import type { VersoesDesenhadas } from '.'

// ---------- losangos ----------

/** O tamanho procurado do losango (px) e onde o campo dele começa, a partir da beira. */
const LOSANGO_W = 23
const LOSANGO_H = 23
const COMECO_DO_CAMPO = 11.5
const FILETES_DOS_LOSANGOS: readonly Filete[] = [{ a: 5.4, meia: 0.6, forca: 0.7 }, { a: 11, meia: 0.9, forca: 0.9 }]

const montarLosangos: MontarMovel = (c, cena) => {
  const p = medirPanoReto(c)
  comecarPanoReto(c, cena, p.corpo)
  const cw = p.a - COMECO_DO_CAMPO
  const ch = p.b - COMECO_DO_CAMPO
  const nx = Math.max(1, Math.round((2 * cw) / LOSANGO_W))
  const ny = Math.max(1, Math.round((2 * ch) / LOSANGO_H))
  const lw = (2 * cw) / nx
  const lh = (2 * ch) / ny
  const escalaDoRisco = 1 / Math.hypot(1 / lw, 1 / lh)
  const claro = misturar(p.tons.campo, p.tons.fio, 0.42)
  const malha = (x: number, y: number, dentro: number, s: Float32Array, S: number): void => {
    const noCampo = cobre(COMECO_DO_CAMPO - dentro, S)
    if (noCampo <= 0) return
    const u = (x + cw) / lw
    const v = (y + ch) / lh
    const m = u + v
    const n = u - v
    const fm = Math.abs(m - Math.round(m))
    const fn = Math.abs(n - Math.round(n))
    const risco = Math.min(fm, fn) * escalaDoRisco
    // Um losango sim, um não: metade um tom mais clara. No meio de cada um, o losanguinho do outro tom.
    const clara = ((Math.floor(m) + Math.floor(n)) & 1) === 0
    const meio = (0.5 - Math.min(fm, fn)) * escalaDoRisco
    if (clara) tingir(s, claro, noCampo)
    tingir(s, clara ? p.tons.campo : claro, cobre(meio - 3.1, S) * noCampo)
    tingir(s, p.tons.fundo, cobre(risco - 0.55, S) * 0.55 * noCampo)
  }
  cena.partes.push(c.peca(p.corpo, { classe: 'liso', rgb: p.tons.campo }, { bisel: 1.5, contorno: 0.16, textura: texDoPanoReto(p, FILETES_DOS_LOSANGOS, malha) }))
}

// ---------- passadeira ----------

const FRANJA_DA_PASSADEIRA = 7
/** A faixa clara de cada lado comprido: onde começa e até onde vai (px da beira). */
const FAIXA_DE = 5.5
const FAIXA_ATE = 13.5
/** As duas travessas que fecham cada ponta (px da ponta). */
const TRAVESSA_DE = 4
const TRAVESSA_ATE = 8.5
/** A espinha de peixe do meio: o passo do V (px) e a força dela. */
const PASSO_DO_V = 9
const FORCA_DO_V = 0.05

function texPassadeira(p: PanoReto, deitado: boolean): Textura {
  const meioComprimento = deitado ? p.a : p.b
  const meiaLargura = deitado ? p.b : p.a
  const claro = misturar(p.tons.campo, p.tons.fio, 0.95)
  const pano = texDoPanoReto(p, [], (x, y, _dentro, s, S) => {
    const ao = deitado ? x : y
    const de = deitado ? y : x
    const doLado = meiaLargura - Math.abs(de)
    const daPonta = meioComprimento - Math.abs(ao)
    if (doLado > FAIXA_ATE && daPonta > TRAVESSA_ATE) {
      const v = (ao + Math.abs(de) * 0.8) / PASSO_DO_V
      s[3] += (Math.abs(v - Math.floor(v) - 0.5) < 0.25 ? 1 : -1) * FORCA_DO_V
    }
    tingir(s, claro, cobre(Math.max(FAIXA_DE - doLado, doLado - FAIXA_ATE), S))
    tingir(s, p.tons.fundo, cobre(Math.abs(doLado - (FAIXA_DE + FAIXA_ATE) / 2) - 0.7, S) * 0.75)
    tingir(s, p.tons.fio, cobre(Math.abs(doLado - FAIXA_ATE - 3) - 0.55, S) * 0.8)
    const travessa = cobre(Math.max(TRAVESSA_DE - daPonta, daPonta - TRAVESSA_ATE), S) * cobre(FAIXA_ATE - doLado, S)
    tingir(s, claro, travessa)
  })
  return pano
}

const montarPassadeira: MontarMovel = (c, cena) => {
  const p = medirPanoReto(c, FRANJA_DA_PASSADEIRA)
  const deitado = c.w >= c.h
  comecarPanoReto(c, cena, p.corpo)
  const ponta = deitado ? p.a : p.b
  const lado = deitado ? p.b : p.a
  for (const sinal of [-1, 1]) {
    const de = sinal < 0 ? -ponta - FRANJA_DA_PASSADEIRA : ponta - 1
    const ate = sinal < 0 ? -ponta + 1 : ponta + FRANJA_DA_PASSADEIRA
    const forma = deitado ? caixa(de, -lado + 1, ate, lado - 1) : caixa(-lado + 1, de, lado - 1, ate)
    const textura: Textura = (_u, _v, x, y, _p, s, S) => {
      const ao = deitado ? x : y
      pintarFranja(s, Math.abs(ao) - ponta, deitado ? y : x, FRANJA_DA_PASSADEIRA, 0, sinal + 11, S)
    }
    cena.partes.push(c.peca(forma, { classe: 'liso', rgb: p.tons.franja }, { bisel: 0, contorno: 0, textura }))
  }
  cena.partes.push(c.peca(p.corpo, { classe: 'liso', rgb: p.tons.campo }, { bisel: 1.5, contorno: 0.16, textura: texPassadeira(p, deitado) }))
}

// ---------- canto dobrado ----------

/** A que distância do canto passa a dobra (px, pela perpendicular), no máximo em que parte do lado menor, e o rumo dela (radianos). */
const DOBRA_DE_SEMPRE = 27
const DOBRA_NO_LADO = 0.33
const RUMO_DA_DOBRA = 0.68
/** A largura do rolo da dobra (px), que pega a luz de frente. */
const ROLO = 4

const montarCantoDobrado: MontarMovel = (c, cena) => {
  const p = medirPanoReto(c)
  const nx = Math.cos(RUMO_DA_DOBRA)
  const ny = Math.sin(RUMO_DA_DOBRA)
  const dobra = Math.min(DOBRA_DE_SEMPRE, 2 * Math.min(p.a, p.b) * DOBRA_NO_LADO)
  // Quanto o ponto passou da dobra, para dentro do pano.
  const alem = (x: number, y: number): number => (x + p.a) * nx + (y + p.b) * ny - dobra
  const corpo: Forma = { b: p.corpo.b, d: (x, y) => Math.max(p.corpo.d(x, y), -alem(x, y)) }
  // A aba é o canto que faltou, espelhado na dobra.
  const quinaX = -p.a + 2 * dobra * nx
  const quinaY = -p.b + 2 * dobra * ny
  const aba: Forma = {
    b: [-p.a - 1, -p.b - 1, Math.max(quinaX, -p.a + dobra / nx) + 1, Math.max(quinaY, -p.b + dobra / ny) + 1],
    d(x, y) {
      const e = alem(x, y)
      return Math.max(p.corpo.d(x - 2 * e * nx, y - 2 * e * ny), -e)
    },
  }
  comecarPanoReto(c, cena, corpo)
  cena.partes.push(c.peca(corpo, { classe: 'liso', rgb: p.tons.campo }, { bisel: 1.5, contorno: 0.16, textura: texDoPanoReto(p, FILETES_DO_LISO) }))
  const paraALuz = -(nx * LUZ_X + ny * LUZ_Y)
  const avesso: Textura = (_u, _v, x, y, peca, s, S) => {
    const e = alem(x, y)
    const dentro = -p.corpo.d(x - 2 * e * nx, y - 2 * e * ny)
    pintarFiletes(s, FILETES_DO_LISO, p.tons.campo, dentro, 0, S)
    // O rolo sobe de frente para a luz e a aba desce, mansa, até a ponta encostar no pano.
    s[3] += Math.max(0, 1 - e / ROLO) * 0.13 * paraALuz - Math.min(1, e / dobra) * 0.07
    s[3] += luzDoPano(x, y, peca.semente + 3, S)
    segurarLuz(s, TETO_COM_CHANFRO)
  }
  cena.partes.push(c.peca(aba, { classe: 'liso', rgb: p.tons.avesso }, { bisel: 0.9, contorno: 0.14, textura: avesso, projeta: { dist: 3.2, forca: 0.34, suave: 2.2 } }))
}

export const versoesDoTapeteLiso: VersoesDesenhadas = {
  losangos: montarLosangos,
  passadeira: montarPassadeira,
  cantoDobrado: montarCantoDobrado,
}
