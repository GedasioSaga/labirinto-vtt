/**
 * O TELHADO DE ARDÓSIA do sobrado: as três águas à vista, o que falta nelas, a pedra que escorregou e o remendo de chapa.
 *
 * A ardósia é de verdade em três coisas: as fiadas são altas no beiral e baixas na cumeeira (quem cobre sobe das pedras
 * grandes às pequenas); cada pedra tem a sua largura, o seu comprimento e o seu tom; e a de cima cai por cima da de
 * baixo, com a sombra dela. Nenhuma fiada sai em linha reta e nem toda junta aparece: com todas iguais, o telhado virava
 * parede de blocos.
 */
import { hash, type Rgb } from '../../../ruido'
import { batida, escorrido, FERRUGEM, sujar, tingir as tingirFerro } from '../canhaoColossal'
import { poligono, type Ponto } from '../formas'
import { ruido } from '../motor'
import { acharPedra, PEDRA, pintarPedra, suave, tingir, type TomDaPedra } from '../pedraDeMuralha'
import { MADEIRA, SOTAO, type Obra } from './obra'

/** A altura de partida de uma fiada e a largura de partida de uma pedra, em casas, na água da frente e nas dos lados. */
const FIADA = 0.168
const ARDOSIA = 0.37
const FIADA_DO_LADO = 0.112
const ARDOSIA_DO_LADO = 0.3
/** Quanto as fiadas e as pedras encolhem do beiral à cumeeira: 0 = todas iguais. */
const AFINA = 0.3
const ESTREITA = 0.34
/** Quanto uma pedra passa da linha da fiada, no máximo, em fração da largura de partida. */
const SOBRA = 0.13
/** A pedra que veio de outra pedreira: a arroxeada e a que puxa para o verde. */
const ARDOSIA_ROXA: Rgb = [0x4c, 0x46, 0x66]
const ARDOSIA_VERDE: Rgb = [0x45, 0x5a, 0x6c]

/** As fiadas de uma água: quantas são e onde cada uma começa, de 0 (o beiral) a 1 (a cumeeira). */
interface Fiadas {
  readonly quantas: number
  readonly comeca: Float64Array
}

function novasFiadas(quantas: number): Fiadas {
  const comeca = new Float64Array(quantas + 1)
  for (let r = 0; r <= quantas; r += 1) comeca[r] = (AFINA - 1 + Math.sqrt((1 - AFINA) ** 2 + (4 * AFINA * r) / quantas)) / (2 * AFINA)
  return { quantas, comeca }
}

/** A água que está sendo pintada: as fiadas, o comprimento dela na tela (px), a largura da pedra (px) e o sorteio. */
interface Agua {
  readonly fiadas: Fiadas
  readonly alto: number
  readonly passo: number
  readonly sal: number
}

/** O que a última busca achou: a fiada, a pedra, px até as duas juntas, px acima da beira dela e px abaixo da de cima. */
const ACHADA = new Float64Array(6)

/** Acha a ardósia do ponto a `q` do beiral (0 a 1) e `a` px ao longo da fiada. Escreve em `ACHADA`, sem alocar. */
function acharArdosia(agua: Agua, q: number, a: number): void {
  const { fiadas, alto, passo, sal } = agua
  const { quantas, comeca } = fiadas
  let r = Math.floor(quantas * ((1 - AFINA) * q + AFINA * q * q))
  r = r < 0 ? 0 : r >= quantas ? quantas - 1 : r
  const maisSobra = SOBRA * passo
  let abaixo = (comeca[r + 1] - q) * alto
  if (r + 1 < quantas && abaixo < maisSobra) {
    // Perto da linha ainda pode ser a pedra de cima, que cai por cima desta.
    acharPedra(a, passo * (1 - (ESTREITA * (r + 1)) / quantas), sal + r + 1)
    const sobra = maisSobra * hash(PEDRA[2], r + 1, sal + 62)
    if (abaixo < sobra) {
      ACHADA[0] = r + 1
      ACHADA[1] = PEDRA[2]
      ACHADA[2] = PEDRA[0]
      ACHADA[3] = PEDRA[1]
      ACHADA[4] = sobra - abaixo
      ACHADA[5] = 99
      return
    }
    abaixo -= sobra
  }
  acharPedra(a, passo * (1 - (ESTREITA * r) / quantas), sal + r)
  ACHADA[0] = r
  ACHADA[1] = PEDRA[2]
  ACHADA[2] = PEDRA[0]
  ACHADA[3] = PEDRA[1]
  ACHADA[4] = (q - comeca[r]) * alto + maisSobra * hash(PEDRA[2], r, sal + 62)
  ACHADA[5] = abaixo
}

/** Pinta a pedra que está em `ACHADA`. `m` = o tom da água naquele ponto (-1 a 1); `k` = px da unidade das grossuras. */
function pintarArdosia(s: Float32Array, tom: TomDaPedra, x: number, y: number, m: number, k: number, sal: number): void {
  const r = ACHADA[0]
  const pedra = ACHADA[1]
  const daJunta = ACHADA[2]
  const ateAJunta = ACHADA[3]
  const deBaixo = ACHADA[4]
  const daDeCima = ACHADA[5]
  const dela = hash(pedra, r, sal + 63)
  const outra = hash(pedra, r, sal + 64)
  // O tom de cada pedra, com umas poucas bem mais claras ou mais escuras, e a inclinação com que ela assentou.
  let t = m + (dela - 0.5) * 0.6 + (dela > 0.94 ? 0.55 : dela < 0.06 ? -0.5 : 0)
  t += (daJunta / (daJunta + ateAJunta) - 0.5) * (outra - 0.5) * 0.9
  // A lasca corre de través: é como a ardósia racha.
  t += ruido(x * 0.1 + pedra * 3.1, y * 0.55 + r * 7.3) * 0.55
  pintarPedra(s, tom, t)
  if (outra < 0.15) tingir(s, ARDOSIA_ROXA, 0.4)
  else if (outra > 0.92) tingir(s, ARDOSIA_VERDE, 0.26)
  let luz = 0
  // A sombra da pedra de cima, a junta e a beira de baixo, que é grossa, quebrada e pega luz.
  if (daDeCima < 0.95 * k) luz -= 0.34
  else if (daDeCima < 3.4 * k) luz -= 0.22 * (1 - (daDeCima - 0.95 * k) / (2.45 * k))
  const justa = hash(pedra, r, sal + 67) < 0.3
  if (daJunta < 0.75 * k) luz -= justa ? 0.06 : 0.32
  else if (daJunta < 1.7 * k) luz += justa ? 0 : 0.07
  else if (ateAJunta < 0.9 * k) luz -= 0.08
  if (deBaixo < 0.9 * k) luz += 0.04 + 0.34 * outra * (m > 0 ? 1 : 0.6)
  // O canto que quebrou: falta um triângulo, e ali se vê a sombra.
  const canto = 5 * k * (hash(pedra, r, sal + 65) - 0.66)
  if (canto > 0 && deBaixo + (dela < 0.5 ? daJunta : ateAJunta) < canto * 2.6) luz -= 0.36
  s[3] += luz
}

/** Onde faltam pedras: o ponto do telhado (`noTelhado`) e o raio, em casas. */
export type Buraco = readonly [number, number, number]

interface BuracoEmPx {
  readonly x: number
  readonly y: number
  readonly raio: number
}

/** De quanto em quanto há um caibro por baixo das ripas, e a grossura dele, em casas. */
const ENTRE_CAIBROS = 0.46
const CAIBRO = 0.062

/** Onde falta pedra: o escuro do sótão, os caibros que sobem e a ripa de cada fiada por cima deles. Devolve se pintou. */
function pintarBuraco(s: Float32Array, o: Obra, agua: Agua, buracos: readonly BuracoEmPx[], x: number, y: number, q: number): boolean {
  const r = ACHADA[0]
  const { comeca } = agua.fiadas
  for (const b of buracos) {
    // A distância vai do meio da pedra: ela falta inteira ou não falta.
    const dx = (x + (ACHADA[3] - ACHADA[2]) / 2 - b.x) / (b.raio * 1.5)
    const dy = (o.beiral - ((comeca[r] + comeca[r + 1]) / 2) * agua.alto - b.y) / b.raio
    if (dx * dx + dy * dy > 0.75 + 0.5 * hash(ACHADA[1], r, agua.sal + 66)) continue
    const k = o.gl / 56
    const passo = x / (ENTRE_CAIBROS * o.gl)
    const noCaibro = (passo - Math.floor(passo)) * ENTRE_CAIBROS
    const daRipa = (q - comeca[r]) * agua.alto - 3.6 * k
    // A pedra de cima, que ficou no lugar, faz sombra dentro do buraco.
    const naSombra = ACHADA[5] < 2.6 * k ? 0.8 : 0
    if (daRipa > -1.15 * k && daRipa < 1.15 * k) {
      s[0] = MADEIRA[0]
      s[1] = MADEIRA[1]
      s[2] = MADEIRA[2]
      s[3] = -0.1 + ruido(x * 0.07 + r * 5, y * 0.7) * 0.5 + (daRipa > 0.3 * k ? 0.14 : daRipa < -0.5 * k ? -0.14 : 0) - naSombra * 0.2
    } else if (noCaibro < CAIBRO) pintarPedra(s, SOTAO, (noCaibro < CAIBRO * 0.3 ? 0.7 : 0) - naSombra + ruido(x * 0.5, y * 0.06) * 0.5 - (daRipa < 0 && daRipa > -3.4 * k ? 0.7 : 0))
    else pintarPedra(s, SOTAO, -0.75 - naSombra)
    return true
  }
  return false
}

/** As três águas à vista, numa peça só. */
export function telhado(o: Obra, buracos: readonly Buraco[]): void {
  const { x0, x1, cume, ombro, beiral, ca, cb, g, gl, tons, sal } = o
  const alto = beiral - cume
  const k = gl / 56
  const sobe = (ombro + beiral) / 2 - cume
  const fiadasDoLado = novasFiadas(Math.max(5, Math.round((ca - x0) / (FIADA_DO_LADO * gl))))
  const daFrente: Agua = { fiadas: novasFiadas(Math.max(6, Math.round(alto / (FIADA * gl)))), alto, passo: ARDOSIA * gl, sal: 11 + sal }
  const daEsquerda: Agua = { fiadas: fiadasDoLado, alto: ca - x0, passo: ARDOSIA_DO_LADO * gl, sal: 47 + sal }
  const daDireita: Agua = { fiadas: fiadasDoLado, alto: x1 - cb, passo: ARDOSIA_DO_LADO * gl, sal: 83 + sal }
  const emPx = buracos.map(([u, v, raio]): BuracoEmPx => {
    const [x, y] = o.noTelhado(u, v)
    return { x, y, raio: raio * g }
  })
  o.por(o.aguas, (x, y, s, p) => {
    const q = (beiral - y) / alto
    const desce = (y - ombro) / (beiral - ombro)
    const nuvem = ruido(x * 0.013 + 3.3, y * 0.019 + 7.1) * 1.1 + ruido(x * 0.045 + 9, y * 0.05 + 2) * 0.5
    const naEsquerda = (x - x0) / (ca - x0)
    if (naEsquerda < q) {
      acharArdosia(daEsquerda, naEsquerda, y + sobe * naEsquerda)
      pintarArdosia(s, tons.esquerda, x, y, 0.8 - 1.05 * desce + nuvem * 0.6, k * 0.8, daEsquerda.sal)
      return
    }
    const naDireita = (x1 - x) / (x1 - cb)
    if (naDireita < q) {
      acharArdosia(daDireita, naDireita, y + sobe * naDireita)
      pintarArdosia(s, tons.direita, x, y, -0.15 - 0.5 * desce + nuvem * 0.6, k * 0.8, daDireita.sal)
      return
    }
    acharArdosia(daFrente, q, x)
    if (emPx.length > 0 && pintarBuraco(s, o, daFrente, emPx, x, y, q)) return
    // A luz entra de cima à esquerda e morre antes do terço da direita.
    const longe = suave(0.02, 0.92, ((x - x0) / (x1 - x0)) * 0.84 + (1 - q) * 0.34)
    pintarArdosia(s, tons.frente, x, y, 1.35 - 2.3 * longe + nuvem * 0.9, k, daFrente.sal)
    // A chuva leva a ferrugem do gradil telhado abaixo.
    sujar(s, FERRUGEM, 0.32 * escorrido(x * 1.1, y, 0.5 - 0.62 * (1 - q), p))
  }, { contorno: 0.3 })
}

// ---------- o que o tempo fez ----------

/** Uma ardósia que escorregou: solta, torta, por cima das outras. `m` = o tom dela. */
export function escorregada(o: Obra, u: number, v: number, giro: number, m: number): void {
  const { gl, tons } = o
  const [x, y] = o.noTelhado(u, v)
  const [a, b] = [0.165 * gl, 0.098 * gl]
  const [co, se] = [Math.cos(giro), Math.sin(giro)]
  const canto = (px: number, py: number): Ponto => [x + px * a * co - py * b * se, y + px * a * se + py * b * co]
  o.por(poligono([canto(-1, -1), canto(0.96, -1), canto(1, 0.66), canto(0.66, 1), canto(-0.94, 0.94)]), (px, py, s) => {
    pintarPedra(s, tons.frente, m + ruido(px * 0.12, py * 0.5 + 8) * 0.7)
    if ((py - y) * co - (px - x) * se > b * 0.8) s[3] += 0.22
  }, { contorno: 0.3, projeta: { dist: 0.05 * gl, forca: 0.42, suave: 0.03 * gl } })
}

/** O remendo de chapa pregado por cima de uma goteira, com os rebites e a ferrugem que desce deles. */
export function remendo(o: Obra, u: number, v: number): void {
  const { g, tons } = o
  const [x, y] = o.noTelhado(u, v)
  const [a, b] = [0.255 * g, 0.155 * g]
  const inclina = 0.05
  const forma = poligono([[x - a, y - b + a * inclina], [x + a * 0.96, y - b - a * inclina], [x + a, y + b * 0.9 - a * inclina], [x + a * 0.7, y + b], [x - a * 0.97, y + b + a * inclina]])
  o.por(forma, (px, py, s, p) => {
    const dx = px - x
    const dy = py - y + dx * inclina
    let t = 0.16 + batida(px, py, p) * 1.1 - 0.06 * (dx / a) + (dy < -b + 0.018 * g ? 0.2 : 0)
    let fonte = 0.16
    const ry = (dy < 0 ? -dy : dy) - 0.74 * b
    for (const onde of [-0.82, 0.04, 0.82]) {
      const rx = dx - onde * a
      const longe = Math.sqrt(rx * rx + ry * ry) / g
      if (longe < 0.02) t += rx + (dy < 0 ? -ry : ry) < 0 ? 0.3 : 0.08
      else if (longe < 0.033) t -= 0.12
      if (rx > -0.045 * g && rx < 0.045 * g) fonte = 0.58
    }
    tingirFerro(s, tons.ferro, t)
    sujar(s, FERRUGEM, 0.66 * escorrido(px * 1.3, py, fonte, p))
  }, { contorno: 0.32, bisel: 0.5, projeta: { dist: 0.045 * g, forca: 0.42, suave: 0.025 * g } })
}
