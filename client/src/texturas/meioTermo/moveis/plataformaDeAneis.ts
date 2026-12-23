/**
 * PLATAFORMA REDONDA DE ANÉIS DE PEDRA vista de cima (22/12/2026, item 16 do goal): o miolo liso de 1,6 casa e, em volta, os
 * anéis de pedras em cunha, cada um um degrau para baixo. Para o altar, o trono, a estátua ou o chefe no meio da sala; dá
 * para andar em cima. Sem luz e sem magia: o que vai em cima dela é o mestre quem põe.
 *
 * Como lê a 25% de zoom: um disco claro, inteiriço, e aros mais escuros em volta, com a faixa de sombra só embaixo e à
 * direita. São três coisas que a separam do alvo de dardos, que é o que os anéis em volta de um ponto só viram:
 * - o miolo é UMA pedra grande e lisa, e as pedras dos anéis são gordas e nenhuma junta segue a do anel vizinho;
 * - cada anel DESCE: a face escura aparece do lado do pé da tela e a sombra cai do lado contrário ao da luz;
 * - o tom muda de pedra para pedra mais do que de anel para anel.
 *
 * Esticada, ela ganha anel: de 1,5 a 9 casas a pedra continua do mesmo tamanho. Comprida, vira oval.
 */
import { ESCURO_DA_PEDRA } from './apoioDasReferencias'
import { traco, type Risco } from './apoioDosLivrosEPapeis'
import { limitar } from './apoioDosArcosDePedra'
import { semEstourar } from './apoioDosFardosSacosEVasos'
import { tonsDaRuina } from './apoioDaRuinaDePedra'
import type { TonsDaPedra } from './pedraPartida'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Caixa, Forma, Ponto } from './formas'
import { contato, ruido, type Cena, type Textura } from './motor'
import {
  acharNoAnel,
  corDaJunta,
  criarAnel,
  desenharNaTela,
  JEITO,
  medirPedra,
  naMalha,
  NO_ANEL,
  pintarFace,
  pintarPedra,
  PONTO,
  porGrao,
  porMusgo,
  quantoEntra,
  queda,
  ruidosDaPedra,
  rumoDe,
  sombrear,
  tomDoChanfro,
  virada,
  type Anel,
  type JeitoDaPedra,
} from './apoioDasPlataformasRedondas'

/** A altura da plataforma, em casas (`alturaDaSombra`). */
export const ALTURA_DA_PLATAFORMA = 0.3
/** A folga da pegada (px). */
const FOLGA = 3
/** O raio do miolo, em casas, e as frações do raio inteiro entre as quais ele fica. */
const MIOLO = 0.8
const MIOLO_MAIOR = 0.46
const MIOLO_MENOR = 0.3

// ---------- a planta ----------

export interface PlantaDeAneis {
  readonly cx: number
  readonly cy: number
  /** O raio da beira de fora, e quanto ele se estica de lado e de alto. */
  readonly R: number
  readonly ex: number
  readonly ey: number
  readonly miolo: number
  readonly aneis: readonly Anel[]
  /** Quanto da face de cada degrau aparece do lado do pé da tela, e quanto da de fora (px). */
  readonly degrau: number
  readonly face: number
  readonly sem: number
  readonly quartos: number
}

export interface FeitioDosAneis {
  /** A largura de um anel e o comprimento de uma pedra dele (px); quantos anéis ela tem, no mínimo. */
  readonly largura: number
  readonly pedra: number
  readonly minimo: number
  readonly degrau: number
  readonly sem: number
  readonly gasto?: number
}

/** A planta de uma plataforma na pegada `t`: quantos anéis cabem e onde fica cada junta. */
export function plantaDosAneis(t: ContextoDoMovel, quartos: number, f: FeitioDosAneis): PlantaDeAneis {
  const face = f.degrau + 1
  const [rx, ry] = [t.hw - FOLGA - face / 2, t.hh - FOLGA - face / 2]
  const R = Math.min(rx, ry)
  const miolo = Math.max(Math.min(MIOLO * t.g, R * MIOLO_MAIOR), R * MIOLO_MENOR)
  const n = Math.max(f.minimo, Math.round((R - miolo) / f.largura))
  // Um anel um pouco mais largo que o outro: iguais, eles leem como os aros de um alvo.
  const pesos = Array.from({ length: n }, (_, i) => 1 + (i % 2 === 0 ? -0.07 : 0.07))
  const soma = pesos.reduce((a, b) => a + b, 0)
  const aneis: Anel[] = []
  let de = miolo
  pesos.forEach((peso, i) => {
    const ate = i === n - 1 ? R : de + ((R - miolo) * peso) / soma
    aneis.push(criarAnel({ de, ate, pedra: f.pedra * (0.92 + 0.12 * i), sem: f.sem + i * 31, gasto: f.gasto, vizinho: aneis[i - 1], quartos }))
    de = ate
  })
  return { cx: 0, cy: -face / 2, R, ex: rx / R, ey: ry / R, miolo, aneis, degrau: f.degrau, face, sem: f.sem, quartos }
}

/** Daqui em diante (px) só importa de que lado da beira o ponto está. */
const LONGE = 9

// ---------- a fatia que caiu ----------

/** O pedaço da beira que falta: de que raio para fora e entre que ângulos. */
export interface Fatia {
  readonly de: number
  readonly a0: number
  readonly a1: number
}

interface FatiaPronta {
  readonly de: number
  readonly c0: number
  readonly s0: number
  readonly c1: number
  readonly s1: number
}

const aprontar = ({ de, a0, a1 }: Fatia): FatiaPronta => ({ de, c0: Math.cos(a0), s0: Math.sin(a0), c1: Math.cos(a1), s1: Math.sin(a1) })

/** A caixa em volta do que caiu, com folga: fora dela ninguém mede a quebra. */
function caixaDasFatias(fatias: readonly Fatia[], R: number): Caixa {
  const pontos = fatias.flatMap(({ de, a0, a1 }) => [0, 0.25, 0.5, 0.75, 1].flatMap((t) => [de, R * 1.05].map((r): Ponto => [Math.cos(a0 + (a1 - a0) * t) * r, Math.sin(a0 + (a1 - a0) * t) * r])))
  const [xs, ys] = [pontos.map((p) => p[0]), pontos.map((p) => p[1])]
  return [Math.min(...xs) - LONGE, Math.min(...ys) - LONGE, Math.max(...xs) + LONGE, Math.max(...ys) + LONGE]
}

/** A distância até a quebra (negativa no que caiu) e para onde a pedra que sobrou olha ali. */
const QUEBRA = { d: 0, nx: 0, ny: 0 }

function medirQuebra(fatias: readonly FatiaPronta[], px: number, py: number, sem: number): void {
  const r = Math.sqrt(px * px + py * py) || 1e-6
  QUEBRA.d = Infinity
  for (const f of fatias) {
    let d = f.de - r
    let nx = px / r
    let ny = py / r
    const noComeco = px * f.s0 - py * f.c0
    const noFim = py * f.c1 - px * f.s1
    if (noComeco > d) {
      d = noComeco
      nx = -f.s0
      ny = f.c0
    }
    if (noFim > d) {
      d = noFim
      nx = f.s1
      ny = -f.c1
    }
    if (d < QUEBRA.d) {
      QUEBRA.d = d
      QUEBRA.nx = nx
      QUEBRA.ny = ny
    }
  }
  if (Math.abs(QUEBRA.d) < LONGE) QUEBRA.d += 2.2 * ruido(px * 0.17 + sem, py * 0.17) + 1.2 * ruido(px * 0.5, py * 0.5 + sem)
}

// ---------- a forma ----------

/** O tampo inteiro e a face de fora, que desce para o pé da tela. */
export function formaDosAneis(q: PlantaDeAneis, fatias: readonly Fatia[] = []): Forma {
  const { cx, cy, R, ex, ey, face, sem } = q
  const ultimo = q.aneis[q.aneis.length - 1]
  const quebras = fatias.map(aprontar)
  const topo = (dx: number, dy: number): number => {
    const px = dx / ex
    const py = dy / ey
    const r = Math.sqrt(px * px + py * py)
    let d = r - R
    if (d > -LONGE) d += quantoEntra(ultimo, rumoDe(py, px))
    if (quebras.length > 0 && r > q.miolo - LONGE) {
      medirQuebra(quebras, px, py, sem)
      if (-QUEBRA.d > d) d = -QUEBRA.d
    }
    return d
  }
  const b: Caixa = [cx - R * ex, cy - R * ey, cx + R * ex, cy + R * ey + face]
  return {
    b,
    d(x, y) {
      const dx = x - cx
      const dy = y - cy
      if (quebras.length === 0) return topo(dx, dy <= 0 ? dy : dy >= face ? dy - face : 0)
      const d = topo(dx, dy)
      return d < -LONGE - face ? d : Math.min(d, topo(dx, dy - face * 0.5), topo(dx, dy - face))
    },
  }
}

// ---------- a pintura ----------

/** O tremido da mão que cortou a pedra (px). */
const TREME = 1.2
/** O tom do miolo, o do primeiro anel e o do último. */
const TOM_DO_MIOLO = 0.56
const TOM_DE_DENTRO = 0.36
const TOM_DE_FORA = 0.1
/** A sombra de um degrau no de baixo: o alcance (px) em toda a volta, o que ganha contra a luz e a força. */
const SOMBRA = 1.8
const SOMBRA_CONTRA = 5.6
const FORCA_DA_SOMBRA = 0.44
/** O sulco que corre rente à beira do miolo: a que distância dela (px) e meia largura. */
const SULCO = 7.5
const MEIO_SULCO = 0.55
const SEM_BEIRA = 99
/** O miolo não tem junta, e a quina dele é mais larga. */
const JEITO_DO_MIOLO: JeitoDaPedra = { ...JEITO, chanfro: 2.6, escura: 0 }

export interface Extras {
  readonly fatias?: readonly Fatia[]
  /** O que se risca por cima, em px a partir do meio da plataforma. */
  readonly riscos?: readonly Risco[]
  /** Quanto musgo há nas juntas, de 0 a 1. */
  readonly musgo?: number
}

function texturaDosAneis(q: PlantaDeAneis, tons: TonsDaPedra, e: Extras): Textura {
  const { cx, cy, ex, ey, aneis, degrau, face, sem } = q
  const ruidos = ruidosDaPedra([cx - q.R * ex, cy - q.R * ey, cx + q.R * ex, cy + q.R * ey + face], sem)
  const raios = [q.miolo, ...aneis.map((a) => a.ate)]
  const n = aneis.length
  const doAnel = aneis.map((_, i) => TOM_DE_DENTRO + (n === 1 ? 0 : ((TOM_DE_FORA - TOM_DE_DENTRO) * i) / (n - 1)))
  const junta = corDaJunta(tons)
  const redonda = Math.abs(ex - ey) < 1e-6
  /** Daqui para dentro o miolo é liso: a quina e o sulco já ficaram para trás. */
  const noLiso = q.miolo - SULCO - 3
  const quebras = (e.fatias ?? []).map(aprontar)
  const perto = caixaDasFatias(e.fatias ?? [], q.R)
  const riscos = e.riscos ?? []
  const musgo = e.musgo ?? 0
  const quantoRecua = (i: number, rumo: number, treme: number): number => (i === 0 ? 0.5 + 0.8 * treme : quantoEntra(aneis[i - 1], rumo))
  return (_u, _v, x, y, _p, s, escala) => {
    porGrao(s, x, y, sem)
    // Um ruído só treme o traço nos dois rumos e faz a mancha miúda da pedra.
    const treme = ruidos.treme(x, y)
    const dx = x - cx
    const dy = y - cy
    const px = dx / ex
    const py = dy / ey
    const r = Math.sqrt(px * px + py * py) || 1e-6
    let ux = px / r
    let uy = py / r
    let g = 1
    if (!redonda) {
      ux /= ex
      uy /= ey
      g = Math.sqrt(ux * ux + uy * uy)
      ux /= g
      uy /= g
    }
    let daLuz = virada(ux, uy)
    const mancha = ruidos.nuvem(x, y) + 0.5 * treme
    if (r < noLiso) {
      // O meio do miolo não tem beira, junta nem degrau: só o tom.
      PONTO.beira = SEM_BEIRA
      pintarPedra(s, tons, junta, TOM_DO_MIOLO + 0.42 * mancha + 0.14 * daLuz * (r / q.miolo), escala, JEITO_DO_MIOLO)
      for (const risco of riscos) risco(dx, dy, s, escala)
      return
    }
    const rumo = rumoDe(py, px)
    const paraBaixo = uy > 0 ? uy : 0

    // Em que degrau o ponto está: o canto que saltou de uma pedra já é do degrau de baixo.
    let i = 0
    while (i <= n && r > raios[i]) i += 1
    let fora = SEM_BEIRA
    let dentro = SEM_BEIRA
    if (i <= n) {
      fora = (raios[i] - r) / g
      if (fora < LONGE) fora -= quantoRecua(i, rumo, treme)
      if (fora < 0) {
        i += 1
        dentro = -fora
        fora = i <= n ? (raios[i] - r) / g - quantoRecua(i, rumo, treme) : SEM_BEIRA
      } else if (i > 0) {
        dentro = (r - raios[i - 1]) / g
        if (dentro < 2 * LONGE) dentro += quantoRecua(i - 1, rumo, treme)
      }
    } else dentro = (r - raios[n]) / g + quantoRecua(n, rumo, treme)

    const naQuebra = px > perto[0] && px < perto[2] && py > perto[1] && py < perto[3]
    if (naQuebra) {
      medirQuebra(quebras, px, py, sem)
      if (QUEBRA.d < 0) {
        pintarFace(s, tons, -QUEBRA.d / face, virada(QUEBRA.nx, QUEBRA.ny), 1)
        s[3] += ruido(x * 0.5, y * 0.5 + sem) * 0.34
        return
      }
    }
    if (i > n) {
      // A face de fora: as juntas do último anel descem por ela.
      acharNoAnel(aneis[n - 1], rumo)
      pintarFace(s, tons, dentro / (0.6 + face * paraBaixo), daLuz, 1)
      sombrear(s, 0.34 * limitar(1.3 - Math.min(NO_ANEL.antes, NO_ANEL.depois) * r, 0, 1))
      s[3] += 0.2 * mancha
      return
    }
    if (i === 0) {
      // O miolo: uma pedra só, com o chanfro, o sulco rente à beira e a luz que cai de leve de um lado ao outro.
      medirPedra(SEM_BEIRA, fora, SEM_BEIRA, SEM_BEIRA, ux, uy, 0)
      pintarPedra(s, tons, junta, TOM_DO_MIOLO + 0.42 * mancha + 0.14 * daLuz * (r / q.miolo), escala, JEITO_DO_MIOLO)
      const noSulco = fora - SULCO - 0.7 * treme
      sombrear(s, 0.34 * traco(noSulco, MEIO_SULCO, escala))
      s[3] += 0.13 * Math.abs(daLuz) * traco(noSulco - Math.sign(daLuz) * 1.15, 0.5, escala)
    } else {
      const anel = aneis[i - 1]
      acharNoAnel(anel, rumo)
      const pedra = anel.pedras[NO_ANEL.k]
      const antes = NO_ANEL.antes * r - TREME * treme
      const depois = NO_ANEL.depois * r + TREME * treme
      const t0 = doAnel[i - 1] + pedra.tom + (pedra.pendeAoLongo * (antes - depois)) / (antes + depois) + (pedra.pendeParaFora * (dentro - fora)) / (dentro + fora) + 0.38 * mancha
      medirPedra(SEM_BEIRA, fora, antes, depois, ux, uy, 2)
      pintarPedra(s, tons, junta, t0, escala, JEITO)
      s[0] *= 1 + pedra.quente
      s[2] *= 1 - pedra.quente
      const largo = 0.5 + degrau * paraBaixo
      const cai = 1 - (dentro - largo) / (SOMBRA + SOMBRA_CONTRA * Math.max(0, -daLuz))
      if (cai > 0) sombrear(s, FORCA_DA_SOMBRA * queda(cai))
      // O musgo pega onde a pedra é mais escura: a mancha larga já diz onde.
      if (musgo > 0) porMusgo(s, x, y, limitar(2.2 * (musgo - 0.5 - 1.6 * ruidos.nuvem(x, y)) - Math.min(antes, depois, dentro - largo) / 3.4 + 0.9 * treme, 0, 1))
      const naFace = limitar((largo - dentro) * escala + 0.5, 0, 1)
      if (naFace > 0) {
        pintarFace(s, tons, dentro / largo, daLuz, naFace)
        if (i > 1) {
          acharNoAnel(aneis[i - 2], rumo)
          sombrear(s, 0.3 * naFace * limitar(1.2 - Math.min(NO_ANEL.antes, NO_ANEL.depois) * r, 0, 1))
        }
      }
    }
    if (naQuebra && QUEBRA.d < 3.4) {
      // A quina da quebra: viva, áspera e mais clara que a pedra velha onde pega luz.
      daLuz = virada(QUEBRA.nx, QUEBRA.ny)
      const k = limitar((3.4 - QUEBRA.d) * 0.6, 0, 1)
      s[3] += k * (0.13 * tomDoChanfro(daLuz) + 0.5 * ruido(x * 0.42, y * 0.42 + sem))
    }
    // A beira do degrau, com a passagem de um pixel para a face que vem depois dela.
    pintarFace(s, tons, 0, daLuz, limitar(0.5 - fora * escala, 0, 1))
    for (const risco of riscos) risco(dx, dy, s, escala)
    if (riscos.length > 0 || quebras.length > 0) semEstourar(s)
  }
}

/** Põe a plataforma na cena da tela (a sombra, a face de fora e o tampo inteiro) e devolve a silhueta dela. */
export function levantarPlataforma(t: ContextoDoMovel, tela: Cena, q: PlantaDeAneis, e: Extras = {}): Forma {
  tela.corDoPiso = ESCURO_DA_PEDRA
  const forma = naMalha(formaDosAneis(q, e.fatias))
  tela.sombras.push(contato(forma, 0.3), { forma, z: ALTURA_DA_PLATAFORMA * t.g })
  tela.partes.push(t.peca(forma, t.m.pedra, { tabua: 0, bisel: 0.7, contorno: 0.15, semente: 1 + (q.sem % 997), textura: texturaDosAneis(q, tonsDaRuina(t.m.pedra), e) }))
  return forma
}

/** Os dois anéis largos, de pedras gordas. */
export const DOIS_ANEIS: FeitioDosAneis = { largura: 31, pedra: 37, minimo: 1, degrau: 4.4, sem: 40 }

export const montarPlataformaDeAneis: MontarMovel = (c, cena) =>
  desenharNaTela(c, cena, (t, tela, quartos) => {
    levantarPlataforma(t, tela, plantaDosAneis(t, quartos, DOIS_ANEIS))
  })
