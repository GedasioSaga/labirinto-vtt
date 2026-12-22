/**
 * APOIO DOS COMES E BEBES (22/12/2026, família "Comes, bebes e frascos" do item 16 do goal): o que os frascos de poção,
 * as garrafas e a cesta de pão dividem: o VIDRO visto de cima e deitado, a rolha, a cera, a poça e a TRANÇA de vime ou de
 * palha (a beira da cesta e o bojo da garrafa empalhada).
 *
 * O vidro não é uma bola colorida. O que faz o olho dizer "vidro" são quatro coisas, e nenhuma é contorno:
 * a MEIA-LUA branca, dura, do lado da luz; o ARO claro na beira; o líquido ACESO do lado de lá (a luz atravessa e
 * junta na parede oposta, ao contrário de uma coisa maciça); e a mancha de cor que essa luz larga no chão, dentro da
 * sombra. As quatro saem da distância à beira da forma (`texDoVidro`), então valem para o frasco redondo, o quadrado e
 * a garrafa deitada.
 *
 * O brilho é pintado, e não calculado pelo motor: por isso a direção da luz vem com o quarto de volta do objeto
 * desfeito (`ladoDaLuz`), e o reflexo fica no lugar quando o mestre gira a peça.
 */
import { limitar01, passoSuave, type Rgb } from '../../ruido'
import { elipse, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Projecao, type Textura } from './motor'
import type { ContextoDoMovel } from './contexto'
import { levada, mancha, type Lugar } from './apoioDosCaixotes'
import { liso, luzNaCoisa, tingir, traco } from './apoioDosLivrosEPapeis'

// ---------- as cores ----------

/** Um líquido: a cor dele no frasco e a cor quando a luz o atravessa. */
export interface Liquido {
  readonly cor: Rgb
  readonly aceso: Rgb
}

export const TURQUESA: Liquido = { cor: [0x3a, 0x8f, 0x8a], aceso: [0x86, 0xcc, 0xbe] }
export const VERDE: Liquido = { cor: [0x67, 0x92, 0x44], aceso: [0xb4, 0xcc, 0x7c] }
export const VERMELHO: Liquido = { cor: [0xa2, 0x40, 0x39], aceso: [0xdc, 0x86, 0x6a] }
export const AMBAR: Liquido = { cor: [0xc6, 0x8a, 0x36], aceso: [0xe8, 0xc8, 0x88] }
/** O aro do vidro claro, e o branco do reflexo (abaixo do teto de canal do estilo). */
export const VIDRO: Rgb = [0xcf, 0xdc, 0xd8]
const REFLEXO: Rgb = [0xf2, 0xf4, 0xee]
export const CORTICA: MaterialDaPeca = { classe: 'liso', rgb: [0xc9, 0xa4, 0x6a] }
const PORO: Rgb = [0x8e, 0x68, 0x3c]
/** O escuro levantado destas peças: um cinza-esverdeado, para o vidro escuro não virar marrom. */
export const ESCURO_DO_VIDRO: Rgb = [0x40, 0x44, 0x3e]

// ---------- a luz ----------

/** Para que lado fica a luz (comprimento 1), no referencial do móvel, com o quarto de volta do objeto desfeito. */
export function ladoDaLuz(c: ContextoDoMovel): Ponto {
  const [x, y] = luzNaCoisa(c.giro, 0)
  const n = Math.hypot(x, y)
  return [x / n, y / n]
}

/** A saída de `beirada`: a distância até a beira (px, para dentro) e o quanto a beira mais perto olha para a luz (-1 a 1). */
const BEIRADA = new Float64Array(2)
const PASSO_DA_BEIRADA = 0.25

function beirada(f: Forma, x: number, y: number, [lx, ly]: Ponto): void {
  const gx = f.d(x + PASSO_DA_BEIRADA, y) - f.d(x - PASSO_DA_BEIRADA, y)
  const gy = f.d(x, y + PASSO_DA_BEIRADA) - f.d(x, y - PASSO_DA_BEIRADA)
  BEIRADA[0] = -f.d(x, y)
  BEIRADA[1] = (gx * lx + gy * ly) / (Math.sqrt(gx * gx + gy * gy) || 1)
}

/** Pinta um reflexo: branco que não pega a sombra de ninguém. */
export function brilhar(s: Float32Array, k: number, cor: Rgb = REFLEXO): void {
  if (k <= 0) return
  tingir(s, cor, k)
  if (k > s[4]) s[4] = k
}

// ---------- o vidro ----------

interface MeiaLua {
  readonly t: number
  readonly m: number
  readonly ate: number
}

export interface Vidro {
  /** O contorno, já no referencial do móvel. */
  readonly forma: Forma
  /** Da beira ao meio do vidro (px): até onde a curva dele vai. */
  readonly fundo: number
  readonly liquido: Liquido
  readonly aro?: Rgb
  /** Quanto o aro aparece (0 a 1): forte no vidro claro, fraco no verde-garrafa. */
  readonly forcaDoAro?: number
  /** O quanto o líquido acende do lado de lá da luz (0 a 1). */
  readonly acende?: number
  /** O meio do vidro em pé: a luz se junta numa mancha do lado de lá dele. Sem ele (deitado), ela corre a parede. */
  readonly meio?: Ponto
  /** A meia-lua: a que distância da beira ela corre, a meia largura dela no meio (px) e até onde abre (cosseno). */
  readonly meiaLua?: MeiaLua | 'nenhuma'
  /** O que mais se pinta no vidro (bolhas, nível do líquido), antes do reflexo. */
  readonly dentro?: (x: number, y: number, s: Float32Array, escala: number) => void
  /** Onde o reflexo se apaga (1 = inteiro): a garrafa deitada o parte no ombro. */
  readonly mascara?: (x: number, y: number) => number
}

export function texDoVidro(q: Vidro, luz: Ponto): Textura {
  const { forma, fundo, liquido, dentro, mascara, meio } = q
  const [lx, ly] = luz
  const aro = q.aro ?? VIDRO
  const forcaDoAro = q.forcaDoAro ?? 0.6
  const acende = q.acende ?? 0.95
  const lua = q.meiaLua ?? { t: fundo * 0.36, m: fundo * 0.125, ate: 0.5 }
  return (_u, _v, x, y, _p, s, escala) => {
    beirada(forma, x, y, luz)
    const [t, paraLuz] = BEIRADA
    const naBeira = limitar01(1 - t / fundo)
    // O chanfro do motor já clareia a beira que olha para a luz; com o aro claro por cima, ela estourava.
    s[3] += ruido(x * 0.45, y * 0.45) * 0.06 - 0.22 * naBeira * Math.max(0, paraLuz)
    // A lente: a luz entra por um lado e se junta na parede do outro.
    const junta = meio === undefined
      ? passoSuave(0.1, 0.95, -paraLuz) * passoSuave(0.2, 0.6, naBeira)
      : passoSuave(0.66, 0.1, Math.hypot(x - meio[0] + lx * fundo * 0.68, y - meio[1] + ly * fundo * 0.68) / fundo)
    tingir(s, liquido.aceso, acende * junta)
    if (dentro !== undefined) dentro(x, y, s, escala)
    tingir(s, aro, forcaDoAro * (0.78 + 0.22 * Math.abs(paraLuz)) * traco(t - 0.38, 0.38, escala))
    // O fio de luz que sobra na parede de lá.
    if (meio !== undefined) tingir(s, REFLEXO, 0.42 * passoSuave(0.72, 0.96, -paraLuz) * traco(t - fundo * 0.19, 0.2, escala))
    if (lua === 'nenhuma') return
    const abre = (paraLuz - lua.ate) / (1 - lua.ate)
    if (abre <= 0) return
    // Some aos poucos na ponta: afinando só na largura, o risco quase de través virava pontilhado.
    const k = 0.94 * passoSuave(0, 0.3, abre) * traco(t - lua.t, lua.m * Math.sqrt(abre), escala)
    brilhar(s, mascara === undefined ? k : k * mascara(x, y))
  }
}

/** A luz que atravessou o líquido: uma mancha de cor dentro da sombra, do lado de lá. */
export function luzNoChao(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, liquido: Liquido, alfa = 0.5): void {
  const [lx, ly] = ladoDaLuz(c)
  const ao = r * 1.02
  cena.partes.push(c.peca(elipse(x - lx * ao, y - ly * ao, r * 0.62, r * 0.62), liso(liquido.aceso), { tabua: 0, bisel: 0, contorno: 0, alfa, suave: r * 0.4 }))
}

// ---------- o frasco em pé ----------

export type Tampa = 'rolha' | 'vidro' | 'cera' | 'capsula'

export interface EmPe extends Lugar {
  /** O corpo em volta da origem e a distância da beira ao meio dele (px). */
  readonly corpo: Forma
  readonly fundo: number
  readonly liquido: Liquido
  readonly aro?: Rgb
  readonly forcaDoAro?: number
  readonly acende?: number
  readonly meiaLua?: Vidro['meiaLua']
  readonly dentro?: Vidro['dentro']
  /** O raio de fora do gargalo (px) e o que o fecha. */
  readonly gargalo: number
  readonly tampa: Tampa
  readonly corDaTampa?: Rgb
  /** A altura do ombro (px); 0 = dentro de outra coisa, sem sombra no chão. */
  readonly z: number
  readonly sem: number
}

const SOMBRA_DO_GARGALO: Projecao = { dist: 1, forca: 0.34, suave: 0.5 }
const SOMBRA_NO_VIZINHO: Projecao = { dist: 2, forca: 0.28, suave: 1 }

/**
 * A sombra de um vidro: a do pé e a do corpo, mais clara que a de coisa maciça. Uma só por vidro: é dela que a vista 3/4
 * tira a altura, e o gargalo com a sombra dele virava outra coisa, mais alta, que roubava o frasco.
 */
export function sombraDoVidro(cena: Cena, forma: Forma, z: number): void {
  cena.sombras.push(contato(forma, 0.34), { forma, z, forca: 0.27 })
}

/** Um vidro em pé, visto de cima: o corpo com o líquido, o gargalo e a tampa. A luz no chão é posta antes (`luzNoChao`). */
export function emPe(c: ContextoDoMovel, cena: Cena, q: EmPe): void {
  const P = c.peca
  const luz = ladoDaLuz(c)
  const forma = levada(q.corpo, q)
  const gargalo = elipse(q.x, q.y, q.gargalo, q.gargalo)
  if (q.z > 0) sombraDoVidro(cena, forma, q.z)
  const { fundo, liquido, aro, forcaDoAro, acende, meiaLua, dentro, sem } = q
  cena.partes.push(
    P(forma, liso(liquido.cor), { tabua: 0, bisel: 0.6, contorno: 0.16, semente: sem, projeta: SOMBRA_NO_VIZINHO, textura: texDoVidro({ forma, fundo, liquido, aro, forcaDoAro, acende, meiaLua, dentro, meio: [q.x, q.y] }, luz) }),
    P(gargalo, liso(aro ?? VIDRO), { tabua: 0, bisel: 0.7, contorno: 0.2, tom: 0.92, semente: sem + 1, projeta: SOMBRA_DO_GARGALO }),
  )
  const r = q.gargalo * 0.74
  if (q.tampa === 'rolha') rolhaEmPe(c, cena, q.x, q.y, r, sem + 2)
  if (q.tampa === 'vidro') bolaDeVidro(c, cena, q.x, q.y, q.gargalo * 0.98, q.corDaTampa ?? VIDRO, sem + 2)
  if (q.tampa === 'capsula') capsulaDeCera(c, cena, q.x, q.y, q.gargalo * 1.08, q.corDaTampa ?? VERMELHO.cor, sem + 2)
  if (q.tampa === 'cera') cera(c, cena, q.x, q.y, q.gargalo * 0.92, q.corDaTampa ?? VERMELHO.cor, sem + 2)
}

/** A rolha vista de cima: o disco de cortiça com os poros. */
function rolhaEmPe(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, sem: number): void {
  cena.partes.push(c.peca(elipse(x, y, r, r * 0.96), CORTICA, {
    tabua: 0,
    bisel: 0.7,
    contorno: 0.24,
    semente: sem,
    projeta: { dist: 0.7, forca: 0.34, suave: 0.4 },
    textura: (_u, _v, px, py, _p, s) => {
      s[3] += ruido(px * 0.9 + sem, py * 0.9) * 0.14
      tingir(s, PORO, 0.6 * passoSuave(0.2, 0.34, ruido(px * 1.7 + sem * 3, py * 1.7)))
    },
  }))
}

/** A tampa de vidro lapidado: uma bolinha com a própria meia-lua. */
function bolaDeVidro(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, cor: Rgb, sem: number): void {
  const forma = elipse(x, y, r, r)
  cena.partes.push(c.peca(forma, liso([cor[0] * 0.84, cor[1] * 0.88, cor[2] * 0.9]), {
    tabua: 0,
    bisel: 0.5,
    contorno: 0.2,
    semente: sem,
    projeta: { dist: 1.1, forca: 0.36, suave: 0.6 },
    textura: texDoVidro({ forma, fundo: r, liquido: { cor, aceso: REFLEXO }, forcaDoAro: 0.4, acende: 0.6, meiaLua: { t: r * 0.42, m: r * 0.2, ate: 0.3 } }, ladoDaLuz(c)),
  }))
}

/** A cápsula de cera ou chumbo que cobre a rolha: um disco liso com a beira virada e o sinete afundado. */
function capsulaDeCera(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, cor: Rgb, sem: number): void {
  cena.partes.push(
    c.peca(elipse(x, y, r, r), liso(cor), { tabua: 0, bisel: 0.8, contorno: 0.18, semente: sem, projeta: { dist: 1, forca: 0.34, suave: 0.5 } }),
    c.peca(elipse(x, y, r * 0.6, r * 0.6), liso(cor), { tabua: 0, bisel: 0, contorno: 0.1, tom: 1.1, recesso: { k: 0.5, forca: 0.3 }, semente: sem + 1 }),
  )
}

/** O contorno da cera derretida, em raios da tampa: um borrão desigual. Pingo comprido em volta virava torneira. */
const BORRAO_DA_CERA: readonly Ponto[] = [[1.3, -0.35], [1.62, 0.5], [1.1, 1.05], [0.5, 1.72], [-0.3, 1.32], [-1.1, 1.2], [-1.3, 0.35], [-1.55, -0.45], [-0.85, -1.05], [-0.05, -1.42], [0.8, -1.1]]

/** A cera que fecha o gargalo e escorre pelo ombro: o borrão derretido e o sinete redondo no meio. */
function cera(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, cor: Rgb, sem: number): void {
  const borrao = mancha(BORRAO_DA_CERA.map(([px, py]) => [x + px * r, y + py * r] as const))
  cena.partes.push(
    c.peca(borrao, liso(cor), { tabua: 0, bisel: 0.9, contorno: 0.16, semente: sem, projeta: { dist: 0.9, forca: 0.34, suave: 0.5 } }),
    c.peca(elipse(x, y, r * 0.86, r * 0.86), liso(cor), {
      tabua: 0,
      bisel: 0,
      contorno: 0.24,
      tom: 1.16,
      recesso: { k: 0.6, forca: 0.34 },
      semente: sem + 1,
      // O sinete: um losango marcado no meio do carimbo.
      textura: (_u, _v, px, py, _p, s, escala) => { s[3] -= 0.34 * traco(Math.abs(px - x) + Math.abs(py - y) - r * 0.4, 0.26, escala) },
    }),
  )
}

// ---------- o vidro deitado ----------

/** O perfil de um vidro deitado, do fundo (x = 0) à boca: o corpo, o ombro, o gargalo e o anel da boca (px). */
export interface Perfil {
  /** Meia largura e comprimento do corpo, até o começo do ombro. */
  readonly corpo: number
  readonly comprido: number
  readonly ombro: number
  readonly gargalo: number
  readonly pescoco: number
}

/** Quanto mede o vidro deitado, do fundo à boca. */
export function comprimento(p: Perfil): number {
  return p.comprido + p.ombro + p.pescoco
}

const PASSOS_DO_OMBRO = 5
/** A quina arredondada do fundo (px). */
const QUINA_DO_FUNDO = 1.3

/** Meio contorno (o lado de y > 0), do fundo à boca, com o meio do vidro na origem. */
function meioContorno(p: Perfil): Ponto[] {
  const x0 = -comprimento(p) / 2
  const { corpo, comprido, ombro, gargalo } = p
  const pontos: Ponto[] = [[x0, corpo - QUINA_DO_FUNDO], [x0 + 0.38, corpo - 0.38], [x0 + QUINA_DO_FUNDO, corpo], [x0 + comprido, corpo]]
  for (let i = 1; i <= PASSOS_DO_OMBRO; i += 1) {
    const t = i / PASSOS_DO_OMBRO
    pontos.push([x0 + comprido + ombro * t, gargalo + (corpo - gargalo) * (0.5 + 0.5 * Math.cos(Math.PI * t))])
  }
  pontos.push([-x0, gargalo])
  return pontos
}

/** O contorno do vidro deitado ao longo do eixo x, com o meio na origem e a boca para +x. */
export function deitado(p: Perfil): Forma {
  const meio = meioContorno(p)
  return poligono([...meio, ...[...meio].reverse().map(([x, y]) => [x, -y] as const)])
}

// ---------- a trança ----------

export const VIME: Rgb = [0xac, 0x80, 0x55]
export const VIME_FUNDO: Rgb = [0x70, 0x4c, 0x2e]

export interface Tranca {
  /** O meio e os raios de fora (px), a largura da faixa e quantos gomos ela tem na volta inteira. */
  readonly x: number
  readonly y: number
  readonly rx: number
  readonly ry: number
  readonly faixa: number
  readonly gomos: number
  readonly funda?: Rgb
}

/** Quanto da cor não pega o chanfro: na beira acesa a palha estourava em laranja. */
const BRILHO_DA_TRANCA = 0.32

/** A trança de vime ou de palha em volta de uma oval: duas fiadas de gomos inclinados, uma contra a outra, com o sulco entre eles. */
export function texDaTranca(q: Tranca): Textura {
  const funda = q.funda ?? VIME_FUNDO
  return (_u, _v, x, y, p, s) => {
    const [dx, dy] = [(x - q.x) / q.rx, (y - q.y) / q.ry]
    const a = (Math.atan2(dy, dx) / (2 * Math.PI)) * q.gomos
    const v = limitar01(((1 - Math.hypot(dx, dy)) * (q.rx + q.ry)) / 2 / q.faixa)
    const fase = a + (v > 0.5 ? (1 - v) * 1.1 + 0.5 : v * 1.1)
    const ate = Math.abs(fase - Math.floor(fase) - 0.5) * 2
    s[3] += 0.16 * (1 - ate) + ruido(x * 0.7 + p.su, y * 0.7) * 0.12
    s[4] = BRILHO_DA_TRANCA
    tingir(s, funda, 0.85 * passoSuave(0.62, 1, ate) + 0.4 * passoSuave(0.16, 0, Math.abs(v - 0.5)))
  }
}

// ---------- a poça ----------

export interface Poca {
  readonly pontos: readonly Ponto[]
  readonly liquido: Liquido
  readonly alfa?: number
  readonly sem: number
}

/** O líquido derramado: fino e claro na beira, fundo no meio, com o reflexo partido do lado da luz. */
export function poca(c: ContextoDoMovel, cena: Cena, q: Poca): void {
  const forma = mancha(q.pontos)
  const luz = ladoDaLuz(c)
  cena.partes.push(c.peca(forma, liso(q.liquido.cor), {
    tabua: 0,
    bisel: 0.9,
    contorno: 0.14,
    alfa: q.alfa ?? 0.88,
    semente: q.sem,
    textura: (_u, _v, x, y, _p, s, escala) => {
      beirada(forma, x, y, luz)
      const [t, paraLuz] = BEIRADA
      s[3] += ruido(x * 0.3 + q.sem, y * 0.3) * 0.12
      tingir(s, q.liquido.aceso, 0.62 * limitar01(1 - t / 1.7) + 0.3 * passoSuave(0.1, 0.9, -paraLuz) * limitar01(1 - t / 3.4))
      const partido = passoSuave(-0.12, 0.06, ruido(x * 0.42 + q.sem * 5, y * 0.42))
      brilhar(s, 0.85 * partido * passoSuave(0.5, 0.85, paraLuz) * traco(t - 1.35, 0.42, escala))
    },
  }))
}
