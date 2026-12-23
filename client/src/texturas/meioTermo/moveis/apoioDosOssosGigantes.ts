/**
 * APOIO DOS OSSOS GIGANTES (22/12/2026, família "Crânios e ossos gigantes" do item 16 do goal): o que a caveira gigante, o
 * crânio de fera e o osso gigante avulso dividem.
 *
 * Um osso deste tamanho é ESCULPIDO, não riscado: a peça é um relevo (a altura em cada ponto do chão), e dele saem a
 * silhueta, a luz, a sombra que uma parte faz na outra e o escuro dos vincos. A arcada da testa escurece a órbita sozinha,
 * em qualquer giro. Riscada com formas coladas, a caveira lia como máscara de papel.
 *
 * A luz do relevo passa por uma ESCADA de cinco tons de osso com a passagem firme: planos de tinta que acompanham a forma, e
 * não o degradê de uma bola de plástico. Na pedra, os planos são cortados a cinzel (`planos`): cada um tem um tom só.
 *
 * O relevo é medido numa malha, uma linha por vez, e só quando a pintura chega nela: a montagem da cena não trava a tela.
 */
import { hash, limitar01, misturar, rgb, type Rgb } from '../../ruido'
import { poligono, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Sombra, type Textura } from './motor'
import { materialDaPeca, type ContextoDoMovel } from './contexto'
import { distanciaAoTraco, liso, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import { tonsDaRuina } from './apoioDaRuinaDePedra'

// ---------- as cores ----------

/** Do fundo ao realce: cinco tons, e a luz para em cada um. */
export type Escada = readonly [Rgb, Rgb, Rgb, Rgb, Rgb]

const OSSO: Escada = [rgb('#6f6450'), rgb('#8d8066'), rgb('#bfb291'), rgb('#e2d8bd'), rgb('#eee6d1')]
/** O chifre: o miolo pardo com a crista gasta. */
const CHIFRE: Escada = [rgb('#43362b'), rgb('#5c4a3a'), rgb('#755e48'), rgb('#947a5d'), rgb('#b0987a')]
/** O dente, mais liso e mais claro que o osso, amarelado na raiz. */
const DENTE: Escada = [rgb('#7b6a4c'), rgb('#a3906b'), rgb('#cfc09a'), rgb('#eae0c4'), rgb('#f0ead8')]
/** A terra revirada que cobre o que está meio enterrado. */
const TERRA: Escada = [rgb('#5d4b36'), rgb('#725d43'), rgb('#887051'), rgb('#99805d'), rgb('#a88f6b')]
/** O escuro de dentro: a órbita, o nariz, o tutano. */
export const VAO: Rgb = rgb('#3a3431')
/** O escuro levantado destas peças: o pardo do osso na sombra, e não o avermelhado da nogueira. */
export const PISO_DO_OSSO_GRANDE: Rgb = [0x4a, 0x42, 0x3a]
/** A terra e o tempo que mancham o osso. */
export const MANCHA_DO_OSSO: Rgb = rgb('#a48a62')

const TOM_DO_OSSO: Rgb = materialDaPeca('osso').rgb
/** O canal mais claro de um tom: acima disto o realce do mármore vira branco estourado. */
const CANAL_MAXIMO = 238

/** A escada levada para outro material na mesma proporção em que ele difere do osso. */
function puxar(escada: Escada, m: MaterialDaPeca): Escada {
  const tom = (cor: Rgb): Rgb => {
    const v = [0, 1, 2].map((i) => (cor[i] * m.rgb[i]) / TOM_DO_OSSO[i])
    const k = Math.min(1, CANAL_MAXIMO / Math.max(...v))
    return [v[0] * k, v[1] * k, v[2] * k]
  }
  return [tom(escada[0]), tom(escada[1]), tom(escada[2]), tom(escada[3]), tom(escada[4])]
}

export const escadaDoOsso = (m: MaterialDaPeca): Escada => puxar(OSSO, m)
export const escadaDoDente = (m: MaterialDaPeca): Escada => puxar(DENTE, m)

/** O chifre só é pardo no osso de verdade; na caveira talhada ele é da mesma pedra, um tom abaixo. */
export function escadaDoChifre(m: MaterialDaPeca): Escada {
  const deOsso = m.rgb.every((v, i) => Math.abs(v - TOM_DO_OSSO[i]) < 2)
  if (deOsso) return CHIFRE
  const e = escadaDoOsso(m)
  const baixo = (cor: Rgb): Rgb => [cor[0] * 0.8, cor[1] * 0.8, cor[2] * 0.8]
  return [baixo(e[0]), baixo(e[1]), baixo(e[2]), baixo(e[3]), baixo(e[4])]
}

/** A pedra da família das ruínas (sombra, meio e luz), com um fundo e um realce a mais. */
export function escadaDaPedra(m: MaterialDaPeca): Escada {
  const [sombra, meio, luz] = tonsDaRuina(m)
  const k = Math.min(1.13, CANAL_MAXIMO / Math.max(...luz))
  return [[sombra[0] * 0.76, sombra[1] * 0.76, sombra[2] * 0.76], sombra, meio, luz, [luz[0] * k, luz[1] * k, luz[2] * k]]
}

/** Quanto a inclinação olha para a luz, comparada com o tampo de nível (0), em cada passagem de tom. */
const PASSAGENS = [-0.8, -0.42, -0.13, 0.19] as const
/** Meia largura da passagem: firme, mas sem serrilhar. */
const MEIA_PASSAGEM = 0.03

/** Leva a cor da textura ao tom da escada que a luz `t` pede. */
function porNaEscada(s: Float32Array, escada: Escada, t: number): void {
  let i = 0
  while (i < 4 && t > PASSAGENS[i] + MEIA_PASSAGEM) i += 1
  const cor = escada[i]
  if (i === 4 || t <= PASSAGENS[i] - MEIA_PASSAGEM) {
    s[0] = cor[0]
    s[1] = cor[1]
    s[2] = cor[2]
    return
  }
  const k = (t - PASSAGENS[i] + MEIA_PASSAGEM) / (2 * MEIA_PASSAGEM)
  const acima = escada[i + 1]
  for (let q = 0; q < 3; q += 1) s[q] = cor[q] + (acima[q] - cor[q]) * k
}

// ---------- o relevo ----------

/** A altura (px) em cada ponto do chão; negativa fora da coisa. */
export type Relevo = (x: number, y: number) => number

const FORA = -60

/** O maior dos dois, com o encontro arredondado: perto dele (`macio` px de diferença) uma parte vira a outra numa curva. */
export function emendar(a: number, b: number, macio: number): number {
  const h = macio - (a > b ? a - b : b - a)
  return (a > b ? a : b) + (h > 0 ? (h * h) / (4 * macio) : 0)
}

/** Um calombo de base elíptica, a (dx, dy) do meio dele. `cheio` de 0 (redondo) a 1 (tampo largo e beira a pique). */
export function calombo(dx: number, dy: number, rx: number, ry: number, alto: number, cheio = 0): number {
  const u = dx / rx
  const v = dy / ry
  const q = u * u + v * v
  return alto * (1 - q * (1 + cheio * (q - 1)))
}

export function calomboGirado(cx: number, cy: number, rx: number, ry: number, alto: number, giro: number, cheio = 0): Relevo {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return (x, y) => {
    const dx = x - cx
    const dy = y - cy
    return calombo(dx * co + dy * si, dy * co - dx * si, rx, ry, alto, cheio)
  }
}

/** Um ponto do caminho de uma crista ou de um cano: o lugar, a meia largura e a altura (px). */
export type No = readonly [x: number, y: number, raio: number, alto: number]

/** Os mesmos nós ligados por uma curva (Catmull-Rom), com `passos` trechos entre um e outro. */
export function alisar(nos: readonly No[], passos: number): No[] {
  const saida: No[] = []
  for (let i = 0; i < nos.length - 1; i += 1) {
    const [a, b, c, d] = [nos[Math.max(0, i - 1)], nos[i], nos[i + 1], nos[Math.min(nos.length - 1, i + 2)]]
    for (let k = 0; k < passos; k += 1) {
      const t = k / passos
      const em = (q: 0 | 1 | 2 | 3): number =>
        0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)
      saida.push([em(0), em(1), em(2), em(3)])
    }
  }
  saida.push(nos[nos.length - 1])
  return saida
}

/** Os trechos de um caminho em linha, para a conta por ponto não andar por listas: 9 números cada um. */
const POR_TRECHO = 9
function trechosDe(nos: readonly No[]): Float64Array {
  const t = new Float64Array((nos.length - 1) * POR_TRECHO)
  for (let i = 0, o = 0; i < nos.length - 1; i += 1, o += POR_TRECHO) {
    const [a, b] = [nos[i], nos[i + 1]]
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    t.set([a[0], a[1], dx, dy, 1 / (dx * dx + dy * dy || 1e-9), a[2], b[2] - a[2], a[3], b[3] - a[3]], o)
  }
  return t
}

function caixaDosNos(nos: readonly No[], folga: number): Caixa {
  return [Math.min(...nos.map((n) => n[0] - n[2])) - folga, Math.min(...nos.map((n) => n[1] - n[2])) - folga, Math.max(...nos.map((n) => n[0] + n[2])) + folga, Math.max(...nos.map((n) => n[1] + n[2])) + folga]
}

/** Uma crista em cima do corpo: o fio na altura do nó, que cai `queda` raios na meia largura e depressa depois dela. */
export function crista(nos: readonly No[], queda = 0.5): Relevo {
  const t = trechosDe(nos)
  const [x0, y0, x1, y1] = caixaDosNos(nos, 12)
  return (x, y) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return FORA
    let maior = FORA
    for (let o = 0; o < t.length; o += POR_TRECHO) {
      const px = x - t[o]
      const py = y - t[o + 1]
      let h = (px * t[o + 2] + py * t[o + 3]) * t[o + 4]
      h = h < 0 ? 0 : h > 1 ? 1 : h
      const ex = px - t[o + 2] * h
      const ey = py - t[o + 3] * h
      const r = t[o + 5] + t[o + 6] * h
      const q = (ex * ex + ey * ey) / (r * r)
      if (q > 7) continue
      const z = t[o + 7] + t[o + 8] * h - queda * r * q * (1 + 0.6 * q)
      if (z > maior) maior = z
    }
    return maior
  }
}

/** Os anéis de um chifre: de quantos em quantos px e quanto cada um passa do anterior, em fração do raio. */
export interface Aneis {
  readonly passo: number
  readonly degrau: number
}

/** Um cano deitado no chão: a silhueta é a meia largura de cada nó, e o `alto` do nó é o que a crista sobe a mais que o redondo. */
export function cano(nos: readonly No[], cheio = 0.9, aneis?: Aneis): Relevo {
  const t = trechosDe(nos)
  const [x0, y0, x1, y1] = caixaDosNos(nos, 9)
  const comprido = new Float64Array(nos.length)
  for (let i = 1; i < nos.length; i += 1) comprido[i] = comprido[i - 1] + Math.hypot(nos[i][0] - nos[i - 1][0], nos[i][1] - nos[i - 1][1])
  return (x, y) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return FORA
    let maior = FORA
    for (let o = 0, i = 0; o < t.length; o += POR_TRECHO, i += 1) {
      const px = x - t[o]
      const py = y - t[o + 1]
      let h = (px * t[o + 2] + py * t[o + 3]) * t[o + 4]
      h = h < 0 ? 0 : h > 1 ? 1 : h
      const ex = px - t[o + 2] * h
      const ey = py - t[o + 3] * h
      let r = t[o + 5] + t[o + 6] * h
      const d2 = ex * ex + ey * ey
      if (d2 > (r + 9) * (r + 9)) continue
      if (aneis !== undefined) {
        // Cada anel sobe devagar para a ponta e cai de uma vez no seguinte: é a queda que faz o risco escuro.
        const f = (comprido[i] + (comprido[i + 1] - comprido[i]) * h) / aneis.passo
        const v = f - Math.floor(f)
        r *= 1 + aneis.degrau * (v < 0.78 ? v / 0.78 : (1 - v) / 0.22)
      }
      const z = (cheio * r + t[o + 7] + t[o + 8] * h) * (1 - d2 / (r * r))
      if (z > maior) maior = z
    }
    return maior
  }
}

// ---------- o vão ----------

/** Um buraco no osso: a boca dele, a largura da parede que se vê (px), a fundura (px) e a cor de dentro. */
export interface Vao {
  readonly forma: Forma
  readonly parede: number
  readonly fundo: number
  readonly cor?: Rgb
}

/** O chão do vão nunca chega ao chão do mapa, nem onde o corpo em volta já tinha acabado: senão a peça furava. */
const CHAO_DO_VAO = 1.4

/** A altura no ponto com os vãos abertos nela. */
export function cavar(z: number, x: number, y: number, vaos: readonly Vao[]): number {
  let a = z
  for (const v of vaos) {
    const b = v.forma.b
    if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue
    const d = v.forma.d(x, y)
    if (d >= 0) continue
    const k = d <= -v.parede ? 1 : -d / v.parede
    a = Math.max(CHAO_DO_VAO, a - v.fundo * k * (2 - k))
  }
  return a
}

/** A boca quase quadrada de uma órbita: entre a elipse (`quadra` = 0) e o retângulo (1). */
export function boca(cx: number, cy: number, rx: number, ry: number, giro: number, quadra = 0.5): Forma {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  const [mx, my] = [Math.abs(rx * co) + Math.abs(ry * si) + 1, Math.abs(rx * si) + Math.abs(ry * co) + 1]
  const menor = Math.min(rx, ry)
  return {
    b: [cx - mx * 1.1, cy - my * 1.1, cx + mx * 1.1, cy + my * 1.1],
    d(x, y) {
      const dx = x - cx
      const dy = y - cy
      const u = (dx * co + dy * si) / rx
      const v = (dy * co - dx * si) / ry
      // Longe dos cantos a conta quase quadrada volta a cair; a caixa em volta segura a distância.
      return Math.max(Math.sqrt(Math.max(0, u * u + v * v - quadra * u * u * v * v)) - 1, Math.max(Math.abs(u), Math.abs(v)) - 1) * menor
    },
  }
}

// ---------- o pouso ----------

/** Onde o desenho cai na cena: o meio (px), o giro (radianos) e o tamanho em cada lado. */
export interface Pouso {
  readonly x: number
  readonly y: number
  readonly ang: number
  readonly kx: number
  readonly ky: number
}

export interface Pousado {
  readonly ponto: (p: Ponto) => Ponto
  readonly pontos: (ps: readonly Ponto[]) => Ponto[]
  readonly relevo: (f: Relevo) => Relevo
  readonly forma: (f: Forma) => Forma
  readonly caixa: (b: Caixa) => Caixa
  /** Um rumo do desenho (radianos) na cena. */
  readonly rumo: (a: number) => number
  readonly k: number
}

/** Leva um desenho feito em volta da origem para o lugar dele. */
export function pousar({ x: x0, y: y0, ang, kx, ky }: Pouso): Pousado {
  const co = Math.cos(ang)
  const si = Math.sin(ang)
  const k = Math.min(kx, ky)
  const ponto = ([u, v]: Ponto): Ponto => [x0 + u * kx * co - v * ky * si, y0 + u * kx * si + v * ky * co]
  const caixa = (b: Caixa): Caixa => {
    const cantos = ([[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]] as const).map(ponto)
    return [Math.min(...cantos.map((p) => p[0])), Math.min(...cantos.map((p) => p[1])), Math.max(...cantos.map((p) => p[0])), Math.max(...cantos.map((p) => p[1]))]
  }
  const noDesenho = (f: Relevo, vezes: number): Relevo => (x, y) => {
    const dx = x - x0
    const dy = y - y0
    return vezes * f((dx * co + dy * si) / kx, (dy * co - dx * si) / ky)
  }
  return {
    k,
    ponto,
    pontos: (ps) => ps.map(ponto),
    relevo: (f) => noDesenho(f, k),
    forma: (f) => ({ b: caixa(f.b), d: noDesenho(f.d, k) }),
    caixa,
    rumo: (a) => ang + Math.atan2(Math.sin(a) * ky, Math.cos(a) * kx),
  }
}

// ---------- a escultura ----------

/** De quantos em quantos px o relevo é medido: a passagem de tom sai lisa mesmo assim, porque a luz é interpolada. */
const MALHA = 0.9
/** A sobra da malha em volta da caixa, para a beira macia da sombra no chão (px). */
const SOBRA = 5
/** A luz dos móveis (`motor.ts`): a altura dela. */
const LZ = 0.62
/** Os vizinhos que dizem se o ponto está num vinco ou numa quina: a volta de perto e a de longe (px) e o peso de cada uma. */
const [VOLTA_DE_PERTO, PESO_DE_PERTO] = [3.2, 0.1]
const [VOLTA_DE_LONGE, PESO_DE_LONGE] = [8.8, 0.042]
const VINCO_MAXIMO = 5
const QUINA_MAXIMA = 2
/** Onde se olha, no caminho da luz, se há algo mais alto na frente (px), e quanto o raio sobe por px andado. */
const PASSOS_DA_SOMBRA = [1.6, 3.2, 5, 7.2, 10, 13.5, 18] as const
const SUBIDA_DO_RAIO = 1.05
/** A moldura de "fora" em volta das alturas (nós): o passo mais longo cabe nela, e a conta não pergunta se saiu da malha. */
const MOLDURA = Math.ceil(PASSOS_DA_SOMBRA[PASSOS_DA_SOMBRA.length - 1] / MALHA) + 1

export interface Escultura {
  readonly forma: Forma
  /** A mesma silhueta lida no nó mais perto: para a sombra no chão, que é macia, basta, e custa um terço. */
  readonly vulto: Forma
  /** A altura (px) e a luz (0 = o tampo de nível) no ponto lido por último. */
  a: number
  t: number
  readonly ler: (x: number, y: number) => void
}

export interface ComoEsculpir {
  /** Quanto a sombra de uma parte escurece a outra. */
  readonly sombra?: number
  /** Quanto o vinco escurece e a quina clareia (1 = o normal). */
  readonly vinco?: number
  /** Até que altura o pé escurece, junto do chão (px). */
  readonly pe?: number
  /** Um corte reto na silhueta (a emenda, a parede). */
  readonly corte?: Forma
}

/** Os oito vizinhos a `r` px, em passos do vetor de alturas de linha `largo`. */
function voltaDe(r: number, largo: number): Int32Array {
  const p = Math.round(r / MALHA)
  const q = Math.round((r * 0.7) / MALHA)
  return Int32Array.of(p, -p, p * largo, -p * largo, q * largo + q, q * largo - q, -q * largo + q, -q * largo - q)
}

/** O quanto o ponto está mais fundo (negativo) ou mais alto que os vizinhos, até onde isso ainda conta. */
const contido = (v: number): number => (v < -VINCO_MAXIMO ? -VINCO_MAXIMO : v > QUINA_MAXIMA ? QUINA_MAXIMA : v)

/** Mede o relevo e guarda, em cada nó, a luz que chega nele e a distância até a silhueta. */
export function esculpir(relevo: Relevo, caixa: Caixa, luz: Ponto, o: ComoEsculpir = {}): Escultura {
  const { sombra = 0.46, vinco = 1, pe = 5, corte } = o
  const x0 = caixa[0] - SOBRA
  const y0 = caixa[1] - SOBRA
  const W = Math.ceil((caixa[2] + SOBRA - x0) / MALHA) + 1
  const H = Math.ceil((caixa[3] + SOBRA - y0) / MALHA) + 1
  const largo = W + 2 * MOLDURA
  const altura = new Float32Array(largo * (H + 2 * MOLDURA)).fill(FORA)
  const tom = new Float32Array(W * H)
  const longe = new Float32Array(W * H)
  const [lx, ly] = luz
  const l = Math.hypot(lx, ly) || 1
  const passos = Int32Array.from(PASSOS_DA_SOMBRA, (s) => Math.round((ly / l) * (s / MALHA)) * largo + Math.round((lx / l) * (s / MALHA)))
  const sobe = Float64Array.from(PASSOS_DA_SOMBRA, (s) => s * SUBIDA_DO_RAIO)
  const firme = Float64Array.from(PASSOS_DA_SOMBRA, (s) => 1 / (0.7 + 0.16 * s))
  const dePerto = voltaDe(VOLTA_DE_PERTO, largo)
  const deLonge = voltaDe(VOLTA_DE_LONGE, largo)

  const medir = (j: number): void => {
    const y = y0 + j * MALHA
    for (let i = 0, m = (j + MOLDURA) * largo + MOLDURA; i < W; i += 1, m += 1) altura[m] = relevo(x0 + i * MALHA, y)
  }
  const iluminar = (j: number): void => {
    for (let i = 0, n = j * W, m = (j + MOLDURA) * largo + MOLDURA; i < W; i += 1, n += 1, m += 1) {
      const a = altura[m]
      const gx = (altura[m + 1] - altura[m - 1]) / (2 * MALHA)
      const gy = (altura[m + largo] - altura[m - largo]) / (2 * MALHA)
      const g2 = gx * gx + gy * gy
      const g = Math.sqrt(g2)
      longe[n] = -a / (g < 0.25 ? 0.25 : g > 2.5 ? 2.5 : g)
      if (a < -3) continue
      let perto = 0
      let ali = 0
      for (let k = 0; k < 8; k += 1) {
        const p = altura[m + dePerto[k]]
        const q = altura[m + deLonge[k]]
        perto += p > 0 ? p : a
        ali += q > 0 ? q : a
      }
      let tapa = 0
      for (let k = 0; k < passos.length; k += 1) {
        const v = (altura[m + passos[k]] - a - sobe[k]) * firme[k]
        if (v > tapa) tapa = v
      }
      tom[n] =
        (LZ - gx * lx - gy * ly) / Math.sqrt(g2 + 1) -
        LZ +
        vinco * (PESO_DE_PERTO * contido(a - perto / 8) + PESO_DE_LONGE * contido(a - ali / 8)) -
        sombra * (tapa > 1 ? 1 : tapa) -
        (pe > 0 && a < pe ? 0.34 * (1 - (a < 0 ? 0 : a) / pe) : 0)
    }
  }
  let medidas = 0
  let acesas = 0
  /** Deixa prontas as linhas de cima até `j`: a pintura desce, e a malha desce com ela. */
  const prontas = (j: number): void => {
    for (; acesas <= j; acesas += 1) {
      for (const fim = Math.min(H, acesas + MOLDURA + 1); medidas < fim; medidas += 1) medir(medidas)
      iluminar(acesas)
    }
  }
  const b: Caixa = corte === undefined ? caixa : [Math.max(caixa[0], corte.b[0]), Math.max(caixa[1], corte.b[1]), Math.min(caixa[2], corte.b[2]), Math.min(caixa[3], corte.b[3])]
  const e: Escultura = {
    a: 0,
    t: 0,
    ler(x, y) {
      const u = (x - x0) / MALHA
      const v = (y - y0) / MALHA
      if (u < 0 || v < 0 || u >= W - 1 || v >= H - 1) {
        e.a = FORA
        e.t = 0
        return
      }
      const i = Math.floor(u)
      const j = Math.floor(v)
      if (j + 1 >= acesas) prontas(j + 1)
      const n = j * W + i
      const m = (j + MOLDURA) * largo + MOLDURA + i
      const fu = u - i
      const fv = v - j
      const [p, q, r, s] = [(1 - fu) * (1 - fv), fu * (1 - fv), (1 - fu) * fv, fu * fv]
      e.a = altura[m] * p + altura[m + 1] * q + altura[m + largo] * r + altura[m + largo + 1] * s
      e.t = tom[n] * p + tom[n + 1] * q + tom[n + W] * r + tom[n + W + 1] * s
    },
    vulto: {
      b,
      d(x, y) {
        const i = Math.floor((x - x0) / MALHA + 0.5)
        const j = Math.floor((y - y0) / MALHA + 0.5)
        if (i < 0 || j < 0 || i >= W || j >= H) return SOBRA + 1
        if (j >= acesas) prontas(j)
        return corte === undefined ? longe[j * W + i] : Math.max(longe[j * W + i], corte.d(x, y))
      },
    },
    forma: {
      b,
      d(x, y) {
        const u = (x - x0) / MALHA
        const v = (y - y0) / MALHA
        if (u < 0 || v < 0 || u >= W - 1 || v >= H - 1) return SOBRA + 1
        const i = Math.floor(u)
        const j = Math.floor(v)
        if (j + 1 >= acesas) prontas(j + 1)
        const n = j * W + i
        const fu = u - i
        const fv = v - j
        const d = (longe[n] * (1 - fu) + longe[n + 1] * fu) * (1 - fv) + (longe[n + W] * (1 - fu) + longe[n + W + 1] * fu) * fv
        return corte === undefined ? d : Math.max(d, corte.d(x, y))
      },
    },
  }
  return e
}

// ---------- a sombra no chão ----------

/** De quantos em quantos px a sombra arrastada é medida: ela é macia, e uma malha grossa dá a mesma mancha. */
const MALHA_DA_SOMBRA = 2
const PASSO_DO_ARRASTO = 3
const BORRAO_DA_SOMBRA = 2.4

/**
 * A sombra de uma coisa de `alto` px, já arrastada do pé até onde o topo cai. O motor faz a mesma conta em cada pixel, com
 * uma dúzia de amostras; numa peça deste tamanho isso era a metade do tempo dela.
 */
export function sombraArrastada(vulto: Forma, [lx, ly]: Ponto, alto: number): Sombra {
  const passo = Math.hypot(SOMBRA_X, SOMBRA_Y) / (Math.hypot(lx, ly) || 1)
  const [ox, oy] = [-lx * passo * alto, -ly * passo * alto]
  const [sobra, m] = [BORRAO_DA_SOMBRA * 2, MALHA_DA_SOMBRA]
  const b: Caixa = [vulto.b[0] + Math.min(0, ox), vulto.b[1] + Math.min(0, oy), vulto.b[2] + Math.max(0, ox), vulto.b[3] + Math.max(0, oy)]
  const [x0, y0] = [b[0] - sobra, b[1] - sobra]
  const W = Math.ceil((b[2] + sobra - x0) / m) + 2
  const H = Math.ceil((b[3] + sobra - y0) / m) + 2
  const longe = new Float32Array(W * H)
  const n = Math.max(1, Math.ceil(alto / PASSO_DO_ARRASTO))
  let feitas = 0
  const medir = (j: number): void => {
    const y = y0 + j * m
    for (let i = 0; i < W; i += 1) {
      const x = x0 + i * m
      let d = Infinity
      for (let k = 0; k <= n && d > -BORRAO_DA_SOMBRA; k += 1) d = Math.min(d, vulto.d(x - (ox * k) / n, y - (oy * k) / n))
      longe[j * W + i] = d
    }
  }
  const forma: Forma = {
    b,
    d(x, y) {
      const u = (x - x0) / m
      const v = (y - y0) / m
      if (u < 0 || v < 0 || u >= W - 1 || v >= H - 1) return sobra
      const i = Math.floor(u)
      const j = Math.floor(v)
      for (; feitas <= j + 1; feitas += 1) medir(feitas)
      const p = j * W + i
      const fu = u - i
      const fv = v - j
      return (longe[p] * (1 - fu) + longe[p + 1] * fu) * (1 - fv) + (longe[p + W] * (1 - fu) + longe[p + W + 1] * fu) * fv
    },
  }
  return { forma, z: 0, forca: Math.max(0.16, 0.34 - 0.0022 * alto), suave: BORRAO_DA_SOMBRA }
}

// ---------- a pintura ----------

/** O plano de cinzel em que o ponto caiu: a altura e a luz no meio dele, o quanto falta para a quina e a sorte (-0,5 a 0,5). */
interface Plano {
  a: number
  t: number
  quina: number
  sorte: number
}

/** Quantos planos há em cada lado da tabela, antes de ela repetir: mais do que cabem na maior peça. */
const LADO_DOS_PLANOS = 32

/**
 * Os planos da pedra talhada: pedaços tortos de uns `lado` px, cada um com um tom só. A luz do meio de cada um é lida uma
 * vez, e os nove planos em volta do ponto só mudam quando ele troca de casa: por pixel, sobra a conta da distância.
 */
function planosDe(e: Escultura, lado: number, sem: number): (x: number, y: number) => Plano {
  const n = LADO_DOS_PLANOS
  const lidos = new Map<number, readonly [a: number, t: number]>()
  const [cx, cy, casa] = [new Float64Array(9), new Float64Array(9), new Int32Array(9)]
  let i0 = NaN
  let j0 = NaN
  const cercar = (i1: number, j1: number): void => {
    i0 = i1
    j0 = j1
    for (let k = 0; k < 9; k += 1) {
      const i = i0 - 1 + (k % 3)
      const j = j0 - 1 + Math.floor(k / 3)
      casa[k] = (j & (n - 1)) * n + (i & (n - 1))
      cx[k] = (i + 0.12 + 0.76 * hash(casa[k], sem, 6101)) * lado
      cy[k] = (j + 0.12 + 0.76 * hash(casa[k], sem, 6102)) * lado
    }
  }
  const noMeio = (k: number): readonly [number, number] => {
    const lido = lidos.get(casa[k])
    if (lido !== undefined) return lido
    e.ler(cx[k], cy[k])
    const novo = [e.a, e.t] as const
    lidos.set(casa[k], novo)
    return novo
  }
  const p: Plano = { a: 0, t: 0, quina: 0, sorte: 0 }
  let ultimo = -1
  return (x, y) => {
    const i = Math.floor(x / lado)
    const j = Math.floor(y / lado)
    if (i !== i0 || j !== j0) cercar(i, j)
    let menor = Infinity
    let segundo = Infinity
    let qual = 0
    for (let k = 0; k < 9; k += 1) {
      const d = (x - cx[k]) * (x - cx[k]) + (y - cy[k]) * (y - cy[k])
      if (d < menor) {
        segundo = menor
        menor = d
        qual = k
      } else if (d < segundo) segundo = d
    }
    if (casa[qual] !== ultimo) {
      ultimo = casa[qual]
      const [a, luz] = noMeio(qual)
      p.a = a
      p.t = luz
      p.sorte = hash(ultimo, sem, 6103) - 0.5
    }
    p.quina = Math.sqrt(segundo) - Math.sqrt(menor)
    return p
  }
}

export interface Pintura {
  readonly escada: Escada
  readonly sem: number
  /** O tamanho dos planos de cinzel (px): só na pedra. */
  readonly planos?: number
  /** A cor que mancha a peça e o quanto (0 a 1). */
  readonly mancha?: { readonly cor: Rgb; readonly quanto: number }
  readonly vaos?: readonly Vao[]
  readonly riscos?: readonly Risco[]
}

/** Quanto do tom vem do plano de cinzel; o resto é do ponto, para a arcada e o dente não se perderem. */
const PARTE_DO_PLANO = 0.72
/** O salto que um plano pode dar em cima da luz do ponto: sem este teto, o que tem o meio num vinco virava um remendo preto. */
const SALTO_DO_PLANO = 0.2
/** Até quanto a boca do vão corre para o lado da luz: do outro lado sobra a parede acesa (em fração da parede). */
const CORRE_O_VAO = 0.62

/** A cara da escultura: os tons da escada, a mancha, os vãos e os riscos, nesta ordem. */
export function pele(e: Escultura, luz: Ponto, q: Pintura): Textura {
  const { escada, sem, mancha, vaos = [], riscos = [] } = q
  const l = Math.hypot(luz[0], luz[1]) || 1
  const [ux, uy] = [luz[0] / l, luz[1] / l]
  const plano = q.planos === undefined ? null : planosDe(e, q.planos, sem)
  return (_u, _v, x, y, _p, s, escala) => {
    e.ler(x, y)
    const a = e.a
    let t = e.t
    if (plano !== null) {
      const p = plano(x, y)
      // O meio do plano caiu num vão ou fora da peça: fica a luz do ponto.
      if (p.a > a * 0.5 && p.a < a * 2) t += Math.max(-SALTO_DO_PLANO, Math.min(SALTO_DO_PLANO, (p.t - t) * PARTE_DO_PLANO)) + p.sorte * 0.16
      if (p.quina < 1.3) t += 0.09 * (1 - p.quina / 1.3)
    }
    t += 0.12 * ruido(x * 0.06 + sem * 1.7, y * 0.06) + 0.07 * ruido(x * 0.21, y * 0.21 + sem * 2.3)
    porNaEscada(s, escada, t)
    if (mancha !== undefined) {
      // A terra pega em manchas largas e no pé, onde a peça encosta no chão.
      const larga = limitar01((ruido(x * 0.05 + sem * 3.1, y * 0.05 + 9) + 0.5 * ruido(x * 0.16, y * 0.16 + sem) - 0.1) * 3.4)
      tingir(s, mancha.cor, mancha.quanto * Math.min(1, larga + (a < 7 ? 0.6 * (1 - a / 7) : 0)))
    }
    s[3] += (plano === null ? 0.03 : 0.055) * ruido(x * 1.3 + sem, y * 1.3)
    for (const v of vaos) {
      const b = v.forma.b
      if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue
      const d = v.forma.d(x - ux * v.parede * CORRE_O_VAO, y - uy * v.parede * CORRE_O_VAO)
      const dentro = Math.min(-d / (v.parede * 0.5), -v.forma.d(x, y) * escala)
      if (dentro > 0) tingir(s, v.cor ?? VAO, dentro > 1 ? 1 : dentro)
    }
    for (const r of riscos) r(x, y, s, escala)
  }
}

/** Põe a escultura na cena, com o contato e a sombra dela no chão (`alto` px; 0 = quem chama põe a sombra). */
export function porEscultura(c: ContextoDoMovel, cena: Cena, e: Escultura, luz: Ponto, q: Pintura, alto: number, o: OpcoesDaPeca = {}): void {
  if (alto > 0) cena.sombras.push(contato(e.vulto, 0.34), sombraArrastada(e.vulto, luz, alto))
  cena.partes.push(c.peca(e.forma, liso(q.escada[3]), { tabua: 0, bisel: 0, contorno: 0.2, semente: q.sem, textura: pele(e, luz, q), ...o }))
}

// ---------- os dentes ----------

export interface Dente {
  /** O meio da raiz (px) e para onde a ponta olha (radianos). */
  readonly x: number
  readonly y: number
  readonly rumo: number
  readonly larga: number
  readonly alta: number
  /** Quanto a ponta anda de lado (px): a presa. Ausente = o dente chato, de gente. */
  readonly gancho?: number
}

/** A meia largura do dente da raiz (0) à ponta (1), em fração da maior. */
const CHATO: readonly Ponto[] = [[0, 0.8], [0.25, 0.95], [0.55, 1], [0.8, 0.93], [0.94, 0.68], [1, 0.4]]
const PRESA: readonly Ponto[] = [[0, 1], [0.2, 0.94], [0.45, 0.76], [0.7, 0.48], [0.88, 0.22], [1, 0]]

function naTabela(tabela: readonly Ponto[], t: number): number {
  for (let i = 1; i < tabela.length; i += 1) {
    if (t > tabela[i][0] && i < tabela.length - 1) continue
    const [ax, ay] = tabela[i - 1]
    return ay + ((t - ax) / (tabela[i][0] - ax)) * (tabela[i][1] - ay)
  }
  return 0
}

/** Um dente deitado na luz: dois ou três planos de tinta, a raiz mais funda e a sombra dele no que está embaixo. */
export function porDente(c: ContextoDoMovel, cena: Cena, q: Dente, escada: Escada, [lx, ly]: Ponto, sem: number, projeta = 1.8): void {
  const co = Math.cos(q.rumo)
  const si = Math.sin(q.rumo)
  const tabela = q.gancho === undefined ? CHATO : PRESA
  const anda = q.gancho ?? 0
  const meia = q.larga / 2
  const em = (t: number, lado: number): Ponto => {
    const ao = t * q.alta
    const de = anda * t * t + lado * meia * naTabela(tabela, t)
    return [q.x + ao * co - de * si, q.y + ao * si + de * co]
  }
  const ts = [0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.8, 0.88, 0.95, 1]
  const forma = poligono([...ts.map((t) => em(t, 1)), ...[...ts].reverse().map((t) => em(t, -1))])
  const sorte = (hash(sem, 3, 6121) - 0.5) * 0.16
  const comRacha = hash(sem, 4, 6122) < 0.3 && q.gancho === undefined
  const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
    const dx = x - q.x
    const dy = y - q.y
    const ao = dx * co + dy * si
    const t = limitar01(ao / q.alta)
    const de = dy * co - dx * si - anda * t * t
    const larga = meia * Math.max(0.25, naTabela(tabela, t))
    const rel = de / larga
    // A frente do dente é quase chata e vira nas duas beiras; perto da ponta ela cai.
    const atraves = -rel * (0.5 + 0.75 * rel * rel)
    const cai = -0.6 * t * t
    const gx = cai * co - atraves * si
    const gy = cai * si + atraves * co
    const luz = (LZ - gx * lx - gy * ly) / Math.sqrt(gx * gx + gy * gy + 1) - LZ
    porNaEscada(s, escada, luz + sorte + 0.12 * ruido(x * 0.3 + sem, y * 0.3) - 0.36 * (1 - Math.min(1, ao / 3)))
    if (comRacha) tingir(s, escada[1], 0.7 * traco(de - 0.18 * larga * Math.sin(ao * 0.5), 0.36, escala))
  }
  cena.partes.push(c.peca(forma, liso(escada[3]), { tabua: 0, bisel: 0, contorno: 0.24, semente: sem, textura, projeta: projeta > 0 ? { dist: projeta, forca: 0.44, suave: 0.9 } : undefined }))
}

// ---------- a racha ----------

/** Uma racha funda: aberta na boca e fechada na ponta, com o lábio aceso do lado de lá da luz. `m` = a meia largura (px). */
export function rachaFunda(pontos: readonly Ponto[], [lx, ly]: Ponto, escada: Escada, m: number): Risco {
  const l = Math.hypot(lx, ly) || 1
  const longe = 0.5 + m
  const [ox, oy] = [(lx / l) * longe, (ly / l) * longe]
  const xs = pontos.map((p) => p[0])
  const ys = pontos.map((p) => p[1])
  const [x0, y0, x1, y1] = [Math.min(...xs) - m - 3, Math.min(...ys) - m - 3, Math.max(...xs) + m + 3, Math.max(...ys) + m + 3]
  const [bx, by] = pontos[0]
  const [fx, fy] = pontos[pontos.length - 1]
  const comprida = Math.hypot(fx - bx, fy - by) || 1
  const fundo: Rgb = [escada[0][0] * 0.62, escada[0][1] * 0.6, escada[0][2] * 0.62]
  return (px, py, s, escala) => {
    if (px < x0 || px > x1 || py < y0 || py > y1) return
    const fecha = m * (1 - 0.7 * Math.min(1, Math.hypot(px - bx, py - by) / comprida))
    tingir(s, escada[4], 0.5 * traco(distanciaAoTraco(px + ox, py + oy, pontos), 0.42, escala))
    tingir(s, fundo, 0.86 * traco(distanciaAoTraco(px, py, pontos) + 0.35 * ruido(px * 0.6, py * 0.6), fecha, escala))
  }
}

// ---------- a terra ----------

/** O chão revirado que cobre uma parte da peça: o monte, com a beira que se desmancha, e os torrões. */
export interface MonteDeTerra {
  readonly relevo: Relevo
  readonly caixa: Caixa
  readonly torroes: readonly (readonly [x: number, y: number, raio: number])[]
  readonly sem: number
}

export function porTerra(c: ContextoDoMovel, cena: Cena, luz: Ponto, q: MonteDeTerra): void {
  const { sem } = q
  // Só ondas largas no relevo; o miúdo é pintado. Com o calombo miúdo esculpido, a terra lia como espuma.
  const solta: Relevo = (x, y) => {
    const z = q.relevo(x, y)
    return z < -8 ? z : z + 2.6 * ruido(x * 0.08 + sem, y * 0.08) + 0.9 * ruido(x * 0.22, y * 0.22 + sem)
  }
  const e = esculpir(solta, q.caixa, luz, { sombra: 0.3, vinco: 0.6, pe: 0 })
  const barro = pele(e, luz, { escada: TERRA, sem })
  const textura: Textura = (u, v, x, y, p, s, escala) => {
    barro(u, v, x, y, p, s, escala)
    const fina = ruido(x * 0.62 + sem, y * 0.62)
    const media = ruido(x * 0.2 + sem, y * 0.2 + 4)
    // O grumo claro e a cova escura de cada punhado, sem beira.
    tingir(s, fina > 0 ? TERRA[4] : TERRA[0], Math.max(0, Math.abs(fina + 0.4 * media) - 0.24) * 1.15)
    // A beira se desmancha no chão em vez de acabar num risco.
    s[5] = limitar01((e.a + 3.4 * fina + 2.4 * media - 0.4) / 2.2)
  }
  cena.partes.push(c.peca(e.forma, liso(TERRA[2]), { tabua: 0, bisel: 0, contorno: 0, suave: 0.8, semente: sem, textura, projeta: { dist: 1.8, forca: 0.3, suave: 2.4 } }))
  cena.sombras.push({ forma: e.vulto, z: 2, forca: 0.18, suave: 2.4 })
  q.torroes.forEach(([x, y, r], i) => porTorrao(c, cena, x, y, r, sem + 20 + i))
}

/** Um torrão: a bolota torta de terra, com a face da luz e a da sombra. */
function porTorrao(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, sem: number): void {
  const n = 7
  const pontos = Array.from({ length: n }, (_, i): Ponto => {
    const a = ((i + 0.5 * hash(i, sem, 6131)) / n) * Math.PI * 2
    const raio = r * (0.8 + 0.4 * hash(i, sem, 6132))
    return [x + Math.cos(a) * raio * 1.12, y + Math.sin(a) * raio * 0.9]
  })
  const forma = poligono(pontos)
  cena.sombras.push({ forma, z: r * 1.2, forca: 0.3, suave: 0.9 })
  cena.partes.push(c.peca(forma, liso(misturar(TERRA[1], TERRA[2], hash(sem, 1, 6133))), { tabua: 0, bisel: r * 0.7, contorno: 0.16, semente: sem, projeta: { dist: r * 0.5, forca: 0.34, suave: 0.7 } }))
}
