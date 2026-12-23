/**
 * PLATAFORMA EM ANEL, MUITO ACIMA DO CHÃO, vista de cima (22/12/2026, item 16 do goal): oito casas por fora, um furo de quatro
 * no meio e uma volta livre de duas casas para lutar. Piso de lajes de uma casa em quadriculado reto, cortado pela curva, e
 * mureta baixa na beira de fora, aberta só nas bocas em que as passarelas encostam.
 *
 * Como lê a 25% de zoom: um aro claro em volta de um buraco quase preto. A ALTURA é contada por três coisas, e nenhuma é
 * texto: a grossura da pedra aparece em duas fiadas que escurecem para baixo, na metade de cima do furo e embaixo da beira de
 * fora (são as faces que olham para o pé da tela); o fundo do furo é quase preto; e a sombra no chão é solta, longe da peça.
 *
 * O quadriculado fica na linha das casas do mapa: cada laje é uma casa, e quem luta em cima conta o passo por ela. O furo,
 * a mureta e a pedra que caiu andam com o giro; a luz, não (`desenharNaTela`).
 *
 * É tudo UMA textura: com o piso, a mureta e o furo em peças separadas, a caixa de oito casas era pintada quatro vezes.
 */
import { hash, type Rgb } from '../../ruido'
import { emGrade } from '../../../carimbos/pintados/_chaoSujo'
import { tingir, type Risco } from './apoioDosLivrosEPapeis'
import { limitar } from './apoioDosArcosDePedra'
import { semEstourar } from './apoioDosFardosSacosEVasos'
import { bloco, porPedraTalhada, porTom, tonsDaRuina } from './apoioDaRuinaDePedra'
import type { TonsDaPedra } from './pedraPartida'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Caixa, Forma } from './formas'
import { ruido, type Cena, type Textura } from './motor'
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
  quantoEntra,
  queda,
  rumoDe,
  sombrear,
  tomDoChanfro,
  virada,
  type Anel,
  type JeitoDaPedra,
} from './apoioDasPlataformasRedondas'

/** A altura da plataforma, em casas (`alturaDaSombra`). */
export const ALTURA_DA_ALTA = 2
/** O raio (px) da beira de fora na pegada de oito casas: as medidas abaixo são dela, e encolhem na menor. */
export const RAIO_DA_ALTA = 213.5
const FOLGA = 3
/** Quanto da grossura da pedra aparece embaixo da beira de fora, e a altura de uma fiada na parede do furo (px). */
const FACE = 15
const FIADA = 12.5
/** O raio do furo, em fração do raio de fora: duas casas na de oito. */
const RAIO_DO_FURO = 0.525
/** A largura da mureta, a face dela que aparece para dentro e meia boca de passarela (px). */
const MURETA = 12
const FACE_DA_MURETA = 4.6
const MEIA_BOCA = 41
/** O fundo, lá embaixo. */
const FUNDO: Rgb = [0x2f, 0x32, 0x34]

// ---------- as lajes ----------

interface Laje {
  /** Onde ela foi partida em duas, de lado e de alto (px); 0 = inteira. */
  readonly corteX: number
  readonly corteY: number
  /** O tom de cada pedaço. */
  readonly tons: readonly [number, number, number, number]
}

export interface Lajes {
  readonly lado: number
  readonly desloca: readonly [number, number]
  readonly meia: number
  readonly tabela: readonly Laje[]
}

/** O canto gasto da laje (px). */
const CANTO_DA_LAJE = 2.4

/** O quadriculado de uma casa, alinhado com o do mapa: na pegada de número ímpar de casas ele anda meia casa. */
function criarLajes(casas: readonly [number, number], lado: number, sem: number, partida: number): Lajes {
  const meia = Math.ceil(Math.max(...casas) / 2) + 2
  const tabela: Laje[] = []
  for (let j = -meia; j < meia; j += 1) {
    for (let i = -meia; i < meia; i += 1) {
      const h = (k: number): number => hash(i * 71 + j, sem + k, 5001)
      const tom = (k: number): number => ((i + j) % 2 === 0 ? 0.07 : -0.07) + (h(k) - 0.5) * 0.3
      const corte = (k: number): number => (h(k) < partida ? lado * (0.38 + 0.24 * h(k + 1)) : 0)
      tabela.push({ corteX: corte(1), corteY: corte(3), tons: [tom(5), tom(6), tom(7), tom(8)] })
    }
  }
  return { lado, desloca: [Math.round(casas[0]) % 2 === 0 ? 0 : 0.5, Math.round(casas[1]) % 2 === 0 ? 0 : 0.5], meia, tabela }
}

/** A laje em que o ponto caiu: px até a beira, que lado é ela (esquerda, direita, cima, baixo) e o tom. */
const LAJE = { beira: 0, lado: 0, tom: 0 }

function medirLaje(l: Lajes, x: number, y: number): void {
  const gx = x / l.lado + l.desloca[0]
  const gy = y / l.lado + l.desloca[1]
  const i = Math.floor(gx)
  const j = Math.floor(gy)
  const q = l.tabela[(limitar(j, -l.meia, l.meia - 1) + l.meia) * l.meia * 2 + limitar(i, -l.meia, l.meia - 1) + l.meia]
  const fx = (gx - i) * l.lado
  const fy = (gy - j) * l.lado
  let esquerda = fx
  let direita = l.lado - fx
  let cima = fy
  let baixo = l.lado - fy
  let qual = 0
  if (q.corteX > 0) {
    if (fx < q.corteX) direita = q.corteX - fx
    else {
      esquerda = fx - q.corteX
      qual = 1
    }
  }
  if (q.corteY > 0) {
    if (fy < q.corteY) baixo = q.corteY - fy
    else {
      cima = fy - q.corteY
      qual += 2
    }
  }
  const deLado = esquerda < direita ? esquerda : direita
  const dePe = cima < baixo ? cima : baixo
  const a = CANTO_DA_LAJE - deLado
  const b = CANTO_DA_LAJE - dePe
  LAJE.beira = a > 0 && b > 0 ? CANTO_DA_LAJE - Math.sqrt(a * a + b * b) : deLado < dePe ? deLado : dePe
  LAJE.lado = deLado < dePe ? (esquerda < direita ? 0 : 1) : cima < baixo ? 2 : 3
  LAJE.tom = q.tons[qual]
}

/** Quanto cada lado de uma laje olha para a luz, na tela, com o quadriculado girado `ang`. */
const viradasDaLaje = (ang: number): readonly number[] => [Math.PI, 0, -Math.PI / 2, Math.PI / 2].map((a) => virada(Math.cos(a + ang), Math.sin(a + ang)))

// ---------- a planta ----------

/** Uma boca de passarela: o rumo dela na tela e até onde vai a soleira (px a partir do meio). */
interface Boca {
  readonly x: number
  readonly y: number
  readonly ate: number
}

export interface PlantaDaAlta {
  readonly cx: number
  readonly cy: number
  readonly R: number
  readonly ex: number
  readonly ey: number
  /** O tamanho dela contra a de oito casas. */
  readonly k: number
  readonly furo: number
  readonly mureta: number
  readonly face: number
  readonly meiaBoca: number
  readonly bocas: readonly Boca[]
  readonly anel: Anel
  readonly lajes: Lajes
  readonly sem: number
  readonly quartos: number
}

export interface FeitioDaAlta {
  readonly furo: boolean
  /** Os quartos de volta em que há boca, no objeto: 0 = à direita, 1 = embaixo, 2 = à esquerda, 3 = em cima. */
  readonly bocas: readonly number[]
  readonly sem: number
}

export function plantaDaAlta(t: ContextoDoMovel, quartos: number, f: FeitioDaAlta): PlantaDaAlta {
  const k = limitar(Math.min(t.hw, t.hh) / (4 * t.g), 0.45, 1)
  const face = FACE * k
  const [rx, ry] = [t.hw - FOLGA - face / 2, t.hh - FOLGA - face / 2]
  const R = Math.min(rx, ry)
  const mureta = MURETA * k
  const cy = -face / 2
  const bocas = f.bocas.map((b): Boca => {
    const a = ((b + quartos) * Math.PI) / 2
    const [x, y] = [Math.round(Math.cos(a)), Math.round(Math.sin(a))]
    // A soleira vai até a linha da pegada, para a passarela encostar nela.
    return { x, y, ate: x !== 0 ? t.hw - FOLGA : t.hh - FOLGA - face / 2 }
  })
  const casas: readonly [number, number] = quartos % 2 === 0 ? [t.w / t.g, t.h / t.g] : [t.h / t.g, t.w / t.g]
  return {
    cx: 0,
    cy,
    R,
    ex: rx / R,
    ey: ry / R,
    k,
    furo: f.furo ? R * RAIO_DO_FURO : 0,
    mureta,
    face,
    meiaBoca: MEIA_BOCA * k,
    bocas,
    anel: criarAnel({ de: R - mureta, ate: R, pedra: 41 * k, sem: f.sem, gasto: 0.25, quartos }),
    lajes: criarLajes(casas, t.g, f.sem, 0.2),
    sem: f.sem,
    quartos,
  }
}

// ---------- o vazio ----------

/** O buraco do piso, medido uma vez numa malha: a distância até a beira (negativa nele) e quanto se desce dela, na tela. */
export interface Vazio {
  readonly d: (x: number, y: number) => number
  readonly desce: (x: number, y: number) => number
  readonly b: Caixa
  /** Desta distância do meio em diante (ao quadrado) não há mais vazio nem beira dele. */
  readonly longe: number
}

const PASSO_DO_VAZIO = 1.5
/** Fora do vazio e da beira dele ninguém pergunta (px). */
const EM_VOLTA = 6

export function fazerVazio(forma: Forma): Vazio {
  const b: Caixa = [forma.b[0] - EM_VOLTA, forma.b[1] - EM_VOLTA, forma.b[2] + EM_VOLTA, forma.b[3] + EM_VOLTA]
  const malha = emGrade(b, PASSO_DO_VAZIO, (x, y) => forma.d(x, y))
  const W = Math.ceil((b[2] - b[0]) / PASSO_DO_VAZIO) + 2
  const H = Math.ceil((b[3] - b[1]) / PASSO_DO_VAZIO) + 2
  const abaixo = new Float32Array(W * H)
  let longe = 0
  for (let i = 0; i < W; i += 1) {
    const x = b[0] + i * PASSO_DO_VAZIO
    let antes = malha.d(x, b[1])
    // Onde, nesta coluna, o piso acabou: a parede desce dali.
    let beira = b[1]
    for (let j = 0; j < H; j += 1) {
      const y = b[1] + j * PASSO_DO_VAZIO
      const d = malha.d(x, y)
      if (d < EM_VOLTA) longe = Math.max(longe, x * x + y * y)
      if (d >= 0) {
        beira = y
        abaixo[j * W + i] = -d
      } else {
        if (antes >= 0) beira = y - (PASSO_DO_VAZIO * -d) / (antes - d || 1)
        abaixo[j * W + i] = y - beira
      }
      antes = d
    }
  }
  return {
    b,
    longe,
    d: malha.d,
    desce(x, y) {
      const gx = limitar((x - b[0]) / PASSO_DO_VAZIO, 0, W - 1.001)
      const gy = limitar((y - b[1]) / PASSO_DO_VAZIO, 0, H - 1.001)
      const i = Math.floor(gx)
      const j = Math.floor(gy)
      const o = j * W + i
      const cima = abaixo[o] + (abaixo[o + 1] - abaixo[o]) * (gx - i)
      const baixo = abaixo[o + W] + (abaixo[o + W + 1] - abaixo[o + W]) * (gx - i)
      return cima + (baixo - cima) * (gy - j)
    },
  }
}

/** O furo redondo do meio (px a partir do meio da plataforma). */
export function furoRedondo(q: PlantaDaAlta): Forma {
  const { furo, ex, ey } = q
  return { b: [-furo * ex, -furo * ey, furo * ex, furo * ey], d: (x, y) => Math.sqrt((x / ex) ** 2 + (y / ey) ** 2) - furo }
}

// ---------- a forma ----------

const LONGE = 9

/** O tampo e a face que desce dele; `alto` = quanto dela aparece (0 = só o tampo, para a sombra). */
function formaDaAlta(q: PlantaDaAlta, alto: number): Forma {
  const { cx, cy, R, ex, ey, anel, bocas, meiaBoca } = q
  const longe = Math.max(...bocas.map((b) => b.ate * Math.abs(b.x)), R * ex)
  return {
    b: [cx - longe, cy - R * ey, cx + longe, cy + R * ey + alto],
    d(x, y) {
      const dx = x - cx
      const fundo = y - cy
      const dy = fundo <= 0 ? fundo : fundo >= alto ? fundo - alto : 0
      const px = dx / ex
      const py = dy / ey
      const r = Math.sqrt(px * px + py * py)
      let d = r - R
      if (d < -LONGE) return d
      d += quantoEntra(anel, rumoDe(py, px))
      for (const b of bocas) {
        const aoLongo = dx * b.x + dy * b.y
        const naBoca = Math.max(aoLongo - b.ate, Math.abs(dx * b.y + dy * b.x) - meiaBoca, -aoLongo)
        if (naBoca < d) d = naBoca
      }
      return d
    },
  }
}

// ---------- a pintura ----------

const TREME = 1.3
const TOM_DO_PISO = 0.2
const TOM_DA_MURETA = 0.56
const TOM_DA_SOLEIRA = 0.34
const JEITO_DA_LAJE: JeitoDaPedra = { chanfro: 1.7, junta: 0.72, escura: 0.8, fio: 0.11 }
const JEITO_DA_MURETA: JeitoDaPedra = { ...JEITO, chanfro: 2.4 }
/** A sombra da mureta no piso: o alcance (px) em toda a volta, o que ganha do lado da luz e a força. */
const SOMBRA_DA_MURETA = 1.6
const SOMBRA_DO_LADO_DA_LUZ = 8
const FORCA_DA_SOMBRA = 0.4
/** O comprimento de uma pedra na parede do furo e na face de fora (px). */
const PEDRA_DA_PAREDE = 30
const SEM_BEIRA = 99

/** O medalhão do piso cheio: uma faixa de pedra escura e, dentro dela, o quadriculado de quina. */
export interface Medalhao {
  readonly anel: Anel
  readonly lajes: Lajes
}

export interface ExtrasDaAlta {
  readonly vazio?: Vazio
  readonly medalhao?: Medalhao
  /** As pedras da mureta que caíram, pelo número. */
  readonly semPedra?: ReadonlySet<number>
  readonly riscos?: readonly Risco[]
}

function texturaDaAlta(q: PlantaDaAlta, tons: TonsDaPedra, e: ExtrasDaAlta): Textura {
  const { cx, cy, R, ex, ey, furo, mureta, face, meiaBoca, bocas, anel, lajes, sem, quartos, k: tamanho } = q
  const { vazio, medalhao, semPedra } = e
  const riscos = e.riscos ?? []
  const junta = corDaJunta(tons)
  const giro = (quartos * Math.PI) / 2
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  const retas = viradasDaLaje(giro)
  const deQuina = viradasDaLaje(giro + Math.PI / 4)
  const [cq, sq] = [Math.cos(giro + Math.PI / 4), Math.sin(giro + Math.PI / 4)]
  const deDentro = R - mureta
  // Um ruído só, com a mancha larga e o tremido miúdo somados: ele tinge o tampo e entorta o traço.
  const tremido = emGrade([cx - R * ex - 12, cy - R * ey - 6, cx + R * ex + 12, cy + R * ey + face + 6], 2.4, (x, y) => 0.62 * ruido(x * 0.17 + sem, y * 0.17) + 0.8 * ruido(x * 0.055 + sem, y * 0.055)).d
  const facinha = FACE_DA_MURETA * tamanho
  const fiada = FIADA * tamanho
  /** Quanto se desce da beira do furo até não se ver mais a parede. */
  const noFundo = 3 * fiada + 1.5
  /** Daqui para fora é que a mureta e as bocas contam. */
  const perto = deDentro - facinha - SOMBRA_DO_LADO_DA_LUZ - 4

  /** Daqui para dentro há o medalhão. */
  const doMeio = medalhao === undefined ? 0 : medalhao.anel.ate

  /** A laje longe de tudo (do furo, da mureta, das bocas): é metade da peça, e tem um caminho curto só dela. */
  function pintarLaje(s: Float32Array, x: number, y: number, dx: number, dy: number, escala: number): void {
    const treme = tremido(x, y)
    porGrao(s, x, y, sem)
    const tx = x + TREME * treme
    const ty = y - TREME * treme
    medirLaje(lajes, tx * co + ty * si, ty * co - tx * si)
    PONTO.beira = LAJE.beira
    PONTO.virada = retas[LAJE.lado]
    pintarPedra(s, tons, junta, TOM_DO_PISO + LAJE.tom + 0.42 * treme, escala, JEITO_DA_LAJE)
    for (const risco of riscos) risco(dx, dy, s, escala)
  }

  /** A parede do furo e, abaixo dela, o fundo. */
  function pintarVazio(s: Float32Array, dx: number, dy: number, treme: number): void {
    const desce = (vazio as Vazio).desce(dx, dy) + 1.2 * treme
    const some = limitar((desce - 1.25 * fiada) / (1.75 * fiada), 0, 1)
    if (some >= 1) {
      for (let i = 0; i < 3; i += 1) s[i] = FUNDO[i]
      return
    }
    // No arco a pedra corre pela curva; na quebra reta, pela linha dela.
    const noArco = Math.abs(dx) < furo * ex * 0.998 && Math.abs(dy - desce + Math.sqrt(furo * furo - (dx / ex) ** 2) * ey) < 4
    const rumo = noArco ? Math.asin(dx / (furo * ex)) : 0
    const ao = noArco ? rumo * furo : dx
    const qual = desce < fiada ? 0 : 1
    const pedras = ao / (PEDRA_DA_PAREDE * tamanho) + (qual === 0 ? 0 : 0.47) + 40
    const j = Math.floor(pedras + 0.16 * (hash(Math.floor(pedras), qual + sem, 5011) - 0.5))
    const aLado = Math.min(pedras - Math.floor(pedras), 1 - pedras + Math.floor(pedras)) * PEDRA_DA_PAREDE * tamanho
    const naFiada = desce - qual * fiada
    const daLuz = virada(-Math.sin(rumo), Math.cos(rumo))
    porTom(s, tons, 0.06 + 0.62 * daLuz - 0.55 * qual - 0.2 * (naFiada / fiada) + (hash(j, qual, 5012) - 0.5) * 0.3 + 0.5 * treme, 0.86)
    s[3] += 0.1 * limitar(1 - Math.abs(naFiada - 1.9) / 1.1, 0, 1) * (1 - qual * 0.6)
    tingir(s, junta, 0.8 * limitar(1.2 - Math.min(aLado, qual === 0 ? SEM_BEIRA : naFiada), 0, 1))
    // A quina do piso passa por cima da parede e a escurece.
    sombrear(s, 0.34 * limitar(1 - desce / 3.4, 0, 1))
    tingir(s, FUNDO, some * some * (3 - 2 * some))
  }

  /** A grossura da pedra embaixo da beira de fora, em duas fiadas. */
  function pintarFora(s: Float32Array, dx: number, dy: number, treme: number): void {
    let desce = Math.abs(dx) < R * ex && dy > 0 ? dy - Math.sqrt(1 - (dx / (R * ex)) ** 2) * R * ey : SEM_BEIRA
    let daLuz = virada(dx / (R * ex), Math.sqrt(Math.max(0, 1 - (dx / (R * ex)) ** 2)))
    for (const b of bocas) {
      const [x1, y1] = b.x !== 0 ? [b.ate, meiaBoca] : [meiaBoca, b.y > 0 ? b.ate : 0]
      const abaixo = dy - y1
      if ((b.x !== 0 ? dx * b.x > 0 && dx * b.x < x1 : Math.abs(dx) < x1) && abaixo >= -0.6 && abaixo < desce) [desce, daLuz] = [abaixo, virada(0, 1)]
    }
    if (desce < 0) desce = 0
    const meio = face / 2
    const qual = desce < meio ? 0 : 1
    const pedras = (Math.asin(limitar(dx / (R * ex), -1, 1)) * R) / (PEDRA_DA_PAREDE * tamanho) + (qual === 0 ? 0 : 0.5) + 40
    const aLado = Math.min(pedras - Math.floor(pedras), 1 - pedras + Math.floor(pedras)) * PEDRA_DA_PAREDE * tamanho
    const naFiada = desce - qual * meio
    porTom(s, tons, limitar(0.1 + 0.62 * daLuz - 0.42 * qual - 0.3 * (naFiada / meio) + (hash(Math.floor(pedras), qual + sem, 5013) - 0.5) * 0.36, -1.1, 0.7), 0.88 - 0.1 * qual)
    s[3] += 0.1 * limitar(1 - Math.abs(naFiada - 1.5) / 0.9, 0, 1) + 0.12 * treme
    tingir(s, junta, 0.8 * limitar(1.15 - Math.min(aLado, Math.abs(desce - meio)), 0, 1))
  }

  return (_u, _v, x, y, _p, s, escala) => {
    const dx = x - cx
    const dy = y - cy
    const px = dx / ex
    const py = dy / ey
    const r = Math.sqrt(px * px + py * py) || 1e-6
    // O grosso do furo é só o fundo: sem esta saída ele custava tanto quanto o piso.
    if (r < furo - 2 && (py + Math.sqrt(furo * furo - px * px)) * ey > noFundo) {
      for (let i = 0; i < 3; i += 1) s[i] = FUNDO[i]
      return
    }
    const semVazio = vazio === undefined || dx * dx + dy * dy > vazio.longe || dx < vazio.b[0] || dx > vazio.b[2] || dy < vazio.b[1] || dy > vazio.b[3]
    const doVazio = semVazio ? SEM_BEIRA : vazio.d(dx, dy)
    if (doVazio > EM_VOLTA && r < perto && r > doMeio) {
      pintarLaje(s, x, y, dx, dy, escala)
      return
    }
    const treme = tremido(x, y)
    if (doVazio < -0.5 / escala) {
      pintarVazio(s, dx, dy, treme)
      return
    }
    porGrao(s, x, y, sem)

    const ux = px / r
    const uy = py / r
    const daLuz = virada(ux, uy)
    if (r < perto) {
      pintarPiso(s, x, y, dx, dy, r, ux, uy, treme, doVazio, escala, false)
      return
    }
    let naBoca = false
    for (const b of bocas) if (dx * b.x + dy * b.y > 0 && Math.abs(dx * b.y + dy * b.x) < meiaBoca) naBoca = true
    if (!naBoca) {
      // No piso ao lado da mureta o rumo não importa.
      const rumo = r > deDentro ? rumoDe(py, px) : 0
      const fora = R - r - quantoEntra(anel, rumo)
      if (fora < 0) {
        pintarFora(s, dx, dy, treme)
        return
      }
      const dentro = r - deDentro
      if (dentro > 0) {
        acharNoAnel(anel, rumo)
        const pedra = anel.pedras[NO_ANEL.k]
        if (semPedra?.has(NO_ANEL.k) === true) {
          // O leito da pedra da mureta que caiu: argamassa velha, mais baixa.
          porTom(s, tons, -0.3 + 0.7 * ruido(x * 0.3, y * 0.3 + sem) + 0.5 * treme, 0.95)
          sombrear(s, 0.4 * limitar(1.6 - Math.min(NO_ANEL.antes, NO_ANEL.depois) * r * 0.5, 0, 1))
          pintarFace(s, tons, 0, daLuz, limitar(1.4 - fora, 0, 1))
        } else {
          const antes = NO_ANEL.antes * r - treme
          const depois = NO_ANEL.depois * r + treme
          medirPedra(dentro, fora, antes, depois, ux, uy, 2.2)
          pintarPedra(s, tons, junta, TOM_DA_MURETA + pedra.tom + (pedra.pendeAoLongo * (antes - depois)) / (antes + depois) + 0.34 * treme, escala, JEITO_DA_MURETA)
          s[0] *= 1 + pedra.quente
          s[2] *= 1 - pedra.quente
        }
        return
      }
      pintarPiso(s, x, y, dx, dy, r, ux, uy, treme, doVazio, escala, false)
      // A mureta mostra a face de dentro na metade de cima da tela, e faz sombra no piso do lado da luz.
      const largo = facinha * Math.max(0, -uy)
      const longe = -dentro
      const cai = 1 - (longe - largo) / (SOMBRA_DA_MURETA + SOMBRA_DO_LADO_DA_LUZ * Math.max(0, daLuz))
      if (cai > 0) sombrear(s, FORCA_DA_SOMBRA * queda(cai))
      if (largo > 0.4) pintarFace(s, tons, longe / largo, virada(-ux, -uy), limitar((largo - longe) * escala + 0.5, 0, 1))
      return
    }
    if (naBoca && r > R - 4) {
      // Fora do tampo da boca está a face dela.
      let noTampo = r < R
      for (const b of bocas) if (dx * b.x + dy * b.y > 0 && dx * b.x + dy * b.y <= b.ate && Math.abs(dx * b.y + dy * b.x) <= meiaBoca) noTampo = true
      if (!noTampo) {
        pintarFora(s, dx, dy, treme)
        return
      }
    }
    pintarPiso(s, x, y, dx, dy, r, ux, uy, treme, doVazio, escala, true)
  }

  /** O piso: a laje, a soleira da boca, o medalhão e a quina que dá para o vazio. */
  function pintarPiso(s: Float32Array, x: number, y: number, dx: number, dy: number, r: number, ux: number, uy: number, treme: number, doVazio: number, escala: number, naBoca: boolean): void {
    const tx = x + TREME * treme
    const ty = y - TREME * treme
    let naSoleira = false
    if (naBoca) for (const b of bocas) {
      const aoLongo = dx * b.x + dy * b.y
      const deTraves = dx * b.y + dy * b.x
      if (aoLongo < deDentro - 2 || Math.abs(deTraves) > meiaBoca) continue
      // A soleira: três lajes compridas, mais claras, que a passagem gastou.
      naSoleira = true
      const larga = (meiaBoca * 2) / 3
      const p = (deTraves + meiaBoca) / larga
      const i = Math.floor(p)
      medirPedra(aoLongo - deDentro + 2 + treme, b.ate - aoLongo, (p - i) * larga + treme, (1 - p + i) * larga - treme, b.x, b.y, 2.2)
      pintarPedra(s, tons, junta, TOM_DA_SOLEIRA + (hash(i, sem, 5014) - 0.5) * 0.24 + 0.36 * treme, escala, JEITO_DA_LAJE)
    }
    if (!naSoleira) {
      const noMeio = medalhao !== undefined && r < medalhao.anel.ate
      if (noMeio && r > medalhao.anel.de) {
        const { anel: faixa } = medalhao
        acharNoAnel(faixa, rumoDe(uy, ux))
        const pedra = faixa.pedras[NO_ANEL.k]
        medirPedra(r - faixa.de, faixa.ate - r, NO_ANEL.antes * r - treme, NO_ANEL.depois * r + treme, ux, uy, 1.4)
        pintarPedra(s, tons, junta, -0.5 + pedra.tom + 0.3 * treme, escala, JEITO_DA_LAJE)
      } else {
        if (noMeio) medirLaje(medalhao.lajes, (tx - cx) * cq + (ty - cy) * sq, (ty - cy) * cq - (tx - cx) * sq)
        else medirLaje(lajes, tx * co + ty * si, ty * co - tx * si)
        PONTO.beira = LAJE.beira
        PONTO.virada = (noMeio ? deQuina : retas)[LAJE.lado]
        pintarPedra(s, tons, junta, TOM_DO_PISO + (noMeio ? 0.16 : 0) + LAJE.tom + 0.42 * treme, escala, JEITO_DA_LAJE)
      }
    }
    for (const risco of riscos) risco(dx, dy, s, escala)
    if (doVazio < 5) {
      // A quina do piso que dá para o vazio: o chanfro gasto, o fio que pega a luz e a passagem para a parede.
      const v = vazio as Vazio
      const gx = v.d(dx - 1.5, dy) - v.d(dx + 1.5, dy)
      const gy = v.d(dx, dy - 1.5) - v.d(dx, dy + 1.5)
      const g = Math.sqrt(gx * gx + gy * gy) || 1
      const doLado = tomDoChanfro(virada(gx / g, gy / g))
      const longe = doVazio + 0.9 * treme
      const noChanfro = limitar((2.5 - longe) * escala + 0.5, 0, 1)
      if (noChanfro > 0) {
        const [a, b, c] = [s[0], s[1], s[2]]
        porTom(s, tons, doLado, 1)
        s[0] = a + (s[0] - a) * noChanfro
        s[1] = b + (s[1] - b) * noChanfro
        s[2] = c + (s[2] - c) * noChanfro
      } else if (longe < 3.6) s[3] += 0.13 * Math.max(0.3, Math.min(1, doLado)) * (3.6 - longe)
      tingir(s, junta, limitar(0.5 - doVazio * escala, 0, 1))
      semEstourar(s)
    }
  }
}

// ---------- a peça ----------

/** Os pilaretes que fecham a mureta dos dois lados de cada boca. */
function porPilaretes(t: ContextoDoMovel, tela: Cena, q: PlantaDaAlta, tons: TonsDaPedra): void {
  const meio = 8.6 * q.k
  const doLado = q.meiaBoca + meio * 0.82
  const lugares = q.bocas.flatMap((b, i) => [-1, 1].map((lado) => {
    const linha = q.R - q.mureta * 0.5
    const noEixo = Math.sqrt(Math.max(0, 1 - (doLado / (linha * (b.x !== 0 ? q.ey : q.ex))) ** 2)) * linha * (b.x !== 0 ? q.ex : q.ey)
    return { x: q.cx + b.x * noEixo + b.y * lado * doLado, y: q.cy + b.y * noEixo + b.x * lado * doLado, sem: q.sem + 700 + i * 20 + lado * 3 }
  }))
  for (const p of lugares.sort((a, b) => a.y - b.y)) {
    porPedraTalhada(t, tela, {
      ...p,
      ang: 0,
      pontos: bloco(meio, meio, p.sem, 0.7),
      tons,
      mat: t.m.pedra,
      tom: 1.02,
      luz: 0.3,
      chanfro: 2.7 * q.k,
      canto: 1.3,
      roida: 0.5,
      projeta: { dist: 5.5 * q.k, forca: 0.42, suave: 1.6 },
    })
  }
}

/** Põe a plataforma na cena da tela: a sombra solta, lá embaixo, o tampo com a grossura e os pilaretes. */
export function levantarAlta(t: ContextoDoMovel, tela: Cena, q: PlantaDaAlta, e: ExtrasDaAlta = {}): void {
  tela.corDoPiso = FUNDO
  const tons = tonsDaRuina(t.m.pedra)
  // A sombra é mole: uma malha mais larga dá na mesma.
  tela.sombras.push({ forma: naMalha(formaDaAlta(q, 0), 3), z: ALTURA_DA_ALTA * t.g, solta: true, forca: 0.28, suave: 5 })
  tela.partes.push(t.peca(naMalha(formaDaAlta(q, q.face), 1.5), t.m.pedra, { tabua: 0, bisel: 0, contorno: 0.16, semente: 1 + (q.sem % 997), textura: texturaDaAlta(q, tons, e) }))
  porPilaretes(t, tela, q, tons)
}

/** O medalhão do meio do piso cheio, no tamanho e no giro desta plataforma. */
export function medalhaoDaAlta(t: ContextoDoMovel, q: PlantaDaAlta): Medalhao {
  const ate = 96 * q.k
  return { anel: criarAnel({ de: ate - 13 * q.k, ate, pedra: 26 * q.k, sem: q.sem + 90, varia: 0.2, quartos: q.quartos }), lajes: criarLajes([4, 4], t.g * 0.62, q.sem + 91, 0) }
}

export const COM_FURO: FeitioDaAlta = { furo: true, bocas: [0, 2], sem: 60 }

export const montarPlataformaAlta: MontarMovel = (c, cena) =>
  desenharNaTela(c, cena, (t, tela, quartos) => {
    const q = plantaDaAlta(t, quartos, COM_FURO)
    levantarAlta(t, tela, q, { vazio: fazerVazio(furoRedondo(q)) })
  })
