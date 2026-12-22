/**
 * AS LAJES DE INTERIOR (22/12/2026): o motor da laje de uma casa, do lajeado miúdo e dos blocos misturados. Os três são
 * pedra cortada, encostada na vizinha, com a junta funda entre elas. Cada textura diz onde as pedras caem e de que cor
 * são; aqui moram a pedra, a trinca e os blocos em que o ladrilho é pintado.
 *
 * A JUNTA NÃO É UM RISCO: é o leito que sobra entre duas pedras, com a sombra que a pedra de cima joga nele. Por isso ela
 * lê escura onde é fina e abre onde alarga. O buraco da pedra que falta é mais fundo e mostra outra terra (`buraco`).
 *
 * O FIO DE LUZ sai da quina virada para a luz e morre ao longo dos dois lados dela: é o "L" que separa uma pedra da outra
 * de longe. Em volta da pedra inteira ele lê como moldura.
 *
 * O ladrilho é pintado em BLOCOS, quando alguém pede o primeiro ponto de cada um: a miniatura do painel mostra um quarto
 * do lado e paga só por ele. Ele tem 8 casas e é um TORO: a pedra que passa da borda entra do outro lado.
 */
import { hash, passoSuave, type Rgb } from '../ruido'
import { sorteador } from '../espalhar'
import type { VidaDoChao } from '../meioTermo/chaoNoMundo'
import type { DefinicaoDeTextura } from '../embutidas'

/** Lado do ladrilho em casas e em texels, e um texel em casas. */
export const CASAS = 8
const LADO = 1024
const POR_CASA = LADO / CASAS
const TEXEL = CASAS / LADO
/** Lado do bloco em texels (potência de 2) e quantos cabem no lado do ladrilho. */
const BLOCO = 64
const BLOCOS = LADO / BLOCO
/** Quantos blocos ficam guardados: duas fileiras do ladrilho e folga. A pintura anda de linha em linha e não volta. */
const GUARDADOS = 40

/** A luz, de cima à esquerda: para onde ela está, no chão. */
export const LUZ_X = -0.79
export const LUZ_Y = -0.61
/** A borda das peças, em casas: macia o bastante para não serrilhar, firme de perto. */
const MACIO = TEXEL * 1.6
/** Daqui para dentro da pedra a borda não conta mais, em casas. */
const LONGE = 1

export type Sorte = () => number
export type Ponto = readonly [x: number, y: number]
export const entre = (sorte: Sorte, a: number, b: number): number => a + (b - a) * sorte()
export const escolher = <T>(sorte: Sorte, lista: readonly T[]): T => lista[Math.floor(sorte() * lista.length)]
export const limitar = (t: number, a: number, b: number): number => (t < a ? a : t > b ? b : t)
/** A diferença pela volta mais curta do ladrilho. */
export const volta = (d: number): number => d - Math.round(d / CASAS) * CASAS

// ---------- os ruídos ----------

/** Lado da tabela de ruído, em texels (potência de 2). */
const LADO_DA_TABELA = 256
const M = LADO_DA_TABELA - 1

/**
 * Um ruído pronto, de -0,5 a 0,5, que dá a volta na tabela: `porX` marcas na largura e `porY` na altura. Com poucas de um
 * lado e muitas do outro a marca sai comprida, como pincelada, e cada pedra a lê no próprio rumo.
 */
function tabelaDeRuido(porX: number, porY: number, semente: number): Float32Array {
  const tabela = new Float32Array(LADO_DA_TABELA * LADO_DA_TABELA)
  for (const [vezes, peso] of [[1, 2 / 3], [2, 1 / 3]]) {
    const nx = porX * vezes
    const ny = porY * vezes
    const cantos = Float32Array.from({ length: nx * ny }, (_, i) => hash(i % nx, Math.floor(i / nx), semente + vezes))
    const colunas = Float32Array.from({ length: LADO_DA_TABELA }, (_, x) => (x / LADO_DA_TABELA) * nx)
    for (let y = 0; y < LADO_DA_TABELA; y += 1) {
      const fy = (y / LADO_DA_TABELA) * ny
      const iy = Math.floor(fy)
      const sy = passoSuave(0, 1, fy - iy)
      const cima = iy * nx
      const baixo = ((iy + 1) % ny) * nx
      for (let x = 0; x < LADO_DA_TABELA; x += 1) {
        const ix = colunas[x] | 0
        const t = colunas[x] - ix
        const sx = t * t * (3 - 2 * t)
        const jx = (ix + 1) % nx
        const a = cantos[cima + ix] + (cantos[cima + jx] - cantos[cima + ix]) * sx
        const b = cantos[baixo + ix] + (cantos[baixo + jx] - cantos[baixo + ix]) * sx
        tabela[y * LADO_DA_TABELA + x] += (a + (b - a) * sy - 0.5) * peso
      }
    }
  }
  return tabela
}

interface Ruidos {
  /** A pincelada comprida. */
  readonly pincel: Float32Array
  /** Os planos de tom, de beira quase firme: é o que faz a pedra parecer pintada e não borrifada. */
  readonly planos: Float32Array
  /** A onda larga: entorta a borda. */
  readonly onda: Float32Array
  /** Onde o vento juntou areia: um ponto a cada quatro texels, uma volta só no ladrilho inteiro. */
  readonly montes: Float32Array
  /** O áspero já virado em luz: o grão que olha para a luz acende, o de costas apaga. */
  readonly relevo: Float32Array
}

let prontos: Ruidos | null = null
function ruidos(): Ruidos {
  if (prontos !== null) return prontos
  const aspero = tabelaDeRuido(36, 36, 8503)
  const relevo = aspero.map((_, i) => {
    const x = i & M
    const y = i >> 8
    return aspero[(((y + 1) & M) << 8) | ((x + 1) & M)] - aspero[(((y - 1) & M) << 8) | ((x - 1) & M)]
  })
  const planos = tabelaDeRuido(6, 11, 8504).map((n) => (passoSuave(-0.09, -0.03, n) + passoSuave(0.06, 0.12, n)) / 2 - 0.5)
  prontos = { pincel: tabelaDeRuido(4, 14, 8501), planos, onda: tabelaDeRuido(8, 8, 8502), montes: tabelaDeRuido(15, 17, 8505), relevo }
  return prontos
}

/** Um ruído com um ponto a cada quatro texels, lido entre os pontos: sem isso a beira sai em degraus. */
function lerLargo(tabela: Float32Array, X: number, Y: number): number {
  const esquerda = (X >> 2) & M
  const direita = ((X >> 2) + 1) & M
  const cima = ((Y >> 2) & M) << 8
  const baixo = (((Y >> 2) + 1) & M) << 8
  const fx = (X & 3) / 4
  const fy = (Y & 3) / 4
  const a = tabela[cima | esquerda] * (1 - fx) + tabela[cima | direita] * fx
  const b = tabela[baixo | esquerda] * (1 - fx) + tabela[baixo | direita] * fx
  return a * (1 - fy) + b * fy
}

// ---------- o ladrilho em blocos ----------

/** Um bloco sendo pintado: a cor do que já cobre cada texel (de 0 a 255, vezes o quanto cobre), quanto cobre e a sombra. */
interface Bloco {
  readonly tela: Float32Array
  readonly coberto: Float32Array
  readonly sombra: Float32Array
  /** Quanto cada texel é terra de buraco, e não junta. */
  readonly terra: Float32Array
  /** O primeiro texel dele no ladrilho. */
  readonly x0: number
  readonly y0: number
}

/** Uma peça do chão: o meio dela e metade da caixa em que ela cabe, em casas. */
export interface Peca {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  /** Pinta a peça no bloco. (ox, oy) é o primeiro texel do bloco em relação ao meio da peça, em casas. */
  readonly pintar: (bloco: Bloco, ox: number, oy: number) => void
  /** Anota a sombra dela no leito que sobrou descoberto. Vem depois de TODAS as peças pintadas. */
  readonly sombrear?: (bloco: Bloco, ox: number, oy: number) => void
}

const primeiroTexel = (de: number, o: number): number => Math.max(0, Math.ceil((de - o) * POR_CASA))
const ultimoTexel = (ate: number, o: number): number => Math.min(BLOCO - 1, Math.floor((ate - o) * POR_CASA))

/** Puxa o texel para a cor, com a força de 0 a 1. */
function puxar(tela: Float32Array, i: number, r: number, g: number, b: number, k: number): void {
  tela[i] += (r - tela[i]) * k
  tela[i + 1] += (g - tela[i + 1]) * k
  tela[i + 2] += (b - tela[i + 2]) * k
}

/** Do mais fundo ao mais claro, e a cor da sombra em cima. */
interface Terra {
  readonly funda: Rgb
  readonly clara: Rgb
  readonly sombra: Rgb
}

/** O que está embaixo das pedras e aparece na junta: argamassa, terra, areia. */
export interface Leito extends Terra {
  /** O que aparece no buraco da pedra que falta. Sem ela, o mesmo da junta. */
  readonly buraco?: Terra
  /** Quanto o grão dele acende e apaga, e quanto a marca comprida do vento aparece (só na areia). */
  readonly aspero: number
  readonly vento: number
}

/** As três cores de uma terra em fila, para o laço dos texels: a funda, o que falta dela até a clara, e a sombra. */
const coresDaTerra = (t: Terra): Float64Array => Float64Array.from([...t.funda, ...t.clara.map((c, i) => c - t.funda[i]), ...t.sombra])

/** O leito e a sombra em cima dele, só onde a pedra não cobriu: ela tapa nove décimos do chão. */
function porLeito(l: Leito, { tela, coberto, sombra, terra, x0, y0 }: Bloco): void {
  const { pincel, onda, relevo } = ruidos()
  const juntas = coresDaTerra(l)
  const buracos = coresDaTerra(l.buraco ?? l)
  for (let q = 0; q < coberto.length; q += 1) {
    const falta = 1 - coberto[q]
    if (falta < 0.004) continue
    const x = x0 + (q & (BLOCO - 1))
    const y = y0 + (q >> 6)
    const aqui = ((y & M) << 8) | (x & M)
    const k = limitar(0.5 + onda[aqui] * 1.5 + pincel[(((x + y) & M) << 8) | ((x - y) & M)] * 0.5, 0, 1)
    const luz = 1 + relevo[aqui] * l.aspero + (pincel[(((y + 2) & M) << 8) | (x & M)] - pincel[(((y - 2) & M) << 8) | (x & M)]) * l.vento
    const s = sombra[q]
    const t = terra[q]
    for (let c = 0; c < 3; c += 1) {
      const naJunta = (juntas[c] + juntas[c + 3] * k) * luz * (1 - s) + juntas[c + 6] * s
      const noBuraco = t > 0 ? (buracos[c] + buracos[c + 3] * k) * luz * (1 - s) + buracos[c + 6] * s : 0
      tela[q * 3 + c] += falta * (naJunta * (1 - t) + noBuraco * t)
    }
  }
}

export interface ChaoDePedra {
  readonly leito: Leito
  /** As peças, da de baixo para a de cima. Só são montadas quando alguém pede a primeira cor. */
  readonly pecas: () => readonly Peca[]
}

/** Para cada bloco, as peças que chegam nele, na ordem em que foram postas. */
function repartir(pecas: readonly Peca[]): readonly (readonly Peca[])[] {
  const blocos: Peca[][] = Array.from({ length: BLOCOS * BLOCOS }, () => [])
  const porCasa = BLOCOS / CASAS
  for (const p of pecas) {
    const x1 = Math.floor((p.x + p.w) * porCasa)
    const y1 = Math.floor((p.y + p.h) * porCasa)
    for (let y = Math.floor((p.y - p.h) * porCasa); y <= y1; y += 1) {
      for (let x = Math.floor((p.x - p.w) * porCasa); x <= x1; x += 1) blocos[(y & (BLOCOS - 1)) * BLOCOS + (x & (BLOCOS - 1))].push(p)
    }
  }
  return blocos
}

/** Um canal da cor pronto para a tela: inteiro, de 0 a 255. */
const canal = (c: number): number => (c <= 0 ? 0 : c >= 255 ? 255 : (c + 0.5) | 0)

function pintarBloco(leito: Leito, pecas: readonly Peca[], bx: number, by: number): Int32Array {
  const texels = BLOCO * BLOCO
  const bloco: Bloco = { tela: new Float32Array(texels * 3), coberto: new Float32Array(texels), sombra: new Float32Array(texels), terra: new Float32Array(texels), x0: bx * BLOCO, y0: by * BLOCO }
  const meio = (BLOCO / 2) * TEXEL
  // Do meio do bloco pela volta mais curta: a peça do outro lado da emenda entra no lugar certo.
  const de = (bloco0: number, p: number): number => volta(bloco0 * TEXEL + meio - p) - meio + TEXEL / 2
  for (const p of pecas) p.pintar(bloco, de(bloco.x0, p.x), de(bloco.y0, p.y))
  for (const p of pecas) p.sombrear?.(bloco, de(bloco.x0, p.x), de(bloco.y0, p.y))
  porLeito(leito, bloco)
  const { tela } = bloco
  const cores = new Int32Array(texels)
  for (let q = 0; q < texels; q += 1) cores[q] = (canal(tela[q * 3]) << 16) | (canal(tela[q * 3 + 1]) << 8) | canal(tela[q * 3 + 2])
  return cores
}

/** A cor de um ponto do ladrilho, de 0 a 1. */
export type CorDoChao = DefinicaoDeTextura['cor']

export function chaoDePedra(c: ChaoDePedra): CorDoChao {
  let repartidas: readonly (readonly Peca[])[] | null = null
  const blocos = new Map<number, Int32Array>()
  let chaveDoUltimo = -1
  let ultimo = new Int32Array(0)
  const bloco = (chave: number): Int32Array => {
    const pronto = blocos.get(chave)
    if (pronto !== undefined) return pronto
    repartidas ??= repartir(c.pecas())
    const novo = pintarBloco(c.leito, repartidas[chave], chave % BLOCOS, Math.floor(chave / BLOCOS))
    const [maisVelho] = blocos.keys()
    if (blocos.size >= GUARDADOS) blocos.delete(maisVelho)
    blocos.set(chave, novo)
    return novo
  }
  const texel = (x: number, y: number): number => {
    const chave = ((y & (LADO - 1)) >> 6) * BLOCOS + ((x & (LADO - 1)) >> 6)
    if (chave !== chaveDoUltimo) {
      ultimo = bloco(chave)
      chaveDoUltimo = chave
    }
    return ultimo[(y & (BLOCO - 1)) * BLOCO + (x & (BLOCO - 1))]
  }
  return (u, v) => {
    const x = (u - Math.floor(u)) * LADO - 0.5
    const y = (v - Math.floor(v)) * LADO - 0.5
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    const fx = x - ix
    const fy = y - iy
    const a = texel(ix, iy)
    // No ladrilho inteiro cada pedido cai num texel; na metade e na miniatura, entre quatro.
    if (fx < 1e-6 && fy < 1e-6) return a
    const b = texel(ix + 1, iy)
    const d = texel(ix, iy + 1)
    const e = texel(ix + 1, iy + 1)
    const doCanal = (s: number): number => {
      const cima = ((a >> s) & 255) * (1 - fx) + ((b >> s) & 255) * fx
      const baixo = ((d >> s) & 255) * (1 - fx) + ((e >> s) & 255) * fx
      return Math.round(cima * (1 - fy) + baixo * fy) << s
    }
    return doCanal(16) | doCanal(8) | doCanal(0)
  }
}

/** Como estas texturas entram no catálogo (`embutidas.ts`): 8 casas por ladrilho, um cartão por peça, uma forma por versão. */
export function formaDaPeca(grupo: string, nome: string, id: string, forma: string, cor: CorDoChao, vida: VidaDoChao): DefinicaoDeTextura {
  return { id, nome, escala: 64, casas: CASAS, lado: LADO, forma: { grupo, nome: forma }, cor, vida }
}

// ---------- o corte da pedra ----------

/** Um canto do contorno, em casas; o lado que SAI dele recua para abrir a junta e pega tanto de luz (a racha é rasa). */
export type Canto = readonly [x: number, y: number, recuo: number, luz: number]
/** Um lado da pedra: para onde ele olha, a que distância do meio está e quanto pega de luz. */
type Lado = readonly [nx: number, ny: number, longe: number, luz: number]
/** Um dente comido da borda: o meio dele (a partir do meio da pedra) e o raio, em casas. */
export type Mordida = readonly [x: number, y: number, raio: number]

/** Corta o contorno pela reta e fica com o lado de cá; o lado novo leva o recuo e a luz da racha. */
export function cortar(contorno: readonly Canto[], nx: number, ny: number, longe: number, recuo: number, luz = 1): Canto[] {
  const fica: Canto[] = []
  contorno.forEach((a, i) => {
    const b = contorno[(i + 1) % contorno.length]
    const sa = nx * a[0] + ny * a[1] - longe
    const sb = nx * b[0] + ny * b[1] - longe
    if (sa <= 0) fica.push(a)
    if (sa <= 0 === sb <= 0) return
    const t = sa / (sa - sb)
    // Saindo, o canto novo começa o corte; entrando, continua o lado velho.
    const [x, y] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    fica.push(sa <= 0 ? [x, y, recuo, luz] : [x, y, a[2], a[3]])
  })
  return fica
}

/** O meio do contorno, pesado pela área. */
export function meioDe(contorno: readonly Canto[]): { readonly x: number; readonly y: number; readonly area: number } {
  let x = 0
  let y = 0
  let dobro = 0
  const [ox, oy] = contorno[0]
  contorno.forEach((a, i) => {
    const b = contorno[(i + 1) % contorno.length]
    const cruz = (a[0] - ox) * (b[1] - oy) - (b[0] - ox) * (a[1] - oy)
    x += (a[0] + b[0] - 2 * ox) * cruz
    y += (a[1] + b[1] - 2 * oy) * cruz
    dobro += cruz
  })
  return { x: ox + x / (3 * dobro), y: oy + y / (3 * dobro), area: Math.abs(dobro) / 2 }
}

/** Quanto o contorno é cheio: 1 no círculo, 0,79 no quadrado, perto de 0 na lasca. */
export function cheio(contorno: readonly Canto[]): number {
  const volteio = contorno.reduce((s, a, i) => {
    const b = contorno[(i + 1) % contorno.length]
    return s + Math.hypot(b[0] - a[0], b[1] - a[1])
  }, 0)
  return (4 * Math.PI * meioDe(contorno).area) / (volteio * volteio)
}

/** O que muda de uma pedra para outra, fora o contorno. */
export interface Feitio {
  readonly mordidas?: readonly Mordida[]
  readonly cor: Rgb
  /** Quanto a pedra inteira puxa para a cor clara (até 1) ou para a escura (até -1), e quanto ela pende para um lado. */
  readonly tom: number
  readonly pende: Ponto
  /** O rumo das pinceladas e o número que muda o ruído dela. */
  readonly rumo: number
  readonly numero: number
  /** A força do fio de luz e até onde ele vai a partir da quina, em casas. */
  readonly fio: number
  readonly alcance: number
  /** A pedra que afundou: as vizinhas jogam sombra nela (0 = nivelada). */
  readonly funda: number
  /** A pedra que falta (no lugar dela aparece a terra) e o pedaço solto, que só tem a altura dele. */
  readonly estado?: 'falta' | 'solta'
  /** De onde se lê a pincelada. Cacos da mesma laje leem do mesmo ponto: a pintura atravessa a racha. */
  readonly origem?: Ponto
}

export interface Pedra extends Feitio {
  readonly x: number
  readonly y: number
  /** Do meio até o canto mais longe e até o lado mais perto. */
  readonly raio: number
  readonly meia: number
  readonly lados: readonly Lado[]
  /** O canto virado para a luz, a partir do meio: dele sai o fio claro. */
  readonly quina: Ponto
}

/** Do contorno (em casas do ladrilho) à pedra que a pintura lê: cada lado recua e cada quina perde uma lasca. */
export function talhar(contorno: readonly Canto[], lasca: (canto: number) => number, sorte: Sorte, feitio: Feitio): Pedra {
  const { x, y } = meioDe(contorno)
  const cantos = contorno.map(([cx, cy, recuo, luz]): Canto => [cx - x, cy - y, recuo, luz])
  const lados = cantos.map((a, i): Lado => {
    const b = cantos[(i + 1) % cantos.length]
    const comprimento = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const nx = (b[1] - a[1]) / comprimento
    const ny = -(b[0] - a[0]) / comprimento
    return [nx, ny, nx * a[0] + ny * a[1] - a[2], a[3]]
  })
  const quinas = lados.flatMap(([bx, by, bl, bLuz], i): Lado[] => {
    const [ax, ay, al, aLuz] = lados[(i + lados.length - 1) % lados.length]
    const det = ax * by - ay * bx
    const fundo = lasca(i)
    if (Math.abs(det) < 0.2 || fundo <= 0) return []
    const rumo = Math.atan2(ay + by, ax + bx) + entre(sorte, -0.4, 0.4)
    const nx = Math.cos(rumo)
    const ny = Math.sin(rumo)
    return [[nx, ny, (nx * (al * by - bl * ay) + ny * (ax * bl - bx * al)) / det - fundo, Math.min(aLuz, bLuz)]]
  })
  const quina = cantos.reduce((a, b) => (b[0] * LUZ_X + b[1] * LUZ_Y > a[0] * LUZ_X + a[1] * LUZ_Y ? b : a))
  return {
    ...feitio,
    x,
    y,
    raio: Math.max(...cantos.map((c) => Math.hypot(c[0], c[1]))),
    meia: Math.max(0.01, Math.min(...lados.map((l) => l[2]))),
    lados: [...lados, ...quinas],
    quina: [quina[0], quina[1]],
  }
}

/** Sorteia `quantas` pedras longe umas das outras: a marca em par é a que o olho acha de novo a cada 8 casas. */
export function salteadas(pontos: readonly Ponto[], quantas: number, semente: number): ReadonlySet<number> {
  const sorte = sorteador(semente)
  const longeDe = (a: Ponto, b: Ponto): number => Math.hypot(volta(a[0] - b[0]), volta(a[1] - b[1]))
  const escolhidas: number[] = []
  while (escolhidas.length < Math.min(quantas, pontos.length)) {
    let melhor = -1
    let folga = -1
    for (let vez = 0; vez < 14; vez += 1) {
      const i = Math.floor(sorte() * pontos.length)
      const perto = Math.min(CASAS, ...escolhidas.map((e) => longeDe(pontos[i], pontos[e])))
      if (perto <= folga) continue
      folga = perto
      melhor = i
    }
    escolhidas.push(melhor)
  }
  return new Set(escolhidas)
}

// ---------- a pintura da pedra ----------

/** Como são as pedras de um chão. As cores: a pedra puxa para `clara` onde pega luz e para `escura` onde não pega. */
export interface Jeito {
  readonly clara: Rgb
  readonly escura: Rgb
  /** Quanto o canto arredonda e a largura do chanfro, em casas. */
  readonly canto: number
  readonly chanfro: number
  /** O degrau da pedra até o leito: quanto a sombra dela anda, em casas. Maior que a junta, a junta fica escura inteira. */
  readonly altura: number
  /** Quanto a borda serpenteia: `treme` junto com a da vizinha (a junta entorta), `roido` sozinha (a junta alarga). */
  readonly treme: number
  readonly roido: number
  /** Quanto serpenteia o lado que é racha. Sem ele, o mesmo que `treme`. */
  readonly racha?: number
  /** Quanto pesa cada coisa no tampo: a pincelada, os planos de tom e o áspero. */
  readonly pincel: number
  readonly planos: number
  readonly aspero: number
  /** Quanto o meio da pedra é mais claro que as pontas, de tanto pisar. */
  readonly polido?: number
  /** A areia que o vento põe em cima da pedra: até onde a língua mais comprida chega e quanto junta na quina, em casas. */
  readonly areia?: { readonly lingua: number; readonly quina: number; readonly cor: Rgb }
}

/** Força do chanfro virado para a luz e de costas para ela, no máximo de luz e de sombra da pedra. */
const CHANFRO_CLARO = 0.3
const CHANFRO_ESCURO = 0.55
/** O fio de luz: onde ele começa, onde está cheio e onde some, da borda para dentro, em casas. Dá 1 px a 64 por casa. */
const FIO = { de: 0.003, cheio: 0.009, some: 0.026 } as const
/** O escuro encostado na pedra, de qualquer lado dela: até onde vai, em casas, e quanto pesa. */
const FRESTA = { largura: 0.05, forca: 0.5 } as const
const FORCA_DA_SOMBRA = 0.72
/** De quantos em quantos texels a linha pergunta que lados da pedra contam ali. */
const TRECHO = 8
/** Até onde a terra do buraco entra na junta em volta, em casas: cobre a junta entre duas pedras que faltam. */
const BEIRA_DO_BURACO = 0.06
/** O degrau em que o escuro encostado pesa tudo, em casas: a pedra quase rente ao leito mal faz sombra em volta. */
const DEGRAU_CHEIO = 0.06
/** A beira da areia em cima da pedra: a largura em que ela rareia e até onde a poeira ainda aparece, em casas. */
const BEIRA_DA_AREIA = 0.032
const POEIRA = 0.075

export function pintarPedra(p: Pedra, j: Jeito): Peca {
  const { pincel, planos, onda, montes, relevo } = ruidos()
  const n = p.lados.length
  const nx = Float64Array.from(p.lados, (l) => l[0])
  const ny = Float64Array.from(p.lados, (l) => l[1])
  const nl = Float64Array.from(p.lados, (l) => l[2])
  const olha = Float64Array.from(p.lados, (l) => (l[0] * LUZ_X + l[1] * LUZ_Y) * l[3])
  // A pedra miúda tem canto, chanfro e sombra do tamanho dela: com os da grande, vira só borda.
  const porte = limitar(p.meia / 0.17, 0.3, 1)
  const canto = j.canto * porte
  const chanfro = j.chanfro * porte
  const altura = p.estado === 'solta' ? Math.min(j.altura, p.meia * 0.8) : j.altura * (0.5 + 0.5 * porte)
  const macia = altura * 0.25
  /** Quanto cada lado serpenteia: a racha, mais que a junta. */
  const treme = Float64Array.from(p.lados, (l) => (l[3] < 1 ? j.racha ?? j.treme : j.treme))
  const roido = j.roido * porte
  const fresta = FRESTA.largura * (0.4 + 0.6 * porte)
  const encosta = FRESTA.forca * limitar(j.altura / DEGRAU_CHEIO, 0.2, 1)
  const polido = j.polido ?? 0
  const porRaio = 1 / (p.raio * p.raio)
  const areia = j.areia
  const sobeAte = areia === undefined ? 0 : areia.lingua + areia.quina
  const solta = (Math.max(...treme) + roido) / 2
  /** Até onde a peça alcança fora da borda: pintando, só a borda macia; sombreando, até onde a sombra chega. */
  const corpo = (p.estado === 'falta' ? BEIRA_DO_BURACO : MACIO) + solta
  const alcanceDaSombra = Math.max(altura + macia, fresta) + solta
  const beira = Math.max(chanfro, FIO.some, p.funda > 0 ? altura + macia : 0, sobeAte > 0 ? sobeAte + POEIRA : 0) + canto * 0.3 + solta
  /** Mais para dentro que isto um lado não muda nada: nem a borda, nem a quina, nem a sombra. A areia olha a quina de longe. */
  const conta = areia === undefined ? Math.max(beira, altura + macia + solta) + canto : LONGE
  const caixa = p.raio + alcanceDaSombra
  const co = Math.cos(p.rumo) * POR_CASA
  const si = Math.sin(p.rumo) * POR_CASA
  const deX = Math.floor(hash(p.numero, 1, 85) * 256)
  const deY = Math.floor(hash(p.numero, 2, 85) * 256)
  const veioX = p.x - (p.origem?.[0] ?? p.x)
  const veioY = p.y - (p.origem?.[1] ?? p.y)
  const [cr, cg, cb] = p.cor
  const [mr, mg, mb] = [j.clara[0] - cr, j.clara[1] - cg, j.clara[2] - cb]
  const [er, eg, eb] = [j.escura[0] - cr, j.escura[1] - cg, j.escura[2] - cb]
  const [qx, qy] = p.quina
  const mordidas = p.mordidas ?? []
  const mordeX = Float64Array.from(mordidas, (m) => m[0])
  const mordeY = Float64Array.from(mordidas, (m) => m[1])
  const mordeAte = Float64Array.from(mordidas, (m) => m[2])
  /** Os lados e as mordidas que contam no trecho da vez. */
  const lados = new Uint8Array(n)
  const dentes = new Uint8Array(mordidas.length)

  /**
   * As duas passadas são a mesma volta pelos texels: a da sombra só olha onde o leito ficou descoberto. É um laço só, sem
   * função por texel, porque ele roda um milhão de vezes por ladrilho.
   */
  const passar = ({ tela, coberto, sombra, terra, x0: bx0, y0: by0 }: Bloco, ox: number, oy: number, sombreando: boolean): void => {
    const fora = sombreando ? alcanceDaSombra : corpo
    const queremCai = sombreando || p.funda > 0
    const y1 = ultimoTexel(p.raio + fora, oy)
    for (let y = primeiroTexel(-p.raio - fora, oy); y <= y1; y += 1) {
      const dy = oy + y * TEXEL
      // De onde até onde a linha passa pela pedra.
      let de = -caixa
      let ate = caixa
      for (let k = 0; k < n; k += 1) {
        const resta = nl[k] - ny[k] * dy + fora
        if (nx[k] > 1e-6) ate = Math.min(ate, resta / nx[k])
        else if (nx[k] < -1e-6) de = Math.max(de, resta / nx[k])
        else if (resta < 0) ate = -Infinity
      }
      const Y = by0 + y
      const linha = (Y & M) << 8
      const outraLinha = ((Y + 101) & M) << 8
      const linhaDela = ((Y + deY) & M) << 8
      const x1 = ultimoTexel(ate, ox)
      let proximoTrecho = 0
      let quantosLados = 0
      let quantosDentes = 0
      for (let x = primeiroTexel(de, ox); x <= x1; x += 1) {
        const q = y * BLOCO + x
        if (sombreando && coberto[q] > 0.996) continue
        const dx = ox + x * TEXEL
        if (x >= proximoTrecho) {
          // De trecho em trecho, só os lados e as mordidas que contam ali: na beira são um ou dois de oito, no miolo nenhum.
          proximoTrecho = x + TRECHO
          const fim = dx + (TRECHO - 1) * TEXEL
          quantosLados = 0
          for (let k = 0; k < n; k += 1) if (nx[k] * (nx[k] > 0 ? fim : dx) + ny[k] * dy - nl[k] > -conta) lados[quantosLados++] = k
          quantosDentes = 0
          for (let k = 0; k < mordeX.length; k += 1) {
            const alcance = mordeAte[k] + beira
            if (Math.abs(dy - mordeY[k]) < alcance && dx < mordeX[k] + alcance && fim > mordeX[k] - alcance) dentes[quantosDentes++] = k
          }
        }
        const X = bx0 + x
        const grao = relevo[linha | (X & M)]
        let d = -LONGE
        let luzDoLado = 0
        let enterra = 0
        // Quem recebe sombra da vizinha: indo para a luz, o ponto sai da pedra antes de subir o degrau.
        let naSombra = 0
        if (quantosLados + quantosDentes > 0) {
          const ondaX = onda[linha | (X & M)]
          const ondaY = onda[outraLinha | ((X + 37) & M)]
          let s1 = -LONGE
          let s2 = -LONGE
          let o1 = 0
          let o2 = 0
          let cai = -LONGE
          for (let i = 0; i < quantosLados; i += 1) {
            const k = lados[i]
            const s = nx[k] * (dx + ondaX * treme[k]) + ny[k] * (dy + ondaY * treme[k]) - nl[k]
            if (queremCai && s + olha[k] * altura > cai) cai = s + olha[k] * altura
            if (s > s1) {
              s2 = s1
              o2 = o1
              s1 = s
              o1 = olha[k]
            } else if (s > s2) {
              s2 = s
              o2 = olha[k]
            }
          }
          for (let i = 0; i < quantosDentes; i += 1) {
            const k = dentes[i]
            const ex = dx + ondaX * j.treme - mordeX[k]
            const ey = dy + ondaY * j.treme - mordeY[k]
            const longe = Math.sqrt(ex * ex + ey * ey) + 1e-9
            const s = mordeAte[k] - longe
            const o = -(ex * LUZ_X + ey * LUZ_Y) / longe
            if (s + o * altura > cai) cai = s + o * altura
            if (s > s1) {
              s2 = s1
              o2 = o1
              s1 = s
              o1 = o
            } else if (s > s2) {
              s2 = s
              o2 = o
            }
          }
          // Perto da quina, onde dois lados mandam quase igual, a borda recua e a luz é a mistura das duas.
          const roida = onda[linhaDela | ((X + deX) & M)] * roido
          const naQuina = Math.max(0, canto - (s1 - s2))
          d = s1 + (naQuina * naQuina) / (4 * canto) + roida
          const dobra = naQuina / (2 * canto)
          luzDoLado = o1 * (1 - dobra) + o2 * dobra
          if (areia !== undefined) {
            // Ao cubo: quase toda beira só tem um fio de areia, e de vez em quando uma língua sobe na pedra.
            const monte = limitar(0.55 + lerLargo(montes, X, Y) * 1.4 + ondaX * 0.4, 0, 1)
            const sobe = areia.lingua * monte * monte * monte + areia.quina * passoSuave(0.3, 0, s1 - s2) * (0.4 + 0.6 * monte)
            enterra = passoSuave(0.012, 0.06, sobe)
            d += sobe + grao * enterra * BEIRA_DA_AREIA
          }
          if (p.funda > 0) naSombra = passoSuave(-macia, macia, cai) * p.funda
          if (sombreando) {
            const jogada = passoSuave(macia, -macia, cai + roida) * FORCA_DA_SOMBRA
            const encostada = d > fresta ? 0 : (1 - Math.max(0, d) / fresta) * encosta
            sombra[q] = Math.max(sombra[q], Math.max(jogada, encostada) * (1 - enterra))
            continue
          }
        }
        if (p.estado === 'falta') {
          terra[q] = Math.max(terra[q], passoSuave(BEIRA_DO_BURACO, 0.02, d))
          continue
        }
        const firme = MACIO + (BEIRA_DA_AREIA - MACIO) * enterra
        const cobre = d < -firme / 2 ? 1 : 0.5 - d / firme
        if (cobre <= 0) continue

        const tx = dx + veioX
        const ty = dy + veioY
        const a = (tx * co + ty * si + deX) | 0
        const e = (ty * co - tx * si + deY) | 0
        let luz = p.tom + p.pende[0] * tx + p.pende[1] * ty + pincel[((e & M) << 8) | (a & M)] * j.pincel + planos[(((e + 90) & M) << 8) | ((a + 40) & M)] * j.planos + grao * j.aspero
        const dentro = -d
        if (polido > 0) luz += (0.4 - (dx * dx + dy * dy) * porRaio) * polido
        if (dentro < chanfro) {
          const k = (1 - Math.max(0, dentro) / chanfro) ** 2 * (1 - enterra)
          luz += luzDoLado * k * (luzDoLado > 0 ? CHANFRO_CLARO : CHANFRO_ESCURO)
        }
        if (p.funda > 0) luz -= naSombra
        else if (luzDoLado > 0 && dentro < FIO.some && enterra < 1) {
          const daQuina = Math.sqrt((dx - qx) * (dx - qx) + (dy - qy) * (dy - qy)) + onda[linhaDela | ((X + deX) & M)] * 0.25
          luz += p.fio * luzDoLado * (1 - enterra) * passoSuave(FIO.de, FIO.cheio, dentro) * passoSuave(FIO.some, FIO.cheio, dentro) * passoSuave(p.alcance, p.alcance * 0.3, daQuina)
        }
        luz = limitar(luz, -1, 1)
        let r = luz > 0 ? cr + mr * luz : cr - er * luz
        let g = luz > 0 ? cg + mg * luz : cg - eg * luz
        let b = luz > 0 ? cb + mb * luz : cb - eb * luz
        if (areia !== undefined && enterra > 0) {
          const poeira = passoSuave(POEIRA, 0, dentro) ** 2 * 0.6 * enterra
          r += (areia.cor[0] - r) * poeira
          g += (areia.cor[1] - g) * poeira
          b += (areia.cor[2] - b) * poeira
        }
        puxar(tela, q * 3, r, g, b, cobre)
        coberto[q] += (1 - coberto[q]) * cobre
      }
    }
  }
  return { x: p.x, y: p.y, w: caixa, h: caixa, pintar: (bloco, ox, oy) => passar(bloco, ox, oy, false), sombrear: p.estado === 'falta' ? undefined : (bloco, ox, oy) => passar(bloco, ox, oy, true) }
}

// ---------- a trinca ----------

/** Um risco: os pontos, em casas do ladrilho, e a meia largura no começo. Ele morre em ponta no último ponto. */
interface Risco {
  readonly pontos: readonly Ponto[]
  readonly grossura: number
}

/** Quanto a beira acesa da trinca anda para longe da luz, em casas, e quanto ela pesa. */
const BEIRA_DA_TRINCA = { longe: 0.013, forca: 0.45 } as const

/** A trinca de uma pedra, com os galhos: escura no fundo, com a parede de baixo acesa. Só pega em cima de pedra. */
function pintarTrinca(riscos: readonly Risco[], escura: Rgb, clara: Rgb): Peca {
  const pontos = riscos.flatMap((r) => r.pontos)
  const xs = pontos.map((p) => p[0])
  const ys = pontos.map((p) => p[1])
  const folga = Math.max(...riscos.map((r) => r.grossura)) + BEIRA_DA_TRINCA.longe + MACIO
  const x = (Math.min(...xs) + Math.max(...xs)) / 2
  const y = (Math.min(...ys) + Math.max(...ys)) / 2
  const w = (Math.max(...xs) - Math.min(...xs)) / 2 + folga
  const h = (Math.max(...ys) - Math.min(...ys)) / 2 + folga
  const trechos = riscos.flatMap((r) =>
    r.pontos.slice(1).map((b, k) => {
      const a = r.pontos[k]
      const [bx, by] = [b[0] - a[0], b[1] - a[1]]
      return { ax: a[0] - x, ay: a[1] - y, bx, by, l2: bx * bx + by * by, k, partes: r.pontos.length - 1, grossura: r.grossura }
    }),
  )
  /** Quanto a trinca cobre o ponto, de 0 a 1. */
  const cobertura = (px: number, py: number): number => {
    let cobre = 0
    for (const t of trechos) {
      const s = limitar(((px - t.ax) * t.bx + (py - t.ay) * t.by) / t.l2, 0, 1)
      const ex = px - t.ax - t.bx * s
      const ey = py - t.ay - t.by * s
      const largura = t.grossura * Math.sqrt(1 - (t.k + s) / t.partes)
      cobre = Math.max(cobre, 0.5 - (Math.sqrt(ex * ex + ey * ey) - largura) / MACIO)
    }
    return Math.min(1, cobre)
  }
  const pintar = ({ tela, coberto }: Bloco, ox: number, oy: number): void => {
    const y1 = ultimoTexel(h, oy)
    const x1 = ultimoTexel(w, ox)
    for (let ty = primeiroTexel(-h, oy); ty <= y1; ty += 1) {
      for (let tx = primeiroTexel(-w, ox); tx <= x1; tx += 1) {
        const q = ty * BLOCO + tx
        if (coberto[q] < 0.5) continue
        const dx = ox + tx * TEXEL
        const dy = oy + ty * TEXEL
        const acesa = cobertura(dx + LUZ_X * BEIRA_DA_TRINCA.longe, dy + LUZ_Y * BEIRA_DA_TRINCA.longe) * BEIRA_DA_TRINCA.forca
        if (acesa > 0) puxar(tela, q * 3, clara[0], clara[1], clara[2], acesa)
        const funda = cobertura(dx, dy) * 0.9
        if (funda > 0) puxar(tela, q * 3, escura[0], escura[1], escura[2], funda)
      }
    }
  }
  return { x, y, w, h, pintar }
}

/** Até onde a pedra vai no rumo, a partir do meio dela, em casas. */
const ateABorda = (p: Pedra, rx: number, ry: number): number =>
  Math.min(...p.lados.map(([nx, ny, longe]) => (nx * rx + ny * ry > 1e-6 ? longe / (nx * rx + ny * ry) : Infinity)))

/** Um risco que anda quase reto e quebra de vez em quando, sem o vai e vem de raio de história em quadrinhos. */
function riscar(sorte: Sorte, de: Ponto, rumo: number, comprimento: number, passos: number, grossura: number): Risco {
  const pontos: Ponto[] = [de]
  let [x, y] = de
  let lado = sorte() < 0.5 ? 1 : -1
  for (let k = 0; k < passos; k += 1) {
    if (sorte() < 0.6) lado = -lado
    const torto = rumo + lado * entre(sorte, 0.1, 0.6)
    const passo = (comprimento / passos) * entre(sorte, 0.6, 1.4)
    x += Math.cos(torto) * passo
    y += Math.sin(torto) * passo
    pontos.push([x, y])
  }
  return { pontos, grossura }
}

/** Trinca a pedra: entra por um lado e morre lá dentro, a `inteira` do caminho até o outro lado, às vezes com um galho. */
export function trincar(p: Pedra, j: Jeito, sorte: Sorte, inteira: number, grossura = 0.0085): Peca {
  const entrada = sorte() * Math.PI * 2
  const longe = ateABorda(p, Math.cos(entrada), Math.sin(entrada))
  const caminho = longe + ateABorda(p, -Math.cos(entrada), -Math.sin(entrada))
  const rumo = entrada + Math.PI + entre(sorte, -0.4, 0.4)
  const tronco = riscar(sorte, [p.x + Math.cos(entrada) * longe, p.y + Math.sin(entrada) * longe], rumo, caminho * inteira, 6, grossura)
  const galho = sorte() < 0.55 ? [riscar(sorte, tronco.pontos[2 + Math.floor(sorte() * 2)], rumo + entre(sorte, 0.6, 1.1) * (sorte() < 0.5 ? 1 : -1), caminho * inteira * 0.4, 3, grossura * 0.8)] : []
  const cor = (para: Rgb, k: number): Rgb => [p.cor[0] + (para[0] - p.cor[0]) * k, p.cor[1] + (para[1] - p.cor[1]) * k, p.cor[2] + (para[2] - p.cor[2]) * k]
  return pintarTrinca([tronco, ...galho], cor(j.escura, 0.95), cor(j.clara, 0.75))
}

/** Um pedaço solto, de cinco ou seis lados: entulho no buraco, pedrisco na junta. */
export function pedacoSolto(sorte: Sorte, x: number, y: number, raio: number, feitio: Pick<Feitio, 'cor' | 'tom' | 'numero'>): Pedra {
  const pontas = sorte() < 0.5 ? 5 : 6
  const giro = sorte() * Math.PI * 2
  const [esticado, rumo] = [entre(sorte, 0.62, 0.95), sorte() * Math.PI]
  const contorno = Array.from({ length: pontas }, (_, k): Canto => {
    const a = giro + ((k + entre(sorte, -0.28, 0.28)) / pontas) * Math.PI * 2
    const r = raio * entre(sorte, 0.8, 1.1)
    const [cx, cy] = [Math.cos(a) * r, Math.sin(a) * r * esticado]
    return [x + cx * Math.cos(rumo) - cy * Math.sin(rumo), y + cx * Math.sin(rumo) + cy * Math.cos(rumo), 0, 1]
  })
  return talhar(contorno, () => 0, sorte, { ...feitio, pende: [0, 0], rumo, fio: 0.4, alcance: raio * 3, funda: 0, estado: 'solta' })
}
