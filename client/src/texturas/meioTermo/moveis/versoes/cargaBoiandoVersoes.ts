/**
 * As VERSÕES da CARGA BOIANDO (22/12/2026, item 16 do goal): o caixote, o fardo, o caixote de quina, a carga afundada e o
 * grupo de três. A versão de partida (o barril) é o `montarCargaBoiando` de `../cargaBoiando.ts`.
 *
 * Cada uma tem a sua silhueta: o CAIXOTE é um quadrado com a lateral à mostra na ponta que subiu; o FARDO é uma trouxa
 * comprida e chata, atada pela corda, com as orelhas do pano nos cantos (estufada entre as cordas, lia como almofada); o DE
 * QUINA sobe por um canto e afunda pelo outro, e a tampa inteira aparece, cortada em diagonal pela água (em pé no bico, com
 * três faces iguais, ele lia como pirâmide). A AFUNDADA não tem nem cor nem fio: é o vulto do barril e do caixote no fundo,
 * para o mestre pôr onde o navio foi a pique.
 */
import { hash, misturar, passoSuave, rgb, type Rgb } from '../../../ruido'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { caixa, poligono, type Forma, type Ponto } from '../formas'
import { ruido } from '../motor'
import { levada, type Lugar } from '../apoioDosCaixotes'
import { luzNaCoisa } from '../apoioDosLivrosEPapeis'
import { campo, degrauDoPlano, pintarNoLugar, porTom, veio } from '../apoioDoBarcoENavio'
import { limitar, liso, MAR } from '../apoioDoMarBravo'
import { barrilNaAgua, ESCURO_DA_CARGA, FERRUGEM_DA_CARGA, madeiraDaCarga, noQuadroDaCarga, porCarga, tamanhoDaCarga, type Carga } from '../cargaBoiando'
import type { VersoesDesenhadas } from '.'

// ---------- a caixa tombada ----------

type Vetor = readonly [number, number, number]

/** Uma face que se vê de cima. Cada conta é x * [0] + y * [1] + [2]. */
interface Face {
  /** Os px ao longo de cada uma das duas arestas, de 0 a `lado`. */
  readonly u: Vetor
  readonly v: Vetor
  /** A altura (px acima do meio da caixa). */
  readonly z: Vetor
  /** Os degraus de luz do plano dela. */
  readonly plano: number
}

/** O jeito do caixote: quanto ele está girado antes de tombar, quanto tomba (rad), onde a água o corta e o lado (px). */
interface Tombo {
  readonly gira: number
  readonly tomba: number
  readonly nivel: number
  readonly lado: number
}

/** As três faces de um cubo que afunda para +x, e a silhueta dele. */
function cuboTombado({ gira, tomba, lado }: Tombo, luz: Ponto): { faces: readonly Face[]; forma: Forma } {
  const meio = lado / 2
  const [cg, sg, ct, st] = [Math.cos(gira), Math.sin(gira), Math.cos(tomba), Math.sin(tomba)]
  // Cada aresta já virada para o lado que olha para cima.
  const crus: readonly Vetor[] = [[cg * ct, sg, -cg * st], [-sg * ct, cg, sg * st], [st, 0, ct]]
  const eixos = crus.map((e): Vetor => (e[2] < 0 ? [-e[0], -e[1], -e[2]] : e))
  const faces = [2, 0, 1].map((i): Face => {
    const [n, p, q] = [eixos[i], eixos[(i + 1) % 3], eixos[(i + 2) % 3]]
    const det = p[0] * q[1] - q[0] * p[1]
    // O canto da face em que `u` e `v` são zero.
    const canto = (eixo: 0 | 1 | 2): number => meio * (n[eixo] - p[eixo] - q[eixo])
    const [ox, oy] = [canto(0), canto(1)]
    const u: Vetor = [q[1] / det, -q[0] / det, (q[0] * oy - q[1] * ox) / det]
    const v: Vetor = [-p[1] / det, p[0] / det, (p[1] * ox - p[0] * oy) / det]
    const z: Vetor = [u[0] * p[2] + v[0] * q[2], u[1] * p[2] + v[1] * q[2], canto(2) + u[2] * p[2] + v[2] * q[2]]
    return { u, v, z, plano: degrauDoPlano(luz, z[0], z[1]) }
  })
  // Dos oito cantos saem o mais alto e o mais fundo: os seis que sobram são a volta.
  const sinais = [[1, 1, -1], [1, -1, 1], [-1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]
  const naVista = (s: readonly number[], eixo: 0 | 1): number => meio * (s[0] * eixos[0][eixo] + s[1] * eixos[1][eixo] + s[2] * eixos[2][eixo])
  const cantos = sinais.map((s): Ponto => [naVista(s, 0), naVista(s, 1)])
  return { faces, forma: poligono(cantos.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]))) }
}

const ler = (f: Vetor, x: number, y: number): number => f[0] * x + f[1] * y + f[2]

/** O caixote (px): a largura da ripa da moldura, a da tábua do fundo e a meia largura da travessa em diagonal. */
const RIPA = 4.2
const TABUA = 5
const TRAVESSA = 2

/** Uma face de caixote: a moldura, as tábuas um degrau abaixo e a travessa em diagonal por cima delas. */
function pintarFace(s: Float32Array, escada: readonly Rgb[], u: number, v: number, lado: number, tom: number, k: number, px: number, sem: number, prego: Rgb): void {
  const r = RIPA * k
  const [du, dv] = [Math.min(u, lado - u), Math.min(v, lado - v)]
  const daMoldura = Math.min(du, dv) - r
  const daTravessa = Math.abs(u - v) * Math.SQRT1_2 - TRAVESSA * k
  const risco = (d: number): number => passoSuave(0.6 * k + px * 0.45, 0.1 * k, Math.abs(d))
  let t = tom
  if (daMoldura < 0) {
    // As ripas deitadas passam de ponta a ponta; as outras encaixam entre elas.
    const deitada = dv < r
    t += 0.8 + 0.7 * veio(deitada ? u : v, deitada ? v : u, sem + (deitada ? 3 : 9)) - risco(daMoldura) - (deitada && du < r + k ? 0.9 * risco(du - r) : 0)
  } else if (daTravessa < 0) t += 0.6 + 0.7 * veio(u + v, u - v, sem + 14) - risco(daTravessa)
  else {
    const n = Math.max(2, Math.round((lado - 2 * r) / (TABUA * k)))
    const cada = (lado - 2 * r) / n
    const j = Math.floor((v - r) / cada)
    const daFresta = Math.min(v - r - j * cada, (j + 1) * cada - v + r)
    t += (hash(j, sem, 3801) - 0.5) * 0.8 - 0.55 + 0.7 * veio(u, v, sem + j * 5) - 1.4 * risco(daFresta)
    // A moldura e a travessa fazem sombra no fundo.
    t -= 0.9 * passoSuave(2 * k, 0, Math.min(daMoldura, daTravessa))
  }
  porTom(s, escada, t)
  if (du >= r || dv >= r) return
  const cobre = 0.8 * passoSuave(0.9 * k + px * 0.5, 0.9 * k - px * 0.5, Math.hypot(du - r / 2, dv - r / 2))
  for (let i = 0; i < 3; i += 1) s[i] += (prego[i] - s[i]) * cobre
}

type FazerCarga = (c: ContextoDoMovel, lugar: Lugar, k: number, sem: number) => Carga

const caixoteNaAgua = (tombo: Tombo): FazerCarga => (c, lugar, k, sem) => {
  const { escada } = madeiraDaCarga(c)
  const lado = tombo.lado * k
  const { faces, forma } = cuboTombado({ ...tombo, lado }, luzNaCoisa(c.giro, lugar.ang))
  const ferro: Rgb = misturar(c.m.ferragens.rgb, FERRUGEM_DA_CARGA, 0.5)
  /** Quanto o ponto está para fora da face (px): negativo = dentro dela. */
  const fora = (f: Face, x: number, y: number): number => {
    const [u, v] = [ler(f.u, x, y), ler(f.v, x, y)]
    return Math.max(-u, u - lado, -v, v - lado)
  }
  const daFace = (x: number, y: number): number => {
    let [melhor, menor] = [0, Infinity]
    faces.forEach((f, i) => {
      const longe = fora(f, x, y)
      if (longe < menor) [melhor, menor] = [i, longe]
    })
    return melhor
  }
  return {
    forma,
    fundura: (x, y) => tombo.nivel * k - ler(faces[daFace(x, y)].z, x, y),
    pintar(x, y, s, escala) {
      const i = daFace(x, y)
      const f = faces[i]
      const [u, v] = [limitar(ler(f.u, x, y), 0, lado), limitar(ler(f.v, x, y), 0, lado)]
      pintarFace(s, escada, u, v, lado, 3.1 + f.plano * 0.6, k, 1 / escala, sem + i * 20, ferro)
      // A quina gasta e clara, onde duas faces se encontram.
      const daQuina = Math.min(...faces.filter((g) => g !== f).map((g) => fora(g, x, y)))
      s[3] += 0.15 * passoSuave(1.3 * k, 0.3 * k, daQuina)
    },
  }
}

const TOMBO_DO_CAIXOTE: Tombo = { gira: 0.1, tomba: 0.54, nivel: 9, lado: 27 }
const TOMBO_DE_QUINA: Tombo = { gira: 0.7, tomba: 0.5, nivel: 8, lado: 24.4 }

// ---------- o fardo ----------

/** O fardo (px): os meios lados, a altura da trouxa, quanto ela empina, o nível da água e onde as cordas a apertam. */
const FARDO = { a: 20.5, b: 12.5, alto: 9, empina: 0.3, nivel: 4.6, cordas: [-0.4, 0.34], aperta: 0.8, corda: 1.05 } as const
const CORDA: Rgb = rgb('#8a6d42')
const CORDA_ESCURA: Rgb = rgb('#5f4a34')

const fardoNaAgua: FazerCarga = (c, lugar, k, sem) => {
  const luz = luzNaCoisa(c.giro, lugar.ang)
  const pano = c.m.pano.rgb
  const escada: readonly Rgb[] = [0.46, 0.6, 0.77, 0.92, 1.02, 1.1].map((q): Rgb => [Math.min(236, pano[0] * q), Math.min(232, pano[1] * q), Math.min(224, pano[2] * q)])
  const [a, b] = [FARDO.a * k, FARDO.b * k]
  const daCordaDeTraves = (x: number, y: number): number => Math.min(...FARDO.cordas.map((q) => Math.abs(x - q * a - 0.9 * k * Math.sin((y * 0.14) / k + q * 9))))
  const daCordaDoComprido = (x: number, y: number): number => Math.abs(y + 1.2 * k - 0.9 * k * Math.sin((x * 0.11) / k + 1))
  /** A meia largura cede onde a corda aperta e abre nas orelhas do pano. */
  const larga = (x: number): number => b * (1 - 0.1 * Math.max(...FARDO.cordas.map((q) => Math.exp(-(((x - q * a) / (2.8 * k)) ** 2)))) + 0.09 * passoSuave(0.72, 0.98, Math.abs(x) / a))
  // Medido numa grade: a luz e a linha da água pedem a altura nove vezes por ponto.
  const alto = campo([-a - 2 * k, -b * 1.2, a + 2 * k, b * 1.2], 0.5 * k, (x, y) => {
    const [qx, qy] = [Math.min(1, Math.abs(x / a)), Math.min(1, Math.abs(y / larga(x)))]
    const trouxa = Math.pow((1 - Math.pow(qx, 9)) * (1 - Math.pow(qy, 6)), 0.36)
    const d = Math.min(daCordaDeTraves(x, y), daCordaDoComprido(x, y)) / k
    // As pregas nascem na corda, finas, e somem no meio do pano; as da ponta correm para as orelhas.
    const naPonta = passoSuave(0.5, 0.9, qx)
    const [deTraves, doComprido] = [daCordaDeTraves(x, y) / k, daCordaDoComprido(x, y) / k]
    const pregas = ruido((y * 0.5) / k + sem, (x * 0.07) / k) * 2.3 * Math.exp(-deTraves / 4.5) + ruido((x * 0.5) / k + sem * 3, (y * 0.07) / k) * 2 * Math.exp(-doComprido / 3.5)
    const leque = ruido(((y / k) * 9) / (5 + Math.abs(x / k) * 0.55) + sem * 2, (x * 0.04) / k) * 3.4 * naPonta
    const largas = ruido((x * 0.1) / k + sem, (y * 0.13) / k) * 2.4
    return k * (FARDO.alto * trouxa - FARDO.aperta * Math.exp(-((d / 1.4) ** 2)) + (pregas + leque + largas) * trouxa)
  })
  return {
    forma: {
      b: [-a, -b * 1.09, a, b * 1.09],
      d: (x, y) => {
        // Os cantos puxam para fora: a ponta cede para dentro entre uma orelha e a outra.
        const puxa = 1 - 0.07 * (1 - passoSuave(0.2, 0.95, Math.abs(y) / b))
        const [qx, qy] = [Math.abs(x) / (a * puxa), Math.abs(y) / larga(x)]
        return (Math.pow(Math.pow(qx, 7) + Math.pow(qy, 6), 0.15) - 1) * Math.min(a, b)
      },
    },
    fundura: (x, y) => FARDO.nivel * k - alto(x, y) + x * FARDO.empina,
    pintar(x, y, s, escala) {
      const e = 0.5 * k
      const [gx, gy] = [(alto(x + e, y) - alto(x - e, y)) / (2 * e) - FARDO.empina, (alto(x, y + e) - alto(x, y - e)) / (2 * e)]
      porTom(s, escada, 2.95 + degrauDoPlano(luz, limitar(gx, -1.8, 1.8), limitar(gy, -1.8, 1.8)) * 0.72 + ruido(x * 0.8 + sem, y * 0.8) * 0.4)
      // A corda: por cima do pano apertado, torcida.
      const [deTraves, doComprido] = [daCordaDeTraves(x, y), daCordaDoComprido(x, y)]
      const d = Math.min(deTraves, doComprido)
      const cobre = limitar(0.5 + (FARDO.corda * k - d) * escala, 0, 1)
      s[3] -= 0.24 * passoSuave((FARDO.corda + 1.4) * k, FARDO.corda * k, d)
      if (cobre <= 0) return
      const torce = Math.sin(((deTraves < doComprido ? y + x * 0.6 : x + y * 0.6) * 1.9) / k)
      const cor = misturar(CORDA, CORDA_ESCURA, 0.8 * passoSuave(0.1, 0.7, torce))
      for (let i = 0; i < 3; i += 1) s[i] += (cor[i] - s[i]) * cobre
      s[3] += 0.12 * cobre
    },
  }
}

// ---------- as peças ----------

/** Uma versão com uma coisa só. */
const sozinha = (monta: FazerCarga, x: number, y: number, ang: number, sem: number): MontarMovel => (c, cena) => {
  const k = tamanhoDaCarga(c)
  const lugar = noQuadroDaCarga(c, x, y, ang)
  porCarga(c, cena, monta(c, lugar, k, sem), lugar, k, { sem, fios: 3 })
  cena.corDoPiso = ESCURO_DA_CARGA
}

const deLado = caixoteNaAgua(TOMBO_DO_CAIXOTE)
const caixote = sozinha(deLado, 0, 0, -0.3, 17)
const fardo = sozinha(fardoNaAgua, 0, 0, 0.2, 23)
const meioAfundado = sozinha(caixoteNaAgua(TOMBO_DE_QUINA), 0.6, -1.4, 0.5, 37)

/** O vulto do que foi ao fundo: um azul acinzentado, com os aros e as ripas mal se vendo. */
const NO_FUNDO: Rgb = rgb('#33525f')
const FORCA_NO_FUNDO = 0.4

const afundada: MontarMovel = (c, cena) => {
  const k = tamanhoDaCarga(c)
  const daCaixa = noQuadroDaCarga(c, 10.5, 3.4, -0.5)
  const doBarril = noQuadroDaCarga(c, -9.5, -2.6, 0.62)
  const lado = 11.5 * k
  const barril = barrilNaAgua(c, doBarril, k * 0.86, 5)
  const riscos = (d: number, meia: number): number => passoSuave(meia + 0.7 * k, meia, d)
  const por = (forma: Forma, lugar: Lugar, sem: number, marca: (x: number, y: number) => number): void => {
    cena.partes.push(
      c.peca(levada(forma, lugar), liso(NO_FUNDO), {
        bisel: 0,
        contorno: 0,
        suave: 2.2 * k,
        semente: sem,
        textura: pintarNoLugar(lugar, (x, y, s) => {
          const m = marca(x, y)
          for (let i = 0; i < 3; i += 1) s[i] += (MAR.vulto[i] - s[i]) * m
          s[5] = FORCA_NO_FUNDO * (1 + 0.4 * m) * (1 + ruido((x * 0.07) / k + sem, (y * 0.07) / k) * 0.5)
        }),
      }),
    )
  }
  por(barril.forma, doBarril, 61, (x) => Math.max(...[-15.4, -6.4, 6.4, 15.4].map((q) => riscos(Math.abs(x - q * k), 0.8 * k))))
  por(caixa(-lado, -lado, lado, lado, 1.2 * k), daCaixa, 62, (x, y) => Math.max(riscos(Math.abs(Math.max(Math.abs(x), Math.abs(y)) - 7.6 * k), 0.4 * k), 0.8 * riscos(Math.abs(x - y), 1.2 * k)))
}

/** O grupo: o barril no alto à esquerda, o caixote à direita e o fardo embaixo, encostados pela corrente. */
const grupoDeTres: MontarMovel = (c, cena) => {
  const k = tamanhoDaCarga(c)
  const q = 0.58 * k
  const lugares = [noQuadroDaCarga(c, -12, -7, -0.35), noQuadroDaCarga(c, 13, -4.5, 0.3), noQuadroDaCarga(c, -5, 9.8, 0.12)] as const
  porCarga(c, cena, barrilNaAgua(c, lugares[0], q * 1.05, 5), lugares[0], q * 1.05, { sem: 71, fios: 2 })
  porCarga(c, cena, deLado(c, lugares[1], q, 17), lugares[1], q, { sem: 73, fios: 2 })
  porCarga(c, cena, fardoNaAgua(c, lugares[2], q, 23), lugares[2], q, { sem: 77, fios: 2 })
  cena.corDoPiso = ESCURO_DA_CARGA
}

export const versoesDaCargaBoiando: VersoesDesenhadas = { caixote, fardo, meioAfundado, afundada, grupoDeTres }
