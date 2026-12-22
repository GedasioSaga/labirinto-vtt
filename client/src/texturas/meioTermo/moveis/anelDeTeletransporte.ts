/**
 * ANEL DE TELETRANSPORTE (22/12/2026, família "Portais de luz" do item 16 do goal): o ponto de chegada feito só de luz,
 * visto do alto. Pousa em qualquer piso: na nave, no laboratório, na clareira, em cima de um tablado. A `plataformaDeRitual`
 * de antes é a de pedra; esta não tem corpo nenhum.
 *
 * COMO LÊ DE LONGE (25%): uma roda fina e acesa, do tamanho de um grupo parado em pé, com o chão clareado por dentro e
 * oito marcas que apontam para o meio. É "fique aqui".
 *
 * COMO É FEITO: três anéis quase encostados, com o piso aparecendo entre eles. Traçados a compasso, com a mesma força na
 * volta inteira, eles liam como fita colada no chão, e com a cor cheia entre um e outro, como a borda de um prato. Por isso
 * cada anel é uma volta de PINCELADAS (arcos que nascem e morrem em ponta, um por cima do outro), e a força da luz corre
 * pela roda: acende de um lado e enfraquece do outro (`corrente`). O claro vai no meio do traço e a tinta viva na beira, que
 * é o que segura a roda na laje clara. As oito marcas são losangos finos, quatro compridos e quatro curtos, fora dos quatro
 * lados certos: iguais e nos lados certos elas liam como mostrador de relógio. O disco é um clarão que escorre dos anéis
 * para dentro, sem beira: com beira, lia como alvo.
 *
 * Sem sombra e sem perspectiva. As outras versões (com a coluna, só a coluna, apagado, e as em laranja) estão em
 * `versoes/anelDeTeletransporteVersoes.ts`. Com a luz desligada no painel (`variante` 1), sobram as marcas no piso.
 */
import type { Rgb } from '../../ruido'
import { elipse, poligono, type Forma, type Ponto } from './formas'
import { ruido, type Cena, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { noTamanho } from './apoioDosLivrosEPapeis'
import { anelExato, passo } from './fossoDeArena'
import { acesa, AZUL, entre, porLuz, tomDaLuz, VOLTA, type TintaDaLuz } from './apoioDosPortaisDeLuz'

/** 2,7 x 2,7 casas, em px do desenho. */
export const PEGADA_DO_ANEL: Ponto = [151.2, 151.2]

// ---------- os anéis ----------

/** Uma pincelada do anel: onde nasce e quanto anda (em voltas), quanto foge do raio (px) e a grossura (1 = a do anel). */
type Pincelada = readonly [number, number, number, number]

interface Anel {
  readonly raio: number
  /** A meia largura do traço na barriga da pincelada (px). */
  readonly meia: number
  readonly pinceladas: readonly Pincelada[]
}

const ANEIS: readonly Anel[] = [
  // O de fora, um fio, com duas falhas.
  { raio: 74.2, meia: 0.85, pinceladas: [[0.02, 0.31, 0, 1], [0.27, 0.22, 0.3, 0.8], [0.53, 0.26, -0.2, 1.1], [0.74, 0.21, 0.2, 0.75]] },
  // O do meio é o anel: nunca some.
  { raio: 69, meia: 1.85, pinceladas: [[0.94, 0.3, 0, 1.1], [0.16, 0.29, 0.35, 0.85], [0.38, 0.32, -0.3, 1.15], [0.62, 0.28, 0.25, 0.9], [0.82, 0.24, -0.25, 1]] },
  // O de dentro, solto do do meio, em três pedaços.
  { raio: 62.2, meia: 0.95, pinceladas: [[0.09, 0.27, 0, 1], [0.41, 0.17, -0.25, 0.85], [0.6, 0.28, 0.2, 1.05]] },
]
const DE_DENTRO = 58
const DE_FORA = 78

/** A força da luz neste rumo (0,5 a 1): duas ondas, uma grande e uma pequena, que correm pela roda. */
const corrente = (u: number, v: number): number => 0.76 + 0.17 * (u * 0.5 - v * 0.86) + 0.07 * (u * u - v * v) + 0.05 * u * v

interface NoTraco {
  /** Quanto o traço cobre o ponto (0 a 1). */
  cobre: number
  /** Do meio do traço (0) à beira (1), na pincelada que mais cobre. */
  daBeira: number
}

/** O quanto as pinceladas dos anéis cobrem o ponto, e em que altura do traço ele está. */
function lerAneis(x: number, y: number, escala: number, saida: NoTraco): void {
  saida.cobre = 0
  saida.daBeira = 1
  const r = Math.hypot(x, y)
  if (r < DE_DENTRO || r > DE_FORA) return
  const volta = Math.atan2(y, x) / VOLTA + 0.5
  for (const { raio, meia, pinceladas } of ANEIS) {
    const fora = r - raio
    if (fora > 3 || fora < -3) continue
    for (const [nasce, anda, foge, grossa] of pinceladas) {
      let t = volta - nasce
      t -= Math.floor(t)
      if (t > anda) continue
      t /= anda
      // Nasce depressa e morre devagar, como o pincel que se levanta.
      const w = meia * grossa * passo(0, 0.12, t) * (1 - t ** 3) ** 0.7
      const d = Math.abs(fora - foge * Math.sin(Math.PI * t))
      const cobre = Math.max(0, Math.min(1, (w - d) * escala + 0.5)) * Math.min(1, w * 1.6)
      if (cobre > saida.cobre) {
        saida.cobre = cobre
        saida.daBeira = Math.min(1, d / (w + 0.01))
      }
    }
  }
}

const RODA: Forma = anelExato(0, 0, DE_DENTRO, DE_FORA)

// ---------- a luz da roda ----------

/** Até onde vai a luz do anel, para fora (px). */
const ALCANCE = 88

/** Uma conta que só depende do raio, já feita de meio em meio px. */
function porRaio(conta: (r: number) => number): Float32Array {
  return Float32Array.from({ length: ALCANCE * 2 + 2 }, (_, i) => conta(i / 2))
}

/** O disco: um véu em toda a roda, mais forte no meio, com a beira mole, e o clarão que escorre dos anéis para os dois lados. */
const VEU = porRaio((r) => 0.1 * (1 - passo(60, 72, r)) + 0.32 * (1 - passo(14, 44, r)))
const PERTO = porRaio((r) => (r < 69 ? 0.5 * passo(30, 69, r) ** 2.2 : 0.42 * (1 - passo(69, ALCANCE, r)) ** 1.5))
/** A beira na tinta viva por baixo de cada traço: é ela que segura a roda no chão claro. */
const BEIRA = porRaio((r) => ANEIS.reduce((k, { raio, meia }) => Math.max(k, 1 - passo(meia * 0.7, meia + 1.5, Math.abs(r - raio))), 0))

/** O disco e os três anéis, numa pintura só: em peças separadas a roda custava o dobro. */
function porRoda(c: ContextoDoMovel, cena: Cena, tinta: TintaDaLuz, sem: number): void {
  const nele: NoTraco = { cobre: 0, daBeira: 1 }
  const doTraco = new Float32Array(3)
  const { viva, clara } = tinta
  const [noMeio, noAnel] = [entre(viva, clara, 0.4), entre(viva, clara, 0.35)]
  porLuz(c, cena, anelExato(0, 0, -1, ALCANCE), clara, sem, (_u, _v, x, y, _p, s, escala) => {
    const r = Math.sqrt(x * x + y * y)
    const i = Math.min(ALCANCE * 2, Math.round(r * 2))
    const [u, v] = r > 1 ? [x / r, y / r] : [0, 0]
    const forca = corrente(u, v)
    s[4] = 1
    // De baixo para cima: o disco, a beira viva do traço e o traço. O clarão escorre em raios largos, desiguais.
    const escorre = 1 + 1.1 * ruido(u * 3.1 + sem, v * 3.1 + r * 0.012)
    let cobre = VEU[i] + PERTO[i] * forca * escorre
    const cor = r < 44 ? noMeio : noAnel
    s[0] = cor[0]
    s[1] = cor[1]
    s[2] = cor[2]
    if (r > DE_DENTRO && r < DE_FORA) {
      cobre = porCimaDe(s, cobre, viva, 0.82 * forca * BEIRA[i])
      lerAneis(x, y, escala, nele)
      if (nele.cobre > 0) {
        tomDaLuz(doTraco, tinta, 0.62 + 0.42 * passo(0.5, 0.86, forca) - 0.4 * passo(0.45, 0.95, nele.daBeira))
        cobre = porCimaDe(s, cobre, doTraco, nele.cobre)
      }
    }
    s[5] = cobre
  })
}

/** Põe a cor com a cobertura `k` por cima da que está em `s` (com a cobertura `debaixo`), e devolve a cobertura das duas. */
function porCimaDe(s: Float32Array, debaixo: number, cor: ArrayLike<number>, k: number): number {
  const total = k + debaixo * (1 - k)
  if (total <= 0) return 0
  const f = k / total
  s[0] += (cor[0] - s[0]) * f
  s[1] += (cor[1] - s[1]) * f
  s[2] += (cor[2] - s[2]) * f
  return total
}

// ---------- as oito marcas ----------

/** Uma marca: em que rumo (em oitavos de volta, já fora dos lados certos), de onde até onde (px) e a meia largura. */
const MARCAS: readonly (readonly [number, number, number, number])[] = [
  [0.5, 59, 43, 2.3],
  [1.49, 58, 50.4, 1.7],
  [2.51, 59.2, 42, 2.4],
  [3.5, 58, 50, 1.7],
  [4.52, 59, 43.4, 2.3],
  [5.5, 57.8, 50.6, 1.6],
  [6.49, 59.2, 42.4, 2.4],
  [7.51, 58, 50.2, 1.7],
]

/** O losango fino, com a barriga perto do anel e a ponta comprida para dentro. `folga` cresce a silhueta, e o par final a desloca. */
function formaDaMarca([oitavo, de, ate, meia]: (typeof MARCAS)[number], folga: number, [dx, dy]: Ponto = [0, 0]): Forma {
  const a = (oitavo / 8) * VOLTA
  const [co, si] = [Math.cos(a), Math.sin(a)]
  const em = (r: number, q: number): Ponto => [co * r - si * q + dx, si * r + co * q + dy]
  const barriga = de - (de - ate) * 0.3
  return poligono([em(de + folga, 0), em(barriga, meia + folga * 0.8), em(ate - folga * 1.6, 0), em(barriga, -meia - folga * 0.8)])
}

function porMarcas(c: ContextoDoMovel, cena: Cena, tinta: TintaDaLuz, sem: number): void {
  MARCAS.forEach((marca, i) => {
    porLuz(c, cena, formaDaMarca(marca, 0.9), tinta.viva, sem + i * 2, acesa(0.72), 1)
    porLuz(c, cena, formaDaMarca(marca, 0), tinta.alva, sem + i * 2 + 1, acesa(1))
  })
}

/** Do piso para cima: o disco com os anéis e as marcas. */
export function rodaDeLuz(c: ContextoDoMovel, cena: Cena, tinta: TintaDaLuz, sem: number): void {
  porRoda(c, cena, tinta, sem)
  porMarcas(c, cena, tinta, sem + 10)
}

// ---------- apagado: as marcas no piso ----------

const RISCADO: Rgb = [0x4a, 0x44, 0x42]
const LASCA_CLARA: Rgb = [0xe6, 0xdf, 0xd0]

/** O que a luz deixou riscado no piso: o sulco escuro, com a lasca clara do lado de baixo, gasto em trechos. */
export function marcasNoPiso(c: ContextoDoMovel, cena: Cena, sem: number, [lx, ly]: Ponto): void {
  const nele: NoTraco = { cobre: 0, daBeira: 1 }
  const gasto = (x: number, y: number): number => Math.max(0, Math.min(1, 0.86 + 1.5 * ruido(x * 0.045 + sem, y * 0.045) + 0.6 * ruido(x * 0.21, y * 0.21 + sem)))
  const noPiso = (dx: number, dy: number, alfa: number): Textura => (_u, _v, x, y, _p, s, escala) => {
    lerAneis(x - dx, y - dy, escala, nele)
    s[4] = 0.4
    s[5] = alfa * nele.cobre * gasto(x, y)
  }
  // O piso chamuscado em volta, quase nada.
  porLuz(c, cena, elipse(0, 0, 82, 82), RISCADO, sem, (_u, _v, x, y, _p, s) => {
    const r = Math.hypot(x, y)
    const perto = 1 - passo(3, 15, Math.abs(r - 67))
    s[4] = 0.4
    s[5] = (0.2 * perto + 0.05 * (1 - passo(20, 60, r))) * (0.7 + 1.3 * Math.max(0, 0.3 + ruido(x * 0.08, y * 0.08 + sem)))
  })
  porLuz(c, cena, RODA, LASCA_CLARA, sem + 1, noPiso(-lx, -ly, 0.5))
  porLuz(c, cena, RODA, RISCADO, sem + 2, noPiso(0, 0, 0.72))
  MARCAS.forEach((marca, i) => {
    const alfa = 0.35 + 0.35 * gasto(...marcaEm(marca))
    porLuz(c, cena, formaDaMarca(marca, 0.2, [-lx, -ly]), LASCA_CLARA, sem + 10 + i, acesa(0.6 * alfa))
    porLuz(c, cena, formaDaMarca(marca, 0.2), RISCADO, sem + 20 + i, acesa(alfa))
  })
}

function marcaEm([oitavo, de, ate]: (typeof MARCAS)[number]): Ponto {
  const a = (oitavo / 8) * VOLTA
  const r = (de + ate) / 2
  return [Math.cos(a) * r, Math.sin(a) * r]
}

/** O escuro levantado das marcas no piso. */
export const ESCURO_DO_PISO: Rgb = [0x48, 0x43, 0x41]

export const soAneis = (tinta: TintaDaLuz, sem = 7): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_DO_PISO
  noTamanho(c, cena, PEGADA_DO_ANEL, (alvo) => {
    if (c.variante === 1) marcasNoPiso(c, alvo, sem, luzDoRisco(c.giro))
    else rodaDeLuz(c, alvo, tinta, sem)
  })
}

/** Para onde a luz da tela bate no sulco (px), na posição da coisa: a lasca clara fica do lado contrário. */
export function luzDoRisco(giro: number): Ponto {
  const a = -(Math.round(giro / 90) * Math.PI) / 2
  const [co, si] = [Math.cos(a), Math.sin(a)]
  return [(-0.79 * co + 0.61 * si) * 1.1, (-0.79 * si - 0.61 * co) * 1.1]
}

export const montarAnelDeTeletransporte = soAneis(AZUL)
