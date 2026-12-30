/**
 * AS FORMAS QUE SEGUEM A PAREDE: quatro águas, mansarda e pagode. Uma água por borda da sala, pelo esqueleto reto de
 * `lib/telhado/aguas.ts` (a mesma conta do telhado de fábrica), com o perfil de cada uma por cima. Puro.
 */
import type { AmostraDaAgua, GeometriaDasAguas } from '../../../lib/telhado/aguas'
import { apertoDasFiadas, forcaDaEmenda, tanDe, type AmostraDoTelhado, type MotorDaForma } from '../amostra'

/** Onde a mansarda quebra, em fração do raio de dentro da sala. */
const QUEBRA_DA_MANSARDA = 0.34
const GRAUS_DE_BAIXO_DA_MANSARDA = 68
const GRAUS_A_MENOS_EM_CIMA = 18
/** Onde nasce o telhado de cima do pagode, em fração do raio de dentro. */
const SEGUNDO_TELHADO = 0.46
/** Quanto a ponta do canto do pagode passa do beiral, em px do mapa. */
export const PONTA_DO_PAGODE_PX = 6
/** Quanto o meio do beiral recua, para a beira sair curva. */
const RECUO_DO_BEIRAL_PX = 3
const ALTURA_DO_DEGRAU_PX = 12

/** A emenda do esqueleto vira a emenda da amostra. */
function porEmenda(geo: GeometriaDasAguas, agua: AmostraDaAgua, x: number, y: number, saida: AmostraDoTelhado): void {
  const { nx, ny } = geo
  const b = agua.vizinha
  if (b < 0) return
  const a = agua.agua
  saida.emenda = agua.rincao ? 'rincao' : nx[a] * nx[b] + ny[a] * ny[b] < -0.5 ? 'cumeeira' : 'espigao'
  saida.ate = agua.ateEmenda
  saida.forca = forcaDaEmenda(nx[a], ny[a], nx[b], ny[b])
  const lo = a < b ? a : b
  const hi = a < b ? b : a
  const vx = nx[lo] - nx[hi]
  const vy = ny[lo] - ny[hi]
  saida.aoLongo = (y * vx - x * vy) / (Math.sqrt(vx * vx + vy * vy) || 1)
}

function naAgua(geo: GeometriaDasAguas, agua: AmostraDaAgua, saida: AmostraDoTelhado): void {
  saida.face = agua.agua
  saida.dx = -geo.nx[agua.agua]
  saida.dy = -geo.ny[agua.agua]
}

export function quatroAguas(geo: GeometriaDasAguas, agua: AmostraDaAgua, graus: number, beiral: number): MotorDaForma {
  const tan = tanDe(graus)
  const aperto = apertoDasFiadas(tan)
  return (x, y, dist, saida) => {
    naAgua(geo, agua, saida)
    saida.tan = tan
    saida.z = (dist + beiral) * tan
    saida.v = (dist + beiral) * aperto
    porEmenda(geo, agua, x, y, saida)
    return true
  }
}

export function mansarda(geo: GeometriaDasAguas, agua: AmostraDaAgua, graus: number, beiral: number, raio: number): MotorDaForma {
  const quebra = QUEBRA_DA_MANSARDA * raio
  const deBaixo = tanDe(GRAUS_DE_BAIXO_DA_MANSARDA)
  const deCima = tanDe(Math.max(8, graus - GRAUS_A_MENOS_EM_CIMA))
  const apertoEmBaixo = apertoDasFiadas(deBaixo)
  const apertoEmCima = apertoDasFiadas(deCima)
  const naQuebra = (quebra + beiral) * deBaixo
  return (x, y, dist, saida) => {
    naAgua(geo, agua, saida)
    const acima = dist >= quebra
    if (acima) saida.face += geo.n
    saida.tan = acima ? deCima : deBaixo
    saida.z = acima ? naQuebra + (dist - quebra) * deCima : (dist + beiral) * deBaixo
    saida.v = acima ? 3 + (dist - quebra) * apertoEmCima : (dist + beiral) * apertoEmBaixo
    porEmenda(geo, agua, x, y, saida)
    const ateQuebra = Math.abs(dist - quebra)
    if (ateQuebra < saida.ate) {
      saida.emenda = 'quebra'
      saida.ate = ateQuebra
      saida.acima = acima
      saida.forca = 1
      saida.aoLongo = agua.aoLongo
    }
    return true
  }
}

/** Para cada quina, quanto o espigão dela anda ao longo da borda por px de fundura, e o quanto ela é ponta (0 = para dentro). */
function quinas(geo: GeometriaDasAguas): { anda: Float64Array; aguda: Float64Array } {
  const anda = new Float64Array(geo.n)
  const aguda = new Float64Array(geo.n)
  for (let i = 0; i < geo.n; i += 1) {
    const a = geo.anterior[i]
    // O ângulo de dentro da quina, pelas direções das duas bordas.
    const cosDoGiro = Math.min(1, Math.max(-1, geo.dx[a] * geo.dx[i] + geo.dy[a] * geo.dy[i]))
    const deDentro = Math.PI - Math.acos(cosDoGiro)
    anda[i] = 1 / Math.tan(Math.max(0.2, deDentro / 2))
    aguda[i] = geo.concavo[i] === 1 ? 0 : Math.min(1, (Math.PI - deDentro) / (Math.PI / 2))
  }
  return { anda, aguda }
}

export function pagode(geo: GeometriaDasAguas, agua: AmostraDaAgua, graus: number, beiral: number, raio: number): MotorDaForma {
  const tan = tanDe(graus)
  const { anda, aguda } = quinas(geo)
  const segundo = SEGUNDO_TELHADO * raio
  const alcanceDaPonta = Math.max(18, 0.6 * raio)
  const recuo = Math.min(RECUO_DO_BEIRAL_PX, beiral / 3)
  const fundoDeBaixo = segundo + beiral
  const fundoDeCima = Math.max(1, raio - segundo)
  const aperto = apertoDasFiadas(tan)
  /** A altura do telhado curvo a `d` px da ponta dele, com `D` de fundo: raso na beira, em pé no alto. */
  const curva = (d: number, D: number) => tan * (0.5 * d + (0.55 * d * d) / D)
  const topoDeBaixo = curva(fundoDeBaixo, fundoDeBaixo)
  return (x, y, dist, saida) => {
    const a = agua.agua
    const outra = (a + 1) % geo.n
    // Perto de uma quina de fora a beira avança e sobe: 1 na ponta, 0 no meio da parede.
    const perto = (quina: number, aoLongo: number) => {
      const longe = Math.max(0, aoLongo - dist * anda[quina]) / alcanceDaPonta
      return longe >= 1 ? 0 : aguda[quina] * (1 - longe) * (1 - longe)
    }
    const ponta = Math.max(perto(a, agua.aoLongo), perto(outra, geo.comprimento[a] - agua.aoLongo))
    const fora = beiral - recuo + (recuo + PONTA_DO_PAGODE_PX) * ponta
    if (dist < -fora) return false
    naAgua(geo, agua, saida)
    const beiraDeCima = segundo - 3 - 5 * ponta
    const acima = dist >= beiraDeCima
    if (acima) saida.face += geo.n
    const daBeira = acima ? dist - beiraDeCima : dist + fora
    const D = acima ? fundoDeCima : fundoDeBaixo
    const f = Math.min(1, Math.max(0, daBeira / D))
    saida.tan = tan * (0.5 + 1.1 * f)
    saida.z = acima ? topoDeBaixo + ALTURA_DO_DEGRAU_PX + curva(daBeira, D) : curva(Math.max(0, dist + beiral), D)
    saida.v = daBeira * aperto
    // A ponta virada para cima pega luz.
    saida.luzExtra = ponta * 0.16 * Math.max(0, 1 - daBeira / 16)
    porEmenda(geo, agua, x, y, saida)
    const ateDegrau = Math.abs(dist - beiraDeCima)
    if (ateDegrau < saida.ate || (!acima && ateDegrau < 9)) {
      saida.emenda = 'degrau'
      saida.ate = ateDegrau
      saida.acima = acima
      saida.forca = 1
      saida.aoLongo = agua.aoLongo
    }
    saida.ponta = dist + fora
    return true
  }
}
