/**
 * A CIDADE GRANDE: umas 3.000 casas em 520 x 520 quadrados, para ver se a conta e o desenho aguentam. É feita com os
 * mesmos gestos do mestre, um por vez: cada `yield` é uma cidade inteira, e a página mostra uma por quadro.
 */
import { mistura, sorte } from './contas.js'
import { criarEstado, porBairro, porMuralha, porPraca, porRua } from './cidade.js'

const LADO = 520
const VOLTA = Math.PI * 2
/** Até onde vai cada coroa de bairros, da praça para a muralha, em fração do raio. */
const COROAS = [0.34, 0.67, 1]
const AVENIDAS = 8

export function* cidadeGrande(semente) {
  const q = (k) => sorte(semente, 9, k) - 0.5
  const meio = LADO / 2
  /** Ponto na direção `a`, na fração `f` do raio: um quadrado bem arredondado, com ondas. */
  const em = (a, f) => {
    const onda = 1 + q(1) * 0.08 * Math.sin(2 * a + q(2) * VOLTA) + q(3) * 0.08 * Math.sin(3 * a + q(4) * VOLTA)
    const r = 241 * f * onda * (Math.abs(Math.cos(a)) ** 3.2 + Math.abs(Math.sin(a)) ** 3.2) ** (-1 / 3.2)
    return [meio + Math.cos(a) * r, meio + Math.sin(a) * r]
  }
  const volta = (f, n, treme = 0) => {
    const p = Array.from({ length: n }, (_, k) => em((k / n) * VOLTA, f + q(100 + k) * treme))
    return [...p, p[0]]
  }
  const largo = (x, y, raio, k) => Array.from({ length: 6 }, (_, i) => [x + Math.cos((i / 6) * VOLTA + q(k)) * raio * (1 + q(k + i) * 0.3), y + Math.sin((i / 6) * VOLTA + q(k)) * raio * (1 + q(k + 9 + i) * 0.3)])

  let e = criarEstado(LADO, LADO, semente)
  e = porPraca(e, largo(meio, meio, 15, 20)).estado
  for (let k = 0; k < 4; k += 1) e = porPraca(e, largo(...em(((k + 0.5) / 4) * VOLTA + q(40 + k) * 0.3, 0.5), 9, 50 + k * 20)).estado
  yield e

  const giro = q(5) * 0.5
  for (let k = 0; k < AVENIDAS; k += 1) {
    const a = giro + (k / AVENIDAS) * VOLTA + q(60 + k) * 0.16
    const larga = k % 2 === 0
    // As quatro largas saem da cidade; as outras morrem na última coroa.
    const fim = larga ? [em(a, 1.35).map((v) => Math.min(LADO, Math.max(0, v)))] : []
    e = porRua(e, [em(a, larga ? 0.07 : COROAS[0]), em(a + q(70 + k) * 0.14, 0.5), em(a, larga ? 1.06 : 0.95), ...fim], { largura: larga ? 4 : 3 }).estado
  }
  for (const f of COROAS.slice(0, 2)) e = porRua(e, volta(f, 18, 0.03), { largura: 3.5 }).estado
  for (const f of [0.19, 0.51, 0.84]) e = porRua(e, volta(f, 22, 0.05), { largura: 2.5, chao: 'cascalho' }).estado
  yield e

  const arco = (a0, a1, f) => Array.from({ length: 15 }, (_, k) => em(mistura(a0, a1, k / 14), f))
  const paletas = ['vinho', 'barro', 'palha', 'barro', 'ardosia', 'barro', 'musgo', 'barro', 'vinho', 'ardosia', 'palha', 'barro', 'vinho']
  const bairros = [volta(COROAS[0], 24).slice(0, -1)]
  for (const [coroa, quantos] of [[1, 4], [2, 8]]) {
    for (let k = 0; k < quantos; k += 1) {
      const [a0, a1] = [giro + (k / quantos) * VOLTA, giro + ((k + 1) / quantos) * VOLTA]
      bairros.push([...arco(a0, a1, COROAS[coroa]), ...arco(a1, a0, COROAS[coroa - 1])])
    }
  }
  for (const [k, contorno] of bairros.entries()) {
    e = porBairro(e, contorno, { semente: semente + k, paleta: paletas[k % paletas.length], escolhas: { tamanho: k ? 0.12 : 0.5, aperto: 1 } }).estado
    yield e
  }
  e = porMuralha(e, volta(1.045, 26), { largura: 2.5, cadaTorre: 26 }).estado
  yield e
}
