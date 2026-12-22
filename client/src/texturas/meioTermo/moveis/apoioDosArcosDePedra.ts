/**
 * APOIO DOS ARCOS DE PEDRA (22/12/2026, família "Arcos e bocas de pedra" do item 16 do goal): o que o portal monumental, o
 * arco visto de cima e a boca de túnel dividem: o ARO de pedras em cunha, o escuro que sai da boca, as lajes do chão, o
 * gasto da pedra, o musgo e a sombra comprida.
 *
 * O ponto de vista é o da boca de caverna: o arco abraça o vão por trás, com a coroa em cima, e a entrada é embaixo. Um arco
 * é coisa de pé, e de cima ele só se lê pela FUNDURA: cada aro mais para dentro é mais baixo, então é mais escuro, recebe a
 * sombra do de fora e deixa ver uma fatia da face do vizinho. Sem essa escada o arco lia como um arco-íris de pedra deitado
 * no chão.
 *
 * As pedras são as da ruína (`apoioDaRuinaDePedra.ts`): chanfro em planos, fio claro na quina da luz, sem contorno.
 */
import { hash, misturar, passoSuave, type Rgb } from '../../ruido'
import { caixa, elipse, type Forma, type Ponto } from './formas'
import { ruido, SOMBRA_X, SOMBRA_Y, texturaDaClasse, type Cena, type Sombra, type Textura } from './motor'
import type { ContextoDoMovel } from './contexto'
import { liso, luzNaCoisa, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import type { Lugar } from './apoioDosCaixotes'
import { semEstourar } from './apoioDosFardosSacosEVasos'
import { contornoDaPedra, type TonsDaPedra } from './pedraPartida'
import { noObjeto } from './pilhaDeFatias'
import { quartosDoGiro } from './pipaDeitada'
import { paraBaixo, porPedraTalhada, porTom, racha, tomDoPlano, TOM_DO_TAMPO, type Lasca } from './apoioDaRuinaDePedra'

/**
 * O quase preto do vão, o da boca de caverna. É também o piso de luz da cena: mais escuro que isto o motor levanta, e o
 * degradê do chão saía com um degrau claro no meio.
 */
export const ESCURO_DA_BOCA: Rgb = [0x42, 0x3c, 0x36]
/** O musgo: o tufo na sombra e o que pega luz. O meio dos dois é o #6f7d4b da ruína. */
const MUSGO_FUNDO: Rgb = [0x5f, 0x6d, 0x3f]
const MUSGO_CLARO: Rgb = [0x82, 0x8f, 0x58]

export const limitar = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v)
export const vezes = (cor: Rgb, k: number): Rgb => [cor[0] * k, cor[1] * k, cor[2] * k]

// ---------- a linha do arco ----------

/** A linha de um arco: a meia elipse de cima, com o meio em (0, y). O ângulo vai do pé esquerdo (PI) ao direito (2 PI). */
export interface Linha {
  readonly y: number
  readonly rx: number
  readonly ry: number
}

const naLinha = ({ y, rx, ry }: Linha, a: number): Ponto => [Math.cos(a) * rx, y + Math.sin(a) * ry]
/** Para onde a linha olha no ângulo `a` (rad), para fora do vão. */
const rumoDaLinha = ({ rx, ry }: Linha, a: number): number => Math.atan2(Math.sin(a) / ry, Math.cos(a) / rx)

/** Pontos ao longo da linha, do pé esquerdo ao direito: a silhueta do vão, da laje que o fecha e da sombra. */
export const pontosDaLinha = (l: Linha, quantos: number): Ponto[] => Array.from({ length: quantos }, (_, i) => naLinha(l, Math.PI * (1 + i / (quantos - 1))))

const PASSOS_DA_LINHA = 72

/** O ângulo de cada junta. O corte é pelo comprimento, não pelo ângulo: na elipse, ângulos iguais dão pedra fina no pé. */
function juntasDaLinha(l: Linha, pesos: readonly number[]): number[] {
  const pontos = pontosDaLinha(l, PASSOS_DA_LINHA + 1)
  const anda = [0]
  for (let i = 1; i <= PASSOS_DA_LINHA; i += 1) anda.push(anda[i - 1] + Math.hypot(pontos[i][0] - pontos[i - 1][0], pontos[i][1] - pontos[i - 1][1]))
  const porPeso = anda[PASSOS_DA_LINHA] / pesos.reduce((s, p) => s + p, 0)
  const juntas = [Math.PI]
  let ate = 0
  let i = 0
  for (const peso of pesos) {
    ate += peso * porPeso
    while (i < PASSOS_DA_LINHA - 1 && anda[i + 1] < ate) i += 1
    juntas.push(Math.PI * (1 + (i + Math.min(1, (ate - anda[i]) / (anda[i + 1] - anda[i]))) / PASSOS_DA_LINHA))
  }
  return juntas
}

// ---------- o aro ----------

/** Um aro de pedras em cunha entre duas linhas. */
export interface Aro {
  readonly fora: Linha
  readonly dentro: Linha
  /** A largura de cada pedra, em peso, do pé esquerdo ao direito. */
  readonly pesos: readonly number[]
  readonly sem: number
  /** Vezes a cor da pedra: o aro fundo é mais escuro. */
  readonly tom: number
  readonly chanfro: number
  /** Quanto da face dele aparece do lado de baixo da tela (px). */
  readonly desce: number
  /** Até onde cai a sombra dele no que está mais fundo (px). */
  readonly sombra: number
  /** Quanto cada pedra pode sair do aro, e quanto a chave sai (px; 0 = sem chave). */
  readonly irregular: number
  readonly chave: number
  /** Uma pedra sim, outra não, sai isto para fora (px): a beira em dentes. */
  readonly dentes?: number
  /** De que pedra até que pedra (sem contar a última) o aro caiu. */
  readonly faltam?: readonly [number, number]
  /** Quanto a pedra está gasta (1 = o de sempre). */
  readonly gasto?: number
  /** O aro do fundo: pedras pequenas e na sombra, pintadas todas numa textura só. */
  readonly miudo?: boolean
  /** O que mais se pinta em cada pedra (musgo, limo): recebe a pedra e o número dela. */
  readonly riscos?: (p: PedraDoAro, i: number) => readonly Risco[]
}

export interface PedraDoAro extends Lugar {
  readonly pontos: readonly Ponto[]
  /** Os meios lados: ao longo do arco e de través. No lugar da pedra, o de fora do arco é -y. */
  readonly a: number
  readonly b: number
}

/** Meia folga da junta e quanto cada junta foge do prumo (px). */
const MEIA_JUNTA = 0.55
const TORTA = 0.9

function pedraDoAro(aro: Aro, juntas: readonly number[], i: number): PedraDoAro {
  const { fora, dentro, sem } = aro
  const h = (k: number): number => hash(i, sem + k, 4701)
  const chave = aro.chave > 0 && i === (aro.pesos.length - 1) / 2
  const [a0, a1] = [juntas[i], juntas[i + 1]]
  const meio = (a0 + a1) / 2
  const sai = chave ? aro.chave : aro.irregular * h(1) + (i % 2 === 0 ? (aro.dentes ?? 0) : 0)
  const entra = chave ? aro.chave * 0.7 : aro.irregular * 0.5 * h(2)
  const canto = (l: Linha, a: number, extra: number, recua: number): Ponto => {
    const [x, y] = naLinha(l, a)
    const r = rumoDaLinha(l, a)
    return [x + Math.cos(r) * extra - Math.sin(r) * recua, y + Math.sin(r) * extra + Math.cos(r) * recua]
  }
  const folga = (k: number): number => MEIA_JUNTA + TORTA * 0.5 * h(k)
  const cantos = [canto(dentro, a0, -entra, folga(3)), canto(fora, a0, sai, folga(4)), canto(fora, meio, sai + 0.4, 0), canto(fora, a1, sai, -folga(5)), canto(dentro, a1, -entra, -folga(6))]
  const [x, y] = [0, 1].map((k) => (cantos[0][k] + cantos[1][k] + cantos[3][k] + cantos[4][k]) / 4)
  const ang = rumoDaLinha(fora, meio) + Math.PI / 2
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const pontos = cantos.map(([px, py]): Ponto => [(px - x) * co + (py - y) * si, (py - y) * co - (px - x) * si])
  return { x, y, ang, pontos, a: (pontos[3][0] + pontos[4][0] - pontos[0][0] - pontos[1][0]) / 4, b: (pontos[0][1] + pontos[4][1] - pontos[1][1] - pontos[3][1]) / 4 }
}

/** De fora do setor entre duas juntas (positivo) para dentro dele: o pedaço de aro que caiu. */
function setor(l: Linha, a0: number, a1: number): (x: number, y: number) => number {
  const [u0, u1] = [a0, a1].map((a): Ponto => {
    const [x, y] = naLinha(l, a)
    const longe = Math.hypot(x, y - l.y)
    return [x / longe, (y - l.y) / longe]
  })
  return (x, y) => Math.max(u0[1] * x - u0[0] * (y - l.y), u1[0] * (y - l.y) - u1[1] * x)
}

/** A mais que isto (px) de fora do aro, basta saber que é longe: a sombra dele não borra além. */
const LONGE_DO_ARO = 3.4
/** Quanto (rad) o fundo do aro acaba antes da pedra quebrada. */
const RECUO_DA_QUEBRA = 0.07

/**
 * O aro inteiro numa forma só, `folga` px para dentro dele: o fundo das juntas, a face e a sombra saem daqui. A caixa dele é
 * quase toda vão, então o vão e os cantos saem na conta barata, e só a faixa do aro paga a distância às duas elipses.
 */
function formaDoAro({ fora, dentro, faltam }: Aro, juntas: readonly number[], folga: number): Forma {
  const [fx, fy, dx, dy] = [fora.rx - folga, fora.ry - folga, dentro.rx + folga, dentro.ry + folga]
  const deFora = elipse(0, fora.y, fx, fy)
  const deDentro = elipse(0, dentro.y, dx, dy)
  const base = fora.y - folga
  // O fundo recua da quebra: rente a ela, sobrava uma tira escura de pé ao lado da última pedra.
  const caido = faltam === undefined ? null : setor(dentro, juntas[faltam[0]] - RECUO_DA_QUEBRA, juntas[faltam[1]] + RECUO_DA_QUEBRA)
  const [ifx, ify, idx, idy] = [fx, fy, dx, dy].map((r) => 1 / (r * r))
  const [passaFora, passaDentro] = [(1 + LONGE_DO_ARO / Math.min(fx, fy)) ** 2, (1 - LONGE_DO_ARO / Math.min(dx, dy)) ** 2]
  return {
    b: [deFora.b[0], deFora.b[1], deFora.b[2], base],
    d(x, y) {
      const ate = y - base
      if (ate > LONGE_DO_ARO) return ate
      const xx = x * x
      const vf = y - fora.y
      const vd = y - dentro.y
      if (xx * ifx + vf * vf * ify > passaFora || xx * idx + vd * vd * idy < passaDentro) return LONGE_DO_ARO
      const d = Math.max(deFora.d(x, y), -deDentro.d(x, y), ate)
      return caido === null ? d : Math.max(d, -caido(x, y))
    },
  }
}

/** De que pedra é o ponto (px, py) do lugar do aro, e a que distância (px) ficam as juntas dela: a de antes e a de depois. */
const ACHADA = { i: 0, antes: 0, depois: 0, rumo: 0 }
function acharPedra({ rx, ry }: Linha, juntas: readonly number[], px: number, py: number): void {
  const a = Math.atan2(py / ry, px / rx)
  const volta = a <= 0 ? a + Math.PI * 2 : a < Math.PI / 2 ? Math.PI * 2 : Math.PI
  let i = 0
  while (i < juntas.length - 2 && juntas[i + 1] <= volta) i += 1
  const longe = Math.sqrt(px * px + py * py)
  ACHADA.i = i
  ACHADA.antes = (volta - juntas[i]) * longe
  ACHADA.depois = (juntas[i + 1] - volta) * longe
  ACHADA.rumo = volta
}

/** O tom da face e o da junta dela, vezes a sombra da pedra: ela olha contra a luz. */
const TOM_DA_FACE = 0.92
const TOM_DA_JUNTA = 0.55

/** A face do aro, do lado de baixo da tela: a mesma forma, mais baixa, com as juntas das pedras de cima. */
function porFaceDoAro(c: ContextoDoMovel, cena: Cena, aro: Aro, juntas: readonly number[], corpo: Forma, tons: TonsDaPedra): void {
  const [bx, by] = paraBaixo(c.giro).map((v) => v * aro.desce)
  const forma: Forma = { b: [corpo.b[0] + bx, corpo.b[1] + by, corpo.b[2] + bx, corpo.b[3] + by], d: (x, y) => corpo.d(x - bx, y - by) }
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    acharPedra(aro.dentro, juntas, x - bx, y - by - aro.dentro.y)
    let k = TOM_DA_FACE * (0.88 + 0.26 * hash(ACHADA.i, aro.sem, 4702)) + 0.16 * ruido(x * 0.36, y * 0.36 + aro.sem)
    k += (TOM_DA_JUNTA - k) * 0.85 * limitar(1.4 - Math.min(ACHADA.antes, ACHADA.depois), 0, 1)
    for (let q = 0; q < 3; q += 1) s[q] = tons[0][q] * k * aro.tom
  }
  cena.partes.push(c.peca(forma, liso(tons[0]), { bisel: 0, contorno: 0.16, semente: 1 + (aro.sem % 997), textura }))
}

/** A inclinação do chanfro de uma pedra rente (px por px), e quanto do grão e do pontilhado do motor fica nela. */
const QUEDA = 0.85
const GRAO = 0.5
const PONTILHADO = 0.28

/** O aro do fundo: cada pedra com o tom dela, o chanfro nas quatro beiras, a junta escura e a beira de dentro desencontrada. */
function texturaMiuda(c: ContextoDoMovel, aro: Aro, juntas: readonly number[], tons: TonsDaPedra): Textura {
  const luz = luzNaCoisa(c.giro, 0)
  const { fora, dentro, sem } = aro
  const daPedra = aro.pesos.map((_, i) => (hash(i, sem, 4704) - 0.5) * 0.8)
  const entra = aro.pesos.map((_, i) => aro.irregular * hash(i, sem, 4705))
  return (_u, _v, x, y, _p, s) => {
    const py = y - dentro.y
    acharPedra(dentro, juntas, x + 0.9 * ruido(x * 0.3, y * 0.3 + sem), py)
    const { i, antes, depois, rumo } = ACHADA
    const longe = Math.sqrt(x * x + py * py)
    const qf = Math.sqrt((x / fora.rx) ** 2 + (py / fora.ry) ** 2)
    const qd = Math.sqrt((x / dentro.rx) ** 2 + (py / dentro.ry) ** 2)
    const daFora = (1 - qf) * (longe / qf)
    const daDentro = (qd - 1) * (longe / qd) - entra[i]
    const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
    const menor = Math.min(antes, depois, daFora, daDentro)
    // Para onde a beira mais perto olha: uma junta, a de fora ou a de dentro.
    const [nx, ny] = menor === antes ? [si, -co] : menor === depois ? [-si, co] : menor === daFora ? [co, si] : [-co, -si]
    const naBeira = limitar((aro.chanfro + 0.6 - menor) * 1.4, 0, 1)
    const doTampo = TOM_DO_TAMPO + daPedra[i] + 0.4 * ruido(x * 0.12 + sem, y * 0.12)
    porTom(s, tons, doTampo + (tomDoPlano(luz, -nx * QUEDA, -ny * QUEDA) - doTampo) * naBeira, aro.tom)
    const junta = limitar(1.3 - Math.min(antes, depois, daDentro + 0.6), 0, 1)
    for (let q = 0; q < 3; q += 1) s[q] *= 1 - 0.46 * junta
  }
}

/** Põe um aro na cena: a face, o fundo escuro das juntas e as pedras, dos pés para a chave. */
export function porAro(c: ContextoDoMovel, cena: Cena, aro: Aro, tons: TonsDaPedra): void {
  const n = aro.pesos.length
  const juntas = juntasDaLinha({ y: aro.fora.y, rx: (aro.fora.rx + aro.dentro.rx) / 2, ry: (aro.fora.ry + aro.dentro.ry) / 2 }, aro.pesos)
  const corpo = formaDoAro(aro, juntas, 0.9)
  if (aro.desce > 0) porFaceDoAro(c, cena, aro, juntas, corpo, tons)
  const projeta = { dist: aro.sombra, forca: 0.44, suave: 2.2 }
  if (aro.miudo === true) {
    cena.partes.push(c.peca(corpo, liso(tons[1]), { bisel: 0, contorno: 0.16, semente: 3, textura: texturaMiuda(c, aro, juntas, tons), projeta }))
    return
  }
  cena.partes.push(c.peca(corpo, liso(vezes(tons[0], 0.6 * aro.tom)), { bisel: 0, contorno: 0, semente: 3, projeta }))
  const [de, ate] = aro.faltam ?? [n + 1, n + 1]
  const ordem = Array.from({ length: n }, (_, i) => i).filter((i) => i < de || i >= ate).sort((p, q) => Math.abs(q - (n - 1) / 2) - Math.abs(p - (n - 1) / 2))
  for (const i of ordem) {
    const p = pedraDoAro(aro, juntas, i)
    const sem = aro.sem + i * 7
    const chave = aro.chave > 0 && i === (n - 1) / 2
    const { lascas, riscos } = gastoDaPedra(p.a, p.b, sem, luzNaCoisa(c.giro, p.ang), tons, aro.gasto)
    // O lado que ficou no ar quando a vizinha caiu: a quebra, larga e áspera.
    const partidos = i === de - 1 ? [3] : i === ate ? [0] : undefined
    porPedraTalhada(c, cena, {
      ...p,
      tons,
      mat: c.m.pedra,
      sem,
      tom: aro.tom * (0.95 + 0.1 * hash(i, aro.sem, 4703)) * (chave ? 1.04 : 1),
      luz: chave ? 0.22 : 0.1,
      chanfro: aro.chanfro * (chave ? 1.15 : 1),
      canto: 1.1,
      roida: 0.5,
      partidos,
      larguraDaQuebra: 4.4,
      lascas,
      riscos: [...riscos, ...(aro.riscos?.(p, i) ?? [])],
      projeta: { dist: chave ? 3 : 1.5, forca: 0.38, suave: chave ? 1.4 : 0.9 },
    })
  }
}

// ---------- o gasto, o sulco e o musgo ----------

/** As lascas e a racha de uma pedra de meios lados (a, b). `quanto` 1 = o de sempre; 0 = pedra nova. */
export function gastoDaPedra(a: number, b: number, sem: number, luz: Ponto, tons: TonsDaPedra, quanto = 1): { lascas: Lasca[]; riscos: Risco[] } {
  const h = (k: number): number => hash(sem, k, 4711)
  const k = Math.min(1.35, Math.min(a, b) / 9)
  const lascas: Lasca[] = []
  if (h(1) < 0.55 * quanto) lascas.push({ x: (h(2) - 0.5) * a, y: -b, rumo: -Math.PI / 2, meia: (2.6 + 3 * h(3)) * k, fundo: (1.8 + 2.2 * h(4)) * k })
  if (h(5) < 0.5 * quanto) lascas.push({ x: (h(6) - 0.5) * a, y: b, rumo: Math.PI / 2, meia: (2.4 + 2.6 * h(7)) * k, fundo: (1.6 + 2 * h(8)) * k })
  if (h(9) < 0.42 * quanto) {
    const [sx, sy] = [h(10) < 0.5 ? -1 : 1, h(11) < 0.5 ? -1 : 1]
    lascas.push({ x: sx * a * 0.96, y: sy * b * 0.96, rumo: Math.atan2(sy, sx), meia: 5 * k, fundo: 3.6 * k })
  }
  if (Math.min(a, b) < 6 || h(12) > 0.4 * quanto) return { lascas, riscos: [] }
  const [de, vai] = [h(13) < 0.5 ? -1 : 1, h(14) < 0.5 ? -1 : 1]
  const x = (h(15) - 0.5) * 0.8 * a
  return { lascas, riscos: [racha([[x, de * b], [x + vai * 0.16 * a, de * b * 0.6], [x + vai * 0.04 * a, de * b * 0.3], [x + vai * 0.32 * a, de * b * (0.05 - 0.35 * h(16))]], luz, tons, 0.42)] }
}

/** Um sulco aberto a ponteiro: `longe` = a distância do ponto até a linha dele. O fundo é escuro e o lábio de lá da luz, claro. */
export function sulco(longe: (px: number, py: number) => number, [lx, ly]: Ponto, tons: TonsDaPedra, m: number, forca = 0.62): Risco {
  const l = Math.hypot(lx, ly) || 1
  const [ox, oy] = [(lx / l) * (m + 0.6), (ly / l) * (m + 0.6)]
  const fundo = vezes(tons[0], 0.72)
  return (px, py, s, escala) => {
    s[3] += 0.13 * traco(longe(px + ox, py + oy), 0.55, escala)
    tingir(s, fundo, forca * traco(longe(px, py), m, escala))
  }
}

/** O musgo em tufos, com a força `k` (0 a 1). Pontilhado fino, ele lia como chuvisco na pedra. */
function porMusgo(px: number, py: number, s: Float32Array, sem: number, k: number): void {
  const tufo = limitar(ruido(px * 0.4 + sem * 3.1, py * 0.4) * 3.6 + 0.5, 0, 1)
  tingir(s, misturar(MUSGO_FUNDO, MUSGO_CLARO, tufo), k)
  s[3] += ruido(px * 0.95 + sem, py * 0.95) * 0.12 * k
}

/** Uma mancha de musgo de beira comida, no lugar da pedra. */
export function musgo(x: number, y: number, raio: number, sem: number, forca = 0.84): Risco {
  return (px, py, s) => {
    const dx = px - x
    const dy = py - y
    const longe = Math.sqrt(dx * dx + dy * dy) / raio
    if (longe > 1.6) return
    const k = 1 - longe + ruido(px * 0.22 + sem, py * 0.22) * 1.3 + ruido(px * 0.55, py * 0.55 + sem) * 0.5
    if (k > 0) porMusgo(px, py, s, sem, Math.min(1, k * 3) * forca)
  }
}

/** O limo que sobe pela beira de dentro de uma pedra do aro (+y do lugar dela), `ate` px de altura. */
export function limoNaBeira(b: number, ate: number, sem: number, forca = 0.8): Risco {
  return (px, py, s) => {
    const k = (py - b + ate) / ate + ruido(px * 0.24 + sem, py * 0.24) * 1.2 + ruido(px * 0.55, py * 0.55 + sem) * 0.4
    if (k > 0) porMusgo(px, py, s, sem, Math.min(1, k * 2.2) * forca)
  }
}

// ---------- o escuro da boca ----------

export interface Boca {
  /** A linha de dentro do último aro. */
  readonly vao: Linha
  /** De que altura (y) para baixo o escuro começa a sumir, e em quantos px. */
  readonly desde: number
  readonly some: number
  /** Quanto o leque abre, em px por px que ele avança. */
  readonly abre: number
}

/** O vão quase preto e o leque escuro que sai dele por cima do chão: é ele que diz que a passagem continua coberta. */
export function porEscuroDaBoca(c: ContextoDoMovel, cena: Cena, { vao, desde, some, abre }: Boca): void {
  const larga = vao.rx + 4 + some * (abre + 0.5)
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const daLinha = y - vao.y
    // Quanto o ponto está para o lado do leque, e em quantos px a beira some ali: na linha da parede o escuro é cortado
    // rente, e vai amaciando conforme sai. Atrás da linha quem corta é o aro; onde ele caiu, o escuro acaba logo.
    const paraOLado = daLinha < 0 ? (Math.sqrt((x / vao.rx) ** 2 + (daLinha / vao.ry) ** 2) - 1) * vao.ry : Math.abs(x) - vao.rx * 0.97 - daLinha * abre
    const frente = 1 - Math.max(0, y - desde) / some
    if (frente >= 1 && paraOLado <= 0) return
    const lado = 1 - paraOLado / (daLinha < 0 ? 6 : 5 + 0.75 * daLinha)
    if (frente < -0.2 || lado <= 0) {
      s[5] = 0
      return
    }
    // A beira do escuro é desmanchada: lisa, ela lia como um degradê de computador.
    const k = frente + ruido(x * 0.07, y * 0.07 + 3) * 0.2 * limitar((y - desde) / 12, 0, 1)
    // Fecha depressa perto da boca e acaba comprido: cortado logo, o escuro lia como tapete na entrada.
    s[5] = k <= 0 ? 0 : Math.min(1, 1.02 * k ** 1.8) * passoSuave(0, 1, lado)
  }
  cena.partes.push(c.peca(caixa(-larga, vao.y - vao.ry * 1.15, larga, desde + some * 1.1), liso(ESCURO_DA_BOCA), { bisel: 0, contorno: 0, semente: 310, textura }))
}

// ---------- as lajes do chão ----------

/** Uma fileira de lajes: de que y a que y e onde ela começa, as juntas de lado e onde acaba (px). */
export interface Fileira {
  readonly y0: number
  readonly y1: number
  readonly xs: readonly number[]
}

/** Meia junta entre duas lajes, o chanfro e o canto gasto delas (px). */
const JUNTA_DA_LAJE = 0.95
const CHANFRO_DA_LAJE = 1.35
const CANTO_DA_LAJE = 2.6

/**
 * O calçamento da entrada: as fileiras de lajes, rentes, sobre a mesma cama escura. É uma peça só: soltas, as lajes liam como
 * ladrilhos largados no chão, e custavam mais que o arco. As fileiras vêm de cima para baixo.
 */
export function porCalcada(c: ContextoDoMovel, cena: Cena, fileiras: readonly Fileira[], tons: TonsDaPedra, sem: number, riscos: readonly Risco[] = []): void {
  const luz = luzNaCoisa(c.giro, 0)
  const grao = texturaDaClasse('pedra')
  const [esquerda, direita, cima, baixo] = ([[-1, 0], [1, 0], [0, -1], [0, 1]] as const).map(([nx, ny]) => tomDoPlano(luz, -nx * QUEDA, -ny * QUEDA))
  const daLaje = fileiras.map(({ xs }, f) => xs.map((_, k) => ({ tom: (hash(f * 16 + k, sem, 4721) - 0.5) * 0.9, quente: (hash(f * 16 + k, sem, 4722) - 0.5) * 0.06 })))
  const junta: Rgb = [tons[0][0] * 0.62, tons[0][1] * 0.6, tons[0][2] * 0.56]
  const fim = (xs: readonly number[]): number => xs[xs.length - 1]
  const b: Forma['b'] = [Math.min(...fileiras.map((f) => f.xs[0])) - 1, fileiras[0].y0 - 1, Math.max(...fileiras.map((f) => fim(f.xs))) + 1, fileiras[fileiras.length - 1].y1 + 1]
  const forma: Forma = {
    b,
    d(x, y) {
      let d = 99
      for (const { y0, y1, xs } of fileiras) d = Math.min(d, Math.max(xs[0] - x, x - fim(xs), y0 - y, y - y1))
      return d > 3 || d < -4 ? d : d + 0.5 + 1.6 * ruido(x * 0.17 + sem, y * 0.17)
    },
  }
  cena.sombras.push({ forma, z: 2.2, solta: true, forca: 0.3, suave: 1.6 })
  const textura: Textura = (u, v, x, y, p, s, escala) => {
    if (grao !== null) grao(u, v, x, y, p, s, escala)
    s[3] *= GRAO
    s[6] *= PONTILHADO
    const torto = 1.4 * ruido(x * 0.15 + sem, y * 0.15)
    const wx = x + torto
    const wy = y - torto
    let f = 0
    while (f < fileiras.length - 1 && wy > fileiras[f].y1) f += 1
    const { y0, y1, xs } = fileiras[f]
    let k = 0
    while (k < xs.length - 2 && xs[k + 1] <= wx) k += 1
    const de = wx - xs[k]
    const ate = xs[k + 1] - wx
    const alto = wy - y0
    const pe = y1 - wy
    const aoLado = Math.min(de, ate)
    const aoPrumo = Math.min(alto, pe)
    const cx = Math.max(0, CANTO_DA_LAJE - aoLado)
    const cy = Math.max(0, CANTO_DA_LAJE - aoPrumo)
    const naBeira = (cx > 0 && cy > 0 ? CANTO_DA_LAJE - Math.sqrt(cx * cx + cy * cy) : Math.min(aoLado, aoPrumo)) - JUNTA_DA_LAJE
    const { tom, quente } = daLaje[f][k]
    const doTampo = TOM_DO_TAMPO - 0.1 + tom + 0.56 * ruido(x * 0.085 + sem, y * 0.085)
    const doLado = aoLado < aoPrumo ? (de < ate ? esquerda : direita) : alto < pe ? cima : baixo
    porTom(s, tons, doTampo + (doLado - doTampo) * limitar((CHANFRO_DA_LAJE - naBeira) * escala + 0.5, 0, 1), 1)
    s[0] *= 1 + quente
    s[2] *= 1 - quente
    tingir(s, junta, limitar(0.5 - naBeira * escala, 0, 1))
    for (const risco of riscos) risco(x, y, s, escala)
    semEstourar(s)
  }
  cena.partes.push(c.peca(forma, c.m.pedra, { tabua: 0, bisel: 0, contorno: 0.12, semente: 1 + (sem % 997), textura }))
}

// ---------- a sombra comprida ----------

/** O contorno convexo dos pontos, na ordem da volta. */
function envoltoria(pontos: readonly Ponto[]): Ponto[] {
  const ordem = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const metade = (lista: readonly Ponto[]): Ponto[] => {
    const volta: Ponto[] = []
    for (const p of lista) {
      while (volta.length >= 2) {
        const [o, a] = [volta[volta.length - 2], volta[volta.length - 1]]
        if ((a[0] - o[0]) * (p[1] - o[1]) - (a[1] - o[1]) * (p[0] - o[0]) > 0) break
        volta.pop()
      }
      volta.push(p)
    }
    volta.pop()
    return volta
  }
  return [...metade(ordem), ...metade([...ordem].reverse())]
}

/**
 * A sombra no chão de uma coisa alta de contorno convexo, já arrastada até onde cai a do alto dela. O motor arrasta sozinho,
 * mas pergunta a distância vinte vezes por pixel: numa peça de duas casas de altura, era metade do tempo.
 */
export function sombraComprida(c: ContextoDoMovel, pontos: readonly Ponto[], z: number, forca = 0.3, suave = 2.4): Sombra {
  const [dx, dy] = noObjeto(SOMBRA_X * z, SOMBRA_Y * z, quartosDoGiro(c.giro))
  return { forma: contornoDaPedra(envoltoria([...pontos, ...pontos.map(([x, y]): Ponto => [x + dx, y + dy])]), 0), z: 0, solta: true, forca, suave }
}
