/**
 * As VERSÕES do cais de tábuas tortas (22/12/2026, item 16 do goal): a 1ª, o cais reto, é o desenho de `../pierTorto.ts`.
 *
 * - CANTO: o cais que dobra em L. No canto a tábua muda de sentido: o braço de cima vai por inteiro e o outro entra por
 *   baixo dele.
 * - JUNÇÃO: o T, com o braço que sai do meio do outro.
 * - QUEBRADO: o vão no meio, com uma viga inteira, a outra partida, as tábuas da beira pela metade e uma pendurada.
 * - ESTACAS: as estacas velhas que sobraram do cais que caiu, cinzas e tortas, com um resto de viga e uma tábua nela.
 * - NEVE: a neve de cada tábua, das pontas até a trilha pisada no meio, e o monte em cima de cada estaca.
 *
 * O canto e a junção se ajustam a qualquer pegada: o braço tem a largura de um cais e o resto da pegada fica vazio.
 */
import { hash, misturar, type Rgb } from '../../../ruido'
import type { Forma, Ponto } from '../formas'
import { ruido, type Cena } from '../motor'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { ESCURO_DO_FRIO } from '../caixoteNevado'
import { andada, CINZA_DA_TABUA, doJeito, emGrade, ESCURO_DO_CAIS, liso, porMonteDeNeve, porNeve, porPe, porTabua, porTora, sobe, type Ponta, type Tora } from '../apoioDoCais'
import {
  ALTURA_DO_TABUADO,
  coresDoCais,
  noTrecho,
  paresDeEstacas,
  porEstacas,
  porPesDasEstacas,
  porRemendo,
  porRemendos,
  porTabuado,
  porVigas,
  raioDaEstaca,
  tabuasDoTrecho,
  trechoDaPegada,
  vigasDoTrecho,
  type CoresDoCais,
  type EstacaDoCais,
  type TabuaDoTrecho,
  type Trecho,
} from '../pierTorto'
import type { VersoesDesenhadas } from '.'

const escurecer = (cor: Rgb, k: number): Rgb => [cor[0] * k, cor[1] * k, cor[2] * k]

// ---------- o canto e a junção ----------

/** A largura de um braço: a de um cais, ou o que couber na pegada (casas e fração do menor lado). */
const BRACO = 1.6
const BRACO_CABE = 0.56
/** Quanto o braço de baixo entra por baixo do outro: as pontas de cima sobram desiguais, e sem isso o canto ficava furado. */
const ENTRA_POR_BAIXO = 0.3
/** Daqui para cima (casas) o braço tem estacas próprias. */
const BRACO_COM_ESTACA = 0.75

const larguraDoBraco = (c: ContextoDoMovel): number => Math.min(BRACO * c.g, Math.min(c.w, c.h) * BRACO_CABE)

/** Uma estaca num ponto certo (os cantos do L e do T). */
const estacaEm = (c: ContextoDoMovel, x: number, y: number, sem: number): EstacaDoCais => ({ x, y, raio: raioDaEstaca(c, doJeito(c, sem), larguraDoBraco(c)), sem: doJeito(c, sem) })

/** Os pares de um braço, a partir de onde ele sai do outro. Braço curto demais fica sem: as estacas encostavam na do canto. */
const paresDoBraco = (c: ContextoDoMovel, t: Trecho, de: number): EstacaDoCais[] => (t.ate - de < BRACO_COM_ESTACA * c.g ? [] : paresDeEstacas(c, { ...t, de }))

/** Monta os trechos: as vigas de todos por baixo, depois as tábuas de cada um, o último por cima. */
function porTrechos(c: ContextoDoMovel, cena: Cena, cores: CoresDoCais, trechos: readonly Trecho[], estacas: readonly EstacaDoCais[]): void {
  porPesDasEstacas(c, cena, estacas)
  for (const t of trechos) porVigas(c, cena, t, cores)
  for (const t of trechos) porTabuado(c, cena, t, cores, tabuasDoTrecho(c, t, estacas))
}

const canto: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_CAIS
  const cores = coresDoCais(c.m.madeira)
  const largo = larguraDoBraco(c)
  const { hw, hh, g } = c
  const deitado: Trecho = { de: -hw + 0.2, ate: hw - 0.8, beiras: [-hh + 0.8, -hh + largo], sem: doJeito(c, 23) }
  const emPe: Trecho = { dePe: true, de: -hh + largo - ENTRA_POR_BAIXO * g, ate: hh - 1.6, beiras: [-hw + 0.8, -hw + largo], sem: doJeito(c, 31) }
  const estacas = [
    estacaEm(c, -hw + 0.21 * g, -hh + 0.21 * g, 201),
    estacaEm(c, -hw + largo + 0.03 * g, -hh + largo + 0.03 * g, 202),
    ...paresDoBraco(c, deitado, -hw + largo + 0.35 * g),
    ...paresDoBraco(c, emPe, -hh + largo + 0.3 * g),
  ]
  porTrechos(c, cena, cores, [emPe, deitado], estacas)
  porRemendo(c, cena, cores, -hw + largo * 0.6, -hh + largo * 0.54, 0.74, Math.min(1.2, (largo / g) * 0.86), doJeito(c, 920))
  porEstacas(c, cena, estacas)
}

const juncao: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_CAIS
  const cores = coresDoCais(c.m.madeira)
  const largo = larguraDoBraco(c)
  const { hw, hh, g } = c
  const deitado: Trecho = { de: -hw + 0.2, ate: hw - 0.8, beiras: [-hh + 0.8, -hh + largo], sem: doJeito(c, 43) }
  const emPe: Trecho = { dePe: true, de: -hh + largo - ENTRA_POR_BAIXO * g, ate: hh - 1.6, beiras: [-largo / 2, largo / 2], sem: doJeito(c, 57) }
  const noCanto = (lado: number): EstacaDoCais => estacaEm(c, lado * (largo / 2 + 0.08 * g), -hh + largo + 0.03 * g, 210 + lado)
  // Embaixo, só as estacas longe do braço: as outras cairiam no meio da passagem.
  const longeDoBraco = (e: EstacaDoCais): boolean => e.y < -hh + largo / 2 || Math.abs(e.x) > largo / 2 + 0.55 * g
  const estacas = [noCanto(-1), noCanto(1), ...paresDeEstacas(c, deitado).filter(longeDoBraco), ...paresDoBraco(c, emPe, -hh + largo + 0.3 * g)]
  porTrechos(c, cena, cores, [emPe, deitado], estacas)
  porRemendo(c, cena, cores, hw * 0.4, -hh + largo * 0.5, -0.66, Math.min(1.15, (largo / g) * 0.84), doJeito(c, 931))
  porEstacas(c, cena, estacas)
}

// ---------- quebrado ----------

/** O vão: de onde até onde, em fração do comprimento. */
const VAO: Ponto = [0.38, 0.65]

const quebrado: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_CAIS
  const t = trechoDaPegada(c, 67)
  const cores = coresDoCais(c.m.madeira)
  const comprido = t.ate - t.de
  const fundo = t.beiras[1] - t.beiras[0]
  const [v0, v1] = VAO.map((k) => t.de + comprido * k)
  const antes: Trecho = { ...t, ate: v0 }
  const depois: Trecho = { ...t, de: v1, sem: doJeito(c, 71) }
  const estacas = [...paresDeEstacas(c, antes), ...paresDeEstacas(c, depois)]
  // A tábua de cada beira do vão ficou pela metade: de um lado sobrou a de cima, do outro a de baixo.
  const daEsquerda = tabuasDoTrecho(c, antes, estacas)
  const daDireita = tabuasDoTrecho(c, depois, estacas)
  const ultima = daEsquerda[daEsquerda.length - 1]
  const primeira = daDireita[0]
  const [fim, comeco] = [ultima.u - ultima.meia, primeira.u + primeira.meia]
  porPesDasEstacas(c, cena, estacas)
  porVigas(c, cena, { ...antes, ate: fim }, cores)
  porVigas(c, cena, { ...depois, de: comeco }, cores)
  // Uma viga atravessa o vão inteira; a outra partiu e ficou em dois tocos.
  const vigas = vigasDoTrecho(c, t)
  const deitada = t.dePe === true ? QUARTO : 0
  const viga = (de: number, ate: number, v: number, sem: number, pontas: readonly [Ponta, Ponta], torta: number): void => {
    const [x, y] = noTrecho(t, (de + ate) / 2, v)
    porTabua(c, cena, { x, y, ang: deitada + torta, meio: (ate - de) / 2, meia: 3, cor: escurecer(cores.escura, 0.8), sem, pontas, altura: c.g * ALTURA_DO_TABUADO * 0.8 })
  }
  viga(fim - 6, comeco + 6, vigas[0], 81, ['serrada', 'serrada'], 0)
  viga(fim - 6, v0 + comprido * 0.085, vigas[vigas.length - 1], 82, ['serrada', 'lascada'], 0.04)
  viga(v1 - comprido * 0.055, comeco + 6, vigas[vigas.length - 1], 83, ['lascada', 'serrada'], -0.03)
  porTabuado(c, cena, antes, cores, [...daEsquerda.slice(0, -1), { ...ultima, pontas: [ultima.pontas[0], t.beiras[0] + fundo * 0.56], partida: 1 }])
  porTabuado(c, cena, depois, cores, [{ ...primeira, pontas: [t.beiras[0] + fundo * 0.5, primeira.pontas[1]], partida: 0 }, ...daDireita.slice(1)])
  // A pendurada: um prego só segurou na viga inteira, e a outra ponta caiu para a água.
  const meio = fundo * 0.33
  const cai = (t.dePe === true ? 0 : QUARTO) - (t.dePe === true ? -0.4 : 0.4)
  const [px, py] = noTrecho(t, (v0 + v1) / 2 + comprido * 0.035, vigas[0] + meio * Math.cos(0.4) - 4)
  porTabua(c, cena, { x: px, y: py, ang: cai, meio, meia: c.g * 0.115, cor: cores.velha, sem: doJeito(c, 84), pontas: ['gasta', 'lascada'], pregos: [-meio + 4], altura: c.g * ALTURA_DO_TABUADO * 0.7, degrau: 2 })
  porEstacas(c, cena, estacas)
}

// ---------- estacas velhas ----------

const estacasVelhas: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_CAIS
  const t = trechoDaPegada(c, 91)
  const cores = coresDoCais(c.m.madeira)
  const casca = liso(misturar(c.m.lenha.rgb, CINZA_DA_TABUA, 0.34))
  const comprido = t.ate - t.de
  const n = Math.max(2, Math.round(comprido / (0.95 * c.g)))
  const vao = comprido / n
  const estacas = Array.from({ length: n * 2 }, (_, i) => {
    const sorte = (k: number): number => hash(i, doJeito(c, k), 1301)
    const raio = c.g * (0.14 + 0.09 * sorte(1))
    const paraDentro = raio + 4 + 7 * sorte(4)
    const v = i % 2 === 0 ? t.beiras[0] + paraDentro : t.beiras[1] - paraDentro
    const [x, y] = noTrecho(t, t.de + (Math.floor(i / 2) + 0.5) * vao + (sorte(5) - 0.5) * vao * 0.36, v)
    const pende: Ponto = [(sorte(2) - 0.5) * 9, (sorte(3) - 0.5) * 8]
    return { i, x, y, raio, pende, alta: 0.32 + 0.48 * sorte(6) }
  }).filter((e) => e.i !== 5)
  const nivel = c.g * 0.26
  const tora = (e: (typeof estacas)[number]): Tora => ({ x: e.x, y: e.y, raio: e.raio, altura: c.g * e.alta, degrau: 6, de: nivel, casca, sem: doJeito(c, 300 + e.i * 3), velha: 0.8 + 0.2 * hash(e.i, 7, 1301), pende: e.pende })
  for (const e of estacas) porPe(c, cena, tora(e), nivel)
  // O resto de viga encostado na fila de cima, partido antes de chegar à terceira estaca, e a tábua que ainda se segura nele.
  const deCima = estacas.filter((e) => e.i % 2 === 0)
  const [a, b] = [deCima[0], deCima[Math.min(2, deCima.length - 1)]]
  const longe = Math.hypot(b.x - a.x, b.y - a.y)
  const [ex, ey] = [(b.x - a.x) / longe, (b.y - a.y) / longe]
  const lado = t.dePe === true ? -1 : 1
  const encosta = a.raio + 1
  const naViga = (k: number, fora: number): Ponto => [a.x + ex * longe * k - ey * lado * fora, a.y + ey * longe * k + ex * lado * fora]
  const rumo = Math.atan2(ey, ex)
  const [vx, vy] = naViga(0.38, encosta)
  porTabua(c, cena, { x: vx, y: vy, ang: rumo, meio: longe * 0.47, meia: c.g * 0.08, cor: escurecer(cores.velha, 0.86), sem: doJeito(c, 95), pontas: ['gasta', 'lascada'], altura: nivel })
  const meio = (t.beiras[1] - t.beiras[0]) * 0.27
  const [tx, ty] = naViga(0.27, encosta + meio * 0.72)
  porTabua(c, cena, { x: tx, y: ty, ang: rumo + lado * (QUARTO - 0.3), meio, meia: c.g * 0.115, cor: cores.velha, sem: doJeito(c, 97), pontas: ['gasta', 'lascada'], pregos: [-meio * 0.72], altura: nivel + 2, degrau: 3 })
  for (const e of estacas) porTora(c, cena, tora(e))
}

// ---------- com neve ----------

/** Um monte de neve encostado numa beira: a cada quantas casas, a meia largura (em fração do vão) e até onde entra (em fração do cais). */
const VAO_DOS_MONTES = 1.3
const MONTE_LARGO: Ponto = [0.42, 0.72]
const MONTE_FUNDO: Ponto = [0.22, 0.5]
/** Quanto (px) a neve arredonda de uma tábua para a outra, na quina das pontas e onde o monte acaba. */
const DERRETE = 4.6
const QUINA = 4.4
const BARRIGA = 5

/** O menor de dois, com o encontro arredondado em `k` px. */
function macio(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

/** A neve de um lado do cais: montes que entram da beira para o meio, cortados na ponta de cada tábua e afundados nas frestas. */
function neveNaBeira(c: ContextoDoMovel, t: Trecho, tabuas: readonly TabuaDoTrecho[], lado: 0 | 1): Forma {
  const comprido = t.ate - t.de
  const fundo = t.beiras[1] - t.beiras[0]
  const n = Math.max(1, Math.round(comprido / (VAO_DOS_MONTES * c.g)))
  const vao = comprido / n
  const entre = ([a, b]: Ponto, k: number): number => a + (b - a) * k
  const montes = Array.from({ length: n + 1 }, (_, i) => ({
    u: t.de + vao * (i + (lado === 0 ? 0.06 : 0.42) + (hash(i, t.sem + lado, 1312) - 0.5) * 0.3),
    meia: vao * entre(MONTE_LARGO, hash(i, t.sem + lado, 1313)),
    entra: fundo * entre(MONTE_FUNDO, hash(i, t.sem + lado, 1314)),
  }))
  const [x0, y0] = noTrecho(t, t.de, t.beiras[0])
  const [x1, y1] = noTrecho(t, t.ate, t.beiras[1])
  return emGrade({
    b: [x0, y0, x1, y1],
    d(x, y) {
      const [u, v] = noTrecho(t, x, y)
      const daBeira = lado === 0 ? v - t.beiras[0] : t.beiras[1] - v
      let doMonte = 99
      for (const m of montes) {
        const k = (u - m.u) / m.meia
        const altura = m.entra * (1 - k * k) + 5 * ruido(u * 0.09 + lado * 31 + t.sem, 7.7)
        const inclina = (2 * m.entra * k) / m.meia
        doMonte = macio(doMonte, (daBeira - altura) / Math.sqrt(1 + inclina * inclina), 6)
      }
      if (doMonte > BARRIGA) return doMonte
      let naTabua = 99
      for (const { u: meio, meia, pontas } of tabuas) {
        const a = Math.abs(u - meio) - meia - 1 + QUINA
        if (a > 12) continue
        const b = Math.max(pontas[0] - v, v - pontas[1]) + QUINA
        naTabua = macio(naTabua, Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(0, Math.max(a, b)) - QUINA, DERRETE)
      }
      return -macio(-doMonte, -naTabua, BARRIGA)
    },
  }, 1.25)
}

const comNeve: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_FRIO
  const t = trechoDaPegada(c, 7)
  const cores = coresDoCais(c.m.madeira)
  const estacas = paresDeEstacas(c, t)
  const tabuas = tabuasDoTrecho(c, t, estacas)
  porPesDasEstacas(c, cena, estacas)
  porVigas(c, cena, t, cores)
  porTabuado(c, cena, t, cores, tabuas)
  porRemendos(c, cena, t, cores, 1)
  const [sx, sy] = sobe(c, c.g * ALTURA_DO_TABUADO)
  for (const lado of [0, 1] as const) porNeve(c, cena, andada(neveNaBeira(c, t, tabuas, lado), sx, sy), 401 + lado)
  porEstacas(c, cena, estacas).forEach((topo, i) => {
    const { raio, sem } = estacas[i]
    porMonteDeNeve(c, cena, topo.x, topo.y, raio * 0.96, sem, (hash(sem, 5, 1313) - 0.5) * 0.9)
  })
}

export const versoesDoPierTorto: VersoesDesenhadas = { canto, juncao, quebrado, estacas: estacasVelhas, neve: comNeve }
