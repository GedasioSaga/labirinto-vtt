/**
 * AS VERSÕES da ESCADA DE MARINHEIRO (14/12/2026). A escada é a mesma (`erguerEscada` de `../escadaDeMarinheiro.ts`):
 *
 * - `comGaiola`: os aros de proteção em volta de quem sobe, com as quatro tiras que os ligam. São aros de verdade, vistos
 *   um pouco do alto: cada um sai do montante, abre para o lado (a metade de trás, que mostra a face de dentro), passa na
 *   frente dos degraus (a metade da frente, que mostra a de fora) e volta ao outro. O de baixo é mais aberto, para entrar.
 *   Um aro levou uma pancada e uma das tiras partiu.
 * - `partida`: faltam três degraus (ficaram os tocos), um quarto soltou e pende da solda da esquerda, e o montante da
 *   direita partiu embaixo: o pedaço solto abriu para fora e a garra dele ficou na parede, torta, sem nada para segurar.
 */
import type { MontarMovel } from '../contexto'
import { assentar, degrau as suave, enferrujar } from '../doTubulao/chapa'
import { comTintaVelha, erguerEscada, INTEIRA, pintarFerro, type Escada, type JeitoDaEscada } from '../escadaDeMarinheiro'
import type { Forma } from '../formas'
import { ruido } from '../motor'
import type { VersoesDesenhadas } from '.'

// ---------- a gaiola: as medidas, em casas ----------

/** O raio de um aro, o quanto o de baixo abre mais, e o quanto o meio do aro está na frente dos montantes. */
const RAIO_DO_ARO = 0.42
const ABRE_O_DE_BAIXO = 1.09
const NA_FRENTE = 0.25
/** Quanto um círculo deitado achata na tela (a escada é vista um pouco do alto). */
const ACHATA = 0.42
/** Meia altura da fita do aro e meia largura da tira. */
const MEIA_FITA = 0.035
const MEIA_TIRA = 0.024
/** Em que degrau fica o aro de cima (a contar do alto) e o de baixo (a contar do pé), e o passo entre dois. */
const ARO_DE_CIMA = 0.7
const ARO_DE_BAIXO = 4.1
const PASSO_DOS_AROS = 0.6
/** Para onde cada tira olha, a contar da frente (radianos, positivo para a direita). */
const TIRAS: readonly number[] = [-1.4, -0.56, 0.56, 1.4]
/** A tira que partiu e em que vão (a contar do alto). */
const TIRA_PARTIDA = 2
const VAO_PARTIDO = 1

/** Um aro na tela: o meio, os dois raios e a meia altura da fita. */
interface Aro {
  readonly y: number
  readonly rx: number
  readonly ry: number
  readonly fita: number
  readonly encolhe: number
  readonly amassado: number
}

function arosDa(e: Escada): Aro[] {
  const { g, gl, quantos } = e
  const [alto, baixo] = [e.alturaDo(quantos + ARO_DE_CIMA), e.alturaDo(Math.min(ARO_DE_BAIXO, quantos * 0.45))]
  const vaos = Math.max(2, Math.round((baixo - alto) / (PASSO_DOS_AROS * gl)))
  return Array.from({ length: vaos + 1 }, (_, i): Aro => {
    const y = alto + ((baixo - alto) * i) / vaos
    const k = e.encolhe(y)
    const rx = RAIO_DO_ARO * g * k * (i === vaos ? ABRE_O_DE_BAIXO : 1)
    return { y: y + ACHATA * NA_FRENTE * g * k, rx, ry: rx * ACHATA, fita: MEIA_FITA * gl * k, encolhe: k, amassado: i === vaos - 1 ? 0.045 * g : 0 }
  })
}

/** A altura do aro em `x`: a metade da frente (`1`) ou a de trás (`-1`), com a pancada de quem a levou. */
function naFita(a: Aro, x: number, metade: 1 | -1): number {
  const q = x / a.rx
  const pancada = metade > 0 && a.amassado > 0 ? a.amassado * Math.exp(-(((q - 0.16) / 0.2) ** 2)) : 0
  return a.y + metade * a.ry * Math.sqrt(Math.max(0, 1 - q * q)) - pancada
}

/** A forma de meia fita; a de trás só existe por fora dos montantes (`de` = onde ela nasce). */
function formaDaFita(a: Aro, metade: 1 | -1, de: number): Forma {
  return {
    b: [-a.rx, a.y - a.fita - (metade < 0 ? a.ry : a.amassado), a.rx, a.y + a.fita + (metade > 0 ? a.ry : 0)],
    d(x, y) {
      const ax = Math.abs(x)
      const q = Math.min(0.995, ax / a.rx)
      const inclina = (ACHATA * q) / (Math.sqrt(1 - q * q) + 0.1)
      const daFita = (Math.abs(y - naFita(a, x, metade)) - a.fita) / Math.sqrt(1 + inclina * inclina)
      return Math.max(daFita, ax - a.rx, de - ax)
    },
  }
}

/** A pintura de meia fita: a luz vem da volta do aro, e as bordas de cima e de baixo dão a grossura. */
function fita(e: Escada, a: Aro, n: number, metade: 1 | -1): void {
  const { gl } = e
  e.por(formaDaFita(a, metade, metade > 0 ? -1 : e.meia(a.y) - 0.5), (x, y, s, p) => {
    const q = Math.max(-1, Math.min(1, x / a.rx))
    const alto = (y - naFita(a, x, metade)) / a.fita
    // Por fora, o lado esquerdo olha para a luz; por dentro, é o direito.
    let direta = (metade > 0 ? 0.44 - 0.42 * q : 0.16 + 0.3 * q) + ruido(x * 0.14 + p.su, n * 3.7) * 0.36 + ruido(x * 0.4, y * 0.5 + p.sv) * 0.14
    if (alto > 0.62) direta -= 0.26
    let brilho = alto < -0.5 ? (metade > 0 ? 0.42 : 0.2) * (1 - 0.4 * q) : 0
    let doRebite = 9
    if (metade > 0) {
      for (const volta of TIRAS) {
        const rx = x - Math.sin(volta) * a.rx
        const ry = y - naFita(a, Math.sin(volta) * a.rx, 1)
        doRebite = Math.min(doRebite, Math.sqrt(rx * rx + ry * ry) / gl)
      }
      if (doRebite < 0.019) {
        direta = 0.78
        brilho = 0.2
      } else if (doRebite < 0.031) direta -= 0.3
    }
    pintarFerro(s, e.tons, direta, brilho)
    comTintaVelha(s, suave(0.05, -0.1, ruido(x * 0.085 + n * 4.1, metade * 2.7 + p.sv)))
    const velha = 0.66 * suave(0.02, 0.26, ruido(x * 0.11 + p.sv, y * 0.12 + p.su) + (doRebite < 0.07 ? 0.16 : 0))
    if (velha > 0.02 && doRebite > 0.019) enferrujar(s, velha, 0.34, direta)
    assentar(s)
  }, metade > 0 ? { projeta: { dist: 0.17 * gl, forca: 0.36, suave: 0.05 * gl } } : { projeta: { dist: 0.07 * gl, forca: 0.3, suave: 0.03 * gl } })
}

/** Um pedaço de tira, de `y0` a `y1`. `volta` = para onde ela olha; `entorta` = px que a ponta de baixo saiu do lugar. */
function tira(e: Escada, volta: number, y0: number, y1: number, entorta: number): void {
  const { g, gl } = e
  const desce = ACHATA * (NA_FRENTE + RAIO_DO_ARO * Math.cos(volta)) * g
  const [de, ate] = [y0 + desce * e.encolhe(y0), y1 + desce * e.encolhe(y1)]
  const eixo = (y: number): number => {
    const t = (y - de) / (ate - de)
    return Math.sin(volta) * RAIO_DO_ARO * g * e.encolhe(y - desce) * 0.985 + entorta * t * t
  }
  // A tira de lado aparece quase de quina.
  const meia = MEIA_TIRA * gl * (0.45 + 0.55 * Math.cos(volta))
  const sobra = meia + Math.abs(entorta)
  e.por({ b: [Math.min(eixo(de), eixo(ate)) - sobra, de, Math.max(eixo(de), eixo(ate)) + sobra, ate], d: (x, y) => Math.max(Math.abs(x - eixo(y)) - meia, de - y, y - ate) }, (x, y, s, p) => {
    const q = (x - eixo(y)) / meia
    const direta = 0.36 - 0.34 * Math.sin(volta) + (q < -0.5 ? 0.26 : q > 0.55 ? -0.26 : 0) + ruido(y * 0.06 + p.su, volta) * 0.4 + ruido(y * 0.34, q + p.sv) * 0.14
    pintarFerro(s, e.tons, direta, q < -0.4 ? 0.22 : 0)
    comTintaVelha(s, suave(0.05, -0.1, ruido(y * 0.06 + p.su * 1.3, volta * 3)))
    const velha = 0.66 * suave(0.04, 0.26, ruido(y * 0.085 + p.sv, q * 0.4 + p.su))
    if (velha > 0.02) enferrujar(s, velha, 0.34, direta)
    assentar(s)
  }, { projeta: { dist: 0.15 * gl, forca: 0.34, suave: 0.05 * gl } })
}

/** A gaiola inteira, de trás para a frente: as metades de trás, as tiras e as metades da frente. */
function gaiola(e: Escada): void {
  const aros = arosDa(e)
  const alturas = aros.map((a) => a.y - ACHATA * NA_FRENTE * e.g * a.encolhe)
  aros.forEach((a, n) => fita(e, a, n, -1))
  TIRAS.forEach((volta, n) => {
    if (n !== TIRA_PARTIDA) {
      tira(e, volta, alturas[0] - 0.03 * e.gl, alturas[alturas.length - 1] + 0.03 * e.gl, 0)
      return
    }
    // A que partiu: o toco de cima entortou para fora e, depois do vão, ela recomeça.
    const [cima, baixo] = [alturas[VAO_PARTIDO], alturas[VAO_PARTIDO + 1]]
    tira(e, volta, alturas[0] - 0.03 * e.gl, cima, 0)
    tira(e, volta, cima, cima + (baixo - cima) * 0.42, 0.075 * e.g)
    tira(e, volta, baixo - (baixo - cima) * 0.16, alturas[alturas.length - 1] + 0.03 * e.gl, 0)
  })
  aros.forEach((a, n) => fita(e, a, n, 1))
}

/** Para onde a sombra da frente de um aro cai na parede, em casas. */
const SOMBRA_DO_ARO: readonly [number, number] = [0.15, 0.1]

/** Quanto falta de um ponto da parede até a sombra do aro mais perto, em px. */
function longeDosAros(e: Escada): (x: number, y: number) => number {
  const aros = arosDa(e)
  const { g } = e
  return (x, y) => {
    const px = x - SOMBRA_DO_ARO[0] * g
    const py = y - SOMBRA_DO_ARO[1] * g
    let perto = 99
    for (const a of aros) {
      if (py < a.y - a.ry * 2 || py > a.y + a.ry * 2 || Math.abs(px) > a.rx) continue
      perto = Math.min(perto, Math.abs(py - naFita(a, px, 1)) - a.fita)
    }
    // Some antes da beira da peça, para não acabar num corte reto.
    return perto + 12 * suave(0.36 * g, 0.5 * g, x)
  }
}

const comGaiola: MontarMovel = (c, cena) => erguerEscada(c, cena, { ...INTEIRA, porCima: gaiola, longeDoDeCima: longeDosAros })

// ---------- a partida ----------

/** Os degraus que faltam (a contar do pé) e o que ficou pendurado; o de cima anda com o comprimento da escada. */
const FALTAM: readonly number[] = [2, 4]
const PENDURADO = 3
const FALTA_NO_ALTO = 0.64
/** Até que degrau o montante da direita se soltou. */
const SOLTO_ATE = 4

const PARTIDA: JeitoDaEscada = {
  estado: (i, quantos) => (i === PENDURADO ? 'pendurado' : FALTAM.includes(i) || i === Math.round(quantos * FALTA_NO_ALTO) ? 'toco' : 'inteiro'),
  soltoAte: SOLTO_ATE,
}

const partida: MontarMovel = (c, cena) => erguerEscada(c, cena, PARTIDA)

export const versoesDaEscadaDeMarinheiro: VersoesDesenhadas = { comGaiola, partida }
