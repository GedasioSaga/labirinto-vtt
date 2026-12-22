/**
 * AS VERSÕES DO TAPETE REDONDO (22/12/2026). As quatro têm a mesma pegada e o mesmo tecido, e cada uma se separa das
 * outras a 25% de zoom por uma coisa grande:
 *
 * - LISO (a de sempre, `tapeteRedondo.ts`): o disco de uma cor com o aro claro e a franja.
 * - DE TRANÇA: os cordões trançados em rodas, do meio para a beira, com rodas claras e escuras. Não tem franja: a
 *   trança já fecha a beira.
 * - COM O SOL: o disco do sol e os raios, um comprido e um curto, cosidos por cima do pano, e os dentinhos em volta.
 * - COM A LUA: a lua minguante e as estrelas cosidas no pano, com a beira mais funda e pontos claros nela.
 *
 * O emblema é um retalho cosido (sobe um fio de sombra no pano), não uma pintura: é a sombrinha dele que diz que é pano.
 */
import { hash, misturar, type Rgb } from '../../../ruido'
import { anel, elipse, poligono, type Forma, type Ponto } from '../formas'
import { ruido, type Cena, type Textura } from '../motor'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { cobre, tingir } from '../tapete'
import { escalar, luzDaCor, LUZ_X, LUZ_Y, segurarLuz, TETO_COM_CHANFRO, VOLTA, type Filete } from '../apoioDosTapetes'
import { comecarDisco, porCorpoDoDisco, texDoDisco, type DiscoDoTapete } from '../tapeteRedondo'
import type { VersoesDesenhadas } from '.'

// ---------- de trança ----------

/** A largura de uma roda de trança e o comprimento de um gomo dela (px). */
const RODA = 6.4
const GOMO = 6
/** Quanto o gomo se inclina da beira ao meio da trança, em gomos. */
const INCLINACAO = 0.62
/** O canal mais claro da trança: a palha clara acima disto virava amarelo puro. */
const TETO_DA_TRANCA = 224
/** O tom de cada roda, da beira para o meio: 0 = o tecido, 1 = claro, -1 = fundo. */
const TONS_DAS_RODAS: readonly number[] = [-1, -1, 1, 0, 0, 1, -1, 0, 0, 1, 0, -1, 0]

function texTranca(d: DiscoDoTapete): Textura {
  const rodas = Math.max(3, Math.round(d.raio / RODA))
  const largura = d.raio / rodas
  const kx = d.raio / d.rx
  const ky = d.raio / d.ry
  const claro = misturar(d.tons.campo, d.tons.fio, 0.8)
  return (_u, _v, x, y, _p, s, S) => {
    const X = x * kx
    const Y = y * ky
    const r = Math.hypot(X, Y)
    const roda = Math.min(rodas - 1, Math.floor(r / largura))
    const v = (r / largura - roda) * 2 - 1
    const deFora = rodas - 1 - roda
    const tom = TONS_DAS_RODAS[deFora % TONS_DAS_RODAS.length]
    if (tom !== 0) tingir(s, tom > 0 ? claro : d.tons.fundo, 1)
    // Os gomos: duas metades em V, desencontradas meio gomo, como a trança vista de cima.
    const gomos = Math.max(4, Math.round((VOLTA * (roda + 0.5) * largura) / GOMO))
    const sentido = roda % 2 === 0 ? 1 : -1
    const ao = (Math.atan2(Y, X) / VOLTA + hash(roda, 3, 71)) * gomos * sentido + (v > 0 ? 0.5 : 0) + Math.abs(v) * INCLINACAO
    const k = Math.floor(ao)
    const f = ao - k
    const cheio = Math.sin(f * Math.PI)
    const id = ((k % gomos) + gomos) % gomos
    s[3] += (hash(id, roda * 2 + (v > 0 ? 1 : 0), 72) - 0.5) * 0.16
    // O sulco entre os gomos e entre as rodas, e o lombo da trança virado para a luz.
    s[3] += (cheio - 0.62) * 0.26 - 0.24 * Math.max(0, Math.abs(v) - 0.72) / 0.28
    if (r > 0) s[3] += v * ((X / r) * LUZ_X + (Y / r) * LUZ_Y) * 0.13
    s[3] += ruido(x * 0.045 + 3, y * 0.045) * 0.12 + (S > 1.4 ? ruido(x * 1.3, y * 1.3) * 0.06 : 0)
    segurarLuz(s, deFora === 0 ? TETO_COM_CHANFRO : TETO_DA_TRANCA)
  }
}

const montarDeTranca: MontarMovel = (c, cena) => {
  const d = comecarDisco(c, cena, false)
  porCorpoDoDisco(c, cena, d, texTranca(d))
}

// ---------- os emblemas ----------

/** O ouro velho do bordado, e o castanho fundo para o tecido que já é claro (o linho e o ocre). */
const OURO: Rgb = [216, 184, 114]
const FUNDO_DO_CLARO: Rgb = [112, 66, 48]
/** Acima desta luz o tecido é claro demais para um emblema claro: no ocre o sol de ouro sumia. */
const LUZ_DO_TECIDO_CLARO = 0.25

/** A cor do retalho: clara no tecido fundo, funda no tecido claro. */
function corDoEmblema(base: Rgb): Rgb {
  return luzDaCor(base) > LUZ_DO_TECIDO_CLARO ? misturar(base, FUNDO_DO_CLARO, 0.62) : misturar(base, OURO, 0.88)
}

/** O ponto cheio do bordado, em voltas ao redor de (cx, cy): só se vê de perto. */
function texBordado(cx: number, cy: number): Textura {
  return (_u, _v, x, y, _p, s, S) => {
    if (S > 1.4) s[3] += Math.sin(Math.hypot(x - cx, y - cy) * 2.7) * 0.035
    s[3] += ruido(x * 0.2 + 7, y * 0.2) * 0.12
    segurarLuz(s, TETO_COM_CHANFRO)
  }
}

function coser(c: ContextoDoMovel, cena: Cena, forma: Forma, rgb: Rgb, cx = 0, cy = 0): void {
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb }, { bisel: 0.8, contorno: 0.14, textura: texBordado(cx, cy), projeta: { dist: 1, forca: 0.26, suave: 0.9 } }))
}

/** Os raios do sol: triângulos em volta, um comprido e um curto, medidos dobrando o círculo num gomo só. */
function raiosDoSol(raios: number, pe: number, comprido: number, curto: number, meia: number): Forma {
  const gomo = VOLTA / raios
  return {
    b: [-comprido, -comprido, comprido, comprido],
    d(x, y) {
      const r = Math.hypot(x, y)
      const a = Math.atan2(y, x) / gomo
      const k = Math.round(a)
      const delta = (a - k) * gomo
      const ponta = (k & 1) === 0 ? comprido : curto
      const largo = (k & 1) === 0 ? meia : meia * 0.8
      const t = r * Math.cos(delta) - pe
      const e = Math.abs(r * Math.sin(delta))
      const L = ponta - pe
      const lado = (t * largo + (e - largo) * L) / Math.hypot(largo, L)
      return Math.max(lado, -t)
    },
  }
}

const RAIOS = 16
const DENTES_POR_VOLTA = 0.17
const FILETES_DO_SOL: readonly Filete[] = [
  { a: 4.2, meia: 0.7, forca: 0.95 },
  { a: 12.4, meia: 0.6, forca: 0.8 },
]

const montarComSol: MontarMovel = (c, cena) => {
  const d = comecarDisco(c, cena, true)
  const R = d.raio
  const cor = corDoEmblema(d.tons.campo)
  const dentes = Math.max(12, Math.round((VOLTA * (R - 8)) / (R * DENTES_POR_VOLTA)))
  // Os dentinhos entre os dois filetes: o pé no fio de fora, a ponta para o meio.
  const denteado = (x: number, y: number, dentro: number, s: Float32Array, S: number): void => {
    if (dentro < 4.2 || dentro > 12.4) return
    const a = (Math.atan2(y / d.ry, x / d.rx) / VOLTA) * dentes
    const f = Math.abs(a - Math.round(a)) * 2
    tingir(s, d.tons.fio, cobre((f - 1 + (dentro - 4.6) / 6.4) * 3.2, S) * 0.85)
  }
  porCorpoDoDisco(c, cena, d, texDoDisco(d, FILETES_DO_SOL, denteado))
  coser(c, cena, raiosDoSol(RAIOS, R * 0.29, R * 0.66, R * 0.5, R * 0.062), cor)
  coser(c, cena, elipse(0, 0, R * 0.25, R * 0.25), cor)
  // O aro do pano por dentro do disco: sem ele o meio lia como um botão.
  cena.partes.push(c.peca(anel(0, 0, R * 0.19, R * 0.19, R * 0.15, R * 0.15), { classe: 'liso', rgb: d.tons.campo }, { bisel: 0, contorno: 0.2 }))
}

/** A estrela de cinco pontas. */
function estrela(cx: number, cy: number, raio: number, giro: number): Forma {
  const pontos: Ponto[] = []
  for (let i = 0; i < 10; i += 1) {
    const a = giro + (i * VOLTA) / 10
    const r = i % 2 === 0 ? raio : raio * 0.46
    pontos.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r])
  }
  return poligono(pontos)
}

/** A lua minguante: o disco menos outro disco, puxado para o lado aberto. */
function minguante(cx: number, cy: number, r: number, vaoX: number, vaoY: number, rVao: number): Forma {
  return {
    b: [cx - r, cy - r, cx + r, cy + r],
    d: (x, y) => Math.max(Math.hypot(x - cx, y - cy) - r, rVao - Math.hypot(x - vaoX, y - vaoY)),
  }
}

/** As estrelas da lua, em frações do raio: [x, y, tamanho, giro]. */
const ESTRELAS: readonly (readonly [number, number, number, number])[] = [
  [0.27, -0.08, 0.135, 0.3],
  [0.05, -0.36, 0.085, 0.9],
  [0.43, 0.29, 0.075, 0.1],
]
const BEIRA_DA_LUA = 11
const FILETES_DA_LUA: readonly Filete[] = [{ a: BEIRA_DA_LUA, meia: 0.75, forca: 0.95 }]

const montarComLua: MontarMovel = (c, cena) => {
  const d = comecarDisco(c, cena, true)
  const R = d.raio
  const cor = corDoEmblema(d.tons.campo)
  const pontos = Math.max(10, Math.round((VOLTA * (R - 5.6)) / 9.5))
  const funda = escalar(d.tons.campo, 0.8)
  // A beira mais funda com os pontos claros: o céu da noite em volta da lua.
  const beira = (x: number, y: number, dentro: number, s: Float32Array, S: number): void => {
    tingir(s, funda, cobre(dentro - BEIRA_DA_LUA, S))
    if (dentro > BEIRA_DA_LUA) return
    const a = (Math.atan2(y / d.ry, x / d.rx) / VOLTA) * pontos
    const ao = ((a - Math.round(a)) * VOLTA * (R - 5.6)) / pontos
    tingir(s, d.tons.fio, cobre(Math.hypot(ao, dentro - 5.8) - 1.5, S) * 0.95)
  }
  porCorpoDoDisco(c, cena, d, texDoDisco(d, FILETES_DA_LUA, beira))
  coser(c, cena, minguante(-R * 0.09, R * 0.03, R * 0.47, R * 0.13, -R * 0.1, R * 0.4), cor, -R * 0.09, R * 0.03)
  for (const [x, y, r, giro] of ESTRELAS) coser(c, cena, estrela(x * R, y * R, r * R, giro), cor, x * R, y * R)
}

export const versoesDoTapeteRedondo: VersoesDesenhadas = {
  tranca: montarDeTranca,
  sol: montarComSol,
  lua: montarComLua,
}
