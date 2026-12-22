/**
 * As VERSÕES da FONTE EM TREVO (22/12/2026, item 16 do goal): a seca, a quebrada e a da neve. A versão de partida (com água)
 * é o `montarFonteEmTrevo` de `../fonteEmTrevo.ts`.
 *
 * De longe elas se separam pela cor do tanque: azul, barro com folhas, azul pela metade com a mureta aberta, gelo claro.
 */
import { hash, type Rgb } from '../../../ruido'
import { corDaFolha, porFolhaCaida, type FolhaCaida } from '../../../../carimbos/pintados/_folhaCaida'
import type { ContextoDoCarimbo } from '../../../../carimbos/pintados/pintura'
import { ruido, type Cena } from '../motor'
import type { ContextoDoMovel } from '../contexto'
import type { Ponto } from '../formas'
import { mancha } from '../apoioDosCaixotes'
import { distanciaAoTraco, liso, tingir, traco } from '../apoioDosLivrosEPapeis'
import { limitar } from '../apoioDosArcosDePedra'
import { bloco, porPedraCaida, porPedrisco, porTom, tonsDaRuina } from '../apoioDaRuinaDePedra'
import type { TonsDaPedra } from '../pedraPartida'
import { naTela } from '../pilhaDeFatias'
import { desenharNaTela, porManto, sombrear } from '../apoioDasPlataformasRedondas'
import { aguaParada, levantarFonte, LUZ_DA_AGUA, macio, medirTrevo, plantaDaFonte, porMontinho, TREVO, type Fundo, type NoTanque, type PlantaDaFonte } from '../fonteEmTrevo'
import type { VersoesDesenhadas } from '.'

/** Um ponto escrito na medida de partida, levado ao tamanho e ao giro desta fonte (px na cena da tela). */
function noLugar(q: PlantaDaFonte, [x, y]: Ponto): Ponto {
  const [tx, ty] = naTela(x, y, q.quartos)
  return [q.cx + tx * q.sx, q.cy + ty * q.sy]
}

// ---------- a seca ----------

const LODO: Rgb = [0x74, 0x68, 0x54]
const LIMO: Rgb = [0x6f, 0x7d, 0x4b]

/** As lajes do fundo: quantas em cada lóbulo, em leque a partir do montinho, e a que distância do meio a fiada muda (px). */
const LAJES_DO_FUNDO = 4
const FIADA_DO_FUNDO = 41

/** As juntas das lajes do fundo, na força pedida. */
function porJuntas(s: Float32Array, m: NoTanque, escala: number, q: PlantaDaFonte, forca: number): void {
  const longe = Math.sqrt(m.px * m.px + m.py * m.py) || 1
  const fiada = longe < FIADA_DO_FUNDO ? 0 : 1
  const noLeque = ((Math.atan2(m.py, m.px) - (q.quartos * Math.PI) / 2) / (Math.PI * 2) + 0.75) * 3 * LAJES_DO_FUNDO + 0.5 * fiada + 0.5
  const deTraves = (Math.abs(noLeque - Math.round(noLeque)) * Math.PI * 2 * longe) / (3 * LAJES_DO_FUNDO)
  sombrear(s, forca * traco((Math.min(deTraves, Math.abs(longe - FIADA_DO_FUNDO)) + 0.6 * m.treme) * q.k, 0.6, escala))
}

/** O fundo de pedra com o lodo que secou em cima, e a linha verde de onde a água parava. */
const fundoSeco = (tons: TonsDaPedra): Fundo => (s, m, escala, q) => {
  const nuvem = ruido(m.x * 0.07 + 2, m.y * 0.07) + 0.5 * m.treme
  porTom(s, tons, -0.34 + 0.6 * nuvem, 1)
  const lodo = macio((m.w + 10 * ruido(m.x * 0.06 + 8, m.y * 0.06) - 7) / 3)
  tingir(s, LODO, 0.86 * lodo)
  s[3] += ruido(m.x * 0.5, m.y * 0.5) * 0.1
  // O lodo cobre umas juntas e deixa ver outras.
  porJuntas(s, m, escala, q, 0.4 * (1 - 0.82 * lodo))
  tingir(s, LIMO, 0.7 * limitar(1.2 - Math.abs(m.w - 2 - 1.6 * m.treme) / 2.2, 0, 1) * limitar(0.75 + 1.4 * nuvem, 0, 1))
}

const CASTANHA = corDaFolha('#ad6d44', '#8c5234', '#5f3b2a')
const PALHA = corDaFolha('#bd9155', '#946b38', '#63472c')
/** As folhas: onde (px), o rumo, o comprimento e o feitio. O vento as juntou nos dois lóbulos de baixo. */
const FOLHAS: readonly (readonly [number, number, number, number, FolhaCaida['feitio']])[] = [
  [41, 25, 0.5, 14, 'cinco'],
  [30, 33, 2.1, 12, 'gota'],
  [47, 9, -0.7, 11, 'gota'],
  [24, 23, -1.9, 12, 'tres'],
  [36, 13, 1.2, 10.5, 'gota'],
  [-36, 30, 2.7, 13.5, 'cinco'],
  [-45, 17, 0.9, 11, 'gota'],
  [-27, 24, -0.4, 11.5, 'gota'],
  [-32, 9, -2.4, 10.5, 'tres'],
  [9, -47, 0.2, 12, 'gota'],
  [-13, -39, 2.3, 12.5, 'tres'],
  [15, -31, 1.4, 10.5, 'gota'],
  [-54, -5, -0.9, 11, 'gota'],
]

function porFolhas(t: ContextoDoMovel, tela: Cena, q: PlantaDaFonte): void {
  const carimbo: ContextoDoCarimbo = { giro: 0, semente: 3, peca: t.peca, g: t.g }
  FOLHAS.forEach(([x, y, rumo, comprimento, feitio], i) => {
    const [px, py] = noLugar(q, [x, y])
    const h = (k: number): number => hash(i, k, 5031)
    porFolhaCaida(
      carimbo,
      tela,
      { feitio, x: px, y: py, rumo: rumo + (q.quartos * Math.PI) / 2, comprimento: comprimento * q.k, largura: comprimento * q.k * (feitio === 'gota' ? 0.6 : 0.86), curva: (h(1) - 0.5) * 0.4, tomba: (h(2) - 0.5) * 0.5, semente: 600 + i },
      i % 3 === 1 ? PALHA : CASTANHA,
      { alto: 1.8 * q.k },
    )
  })
}

// ---------- a quebrada ----------

/** O lóbulo que abriu: o de baixo à direita. */
const ABERTO = 1

const AGUA_RASA: Rgb = [0x50, 0x7f, 0x8c]
/** O fio que ainda corre do que sobrou até o chão (px a partir do meio), e a poça que ele faz lá fora. */
const FIO_QUE_VAZA: readonly Ponto[] = [[9, 9], [21, 9], [29, 17], [38, 20], [43, 31], [52, 38], [54, 50]]
const POCA: readonly Ponto[] = [[45, 46], [52, 42], [60, 48], [61, 56], [53, 61], [44, 58], [41, 51]]

/** O que sobrou de água fica nos dois lóbulos inteiros; no aberto, o fundo molhado e o resto que ainda corre para fora. */
const aguaQueVazou = (tons: TonsDaPedra): Fundo => (s, m, escala, q) => {
  const [lx, ly] = q.lobulos[ABERTO]
  const l = Math.hypot(lx, ly)
  const paraFora = (m.px * lx + m.py * ly) / l
  const nuvem = ruido(m.x * 0.08 + 2, m.y * 0.08) + 0.5 * m.treme
  const tem = m.w < 0 ? 0 : macio((13 - paraFora + 16 * ruido(m.x * 0.06 + 8, m.y * 0.06)) / 2)
  if (tem < 1) {
    porTom(s, tons, m.w < 0 ? -0.36 + 1.3 * ruido(m.x * 0.34, m.y * 0.34) : -0.46 + 0.6 * nuvem, 0.95)
    if (m.w > 0) porJuntas(s, m, escala, q, 0.34)
    const [x, y] = naTela(m.px, m.py, (4 - q.quartos) % 4)
    const doFio = (distanciaAoTraco(x, y, FIO_QUE_VAZA) - 3 - 2.6 * ruido(m.x * 0.1, m.y * 0.1 + 4)) * q.k
    sombrear(s, 0.2 * limitar(1 - doFio / 4, 0, 1))
    tingir(s, AGUA_RASA, 0.86 * limitar(0.5 - doFio * escala, 0, 1))
    tingir(s, LUZ_DA_AGUA, 0.55 * traco(doFio + 1.5, 0.5, escala) * limitar(5 * ruido(m.x * 0.11 + 4, m.y * 0.11), 0, 1))
  }
  if (tem > 0) {
    const [r, g, b] = [s[0], s[1], s[2]]
    aguaParada(s, m, escala, q)
    s[0] = r + (s[0] - r) * tem
    s[1] = g + (s[1] - g) * tem
    s[2] = b + (s[2] - b) * tem
    // A beira do que sobrou, clara e rasa.
    if (tem < 1) tingir(s, LUZ_DA_AGUA, 0.42 * limitar(1 - Math.abs(tem - 0.6) * 2.4, 0, 1))
  }
}

/** O chão molhado diante da abertura, em volta da poça. */
const MOLHADO: readonly Ponto[] = [[46, 4], [62, 10], [69, 22], [66, 36], [70, 50], [64, 63], [50, 68], [36, 64], [26, 54], [20, 36]]
/** Os blocos da mureta no chão: onde (px), o giro e os meios lados. */
const CAIDOS: readonly (readonly [number, number, number, number, number])[] = [
  [60, 41, 1.05, 10.6, 5.4],
  [36, 57.4, 0.14, 10.8, 5.4],
  [59.4, 60, -0.5, 6.2, 4.4],
]

function porMolhado(t: ContextoDoMovel, tela: Cena, q: PlantaDaFonte): void {
  const pontos = MOLHADO.map((p) => noLugar(q, p))
  tela.partes.push(
    t.peca(mancha(pontos), liso([0x4c, 0x56, 0x58]), { bisel: 0, contorno: 0, suave: 3.4, alfa: 0.4, semente: 41 }),
    t.peca(mancha(POCA.map((p) => noLugar(q, p))), liso(AGUA_RASA), {
      bisel: 0,
      contorno: 0.1,
      suave: 0.8,
      alfa: 0.86,
      semente: 43,
      textura: (_u, _v, x, y, _p, s, escala) => tingir(s, LUZ_DA_AGUA, 0.5 * traco(ruido(x * 0.09, y * 0.09) * 11 - 1, 0.5, escala)),
    }),
  )
}

function porBlocosCaidos(t: ContextoDoMovel, tela: Cena, q: PlantaDaFonte, tons: TonsDaPedra): void {
  const blocos = CAIDOS.map(([x, y, ang, a, b], i) => {
    const [px, py] = noLugar(q, [x, y])
    return { x: px, y: py, ang: ang + (q.quartos * Math.PI) / 2, a: a * q.k, b: b * q.k, sem: 640 + i * 7 }
  }).sort((a, b) => a.y - b.y)
  porPedrisco(t, tela, blocos.map((p) => [p.x - 4 * q.k, p.y - 4 * q.k, 11 * q.k, 5] as const), tons, 660)
  for (const p of blocos) {
    porPedraCaida(t, tela, {
      ...p,
      pontos: bloco(p.a, p.b, p.sem, 1.2),
      tons,
      mat: t.m.pedra,
      alto: 7 * q.k,
      tom: 0.95 + 0.1 * hash(p.sem, 2, 5032),
      chanfro: 1.9,
      canto: 1.2,
      roida: 0.7,
      lascas: [{ x: p.a * 0.94, y: p.b * 0.9, rumo: 0.7, meia: p.b * 0.8, fundo: p.b * 0.55 }],
      projeta: { dist: 3.2, forca: 0.42, suave: 1.5 },
    })
  }
}

// ---------- a neve ----------

const GELO_DA_BEIRA: Rgb = [0xc4, 0xda, 0xe2]
const GELO: Rgb = [0xa6, 0xc4, 0xd1]
const GELO_DO_FUNDO: Rgb = [0x8b, 0xae, 0xbf]
const TRINCA: Rgb = [0xe6, 0xef, 0xf3]
/** As trincas do gelo (px a partir do meio da fonte). */
const TRINCAS: readonly (readonly Ponto[])[] = [
  [[14, 12], [23, 19], [27, 28], [38, 33]],
  [[27, 28], [22, 37]],
  [[23, 19], [36, 14], [49, 17]],
  [[-16, 10], [-27, 9], [-35, 17], [-47, 14]],
  [[-35, 17], [-33, 30], [-39, 37]],
  [[3, -20], [-3, -32], [5, -42], [1, -56]],
  [[-3, -32], [-15, -37], [-22, -46]],
]

const gelo: Fundo = (s, m, escala, q) => {
  const onda = 6 * ruido(m.x * 0.055 + 3, m.y * 0.055) + 2 * m.treme
  const doMeio = macio((m.w + onda - 3) / 3)
  const doFundo = macio((m.w + 1.6 * onda - 12) / 3.4)
  for (let i = 0; i < 3; i += 1) {
    const raso = GELO_DA_BEIRA[i] + (GELO[i] - GELO_DA_BEIRA[i]) * doMeio
    s[i] = raso + (GELO_DO_FUNDO[i] - raso) * doFundo
  }
  const [x, y] = naTela(m.px, m.py, (4 - q.quartos) % 4)
  let perto = Infinity
  for (const t of TRINCAS) perto = Math.min(perto, distanciaAoTraco(x, y, t))
  tingir(s, TRINCA, 0.8 * traco(perto * q.k, 0.5, escala))
}

/** A neve da mureta (rala aqui e ali) e a que ficou em cima das pedras do montinho. */
function porNeve(t: ContextoDoMovel, tela: Cena, q: PlantaDaFonte): void {
  const [x0, y0] = [q.cx - 74 * q.sx, q.cy - 74 * q.sy]
  porManto(
    t,
    tela,
    [x0, y0, q.cx + 74 * q.sx, q.cy + 74 * q.sy],
    (x, y) => {
      medirTrevo(q, (x - q.cx) / q.sx, (y - q.cy) / q.sy)
      const dentro = (TREVO.r - q.oco) * q.k
      if (dentro < -8) return dentro
      const fora = (42 - TREVO.r) * q.k
      const cobre = 10 * (0.34 + 2.1 * ruido(x * 0.032 + 5, y * 0.032)) + 3 * ruido(x * 0.12, y * 0.12 + 7)
      return Math.min(dentro - 0.6, fora - 2.6 + 1.6 * ruido(x * 0.2, y * 0.2), cobre)
    },
    2.4,
    81,
  )
}

/** Os montes de neve do montinho: onde (px) e de que tamanho. */
const MONTES: readonly (readonly [number, number, number])[] = [[-7, -13.6, 5.4], [6, -12.6, 4.6], [-13.6, -3.6, 4.4], [12.4, -2.8, 4.6], [-10.6, 7, 5], [9, 8.2, 5], [-1.4, 11.6, 4.8]]

function porNeveNoMontinho(t: ContextoDoMovel, tela: Cena, q: PlantaDaFonte): void {
  const montes = MONTES.map(([x, y, r]) => [...noLugar(q, [x, y]), r * q.k] as const)
  porManto(
    t,
    tela,
    [q.cx - 24 * q.sx, q.cy - 24 * q.sy, q.cx + 24 * q.sx, q.cy + 24 * q.sy],
    (x, y) => {
      let neve = -9
      for (const [mx, my, r] of montes) neve = Math.max(neve, r - Math.hypot(x - mx, (y - my) * 1.15))
      return neve + 1.8 * ruido(x * 0.2 + 3, y * 0.2)
    },
    1.8,
    85,
  )
}

// ---------- as versões ----------

export const versoesDaFonteEmTrevo: VersoesDesenhadas = {
  seca: (c, cena) =>
    desenharNaTela(c, cena, (t, tela, quartos) => {
      const q = plantaDaFonte(t, quartos, 190, 0.4)
      const tons = tonsDaRuina(t.m.pedra)
      levantarFonte(t, tela, q, { fundo: fundoSeco(tons), musgo: 0.3 })
      porMontinho(t, tela, q, tons, { fio: null })
      porFolhas(t, tela, q)
    }),
  quebrada: (c, cena) =>
    desenharNaTela(c, cena, (t, tela, quartos) => {
      const q = plantaDaFonte(t, quartos, 290, 1, ABERTO)
      const tons = tonsDaRuina(t.m.pedra)
      porMolhado(t, tela, q)
      levantarFonte(t, tela, q, { fundo: aguaQueVazou(tons), musgo: 0.42 })
      porMontinho(t, tela, q, tons, { fio: null })
      porBlocosCaidos(t, tela, q, tons)
    }),
  comNeve: (c, cena) =>
    desenharNaTela(c, cena, (t, tela, quartos) => {
      const q = plantaDaFonte(t, quartos, 390, 0.2)
      const tons = tonsDaRuina(t.m.pedra)
      levantarFonte(t, tela, q, { fundo: gelo, musgo: 0 })
      porNeve(t, tela, q)
      porMontinho(t, tela, q, tons, { fio: { beira: [0x9b, 0xbd, 0xce], miolo: [0xe2, 0xec, 0xf1] } })
      porNeveNoMontinho(t, tela, q)
    }),
}
