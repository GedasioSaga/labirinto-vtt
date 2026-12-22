/**
 * A NEVE SOLTA (não é carimbo): a placa rasa de neve, vista de cima, que pousa em piso, degrau, pedra ou telha.
 *
 * Tudo sai de um CAMPO medido numa grade (negativo = tem neve): bolas juntas dão a massa, lóbulos e baías picotam a beira,
 * e o furo é outro cacho de bolas, tirado dela. Do campo vem a distância até a beira; dela, a altura (o rolo da beira, a
 * segunda camada, os lombos do vento); e da altura, a luz, em degraus de tom como na neve das copas.
 */
import { limitar01, misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { VOLTA } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

/** O meio e o raio, em px do desenho. */
export type Bola = readonly [x: number, y: number, raio: number]
/** Um acaso de 0 a 1 para cada par (coisa, pergunta): sempre o mesmo. */
export type Sorte = (i: number, k: number) => number

/** Do branco do tampo ao azul do pé, da luz para a sombra. */
export const TONS_DA_NEVE: readonly [Rgb, Rgb, Rgb, Rgb, Rgb] = [rgb('#f0f3f5'), rgb('#e4ecf2'), rgb('#cedae5'), rgb('#b4c5d5'), rgb('#9eb0c4')]

// ---------- a grade ----------

/** Células por px do desenho: com uma só, a beira miúda saía em degraus. */
const FINO = 2
/** O que está longe da neve, em px. */
const LONGE = 24

export interface Grade {
  /** Da origem à beira da grade, em px. */
  readonly meio: number
  /** Células de lado. */
  readonly lado: number
}

export function novaGrade(raio: number): Grade {
  const meio = Math.ceil(raio) + 3
  return { meio, lado: meio * 2 * FINO }
}

/** O meio da célula `i`, em px. */
function noPx({ meio }: Grade, i: number): number {
  return (i + 0.5) / FINO - meio
}

/** A célula em que cai o ponto (x, y), dado em px. */
export function celulaEm({ meio, lado }: Grade, x: number, y: number): number {
  const linha = (v: number): number => Math.min(lado - 1, Math.max(0, Math.floor((v + meio) * FINO)))
  return linha(y) * lado + linha(x)
}

export function campoVazio({ lado }: Grade): Float32Array {
  return new Float32Array(lado * lado).fill(LONGE)
}

export function ler({ meio, lado }: Grade, valores: Float32Array, x: number, y: number): number {
  const gx = (x + meio) * FINO - 0.5
  const gy = (y + meio) * FINO - 0.5
  const i = Math.min(lado - 2, Math.max(0, Math.floor(gx)))
  const j = Math.min(lado - 2, Math.max(0, Math.floor(gy)))
  const fx = gx - i
  const o = j * lado + i
  const emCima = valores[o] * (1 - fx) + valores[o + 1] * fx
  const embaixo = valores[o + lado] * (1 - fx) + valores[o + lado + 1] * fx
  return emCima + (embaixo - emCima) * (gy - j)
}

/** Passa por cada célula a até `folga` px da caixa [x0, y0, x1, y1]. */
export function emVolta(g: Grade, [x0, y0, x1, y1]: Forma['b'], folga: number, fazer: (celula: number, x: number, y: number) => void): void {
  const celula = (v: number): number => Math.min(g.lado - 1, Math.max(0, Math.round((v + g.meio) * FINO)))
  const [i0, i1] = [celula(x0 - folga), celula(x1 + folga)]
  const [j0, j1] = [celula(y0 - folga), celula(y1 + folga)]
  for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) fazer(j * g.lado + i, noPx(g, i), noPx(g, j))
}

export function cadaCelula(g: Grade, fazer: (celula: number, x: number, y: number) => void): void {
  for (let j = 0, o = 0; j < g.lado; j += 1) for (let i = 0; i < g.lado; i += 1, o += 1) fazer(o, noPx(g, i), noPx(g, j))
}

// ---------- a massa ----------

const caixaDaBola = ([x, y, r]: Bola): Forma['b'] => [x - r, y - r, x + r, y + r]

/** Põe a bola no campo; a `funde` px uma da outra, duas bolas viram uma massa só. */
export function porBola(g: Grade, campo: Float32Array, bola: Bola, funde: number): void {
  const [bx, by, r] = bola
  emVolta(g, caixaDaBola(bola), funde + 2, (o, x, y) => {
    const d = Math.hypot(x - bx, y - by) - r
    const perto = Math.max(funde - Math.abs(d - campo[o]), 0) / funde
    campo[o] = Math.min(d, campo[o]) - (perto * perto * funde) / 4
  })
}

/** Tira a bola do campo: a baía na beira, ou um pedaço de furo no meio. */
function tirarBola(g: Grade, campo: Float32Array, bola: Bola): void {
  const [bx, by, r] = bola
  emVolta(g, caixaDaBola(bola), 5, (o, x, y) => {
    campo[o] = Math.max(campo[o], r - Math.hypot(x - bx, y - by))
  })
}

/** Os pontos por onde a beira passa, e para onde fica o lado de fora. */
interface PontoDaBeira {
  readonly x: number
  readonly y: number
  readonly nx: number
  readonly ny: number
}

function beiraDoCampo(g: Grade, campo: Float32Array): PontoDaBeira[] {
  const { lado } = g
  const pontos: PontoDaBeira[] = []
  for (let j = 1; j < lado - 1; j += 1) {
    for (let i = 1; i < lado - 1; i += 1) {
      const o = j * lado + i
      if (campo[o] >= 0 || (campo[o + 1] < 0 && campo[o - 1] < 0 && campo[o + lado] < 0 && campo[o - lado] < 0)) continue
      const gx = campo[o + 1] - campo[o - 1]
      const gy = campo[o + lado] - campo[o - lado]
      const l = Math.hypot(gx, gy) || 1
      pontos.push({ x: noPx(g, i), y: noPx(g, j), nx: gx / l, ny: gy / l })
    }
  }
  return pontos
}

export interface Picote {
  /** O raio do lóbulo miúdo e o do grande, em px. */
  readonly menor: number
  readonly maior: number
  /** Quantas vezes tenta pôr um; os que caem em cima de outro ficam de fora, e a beira tem trechos lisos. */
  readonly tentativas: number
  /** Que parte deles entra na neve em vez de sair: as baías. */
  readonly baias: number
}

/**
 * Lóbulos e baías ao longo da beira, de tamanhos bem diferentes. Todos do mesmo tamanho, a placa lia como nuvem de
 * desenho ou crisântemo; e só com lóbulos, sem baía, como espuma.
 */
export function picotarABeira(g: Grade, campo: Float32Array, p: Picote, sorte: Sorte, onde: (x: number, y: number) => boolean = () => true): void {
  const beira = beiraDoCampo(g, campo)
  if (beira.length === 0) return
  const postos: { x: number; y: number; raio: number; sai: boolean; nx: number; ny: number; k: number }[] = []
  for (let k = 0; k < p.tentativas; k += 1) {
    const { x, y, nx, ny } = beira[Math.floor(sorte(k, 1) * beira.length)]
    const raio = p.menor + (p.maior - p.menor) * sorte(k, 2) ** 2.4
    if (!onde(x, y) || postos.some((q) => Math.hypot(q.x - x, q.y - y) < (q.raio + raio) * 0.72)) continue
    postos.push({ x, y, raio, sai: sorte(k, 3) >= p.baias, nx, ny, k })
  }
  for (const { x, y, raio, sai, nx, ny, k } of postos) {
    const fundo = raio * (sai ? -(0.3 + 0.45 * sorte(k, 4)) : 0.25 + 0.45 * sorte(k, 4))
    const bola: Bola = [x + nx * fundo, y + ny * fundo, raio]
    if (sai) porBola(g, campo, bola, 1.2)
    else tirarBola(g, campo, bola)
  }
}

/** Torrõezinhos que caíram fora da placa. Cada um é um par de bolas de tamanhos diferentes: redondo, ele lia como conta. */
export function porMigalhas(g: Grade, campo: Float32Array, quantas: number, sorte: Sorte, limite: number): void {
  const beira = beiraDoCampo(g, campo)
  for (let t = 0; t < quantas && beira.length > 0; t += 1) {
    const { x, y, nx, ny } = beira[Math.floor(sorte(t, 11) * beira.length)]
    const raio = 1 + 1.7 * sorte(t, 12) ** 1.6
    const longe = raio + 1.6 + 4.5 * sorte(t, 13)
    const [mx, my] = [x + nx * longe, y + ny * longe]
    const rumo = sorte(t, 14) * VOLTA
    const [ox, oy] = [Math.cos(rumo) * raio * 1.15, Math.sin(rumo) * raio * 1.15]
    if (Math.hypot(mx, my) + raio * 2 > limite) continue
    porBola(g, campo, [mx, my, raio], 0.8)
    porBola(g, campo, [mx + ox, my + oy, raio * (0.45 + 0.35 * sorte(t, 15))], 1.2)
  }
}

// ---------- a distância ----------

const DIAGONAL = Math.SQRT2
/** O salto do cavalo: sem ele a distância andava em octógonos e o rolo da beira ficava facetado. */
const CAVALO = Math.sqrt(5)

/**
 * A distância de verdade até a beira (negativa = dentro). Juntar e tirar bolas estraga a distância do campo, e o rolo da
 * beira sai dela: sem medir de novo, ele engordava num lado e sumia no outro.
 */
export function medirAteABeira(g: Grade, campo: Float32Array): Float32Array {
  const { lado } = g
  const passo = 1 / FINO
  const d = new Float32Array(lado * lado).fill(LONGE)
  for (let j = 1; j < lado - 1; j += 1) {
    for (let i = 1; i < lado - 1; i += 1) {
      const o = j * lado + i
      const a = campo[o]
      const dentro = a < 0
      if (campo[o - 1] < 0 === dentro && campo[o + 1] < 0 === dentro && campo[o - lado] < 0 === dentro && campo[o + lado] < 0 === dentro) continue
      // A beira passa aqui do lado: o valor sobre a inclinação dá a distância. Medida num eixo só, a beira inclinada saía pontilhada.
      const inclina = (Math.hypot(campo[o + 1] - campo[o - 1], campo[o + lado] - campo[o - lado]) * FINO) / 2
      d[o] = Math.min(Math.abs(a) / Math.max(inclina, 0.2), passo * DIAGONAL)
    }
  }
  const vizinhos: ReadonlyArray<readonly [salto: number, custo: number]> = [
    [-1, passo], [-lado, passo], [-lado - 1, passo * DIAGONAL], [-lado + 1, passo * DIAGONAL],
    [-lado - 2, passo * CAVALO], [-lado + 2, passo * CAVALO], [-2 * lado - 1, passo * CAVALO], [-2 * lado + 1, passo * CAVALO],
  ]
  const varrer = (de: number, ate: number, anda: 1 | -1): void => {
    for (let o = de; o !== ate; o += anda) {
      let menor = d[o]
      for (const [salto, custo] of vizinhos) {
        const v = d[o + salto * anda]
        if (v + custo < menor) menor = v + custo
      }
      d[o] = menor
    }
  }
  varrer(lado * 2 + 2, lado * lado, 1)
  varrer(lado * lado - lado * 2 - 3, -1, -1)
  for (let o = 0; o < d.length; o += 1) if (campo[o] < 0) d[o] = -d[o]
  return d
}

// ---------- a altura e a luz ----------

/** O perfil do rolo da beira: 0 na beira, 1 a `largura` px para dentro. */
export function rolo(distancia: number, largura: number): number {
  const t = Math.min(1, Math.max(0, -distancia / largura))
  return Math.sqrt(1 - (1 - t) * (1 - t))
}

/** De onde vem a luz: a mesma do motor. O chão de nível recebe `LUZ_NO_PLANO`. */
const LUZ_DE_LADO = 0.62
const LUZ_DE_CIMA = 0.48
const LUZ_NO_PLANO = 0.62

/** A luz de cada célula, de 0 (contra a luz) a 1, tirada da inclinação do relevo. */
export function luzDoRelevo({ lado }: Grade, relevo: Float32Array, distancia: Float32Array): Float32Array {
  const luz = new Float32Array(lado * lado).fill(LUZ_NO_PLANO)
  for (let j = 1; j < lado - 1; j += 1) {
    for (let i = 1; i < lado - 1; i += 1) {
      const o = j * lado + i
      if (distancia[o] > 1) continue
      const dx = ((relevo[o + 1] - relevo[o - 1]) * FINO) / 2
      const dy = ((relevo[o + lado] - relevo[o - lado]) * FINO) / 2
      luz[o] = (dx * LUZ_DE_LADO + dy * LUZ_DE_CIMA + LUZ_NO_PLANO) / Math.sqrt(dx * dx + dy * dy + 1)
    }
  }
  return luz
}

/** Um degrau de tom de cada vez, com a passagem curta. O chão de nível já é o branco do tampo. */
function tomDaNeve(luz: number): Rgb {
  const [tampo, claro, meia, sombra, pe] = TONS_DA_NEVE
  if (luz < 0.24) return misturar(pe, sombra, passoSuave(0.02, 0.14, luz))
  if (luz < 0.43) return misturar(sombra, meia, passoSuave(0.3, 0.38, luz))
  if (luz < 0.55) return misturar(meia, claro, passoSuave(0.46, 0.52, luz))
  return misturar(claro, tampo, passoSuave(0.565, 0.605, luz))
}

/** A cor pronta para cada luz de 0 a 1: ponto a ponto a conta pesava mais que o resto da neve. */
const DEGRAUS = 220
const TABELA_DE_TONS = new Float32Array(DEGRAUS * 3)
for (let i = 0; i < DEGRAUS; i += 1) TABELA_DE_TONS.set(tomDaNeve(i / (DEGRAUS - 1)), i * 3)

/** Quanto o grão miúdo da neve mexe na luz do tom. */
const GRAO = 0.035

function texturaDaNeve(g: Grade, luz: Float32Array): Textura {
  return (_u, _v, x, y, p, s) => {
    const l = ler(g, luz, x, y) + ruido(x * 0.8 + p.su, y * 0.8 + p.sv) * GRAO
    const o = Math.min(DEGRAUS - 1, Math.max(0, Math.round(l * (DEGRAUS - 1)))) * 3
    s[0] = TABELA_DE_TONS[o]
    s[1] = TABELA_DE_TONS[o + 1]
    s[2] = TABELA_DE_TONS[o + 2]
  }
}

// ---------- a placa ----------

export interface Placa {
  /** Nada passa deste raio, contado do meio do quadro (px). */
  readonly raio: number
  /** A altura da neve (px) e a largura do rolo da beira. */
  readonly altura: number
  readonly rolo: number
  /** A segunda camada: quanto ela recua da beira, quanto esse recuo varia e a altura do degrau. Ausente = uma camada só. */
  readonly camada?: { readonly recuo: number; readonly varia: number; readonly altura: number }
  /** Quanto os lombos do vento sobem (px). */
  readonly lombos: number
  /** Quanto a beira treme (1 = a de sempre; a angulosa treme menos). */
  readonly treme?: number
  /** Os furos, tirados por último. */
  readonly furos?: readonly Bola[]
  /** O que a forma do lugar soma à altura (px): o plano da pedra, o monte no pé da parede. */
  readonly relevo?: (x: number, y: number) => number
  /** Onde a placa é cortada em linha reta, sem rolo na beira: a distância até a parede (positiva = atrás dela). */
  readonly corte?: (x: number, y: number) => number
}

/** Leva um ponto escrito no desenho 0 para o giro do desenho. */
export function girar(giro: number, x: number, y: number): Ponto {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return [x * co - y * si, x * si + y * co]
}

export const bolasNoGiro = (giro: number, bolas: readonly Bola[]): Bola[] => bolas.map(([x, y, r]) => [...girar(giro, x, y), r])

/** O fiapo de neve mais fino que fica de pé entre o furo e a beira (px, para cada lado). */
const FIAPO = 0.9

/** Tira os furos e, com eles, o fiapo que sobrava entre o furo e a beira: sozinho, ele lia como risco de lápis. */
function furar(g: Grade, campo: Float32Array, furos: readonly Bola[]): Float32Array {
  for (const furo of furos) tirarBola(g, campo, furo)
  const gorda = medirAteABeira(g, medirAteABeira(g, campo).map((d) => d + FIAPO))
  return gorda.map((d) => d - FIAPO)
}

/**
 * Pinta a neve de um campo já montado: a sombra curta no chão e a placa, com a luz do relevo dela. A segunda camada não
 * acompanha os furos: em roda deles ela desenhava um aro, e o furo virava olho.
 */
export function porPlaca(c: ContextoDoCarimbo, cena: Cena, g: Grade, campo: Float32Array, p: Placa): void {
  const s = c.semente * 13.7
  const treme = p.treme ?? 1
  cadaCelula(g, (o, x, y) => {
    // A beira treme um nada, e nada passa do quadro.
    campo[o] = Math.max(campo[o] + (ruido(x * 0.26 + s, y * 0.26) * 1.5 + ruido(x * 0.7, y * 0.7 + s) * 0.55) * treme, Math.hypot(x, y) - p.raio)
  })
  const semFuros = medirAteABeira(g, campo)
  const distancia = p.furos === undefined ? semFuros : furar(g, campo, p.furos)
  const relevo = new Float32Array(campo.length)
  cadaCelula(g, (o, x, y) => {
    const d = distancia[o]
    if (d > 1) return
    let h = rolo(d, p.rolo) * p.altura
    if (p.camada !== undefined) {
      // A segunda camada aparece e some ao longo da beira: inteira, ela lia como curva de nível.
      const inteira = passoSuave(-0.16, 0.14, ruido(x * 0.045 + 13, y * 0.045 + s))
      h += rolo(semFuros[o] + p.camada.recuo + ruido(x * 0.055 + s, y * 0.055 + 31) * p.camada.varia, 2.6) * p.camada.altura * inteira
    }
    if (p.relevo !== undefined) h += p.relevo(x, y)
    relevo[o] = h + Math.min(1, -d / 7) * p.lombos * (ruido(x * 0.075 + s, y * 0.075 + 9) + ruido(x * 0.16, y * 0.16 + s) * 0.3)
  })
  const { corte } = p
  const inteira = (x: number, y: number): number => ler(g, distancia, x, y)
  const forma: Forma = { b: [-p.raio, -p.raio, p.raio, p.raio], d: corte === undefined ? inteira : (x, y) => Math.max(inteira(x, y), corte(x, y)) }
  cena.sombras.push({ forma, z: 0, suave: 1.3, forca: 0.2 }, { forma, z: p.altura * 1.6, suave: 1.5, forca: 0.28 })
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: TONS_DA_NEVE[0] }, { bisel: 0, contorno: 0, textura: texturaDaNeve(g, luzDoRelevo(g, relevo, distancia)), semente: 1 }))
}

/**
 * O furo do degelo: bolas em fila numa linha torta, mais grossa no meio, de (x, y) para `rumo`. Em roda ele lia como olho
 * ou botão.
 */
export function vao(x: number, y: number, rumo: number, comprimento: number, grossura: number, sorte: Sorte, k: number): Bola[] {
  const passos = Math.max(2, Math.round(comprimento / 3.2))
  const curva = (sorte(k, 21) - 0.5) * 1.9
  let [px, py, r] = [x, y, rumo - curva / 2]
  return Array.from({ length: passos + 1 }, (_, i): Bola => {
    const t = i / passos
    const bola: Bola = [px, py, grossura * (0.42 + 0.58 * Math.sin(Math.PI * (0.12 + 0.76 * t)) + (sorte(k * 11 + i, 22) - 0.5) * 0.5)]
    r += curva / passos + (sorte(k * 11 + i, 23) - 0.5) * 0.7
    px += (Math.cos(r) * comprimento) / passos
    py += (Math.sin(r) * comprimento) / passos
    return bola
  })
}

// ---------- o pincel seco ----------

interface Pincelada {
  /** Meio comprimento e meia largura, em px. */
  readonly meia: number
  readonly larga: number
  /** Quanto o risco faz arco, em frações da largura. */
  readonly curva: number
  /** De 0 (só fios soltos) a 1 (quase tudo cheio). */
  readonly cheia: number
  readonly semente: number
}

/**
 * A passada do pincel seco (o vento que varre a neve do piso, o arrasto que raspa o gelo): cheia e redonda onde começa,
 * aberta em fios para o fim. Cada fio é o ruído esticado no rumo da passada. Com a largura igual de ponta a ponta e as
 * duas pontas em fio, ela lia como pano ou tapete rasgado: agora a passada nasce em lóbulos e afina para o fim.
 */
export function pincelSeco(g: Grade, giro: number, p: Pincelada): Float32Array {
  const campo = campoVazio(g)
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  const s = p.semente * 7.31
  cadaCelula(g, (o, x, y) => {
    const u = x * co + y * si
    const a = u / p.meia
    const v = -x * si + y * co - p.curva * p.larga * (a * a - 0.33)
    // A largura cresce depressa no começo e míngua devagar até o fim.
    const aberta = Math.sqrt(limitar01((a + 1.02) * 2.4)) * (1 - 0.62 * limitar01((a + 0.25) / 1.25))
    const b = Math.abs(v) / (p.larga * Math.max(0.12, aberta))
    if (Math.abs(a) > 1.05 || b > 1.4) return
    const comeca = passoSuave(-1.02, -0.8, a + ruido(v * 0.13 + s, 3.5) * 0.5)
    const acaba = 1 - passoSuave(-0.35, 1.02, a + ruido(v * 0.33 + s, 17.5) * 0.9)
    const lados = 1 - passoSuave(0.45, 1.05, b + ruido(u * 0.06 + s, 40.5) * 0.6)
    const desfia = passoSuave(-0.95, -0.1, a)
    const fio = ruido(u * 0.035 + s, v * 0.42) + ruido(u * 0.09 + 9, v * 0.95 + s) * 0.6
    const mancha = ruido(x * 0.07 + s, y * 0.07 + 5)
    const grao = ruido(x * 0.6 + s, y * 0.6) * 0.3
    campo[o] = (0.66 - p.cheia * 0.4 - comeca * acaba * lados + (fio * (0.35 + 0.8 * desfia) + mancha * 0.7 + grao) * 0.95) * 4
  })
  return campo
}
