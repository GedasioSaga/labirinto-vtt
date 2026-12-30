import { empacotar, fbm, hash, luz, misturar, mod, passoSuave, rgb, valor, type Rgb } from '../ruido'
import { ateALinha, CASAS, comRelevo, formaDoChao, LATAO, LATAO_FUNDO, LATAO_GASTO, metal, naVolta } from './_chaosDeMaquina'

/**
 * MOSAICO DO CÉU (30/12/2026, bases no céu): o piso nobre das plataformas. Na primeira forma, medalhões de 4 x 4 casas com o sol de doze raios em
 * latão e pedra azul-ardósia, dentro de um aro; na segunda, escamas de pedra em leque, com o contorno de latão. As pedrinhas têm o tom de cada
 * uma, e o latão é velho e rente: o desenho aparece sem brilhar.
 */

const ARDOSIA: readonly Rgb[] = [rgb('#4d5866'), rgb('#525c69'), rgb('#48535f'), rgb('#56606b')]
const PEDRA: readonly Rgb[] = [rgb('#7b766b'), rgb('#746f66'), rgb('#827c6f')]
const MASSA: Rgb = rgb('#3c3d42')
const MEDALHAO = 4
const RAIOS = 12
/** Os aros do medalhão, em casas do centro. */
const AROS = [0.34, 1.18, 1.72] as const
const ARO = 0.035
const PEDRINHA = 0.4

const deUma = (cores: readonly Rgb[], n: number, uu: number, vv: number): Rgb =>
  luz(cores[Math.floor(hash(n, 1, 5321) * cores.length) % cores.length] ?? cores[0], (hash(n, 2, 5322) - 0.5) * 0.1 + fbm(uu, vv, 9, 3, 5323) * 0.05 + (valor(uu * 320, vv * 320, 320, 5324) - 0.5) * 0.04)

/** O contorno de latão na linha a `d` casas, com a luz de um lado. */
function comFio(c: Rgb, d: number, meia: number, nx: number, ny: number, uu: number, vv: number, n: number): Rgb {
  const longe = Math.abs(d)
  if (longe > meia + 0.03) return c
  const lado = d > 0 ? 1 : -1
  const latao = comRelevo(metal(LATAO, LATAO_GASTO, uu, vv, n, 0.7), nx * lado * 0.6, ny * lado * 0.6, 0.3)
  return misturar(latao, longe > meia ? luz(c, -0.22) : LATAO_FUNDO, passoSuave(meia * 0.75, meia + 0.012, longe))
}

function raios(u: number, v: number): number {
  const [uu, vv] = [naVolta(u), naVolta(v)]
  const [x, y] = [uu * CASAS, vv * CASAS]
  const [i, j] = [Math.floor(x / MEDALHAO), Math.floor(y / MEDALHAO)]
  const [dx, dy] = [x - (i + 0.5) * MEDALHAO, y - (j + 0.5) * MEDALHAO]
  const r = Math.max(1e-6, Math.hypot(dx, dy))
  const [nx, ny] = [dx / r, dy / r]
  const setor = (2 * Math.PI) / RAIOS
  const a = Math.atan2(dy, dx)
  const k = mod(Math.round(a / setor), RAIOS)
  const daPonta = Math.abs(ateALinha(a, setor)) * r
  const n = i * 7 + j * 13
  let c: Rgb
  if (r > AROS[2]) {
    // Fora do aro, pedrinhas quadradas em fiada.
    const [px, py] = [Math.floor(x / PEDRINHA), Math.floor(y / PEDRINHA)]
    c = misturar(deUma(PEDRA, px + py * 32, uu, vv), MASSA, 0.5 * passoSuave(0.034, 0.006, Math.min(Math.abs(ateALinha(x, PEDRINHA)), Math.abs(ateALinha(y, PEDRINHA)))))
  } else {
    // O raio afina do aro de dentro para o de fora; entre dois raios fica a ardósia, cortada em anéis.
    const meia = 0.2 * (1 - passoSuave(AROS[0], AROS[1] + 0.16, r)) + 0.012
    const anelDaPedra = Math.floor(r / 0.28)
    c = deUma(ARDOSIA, k + anelDaPedra * 16 + n * 99, uu, vv)
    c = misturar(c, MASSA, 0.6 * passoSuave(0.03, 0.006, Math.min(Math.abs(ateALinha(r, 0.28)), r > 0.5 ? Math.abs(ateALinha(a + setor / 2, setor)) * r : 9)))
    if (r > AROS[1]) c = misturar(c, deUma(PEDRA, k * 3 + n, uu, vv), (k + anelDaPedra) % 2 === 0 ? 0.85 : 0)
    if (r > AROS[0] && r < AROS[1] + 0.12 && daPonta < meia + 0.02) {
      const lado = ateALinha(a, setor) > 0 ? 1 : -1
      c = misturar(luz(metal(LATAO, LATAO_GASTO, uu, vv, k + n, 0.6), lado * (nx - ny) * 0.09), LATAO_FUNDO, passoSuave(meia - 0.02, meia + 0.012, daPonta) * 0.9)
    }
    if (r < AROS[0]) c = misturar(metal(LATAO, LATAO_GASTO, uu, vv, n, 0.8), luz(LATAO_FUNDO, 0.05), 0.55 * passoSuave(0.2, 0.17, r))
  }
  for (const aro of AROS) c = comFio(c, r - aro, ARO, nx, ny, uu, vv, n)
  return empacotar(c)
}

/** A escama cabe cinco vezes na largura do ladrilho e tem três anéis de pedra. */
const ESCAMA = 1.6
const ANEL = 0.26
function escamas(u: number, v: number): number {
  const [uu, vv] = [naVolta(u), naVolta(v)]
  const [x, y] = [uu * CASAS, vv * CASAS]
  // A escama de baixo cobre a de cima: a primeira roda que alcança o ponto, da fiada mais baixa para a mais alta, é a que aparece.
  const passoY = ESCAMA / 2
  let c: Rgb = MASSA
  for (let k = Math.ceil(y / passoY); k >= Math.floor(y / passoY) - 1; k -= 1) {
    const desvio = mod(k, 2) * (ESCAMA / 2)
    const m = Math.round((x - desvio) / ESCAMA)
    const [dx, dy] = [x - m * ESCAMA - desvio, y - k * passoY]
    const r = Math.hypot(dx, dy)
    if (r > ESCAMA / 2) continue
    const n = mod(m, CASAS / ESCAMA) + mod(k, CASAS / passoY) * 32
    const anelDela = Math.floor(r / ANEL)
    c = deUma((n * 7 + anelDela) % 5 === 0 ? PEDRA : ARDOSIA, n * 4 + anelDela, uu, vv)
    c = misturar(c, MASSA, 0.45 * passoSuave(0.032, 0.005, Math.min(Math.abs(ateALinha(r, ANEL)), Math.abs(ateALinha(Math.atan2(dy, dx), 0.62)) * r)))
    c = luz(c, 0.12 * (0.5 - r / ESCAMA))
    c = comFio(c, r - ESCAMA / 2 + 0.03, 0.026, dx / Math.max(r, 1e-6), dy / Math.max(r, 1e-6), uu, vv, n)
    break
  }
  return empacotar(c)
}

const forma = formaDoChao('mosaico-do-ceu', 'Mosaico do céu')
export const textura = forma('mosaico-do-ceu', 'Raios', raios)
export const emEscamas = forma('mosaico-do-ceu-escamas', 'Escamas', escamas)
