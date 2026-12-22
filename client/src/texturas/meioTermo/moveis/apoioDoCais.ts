/**
 * APOIO DO CAIS (22/12/2026, família "Cais de madeira" do item 16 do goal): a tora em pé, a tábua torta e a corda, que o
 * cais de tábuas tortas e o poste de tora dividem. Assim o poste avulso casa com as estacas do cais.
 *
 * A TORA é vista bem de cima: só o topo serrado, cor de palha, e uma nesga de casca em volta, mais larga de um lado. O
 * que diz "madeira cortada" é o fio só, em espiral, do miolo até a casca; em círculos fechados ela lia como alvo.
 *
 * A TÁBUA é um polígono com a beira e as pontas tortas, com três ou quatro fios de veio, o prego em cima de cada viga e a
 * ferrugem escorrida. A luz sai do chanfro: nenhum contorno é riscado.
 *
 * AS DUAS VISTAS SAEM DO MESMO DESENHO (perfil `{ modo: 'derivado', propria: true }`): na 3/4 cada camada sobe na tela a
 * altura dela, na mesma ordem de cima, e a tora ganha o lado. O derivado comum tapava metade do tabuado.
 */
import { hash, misturar, passoSuave, rgb, type Rgb } from '../../ruido'
import { barra, cadeia, capsula, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Textura } from './motor'
import { NEVE_NA_SOMBRA } from './caixoteNevado'
import { PREGO, type ContextoDoMovel } from './contexto'
import { mancha } from './apoioDosCaixotes'
import { desgirado } from './pedraLapidada'

const VOLTA = Math.PI * 2
/** De que lado vem a luz, no chão (a do motor). */
export const LUZ: Ponto = [-0.79, -0.61]

export const liso = (cor: Rgb): MaterialDaPeca => ({ classe: 'liso', rgb: cor })

// ---------- as cores ----------

/** O topo serrado, o fio da espiral, o miolo e a racha. */
export const PALHA = rgb('#dac79f')
export const FIO = rgb('#a97a4f')
const RACHA = rgb('#6d4c33')
/** O cinza que o tempo e o sal põem na madeira: no topo da tora e na tábua. */
const CINZA_DO_TOPO = rgb('#a69d8a')
export const CINZA_DA_TABUA = rgb('#8a857a')
const FERRUGEM = rgb('#74452b')
/** Por dentro da madeira que quebrou. */
const CERNE = rgb('#c9ab79')
/** O limo que a água deixa na ponta das tábuas. */
const LIMO = rgb('#69714c')
/** O escuro do cais: pardo frio. Com o da nogueira, as vigas e a casca avermelhavam. */
export const ESCURO_DO_CAIS = rgb('#4b4038')
const CORDA_CLARA = rgb('#c3af82')
const CORDA_ESCURA = rgb('#866d49')

function porCor(s: Float32Array, cor: Rgb, quanto: number): void {
  for (let q = 0; q < 3; q += 1) s[q] += (cor[q] - s[q]) * quanto
}

// ---------- o jeito e a altura na tela ----------

/** A semente `sem` no jeito deste objeto (`c.variante`, que sai do id dele): duas peças iguais lado a lado não saem cópia. */
export const doJeito = (c: ContextoDoMovel, sem: number): number => sem + c.variante * 1009

/** Quanto sobe na tela o que está à altura `z` (px), no referencial do móvel: nada de cima, `z` para o alto na 3/4. */
export function sobe(c: ContextoDoMovel, z: number): Ponto {
  return c.vista === 'tres-quartos' ? (desgirado(0, -z, c.giro) as Ponto) : [0, 0]
}

// ---------- a roda torta ----------

/** Um contorno torto em volta de um meio: o raio de cada rumo sai de uma tabela. */
export interface Roda {
  readonly x: number
  readonly y: number
  readonly maior: number
  /** O raio no rumo `teta` (de -π a π). */
  em(teta: number): number
}

const PONTOS_DA_RODA = 128

export function rodaTorta(x: number, y: number, raio: (teta: number) => number): Roda {
  const T = new Float32Array(PONTOS_DA_RODA + 1)
  let maior = 0
  for (let i = 0; i <= PONTOS_DA_RODA; i += 1) {
    T[i] = raio((i / PONTOS_DA_RODA) * VOLTA - Math.PI)
    maior = Math.max(maior, T[i])
  }
  return {
    x,
    y,
    maior,
    em(teta) {
      const f = ((teta + Math.PI) / VOLTA) * PONTOS_DA_RODA
      const i = Math.min(PONTOS_DA_RODA - 1, Math.max(0, Math.floor(f)))
      return T[i] + (T[i + 1] - T[i]) * (f - i)
    },
  }
}

/** Longe da roda (px) a distância não precisa ser a certa. */
const LONGE = 8

function formaDaRoda(r: Roda): Forma {
  const { x: cx, y: cy, maior } = r
  return {
    b: [cx - maior, cy - maior, cx + maior, cy + maior],
    d(x, y) {
      const dx = x - cx
      const dy = y - cy
      const longe = Math.sqrt(dx * dx + dy * dy)
      return longe > maior + LONGE ? longe - maior : longe - r.em(Math.atan2(dy, dx))
    },
  }
}

/** Um disco, de conta barata. */
function disco(cx: number, cy: number, raio: number): Forma {
  return { b: [cx - raio, cy - raio, cx + raio, cy + raio], d: (x, y) => Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)) - raio }
}

/** As ondas do contorno de uma tora: quantas em volta e quanto cada uma entra, em fração do raio. */
const ONDAS: readonly (readonly [number, number])[] = [[2, 0.042], [3, 0.022], [4, 0.014], [7, 0.008], [11, 0.006]]

function tortoDaTora(sem: number): (teta: number) => number {
  const ondas = ONDAS.map(([k, a]) => [k, a * (0.6 + 0.8 * hash(k, sem, 1001)), hash(k, sem, 1002) * VOLTA] as const)
  return (teta) => ondas.reduce((soma, [k, a, f]) => soma + a * Math.cos(k * teta + f), 0)
}

// ---------- a forma guardada em grade ----------

const FOLGA_DA_GRADE = 3

/**
 * Mede a forma uma vez numa grade de `passo` px e depois só lê dela. A tábua lascada é um polígono de muitos lados e a neve
 * é a soma de dezenas de pedaços: medidos a cada ponto da imagem, eram o maior peso do cais.
 */
export function emGrade(f: Forma, passo: number): Forma {
  const x0 = f.b[0] - FOLGA_DA_GRADE
  const y0 = f.b[1] - FOLGA_DA_GRADE
  const W = Math.ceil((f.b[2] - x0 + FOLGA_DA_GRADE) / passo) + 2
  const H = Math.ceil((f.b[3] - y0 + FOLGA_DA_GRADE) / passo) + 2
  const T = new Float32Array(W * H)
  for (let j = 0; j < H; j += 1) for (let i = 0; i < W; i += 1) T[j * W + i] = f.d(x0 + i * passo, y0 + j * passo)
  return {
    b: f.b,
    d(x, y) {
      const gx = Math.min(W - 1.001, Math.max(0, (x - x0) / passo))
      const gy = Math.min(H - 1.001, Math.max(0, (y - y0) / passo))
      const i = Math.floor(gx)
      const j = Math.floor(gy)
      const k = j * W + i
      const fx = gx - i
      const cima = T[k] + (T[k + 1] - T[k]) * fx
      return cima + (T[k + W] + (T[k + W + 1] - T[k + W]) * fx - cima) * (gy - j)
    },
  }
}

// ---------- a tora em pé ----------

export interface Tora {
  /** O meio do topo e o raio até a casca (px do protótipo). */
  readonly x: number
  readonly y: number
  readonly raio: number
  /** A altura do topo até o chão (px). */
  readonly altura: number
  /** Quanto o topo passa do que está encostado nele, em px: a sombra que ela faz no tabuado. */
  readonly degrau?: number
  readonly casca: MaterialDaPeca
  readonly sem: number
  /** De 0 a 1: o topo cinza e rachado do tempo. */
  readonly velha?: number
  /** Para onde o topo saiu do pé, em px: a tora que pende mostra a casca do outro lado. */
  readonly pende?: Ponto
  /** Na 3/4, de que altura (px) para cima ela é pintada: o que fica embaixo do tabuado é do `porPe`. */
  readonly de?: number
}

/** A grossura da casca em fração do raio, e o quanto ela engrossa de um lado e some do outro. */
const CASCA = 0.15
const CASCA_DE_UM_LADO = 0.55
/** Px do protótipo entre uma volta e outra da espiral, e entre quantas voltas ela fica. */
const PASSO_DA_ESPIRAL = 4.7
const VOLTAS: Ponto = [2, 3.2]

/** A casca vista de topo: chapas mais claras e mais escuras em volta, com uma fenda entre elas. */
function texDaCasca(cx: number, cy: number): Textura {
  return (_u, _v, x, y, p, s) => {
    const dx = x - cx
    const dy = y - cy
    const l = Math.sqrt(dx * dx + dy * dy) || 1
    const a = dx / l
    const b = dy / l
    const fenda = ruido(a * 7.3 + p.sv, b * 7.3 + p.su)
    s[3] += ruido(a * 3.2 + p.su, b * 3.2 + p.sv) * 0.5 - 0.34 * passoSuave(-0.08, -0.22, fenda)
  }
}

/** O topo serrado: a espiral de um fio só, o miolo, o claro junto à casca, as rachas e o cinza do tempo. */
export function texDoTopo(topo: Roda, sem: number, velha: number, luz: Ponto): Textura {
  const R = topo.maior
  const voltas = Math.min(VOLTAS[1], Math.max(VOLTAS[0], R / PASSO_DA_ESPIRAL))
  const lado = hash(1, sem, 1011) < 0.5 ? -1 : 1
  const fase = hash(2, sem, 1011)
  // A árvore cresceu mais de um lado: o miolo fica fora do meio.
  const rumo = hash(3, sem, 1011) * VOLTA
  const mx = topo.x + Math.cos(rumo) * R * 0.14
  const my = topo.y + Math.sin(rumo) * R * 0.14
  // De fora para dentro: o rumo, até onde entra e a meia largura na beira.
  const rachas = Array.from({ length: velha > 0.5 ? 4 : 2 }, (_, k) => [rumo + (k * 0.38 + 0.3 * hash(k, sem, 1012)) * VOLTA, (k === 0 ? 0.24 : 0.6) + 0.14 * hash(k, sem, 1013), (k === 0 ? 0.95 : 0.6) * (1 + 0.5 * velha)] as const)
  return (_u, _v, x, y, p, s) => {
    const dx = x - mx
    const dy = y - my
    const longe = Math.max(0.05, Math.sqrt(dx * dx + dy * dy))
    const teta = Math.atan2(dy, dx)
    const q = longe / topo.em(teta) + ruido(x * 0.16 + p.su, y * 0.16 + p.sv) * 0.09
    // O miolo é mais quente e a beira mais clara.
    porCor(s, FIO, 0.2 * passoSuave(0.62, 0.05, q))
    if (velha > 0) porCor(s, CINZA_DO_TOPO, velha * (0.45 + 0.5 * passoSuave(-0.1, 0.2, ruido(x * 0.13 + p.sv, y * 0.13 + p.su))))
    s[3] += 0.03 * passoSuave(0.7, 0.95, q) + ruido(x * 0.5 + p.su, y * 0.5) * 0.05
    // A luz passa devagar pelo topo, do lado dela para o outro.
    const paraALuz = ((x - topo.x) * luz[0] + (y - topo.y) * luz[1]) / R
    s[3] += 0.06 * paraALuz + (paraALuz > 0 ? 0.03 : 0.1) * paraALuz * passoSuave(0.86, 0.98, q)
    // A espiral: quanto falta para o fio, em px, conta a volta e o giro; assim ele tem a mesma grossura do miolo à beira.
    const f = q * voltas - (lado * teta) / VOLTA + fase
    const porPx = Math.sqrt((voltas / R) ** 2 + 1 / (VOLTA * longe) ** 2)
    const doFio = Math.abs(f - Math.round(f)) / porPx
    const meia = 0.5 + 0.34 * ruido(teta * 1.3 + p.su, longe * 0.2)
    porCor(s, FIO, 0.86 * passoSuave(meia + 0.45, meia - 0.25, doFio) * passoSuave(1.02, 0.9, q))
    if (longe < 1.5) porCor(s, RACHA, 0.7 * passoSuave(1.5, 0.5, longe))
    for (const [a, de, larga] of rachas) {
      if (q < de) continue
      let da = teta - a - ruido(longe * 0.34 + a, a * 3) * 0.3
      da -= Math.round(da / VOLTA) * VOLTA
      const meiaRacha = 0.12 + (larga * (q - de)) / (1 - de)
      porCor(s, RACHA, 0.88 * passoSuave(meiaRacha + 0.35, meiaRacha - 0.2, Math.abs(da) * longe))
    }
  }
}

/** A casca do lado da tora que pende, com as fendas correndo do pé ao topo. */
function texDaCascaAoLongo(ax: number, ay: number, ex: number, ey: number): Textura {
  return (_u, _v, x, y, p, s) => {
    const a = (x - ax) * ex + (y - ay) * ey
    const b = -(x - ax) * ey + (y - ay) * ex
    const fenda = ruido(b * 0.62 + p.su, a * 0.05 + p.sv)
    s[3] += ruido(b * 0.3 + p.sv, a * 0.09 + p.su) * 0.34 - 0.3 * passoSuave(-0.06, -0.2, fenda)
  }
}

/** Quanto a sombra de uma tora anda no tabuado, por px de degrau: o passo da sombra no chão. */
const PASSO_DA_SOMBRA = 0.36

/** O lado da tora entre as alturas `de` e `ate`. De cima só aparece na tora que pende. */
function porLado(c: ContextoDoMovel, cena: Cena, t: Tora, de: number, ate: number, projeta: number): void {
  const [px, py] = t.pende ?? [0, 0]
  const ponto = (z: number): Ponto => {
    const [sx, sy] = sobe(c, z)
    return [t.x + sx - px * (1 - z / t.altura), t.y + sy - py * (1 - z / t.altura)]
  }
  const [[ax, ay], [bx, by]] = [ponto(de), ponto(ate)]
  const l = Math.hypot(bx - ax, by - ay)
  if (l < 0.5) return
  cena.partes.push(c.peca(capsula(ax, ay, bx, by, t.raio * 0.94), liso(t.casca.rgb), {
    bisel: t.raio * 0.6,
    contorno: 0.2,
    tom: 0.84,
    textura: texDaCascaAoLongo(ax, ay, (bx - ax) / l, (by - ay) / l),
    semente: t.sem,
    projeta: projeta > 0 && c.vista === 'tres-quartos' ? { dist: projeta, forca: 0.4, suave: 1.5 } : undefined,
  }))
}

/** O pé da tora, do chão até `ate` px: na 3/4 vai antes do tabuado, que passa na frente dele. De cima, nada. */
export function porPe(c: ContextoDoMovel, cena: Cena, t: Tora, ate: number): void {
  if (c.vista === 'tres-quartos') porLado(c, cena, t, 0, ate, 0)
}

/** Põe a tora na cena. Devolve o contorno do topo serrado (para a neve e a corda saberem onde ele fica). */
export function porTora(c: ContextoDoMovel, cena: Cena, t: Tora): Roda {
  const { raio, sem, velha = 0, pende, degrau = 0, de = 0 } = t
  const [sx, sy] = sobe(c, t.altura)
  const x = t.x + sx
  const y = t.y + sy
  const torto = tortoDaTora(sem)
  const fora = rodaTorta(x, y, (teta) => raio * (1 + torto(teta)) * 0.95)
  // A nesga de casca é mais larga do lado em que a tora pende; sem pender, num lado sorteado.
  const cheio = pende !== undefined ? Math.atan2(-pende[1], -pende[0]) : hash(4, sem, 1011) * VOLTA
  const dentro = rodaTorta(x, y, (teta) => fora.em(teta) - Math.max(0.8, raio * CASCA * (1 + CASCA_DE_UM_LADO * Math.cos(teta - cheio))))
  // A sombra no chão é a da roda lisa: o torto da casca não aparece nela, e custava caro.
  const pe: Forma = pende === undefined ? disco(t.x, t.y, raio * 0.95) : capsula(t.x - pende[0], t.y - pende[1], t.x, t.y, raio * 0.94)
  cena.sombras.push(contato(pe, 0.32), { forma: pe, z: t.altura })
  porLado(c, cena, t, de, t.altura, degrau * PASSO_DA_SOMBRA)
  cena.partes.push(c.peca(formaDaRoda(fora), liso(t.casca.rgb), {
    bisel: Math.min(2.4, raio * 0.2),
    contorno: 0.2,
    textura: texDaCasca(x, y),
    semente: sem + 1,
    projeta: degrau > 0 && c.vista === undefined ? { dist: degrau * PASSO_DA_SOMBRA, forca: 0.4, suave: 1.5 } : undefined,
  }))
  const luz = desgirado(LUZ[0], LUZ[1], c.giro) as Ponto
  cena.partes.push(c.peca(formaDaRoda(dentro), liso(PALHA), { bisel: 0, contorno: 0.16, textura: texDoTopo(dentro, sem, velha, luz), semente: sem + 2, projeta: { dist: 0.6, forca: 0.24, suave: 0.6 } }))
  return dentro
}

// ---------- a corda ----------

/** Os pontos de uma volta (ou parte dela) em torno de (cx, cy), de um rumo ao outro, um pouco frouxa. */
export function voltaDeCorda(cx: number, cy: number, raio: number, de: number, ate: number, sem: number, frouxa = 0.03): Ponto[] {
  const n = Math.max(6, Math.round(Math.abs(ate - de) * 5))
  return Array.from({ length: n + 1 }, (_, i): Ponto => {
    const a = de + ((ate - de) * i) / n
    const r = raio * (1 + frouxa * Math.cos(2 * a + sem) + frouxa * 0.6 * Math.cos(3 * a + sem * 1.7))
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
  })
}

/** Os fios torcidos ao longo do caminho: cada um claro no meio e escuro onde encosta no vizinho. */
function texDaCorda(caminho: readonly Ponto[], raio: number): Textura {
  const ate = [0]
  for (let i = 1; i < caminho.length; i += 1) ate.push(ate[i - 1] + Math.hypot(caminho[i][0] - caminho[i - 1][0], caminho[i][1] - caminho[i - 1][1]))
  const passo = raio * 2.2
  return (_u, _v, x, y, _p, s) => {
    let menor = Infinity
    let aoLongo = 0
    let atraves = 0
    for (let i = 1; i < caminho.length; i += 1) {
      const [ax, ay] = caminho[i - 1]
      const dx = caminho[i][0] - ax
      const dy = caminho[i][1] - ay
      const l = ate[i] - ate[i - 1] || 1e-6
      const h = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (l * l)))
      const qx = x - ax - dx * h
      const qy = y - ay - dy * h
      const d2 = qx * qx + qy * qy
      if (d2 >= menor) continue
      menor = d2
      aoLongo = ate[i - 1] + h * l
      atraves = (qy * dx - qx * dy) / l
    }
    const f = aoLongo / passo + (atraves / raio) * 0.42
    const doMeio = Math.abs(f - Math.floor(f) - 0.5) * 2
    porCor(s, CORDA_CLARA, 0.8 * passoSuave(0.6, 0.1, doMeio))
    porCor(s, CORDA_ESCURA, 0.9 * passoSuave(0.6, 0.95, doMeio))
  }
}

/** Uma corda pelo caminho, por cima do que já está na cena. */
export function porCorda(c: ContextoDoMovel, cena: Cena, caminho: readonly Ponto[], raio: number, sem: number, degrau = 2): void {
  cena.partes.push(c.peca(cadeia(caminho, raio), c.m.corda ?? liso(rgb('#b49c6d')), { bisel: raio * 0.9, contorno: 0.2, textura: texDaCorda(caminho, raio), semente: sem, projeta: { dist: 0.5 + degrau * 0.3, forca: 0.36, suave: 0.8 } }))
}

// ---------- a tábua torta ----------

/** A ponta da tábua: cortada a serra, comida pelo tempo ou partida em lascas. */
export type Ponta = 'serrada' | 'gasta' | 'lascada'

interface Tabua {
  /** O meio dela, o rumo do comprimento (rad), o meio comprimento e a meia largura (px do protótipo). */
  readonly x: number
  readonly y: number
  readonly ang: number
  readonly meio: number
  readonly meia: number
  readonly cor: Rgb
  readonly sem: number
  readonly pontas?: readonly [Ponta, Ponta]
  /** Onde ela cruza as vigas (px a partir do meio, ao longo): um par de pregos em cada uma. */
  readonly pregos?: readonly number[]
  /** A altura do tampo dela até o chão (px) e quanto ela passa do que está embaixo. */
  readonly altura: number
  readonly degrau?: number
  /** Pregada há pouco: quase sem veio nem ferrugem. */
  readonly nova?: boolean
}

/** O desenho da ponta: pares [de través (-1 a 1), quanto falta para o comprimento cheio, em px]. */
function pontaDaTabua(ponta: Ponta, meia: number, sem: number, k: number): Ponto[] {
  const sorte = (i: number): number => hash(i + k * 13, sem, 1021)
  const enviesa = (sorte(0) - 0.5) * meia * 0.4
  if (ponta === 'serrada') return [[-1, Math.max(0, enviesa)], [1, Math.max(0, -enviesa)]]
  if (ponta === 'gasta') {
    // Quinas comidas; o entalhe no meio só em algumas: em todas, a ponta virava um M repetido.
    const entalhe = sorte(1) < 0.36 ? 1 + 1.8 * sorte(3) : 0.35
    const onde = -0.4 + 0.8 * sorte(5)
    return [[-1, 1.2 + 2 * sorte(2)], [-0.62, Math.max(0, enviesa)], [onde, entalhe], [0.66, Math.max(0, -enviesa)], [1, 1.2 + 2 * sorte(4)]]
  }
  // A fibra corre com o veio: tiras de larguras desiguais, cada uma acaba num comprimento e enviesada. Em dentes iguais ela virava garfo.
  const cortes = [-1, -0.42 + 0.34 * sorte(6), 0.22 + 0.36 * sorte(7), 1]
  const fundo = meia * (0.9 + 0.7 * sorte(8))
  const ordem = sorte(9) < 0.5 ? [0, 0.62, 0.24] : [0.4, 0, 0.8]
  return ordem.flatMap((falta, i): Ponto[] => {
    const bico = meia * (0.18 + 0.4 * sorte(10 + i))
    const paraLa = sorte(14 + i) < 0.5
    return [[cortes[i] + (i === 0 ? 0 : 0.05), fundo * falta + (paraLa ? bico : 0)], [cortes[i + 1] - (i === 2 ? 0 : 0.05), fundo * falta + (paraLa ? 0 : bico)]]
  })
}

/** Quanto a beira da tábua entra, no máximo, em fração da meia largura. */
const ENTRADA_DA_BEIRA = 0.13

/** A tábua no eixo dela, de volta à origem: `a` corre com o veio, `b` atravessa. */
function formaDaTabua(t: Tabua): Forma {
  const { meio, meia, sem } = t
  const co = Math.cos(t.ang)
  const si = Math.sin(t.ang)
  const [p0, p1] = (t.pontas ?? ['serrada', 'serrada']).map((ponta, k) => pontaDaTabua(ponta, meia, sem, k))
  const beira = (i: number): number => meia * (1 - ENTRADA_DA_BEIRA * hash(i, sem, 1031))
  const contorno = emGrade(poligono([
    ...p0.map(([b, falta]): Ponto => [-meio + falta, b * meia]),
    [-meio * 0.34, beira(1)],
    [meio * 0.32, beira(2)],
    ...p1.map(([b, falta]): Ponto => [meio - falta, b * meia]).reverse(),
    [meio * 0.32, -beira(3)],
    [-meio * 0.34, -beira(4)],
  ]), 1)
  const bx = Math.abs(co) * meio + Math.abs(si) * meia
  const by = Math.abs(si) * meio + Math.abs(co) * meia
  return {
    b: [t.x - bx, t.y - by, t.x + bx, t.y + by],
    d: (x, y) => contorno.d((x - t.x) * co + (y - t.y) * si, (y - t.y) * co - (x - t.x) * si),
  }
}

const FORCA_DO_VEIO = 0.17
/** Px entre um fio de veio e outro. */
const VAO_DO_VEIO = 3.7

function texDaTabua(t: Tabua, pregos: readonly Ponto[], luz2: Ponto): Textura {
  const { meio, meia, sem, nova = false } = t
  const co = Math.cos(t.ang)
  const si = Math.sin(t.ang)
  const fios = Math.max(2, Math.round((meia * 2) / VAO_DO_VEIO))
  const passo = (meia * 2) / fios
  const desvio = Array.from({ length: fios + 4 }, (_, k) => (hash(k, sem, 1044) - 0.5) * passo * 0.5)
  const no: Ponto | null = hash(1, sem, 1041) < 0.36 ? [(hash(2, sem, 1041) - 0.5) * meio * 1.3, (hash(3, sem, 1041) < 0.5 ? -1 : 1) * meia * 0.36] : null
  const raioDoNo = Math.min(1.8, meia * 0.24)
  const pontas = t.pontas ?? ['serrada', 'serrada']
  /** A racha de cada ponta: por onde entra, até onde vai e para que lado pende. Nem toda ponta rachou. */
  const rachas = [0, 1].map((k) => (nova || hash(k, sem, 1042) > 0.62 ? null : [(hash(k, sem, 1045) - 0.5) * meia * 1.1, 4 + 15 * hash(k, sem, 1043) ** 1.6, (hash(k, sem, 1046) - 0.5) * 0.16] as const))
  const limo = [0, 1].map((k) => (nova ? 0 : 0.55 * passoSuave(0.66, 0.9, hash(k, sem, 1047))))
  const veio = FORCA_DO_VEIO * (nova ? 0.6 : 1)
  // O prego é pintado, e não peça: são dezenas num cais, e cada peça a mais pesava.
  const luzNaTabua: Ponto = [luz2[0] * co + luz2[1] * si, luz2[1] * co - luz2[0] * si]
  return (_u, _v, x, y, p, s) => {
    const dx = x - t.x
    const dy = y - t.y
    const a = dx * co + dy * si
    const b = dy * co - dx * si
    // O veio anda em onda larga e abre em volta do nó.
    let f = b + ruido(a * 0.03 + p.su, 3.1) * meia * 0.7
    if (no !== null) {
      const da = (a - no[0]) / (raioDoNo * 3.6)
      if (da < 2.2 && da > -2.2) {
        const db = b - no[1]
        f -= (db < 0 ? -1 : 1) * raioDoNo * Math.exp(-da * da - Math.abs(db) / (raioDoNo * 1.8))
      }
    }
    let luz = ruido(f * 0.36 + p.sv, a * 0.013 + p.su) * 0.21 + ruido(a * 0.13 + p.su, f * 1.4 + p.sv) * 0.07
    const g = (f + meia) / passo + 2
    const k = Math.floor(g)
    const longe = ((g - k - 0.5) * passo + (desvio[k] ?? 0)) / 0.55
    if (longe < 2 && longe > -2) luz -= veio * Math.max(0, 0.66 + ruido(a * 0.055 + k * 17 + p.su, k * 5 + p.sv) * 1.6) * Math.exp(-longe * longe)
    if (no !== null) {
      const na = (a - no[0]) / 1.35
      const nb = b - no[1]
      const r2 = (na * na + nb * nb) / (raioDoNo * raioDoNo)
      if (r2 < 1.4) {
        porCor(s, RACHA, 0.55 * passoSuave(1.3, 0.5, r2))
        luz -= 0.1 * passoSuave(0.5, 1, r2)
      }
    }
    // O meio é gasto pelos pés; nas pontas, o cinza da maresia, o limo, a racha que entra e, na que quebrou, a madeira clara de dentro.
    const ponta = a < 0 ? 0 : 1
    const ate = meio - Math.abs(a)
    if (!nova) luz += 0.05 * passoSuave(0.75, 0.2, Math.abs(a) / meio)
    if (ate < BEIRA_DO_MAR) {
      const t1 = 1 - Math.max(0, ate) / BEIRA_DO_MAR
      if (!nova) porCor(s, CINZA_DA_TABUA, 0.4 * t1)
      if (limo[ponta] > 0) porCor(s, LIMO, limo[ponta] * passoSuave(0.1, 0.7, t1 + ruido(a * 0.2 + p.sv, b * 0.26 + p.su) * 0.9))
      if (pontas[ponta] === 'lascada') porCor(s, CERNE, 0.6 * passoSuave(meia * 2, meia * 0.7, ate + ruido(b * 0.9 + p.su, a * 0.1) * meia))
    }
    const racha = rachas[ponta]
    if (racha !== null && ate < racha[1]) {
      const fundo = Math.max(0, ate) / racha[1]
      luz -= 0.42 * passoSuave(0.5, 0.05, Math.abs(f - racha[0] - racha[2] * ate) - 0.55 * (1 - fundo))
    }
    s[3] += luz
    for (const [pa, pb] of pregos) {
      const da = a - pa
      if (da > 12 || da < -6) continue
      const db = b - pb
      const escorrida = Math.exp(-((da / (da > 0 ? 6 : 3)) ** 2) - (db * db) / 2.25)
      if (escorrida > 0.03) porCor(s, FERRUGEM, 0.5 * escorrida)
      const daCabeca = da * da + db * db
      if (daCabeca > 6) continue
      // A cabeça batida: a sombra dela para longe da luz, o aço escuro e a ponta de claro do lado da luz.
      const paraALuz = da * luzNaTabua[0] + db * luzNaTabua[1]
      s[3] -= 0.3 * passoSuave(1.7, 0.9, Math.sqrt(daCabeca + 0.5 + 1.4 * paraALuz))
      const cabeca = passoSuave(RAIO_DO_PREGO + 0.25, RAIO_DO_PREGO - 0.25, Math.sqrt(daCabeca))
      porCor(s, CABECA, cabeca)
      s[3] += cabeca * (0.34 * paraALuz - s[3])
    }
  }
}
/** Da ponta para dentro, em px, até onde a água e o sal chegam. */
const BEIRA_DO_MAR = 15

/** A cabeça batida do prego e o raio dela (px do protótipo). */
const CABECA = misturar(PREGO.rgb, FERRUGEM, 0.3)
const RAIO_DO_PREGO = 1.05

/** A forma `f` andada (dx, dy). */
export function andada(f: Forma, dx: number, dy: number): Forma {
  return { b: [f.b[0] + dx, f.b[1] + dy, f.b[2] + dx, f.b[3] + dy], d: (x, y) => f.d(x - dx, y - dy) }
}

const SOMBRA_DA_TABUA = liso(rgb('#2a221c'))
/** O quanto o tabuado escurece a água e o chão: mais que o normal, porque é uma laje inteira no alto. */
const SOMBRA_DO_TABUADO = 0.38

/** A grossura da tábua que aparece embaixo dela na tela: um fio de cima, a beirada inteira na 3/4 (px). */
const GROSSURA_DE_CIMA: Ponto = [0.75, 0.95]
const GROSSURA_NA_TRES_QUARTOS: Ponto = [0.3, 2.8]

/** Põe a tábua na cena: a sombra, a grossura que aparece embaixo, a face e os pregos. */
export function porTabua(c: ContextoDoMovel, cena: Cena, chao: Tabua): void {
  const { ang, meio, meia, sem, degrau = 2 } = chao
  const co = Math.cos(ang)
  const si = Math.sin(ang)
  const pregos = (chao.pregos ?? []).flatMap((a, i): Ponto[] => [-1, 1].map((lado): Ponto => [a + (hash(i, sem, 1051) - 0.5) * 2, lado * meia * (0.46 + 0.14 * hash(i + lado, sem, 1052))]))
  const noChao = formaDaTabua(chao)
  cena.sombras.push({ forma: noChao, z: chao.altura, solta: true, forca: SOMBRA_DO_TABUADO })
  const [ux, uy] = sobe(c, chao.altura)
  const t: Tabua = { ...chao, x: chao.x + ux, y: chao.y + uy }
  const { x, y } = t
  const forma = andada(noChao, ux, uy)
  // A sombra nas tábuas de baixo é uma peça transparente, e não `projeta`: esta conta a forma também debaixo da própria tábua.
  const longe = 1 + degrau * PASSO_DA_SOMBRA
  const [sx, sy] = desgirado(-LUZ[0] * longe, -LUZ[1] * longe, c.giro)
  cena.partes.push(c.peca(andada(barra(x - co * meio, y - si * meio, x + co * meio, y + si * meio, meia * 1.94), sx, sy), SOMBRA_DA_TABUA, { bisel: 0, contorno: 0, alfa: 0.4, suave: 1.4 + degrau * 0.3 }))
  const [gx, gy] = c.vista === 'tres-quartos' ? GROSSURA_NA_TRES_QUARTOS : GROSSURA_DE_CIMA
  const [dx, dy] = desgirado(gx, gy, c.giro)
  cena.partes.push(c.peca(andada(forma, dx, dy), liso(misturar(t.cor, RACHA, 0.62)), { bisel: 0, contorno: 0, semente: sem }))
  cena.partes.push(c.peca(forma, liso(t.cor), { bisel: 1.1, contorno: 0.26, textura: texDaTabua(t, pregos, desgirado(LUZ[0], LUZ[1], c.giro) as Ponto), semente: sem + 1 }))
}

// ---------- a neve ----------

const BEIRA_DA_NEVE = liso(rgb('#c9d4df'))
const ALTO_DA_NEVE = rgb('#e1e7ec')
/** Deita a neve de contorno `f` no que já está na cena: o fio azul por baixo, a beira que cai do lado da sombra e o alto claro. */
export function porNeve(c: ContextoDoMovel, cena: Cena, f: Forma, sem: number, grossura = 2.6): void {
  const [fx, fy] = desgirado(1.05, 0.9, c.giro)
  const [ax, ay] = desgirado(grossura * 0.42, grossura * 0.34, c.giro)
  const tex: Textura = (_u, _v, x, y, p, s) => {
    porCor(s, ALTO_DA_NEVE, passoSuave(0, -grossura * 0.9, f.d(x + ax, y + ay) + grossura * 0.2))
    s[3] += ruido(x * 0.9 + p.su, y * 0.9 + p.sv) * 0.03 + ruido(x * 0.13 + p.sv, y * 0.13 + p.su) * 0.07 - 0.015
  }
  cena.partes.push(c.peca(andada(f, fx, fy), NEVE_NA_SOMBRA, { bisel: 0, contorno: 0.06, projeta: { dist: grossura * 0.7, forca: 0.36, suave: 1.2 } }))
  cena.partes.push(c.peca(f, BEIRA_DA_NEVE, { bisel: 0, contorno: 0, textura: tex, semente: sem }))
}

/** O monte de neve no topo de uma tora, em frações do raio dela: alto do lado de onde o vento veio, com a beira caindo torta do outro. */
const MONTE: readonly Ponto[] = [
  [-0.98, -0.2], [-0.86, -0.66], [-0.44, -0.98], [0.1, -1], [0.52, -0.84], [0.66, -0.56], [0.48, -0.32], [0.2, -0.22], [0.06, 0.04], [0.12, 0.3],
  [-0.1, 0.5], [-0.36, 0.42], [-0.5, 0.62], [-0.74, 0.62], [-0.94, 0.26],
]

/** A neve em cima de uma tora. `vira` (rad) muda por onde a madeira aparece, para as estacas do cais não saírem iguais. */
export function porMonteDeNeve(c: ContextoDoMovel, cena: Cena, x: number, y: number, raio: number, sem: number, vira = 0): void {
  const co = Math.cos(vira) * raio
  const si = Math.sin(vira) * raio
  porNeve(c, cena, emGrade(mancha(MONTE.map(([a, b]): Ponto => [x + a * co - b * si, y + a * si + b * co])), 1), sem, Math.min(2.8, raio * 0.24))
}
