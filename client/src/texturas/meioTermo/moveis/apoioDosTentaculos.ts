/**
 * APOIO DOS TENTÁCULOS (22/12/2026, família "Tentáculos e mar bravo" do item 16 do goal): o braço de monstro do mar que as
 * seis versões de `tentaculos.ts` dividem, a boca de espuma por onde ele sai da água e as lajes que ele levanta do piso.
 *
 * O BRAÇO é um corpo roliço ao longo de uma curva. Cada ponto da pele sabe três coisas: o quanto já andou no braço, onde
 * está na volta do corpo (do lombo à beira) e a grossura ali. É dessas três que sai tudo: a luz do cilindro, a faixa clara
 * do lombo, as manchas (grandes no pé, miúdas na ponta, porque são medidas na grossura) e os brilhos da pele molhada.
 *
 * Nas voltas o corpo TORCE e mostra, por dentro da curva, o lado de baixo: mais escuro, com a fila de ventosas. É ela que
 * passa da silhueta e faz a peça ler como tentáculo, e não como cobra, no zoom de longe. O quanto ele torce sai da própria
 * curva: no trecho reto as ventosas somem sozinhas.
 *
 * A pele não tem contorno: a beira vira para baixo e cai no tom fundo da própria cor.
 */
import { hash, misturar, passoSuave, rgb, type Rgb } from '../../ruido'
import type { Caixa, Forma, Ponto } from './formas'
import { poligono } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Projecao, type Textura } from './motor'
import type { ContextoDoMovel } from './contexto'
import { curvaPor, degrauDoPlano, paraSombra, porSombraDoCorpo, porTom } from './apoioDoBarcoENavio'
import { luzNaCoisa } from './apoioDosLivrosEPapeis'
import { arcoNaAgua, cobrir, limitar, liso, MAR, porEspuma, VOLTA, type Pincelada } from './apoioDoMarBravo'

// ---------- a pele ----------

export interface Pele {
  /** Do fundo ao claro, sete degraus: o 3 é a cor da pele plana. */
  readonly escada: readonly Rgb[]
  /** O lado de baixo, cinco degraus. */
  readonly ventre: readonly Rgb[]
  readonly ventosa: Rgb
  readonly brilho: Rgb
  /** Nada na peça fica mais escuro que esta: é o preto dela. */
  readonly fundo: Rgb
}

/** As lãs que valem por uma cor de pele: o material de tecido é apagado demais para um bicho molhado. */
const PELES_CONHECIDAS: readonly (readonly [la: Rgb, pele: Rgb])[] = [
  [rgb('#6d3337'), rgb('#a5493c')],
  [rgb('#5f4c74'), rgb('#6f5a92')],
  [rgb('#4b648e'), rgb('#468284')],
]
/** Mais longe que isto (soma dos três canais) de uma lã conhecida, a pele é da cor do material. */
const PERTO_DA_LA = 60
/** O canal mais alto de uma pele: com o brilho de molhada por cima, o linho e o ocre estouravam no branco. */
const PELE_MAIS_CLARA = 168
const CREME: Rgb = [240, 218, 198]

/** Inteira, porque a mais funda vira o `corDoPiso` da cena, e o motor procura a luz dela numa tabela de 0 a 255. */
const somar = (c: Rgb, d: Rgb, k = 1): Rgb => [Math.round(limitar(c[0] * k + d[0], 0, 240)), Math.round(limitar(c[1] * k + d[1], 0, 240)), Math.round(limitar(c[2] * k + d[2], 0, 240))]

function corDaPele(m: MaterialDaPeca): Rgb {
  const longe = (a: Rgb): number => Math.abs(a[0] - m.rgb[0]) + Math.abs(a[1] - m.rgb[1]) + Math.abs(a[2] - m.rgb[2])
  const achada = PELES_CONHECIDAS.find(([la]) => longe(la) < PERTO_DA_LA)
  if (achada !== undefined) return achada[1]
  const k = Math.min(1, PELE_MAIS_CLARA / Math.max(...m.rgb))
  return [m.rgb[0] * k, m.rgb[1] * k, m.rgb[2] * k]
}

export function peleDe(m: MaterialDaPeca): Pele {
  const base = corDaPele(m)
  const fundo = somar(base, [3, 2, 13], 0.62)
  const claro = somar(base, [35, 38, 28])
  return {
    escada: [somar(fundo, [0, 0, 2], 0.82), fundo, misturar(fundo, base, 0.55), base, misturar(base, claro, 0.6), claro, misturar(claro, CREME, 0.32)],
    ventre: [somar(fundo, [0, 0, 2], 0.9), misturar(fundo, claro, 0.1), misturar(fundo, claro, 0.26), misturar(fundo, claro, 0.44), misturar(fundo, claro, 0.62)],
    ventosa: misturar(claro, CREME, 0.5),
    brilho: misturar(claro, [246, 234, 224], 0.74),
    fundo,
  }
}

// ---------- o braço ----------

export interface TracoDoBraco {
  readonly pontos: readonly Ponto[]
  /** A meia grossura (px) em `t`, de 0 no pé a 1 na ponta. */
  readonly grossura: (t: number) => number
  readonly sem: number
  /** Multiplica o quanto ele torce nas voltas. Ausente = 1. */
  readonly torce?: number
}

/** O braço amostrado a passos iguais. `U` é o caminho medido em grossuras; `V`, o quanto do lado de baixo aparece. */
export interface Braco {
  readonly n: number
  readonly X: Float64Array
  readonly Y: Float64Array
  readonly R: Float64Array
  readonly U: Float64Array
  readonly V: Float64Array
  readonly TX: Float64Array
  readonly TY: Float64Array
  readonly sem: number
}

const PASSO = 2.6
/** Quanto do lado de baixo uma volta mostra, por (grossura / raio da volta), e até onde. */
const TORCE = 2.5
const TORCE_NO_MAXIMO = 0.86

function porPassosIguais(pontos: readonly Ponto[]): Ponto[] {
  const andado = [0]
  for (let i = 1; i < pontos.length; i += 1) andado.push(andado[i - 1] + Math.hypot(pontos[i][0] - pontos[i - 1][0], pontos[i][1] - pontos[i - 1][1]))
  const total = andado[andado.length - 1]
  const quantos = Math.max(8, Math.round(total / PASSO))
  let i = 0
  return Array.from({ length: quantos + 1 }, (_, k): Ponto => {
    const alvo = (k / quantos) * total
    while (i < pontos.length - 2 && andado[i + 1] < alvo) i += 1
    const q = limitar((alvo - andado[i]) / (andado[i + 1] - andado[i] || 1), 0, 1)
    return [pontos[i][0] + (pontos[i + 1][0] - pontos[i][0]) * q, pontos[i][1] + (pontos[i + 1][1] - pontos[i][1]) * q]
  })
}

export function novoBraco({ pontos, grossura, sem, torce = 1 }: TracoDoBraco): Braco {
  const P = porPassosIguais(pontos)
  const n = P.length
  const novo = (): Float64Array => new Float64Array(n)
  const [X, Y, R, U, V, TX, TY, K] = [novo(), novo(), novo(), novo(), novo(), novo(), novo(), novo()]
  for (let i = 0; i < n; i += 1) {
    X[i] = P[i][0]
    Y[i] = P[i][1]
    R[i] = grossura(i / (n - 1))
    const [a, b] = [P[Math.max(0, i - 1)], P[Math.min(n - 1, i + 1)]]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    TX[i] = (b[0] - a[0]) / l
    TY[i] = (b[1] - a[1]) / l
    U[i] = i === 0 ? 0 : U[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]) / R[i]
  }
  for (let i = 1; i < n - 1; i += 1) K[i] = Math.atan2(TX[i - 1] * TY[i + 1] - TY[i - 1] * TX[i + 1], TX[i - 1] * TX[i + 1] + TY[i - 1] * TY[i + 1]) / (2 * PASSO)
  K[0] = K[1]
  K[n - 1] = K[n - 2]
  for (let i = 0; i < n; i += 1) {
    // O corpo grosso torce devagar: a volta que conta é a média em volta do ponto.
    const m = Math.max(1, Math.round((1.2 * R[i]) / PASSO))
    let [soma, peso] = [0, 0]
    for (let j = Math.max(0, i - m); j <= Math.min(n - 1, i + m); j += 1) {
      soma += K[j]
      peso += 1
    }
    V[i] = limitar((soma / peso) * R[i] * TORCE * torce, -TORCE_NO_MAXIMO, TORCE_NO_MAXIMO) * passoSuave(0.8, 2.8, U[i])
  }
  return { n, X, Y, R, U, V, TX, TY, sem }
}

/**
 * A ponta que se enrola: segue de `de` no rumo `ang`, virando `voltas` voltas para o lado `vira` (1 = horário na tela), com
 * o raio da volta indo de `raio` a `fim` px.
 */
function pontaEnrolada(de: Ponto, ang: number, vira: 1 | -1, voltas: number, raio: number, fim: number): Ponto[] {
  const passos = Math.ceil(voltas * 22)
  const pontos: Ponto[] = []
  let [x, y] = de
  let a = ang
  for (let i = 1; i <= passos; i += 1) {
    const giro = (voltas * VOLTA) / passos
    a += vira * giro
    const r = raio + (fim - raio) * Math.pow(i / passos, 0.8)
    x += Math.cos(a - (vira * giro) / 2) * r * giro
    y += Math.sin(a - (vira * giro) / 2) * r * giro
    pontos.push([x, y])
  }
  return pontos
}

/** O rumo com que uma lista de pontos acaba. */
function rumoDoFim(pontos: readonly Ponto[]): number {
  const [a, b] = [pontos[pontos.length - 2], pontos[pontos.length - 1]]
  return Math.atan2(b[1] - a[1], b[0] - a[0])
}

/** O caminho macio pelos pontos e, no fim dele, a ponta enrolada. */
export function caminhoComPonta(pontos: readonly Ponto[], vira: 1 | -1, voltas: number, raio: number, fim: number): Ponto[] {
  const corpo = curvaPor(pontos, 10)
  return [...corpo, ...pontaEnrolada(corpo[corpo.length - 1], rumoDoFim(corpo), vira, voltas, raio, fim)]
}

// ---------- a leitura do braço ----------

/** O último ponto medido pela forma: o pedaço do braço, onde nele (0 a 1) e a fuga até ele (px). A pele lê daqui. */
interface Leitura {
  i: number
  h: number
  ox: number
  oy: number
}

const LADO_DO_QUADRADO = 4
const FOLGA_DO_BRACO = 3
/** Fora do alcance de qualquer pedaço. */
const LONGE = 9
/** Dois pedaços a mais que isto um do outro são voltas diferentes do braço, e não o mesmo trecho. */
const MESMO_TRECHO = 16

/**
 * Um trecho do braço, da amostra `de` à `ate`; a ponta `cortada` é reta, para continuar noutra peça sem emenda.
 *
 * No corpo grosso cabem vinte pedaços em cada ponto, e medir todos era a metade do tempo da peça. Numa grade fina, cada nó
 * guarda qual pedaço ganha nele; entre quatro nós só podem ganhar os pedaços que vão de um vencedor ao outro.
 */
function trechoDoBraco(b: Braco, de: number, ate: number, cortaAntes: boolean, cortaDepois: boolean): { forma: Forma; lido: Leitura } {
  const { X, Y, R, TX, TY } = b
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (let i = de; i <= ate; i += 1) {
    x0 = Math.min(x0, X[i] - R[i])
    y0 = Math.min(y0, Y[i] - R[i])
    x1 = Math.max(x1, X[i] + R[i])
    y1 = Math.max(y1, Y[i] + R[i])
  }
  const [gx, gy] = [x0 - FOLGA_DO_BRACO, y0 - FOLGA_DO_BRACO]
  const colunas = Math.ceil((x1 + FOLGA_DO_BRACO - gx) / LADO_DO_QUADRADO)
  const linhas = Math.ceil((y1 + FOLGA_DO_BRACO - gy) / LADO_DO_QUADRADO)
  const inv = new Float64Array(b.n)
  const vence = new Int32Array((colunas + 1) * (linhas + 1)).fill(-1)
  const medida = new Float32Array(vence.length).fill(Infinity)
  for (let i = de; i < ate; i += 1) {
    const [dx, dy] = [X[i + 1] - X[i], Y[i + 1] - Y[i]]
    inv[i] = 1 / (dx * dx + dy * dy || 1e-9)
    // Todo nó de um quadrado tocado pelo pedaço tem de conhecê-lo.
    const perto = Math.max(R[i], R[i + 1]) + FOLGA_DO_BRACO + LADO_DO_QUADRADO * Math.SQRT2
    const c0 = Math.max(0, Math.ceil((Math.min(X[i], X[i + 1]) - perto - gx) / LADO_DO_QUADRADO))
    const c1 = Math.min(colunas, Math.floor((Math.max(X[i], X[i + 1]) + perto - gx) / LADO_DO_QUADRADO))
    const l0 = Math.max(0, Math.ceil((Math.min(Y[i], Y[i + 1]) - perto - gy) / LADO_DO_QUADRADO))
    const l1 = Math.min(linhas, Math.floor((Math.max(Y[i], Y[i + 1]) + perto - gy) / LADO_DO_QUADRADO))
    for (let l = l0; l <= l1; l += 1) {
      for (let c = c0; c <= c1; c += 1) {
        const px = gx + c * LADO_DO_QUADRADO - X[i]
        const py = gy + l * LADO_DO_QUADRADO - Y[i]
        const h = limitar((px * dx + py * dy) * inv[i], 0, 1)
        const e = Math.hypot(px - dx * h, py - dy * h) - R[i] - (R[i + 1] - R[i]) * h
        const o = l * (colunas + 1) + c
        if (e >= medida[o] || e > perto) continue
        medida[o] = e
        vence[o] = i
      }
    }
  }
  const comeca = new Int32Array(colunas * linhas + 1)
  const candidatos: number[] = []
  for (let l = 0, q = 0; l < linhas; l += 1) {
    for (let c = 0; c < colunas; c += 1, q += 1) {
      comeca[q] = candidatos.length
      const o = l * (colunas + 1) + c
      const cantos = [vence[o], vence[o + 1], vence[o + colunas + 1], vence[o + colunas + 2]].filter((i) => i >= 0).sort((m, n) => m - n)
      if (cantos.length === 0) continue
      let ultimo = -1
      const por = (i0: number, i1: number): void => {
        for (let i = Math.max(de, ultimo + 1, i0); i <= Math.min(ate - 1, i1); i += 1) {
          candidatos.push(i)
          ultimo = i
        }
      }
      cantos.forEach((i, k) => por(k > 0 && i - cantos[k - 1] <= MESMO_TRECHO ? cantos[k - 1] : i - 1, i + 1))
    }
  }
  comeca[colunas * linhas] = candidatos.length
  const lista = Int32Array.from(candidatos)

  const lido: Leitura = { i: de, h: 0, ox: 0, oy: 0 }
  return {
    lido,
    forma: {
      b: [x0, y0, x1, y1],
      d(x, y) {
        const c = Math.floor((x - gx) / LADO_DO_QUADRADO)
        const l = Math.floor((y - gy) / LADO_DO_QUADRADO)
        if (c < 0 || l < 0 || c >= colunas || l >= linhas) return LONGE
        const q = l * colunas + c
        let menor = LONGE
        for (let k = comeca[q]; k < comeca[q + 1]; k += 1) {
          const i = lista[k]
          const px = x - X[i]
          const py = y - Y[i]
          const dx = X[i + 1] - X[i]
          const dy = Y[i + 1] - Y[i]
          let h = (px * dx + py * dy) * inv[i]
          h = h < 0 ? 0 : h > 1 ? 1 : h
          const ox = px - dx * h
          const oy = py - dy * h
          const r = R[i] + (R[i + 1] - R[i]) * h
          const e = Math.sqrt(ox * ox + oy * oy) - r
          if (e >= menor) continue
          menor = e
          lido.i = i
          lido.h = h
          lido.ox = ox
          lido.oy = oy
        }
        if (cortaAntes && lido.i === de && lido.h === 0) return Math.max(menor, -(lido.ox * TX[de] + lido.oy * TY[de]))
        if (cortaDepois && lido.i === ate - 1 && lido.h === 1) return Math.max(menor, lido.ox * TX[ate] + lido.oy * TY[ate])
        return menor
      },
    },
  }
}

// ---------- a pele pintada ----------

/** O quanto a luz do cilindro mexe nos degraus, e o quanto o corpo é achatado. */
const FORCA_DA_LUZ_NA_PELE = 0.7
const ACHATADO = 0.86
/** A faixa do lombo: a meia largura (em grossuras) e quantos degraus ela clareia. */
const FAIXA = { meia: 0.27, clareia: 0.85 } as const
/** As manchas dos flancos: de quantas em quantas grossuras, o raio, e quantos degraus escurecem. */
const MANCHA = { passo: 0.78, raio: 0.17, escurece: 0.85 } as const
/** O brilho molhado: de quantas em quantas grossuras, o meio comprimento e a meia grossura (em grossuras). */
const MOLHADO = { passo: 0.62, comprido: 0.2, fino: 0.05, cheios: 0.66 } as const
/** Abaixo desta grossura (px) as marcas da pele viram poeira e somem. */
const FINO_DEMAIS = 4.5

/** Como o braço sai: da água (o pé esfria e some nela) ou do piso (o pé escurece no buraco). */
export type Saida = 'agua' | 'piso' | 'nada'

const ESCURO_DO_BURACO: Rgb = [0x42, 0x3a, 0x38]

/** As manchas dos dois flancos: o meio ao longo do braço, o de través e o raio, tudo em grossuras. */
function manchasDe(b: Braco): Float32Array {
  const quantas = Math.ceil(b.U[b.n - 1] / MANCHA.passo) + 1
  const lista = new Float32Array(quantas * 6)
  for (let i = 0; i < quantas; i += 1) {
    for (const [k, fila] of [[0, -1], [3, 1]]) {
      const sorte = b.sem + fila
      lista[i * 6 + k] = (i + 0.3 + 0.4 * hash(i, sorte, 3101)) * MANCHA.passo
      lista[i * 6 + k + 1] = fila * (0.47 + 0.1 * hash(i, sorte, 3102))
      lista[i * 6 + k + 2] = MANCHA.raio * (0.65 + 0.7 * hash(i, sorte, 3103))
    }
  }
  return lista
}

/** Os brilhos: o meio ao longo do braço, 1 / meio comprimento (0 = não tem), a fuga de través e a meia grossura. */
function brilhosDe(b: Braco): Float32Array {
  const quantos = Math.ceil(b.U[b.n - 1] / MOLHADO.passo) + 1
  const lista = new Float32Array(quantos * 4)
  for (let i = 0; i < quantos; i += 1) {
    if (hash(i, b.sem, 3111) >= MOLHADO.cheios) continue
    lista[i * 4] = (i + 0.34 + 0.32 * hash(i, b.sem, 3112)) * MOLHADO.passo
    lista[i * 4 + 1] = 1 / (MOLHADO.comprido * (0.35 + hash(i, b.sem, 3113)))
    lista[i * 4 + 2] = 0.12 * (hash(i, b.sem, 3114) - 0.5)
    lista[i * 4 + 3] = MOLHADO.fino * (0.7 + 0.8 * hash(i, b.sem, 3115))
  }
  return lista
}

function texDaPele(b: Braco, lido: Leitura, pele: Pele, luz: Ponto, saida: Saida): Textura {
  const { X, Y, R, U, V, TX, TY, sem } = b
  const manchas = manchasDe(b)
  const brilhos = brilhosDe(b)
  return (_u, _v, _x, _y, _p, s) => {
    let { i, h, ox, oy } = lido
    // Antes da primeira amostra e depois da última o corpo é meia bola, e ali quem vale é o ponto da beira.
    const noPe = i === 0 && h === 0
    if (!noPe && !(i === b.n - 2 && h === 1)) {
      // O pedaço reto mais perto dá a beira; na pele, o ponto anda até onde a CURVA olha para ele. Sem isso as marcas
      // pulavam de um pedaço ao outro: riscos em leque por fora da volta e serrilha por dentro.
      const dx = X[i + 1] - X[i]
      const dy = Y[i + 1] - Y[i]
      const giraX = TX[i + 1] - TX[i]
      const giraY = TY[i + 1] - TY[i]
      const rumoX = TX[i] + giraX * h
      const rumoY = TY[i] + giraY * h
      const cede = dx * rumoX + dy * rumoY - ox * giraX - oy * giraY
      const anda = limitar((ox * rumoX + oy * rumoY) / Math.max(cede, 0.4), -1, 1)
      h += anda
      ox -= dx * anda
      oy -= dy * anda
      if (h < 0 && i > 0) {
        i -= 1
        h += 1
      } else if (h > 1 && i < b.n - 2) {
        i += 1
        h -= 1
      }
      h = limitar(h, 0, 1)
    }
    const r = R[i] + (R[i + 1] - R[i]) * h
    const nx = ox / r
    const ny = oy / r
    const q = Math.sqrt(nx * nx + ny * ny)
    const tx = TX[i] + (TX[i + 1] - TX[i]) * h
    const ty = TY[i] + (TY[i + 1] - TY[i]) * h
    const u = U[i] + (U[i + 1] - U[i]) * h
    const torcido = V[i] + (V[i + 1] - V[i]) * h
    // Onde o ponto está na volta do corpo: -1 e 1 são as beiras, 0 o meio.
    const v = tx * ny - ty * nx
    const alto = Math.sqrt(1 - Math.min(0.9, q * q))
    const deLuz = degrauDoPlano(luz, (-nx / alto) * ACHATADO, (-ny / alto) * ACHATADO) * FORCA_DA_LUZ_NA_PELE
    const beira = passoSuave(0.82, 1, q)
    // Atrás da primeira amostra o corpo dobra para baixo, e uma marca ali viraria raio: só a luz continua.
    const naVolta = passoSuave(0, 0.35, u)
    const grande = naVolta * passoSuave(FINO_DEMAIS * 0.6, FINO_DEMAIS * 1.6, r)

    const lado = torcido < 0 ? -1 : 1
    const vira = torcido * lado
    // O lombo foge para o lado de fora da volta.
    const doLombo = v + torcido * 0.42
    const ondaDaFaixa = ruido(u * 0.9 + sem * 1.7, sem * 3.1) * 0.16 + ruido(u * 3.1 + sem, v * 2.7) * 0.12
    let t = 3 + deLuz + FAIXA.clareia * naVolta * passoSuave(FAIXA.meia + 0.1, FAIXA.meia - 0.07, Math.abs(doLombo) + ondaDaFaixa)
    t += ruido(u * 1.7 + sem * 2.3, v * 2.1 + sem) * 0.8 + ruido(u * 6.3 + sem, v * 1.3) * 0.42 * grande
    // As manchas, uma fila de cada lado da faixa.
    if (grande > 0) {
      const k = Math.floor(u / MANCHA.passo) * 6 + (doLombo < 0 ? 0 : 3)
      const du = u - manchas[k]
      const dv = doLombo - manchas[k + 1]
      const raio = manchas[k + 2]
      t -= MANCHA.escurece * grande * passoSuave(raio * 1.25, raio * 0.75, Math.sqrt(du * du * 0.8 + dv * dv * 1.5))
    }
    t -= 1.1 * beira
    porTom(s, pele.escada, t)

    // O lado de baixo, por dentro da volta, com a beira da pele dobrada em cima dele.
    const limite = 1 - 1.22 * vira
    const embaixo = v * lado - limite
    if (vira > 0.05 && embaixo > -0.12) {
      const cobre = passoSuave(-0.025, 0.035, embaixo)
      const [r0, g0, b0] = [s[0], s[1], s[2]]
      porTom(s, pele.ventre, 2 + deLuz * 0.55 - 0.9 * passoSuave(0.16, 0.02, embaixo) - 0.7 * beira + ruido(u * 4 + sem, v * 3) * 0.6)
      s[0] = r0 + (s[0] - r0) * cobre
      s[1] = g0 + (s[1] - g0) * cobre
      s[2] = b0 + (s[2] - b0) * cobre
      const dobra = passoSuave(0.09, 0.02, Math.abs(embaixo + 0.05))
      if (dobra > 0) misturarEm(s, pele.escada[5], dobra * 0.5 * grande)
    }

    // A pele molhada: brilhos curtos do lado da luz, ao longo da curva, cada um de um tamanho.
    if (grande > 0) {
      const naLuz = (luz[1] * tx - luz[0] * ty) * 0.5
      if (vira < 0.05 || naLuz * lado < limite - 0.14) {
        const k = Math.floor(u / MOLHADO.passo) * 4
        if (brilhos[k + 1] > 0) {
          const du = (u - brilhos[k]) * brilhos[k + 1]
          const dv = (v - naLuz - brilhos[k + 2]) / Math.max(brilhos[k + 3], 0.55 / r)
          misturarEm(s, pele.brilho, 0.82 * grande * passoSuave(1.25, 0.7, Math.sqrt(du * du + dv * dv)))
        }
      }
    }

    // O pé: só do lado de trás da primeira amostra, onde o corpo desce de ponta.
    if (saida !== 'nada' && u < 1.6) {
      const paraTras = noPe ? -(nx * tx + ny * ty) : 0
      const desce = passoSuave(1.5, 0.1, u) * 0.35 + 0.65 * passoSuave(0, 0.7, paraTras)
      const naBeira = desce * passoSuave(0.45, 1, q)
      if (saida === 'agua') misturarEm(s, MAR.turva, 0.7 * naBeira)
      else misturarEm(s, ESCURO_DO_BURACO, 0.75 * naBeira)
    }
  }
}

/** A caixa em volta dos pontos, com `folga` px de cada lado. */
function caixaDe(pontos: readonly Ponto[], folga: number): Caixa {
  const [xs, ys] = [pontos.map((p) => p[0]), pontos.map((p) => p[1])]
  return [Math.min(...xs) - folga, Math.min(...ys) - folga, Math.max(...xs) + folga, Math.max(...ys) + folga]
}

/** Leva a cor já pintada em `s` para `cor` na força `k`. */
function misturarEm(s: Float32Array, cor: Rgb, k: number): void {
  if (k <= 0) return
  s[0] += (cor[0] - s[0]) * k
  s[1] += (cor[1] - s[1]) * k
  s[2] += (cor[2] - s[2]) * k
}

// ---------- as ventosas ----------

interface Ventosa {
  readonly x: number
  readonly y: number
  /** Para onde o braço anda, ali. */
  readonly tx: number
  readonly ty: number
  /** O raio ao longo do braço e o de través, encurtado pela volta do corpo. */
  readonly a: number
  readonly b: number
  /** Quanto a luz do corpo a clareia ou escurece. */
  readonly luz: number
}

/** A ventosa: o raio em grossuras, o vão até a próxima e a menor que ainda se vê (px). */
const VENTOSA = { raio: 0.35, passo: 1.09, menor: 0.95, comeca: 0.2 } as const

function ventosasDe(b: Braco, de: number, ate: number, luz: Ponto): Ventosa[] {
  const { X, Y, R, V, TX, TY } = b
  const lista: Ventosa[] = []
  let falta = 0
  for (let i = de; i < ate; i += 1) {
    const vira = Math.abs(V[i])
    if (falta > 0) {
      falta -= PASSO
      continue
    }
    const raio = R[i] * VENTOSA.raio * (0.72 + 0.42 * vira)
    if (vira < VENTOSA.comeca || raio < VENTOSA.menor) continue
    const lado = V[i] < 0 ? -1 : 1
    const limite = 1 - 1.22 * vira
    const v = lado * (limite + (1 - limite) * 0.56)
    const nx = -TY[i] * v
    const ny = TX[i] * v
    const alto = Math.sqrt(1 - Math.min(0.9, v * v))
    lista.push({
      x: X[i] + nx * R[i],
      y: Y[i] + ny * R[i],
      tx: TX[i],
      ty: TY[i],
      a: raio,
      b: raio * (0.66 + 0.3 * vira),
      luz: degrauDoPlano(luz, (-nx / alto) * ACHATADO, (-ny / alto) * ACHATADO),
    })
    falta = raio * 2 * VENTOSA.passo - PASSO
  }
  return lista
}

/** Uma peça só com todas as ventosas de um trecho. */
function porVentosas(c: ContextoDoMovel, cena: Cena, lista: readonly Ventosa[], pele: Pele, luz: Ponto, sem: number): void {
  if (lista.length === 0) return
  const caixaDas = caixaDe(lista.flatMap((v): Ponto[] => [[v.x - v.a, v.y - v.a], [v.x + v.a, v.y + v.a]]), 0)
  const [gx, gy] = [caixaDas[0] - 2, caixaDas[1] - 2]
  const colunas = Math.ceil((caixaDas[2] + 2 - gx) / LADO_DO_QUADRADO)
  const linhas = Math.ceil((caixaDas[3] + 2 - gy) / LADO_DO_QUADRADO)
  const quadrados: number[][] = Array.from({ length: colunas * linhas }, () => [])
  lista.forEach((v, k) => {
    const alcance = v.a + 2
    const [l0, l1] = [Math.floor((v.y - alcance - gy) / LADO_DO_QUADRADO), Math.floor((v.y + alcance - gy) / LADO_DO_QUADRADO)]
    const [q0, q1] = [Math.floor((v.x - alcance - gx) / LADO_DO_QUADRADO), Math.floor((v.x + alcance - gx) / LADO_DO_QUADRADO)]
    for (let l = Math.max(0, l0); l <= Math.min(linhas - 1, l1); l += 1) {
      for (let q = Math.max(0, q0); q <= Math.min(colunas - 1, q1); q += 1) quadrados[l * colunas + q].push(k)
    }
  })
  let qual = 0
  let fundo = 0
  const forma: Forma = {
    b: caixaDas,
    d(x, y) {
      const q = Math.floor((x - gx) / LADO_DO_QUADRADO)
      const l = Math.floor((y - gy) / LADO_DO_QUADRADO)
      if (q < 0 || l < 0 || q >= colunas || l >= linhas) return LONGE
      let menor = LONGE
      for (const k of quadrados[l * colunas + q]) {
        const o = lista[k]
        const [dx, dy] = [x - o.x, y - o.y]
        const aoLongo = (dx * o.tx + dy * o.ty) / o.a
        const deTraves = (dy * o.tx - dx * o.ty) / o.b
        const ro = Math.sqrt(aoLongo * aoLongo + deTraves * deTraves)
        const e = (ro - 1) * o.b
        if (e >= menor) continue
        menor = e
        qual = k
        fundo = ro
      }
      return menor
    },
  }
  const [clara, escura, meia] = [pele.ventosa, pele.escada[1], misturar(pele.ventosa, pele.escada[1], 0.36)]
  cena.partes.push(
    c.peca(forma, liso(clara), {
      bisel: 0,
      contorno: 0,
      semente: sem,
      projeta: { dist: 0.9, forca: 0.34, suave: 0.7 },
      textura: (_u, _v, x, y, _p, s, escala) => {
        const o = lista[qual]
        const ro = fundo
        // Um px da imagem, na medida da ventosa: na miúda o anel engorda até aparecer.
        const px = 1 / (o.b * escala)
        misturarEm(s, escura, 0.8 * passoSuave(0.8 - px, 0.97, ro))
        const anel = Math.max(0.1, px * 0.8)
        misturarEm(s, escura, 0.86 * passoSuave(anel + px, anel, Math.abs(ro - 0.46)))
        misturarEm(s, meia, passoSuave(0.42, 0.42 - px, ro))
        s[3] += limitar(o.luz * 0.055, -0.2, 0.05)
        if (o.b * escala < 3.2) return
        const longe = Math.hypot(x - o.x - luz[0] * o.a * 0.14, y - o.y - luz[1] * o.b * 0.14)
        misturarEm(s, pele.brilho, 0.95 * passoSuave(o.b * 0.2 + 0.5 / escala, o.b * 0.2 - 0.5 / escala, longe))
      },
    }),
  )
}

// ---------- pôr o braço na cena ----------

export interface JeitoDoBraco {
  readonly saida: Saida
  /** Até onde ele sobe do chão (px): a sombra sai daqui. 0 = quem chama faz a sombra. */
  readonly alto: number
  /** Onde ele passa por cima dele mesmo (0 a 1 no comprimento): dali em diante é outra peça, por cima. */
  readonly passaPorCima?: { readonly em: number; readonly de: number; readonly ate: number }
  /** A sombra dele nas peças de baixo (o nó). */
  readonly projeta?: Projecao
}

const SOMBRA_DO_LACO: Projecao = { dist: 7, forca: 0.42, suave: 2.6 }

/** A forma do braço inteiro, para a sombra. */
export const formaDoBraco = (b: Braco): Forma => trechoDoBraco(b, 0, b.n - 1, false, false).forma

/** O corpo e as ventosas de um trecho do braço. */
function porTrecho(c: ContextoDoMovel, cena: Cena, b: Braco, pele: Pele, de: number, ate: number, cortaAntes: boolean, cortaDepois: boolean, saida: Saida, projeta?: Projecao): void {
  const luz = luzNaCoisa(c.giro, 0)
  const { forma, lido } = trechoDoBraco(b, de, ate, cortaAntes, cortaDepois)
  cena.partes.push(c.peca(forma, liso(pele.escada[3]), { bisel: 0, contorno: 0, semente: b.sem, projeta, textura: texDaPele(b, lido, pele, luz, de === 0 ? saida : 'nada') }))
  porVentosas(c, cena, ventosasDe(b, de, cortaDepois ? ate - 2 : ate, luz), pele, luz, b.sem + 40)
}

/**
 * O braço de `em` (0 a 1) até a ponta, por cima do que já foi posto; entre `de` e `ate` ele cruza e faz sombra. Só a parte
 * que cruza: a sombra do trecho inteiro cairia no corte e o riscaria.
 */
export function porCimaDeTudo(c: ContextoDoMovel, cena: Cena, b: Braco, pele: Pele, { em, de, ate }: { readonly em: number; readonly de: number; readonly ate: number }): void {
  const amostra = (t: number): number => Math.round(limitar(t, 0, 1) * (b.n - 1))
  const { forma } = trechoDoBraco(b, amostra(de), amostra(ate), false, false)
  cena.partes.push(c.peca(forma, liso(pele.escada[3]), { bisel: 0, contorno: 0, alfa: 0, semente: b.sem, projeta: SOMBRA_DO_LACO }))
  porTrecho(c, cena, b, pele, amostra(em), b.n - 1, true, false, 'nada')
}

export function porBraco(c: ContextoDoMovel, cena: Cena, b: Braco, pele: Pele, { saida, alto, passaPorCima, projeta }: JeitoDoBraco): void {
  if (alto > 0) porSombraDoCorpo(cena, paraSombra([formaDoBraco(b)]), alto)
  const fim = b.n - 1
  if (passaPorCima === undefined) porTrecho(c, cena, b, pele, 0, fim, false, false, saida, projeta)
  else {
    // O trecho de baixo entra duas amostras por baixo do de cima: na emenda as duas peças pintam a mesma cor.
    porTrecho(c, cena, b, pele, 0, Math.round(passaPorCima.em * fim) + 2, false, true, saida, projeta)
    porCimaDeTudo(c, cena, b, pele, passaPorCima)
  }
  if (saida === 'agua') porEspumaNoPe(c, cena, b)
}

/** Onde a água corta o corpo: a espuma passa na frente dele, do lado de trás do pé. */
function porEspumaNoPe(c: ContextoDoMovel, cena: Cena, b: Braco): void {
  const [x, y, r, sem] = [b.X[0], b.Y[0], b.R[0], b.sem]
  const tras = Math.atan2(-b.TY[0], -b.TX[0])
  const k = r / 27
  const espuma = Array.from({ length: 5 }, (_, i): Pincelada => {
    const de = tras - 1.5 + i * 0.6 + 0.2 * hash(i, sem, 3231)
    const longe = r - (0.6 + 1.7 * hash(i, sem, 3232)) * k
    const pontos = arcoNaAgua(x, y, longe, longe, de, de + 0.5 + 0.3 * hash(i, sem, 3233), 1.4 * k, sem + i)
    return { pontos, meia: (1.2 + 1.1 * hash(i, sem, 3234)) * k, forca: 0.92, nasce: 0.3, morre: 0.35, sem: sem + 50 + i }
  })
  porEspuma(c, cena, espuma, [-c.hw, -c.hh, c.hw, c.hh], sem + 45)
}

// ---------- a boca na água ----------

/** A água turva em volta do pé, o anel de espuma, as ondas que saem dele e os respingos. Vai antes do braço. */
export function porBocaNaAgua(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, k: number, limite: Caixa, sem: number, brava = 1): void {
  const alcance = r + 17 * k * brava
  cena.partes.push(
    c.peca({ b: [x - alcance, y - alcance, x + alcance, y + alcance], d: (px, py) => Math.hypot(px - x, py - y) - alcance }, liso(MAR.turva), {
      bisel: 0,
      contorno: 0,
      semente: sem,
      textura: (_u, _v, px, py, _p, s) => {
        const [dx, dy] = [px - x, py - y]
        const longe = Math.hypot(dx, dy) + ruido(dx * 0.09 + sem, dy * 0.09) * 9 * k
        s[5] = 0
        cobrir(s, MAR.turva, 0.62 * passoSuave(alcance - 2 * k, r + 2 * k, longe))
        cobrir(s, MAR.vulto, 0.55 * passoSuave(r + 7 * k, r - 1 * k, longe))
      },
    }),
  )
  const traco = (longe: number, de: number, ate: number, meia: number, forca: number, i: number): Pincelada => ({
    pontos: arcoNaAgua(x, y, r + longe * k, r + longe * k, de, ate, 1.5 * k, sem + i),
    meia: meia * k,
    forca,
    nasce: 0.22,
    morre: 0.34,
    sem: sem + i * 7,
  })
  const espuma: Pincelada[] = []
  // O anel encostado no corpo: lances grossos, quase emendados.
  for (let i = 0; i < 7; i += 1) {
    const de = (i / 7) * VOLTA + hash(i, sem, 3201) * 0.35
    espuma.push(traco(1.6 + 1.4 * hash(i, sem, 3202), de, de + 0.75 + 0.45 * hash(i, sem, 3203), 1.7 + 1.1 * hash(i, sem, 3204), 0.95, i))
  }
  // Os flocos soltos logo depois dele.
  for (let i = 0; i < 9; i += 1) {
    const de = hash(i, sem, 3211) * VOLTA
    espuma.push(traco(5 + 3.4 * hash(i, sem, 3212), de, de + 0.12 + 0.24 * hash(i, sem, 3213), 1 + 0.7 * hash(i, sem, 3214), 0.8, 20 + i))
  }
  // As ondas que saem: finas e aos pedaços, mais fracas quanto mais longe.
  for (let i = 0; i < 6; i += 1) {
    const de = (i / 6) * VOLTA + hash(i, sem, 3221) * 0.9
    const longe = i % 2 === 0 ? 9.5 : 14
    espuma.push(traco(longe * brava, de, de + 0.6 + 0.6 * hash(i, sem, 3222), i % 2 === 0 ? 0.75 : 0.6, i % 2 === 0 ? 0.6 : 0.42, 40 + i))
  }
  porEspuma(c, cena, espuma, limite, sem + 1)
}

// ---------- as lajes do piso ----------

/** A pedra do piso, do fundo ao claro; o 2 é a laje deitada. */
const LAJE: readonly Rgb[] = [rgb('#4f4a47'), rgb('#706a64'), rgb('#8f887f'), rgb('#aaa297'), rgb('#c2baae')]
const FENDA: Rgb = rgb('#423c3a')

/** As lajes que o braço levantou: cacos em volta do buraco, cada um caído para fora, as fendas e o cascalho. Vai antes dele. */
export function porLajesRachadas(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, k: number, sem: number): void {
  const luz = luzNaCoisa(c.giro, 0)
  const em = (ang: number, longe: number): Ponto => [x + Math.cos(ang) * longe, y + Math.sin(ang) * longe]
  // O buraco: a terra escura entre os cacos e o corpo.
  const cova = r + 9 * k
  cena.partes.push(
    c.peca({ b: [x - cova, y - cova, x + cova, y + cova], d: (px, py) => Math.hypot(px - x, py - y) - cova + ruido(px * 0.16 + sem, py * 0.16) * 5 * k }, liso(FENDA), {
      bisel: 0,
      contorno: 0,
      semente: sem,
      textura: (_u, _v, px, py, _p, s) => {
        s[3] += ruido(px * 0.5, py * 0.5) * 0.12
      },
    }),
  )
  // As fendas que correm pelo piso, da cova para fora.
  const N = 9
  const corta = Array.from({ length: N }, (_, i) => (i / N) * VOLTA + (hash(i, sem, 3301) - 0.5) * 0.36)
  corta.forEach((ang, i) => {
    const longe = r + (17 + 15 * hash(i, sem, 3302)) * k
    const pontos: Ponto[] = [em(ang, r + 1 * k)]
    let a = ang
    for (let j = 1; j <= 5; j += 1) {
      a += (hash(i * 7 + j, sem, 3303) - 0.5) * 0.2
      pontos.push(em(a, r + (longe - r) * (j / 5)))
    }
    const forma: Forma = {
      b: caixaDe(pontos, 3 * k),
      d(px, py) {
        let menor = LONGE
        for (let j = 1; j < pontos.length; j += 1) {
          const [ax, ay] = pontos[j - 1]
          const [dx, dy] = [pontos[j][0] - ax, pontos[j][1] - ay]
          const h = limitar(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1e-9), 0, 1)
          const meia = k * (1.5 * (1 - (j - 1 + h) / 5) + 0.15)
          menor = Math.min(menor, Math.hypot(px - ax - dx * h, py - ay - dy * h) - meia)
        }
        return menor
      },
    }
    cena.partes.push(c.peca(forma, liso(FENDA), { bisel: 0, contorno: 0, alfa: 0.8, semente: sem + i }))
  })
  // Os cacos: entre duas fendas, encostados no corpo e erguidos daquele lado.
  corta.forEach((ang, i) => {
    const ate = i === N - 1 ? corta[0] + VOLTA : corta[i + 1]
    const largo = ate - ang
    if (largo < 0.3) return
    const [a0, a1] = [ang + 0.06, ate - 0.06]
    const perto = r + (0.5 + 2.2 * hash(i, sem, 3311)) * k
    const longe = r + (11 + 8 * hash(i, sem, 3312)) * k
    const meio = (a0 + a1) / 2
    const forma = poligono([
      em(a0, perto + 1.2 * k),
      em(meio, perto - 0.4 * k),
      em(a1, perto + 1.4 * k),
      em(a1 - 0.03, longe - 2.6 * k * hash(i, sem, 3313)),
      em(meio + (hash(i, sem, 3314) - 0.5) * 0.3, longe + 1.6 * k),
      em(a0 + 0.04, longe - 3 * k * hash(i, sem, 3315)),
    ])
    // Ele sobe para dentro: a cara olha para fora.
    const sobe = 0.34 + 0.3 * hash(i, sem, 3316)
    const plano = 2 + 0.52 * degrauDoPlano(luz, -Math.cos(meio) * sobe, -Math.sin(meio) * sobe) + (hash(i, sem, 3317) - 0.5) * 0.5
    cena.sombras.push(contato(forma, 0.26), { forma, z: 6 * k })
    cena.partes.push(
      c.peca(forma, liso(LAJE[2]), {
        bisel: 1.3 * k,
        contorno: 0.16,
        semente: sem + 20 + i,
        projeta: { dist: 1.8 * k, forca: 0.36, suave: 1.1 },
        textura: (_u, _v, px, py, _p, s) => {
          porTom(s, LAJE, plano + ruido(px * 0.09 + i * 3.7, py * 0.09 + sem) * 0.9 + ruido(px * 0.5 + i, py * 0.5) * 0.5)
          // A quebra: a grossura clara da laje, do lado do buraco.
          const daQuebra = Math.hypot(px - x, py - y) - perto
          misturarEm(s, LAJE[4], 0.55 * passoSuave(2.6 * k, 1.2 * k, daQuebra + ruido(px * 0.4, py * 0.4) * 1.6 * k))
        },
      }),
    )
  })
  // O cascalho solto, em montinhos perto das fendas.
  for (let i = 0; i < 13; i += 1) {
    const ang = corta[i % N] + (hash(i, sem, 3321) - 0.5) * 0.35
    const [px, py] = em(ang, r + (13 + 17 * hash(i, sem, 3322)) * k)
    const lado = (1.3 + 1.9 * hash(i, sem, 3323)) * k
    const gira = hash(i, sem, 3324) * VOLTA
    const forma = poligono(
      [0, 1.3, 2.7, 4.2, 5.2].map((a, j): Ponto => {
        const longe = lado * (0.8 + 0.4 * hash(i * 5 + j, sem, 3325))
        return [px + Math.cos(a + gira) * longe, py + Math.sin(a + gira) * longe]
      }),
    )
    cena.sombras.push({ forma, z: lado * 1.6 })
    cena.partes.push(c.peca(forma, liso(LAJE[2 + (i % 2)]), { bisel: 0.9 * k, contorno: 0.16, semente: sem + 60 + i }))
  }
}
