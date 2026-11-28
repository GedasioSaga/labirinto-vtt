import { empacotar, fbm, hash, luz, luzNaInclinacao, LUZ_NO_PLANO, misturar, mod, passoSuave, rgb, valor, type Rgb } from '../ruido'

/**
 * MOSAICO DE ENGRENAGEM (lote L10 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; temas
 * Torre do relógio, Steampunk e Clockpunk): o chão de lajes de pedra escura com as engrenagens de latão embutidas, rente
 * à pedra, como o piso da sala das máquinas de um relojoeiro rico.
 *
 * As lajes têm 2 casas de lado (4 x 4 por ladrilho de 8 casas). Em xadrez, metade delas leva no meio a RODA grande
 * (doze dentes, seis raios, o cubo furado; a pedra aparece entre os raios); onde quatro lajes se encontram, a ROSETA
 * (a engrenagenzinha de oito dentes) cobre a cruz das juntas. Cada roda está girada de um tanto sorteado, e cada laje e
 * cada latão têm o seu tom; o latão é fosco e gasto (o pé passa por cima), com a beira chanfrada que pega a luz de cima
 * à esquerda e o filete escuro de massa em volta.
 *
 * O latão e a pedra ficam perto na luz (~0,46 e ~0,36, o latão em menos de um quinto do chão): o portão da biblioteca
 * (`embutidas.test.ts`, desvio da luz até 0,09) aceita. Cada pixel mede só a laje dele, a roda dela (se tem) e a
 * roseta do canto mais perto: uma distância em coordenadas polares, sem tabela e sem laço sobre as rodas.
 */

const CASAS = 8
const LAJE = 2
/** A meia largura da junta entre as lajes e o chanfro da beira da laje (casas). */
const JUNTA = 0.03
const CHANFRO = 0.07
/** A roda grande: o raio na ponta dos dentes, a altura do dente, o aro, os raios, o cubo e o furo (casas). */
const RODA = { raio: 0.62, dente: 0.1, aro: 0.1, raios: 6, larguraDoRaio: 0.045, cubo: 0.15, furo: 0.055, dentes: 12 } as const
/** A roseta dos cantos. */
const ROSETA = { raio: 0.27, dente: 0.075, furo: 0.07, dentes: 8 } as const
/** A beira do latão: o chanfro que pega a luz e o filete de massa em volta (casas). */
const BEIRA_DO_LATAO = 0.028
const FILETE = 0.018

/** A pedra: cinza-pardo escuro, uma laje um nada mais quente ou mais fria. */
const PEDRA: readonly Rgb[] = [rgb('#5b5752'), rgb('#58544f'), rgb('#5e5953'), rgb('#56534f'), rgb('#5a5551')]
const MASSA: Rgb = rgb('#47433f')
/** O latão fosco, gasto no meio (mais claro onde o pé passa). */
const LATAO: Rgb = rgb('#857049')
const LATAO_GASTO: Rgb = rgb('#9a8659')

/**
 * A distância (casas, negativa dentro) à engrenagem de centro na origem: os dentes (o perfil de platô com rampas), o
 * aro, os raios e o cubo furado; `raios` 0 faz um disco cheio só com o furo.
 */
function distanciaDaEngrenagem(x: number, y: number, raio: number, dente: number, dentes: number, fase: number, raios: number, aro: number, larguraDoRaio: number, cubo: number, furo: number): number {
  const r = Math.hypot(x, y)
  const a = Math.atan2(y, x) - fase
  const setor = (2 * Math.PI) / dentes
  const t = mod(a, setor) / setor
  const perfil = passoSuave(0.12, 0.3, t) * (1 - passoSuave(0.62, 0.8, t))
  const fora = r - (raio - dente + dente * perfil)
  const furoDoCubo = furo - r
  if (raios === 0) return Math.max(fora, furoDoCubo)
  const dentroDoAro = raio - dente - aro
  const anelDoAro = Math.max(fora, dentroDoAro - r)
  const passo = (2 * Math.PI) / raios
  const ao = mod(a + passo / 2, passo) - passo / 2
  const raio_ = Math.max(Math.abs(r * Math.sin(ao)) - larguraDoRaio, r - dentroDoAro - 0.01)
  const doCubo = Math.max(r - cubo, furoDoCubo)
  return Math.min(anelDoAro, Math.max(raio_, furoDoCubo), doCubo)
}

/** A cor do mosaico de engrenagem no ponto (u, v) do ladrilho. */
export function texturaMosaicoDeEngrenagem(u: number, v: number): number {
  const uu = u - Math.floor(u)
  const vv = v - Math.floor(v)
  const x = uu * CASAS
  const y = vv * CASAS
  const i = Math.floor(x / LAJE)
  const j = Math.floor(y / LAJE)
  const lx = x - (i + 0.5) * LAJE
  const ly = y - (j + 0.5) * LAJE
  const [li, lj] = [mod(i, CASAS / LAJE), mod(j, CASAS / LAJE)]
  // A laje: o tom dela, a mancha larga do uso, o grão miúdo e o chanfro da beira com a luz de cima à esquerda.
  const mancha = fbm(uu, vv, 6, 3, 4801) * 0.035
  const grao = (valor(uu * 256, vv * 256, 256, 4802) - 0.5) * 0.03
  let cor = luz(PEDRA[Math.floor(hash(li, lj, 4803) * PEDRA.length) % PEDRA.length], (hash(li, lj, 4804) - 0.5) * 0.05 + mancha + grao)
  const [bx, by] = [LAJE / 2 - Math.abs(lx), LAJE / 2 - Math.abs(ly)]
  const borda = Math.min(bx, by)
  const inclinacao = 0.5 * (1 - passoSuave(JUNTA, JUNTA + CHANFRO, borda))
  const [nx, ny] = bx < by ? [Math.sign(lx), 0] : [0, Math.sign(ly)]
  cor = luz(cor, (luzNaInclinacao(nx * inclinacao, ny * inclinacao) - LUZ_NO_PLANO) * 0.16)
  cor = misturar(cor, luz(MASSA, mancha), 1 - passoSuave(JUNTA * 0.6, JUNTA * 1.3, borda))
  // O latão: a roda grande no meio das lajes em xadrez e a roseta do canto mais perto.
  let d = Number.POSITIVE_INFINITY
  let rx = 0
  let ry = 0
  let gasto = 0
  if ((li + lj) % 2 === 0) {
    d = distanciaDaEngrenagem(lx, ly, RODA.raio, RODA.dente, RODA.dentes, hash(li, lj, 4805) * 2 * Math.PI, RODA.raios, RODA.aro, RODA.larguraDoRaio, RODA.cubo, RODA.furo)
    ;[rx, ry] = [lx, ly]
    gasto = hash(li, lj, 4806)
  }
  const [cx, cy] = [Math.round(x / LAJE) * LAJE, Math.round(y / LAJE) * LAJE]
  const [ox, oy] = [x - cx, y - cy]
  const dRoseta = distanciaDaEngrenagem(ox, oy, ROSETA.raio, ROSETA.dente, ROSETA.dentes, hash(mod(cx, CASAS), mod(cy, CASAS), 4807) * 2, 0, 0, 0, 0, ROSETA.furo)
  if (dRoseta < d) {
    d = dRoseta
    ;[rx, ry] = [ox, oy]
    gasto = hash(mod(cx, CASAS), mod(cy, CASAS), 4808)
  }
  if (d > FILETE + 0.01) return empacotar(cor)
  // O filete escuro de massa em volta do latão, o latão com o tom dele e o chanfro da beira (a normal é a do raio).
  cor = misturar(cor, luz(MASSA, -0.02), 1 - passoSuave(0, FILETE, d))
  const r = Math.hypot(rx, ry) || 1
  const ombro = 0.6 * (1 - passoSuave(0, BEIRA_DO_LATAO, -d))
  const latao = luz(misturar(LATAO, LATAO_GASTO, 0.25 + 0.4 * gasto * passoSuave(0.5, 0.1, r / RODA.raio)), mancha * 0.8 + grao + (luzNaInclinacao((rx / r) * ombro, (ry / r) * ombro) - LUZ_NO_PLANO) * 0.14)
  return empacotar(misturar(cor, latao, 1 - passoSuave(-0.006, 0.004, d)))
}
