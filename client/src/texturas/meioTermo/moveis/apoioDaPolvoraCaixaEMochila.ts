/**
 * APOIO DA PÓLVORA, DA CAIXA E DA MOCHILA (22/12/2026, família "Pólvora, caixa e mochila" do item 16 do goal): o que o
 * barril de pólvora, a caixa comprida e a mochila dividem e o catálogo ainda não tinha: o pó solto, a curva macia por
 * onde passam o pavio, a alça e a correia, a costura, a fivela e o couro. O pano jogado mora em `apoioDaLona.ts`.
 *
 * O PÓ é o que mais engana: preto e liso, ele lê como buraco no chão. Por isso ele é um MONTE (a luz sobe de um lado e
 * desce do outro) feito de grão, e a beira dele não é uma linha: os grãos vão rareando até acabar.
 *
 * O COURO é sempre o mesmo caramelo, com a luz do volume por cima. A costura clara vai por um fio traçado (`aoLongo`), e
 * não por uma volta em ângulo: assim o ponto tem o mesmo tamanho na reta e na curva.
 */
import { hash, type Rgb } from '../../ruido'
import type { ContextoDoMovel } from './contexto'
import { cadeia, caixa, capsula, menos, type Forma, type Ponto } from './formas'
import { ruido, type MaterialDaPeca, type OpcoesDaPeca } from './motor'
import type { Lugar, Por } from './apoioDosCaixotes'
import { claridade, liso, luzNaCoisa, noLugar, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import type { Altura } from './apoioDosFardosSacosEVasos'
import { LATAO } from './apoioDasMiudezasDeMesa'

// ---------- as contas ----------

export function preso(t: number, a: number, b: number): number {
  return t < a ? a : t > b ? b : t
}

/** A mesma forma com a beira `k` px mais para fora (ou para dentro, com `k` negativo). */
export function crescida(f: Forma, k: number): Forma {
  return { b: [f.b[0] - k, f.b[1] - k, f.b[2] + k, f.b[3] + k], d: (x, y) => f.d(x, y) - k }
}

function catmull(a: number, b: number, c: number, d: number, t: number): number {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t)
}

/** A curva macia que passa pelos pontos, aberta (o pavio, a alça) ou fechada (a aba). */
export function curva(pontos: readonly Ponto[], passos = 5, fechada = false): Ponto[] {
  const n = pontos.length
  const em = (i: number): Ponto => (fechada ? pontos[(i + n) % n] : pontos[Math.max(0, Math.min(n - 1, i))])
  const saida: Ponto[] = []
  for (let i = 0; i < (fechada ? n : n - 1); i += 1) {
    const [p0, p1, p2, p3] = [em(i - 1), em(i), em(i + 1), em(i + 2)]
    for (let j = 0; j < passos; j += 1) {
      const t = j / passos
      saida.push([catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t)])
    }
  }
  if (!fechada) saida.push(pontos[n - 1])
  return saida
}

/** Onde um ponto está em relação a um fio: quanto se andou por ele, a distância (com lado) e o rumo do fio ali. */
export interface NoFio {
  ao: number
  d: number
  ux: number
  uy: number
}

/** Mede um ponto contra o fio traçado; a resposta é sempre o mesmo objeto, reescrito a cada conta. */
export function aoLongo(pontos: readonly Ponto[], fechado = false): (px: number, py: number) => NoFio {
  const volta = fechado ? [...pontos, pontos[0]] : pontos
  const trechos = volta.slice(1).map(([x, y], i) => {
    const [ax, ay] = volta[i]
    const l = Math.hypot(x - ax, y - ay) || 1e-6
    return { ax, ay, ux: (x - ax) / l, uy: (y - ay) / l, l }
  })
  let andado = 0
  const inicio = trechos.map((t) => (andado += t.l) - t.l)
  const saida: NoFio = { ao: 0, d: 0, ux: 1, uy: 0 }
  return (px, py) => {
    let menor = Infinity
    for (let i = 0; i < trechos.length; i += 1) {
      const t = trechos[i]
      const [wx, wy] = [px - t.ax, py - t.ay]
      const ao = wx * t.ux + wy * t.uy
      const resto = ao - preso(ao, 0, t.l)
      const de = wy * t.ux - wx * t.uy
      const dd = resto * resto + de * de
      if (dd >= menor) continue
      menor = dd
      saida.ao = inicio[i] + ao
      saida.d = de
      saida.ux = t.ux
      saida.uy = t.uy
    }
    return saida
  }
}

// ---------- o pó ----------

/** A pólvora: escura e neutra, mas não preta. Preta e lisa, ela lia como buraco. */
export const POLVORA: Rgb = [0x4c, 0x46, 0x43]
/** O escuro levantado das peças de pólvora: quase neutro, para o pó não virar terra. */
export const ESCURO_DA_POLVORA: Rgb = [0x43, 0x3e, 0x3c]
/** O lado do quadradinho em que cabe um grão e o raio do grão nele (px do protótipo). */
const GRAO = 1.2
const RAIO_DO_GRAO = 0.58
/** Um grão em cada tantos brilha: é o que separa pólvora de sombra. */
const PARTE_QUE_BRILHA = 0.07

export interface Po {
  /** Onde o pó é cheio, no referencial do lugar, e até quantos px para fora ainda há grão solto. */
  readonly forma: Forma
  readonly solto: number
  /** O alto do monte e em quantos px, da beira para dentro, ele chega lá. */
  readonly alto: number
  readonly rampa: number
  readonly sem: number
}

/** Um monte de pó: cheio dentro da forma, em grãos cada vez mais raros para fora dela. */
export function porPo(c: ContextoDoMovel, por: Por, lugar: Lugar, { forma, solto, alto, rampa, sem }: Po, o: OpcoesDaPeca = {}): void {
  const luz = luzNaCoisa(c.giro, lugar.ang)
  const altura: Altura = (x, y) => {
    const t = preso(-forma.d(x, y) / rampa, 0, 1)
    return alto * t * (2 - t) + ruido(x * 0.3 + sem * 1.3, y * 0.3) * 1.5
  }
  const pintar: Risco = (px, py, s, escala) => {
    const d = forma.d(px, py) + ruido(px * 0.45 + sem, py * 0.45) * 1.4
    const [i, j] = [Math.floor(px / GRAO), Math.floor(py / GRAO)]
    const sorte = hash(i, j, sem)
    // O grão é redondo e fica um nada fora do meio do quadradinho dele.
    const [gx, gy] = [(i + 0.35 + 0.3 * hash(i, j, sem + 1)) * GRAO, (j + 0.35 + 0.3 * hash(i, j, sem + 2)) * GRAO]
    const doGrao = Math.hypot(px - gx, py - gy)
    if (d > 0) {
      const resta = 1 - d / solto
      if (sorte > resta * 0.8) {
        s[5] = 0
        return
      }
      s[5] = preso((RAIO_DO_GRAO - doGrao) * escala + 0.5, 0, 1)
      s[3] += 0.1 * sorte
      return
    }
    const h = altura(px, py)
    const clara = claridade(luz, (altura(px + 0.4, py) - h) / 0.4, (altura(px, py + 0.4) - h) / 0.4)
    const cheio = preso((RAIO_DO_GRAO - doGrao) * escala + 0.5, 0, 1)
    s[3] += (clara > 0 ? 2.2 : 0.7) * clara - 0.07 + cheio * (0.1 + (sorte - 0.5) * 0.34 + (sorte < PARTE_QUE_BRILHA ? 0.42 : 0))
  }
  por(crescida(forma, solto), liso(POLVORA), { tabua: 0, bisel: 0, contorno: 0, semente: sem, ...o, textura: noLugar(lugar, pintar) })
}

// ---------- o couro ----------

/** O couro curtido, o da correia (mais escuro e engraxado) e o avesso claro da aba. */
export const COURO: Rgb = [0x92, 0x67, 0x40]
export const COURO_ESCURO: Rgb = [0x66, 0x47, 0x33]
export const AVESSO_DO_COURO: Rgb = [0xb0, 0x8c, 0x62]
/** O escuro levantado da mochila: o fundo do couro, e não o vermelho da nogueira. */
export const ESCURO_DO_COURO: Rgb = [0x4b, 0x3b, 0x31]
/** A linha encerada da costura. */
const LINHA_CLARA: Rgb = [0xd8, 0xbe, 0x90]

/** O grão do couro: a mancha de uso, larga, e o poro miúdo, que só aparece de perto. */
export function graoDoCouro(sem: number): Risco {
  return (px, py, s, escala) => {
    s[3] += ruido(px * 0.1 + sem * 1.9, py * 0.1) * 0.16 + ruido(px * 0.45 + sem, py * 0.45) * 0.08 + (escala < 1.5 ? 0 : ruido(px * 1.6, py * 1.6 + sem) * 0.06)
  }
}

/** O ponto da costura e o vão entre dois (px). */
const PASSO_DA_COSTURA = 1.9
const PONTO_DA_COSTURA = 0.62

/** A costura clara por um fio já medido: os pontos em relevo no sulco que a linha faz no couro. */
export function costurar(s: Float32Array, fio: NoFio, escala: number, cor: Rgb = LINHA_CLARA, forca = 0.85): void {
  const longe = Math.abs(fio.d)
  if (longe > 1.4) return
  s[3] -= 0.12 * traco(longe, 0.75, escala)
  const f = fio.ao / PASSO_DA_COSTURA - Math.floor(fio.ao / PASSO_DA_COSTURA)
  const dentro = preso((PONTO_DA_COSTURA / 2 - Math.abs(f - 0.5)) * PASSO_DA_COSTURA * escala + 0.5, 0, 1)
  // De longe os pontos se juntam num fio só, mais fraco: pontilhado de meio pixel vira chiado.
  const k = escala < 1.5 ? 0.6 : dentro
  tingir(s, cor, forca * k * traco(longe, 0.34, escala))
}

export interface Correia {
  /** Por onde ela passa e a meia largura (px). */
  readonly pontos: readonly Ponto[]
  readonly m: number
  readonly cor?: Rgb
  /** O morro por onde ela passa: a correia pega a luz dele. */
  readonly sobre?: Altura
  readonly sem: number
}

/** O quanto a luz do morro aparece na correia: menos que no couro cheio, porque ela é lisa e engraxada. */
const LUZ_DO_MORRO = 0.7

/** Uma correia de couro: chata, de beira chanfrada, com a linha de pesponto perto de cada beira. */
export function correia(c: ContextoDoMovel, por: Por, lugar: Lugar, { pontos, m, cor = COURO_ESCURO, sobre, sem }: Correia, o: OpcoesDaPeca = {}): void {
  const luz = luzNaCoisa(c.giro, lugar.ang)
  const medir = aoLongo(pontos)
  por(cadeia(pontos, m), liso(cor), {
    tabua: 0,
    bisel: Math.min(0.8, m * 0.5),
    contorno: 0.24,
    semente: sem,
    projeta: { dist: 1, forca: 0.38, suave: 0.6 },
    ...o,
    textura: noLugar(lugar, (px, py, s, escala) => {
      const fio = medir(px, py)
      s[3] += ruido(fio.ao * 0.24 + sem, fio.d * 0.5) * 0.16 + 0.05
      if (sobre !== undefined) {
        const h = sobre(px, py)
        s[3] += LUZ_DO_MORRO * claridade(luz, (sobre(px + 0.4, py) - h) / 0.4, (sobre(px, py + 0.4) - h) / 0.4)
      }
      if (m < 1.3) return
      const f = fio.ao / PASSO_DA_COSTURA - Math.floor(fio.ao / PASSO_DA_COSTURA)
      if (f < PONTO_DA_COSTURA) tingir(s, LINHA_CLARA, 0.34 * traco(Math.abs(fio.d) - m * 0.6, 0.2, escala))
    }),
  })
}

/** A fivela numa correia de meia largura `m`, que corre de pé: a moldura e o pino. */
export function fivelaDeCorreia(por: Por, x: number, y: number, m: number, sem: number, metal: MaterialDaPeca = LATAO): void {
  const moldura = menos(caixa(x - m - 1.2, y - 2, x + m + 1.2, y + 2, 0.9), caixa(x - m + 0.1, y - 0.85, x + m - 0.1, y + 0.85, 0.3))
  por(moldura, metal, { tabua: 0, bisel: 0.7, contorno: 0.26, metal: 0.1, tom: 0.98, semente: sem, projeta: { dist: 1, forca: 0.44, suave: 0.5 } })
  por(capsula(x, y - 1.5, x, y + 1.7, 0.42), metal, { tabua: 0, bisel: 0.35, contorno: 0.2, metal: 0.08, tom: 1.04, semente: sem + 1, projeta: { dist: 0.4, forca: 0.3, suave: 0.4 } })
}
