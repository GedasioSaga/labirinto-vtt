/**
 * CAIS DE TÁBUAS TORTAS (22/12/2026, item 16 do goal, família "Cais de madeira"): o cais velho de pescador, visto de cima.
 * As tábuas atravessam o cais, cada uma de uma largura, de um comprimento e um nada fora do esquadro, com a ponta sobrando
 * para a água; pelas frestas aparecem as vigas e a sombra lá embaixo; uma ou duas foram pregadas em diagonal por cima; e
 * de cada lado, em pares, o topo redondo das estacas.
 *
 * A 25% de zoom sobra o pente de tábuas de beira desigual entre os botões claros das estacas: é o que o separa do píer
 * reto (`pier.ts`) e do deque, que têm a beira lisa.
 *
 * As frestas são vazadas: por baixo do tabuado só há um escuro transparente, e quem aparece é a água ou o chão do mapa.
 * Com água pintada aqui, o cais destoava em toda água que não fosse a dela.
 *
 * As duas vistas saem daqui (ver `apoioDoCais.ts`): o pé da estaca vai antes do tabuado e o resto dela, depois.
 *
 * Lê `c.variante` (o jeito que sai do id do objeto): dois cais emendados não repetem as mesmas tábuas.
 *
 * O cais corre no lado maior da pegada. Esticado, ganha tábuas e estacas, nunca tábua esticada. Materiais: `madeira` (o
 * tabuado) e `lenha` (a casca das estacas). As versões estão em `versoes/pierTortoVersoes.ts`.
 */
import { hash, misturar, rgb, type Rgb } from '../../ruido'
import { caixa, type Forma, type Ponto } from './formas'
import type { Cena, MaterialDaPeca } from './motor'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { madeiraCrua } from './apoioDosCaixotes'
import { andada, CINZA_DA_TABUA, doJeito, ESCURO_DO_CAIS, liso, porPe, porTabua, porTora, sobe, type Ponta, type Roda, type Tora } from './apoioDoCais'

// ---------- as medidas (casas) ----------

/** O tabuado fica a esta altura da água, e as estacas passam dele isto. */
export const ALTURA_DO_TABUADO = 0.4
const ESTACA_ACIMA = 0.32
/** A largura média de uma tábua (elas vão de 0,2 a 0,35) e quanto cada uma varia. */
const TABUA = 0.27
const TABUA_VARIA = 0.56
/** Quanto a ponta mais curta fica para dentro da mais comprida, no máximo. */
const PONTA_SOBRA = 0.3
/** O vão entre os pares de estacas e o raio delas, da menor à maior. */
const VAO_DAS_ESTACAS = 1.5
const RAIO_DA_ESTACA: Ponto = [0.155, 0.215]
/** Do cais desta largura para cima a estaca tem a grossura cheia. */
const CAIS_CHEIO = 1.25
/** O vão entre as vigas e quanto a primeira fica para dentro da beira. */
const VAO_DAS_VIGAS = 0.75
const VIGA_PARA_DENTRO = 0.44
/** Até quanto da beira a estaca é daquela beira: a do outro braço do canto não puxa a tábua para ela. */
const ESTACA_NA_BEIRA = 0.5

// ---------- as medidas (px do protótipo) e os ângulos ----------

const FRESTA = 1.9
const MEIA_VIGA = 2.7
const ESPESSURA_DA_TABUA = 3
/** Quanto a tábua sai do esquadro (rad), e a que saiu mais. */
const TORTA = 0.036
const TORTA_DEMAIS = 0.085

/** Um remendo em diagonal: onde ao longo do cais (fração), onde de través (fração da meia largura), o ângulo e o comprimento (casas). */
type Remendo = readonly [number, number, number, number]
/** Os remendos de cada jeito do cais. */
const REMENDOS: readonly (readonly Remendo[])[] = [
  [[0.3, -0.06, 0.62, 1.2], [0.8, 0.12, -1.02, 0.95]],
  [[0.66, 0.04, -0.62, 1.25]],
  [[0.2, 0.1, -0.98, 1], [0.64, -0.08, 0.56, 1.25]],
  [[0.45, 0.02, 0.72, 1.2]],
]
/** O segundo remendo só entra do cais deste comprimento (casas) para cima. */
const CAIS_DE_DOIS_REMENDOS = 3

const VAO_ESCURO = liso(rgb('#1f2326'))
const MADEIRA_NOVA = rgb('#cdb187')

/** As quatro cores do tabuado, tiradas da madeira escolhida: a de quase todas, a clara, a escura e a cinza de velha. */
export interface CoresDoCais {
  readonly meio: Rgb
  readonly clara: Rgb
  readonly escura: Rgb
  readonly velha: Rgb
  readonly nova: Rgb
}

export function coresDoCais(m: MaterialDaPeca): CoresDoCais {
  // Cais nunca é de madeira nova: até a tábua boa já perdeu um tanto da cor.
  const meio = misturar(madeiraCrua(m).rgb, CINZA_DA_TABUA, 0.16)
  return {
    meio,
    clara: misturar(meio, MADEIRA_NOVA, 0.42),
    escura: [meio[0] * 0.8, meio[1] * 0.79, meio[2] * 0.79],
    velha: misturar(meio, CINZA_DA_TABUA, 0.66),
    nova: misturar(meio, MADEIRA_NOVA, 0.72),
  }
}

// ---------- o trecho ----------

/** Um trecho reto do cais: corre em x (ou em y, `dePe`), com as tábuas de través. */
export interface Trecho {
  readonly dePe?: boolean
  /** De onde até onde ele corre (px). */
  readonly de: number
  readonly ate: number
  /** As duas beiras: até onde chega a ponta mais comprida. */
  readonly beiras: Ponto
  readonly sem: number
}

/** Do trecho (ao longo, de través) para a pegada. */
export const noTrecho = (t: Trecho, u: number, v: number): Ponto => (t.dePe === true ? [v, u] : [u, v])

/** Uma tábua do trecho: o meio e a meia largura ao longo dele, e as duas pontas de través. */
export interface TabuaDoTrecho {
  readonly i: number
  readonly u: number
  readonly meia: number
  readonly pontas: Ponto
  /** Qual das pontas partiu (as da beira do vão, na versão quebrada). */
  readonly partida?: 0 | 1
}

/** Onde ficam as vigas, de través. */
export function vigasDoTrecho(c: ContextoDoMovel, { beiras: [v0, v1] }: Trecho): number[] {
  const dentro = Math.min(VIGA_PARA_DENTRO * c.g, (v1 - v0) * 0.3)
  const [a, b] = [v0 + dentro, v1 - dentro]
  const n = Math.max(1, Math.round((b - a) / (VAO_DAS_VIGAS * c.g)))
  return Array.from({ length: n + 1 }, (_, k) => a + ((b - a) * k) / n)
}

export interface EstacaDoCais {
  readonly x: number
  readonly y: number
  readonly raio: number
  readonly sem: number
}

/** As estacas em pares, uma de cada lado, a cada casa e meia. */
export function paresDeEstacas(c: ContextoDoMovel, t: Trecho): EstacaDoCais[] {
  const comprido = t.ate - t.de
  const n = Math.max(1, Math.round(comprido / (VAO_DAS_ESTACAS * c.g)))
  const vao = comprido / n
  return Array.from({ length: n * 2 }, (_, i): EstacaDoCais => {
    const lado = i % 2 === 0 ? 0 : 1
    const sem = t.sem + 40 + i * 5
    const raio = raioDaEstaca(c, sem, t.beiras[1] - t.beiras[0])
    const v = lado === 0 ? t.beiras[0] + raio + 0.6 : t.beiras[1] - raio - 0.6
    const [x, y] = noTrecho(t, t.de + (Math.floor(i / 2) + 0.5) * vao + (hash(i, t.sem, 1101) - 0.5) * 7, v)
    return { x, y, raio, sem }
  })
}

/** O raio de uma estaca num cais de `largura` px: no cais estreito ela afina, senão as duas de um par se encostavam. */
export function raioDaEstaca(c: ContextoDoMovel, sem: number, largura: number): number {
  const cabe = Math.min(1, largura / (CAIS_CHEIO * c.g))
  return c.g * cabe * (RAIO_DA_ESTACA[0] + (RAIO_DA_ESTACA[1] - RAIO_DA_ESTACA[0]) * hash(sem, 1, 1102))
}

/** As tábuas do trecho, repartidas pelo comprimento. A que encosta numa estaca acaba debaixo dela. */
export function tabuasDoTrecho(c: ContextoDoMovel, t: Trecho, estacas: readonly EstacaDoCais[]): TabuaDoTrecho[] {
  const comprido = t.ate - t.de
  const n = Math.max(1, Math.round(comprido / (TABUA * c.g)))
  const larguras = Array.from({ length: n }, (_, i) => 1 + (hash(i, t.sem, 1103) - 0.5) * TABUA_VARIA)
  const soma = larguras.reduce((s, l) => s + l, 0)
  const sobra = Math.min(PONTA_SOBRA * c.g, (t.beiras[1] - t.beiras[0]) * 0.19)
  let onde = t.de
  return larguras.map((l, i): TabuaDoTrecho => {
    const larga = (l / soma) * comprido
    const u = onde + larga / 2
    onde += larga
    const meia = larga / 2 - FRESTA * (0.2 + 0.75 * hash(i, t.sem, 1113))
    const ponta = (lado: 0 | 1): number => {
      const recuo = sobra * hash(i * 2 + lado, t.sem, 1104) ** 1.4
      const livre = lado === 0 ? t.beiras[0] + recuo : t.beiras[1] - recuo
      const dela = estacas.find((e) => {
        const [eu, ev] = noTrecho(t, e.x, e.y)
        return Math.abs(eu - u) < meia + e.raio - 2 && Math.abs(ev - t.beiras[lado]) < ESTACA_NA_BEIRA * c.g
      })
      return dela === undefined ? livre : noTrecho(t, dela.x, dela.y)[1]
    }
    return { i, u, meia, pontas: [ponta(0), ponta(1)] }
  })
}

// ---------- o que vai na cena ----------

/** O escuro debaixo do tabuado, transparente, e as vigas ao comprido. `ate`: as vigas param antes (o vão quebrado). */
export function porVigas(c: ContextoDoMovel, cena: Cena, t: Trecho, cores: CoresDoCais): void {
  const vigas = vigasDoTrecho(c, t)
  const beira = 5
  // Na 3/4 a viga fica logo embaixo da tábua, e não no nível dela.
  const [sx, sy] = sobe(c, c.g * ALTURA_DO_TABUADO - ESPESSURA_DA_TABUA)
  const noAlto = (f: Forma): Forma => andada(f, sx, sy)
  const [x0, y0] = noTrecho(t, t.de + 0.8, vigas[0] - beira)
  const [x1, y1] = noTrecho(t, t.ate - 0.8, vigas[vigas.length - 1] + beira)
  cena.partes.push(c.peca(noAlto(caixa(x0, y0, x1, y1)), VAO_ESCURO, { bisel: 0, contorno: 0, alfa: 0.6, suave: 2.4 }))
  vigas.forEach((v, k) => {
    const [ax, ay] = noTrecho(t, t.de + 0.6, v - MEIA_VIGA)
    const [bx, by] = noTrecho(t, t.ate - 0.6, v + MEIA_VIGA)
    cena.partes.push(c.peca(noAlto(caixa(ax, ay, bx, by, 0.8)), { ...c.m.madeira, rgb: cores.escura }, { eixo: t.dePe === true ? QUARTO : 0, tabua: 0, bisel: 1.4, contorno: 0.2, tom: 0.62, semente: t.sem + k }))
  })
}

/** A cor de uma tábua: quase todas do meio, e uma clara, uma escura ou uma cinza espalhadas, nunca duas iguais juntas. */
function corDaTabua(cores: CoresDoCais, i: number, sem: number): Rgb {
  const q = (i * 0.618 + hash(3, sem, 1105) + hash(i, sem, 1106) * 0.12) % 1
  const cor = q < 0.17 ? cores.clara : q < 0.34 ? cores.velha : q < 0.5 ? cores.escura : cores.meio
  const k = 0.95 + 0.1 * hash(i, sem, 1107)
  return [cor[0] * k, cor[1] * k, cor[2] * k]
}

function pontaSorteada(i: number, sem: number): Ponta {
  const q = hash(i, sem, 1108)
  return q < 0.42 ? 'serrada' : q < 0.86 ? 'gasta' : 'lascada'
}

/** Prega as tábuas do trecho. As de cima da pilha saem no sorteio: em fila, cada uma cobria a vizinha do mesmo lado. */
export function porTabuado(c: ContextoDoMovel, cena: Cena, t: Trecho, cores: CoresDoCais, tabuas: readonly TabuaDoTrecho[]): void {
  const vigas = vigasDoTrecho(c, t)
  const deTraves = t.dePe === true ? 0 : QUARTO
  const ordem = [...tabuas].sort((a, b) => hash(a.i, t.sem, 1109) - hash(b.i, t.sem, 1109))
  for (const { i, u, meia, pontas: [v0, v1], partida } of ordem) {
    const v = (v0 + v1) / 2
    const [x, y] = noTrecho(t, u, v)
    const demais = hash(i, t.sem, 1110) > 0.86 && i > 0 && i < tabuas.length - 1
    porTabua(c, cena, {
      x,
      y,
      ang: deTraves + (hash(i, t.sem, 1111) - 0.5) * 2 * (demais ? TORTA_DEMAIS : TORTA),
      meio: (v1 - v0) / 2,
      meia,
      cor: corDaTabua(cores, i, t.sem),
      sem: t.sem + 100 + i * 7,
      pontas: [partida === 0 ? 'lascada' : pontaSorteada(i * 2, t.sem), partida === 1 ? 'lascada' : pontaSorteada(i * 2 + 1, t.sem)],
      pregos: vigas.map((w) => w - v).filter((a) => Math.abs(a) < (v1 - v0) / 2 - 2),
      altura: c.g * ALTURA_DO_TABUADO,
      degrau: 1.4 + 2.2 * hash(i, t.sem, 1112),
    })
  }
}

/** O remendo: uma tábua mais nova pregada em diagonal por cima das outras. */
export function porRemendo(c: ContextoDoMovel, cena: Cena, cores: CoresDoCais, x: number, y: number, ang: number, comprida: number, sem: number): void {
  const meio = (comprida * c.g) / 2
  porTabua(c, cena, {
    x, y, ang, meio, meia: c.g * 0.105, cor: cores.nova, sem, pontas: ['serrada', 'gasta'], pregos: [-meio + 5, meio - 6], altura: c.g * ALTURA_DO_TABUADO + 3, degrau: 5, nova: true,
  })
}

function toraDaEstaca(c: ContextoDoMovel, e: EstacaDoCais): Tora {
  const acima = c.g * ESTACA_ACIMA * (0.75 + 0.5 * hash(e.sem, 2, 1102))
  const nivel = c.g * ALTURA_DO_TABUADO
  return { x: e.x, y: e.y, raio: e.raio, altura: nivel + acima, degrau: acima, de: nivel, casca: c.m.lenha, sem: e.sem, velha: 0.35 + 0.3 * hash(e.sem, 3, 1102) }
}

/** Os pés das estacas, da água ao tabuado: na 3/4 vão antes dele. */
export function porPesDasEstacas(c: ContextoDoMovel, cena: Cena, estacas: readonly EstacaDoCais[]): void {
  for (const e of estacas) porPe(c, cena, toraDaEstaca(c, e), c.g * ALTURA_DO_TABUADO)
}

/** As estacas do tabuado para cima. Devolve o topo de cada uma. */
export function porEstacas(c: ContextoDoMovel, cena: Cena, estacas: readonly EstacaDoCais[]): Roda[] {
  return estacas.map((e) => porTora(c, cena, toraDaEstaca(c, e)))
}

/** O trecho reto do tamanho da pegada, no lado maior dela. */
export function trechoDaPegada(c: ContextoDoMovel, sem: number): Trecho {
  const dePe = c.h > c.w
  const [hu, hv] = dePe ? [c.hh, c.hw] : [c.hw, c.hh]
  return { dePe, de: -hu + 0.2, ate: hu - 0.8, beiras: [-hv + 0.8, hv - 1.6], sem: doJeito(c, sem) }
}

/** Os remendos deste jeito, no trecho. */
export function porRemendos(c: ContextoDoMovel, cena: Cena, t: Trecho, cores: CoresDoCais, quantos = 2): void {
  const comprido = t.ate - t.de
  const cabem = comprido > CAIS_DE_DOIS_REMENDOS * c.g ? quantos : 1
  REMENDOS[c.variante % REMENDOS.length].slice(0, cabem).forEach(([ao, atraves, ang, comprida], i) => {
    const [x, y] = noTrecho(t, t.de + comprido * ao, (t.beiras[1] - t.beiras[0]) * 0.5 * atraves)
    porRemendo(c, cena, cores, x, y, t.dePe === true ? QUARTO - ang : ang, comprida, doJeito(c, 900 + i * 11))
  })
}

export const montarPierTorto: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_CAIS
  const t = trechoDaPegada(c, 7)
  const cores = coresDoCais(c.m.madeira)
  const estacas = paresDeEstacas(c, t)
  porPesDasEstacas(c, cena, estacas)
  porVigas(c, cena, t, cores)
  porTabuado(c, cena, t, cores, tabuasDoTrecho(c, t, estacas))
  porRemendos(c, cena, t, cores)
  porEstacas(c, cena, estacas)
}
