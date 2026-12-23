/**
 * APOIO DO COLOSSO E DA CARRANCA (22/12/2026, família "Pedaços de colosso e carranca" do item 16 do goal): o que o colosso
 * caído, a mão colossal e a carranca que sai da parede dividem.
 *
 * Um rosto de seis casas não se risca, se ESCULPE: a peça é um bloco de barro e uma lista de gestos (`barroDoColosso.ts`). Aqui o
 * barro é medido numa malha, e da altura saem a silhueta, a luz, a sombra do nariz na bochecha e o escuro do vinco, em qualquer
 * giro.
 *
 * A luz passa por uma escada de seis tons com a passagem firme: planos largos de tinta que acompanham a forma, e não o degradê
 * de uma bola de plástico. A pedra que quebrou é de faces chapadas: triângulos planos de quina viva.
 *
 * A AREIA que engole a peça mora na mesma malha: aparece onde é mais alta que a pedra. A linha dela contorna o nariz e entra
 * no canto do olho sozinha, e a sombra da pedra cai nela.
 *
 * O barro é medido uma linha por vez, e só quando a pintura chega nela: montar a cena não trava a tela.
 */
import { hash, type Rgb } from '../../ruido'
import { uniao, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Textura } from './motor'
import type { ContextoDoMovel } from './contexto'
import { liso, luzNaCoisa, tingir } from './apoioDosLivrosEPapeis'
import { tonsDaRuina } from './apoioDaRuinaDePedra'
import { quinasArrastadas } from './apoioDasTorresECabana'
import { facetas, FORA, levar, type Barro, type Duna, type Gesto, type Lugar } from './barroDoColosso'

// ---------- as cores ----------

/** Do vão ao realce. */
type Escada = readonly [Rgb, Rgb, Rgb, Rgb, Rgb, Rgb]

/** O vão de uma pedra funda: escuro e quente, mas não preto. */
const VAO: Rgb = [0x4a, 0x42, 0x3b]
const CANAL_DO_REALCE = 221

const vezes = (cor: Rgb, k: number): Rgb => [cor[0] * k, cor[1] * k, cor[2] * k]

/** A pedra que o mestre escolheu, em seis tons: os três da família das ruínas, o realce, o fundo e o vão. */
export function escadaDoColosso(m: MaterialDaPeca, k = 1): Escada {
  const [sombra, meio, luz] = tonsDaRuina(m)
  const preso = (cor: Rgb, q: number): Rgb => vezes(cor, Math.min(q, CANAL_DO_REALCE / Math.max(...cor)))
  const fundo = vezes(sombra, 0.76 * k)
  const vao: Rgb = [(VAO[0] + fundo[0] * 0.4) / 1.4, (VAO[1] + fundo[1] * 0.4) / 1.4, (VAO[2] + fundo[2] * 0.4) / 1.4]
  return [vao, fundo, vezes(sombra, k), vezes(meio, k), preso(luz, k), preso(luz, 1.12 * k)]
}

/** A areia da ruína, mais funda e mais amarela que o arenito: da mesma cor, a pedra sumia dentro dela. */
const AREIA: Escada = [
  [0x6a, 0x58, 0x3e],
  [0x86, 0x70, 0x4e],
  [0xa2, 0x89, 0x60],
  [0xb9, 0xa0, 0x72],
  [0xca, 0xb4, 0x84],
  [0xd6, 0xc3, 0x96],
]
/** A terra revirada por onde uma coisa subiu. */
export const TERRA: Escada = [
  [0x4c, 0x3e, 0x30],
  [0x5d, 0x4b, 0x38],
  [0x74, 0x5e, 0x45],
  [0x8b, 0x72, 0x54],
  [0x9e, 0x84, 0x63],
  [0xae, 0x95, 0x72],
]

/** A luz (0 = o tampo de nível) no meio de cada tom da escada. */
const MEIOS = [-1.2, -0.84, -0.5, -0.2, 0.05, 0.31] as const
/** Quanto a passagem de um tom ao outro é um degrau (1) ou uma rampa (0), e a meia largura do degrau. */
const DEGRAU = 0.72
const MEIO_DEGRAU = 0.13

/** A cor da escada que a luz `t` pede. */
function corDaEscada(escada: Escada, t: number): Rgb {
  if (t <= MEIOS[0]) return escada[0]
  if (t >= MEIOS[5]) return escada[5]
  let i = 0
  while (t > MEIOS[i + 1]) i += 1
  const f = (t - MEIOS[i]) / (MEIOS[i + 1] - MEIOS[i])
  const q = f <= 0.5 - MEIO_DEGRAU ? 0 : f >= 0.5 + MEIO_DEGRAU ? 1 : (f - 0.5 + MEIO_DEGRAU) / (2 * MEIO_DEGRAU)
  const k = f + (q * q * (3 - 2 * q) - f) * DEGRAU
  const [a, b] = [escada[i], escada[i + 1]]
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
}

/** Quantas cores a escada pronta guarda, do vão ao realce, e quantas cabem em 1 de luz. */
const CORES_DA_ESCADA = 512
const POR_LUZ = (CORES_DA_ESCADA - 1) / (MEIOS[5] - MEIOS[0])
/** A escada inteira, pronta: o pixel só lê a cor. */
function escadaPronta(escada: Escada): Float32Array {
  const pronta = new Float32Array(CORES_DA_ESCADA * 3)
  for (let i = 0; i < CORES_DA_ESCADA; i += 1) pronta.set(corDaEscada(escada, MEIOS[0] + i / POR_LUZ), i * 3)
  return pronta
}
/** Leva a cor da textura ao ponto da escada que a luz `t` pede. */
function naEscada(s: Float32Array, pronta: Float32Array, t: number): void {
  const n = ((t - MEIOS[0]) * POR_LUZ) | 0
  const i = (n < 0 ? 0 : n >= CORES_DA_ESCADA ? CORES_DA_ESCADA - 1 : n) * 3
  s[0] = pronta[i]
  s[1] = pronta[i + 1]
  s[2] = pronta[i + 2]
}

// ---------- a escultura ----------

/** Um fio fundo e fino na pele (a trinca, a boca, a pálpebra): o caminho, a meia largura em cada ponto dele e a força. */
export interface Fenda {
  readonly pontos: readonly Ponto[]
  readonly meias: readonly number[]
  readonly forca: number
  /** Quanto clareia a quina do lado de lá, que olha para a luz; 0 = nada. */
  readonly labio: number
  /** Ausente = o vão da pedra. */
  readonly cor?: Rgb
}

interface ComoEsculpir extends Lugar {
  readonly gestos: readonly Gesto[]
  /** A caixa do desenho (px dele). */
  readonly caixa: Caixa
  /** Meia largura e meia altura da pegada (px da cena): fora dela não se pinta nada. */
  readonly pegada: Ponto
  /** O contorno da peça em pé, em partes sem reentrância (px do desenho): dele saem a sombra comprida e a caixa em que a pedra é procurada. */
  readonly contorno: readonly (readonly Ponto[])[]
  /** Os cantos dos pedaços soltos fora do contorno: entram na caixa, e não na sombra. */
  readonly soltos?: readonly Ponto[]
  readonly escada: Escada
  readonly sem: number
  /** De quantos em quantos px o barro é medido. */
  readonly passo: number
  /** A altura do ponto mais alto (px): dela sai o quanto o alto é mais claro que o pé. */
  readonly alto: number
  /** A areia que engole a peça; ausente = nenhuma. */
  readonly areia?: Duna
  readonly escadaDaAreia?: Escada
  /** Quanto a pedra inteira é batida em planos (px de sobe e desce) e o tamanho deles. */
  readonly planos?: number
  readonly face?: number
  /** Quanto o musgo pega: -1 = nenhum, 0 = nos vincos, 1 = quase tudo. */
  readonly limo?: number
  /** Quanto a sombra de uma parte escurece a outra, e quanto o vinco escurece. */
  readonly sombra?: number
  readonly vinco?: number
  readonly fendas?: readonly Fenda[]
  /** O tamanho do que é miúdo (a mancha, o grão, o vinco), contra o de um colosso: na carranca ele encolhe junto. */
  readonly miudo?: number
}

/** A altura da luz do motor. */
const LZ = 0.62
/** Os vizinhos que dizem se o ponto está num vinco ou numa quina: a que distância (px), o peso, e até onde contam. */
const VOLTAS = [
  [2.6, 0.1, 5, 2.2],
  [8, 0.045, 7, 3],
  [21, 0.018, 13, 5],
] as const
/** Onde se olha, no caminho da luz, se há algo mais alto na frente (px), e quanto o raio sobe por px andado. */
const CAMINHO = [1.8, 3.2, 5, 7.2, 10, 13.5, 18, 24, 32, 42] as const
const SUBIDA_DO_RAIO = 0.86
/** Quão escuro um plano já está quando a sombra de outra parte quase não o escurece mais. */
const SOMBRA_PROPRIA = 0.66
/** Quanto o alto é mais claro que o pé. */
const CLAREIA = 0.09
/** A sobra da malha em volta da caixa (nós). */
const SOBRA = 3

const MUSGO: readonly [Rgb, Rgb, Rgb] = [
  [0x58, 0x5a, 0x3d],
  [0x6f, 0x7d, 0x4b],
  [0x8d, 0x99, 0x64],
]
/** Daqui para baixo na escada o musgo não pega: no vão escuro ele virava um buraco por onde se via o mato. */
const SEM_MUSGO = -0.55

/** O lado da casa do índice das fendas (px): longe delas a conta nem começa. */
const CASA_DAS_FENDAS = 10

/** Um pedaço reto de uma fenda, pronto para a conta por ponto. */
interface Trecho {
  readonly ax: number
  readonly ay: number
  readonly dx: number
  readonly dy: number
  readonly inv: number
  readonly m0: number
  readonly m1: number
  readonly de: Fenda
}

/** O grão da pedra, uma vez só: um ladrilho lido no ponto mais perto, com o ruído e o ponto solto. A conta por pixel custava um terço do desenho. */
const LADO_DO_GRAO = 128
const GRAOS_POR_PX = 2.4
let doGrao: Float32Array | null = null
function graoDaPedra(): Float32Array {
  if (doGrao !== null) return doGrao
  doGrao = new Float32Array(LADO_DO_GRAO * LADO_DO_GRAO * 2)
  for (let i = 0, y = 0; y < LADO_DO_GRAO; y += 1) {
    for (let x = 0; x < LADO_DO_GRAO; x += 1, i += 2) {
      doGrao[i] = ruido(x * 0.27, y * 0.27 + 11)
      // Um ponto aqui e ali, do tamanho de um grão, e não um chuvisco.
      const solto = hash(x >> 1, y >> 1, 5204)
      doGrao[i + 1] = solto > 0.965 ? -0.07 : solto < 0.03 ? 0.035 : 0
    }
  }
  return doGrao
}
/** O que cada nó guarda: a distância até a pedra, a altura da areia (negativa = acima do chão), a luz e o musgo. Juntos, porque o pixel lê todos de uma vez. */
const POR_NO = 4
const DA_PEDRA = 0
const DA_AREIA = 1
const DA_LUZ = 2
const DO_MUSGO = 3
/** O que cada nó é, e depois cada casa da malha, para o pixel não refazer a conta: pedra, longe da beira; fora dela; e com musgo por perto. */
const SO_PEDRA = 1
const SEM_PEDRA = 2
const COM_MUSGO = 4
/** A que distância da beira (px da cena) o nó conta como pedra, ou como fora dela, e a partir de quanto o musgo pode aparecer. */
const LONGE_DA_BEIRA = 1.2
const QUASE_MUSGO = -0.8

/** A areia não tem pé: com menos de 0,6 de `alfa` a sombra nova do mapa não a contorna, e a textura devolve a força dela. */
const ALFA_DA_AREIA = 0.59

interface Escultura {
  readonly pedra: Forma
  /** A mesma pedra, com a distância certa também longe da beira: é a que a sombra de contato pede. */
  readonly pedraDeLonge: Forma
  readonly areia: Forma | null
  /** As partes do contorno, na cena. */
  readonly contorno: readonly (readonly Ponto[])[]
  readonly pintarPedra: Textura
  readonly pintarAreia: Textura
  /** A altura da pedra num ponto da cena (px dela). */
  readonly altura: (x: number, y: number) => number
}

/** Mede o barro e guarda, em cada nó, a luz que chega nele, o musgo e as distâncias até as silhuetas. */
export function esculpir(c: Pick<ContextoDoMovel, 'giro'>, o: ComoEsculpir): Escultura {
  const { gestos, escada, sem, passo, alto, areia, escadaDaAreia = AREIA, planos = 0, face = 26, limo = 0, sombra = 0.5, vinco = 1, fendas = [], miudo = 1, k: vezesMaior = 1 } = o
  const x0 = o.caixa[0] - SOBRA * passo
  const y0 = o.caixa[1] - SOBRA * passo
  const W = Math.ceil((o.caixa[2] - o.caixa[0]) / passo) + 2 * SOBRA + 1
  const H = Math.ceil((o.caixa[3] - o.caixa[1]) / passo) + 2 * SOBRA + 1
  const [lx, ly] = luzNaCoisa(c.giro, o.ang)
  const l = Math.hypot(lx, ly) || 1
  const [ux, uy] = [lx / l, ly / l]

  // A moldura de "fora" em volta das alturas: a conta não pergunta se o vizinho saiu da malha.
  const moldura = Math.ceil((Math.max(CAMINHO[CAMINHO.length - 1], VOLTAS[2][0]) * miudo) / passo) + 1
  const largo = W + 2 * moldura
  const total = largo * (H + 2 * moldura)
  const daPedra = new Float32Array(total).fill(FORA)
  const daAreia = areia === undefined ? null : new Float32Array(total).fill(FORA)
  const junto = daAreia === null ? daPedra : new Float32Array(total)
  const doTom = new Float32Array(W * H)
  const doLimo = new Float32Array(W * H)
  const nos = new Float32Array(W * H * POR_NO).fill(SOBRA + 1)
  const medida = new Uint8Array(H)
  const clara = new Uint8Array(H)
  const pronta = new Uint8Array(H)
  const doNo = new Uint8Array(W * H).fill(SEM_PEDRA)
  const daCasa = new Uint8Array(W * H)
  const beira = LONGE_DA_BEIRA / vezesMaior

  // Os vizinhos do vinco: 8 por volta, e o peso e os limites de cada volta, em linha.
  const onde = new Int32Array(VOLTAS.length * 8)
  const regua = new Float64Array(VOLTAS.length * 3)
  VOLTAS.forEach(([r, peso, baixo, cima], i) => {
    const a = Math.max(1, Math.round((r * miudo) / passo))
    const b = Math.max(1, Math.round((r * miudo * 0.71) / passo))
    onde.set([a, -a, a * largo, -a * largo, b * largo + b, b * largo - b, -b * largo + b, -b * largo - b], i * 8)
    regua.set([(peso * vinco) / miudo, -baixo * miudo, cima * miudo], i * 3)
  })
  const passos = Int32Array.from(CAMINHO, (n) => Math.round((uy * n * miudo) / passo) * largo + Math.round((ux * n * miudo) / passo))
  const sobe = Float64Array.from(CAMINHO, (n) => n * miudo * SUBIDA_DO_RAIO)
  const firme = Float64Array.from(CAMINHO, (n) => 1 / ((0.9 + 0.13 * n) * miudo))

  const p: Barro = { z: 0, tom: 0, limo: 0 }
  const medir = (j: number): void => {
    medida[j] = 1
    const y = y0 + j * passo
    const linha = (j + moldura) * largo + moldura
    for (let q = 0; q < gestos.length; q += 1) {
      const g = gestos[q]
      if (y < g.b[1] || y > g.b[3]) continue
      const de = Math.max(0, Math.ceil((g.b[0] - x0) / passo))
      const ate = Math.min(W - 1, Math.floor((g.b[2] - x0) / passo))
      for (let i = de, m = linha + de, n = j * W + de; i <= ate; i += 1, m += 1, n += 1) {
        p.z = daPedra[m]
        p.tom = doTom[n]
        p.limo = doLimo[n]
        g.faz(x0 + i * passo, y, p)
        daPedra[m] = p.z
        doTom[n] = p.tom
        doLimo[n] = p.limo
      }
    }
    if (planos > 0) {
      for (let i = 0, m = linha; i < W; i += 1, m += 1) {
        if (daPedra[m] < 0) continue
        const x = x0 + i * passo
        const torto = 5 * ruido(x * 0.03 + sem, y * 0.03 + 3)
        daPedra[m] += planos * facetas((x + torto) / face, (y - torto) / face, sem)
      }
    }
    if (daAreia === null || areia === undefined) return
    for (let i = 0, m = linha; i < W; i += 1, m += 1) {
      const a = areia.alta(x0 + i * passo, y)
      daAreia[m] = a
      const maior = a > daPedra[m] ? a : daPedra[m]
      junto[m] = maior > 0 ? maior : 0
    }
  }

  const iluminar = (j: number): void => {
    clara[j] = 1
    for (let q = Math.max(0, j - moldura); q <= Math.min(H - 1, j + moldura); q += 1) if (medida[q] === 0) medir(q)
    const y = y0 + j * passo
    const dois = 1 / (2 * passo)
    for (let i = 0, n = j * W, m = (j + moldura) * largo + moldura; i < W; i += 1, n += 1, m += 1) {
      const a = junto[m]
      const o4 = n * POR_NO
      if (daAreia !== null) {
        const pedra = daPedra[m]
        const z = daAreia[m]
        nos[o4 + DA_AREIA] = -z
        // A pedra só existe onde passa da areia: a linha dela é o encontro das duas alturas.
        const [e, w, s, t] = [m + 1, m - 1, m + largo, m - largo]
        const fx = (daPedra[e] - (daAreia[e] > 0 ? daAreia[e] : 0) - daPedra[w] + (daAreia[w] > 0 ? daAreia[w] : 0)) * dois
        const fy = (daPedra[s] - (daAreia[s] > 0 ? daAreia[s] : 0) - daPedra[t] + (daAreia[t] > 0 ? daAreia[t] : 0)) * dois
        const f = Math.sqrt(fx * fx + fy * fy)
        nos[o4 + DA_PEDRA] = -(pedra - (z > 0 ? z : 0)) / (f < 0.25 ? 0.25 : f > 9 ? 9 : f)
        if (pedra < -4 && z < -4) continue
      }
      const gx = (junto[m + 1] - junto[m - 1]) * dois
      const gy = (junto[m + largo] - junto[m - largo]) * dois
      const g2 = gx * gx + gy * gy
      if (daAreia === null) {
        const g = Math.sqrt(g2)
        nos[o4 + DA_PEDRA] = -a / (g < 0.25 ? 0.25 : g > 9 ? 9 : g)
        if (a < -4) continue
      }
      let t = (LZ - gx * lx - gy * ly) / Math.sqrt(g2 + 1) - LZ
      let fundo = 0
      for (let v = 0, q = 0; v < regua.length; v += 3) {
        let soma = 0
        for (const ate = q + 8; q < ate; q += 1) {
          const z = junto[m + onde[q]]
          if (z > 0) soma += z
        }
        const sai = a - soma / 8
        const conta = regua[v] * (sai < regua[v + 1] ? regua[v + 1] : sai > regua[v + 2] ? regua[v + 2] : sai)
        t += conta
        if (conta < 0) fundo -= conta
      }
      let tapado = 0
      for (let q = 0; q < passos.length; q += 1) {
        const v = (junto[m + passos[q]] - a - sobe[q]) * firme[q]
        if (v > tapado) tapado = v
      }
      const jaEscuro = t < 0 ? (t < -SOMBRA_PROPRIA ? 1 : -t / SOMBRA_PROPRIA) : 0
      t -= sombra * (tapado > 1 ? 1 : tapado) * (1 - 0.75 * jaEscuro)
      const mx = (x0 + i * passo) / miudo
      const my = y / miudo
      const media = ruido(mx * 0.11 + 3, my * 0.11 + sem * 2.3)
      nos[o4 + DA_LUZ] = t + doTom[n] + CLAREIA * (2 * (a > alto ? 1 : a / alto) - 1) + 0.15 * ruido(mx * 0.028 + sem * 1.7, my * 0.028 + 5) + 0.1 * media
      // O musgo mora no vinco e no lado que não vê o sol, em placas.
      const musgo = limo - 0.62 + doLimo[n] + 1.5 * fundo - 0.55 * t + 1.15 * ruido(mx * 0.045 + 31, my * 0.045 + sem) + 0.9 * media
      nos[o4 + DO_MUSGO] = musgo
      const d = nos[o4 + DA_PEDRA]
      doNo[n] = (d < -beira ? SO_PEDRA : d > beira ? SEM_PEDRA : 0) | (musgo > QUASE_MUSGO ? COM_MUSGO : 0)
    }
  }

  /** Ilumina as duas linhas de nós de uma fila de casas e anota o que cada casa é. */
  const preparar = (j: number): void => {
    pronta[j] = 1
    if (clara[j] === 0) iluminar(j)
    if (clara[j + 1] === 0) iluminar(j + 1)
    for (let n = j * W, fim = n + W - 1; n < fim; n += 1) {
      const [a, b] = [doNo[n], doNo[n + 1]]
      const [d, e] = [doNo[n + W], doNo[n + W + 1]]
      daCasa[n] = (a & b & d & e & (SO_PEDRA | SEM_PEDRA)) | ((a | b | d | e) & COM_MUSGO)
    }
  }

  // ---------- a leitura ----------

  const co = Math.cos(o.ang) / vezesMaior / passo
  const si = Math.sin(o.ang) / vezesMaior / passo
  const cu = -x0 / passo - o.x * co - o.y * si
  const cv = -y0 / passo - o.y * co + o.x * si
  // O último ponto lido: [x, y, a fração na casa em u e em v] e [a casa, se caiu dentro, a coluna, a linha]. Numa lista, e não em variáveis soltas,
  // porque o motor pergunta a distância e a cor do mesmo ponto em seguida, e o número solto numa função guardada custa memória.
  const lido = new Float64Array([NaN, NaN, 0, 0])
  const casa = new Int32Array(4)
  /** Acha a casa da malha em que o ponto da cena caiu e garante as linhas dela; falso = fora da malha. */
  const achar = (x: number, y: number): boolean => {
    if (x === lido[0] && y === lido[1]) return casa[1] === 1
    lido[0] = x
    lido[1] = y
    const a = x * co + y * si + cu
    const b = y * co - x * si + cv
    if (!(a >= 0 && b >= 0 && a < W - 1 && b < H - 1)) {
      casa[1] = 0
      return false
    }
    const i = a | 0
    const j = b | 0
    if (pronta[j] === 0) preparar(j)
    casa[0] = (j * W + i) * POR_NO
    casa[1] = 1
    casa[2] = i
    casa[3] = j
    lido[2] = a - i
    lido[3] = b - j
    return true
  }
  const ler = (qual: number): number => {
    const n = casa[0] + qual
    const fu = lido[2]
    const a = nos[n] + (nos[n + POR_NO] - nos[n]) * fu
    const abaixo = n + W * POR_NO
    return a + (nos[abaixo] + (nos[abaixo + POR_NO] - nos[abaixo]) * fu - a) * lido[3]
  }
  /** O ponto lido, nas medidas do desenho. */
  const naMalhaX = (): number => (casa[2] + lido[2]) * passo + x0
  const naMalhaY = (): number => (casa[3] + lido[3]) * passo + y0

  // ---------- as fendas, por casa ----------

  const colunas = Math.ceil((W * passo) / CASA_DAS_FENDAS) + 1
  const casas = new Array<Trecho[] | undefined>(colunas * (Math.ceil((H * passo) / CASA_DAS_FENDAS) + 1)).fill(undefined)
  for (const de of fendas) {
    for (let q = 1; q < de.pontos.length; q += 1) {
      const [[ax, ay], [bx, by]] = [de.pontos[q - 1], de.pontos[q]]
      const [dx, dy] = [bx - ax, by - ay]
      const trecho: Trecho = { ax, ay, dx, dy, inv: 1 / (dx * dx + dy * dy || 1e-9), m0: de.meias[q - 1], m1: de.meias[q] - de.meias[q - 1], de }
      const sobra = Math.max(de.meias[q - 1], de.meias[q]) + 1.6
      const [i0, i1] = [Math.floor((Math.min(ax, bx) - sobra - x0) / CASA_DAS_FENDAS), Math.floor((Math.max(ax, bx) + sobra - x0) / CASA_DAS_FENDAS)]
      const [j0, j1] = [Math.floor((Math.min(ay, by) - sobra - y0) / CASA_DAS_FENDAS), Math.floor((Math.max(ay, by) + sobra - y0) / CASA_DAS_FENDAS)]
      for (let j = Math.max(0, j0); j <= Math.min(casas.length / colunas - 1, j1); j += 1) for (let i = Math.max(0, i0); i <= Math.min(colunas - 1, i1); i += 1) (casas[j * colunas + i] ??= []).push(trecho)
    }
  }
  const vao = escada[0]
  const fundoDaTrinca: Rgb = [vao[0] * 0.94, vao[1] * 0.94, vao[2] * 0.94]
  const riscar = (lista: readonly Trecho[], x: number, y: number, s: Float32Array, escala: number): void => {
    let de = lista[0].de
    let k = 0
    let clareia = 0
    for (let i = 0; ; i += 1) {
      const t = i < lista.length ? lista[i] : null
      if (t === null || t.de !== de) {
        if (clareia > 0) s[3] = Math.min(s[3] + de.labio * clareia, (CANAL_DO_REALCE + 6) / Math.max(s[0], s[1], s[2]) - 1)
        if (k > 0) tingir(s, de.cor ?? fundoDaTrinca, de.forca * (k > 1 ? 1 : k))
        if (t === null) return
        de = t.de
        k = 0
        clareia = 0
      }
      let h = ((x - t.ax) * t.dx + (y - t.ay) * t.dy) * t.inv
      h = h < 0 ? 0 : h > 1 ? 1 : h
      const ex = x - t.ax - t.dx * h
      const ey = y - t.ay - t.dy * h
      const d = Math.sqrt(ex * ex + ey * ey)
      const m = t.m0 + t.m1 * h
      const q = (m - d) * escala + 0.5
      if (q > k) k = q
      if (de.labio > 0 && d < m + 1.5) {
        const lado = -(ex * ux + ey * uy) / (d || 1)
        const v = lado * (1 - Math.abs(d - m - 0.5) / 0.9)
        if (v > clareia) clareia = v
      }
    }
  }

  const grao = graoDaPedra()
  const daEscada = escadaPronta(escada)
  const daEscadaDaAreia = escadaPronta(escadaDaAreia)
  const mu = GRAOS_POR_PX / miudo
  const graoEm = (px: number, py: number): number => ((((py * mu) | 0) & (LADO_DO_GRAO - 1)) * LADO_DO_GRAO + (((px * mu) | 0) & (LADO_DO_GRAO - 1))) * 2
  const pintarPedra: Textura = (_u, _v, x, y, _p, s, escala) => {
    if (!achar(x, y)) return
    const px = naMalhaX()
    const py = naMalhaY()
    const deGrao = graoEm(px, py)
    const fino = grao[deGrao]
    const t = ler(DA_LUZ)
    naEscada(s, daEscada, t)
    const q = (daCasa[casa[3] * W + casa[2]] & COM_MUSGO) === 0 ? 0 : ler(DO_MUSGO) + 0.8 * fino + (t < SEM_MUSGO ? (t - SEM_MUSGO) * 2.4 : 0)
    if (q > 0) {
      const claro = t + 0.7 * fino
      tingir(s, MUSGO[claro > -0.04 ? 2 : claro > -0.45 ? 1 : 0], q > 0.24 ? 0.88 : q * 3.6)
    }
    s[3] = 0.07 * fino
    s[6] = grao[deGrao + 1]
    const lista = casas[(((py - y0) / CASA_DAS_FENDAS) | 0) * colunas + (((px - x0) / CASA_DAS_FENDAS) | 0)]
    if (lista !== undefined) riscar(lista, px, py, s, escala * vezesMaior)
  }

  const pintarAreia: Textura = (_u, _v, x, y, _p, s) => {
    if (!achar(x, y)) return
    const px = naMalhaX()
    const py = naMalhaY()
    const fino = grao[graoEm(px * 1.6 + 40, py * 1.6)]
    naEscada(s, daEscadaDaAreia, ler(DA_LUZ) + 0.12 * fino)
    s[3] = 0.07 * fino
    // Rala, ela vira grão solto: some no chão, qualquer que ele seja, em vez de acabar numa linha.
    const cheia = -ler(DA_AREIA) * 0.2 - 0.12 + 1.1 * fino + 0.8 * grao[graoEm(px * 0.42, py * 0.42 + 60)]
    s[5] = (cheia < 0 ? 0 : cheia > 1 ? 1 : cheia) / ALFA_DA_AREIA
  }

  const [mw, mh] = o.pegada
  const naCena = (pontos: readonly Ponto[], folga: number): Caixa => {
    const [xs, ys] = [pontos.map((q) => levar(o, q)[0]), pontos.map((q) => levar(o, q)[1])]
    return [Math.max(-mw, Math.min(...xs) - folga), Math.max(-mh, Math.min(...ys) - folga), Math.min(mw, Math.max(...xs) + folga), Math.min(mh, Math.max(...ys) + folga)]
  }
  const daPedraDeLonge = (x: number, y: number): number => (achar(x, y) ? ler(DA_PEDRA) * vezesMaior : SOBRA + 1)
  /** Só perto da beira a distância é medida: no miolo e lá fora, que são quase tudo, basta saber de que lado o ponto está. */
  const daPedraAte = (x: number, y: number): number => {
    if (!achar(x, y)) return LONGE_DA_BEIRA
    const e = daCasa[casa[3] * W + casa[2]]
    if ((e & SO_PEDRA) !== 0) return -LONGE_DA_BEIRA
    return (e & SEM_PEDRA) !== 0 ? LONGE_DA_BEIRA : ler(DA_PEDRA) * vezesMaior
  }
  /** A areia para onde a pedra a cobre: pintar o que ninguém vê custava um quinto do desenho. */
  const daAreiaAte = (x: number, y: number): number => {
    if (!achar(x, y)) return SOBRA + 1
    const porBaixo = -ler(DA_PEDRA) - 2.5
    const a = ler(DA_AREIA)
    return (a > porBaixo ? a : porBaixo) * vezesMaior
  }
  const caixaDaPedra = naCena([...o.contorno.flat(), ...(o.soltos ?? [])], 7)
  return {
    pedra: { b: caixaDaPedra, d: daPedraAte },
    pedraDeLonge: { b: caixaDaPedra, d: daPedraDeLonge },
    areia: areia === undefined ? null : { b: areia.b, d: daAreiaAte },
    contorno: o.contorno.map((parte) => parte.map((q) => levar(o, q))),
    pintarPedra,
    pintarAreia,
    altura: (x, y) => (achar(x, y) ? daPedra[(casa[3] + moldura) * largo + moldura + casa[2]] : FORA),
  }
}

// ---------- na cena ----------

/** Põe a escultura na cena: a areia por baixo e a pedra por cima, cortada na linha em que a areia a engole. */
export function porEscultura(c: ContextoDoMovel, cena: Cena, e: Escultura, m: MaterialDaPeca, sem: number): void {
  if (e.areia !== null) cena.partes.push(c.peca(e.areia, liso(AREIA[4]), { bisel: 0, contorno: 0, alfa: ALFA_DA_AREIA, semente: sem + 1, textura: e.pintarAreia }))
  cena.partes.push(c.peca(e.pedra, m, { tabua: 0, bisel: 0, contorno: 0.2, semente: sem, textura: e.pintarPedra }))
}

/** Uma forma cara medida numa malha folgada (de `passo` px), uma linha por vez, e lida entre os nós: a borda macia da sombra a esconde. */
function emMalha(f: Forma, folga: number, passo: number): Forma {
  const [x0, y0] = [f.b[0] - folga, f.b[1] - folga]
  const W = Math.ceil((f.b[2] + folga - x0) / passo) + 2
  const H = Math.ceil((f.b[3] + folga - y0) / passo) + 2
  const v = new Float32Array(W * H)
  const medida = new Uint8Array(H)
  const medir = (j: number): void => {
    medida[j] = 1
    for (let i = 0; i < W; i += 1) v[j * W + i] = f.d(x0 + i * passo, y0 + j * passo)
  }
  return {
    b: f.b,
    d(x, y) {
      const a = (x - x0) / passo
      const b = (y - y0) / passo
      if (!(a >= 0 && b >= 0 && a < W - 1 && b < H - 1)) return folga
      const i = a | 0
      const j = b | 0
      if (medida[j] === 0) medir(j)
      if (medida[j + 1] === 0) medir(j + 1)
      const n = j * W + i
      const cima = v[n] + (v[n + 1] - v[n]) * (a - i)
      return cima + (v[n + W] + (v[n + W + 1] - v[n + W]) * (a - i) - cima) * (b - j)
    },
  }
}

/**
 * A sombra no chão: o contato, a sombra comprida do contorno numa conta só e, sem força, a altura que
 * o programa lê. O motor arrastaria a forma em vinte amostras por ponto de chão, e num colosso de sete casas isso era metade do tempo.
 */
export function porSombraDoColosso(c: ContextoDoMovel, cena: Cena, e: Escultura, alto: number, forca = 0.26): void {
  const suave = 3 + alto * 0.05
  cena.sombras.push(contato(emMalha(e.pedraDeLonge, 5, 1.6), 0.3), { forma: emMalha(e.contorno.map((parte) => quinasArrastadas(c.giro, parte, alto)).reduce(uniao), suave * 2 + 4, 4), z: 0, suave, forca }, { forma: e.pedra, z: alto, suave: 0, forca: 0 })
}

// ---------- as fendas ----------

/** Um caminho torto entre poucos pontos: cada trecho quebra em pedaços de uns `passo` px, que saem até `torto` px do lugar. */
export function quebradico(pontos: readonly Ponto[], sem: number, torto = 2.6, passo = 8): Ponto[] {
  const saida: Ponto[] = [pontos[0]]
  for (let i = 1; i < pontos.length; i += 1) {
    const [[ax, ay], [bx, by]] = [pontos[i - 1], pontos[i]]
    const comprido = Math.hypot(bx - ax, by - ay) || 1
    const n = Math.max(1, Math.round(comprido / passo))
    for (let k = 1; k < n; k += 1) {
      const t = (k + 0.5 * (hash(k, sem + i * 13, 5201) - 0.5)) / n
      const sai = (hash(k, sem + i * 13, 5202) - 0.5) * 2 * torto
      saida.push([ax + (bx - ax) * t - ((by - ay) / comprido) * sai, ay + (by - ay) * t + ((bx - ax) / comprido) * sai])
    }
    saida.push([bx, by])
  }
  return saida
}

/** Uma trinca: o fio escuro que abre na boca e fecha na ponta, com a quina clara do lado que pega a luz. */
export function trinca(caminho: readonly Ponto[], sem: number, meia = 0.75, torto = 2.6): Fenda {
  const pontos = quebradico(caminho, sem, torto)
  return { pontos, meias: pontos.map((_, i) => meia * (1 - (0.72 * i) / (pontos.length - 1)) * (0.75 + 0.5 * hash(i, sem, 5203))), forca: 0.78, labio: 0.15 }
}

/** Uma linha funda e fina na pele (a boca, a pálpebra, a unha), cheia no meio do caminho e fina nas pontas. */
export function risco(pontos: readonly Ponto[], meia: number, forca = 0.85, cor?: Rgb): Fenda {
  const n = pontos.length - 1
  return { pontos, meias: pontos.map((_, i) => meia * Math.min(1, 0.25 + 3 * Math.min(i / n, 1 - i / n))), forca, labio: 0, cor }
}
