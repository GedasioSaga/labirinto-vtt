/**
 * O CHÃO VELHO, para a família Pisos gastos (22/12/2026): a laje tomada pelo mato e o assoalho empenado são um fundo com
 * muita peça por cima (pedra, tábua, capim, lasca). Cada textura diz o fundo e as peças; aqui moram os blocos em que o
 * ladrilho é pintado e o fio, que é a peça que as duas usam: a lâmina do capim, a trinca da pedra e a lasca da madeira.
 *
 * O ladrilho é pintado em BLOCOS, quando alguém pede o primeiro ponto de cada um: a miniatura do painel mostra um quarto do
 * lado e paga só por ele. O ladrilho tem 8 casas e é um TORO: a peça que passa da borda entra do outro lado.
 */
import { hash, type Rgb } from '../ruido'
import type { VidaDoChao } from '../meioTermo/chaoNoMundo'
import type { DefinicaoDeTextura } from '../embutidas'

/** Lado do ladrilho em casas e em texels. */
export const CASAS = 8
export const LADO = 1024
export const POR_CASA = LADO / CASAS
/** Um texel, em casas. */
export const TEXEL = 1 / POR_CASA
/** Lado do bloco em texels (potência de 2) e quantos cabem no lado do ladrilho. */
export const BLOCO = 64
const BLOCOS = LADO / BLOCO
/** Quantos blocos ficam guardados: duas fileiras do ladrilho e folga. A pintura anda de linha em linha e não volta. */
const GUARDADOS = 40

/** A luz, de cima à esquerda: para onde ela está, no chão. */
export const LUZ_X = -0.79
export const LUZ_Y = -0.61
/** A borda das peças, em casas: macia o bastante para não serrilhar, firme de perto. */
export const MACIO = TEXEL * 1.7

export const volta = (d: number): number => d - Math.round(d / CASAS) * CASAS
export const limitar = (t: number, a: number, b: number): number => (t < a ? a : t > b ? b : t)

/** Uma peça do chão: o meio dela e metade da caixa em que ela cabe (com a sombra), em casas. */
export interface Peca {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  /** Pinta os texels do bloco. (ox, oy) é o primeiro texel do bloco em relação ao meio da peça, em casas. */
  readonly pintar: (bloco: Bloco, ox: number, oy: number) => void
}

/** Um bloco sendo pintado: a cor de cada texel, de 0 a 255. */
export interface Bloco {
  readonly tela: Float32Array
}

/** O primeiro e o último texel do bloco entre `de` e `ate`, em casas a partir do meio da peça. */
export const primeiroTexel = (de: number, o: number): number => Math.max(0, Math.ceil((de - o) * POR_CASA))
export const ultimoTexel = (ate: number, o: number): number => Math.min(BLOCO - 1, Math.floor((ate - o) * POR_CASA))

/** Puxa o texel `i` para a cor, com a força de 0 a 1. */
export function puxar(tela: Float32Array, i: number, r: number, g: number, b: number, k: number): void {
  tela[i] += (r - tela[i]) * k
  tela[i + 1] += (g - tela[i + 1]) * k
  tela[i + 2] += (b - tela[i + 2]) * k
}

/** A meia largura de um fio ao longo do comprimento, de 0 a 1 em cada um dos passos. */
export type Perfil = Float32Array
const PASSOS = 32
const perfil = (largura: (t: number) => number): Perfil => Float32Array.from({ length: PASSOS + 2 }, (_, i) => largura(Math.min(1, i / PASSOS)))
export const PERFIS = {
  /** A lâmina do capim: bojo perto do pé e ponta fina. */
  lamina: perfil((t) => (t ** 0.45 * (1 - t) ** 0.9) / 0.58),
  /** A lasca e a trinca: larga no pé, morre em ponta. */
  lasca: perfil((t) => (1 - t) ** 0.8),
  /** A farpa: nasce fina, engorda logo e morre em ponta comprida. */
  farpa: perfil((t) => Math.min(1, t / 0.14) * (1 - t) ** 0.8 * 1.12),
  /** O risco: fino nas duas pontas. */
  risco: perfil((t) => (4 * t * (1 - t)) ** 0.6),
} as const

/** Uma lâmina, uma lasca, uma trinca. */
export interface Fio {
  /** O pé, em casas. */
  readonly x: number
  readonly y: number
  readonly rumo: number
  readonly comprimento: number
  readonly meiaLargura: number
  /** Quanto a ponta foge da reta, em comprimentos (o sinal diz para que lado). */
  readonly curva: number
  readonly perfil: Perfil
  readonly pe: Rgb
  readonly ponta: Rgb
  readonly alfa: number
  /** Quanto as duas metades se separam em luz. */
  readonly dobra: number
  /** Quanto a sombra anda para baixo e para a direita, em casas, quanto ela pesa (0 = sem sombra) e para que cor puxa. */
  readonly altura: number
  readonly forca: number
  readonly sombra: Rgb
}

/** Quanto o fio cobre o ponto, de 0 a 1. `t` é ao longo dele, do pé (0) à ponta (1), e `lado` é a distância até o meio. */
function cobertura(f: Fio, t: number, lado: number, macio: number): number {
  const fora = lado < 0 ? -lado : lado
  if (t <= 0 || t >= 1 || fora >= f.meiaLargura + macio / 2) return 0
  const k = t * PASSOS
  const i = k | 0
  const c = 0.5 - (fora - f.meiaLargura * (f.perfil[i] + (f.perfil[i + 1] - f.perfil[i]) * (k - i))) / macio
  return c <= 0 ? 0 : c >= 1 ? 1 : c
}

export function fio(f: Fio): Peca {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  const arco = f.curva * f.comprimento
  const luzDoLado = f.dobra * (-si * LUZ_X + co * LUZ_Y)
  // A faixa em que ele pinta, ao longo e de lado, já com a sombra: a caixa reta em volta de um fio de viés tem o triplo.
  const longeA = -(LUZ_X * co + LUZ_Y * si) * f.altura
  const longeE = -(-LUZ_X * si + LUZ_Y * co) * f.altura
  const macioDaSombra = MACIO + f.altura * 0.8
  const comSombra = f.forca > 0
  const corpo = f.meiaLargura + MACIO / 2
  const caida = comSombra ? f.meiaLargura + macioDaSombra / 2 : 0
  const a0 = comSombra ? Math.min(0, longeA) : 0
  const a1 = f.comprimento + (comSombra ? Math.max(0, longeA) : 0)
  const e0 = Math.min(0, arco) - (comSombra ? Math.max(corpo, caida - longeE) : corpo)
  const e1 = Math.max(0, arco) + (comSombra ? Math.max(corpo, caida + longeE) : corpo)
  const ma = (a0 + a1) / 2
  const me = (e0 + e1) / 2
  const mx = co * ma - si * me
  const my = si * ma + co * me
  const w = (Math.abs(co) * (a1 - a0) + Math.abs(si) * (e1 - e0)) / 2
  const h = (Math.abs(si) * (a1 - a0) + Math.abs(co) * (e1 - e0)) / 2
  const passoA = co * TEXEL
  const passoE = -si * TEXEL
  const { pe, ponta, sombra } = f
  const pintar = ({ tela }: Bloco, ox: number, oy: number): void => {
    const x0 = primeiroTexel(-w, ox)
    const x1 = ultimoTexel(w, ox)
    const y1 = ultimoTexel(h, oy)
    for (let y = primeiroTexel(-h, oy); y <= y1; y += 1) {
      const dy = oy + y * TEXEL + my
      const dx0 = ox + mx
      // `a` e `e` no primeiro texel da linha; daí em diante só somam.
      let de = x0
      let ate = x1
      const aNoZero = dx0 * co + dy * si
      const eNoZero = -dx0 * si + dy * co
      if (passoA > 1e-7 || passoA < -1e-7) {
        const p = (a0 - aNoZero) / passoA
        const q = (a1 - aNoZero) / passoA
        de = Math.max(de, Math.ceil(p < q ? p : q))
        ate = Math.min(ate, Math.floor(p < q ? q : p))
      }
      if (passoE > 1e-7 || passoE < -1e-7) {
        const p = (e0 - eNoZero) / passoE
        const q = (e1 - eNoZero) / passoE
        de = Math.max(de, Math.ceil(p < q ? p : q))
        ate = Math.min(ate, Math.floor(p < q ? q : p))
      }
      for (let x = de; x <= ate; x += 1) {
        const a = aNoZero + x * passoA
        const e = eNoZero + x * passoE
        const t = a / f.comprimento
        const lado = e - arco * t * t
        const cobre = cobertura(f, t, lado, MACIO) * f.alfa
        const i = (y * BLOCO + x) * 3
        if (comSombra && cobre < 0.98) {
          const s = (a - longeA) / f.comprimento
          const cai = cobertura(f, s, e - longeE - arco * s * s, macioDaSombra) * f.forca
          if (cai > 0) puxar(tela, i, sombra[0], sombra[1], sombra[2], cai)
        }
        if (cobre <= 0) continue
        const luz = 1 + luzDoLado * limitar((lado / f.meiaLargura) * 2, -1, 1)
        puxar(tela, i, (pe[0] + (ponta[0] - pe[0]) * t) * luz, (pe[1] + (ponta[1] - pe[1]) * t) * luz, (pe[2] + (ponta[2] - pe[2]) * t) * luz, cobre)
      }
    }
  }
  return { x: f.x + mx, y: f.y + my, w, h, pintar }
}

/** Um lado da placa: para onde ele olha e a que distância do meio está. */
export type Lado = readonly [nx: number, ny: number, longe: number]

/** Uma placa de lados retos: a pedra do piso, a tábua do remendo. */
export interface Placa {
  readonly x: number
  readonly y: number
  /** Do meio até o canto mais longe. */
  readonly raio: number
  readonly lados: readonly Lado[]
}

/**
 * Um texel da placa. `q` é o lugar dele no bloco; (dx, dy), em casas, a partir do meio. `s1` e `s2` são as distâncias até
 * o lado mais perto e até o segundo (negativas do lado de dentro), `k1` e `k2` quem são eles, e `cai` é a distância até a
 * borda da sombra.
 */
export type VerTexel = (tela: Float32Array, q: number, dx: number, dy: number, s1: number, s2: number, k1: number, k2: number, cai: number) => void

/** Daqui para dentro da placa a borda não conta mais, em casas. */
const LONGE = 0.3

/** Passa por todo texel da placa e pelos que estão até `folga` fora dela. `altura` é o quanto a sombra anda, em casas. */
export function porPlaca(p: Placa, folga: number, altura: number, ver: VerTexel): Peca {
  const n = p.lados.length
  const nx = Float64Array.from(p.lados, (l) => l[0])
  const ny = Float64Array.from(p.lados, (l) => l[1])
  const nl = Float64Array.from(p.lados, (l) => l[2])
  const cede = Float64Array.from(p.lados, (l) => (l[0] * LUZ_X + l[1] * LUZ_Y) * altura)
  const caixa = p.raio + folga
  const perto = new Uint8Array(n)
  const pintar = ({ tela }: Bloco, ox: number, oy: number): void => {
    const y1 = ultimoTexel(caixa, oy)
    for (let y = primeiroTexel(-caixa, oy); y <= y1; y += 1) {
      const dy = oy + y * TEXEL
      // De onde até onde a linha passa pela placa: cada lado corta uma ponta.
      let de = -caixa
      let ate = caixa
      for (let k = 0; k < n; k += 1) {
        const resta = nl[k] + folga - ny[k] * dy
        if (nx[k] > 1e-6) ate = Math.min(ate, resta / nx[k])
        else if (nx[k] < -1e-6) de = Math.max(de, resta / nx[k])
        else if (resta < 0) ate = -Infinity
      }
      const x0 = primeiroTexel(de, ox)
      const x1 = ultimoTexel(ate, ox)
      // O lado que nesta linha fica sempre longe não manda em nenhum texel dela: fora da conta.
      let quantos = 0
      for (let k = 0; k < n; k += 1) if (nx[k] * (ox + (nx[k] > 0 ? x1 : x0) * TEXEL) + ny[k] * dy - nl[k] > -LONGE) perto[quantos++] = k
      for (let x = x0; x <= x1; x += 1) {
        const dx = ox + x * TEXEL
        let s1 = -LONGE
        let s2 = -LONGE
        let k1 = 0
        let k2 = 0
        let cai = -LONGE
        for (let j = 0; j < quantos; j += 1) {
          const k = perto[j]
          const s = nx[k] * dx + ny[k] * dy - nl[k]
          if (s + cede[k] > cai) cai = s + cede[k]
          if (s > s1) {
            s2 = s1
            k2 = k1
            s1 = s
            k1 = k
          } else if (s > s2) {
            s2 = s
            k2 = k
          }
        }
        ver(tela, y * BLOCO + x, dx, dy, s1, s2, k1, k2, cai)
      }
    }
  }
  return { x: p.x, y: p.y, w: caixa, h: caixa, pintar }
}

/** Lado da tabela de ruído, em texels (potência de 2). */
export const LADO_DA_TABELA = 256

/**
 * Um ruído pronto, de -0,5 a 0,5, que dá a volta na tabela: `porX` marcas na largura e `porY` na altura. Com poucas de um
 * lado e muitas do outro a marca sai comprida, como pincelada, e cada pedra ou tábua a lê no próprio rumo.
 */
export function tabelaDeRuido(porX: number, porY: number, semente: number): Float32Array {
  const tabela = new Float32Array(LADO_DA_TABELA * LADO_DA_TABELA)
  let peso = 1
  let total = 0
  for (let oitava = 0; oitava < 2; oitava += 1) {
    const nx = porX << oitava
    const ny = porY << oitava
    const s = semente + oitava * 17
    // Os sorteios de cada canto primeiro, uma vez só: a tabela é montada na primeira cor, que sai na página.
    const cantos = Float32Array.from({ length: nx * ny }, (_, i) => hash(i % nx, Math.floor(i / nx), s))
    const colunas = Array.from({ length: LADO_DA_TABELA }, (_, x) => {
      const fx = (x / LADO_DA_TABELA) * nx
      const ix = Math.floor(fx)
      const tx = fx - ix
      return { a: ix, b: (ix + 1) % nx, s: tx * tx * (3 - 2 * tx) }
    })
    for (let y = 0; y < LADO_DA_TABELA; y += 1) {
      const fy = (y / LADO_DA_TABELA) * ny
      const iy = Math.floor(fy)
      const ty = fy - iy
      const sy = ty * ty * (3 - 2 * ty)
      const l0 = iy * nx
      const l1 = ((iy + 1) % ny) * nx
      for (let x = 0; x < LADO_DA_TABELA; x += 1) {
        const c = colunas[x]
        const cima = cantos[l0 + c.a] + (cantos[l0 + c.b] - cantos[l0 + c.a]) * c.s
        const baixo = cantos[l1 + c.a] + (cantos[l1 + c.b] - cantos[l1 + c.a]) * c.s
        tabela[y * LADO_DA_TABELA + x] += (cima + (baixo - cima) * sy - 0.5) * peso
      }
    }
    total += peso
    peso *= 0.5
  }
  return tabela.map((r) => r / total)
}

/** O ruído da tabela no ponto, em texels. */
export const daTabela = (tabela: Float32Array, x: number, y: number): number => tabela[((y | 0) & (LADO_DA_TABELA - 1)) * LADO_DA_TABELA + ((x | 0) & (LADO_DA_TABELA - 1))]

/** O mesmo, macio de través: o risco fino do veio serrilha se cada texel ler a linha mais perto. */
export function daTabelaMacia(tabela: Float32Array, x: number, y: number): number {
  const iy = Math.floor(y)
  const coluna = Math.floor(x) & (LADO_DA_TABELA - 1)
  const a = tabela[(iy & (LADO_DA_TABELA - 1)) * LADO_DA_TABELA + coluna]
  return a + (tabela[((iy + 1) & (LADO_DA_TABELA - 1)) * LADO_DA_TABELA + coluna] - a) * (y - iy)
}

export interface ChaoVelho {
  readonly semente: number
  /** Quanto o grão miúdo clareia e escurece. */
  readonly grao: number
  /** Pinta o fundo do bloco. (x0, y0) é o primeiro texel dele no ladrilho. */
  readonly fundo: (bloco: Bloco, x0: number, y0: number) => void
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

/** Uma tela só para todos os blocos: o fundo pinta por cima dela inteira, e um ladrilho são 256 blocos. */
const bloco: Bloco = { tela: new Float32Array(BLOCO * BLOCO * 3) }

function pintarBloco(c: ChaoVelho, graos: Float32Array, pecas: readonly Peca[], bx: number, by: number): Int32Array {
  const { tela } = bloco
  c.fundo(bloco, bx * BLOCO, by * BLOCO)
  const meio = (BLOCO / 2) * TEXEL
  for (const p of pecas) {
    // Do meio do bloco pela volta mais curta: a peça do outro lado da emenda entra no lugar certo.
    p.pintar(bloco, volta(bx * BLOCO * TEXEL + meio - p.x) - meio + TEXEL / 2, volta(by * BLOCO * TEXEL + meio - p.y) - meio + TEXEL / 2)
  }
  const pronto = new Int32Array(BLOCO * BLOCO)
  for (let i = 0; i < pronto.length; i += 1) {
    const grao = 1 + graos[((by & 3) * BLOCO + (i >> 6)) * LADO_DA_TABELA + (bx & 3) * BLOCO + (i & (BLOCO - 1))] * c.grao
    pronto[i] = (canal(tela[i * 3] * grao) << 16) | (canal(tela[i * 3 + 1] * grao) << 8) | canal(tela[i * 3 + 2] * grao)
  }
  return pronto
}

/** A cor de um ponto do ladrilho, de 0 a 1. */
export type CorDoChao = DefinicaoDeTextura['cor']

export function chaoVelho(c: ChaoVelho): CorDoChao {
  let repartidas: readonly (readonly Peca[])[] | null = null
  let graos = new Float32Array(0)
  const blocos = new Map<number, Int32Array>()
  let chaveDoUltimo = -1
  let ultimo = new Int32Array(0)
  const blocoPronto = (chave: number): Int32Array => {
    const pronto = blocos.get(chave)
    if (pronto !== undefined) return pronto
    if (repartidas === null) {
      repartidas = repartir(c.pecas())
      graos = Float32Array.from({ length: LADO_DA_TABELA * LADO_DA_TABELA }, (_, i) => hash(i, 0, c.semente + 5) - 0.5)
    }
    const novo = pintarBloco(c, graos, repartidas[chave], chave % BLOCOS, Math.floor(chave / BLOCOS))
    if (blocos.size >= GUARDADOS) {
      for (const velho of blocos.keys()) {
        blocos.delete(velho)
        break
      }
    }
    blocos.set(chave, novo)
    return novo
  }
  const texel = (x: number, y: number): number => {
    const chave = ((y & (LADO - 1)) >> 6) * BLOCOS + ((x & (LADO - 1)) >> 6)
    if (chave !== chaveDoUltimo) {
      ultimo = blocoPronto(chave)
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
    let cor = 0
    for (const s of [16, 8, 0]) {
      const cima = ((a >> s) & 255) * (1 - fx) + ((b >> s) & 255) * fx
      const baixo = ((d >> s) & 255) * (1 - fx) + ((e >> s) & 255) * fx
      cor |= Math.round(cima * (1 - fy) + baixo * fy) << s
    }
    return cor
  }
}

/** Como estas texturas entram no catálogo (`embutidas.ts`): 8 casas por ladrilho, um cartão por peça, uma forma por versão. */
export function formaDaPeca(grupo: string, nome: string, id: string, forma: string, cor: CorDoChao, vida: VidaDoChao): DefinicaoDeTextura {
  return { id, nome, escala: 64, casas: CASAS, lado: LADO, forma: { grupo, nome: forma }, cor, vida }
}
