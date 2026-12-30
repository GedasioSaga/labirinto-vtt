import { empacotar, fbm, hash, luz, misturar, mod, passoSuave, rgb, valor, type Rgb } from '../ruido'
import { ateALinha, CASAS, comRelevo, formaDoChao, LATAO, LATAO_GASTO, metal, naVolta } from './_chaosDeMaquina'

/**
 * PEDRA DO CÉU (30/12/2026, bases no céu): a laje clara e gasta de um terraço ao vento, com o tom de cada pedra um nada diferente e as juntas
 * limpas de terra. Na primeira forma as lajes são grandes e desencontradas, de tamanhos sorteados; na segunda correm em fiadas estreitas, com um
 * filete de latão a cada quatro casas.
 */

const CLARAS: readonly Rgb[] = [rgb('#a5a197'), rgb('#9d9a92'), rgb('#aba699'), rgb('#999894'), rgb('#a39c8f')]
const JUNTA: Rgb = rgb('#5e5c5b')
const CASA_DA_JUNTA = 0.03
const FILETE = 0.05
/** Quanto a junta escurece entre as lajes grandes; nas fiadas há o quádruplo delas, e ela é mais leve. */
const JUNTA_CHEIA = 0.85

function pedra(uu: number, vv: number, dx: number, dy: number, beiraX: number, beiraY: number, n: number, forca = JUNTA_CHEIA): Rgb {
  const beira = Math.min(beiraX, beiraY)
  let c = luz(CLARAS[Math.floor(hash(n, 1, 5301) * CLARAS.length) % CLARAS.length] ?? CLARAS[0], (hash(n, 2, 5302) - 0.5) * 0.08 + fbm(uu, vv, 7, 3, 5303) * 0.05 + fbm(uu, vv, 40, 3, 5304) * 0.05 + (valor(uu * 320, vv * 320, 320, 5305) - 0.5) * 0.035)
  // A beira gasta pelo vento: larga, macia, com a luz de cima à esquerda.
  const queda = passoSuave(CASA_DA_JUNTA + 0.09, CASA_DA_JUNTA, beira) * 0.7 * (forca / JUNTA_CHEIA)
  c = beiraX < beiraY ? comRelevo(c, -Math.sign(dx) * queda, 0, 0.3) : comRelevo(c, 0, -Math.sign(dy) * queda, 0.3)
  // Uma pedra em cada cinco tem a rachadura de fora a fora.
  if (hash(n, 5, 5306) > 0.8) c = misturar(c, JUNTA, 0.7 * passoSuave(0.022, 0.006, Math.abs(dy * 0.5 + dx * (hash(n, 6, 5307) - 0.5) + fbm(uu, vv, 26, 3, 5308) * 0.12)))
  return misturar(c, JUNTA, passoSuave(CASA_DA_JUNTA, CASA_DA_JUNTA * 0.4, beira) * forca)
}

/** As lajes grandes: módulos de 2 x 2 casas, cada um inteiro ou partido em dois, em pé ou deitado. */
function lajes(u: number, v: number): number {
  const [uu, vv] = [naVolta(u), naVolta(v)]
  const [x, y] = [uu * CASAS, vv * CASAS]
  const j = Math.floor(y / 2)
  const xs = x + (j % 2)
  const i = mod(Math.floor(xs / 2), CASAS / 2)
  const [lx, ly] = [mod(xs, 2), mod(y, 2)]
  const jeito = Math.floor(hash(i, j, 5309) * 3)
  const [w, h] = jeito === 1 ? [1, 2] : jeito === 2 ? [2, 1] : [2, 2]
  const [a, b] = [Math.floor(lx / w), Math.floor(ly / h)]
  const [dx, dy] = [lx - (a + 0.5) * w, ly - (b + 0.5) * h]
  return empacotar(pedra(uu, vv, dx, dy, w / 2 - Math.abs(dx), h / 2 - Math.abs(dy), i * 16 + j * 64 + a * 2 + b))
}

function fiadas(u: number, v: number): number {
  const [uu, vv] = [naVolta(u), naVolta(v)]
  const [x, y] = [uu * CASAS, vv * CASAS]
  const j = Math.floor(y / 0.5)
  const xs = x + (j % 2) * 0.5 + (Math.floor(j / 4) % 2) * 0.25
  const i = mod(Math.floor(xs), CASAS)
  const [dx, dy] = [mod(xs, 1) - 0.5, y - (j + 0.5) * 0.5]
  let c = pedra(uu, vv, dx, dy, 0.5 - Math.abs(dx), 0.25 - Math.abs(dy), i + j * 16, 0.54)
  const a = ateALinha(y, 4)
  if (Math.abs(a) < FILETE + 0.02) c = misturar(comRelevo(metal(LATAO, LATAO_GASTO, uu, vv, j, 0.6), 0, passoSuave(FILETE * 0.4, FILETE, Math.abs(a)) * (a > 0 ? -1 : 1), 0.4), JUNTA, passoSuave(FILETE - 0.012, FILETE + 0.008, Math.abs(a)) * 0.9)
  return empacotar(c)
}

const forma = formaDoChao('pedra-do-ceu', 'Pedra do céu')
export const textura = forma('pedra-do-ceu', 'Lajes', lajes)
export const emFiadas = forma('pedra-do-ceu-fiadas', 'Fiadas', fiadas)
