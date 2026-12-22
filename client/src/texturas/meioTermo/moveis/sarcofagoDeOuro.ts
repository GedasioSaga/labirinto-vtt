/**
 * SARCÓFAGO DE OURO (22/12/2026, item 16, família Lápides e túmulos): o sarcófago em FORMA DE GENTE visto de cima, com o
 * toucado de riscas, o rosto, as mãos cruzadas no peito e a coluna de sinais, em cima de uma base de pedra rente.
 *
 * Usa-se: sozinho no centro da câmara do faraó, na sala do tesouro, na cripta de um rei esquecido, no museu.
 *
 * Como lê a 25% de zoom: a SILHUETA de gente deitada (cabeça, ombros largos, pés estreitos) em ouro, com a cabeça listrada de
 * azul. Os outros sarcófagos do catálogo são todos retângulos; este tem de se entender antes do rosto aparecer. De perto, cada
 * faixa do corpo tem um fio de luz e os sinais da coluna são inventados.
 *
 * O ouro não brilha como plástico: ele é uma escada de cinco tons (a das moedas), e o tom sai de para onde a tampa curva olha.
 * Cada faixa do corpo desce no meio, como desce numa barriga: retas, as faixas liam como estrado de cama.
 *
 * Quatro desenhos: fechado, com a tampa ao lado, aceso e o de madeira pintada (`versoes/sarcofagoDeOuroVersoes.ts`). A figura é
 * uma só (`porTampaDeGente`), pintada com a paleta e o desgaste de cada um.
 *
 * Material: `pedra` (a base). O ouro e as tintas são os do sarcófago.
 */
import { limitar01, rgb, type Rgb } from '../../ruido'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { cadeia, caixa, capsula, dentroDe, elipse, elipseGirada, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type OpcoesDaPeca } from './motor'
import { claridade, inclinacaoDoRolo, liso, luzNaCoisa, noTamanho, risco, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import { mancha } from './apoioDosCaixotes'
import { coisaEm, type Coisa } from './apoioDasMiudezasDeMesa'
import { conter } from './apoioDoTesouro'
import { AZUL } from './apoioDosPortaisDeLuz'
import { porPedraTalhada, racha, tonsDaRuina } from './apoioDaRuinaDePedra'
import { arco, curva, distanciaAoSinal, gravado, VOLTA, type Sinal } from './apoioDasLapidesETumulos'

/** O tamanho em que tudo aqui foi desenhado (px): 1 x 2,4 casas. */
const PEGADA_DO_SARCOFAGO: Ponto = [56, 134.4]
/** A altura da tampa (px): meia casa. */
export const ALTURA_DO_SARCOFAGO = 0.5 * G
/** O escuro em que o motor levanta o pixel escuro demais: o do ouro na sombra. */
const ESCURO_DO_SARCOFAGO: Rgb = [0x54, 0x42, 0x30]
const PI = Math.PI

// ---------- as cores ----------

/** Do escuro ao brilho. */
type Escada = readonly [Rgb, Rgb, Rgb, Rgb, Rgb]

export interface Paleta {
  readonly ouro: Escada
  /** A faixa escura entre duas de ouro. */
  readonly marrom: Rgb
  /** A coluna e o colar, e a risca escura do toucado. */
  readonly azul: Rgb
  readonly risca: Rgb
  /** A faixa quente do colar. */
  readonly barro: Rgb
  /** O risco dos olhos, da boca e das dobras. */
  readonly traco: Rgb
  readonly sinais: Rgb
}

export const DE_OURO: Paleta = {
  ouro: [rgb('#77592f'), rgb('#a87c36'), rgb('#d0a448'), rgb('#e6c672'), rgb('#f0e0b4')],
  marrom: rgb('#6e4c28'),
  azul: rgb('#43608a'),
  risca: rgb('#3f5274'),
  barro: rgb('#96502f'),
  traco: rgb('#4a3424'),
  sinais: rgb('#ead08a'),
}

/** O ponto da escada em `t`, de 0 a 1, escrito na saída da textura. */
function naEscada(s: Float32Array, tons: Float32Array, t: number): void {
  const k = limitar01(t) * 4
  const i = k >= 4 ? 3 : Math.floor(k)
  for (let j = 0; j < 3; j += 1) s[j] = tons[i * 3 + j] + (tons[i * 3 + 3 + j] - tons[i * 3 + j]) * (k - i)
}

// ---------- a silhueta ----------

/** Onde acaba a cabeça redonda e onde é o pé (px). */
const CABECA = -47
const PE = 62.4
const RAIO_DO_PE = 2.6
/** A meia largura em cada altura, da cabeça ao pé: os ombros largos e o corpo que afina. */
const PERFIL: readonly Ponto[] = [[CABECA, 14.2], [-41, 14.6], [-36, 16.2], [-31.5, 19.4], [-27, 21.8], [-21, 22.7], [-12, 22.3], [0, 20.4], [13, 17.6], [26, 15], [38, 13], [47, 12.2], [52, 12.8], [57, 13.8], [PE, 13.6]]
const PASSO_DO_PERFIL = 0.25
/** A meia largura e a inclinação da beira, contadas uma vez: a figura inteira pergunta por elas a cada pixel. */
const LARGURAS = ((): Float64Array => {
  const pontos = curva(PERFIL, 8)
  const n = Math.ceil((PE - CABECA) / PASSO_DO_PERFIL) + 2
  let j = 1
  return Float64Array.from({ length: n }, (_, i) => {
    const y = CABECA + i * PASSO_DO_PERFIL
    while (j < pontos.length - 1 && pontos[j][0] < y) j += 1
    const [[y0, w0], [y1, w1]] = [pontos[j - 1], pontos[j]]
    return w0 + (w1 - w0) * limitar01((y - y0) / (y1 - y0 || 1))
  })
})()

/** A meia largura do sarcófago na altura `y`. */
export function meiaLargura(y: number): number {
  if (y < CABECA) return 14.2 * Math.sqrt(Math.max(0, 1 - ((y - CABECA) / 15) ** 2))
  return LARGURAS[Math.min(LARGURAS.length - 1, Math.floor((y - CABECA) / PASSO_DO_PERFIL))]
}

/** O contorno de gente, crescido (ou encolhido) de `folga` px. */
export function contornoDeGente(folga: number): Forma {
  const cabeca = elipse(0, CABECA, 14.2, 15)
  return {
    b: [-22.8 - folga, CABECA - 15 - folga, 22.8 + folga, PE + folga],
    d(x, y) {
      if (y < CABECA) return cabeca.d(x, y) - folga
      const i = Math.min(LARGURAS.length - 2, Math.floor((y - CABECA) / PASSO_DO_PERFIL))
      const inclina = (LARGURAS[i + 1] - LARGURAS[i]) / PASSO_DO_PERFIL
      const lado = ((x < 0 ? -x : x) - LARGURAS[i]) / Math.sqrt(1 + inclina * inclina)
      const pe = y - PE
      if (lado <= -RAIO_DO_PE || pe <= -RAIO_DO_PE) return Math.max(lado, pe) - folga
      return Math.hypot(lado + RAIO_DO_PE, pe + RAIO_DO_PE) - RAIO_DO_PE - folga
    },
  }
}

// ---------- a pintura ----------

/** O desgaste da tinta: onde ela saltou aparece a madeira. */
interface Desgaste {
  readonly madeira: Rgb
  readonly sem: number
  /** Quanto da tinta foi embora (de 0 a 1). */
  readonly parte: number
}

interface Pintura {
  readonly paleta: Paleta
  readonly desgaste?: Desgaste
  /** A joia do peito e os sinais acesos. */
  readonly aceso?: boolean
  readonly rachas?: readonly (readonly Ponto[])[]
}

/** A tinta velha: sai em placas compridas, no rumo da tábua, com a beira levantada pegando luz. */
function gastar({ madeira, sem, parte }: Desgaste): Risco {
  const falta = (px: number, py: number): number => ruido(px * 0.17 + sem, py * 0.075 + 7) * 1.25 + ruido(px * 0.52, py * 0.3 + sem) * 0.75 + ruido(px * 1.3, py * 0.9 + 3) * 0.3 - (0.62 - parte)
  return (px, py, s, escala) => {
    const v = falta(px, py)
    if (v < -0.09) return
    if (v > 0) {
      const k = limitar01(v * 5 * escala)
      const daMadeira = s[3]
      tingir(s, madeira, 0.94 * k)
      s[3] = daMadeira + k * (0.34 * ruido(px * 1.5 + sem, py * 0.1) + 0.14 * ruido(px * 3.1, py * 0.3) - 0.03)
      // A sombra da beira da tinta, na madeira logo ao lado.
      if (v < 0.12) s[3] -= 0.24 * (1 - v / 0.12) * k
    } else s[3] += 0.12 * (1 + v / 0.09)
  }
}

/** A cobertura (0 a 1) de uma faixa de `a` a `b`, com a beira de um pixel. */
const naFaixa = (v: number, a: number, b: number, escala: number): number => limitar01(Math.min(v - a, b - v) * escala + 0.5)

/** A mesma faixa quando o desenho se repete de `passo` em `passo`: a beira que cai na emenda também sai macia. */
const naRepetida = (v: number, passo: number, a: number, b: number, escala: number): number => {
  const f = v - Math.floor(v / passo) * passo
  return Math.max(naFaixa(f, a, b, escala), naFaixa(f - passo, a, b, escala), naFaixa(f + passo, a, b, escala))
}

/** Onde um ponto está num rolo de raio `r` que vai de `a` a `b`: ao longo dele (px) e, de través, de -1 a 1 em x e em y. */
function noRolo([ax, ay]: Ponto, [bx, by]: Ponto, r: number): (px: number, py: number) => readonly [number, number, number] {
  const l = Math.hypot(bx - ax, by - ay)
  const [ux, uy] = [(bx - ax) / l, (by - ay) / l]
  return (px, py) => {
    const q = ((py - ay) * ux - (px - ax) * uy) / r
    return [(px - ax) * ux + (py - ay) * uy, -q * uy, q * ux]
  }
}

/** De quantos em quantos px há uma faixa no corpo, e quanto ela desce no meio. */
const PASSO_DA_FAIXA = 4.5
const BARRIGA_DA_FAIXA = 2.3
/** O mesmo para as riscas do toucado. */
const PASSO_DA_RISCA = 3.3
/** Daqui para cima o corpo está todo debaixo do toucado: nem se pinta (px). */
const COMECO_DO_CORPO = -40
/** O que a inclinação da tampa muda na escada do ouro e na luz das tintas. */
const VOLUME_NO_OURO = 1
const VOLUME_NA_TINTA = 0.85

const SINAIS: readonly Sinal[] = [
  [[[-2.5, 0], [-1.2, -1.2], [0.6, -1.3], [2.5, 0.2], [0.4, 1.1], [-1.4, 0.9], [-2.5, 0]], [[-0.1, 0], [0.2, 0]]],
  [[[-2.6, 0.5], [-1.6, -0.9], [-0.6, 0.7], [0.4, -0.9], [1.4, 0.7], [2.6, -0.7]]],
  [arco(0, 0, 1.7, 1.6, 0, VOLTA, 9), [[0, 0], [0.1, 0]]],
  [[[-2.1, 1.6], [-1, -0.6], [0.5, -1.6], [2, -1]], [[0.4, -1.4], [0.2, 1.7]], [[-1.2, 1.7], [1.7, 1.7]]],
  [[[-2, 1.4], [0, -1.7], [2, 1.4], [-2, 1.4]]],
  [arco(0, -0.6, 1.9, 1.9, 0.25, PI - 0.25, 7), [[0, -1.4], [0.1, -1.4]]],
  [[[-2.2, -1.1], [2.2, -1.1]], [[-2.2, 1.2], [2.2, 1.2]], [[-0.9, -1.1], [-0.9, 1.2]], [[0.9, -1.1], [0.9, 1.2]]],
  [[[0, 1.9], [0, -1.7]], [[-1.9, -1.3], [0, 0.6], [1.9, -1.3]]],
  [[[-2.5, 1.1], [-1.4, -0.8], [0, 0.8], [1.2, -1], [2.4, 0.1]]],
]
/** O alto e o pé da coluna, a meia largura em cada ponta e o vão de cada sinal (px). */
const COLUNA = { de: -1.4, ate: 49.4, emCima: 5.1, embaixo: 4, vao: 5.6 } as const
/** Até onde os sinais acesos clareiam o ouro ao lado da coluna (px). */
const CLARAO_DA_COLUNA = 7

/** O canal mais forte que a pintura pode ter: a quina ainda soma a luz dela, e o ouro estourado vira laranja de placa. */
const TETO_DO_OURO = 188
/** A madeira por baixo da tinta, para a racha: a sombra, o meio e a luz. */
const TABUA: readonly [Rgb, Rgb, Rgb] = [rgb('#4e3a26'), rgb('#8a6b49'), rgb('#b8986c')]

/** O que toda parte da tampa usa para se pintar. */
interface Pincel {
  readonly coisa: Coisa
  readonly paleta: Paleta
  readonly aceso: boolean
  readonly sem: number
  /** Põe uma parte na cena, com o desgaste, a racha e o teto do claro por cima da pintura dela. */
  readonly peca: (forma: Forma, cor: Rgb, n: number, pintar: Risco, o?: OpcoesDaPeca) => void
  /** Escreve o ouro do ponto `t` da escada, com a luz `v` do volume. */
  readonly noOuro: (s: Float32Array, t: number, v: number, px: number, py: number) => void
  /** O ouro riscado do toucado, a `d` px do começo das riscas. */
  readonly listra: (d: number, s: Float32Array, v: number, px: number, py: number, escala: number) => void
  /** A luz de um volume redondo: `qx` e `qy` de -1 a 1, do eixo à beira. */
  readonly volume: (qx: number, qy: number, k?: number) => number
}

function pincelDe(coisa: Coisa, { paleta, desgaste, aceso, rachas = [] }: Pintura, sem: number): Pincel {
  const { por, luz, pintada } = coisa
  const ouro = Float32Array.from(paleta.ouro.flat())
  const porCima: Risco[] = rachas.map((r) => racha(r, luz, TABUA, 0.6, 0.14))
  if (desgaste !== undefined) porCima.unshift(gastar(desgaste))
  const noOuro: Pincel['noOuro'] = (s, t, v, px, py) => naEscada(s, ouro, t + v * VOLUME_NO_OURO + 0.1 * ruido(px * 0.3 + sem, py * 0.3) + 0.05 * ruido(px * 1.1, py * 1.1))
  return {
    coisa,
    paleta,
    aceso: aceso === true,
    sem,
    noOuro,
    volume: (qx, qy, k = 0.6) => claridade(luz, inclinacaoDoRolo(qx) * k, inclinacaoDoRolo(qy) * k),
    listra(d, s, v, px, py, escala) {
      noOuro(s, 0.6, v, px, py)
      const k = naRepetida(d, PASSO_DA_RISCA, 0, 1.55, escala)
      if (k <= 0) return
      tingir(s, paleta.risca, 0.94 * k)
      s[3] += v * VOLUME_NA_TINTA * k
    },
    peca(forma, cor, n, pintar, o = {}) {
      const textura = pintada((px, py, s, escala) => {
        pintar(px, py, s, escala)
        for (const r of porCima) r(px, py, s, escala)
        conter(s, TETO_DO_OURO)
      })
      por(forma, liso(cor), { tabua: 0, bisel: 0.7, contorno: 0.16, semente: sem + n, ...o, textura })
    },
  }
}

/** Um clarão da cor da joia, que some para fora: `forca` devolve a cobertura (0 a 1) em cada ponto. */
function porClarao({ coisa: { por, pintada }, sem }: Pincel, forma: Forma, n: number, forca: (px: number, py: number) => number): void {
  const textura = pintada((px, py, s) => {
    s[4] = 0.9
    s[5] = forca(px, py)
  })
  por(forma, liso(AZUL.clara), { tabua: 0, bisel: 0, contorno: 0, semente: sem + n, textura })
}

/** O rebordo da caixa, onde a tampa assenta, e o corpo em faixas finas. */
function porCorpo({ paleta, peca, noOuro, volume }: Pincel): void {
  const corpo = contornoDeGente(0)
  peca(contornoDeGente(1.9), paleta.ouro[1], 1, (px, py, s, escala) => {
    const v = volume(px / (meiaLargura(py) + 2), py < CABECA ? (py - CABECA) / 17 : 0)
    noOuro(s, 0.2, v * 0.5, px, py)
    tingir(s, paleta.marrom, 0.4 * traco(corpo.d(px, py) - 0.5, 0.6, escala))
  }, { projeta: { dist: 7.6, forca: 0.46, suave: 2.4 } })
  peca(dentroDe(corpo, caixa(-24, COMECO_DO_CORPO, 24, PE + 1)), paleta.ouro[2], 2, (px, py, s, escala) => {
    const qx = px / (meiaLargura(py) + 0.6)
    const v = volume(qx * 0.94, 0)
    const y = py - BARRIGA_DA_FAIXA * (1 - qx * qx)
    noOuro(s, 0.5 + 0.3 * naRepetida(y, PASSO_DA_FAIXA, 0, 0.85, escala), v, px, py)
    tingir(s, paleta.ouro[0], 0.75 * naRepetida(y, PASSO_DA_FAIXA, 2.55, 3.05, escala))
    const naTinta = naRepetida(y, PASSO_DA_FAIXA, 3, PASSO_DA_FAIXA, escala)
    tingir(s, paleta.marrom, 0.94 * naTinta)
    s[3] += naTinta * (v * VOLUME_NA_TINTA + 0.12 * ruido(px * 0.4, py * 0.4))
  }, { projeta: { dist: 0.9, forca: 0.3, suave: 0.7 } })
}

/** A coluna de sinais, entre dois fios de ouro. Acesa, ela clareia o ouro dos dois lados. */
function porColuna(pincel: Pincel): void {
  const { paleta, aceso, sem, peca, noOuro, volume } = pincel
  const { de, ate, emCima, embaixo, vao } = COLUNA
  const quantos = Math.floor((ate - de - 1) / vao)
  const escritos = Array.from({ length: quantos }, (_, i) => distanciaAoSinal(SINAIS[(i * 4 + 1) % SINAIS.length]))
  const coluna = poligono([[-emCima, de], [emCima, de], [embaixo, ate], [-embaixo, ate]])
  if (aceso) {
    const [x0, y0, x1, y1] = coluna.b
    const f = CLARAO_DA_COLUNA
    porClarao(pincel, { b: [x0 - f, y0 - f, x1 + f, y1 + f], d: (x, y) => coluna.d(x, y) - f }, 44, (px, py) => 0.5 * Math.max(0, 1 - Math.max(0, coluna.d(px, py)) / f) ** 2)
  }
  peca(coluna, paleta.azul, 3, (px, py, s, escala) => {
    const v = volume((px / 20) * 0.9, 0)
    s[3] += v * VOLUME_NA_TINTA + 0.14 * ruido(px * 0.4 + sem, py * 0.4)
    const i = Math.floor((py - de - 0.8) / vao)
    if (i >= 0 && i < quantos) {
      const k = traco(escritos[i](px / 0.86, (py - de - 0.8 - (i + 0.5) * vao) / 0.94), aceso ? 0.62 : 0.5, escala)
      tingir(s, aceso ? AZUL.alva : paleta.sinais, k * 0.96)
      if (aceso) s[4] = Math.max(s[4], k)
    }
    const meia = emCima + ((embaixo - emCima) * (py - de)) / (ate - de)
    const noFio = Math.max(traco(Math.abs(px) - meia + 0.45, 0.5, escala), traco(py - de - 0.5, 0.5, escala), traco(ate - py - 0.5, 0.5, escala))
    if (noFio > 0) {
      const antes: Rgb = [s[0], s[1], s[2]]
      noOuro(s, 0.72, v, px, py)
      for (let j = 0; j < 3; j += 1) s[j] = antes[j] + (s[j] - antes[j]) * noFio
    }
  }, { bisel: 0.3, contorno: 0.1 })
}

/** Os pés: a cinta e os dois vultos debaixo da tampa. */
function porPes({ paleta, peca, noOuro, volume }: Pincel): void {
  peca(dentroDe(contornoDeGente(-0.6), caixa(-16, 49.4, 16, 64)), paleta.ouro[2], 4, (px, py, s, escala) => {
    noOuro(s, 0.44, volume(px / 15, (py - 54) / 13), px, py)
    tingir(s, paleta.azul, 0.92 * naFaixa(py, 50.4, 52, escala))
    if (py > 52.4) tingir(s, paleta.traco, 0.5 * traco(px, 0.4, escala))
  }, { projeta: { dist: 1.1, forca: 0.36, suave: 0.8 } })
  for (const lado of [-1, 1]) {
    peca(elipse(lado * 5.5, 57.4, 4.4, 3.8), paleta.ouro[3], 5 + lado, (px, py, s) => noOuro(s, 0.62, volume((px - lado * 5.5) / 5, (py - 57.4) / 4.4, 0.5), px, py), { bisel: 0.5, contorno: 0.1, projeta: { dist: 0.9, forca: 0.3, suave: 0.7 } })
  }
}

/** O colar largo: voltas de ouro, azul e barro em volta do pescoço. */
function porColar({ paleta, peca, noOuro, volume }: Pincel): void {
  const voltas = [[9.8, 11.8, paleta.azul], [12.7, 14.7, paleta.barro], [15.6, 18, paleta.azul]] as const
  peca(dentroDe(contornoDeGente(-0.4), elipse(0, -35, 21.6, 22)), paleta.ouro[2], 8, (px, py, s, escala) => {
    const r = Math.hypot(px, (py + 35) * 0.98)
    const v = volume(px / 24, 0, 0.5)
    noOuro(s, 0.62, v, px, py)
    for (const [de, ate, cor] of voltas) {
      const k = naFaixa(r, de, ate, escala)
      if (k <= 0) continue
      tingir(s, cor, 0.95 * k)
      s[3] += v * VOLUME_NA_TINTA * k
    }
    // As contas da última volta: riscos curtos para fora.
    if (r > 18.4 && r < 21) s[3] -= 0.24 * traco((((Math.atan2(py + 35, px) / VOLTA) * 44) % 1) * 3 - 1.5, 0.5, escala)
  }, { bisel: 0.5, projeta: { dist: 1.2, forca: 0.38, suave: 0.8 } })
}

/** As duas pontas do toucado, que descem no peito. */
function porPontasDoToucado({ paleta, peca, listra, volume }: Pincel): void {
  for (const lado of [-1, 1]) {
    const ponta = poligono([[7.4, -32], [14.8, -31], [14.6, -18.8], [13.6, -16.8], [8.2, -16.8], [7.6, -18.8]].map(([x, y]): Ponto => [lado * x, y]))
    peca(ponta, paleta.ouro[2], 11 + lado, (px, py, s, escala) => listra(py + 0.8, s, volume((px - lado * 11) / 5.4, 0, 0.42), px, py, escala), { projeta: { dist: 1.5, forca: 0.42, suave: 0.9 } })
  }
}

/** Os braços cruzados no peito, um por cima do outro, com os punhos fechados. */
function porBracos({ paleta, peca, noOuro, volume }: Pincel): void {
  for (const lado of [-1, 1]) {
    const [ombro, cotovelo, mao]: readonly Ponto[] = [[lado * 18.6, -20], [lado * 17, -4.4], [lado * -7.6, -12.6]]
    const [noDeCima, noAntebraco] = [noRolo(ombro, cotovelo, 3.6), noRolo(cotovelo, mao, 3.3)]
    peca(uniao(cadeia([ombro, cotovelo], 3.3), cadeia([cotovelo, mao], 3)), paleta.ouro[3], 15 + lado, (px, py, s, escala) => {
      const antebraco = noAntebraco(px, py)
      const dele = antebraco[0] > -1.4 && Math.hypot(antebraco[1], antebraco[2]) < 1
      const [ao, qx, qy] = dele ? antebraco : noDeCima(px, py)
      // Cada braço é um rolo dele: com a luz do peito, os dois liam como tábua cruzada.
      noOuro(s, 0.62, volume(qx, qy, 0.62), px, py)
      if (dele) for (const de of [17.4, 13.2]) tingir(s, paleta.azul, 0.92 * naFaixa(ao, de, de + 1.7, escala))
    }, { bisel: 0.9, contorno: 0.18, projeta: { dist: 1.6, forca: 0.44, suave: 0.9 } })
    peca(elipseGirada(mao[0], mao[1], 3.7, 3, lado * 0.3), paleta.ouro[3], 18 + lado, (px, py, s, escala) => {
      noOuro(s, 0.72, 0, px, py)
      if (lado * (px - mao[0]) >= 1) return
      for (const d of [-1.1, 0.4, 1.8]) tingir(s, paleta.traco, 0.55 * traco(py - mao[1] - d + 0.2 * (px - mao[0]) * lado, 0.32, escala))
    }, { bisel: 0.8, contorno: 0.2, projeta: { dist: 1, forca: 0.36, suave: 0.7 } })
  }
}

const MEIO_TOUCADO: readonly Ponto[] = [[0, -62.2], [5.8, -61], [10.4, -57.8], [13.6, -52.8], [14.9, -46.6], [15.4, -40.8], [16.8, -35.6], [19.6, -31], [18.6, -28.4], [14.6, -27.8], [10, -28.8], [7, -31.6]]
const MEIO_ROSTO: readonly Ponto[] = [[3.4, -50], [6.2, -47.4], [6.9, -43.6], [6.3, -39.4], [4.4, -35.8], [2, -33.8]]
const espelhados = (pontos: readonly Ponto[]): Ponto[] => [...pontos].reverse().map(([x, y]): Ponto => [-x, y])

/** O toucado: a touca com as riscas em volta do rosto e as duas abas. */
function porToucado({ paleta, peca, noOuro, listra, volume }: Pincel): void {
  peca(poligono([...MEIO_TOUCADO, ...espelhados(MEIO_TOUCADO.slice(1))]), paleta.ouro[2], 21, (px, py, s, escala) => {
    const r = Math.hypot(px * 0.94, (py + 41) * (py < -41 ? 0.92 : 1.1))
    const v = volume(px / 18, py < CABECA ? (py - CABECA) / 17 : 0, 0.55)
    if (r < 10.9) noOuro(s, 0.7, v, px, py)
    else listra(r - 11.2, s, v, px, py, escala)
  }, { bisel: 0.9, projeta: { dist: 2, forca: 0.44, suave: 1.1 } })
}

/** Os olhos, as sobrancelhas, a boca e o nariz por baixo. */
function feicoesDe({ paleta, aceso }: Pincel): readonly Risco[] {
  const dosLados = [-1, 1].flatMap((lado) => [
    // A sobrancelha e o canto do olho saem de nível: caídos para fora, o rei parecia triste.
    risco([[lado * 1, -46.3], [lado * 2.6, -47.3], [lado * 4.2, -47.3], [lado * 5.8, -46.7]], 0.36, paleta.traco, 0.66),
    risco([[lado * 1, -43.2], [lado * 2, -44.3], [lado * 3.3, -44.5], [lado * 4.5, -43.9], [lado * 6.1, -43.9]], 0.46, paleta.traco, 0.95),
    risco([[lado * 1, -43.1], [lado * 2.6, -42.7], [lado * 4.4, -43.7]], 0.32, paleta.traco, 0.62),
    risco([[lado * 2.6, -43.8], [lado * 2.9, -43.7]], 0.75, aceso ? AZUL.alva : paleta.traco, 1),
  ])
  return [...dosLados, risco([[-2.1, -37.4], [-0.9, -36.9], [0.9, -36.9], [2.1, -37.4]], 0.46, paleta.barro, 0.85), risco([[-1.2, -39.3], [0, -38.9], [1.2, -39.3]], 0.4, paleta.traco, 0.6)]
}

/** O rosto, com as orelhas, a serpente da testa e a barba trançada. */
function porRosto(pincel: Pincel): void {
  const { coisa: { luz }, paleta, peca, noOuro, volume } = pincel
  const feicoes = feicoesDe(pincel)
  const daLuz = Math.sign(luz[0])
  for (const lado of [-1, 1]) peca(elipse(lado * 7.4, -42.6, 1.7, 2.7), paleta.ouro[2], 24 + lado, (px, py, s) => noOuro(s, 0.52, 0, px, py), { bisel: 0.8, projeta: { dist: 0.7, forca: 0.3, suave: 0.5 } })
  peca(mancha([[0, -50.8], ...MEIO_ROSTO, [0, -33.4], ...espelhados(MEIO_ROSTO)]), paleta.ouro[3], 27, (px, py, s, escala) => {
    noOuro(s, 0.76, 0.86 * volume(px / 8.4, (py + 42.5) / 11, 0.5), px, py)
    // O nariz: a crista na luz e o lado de lá na sombra.
    s[3] += naFaixa(py, -45, -39.4, escala) * (0.1 * traco(px - 0.35 * daLuz, 0.55, escala) - 0.24 * traco(px + 1.15 * daLuz, 0.5, escala))
    for (const f of feicoes) f(px, py, s, escala)
  }, { bisel: 0.8, contorno: 0.2, projeta: { dist: 1.3, forca: 0.42, suave: 0.8 } })
  peca(uniao(elipse(0, -52.4, 1.5, 2), capsula(0, -56.6, 0, -52, 0.8)), paleta.ouro[4], 29, (px, py, s) => noOuro(s, 0.8, 0, px, py), { bisel: 0.7, contorno: 0.24, projeta: { dist: 1, forca: 0.42, suave: 0.6 } })
  peca(poligono([[-1.6, -34.4], [1.6, -34.4], [2.2, -25.4], [1.2, -23.6], [-1.2, -23.6], [-2.2, -25.4]]), paleta.risca, 30, (px, py, s, escala) => {
    const trancada = naRepetida(py, 1.9, 0, 0.8, escala) > 0
    if (trancada) noOuro(s, 0.62, 0, px, py)
    s[3] += volume(px / 2.8, 0, 0.5) * 0.8 - (trancada ? 0 : 0.04)
  }, { bisel: 0.6, projeta: { dist: 1.3, forca: 0.44, suave: 0.7 } })
}

/** Onde fica a joia do peito e o raio dela (px), e até onde vai o clarão dela quando acende. */
const JOIA = { x: 0, y: -18.4, r: 3.1, clarao: 25 } as const

/** A joia no meio do colar: a pedra azul no engaste de ouro. Acesa, ela clareia o peito em volta. */
function porJoia(pincel: Pincel): void {
  const { coisa: { por, pintada, luz }, paleta, aceso, sem, peca, noOuro } = pincel
  const { x, y, r, clarao } = JOIA
  const l = Math.hypot(luz[0], luz[1]) || 1
  if (aceso) porClarao(pincel, elipse(x, y, clarao, clarao), 40, (px, py) => 0.8 * Math.max(0, 1 - Math.hypot(px - x, py - y) / clarao) ** 1.8)
  peca(elipse(x, y, r + 1.3, r + 1.3), paleta.ouro[3], 41, (px, py, s) => noOuro(s, 0.7, 0, px, py), { bisel: 0.9, contorno: 0.22, projeta: { dist: 1.2, forca: 0.4, suave: 0.7 } })
  const textura = pintada((px, py, s, escala) => {
    if (aceso) {
      tingir(s, AZUL.alva, limitar01(1.25 - (Math.hypot(px - x, py - y) / r) * 1.1))
      s[4] = 1
      return
    }
    const ao = ((px - x) * luz[0] + (py - y) * luz[1]) / l
    s[3] += 0.16 * (ao / r) + 0.5 * traco(Math.hypot(px - x - (luz[0] / l) * 1.2, py - y - (luz[1] / l) * 1.2), 0.7, escala)
  })
  por(elipse(x, y, r, r), liso(aceso ? AZUL.viva : paleta.azul), { tabua: 0, bisel: aceso ? 0 : 0.8, contorno: 0.16, semente: sem + 42, textura })
}

/** Põe a tampa em forma de gente no lugar da coisa: do rebordo da caixa ao rosto. A ordem é a de quem está por cima. */
export function porTampaDeGente(coisa: Coisa, q: Pintura, sem: number): void {
  const pincel = pincelDe(coisa, q, sem)
  for (const parte of [porCorpo, porColuna, porPes, porColar, porPontasDoToucado, porBracos, porToucado, porRosto, porJoia]) parte(pincel)
}

// ---------- a base e a cena ----------

/** A base de pedra rente ao chão: uma laje só, com o friso cavado perto da beira. */
function porBaseDePedra(c: ContextoDoMovel, cena: Cena): void {
  const tons = tonsDaRuina(c.m.pedra)
  const luz = luzNaCoisa(c.giro, 0)
  const [a, b] = [PEGADA_DO_SARCOFAGO[0] / 2 - 0.8, PEGADA_DO_SARCOFAGO[1] / 2 - 0.8]
  const pe = caixa(-a, -b, a, b, 0.8)
  cena.sombras.push(contato(pe), { forma: pe, z: 4 })
  const friso: Sinal = [[[-a + 3.6, -b + 3.6], [a - 3.6, -b + 3.6], [a - 3.6, b - 3.6], [-a + 3.6, b - 3.6], [-a + 3.6, -b + 3.6]]]
  porPedraTalhada(c, cena, {
    x: 0,
    y: 0,
    ang: 0,
    pontos: [[-a, -b], [a, -b], [a, b], [-a, b]],
    tons,
    mat: c.m.pedra,
    sem: 301,
    tom: 0.95,
    chanfro: 1.7,
    canto: 0.8,
    roida: 0.35,
    lascas: [{ x: a, y: b * 0.7, rumo: 0, meia: 3, fundo: 2.2 }, { x: -a, y: -b * 0.86, rumo: PI, meia: 2.6, fundo: 1.8 }],
    riscos: [gravado(friso, 0.42, luz, tons), racha([[-a, b * 0.62], [-20, b * 0.66], [-16.6, b * 0.6], [-13, b * 0.68]], luz, tons, 0.5, 0.16)],
  })
}

/** Todo desenho sai na medida de partida, com a base, e vai inteiro para o tamanho da pegada. */
export const naPegadaDoSarcofago = (desenhar: (c: ContextoDoMovel, cena: Cena) => void): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_DO_SARCOFAGO
  noTamanho(c, cena, PEGADA_DO_SARCOFAGO, (alvo) => {
    porBaseDePedra(c, alvo)
    desenhar(c, alvo)
  })
}

/** O sarcófago fechado, inteiro, no meio da base. */
export function porFechado(c: ContextoDoMovel, cena: Cena, q: Pintura): void {
  const coisa = coisaEm(c, cena, { x: 0, y: 0, ang: 0 })
  cena.sombras.push({ forma: contornoDeGente(1.9), z: ALTURA_DO_SARCOFAGO })
  porTampaDeGente(coisa, q, 310)
}

export const montarSarcofagoDeOuro: MontarMovel = naPegadaDoSarcofago((c, cena) => porFechado(c, cena, { paleta: DE_OURO }))
