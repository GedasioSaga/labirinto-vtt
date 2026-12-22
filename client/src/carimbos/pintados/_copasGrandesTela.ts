/**
 * A TELA DA COPA GRANDE (não é carimbo): onde as folhas da árvore grande são pintadas, uma a uma, antes de irem para o
 * motor numa peça só.
 *
 * A copa de 5,5 casas tem de 780 a 1.050 folhas. Como peças do motor, cada uma pagava a caixa inteira da folha girada e
 * até cinco contas de distância por ponto. Aqui a folha só anda na faixa dela, e a distância, o chanfro e a dobra saem da
 * mesma conta. O desenho é o de `_folha.ts` com a luz do motor; o grão, o piso de luz e a composição continuam do motor.
 *
 * Como no motor, pinta-se DE CIMA PARA BAIXO: a folha de cima entra primeiro e deixa a sombra dela guardada para as que
 * vêm depois. O ponto já coberto quase não custa, e dois terços da área das folhas estão debaixo de outra.
 */
import type { Rgb } from '../../texturas/ruido'
import type { Forma } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Peca, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, type Folha } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

// ---------- a tela ----------

/** Uma grade quadrada de pontos, com o canto de cima à esquerda em px do protótipo. */
interface Grade {
  readonly canto: number
  /** Pontos de cada lado, e quantos cabem num px do protótipo. */
  readonly lado: number
  readonly porPx: number
}

export interface Tela extends Grade {
  /** Vermelho, verde, azul e cobertura de cada ponto; a cor já vem multiplicada pela cobertura. */
  readonly tinta: Float32Array
  /** A grade da luz: mais larga que a da tinta, porque a sombra é macia e a leitura mistura as quatro células de perto. */
  readonly daLuz: Grade
  /** Quanta luz sobra em cada célula debaixo do que já foi pintado: 1 = nenhuma sombra. */
  readonly luz: Float32Array
}

/** Células de luz por px do protótipo, em qualquer escala da arte. */
const LUZ_POR_PX = 0.9

/** Uma tela vazia em que cabe tudo a até `raio` px do centro. O canto é o da imagem que o motor abre para ela. */
function novaTela(raio: number, porPx: number): Tela {
  const canto = -Math.ceil(raio) - 1
  const lado = Math.ceil(-2 * canto * porPx)
  // Uma célula de folga em volta: o ponto da beira também acha as quatro.
  const daLuz: Grade = { canto: canto - 1 / LUZ_POR_PX, lado: Math.ceil(-2 * canto * LUZ_POR_PX) + 3, porPx: LUZ_POR_PX }
  return { canto, lado, porPx, tinta: new Float32Array(lado * lado * 4), daLuz, luz: new Float32Array(daLuz.lado * daLuz.lado).fill(1) }
}

/** O grão da tela pronta: o mesmo da folha do motor, uma vez por ponto em vez de uma por folha. */
const GRAO = 0.05

/**
 * A tela como uma peça da cena. `pintar` só roda quando o motor chega nela e diz em que escala quer a arte: assim os
 * pontos das duas são os mesmos, e o esboço, de um quarto do lado, sai por um quinto do tempo.
 */
export function pecaDaTela(c: ContextoDoCarimbo, raio: number, semente: number, pintar: (tela: Tela) => void): Peca {
  let tela: Tela | undefined
  const textura: Textura = (_u, _v, x, y, p, s, escala) => {
    if (tela?.porPx !== escala) {
      tela = novaTela(raio, escala)
      pintar(tela)
    }
    const { canto, lado, tinta } = tela
    const i = Math.floor((x - canto) * escala)
    const j = Math.floor((y - canto) * escala)
    const o = (j * lado + i) * 4
    const a = i < 0 || j < 0 || i >= lado || j >= lado ? 0 : tinta[o + 3]
    s[5] = a
    if (a <= 0) return
    s[0] = tinta[o] / a
    s[1] = tinta[o + 1] / a
    s[2] = tinta[o + 2] / a
    s[3] += ruido(x * 0.3 + p.su, y * 0.3 + p.sv) * GRAO
  }
  const b = Math.ceil(raio)
  return c.peca({ b: [-b, -b, b, b], d: (x, y) => Math.sqrt(x * x + y * y) - raio }, { classe: 'liso', rgb: [0, 0, 0] }, { bisel: 0, contorno: 0, semente, textura })
}

/** Com esta cobertura o que vem por baixo já não aparece. */
const COBERTO = 0.996

/** Põe a cor no ponto (i, j), por baixo do que já está lá e na sombra dele. */
function porBaixo(tela: Tela, i: number, j: number, r: number, g: number, b: number, quanto: number): void {
  const { tinta, luz } = tela
  const larga = tela.daLuz.lado
  const celulas = LUZ_POR_PX / tela.porPx
  const u = (i + 0.5) * celulas + 0.5
  const v = (j + 0.5) * celulas + 0.5
  const iu = u | 0
  const iv = v | 0
  const fu = u - iu
  const c = iv * larga + iu
  const alto = luz[c] + (luz[c + 1] - luz[c]) * fu
  const baixo = luz[c + larga] + (luz[c + larga + 1] - luz[c + larga]) * fu
  const o = (j * tela.lado + i) * 4
  const k = (1 - tinta[o + 3]) * quanto
  const m = k * (alto + (baixo - alto) * (v - iv))
  tinta[o] += r * m
  tinta[o + 1] += g * m
  tinta[o + 2] += b * m
  tinta[o + 3] += k
}

function suave01(t: number): number {
  const x = t < 0 ? 0 : t > 1 ? 1 : t
  return x * x * (3 - 2 * x)
}

// ---------- a luz: os números do motor ----------

const LX = -0.62
const LY = -0.48
const LZ = 0.62
const FORCA_DA_LUZ = 0.9
/** A parte da variação de luz que é somada, e não multiplicada. */
const LUZ_SOMADA = 22
/** Até onde o contorno escurece a borda (px). */
const BORDA = 0.85

/** Quanto a luz muda num chanfro que está a `q` (0 a 1) da quina e olha `paraALuz`. */
function luzDoChanfro(q: number, paraALuz: number): number {
  return 1 + FORCA_DA_LUZ * (q * paraALuz + LZ * (Math.sqrt(1 - q * q) - 1))
}

// ---------- a folha ----------

/** A folha pronta para andar: o rumo já em cosseno e seno, e a faixa em que ela cabe. */
interface Faixa {
  readonly x: number
  readonly y: number
  readonly co: number
  readonly si: number
  readonly L: number
  readonly M: number
  /** Quanto a ponta sai de lado (px). */
  readonly flecha: number
  /** Os lados da faixa, atravessando a folha. */
  readonly v0: number
  readonly v1: number
  readonly j0: number
  readonly j1: number
}

function faixaDaFolha(grade: Grade, f: Folha, dx: number, dy: number, folga: number): Faixa {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  const L = f.comprimento
  const M = f.largura / 2
  const flecha = f.curva * L
  const v0 = Math.min(0, flecha) - M - folga
  const v1 = Math.max(0, flecha) + M + folga
  const y = f.y + dy
  const alto = Math.min(-folga * si, (L + folga) * si) + Math.min(v0 * co, v1 * co)
  const baixo = Math.max(-folga * si, (L + folga) * si) + Math.max(v0 * co, v1 * co)
  return {
    x: f.x + dx,
    y,
    co,
    si,
    L,
    M,
    flecha,
    v0,
    v1,
    j0: Math.max(0, Math.ceil((y + alto - grade.canto) * grade.porPx - 0.5)),
    j1: Math.min(grade.lado - 1, Math.floor((y + baixo - grade.canto) * grade.porPx - 0.5)),
  }
}

/** Abaixo disto a faixa está deitada (ou em pé) e aquele par de lados não corta a linha. */
const RETO = 1e-6
const COLUNAS = new Int32Array(2)

/** Entre que colunas a linha à altura `dy` do pé da folha cruza a faixa dela: em `COLUNAS`. */
function colunasDaLinha(grade: Grade, f: Faixa, dy: number, folga: number): void {
  let de = -Infinity
  let ate = Infinity
  if (Math.abs(f.co) > RETO) {
    const a = (-folga - dy * f.si) / f.co
    const b = (f.L + folga - dy * f.si) / f.co
    de = Math.min(a, b)
    ate = Math.max(a, b)
  }
  if (Math.abs(f.si) > RETO) {
    const a = (dy * f.co - f.v0) / f.si
    const b = (dy * f.co - f.v1) / f.si
    de = Math.max(de, Math.min(a, b))
    ate = Math.min(ate, Math.max(a, b))
  }
  COLUNAS[0] = Math.max(0, Math.ceil((f.x + de - grade.canto) * grade.porPx - 0.5))
  COLUNAS[1] = Math.min(grade.lado - 1, Math.floor((f.x + ate - grade.canto) * grade.porPx - 0.5))
}

export interface SombraNaTela {
  readonly dist: number
  readonly forca: number
  readonly suave: number
}

/** Guarda a sombra da folha para o que for pintado depois, embaixo dela: cai para baixo e para a direita. */
export function sombrear(tela: Tela, f: Folha, s: SombraNaTela): void {
  const { daLuz, luz } = tela
  const { canto, lado } = daLuz
  const passo = 1 / LUZ_POR_PX
  const faixa = faixaDaFolha(daLuz, f, -LUZ_X * s.dist, -LUZ_Y * s.dist, s.suave)
  const { co, si, L, M, flecha } = faixa
  const daBorda = 0.5 / s.suave
  for (let j = faixa.j0; j <= faixa.j1; j += 1) {
    const dy = canto + (j + 0.5) * passo - faixa.y
    colunasDaLinha(daLuz, faixa, dy, s.suave)
    for (let i = COLUNAS[0]; i <= COLUNAS[1]; i += 1) {
      const dx = canto + (i + 0.5) * passo - faixa.x
      const u = (dx * co + dy * si) / L
      const t = u < 0 ? 0 : u > 1 ? 1 : u
      const e = Math.abs(dy * co - dx * si - flecha * t * t)
      const p = t + f.bojo * t * (1 - t)
      const q = 4 * p * (1 - p)
      const alem = (u - t) * L
      const d = alem === 0 ? e - M * q * (1 + f.cheia * (1 - q)) : Math.sqrt(e * e + alem * alem)
      const k = 0.5 - d * daBorda
      if (k > 0) luz[j * lado + i] *= 1 - s.forca * suave01(k)
    }
  }
}

/** A mesma sombra larga, de uma forma do motor: a placa de neve. */
export function sombrearForma(tela: Tela, forma: Forma, s: SombraNaTela): void {
  const { daLuz, luz } = tela
  const daBorda = 0.5 / s.suave
  for (let j = 0, o = 0; j < daLuz.lado; j += 1) {
    const y = daLuz.canto + (j + 0.5) / LUZ_POR_PX + LUZ_Y * s.dist
    for (let i = 0; i < daLuz.lado; i += 1, o += 1) {
      const k = 0.5 - forma.d(daLuz.canto + (i + 0.5) / LUZ_POR_PX + LUZ_X * s.dist, y) * daBorda
      if (k > 0) luz[o] *= 1 - s.forca * suave01(k)
    }
  }
}

export interface PinturaNaTela {
  /** A largura do chanfro (px) e quanto a borda escurece. */
  readonly bisel: number
  readonly contorno: number
  /** Quanto a metade virada para a luz clareia, e a outra escurece. */
  readonly dobra: number
  readonly nervura: number
  /** Quanto o pé escurece: é ele que separa a folha da que está por cima dela. */
  readonly pe: number
}

/** O pé, o meio, a ponta e os dois lados da folha, em frações do comprimento e da meia largura. */
const ONDE_OLHAR = [[0.04, 0], [0.5, 0], [0.96, 0], [0.45, 0.85], [0.45, -0.85]] as const

/** Os cinco pontos da folha já estão debaixo do que foi pintado: não vale a tinta nem a sombra dela. */
export function escondida(tela: Tela, f: Folha): boolean {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  return ONDE_OLHAR.every(([t, w]) => {
    const u = t * f.comprimento
    const v = f.curva * f.comprimento * t * t + (w * f.largura) / 2
    const i = Math.floor((f.x + u * co - v * si - tela.canto) * tela.porPx)
    const j = Math.floor((f.y + u * si + v * co - tela.canto) * tela.porPx)
    return tela.tinta[(j * tela.lado + i) * 4 + 3] > COBERTO
  })
}

/** Meia largura, em px, da passagem entre as duas metades da folha, e do risco da nervura. */
const MEIA_DA_DOBRA = 0.55
const MEIA_DA_NERVURA = 0.5

export function pintarFolha(tela: Tela, f: Folha, cor: Rgb, p: PinturaNaTela): void {
  const { canto, lado, porPx, tinta } = tela
  const passo = 1 / porPx
  const faixa = faixaDaFolha(tela, f, 0, 0, passo)
  const { co, si, L, M, flecha } = faixa
  const [r, g, b] = cor
  // Quanto a ponta da folha e o lado de v > 0 dela olham para a luz.
  const daPonta = co * LX + si * LY
  const doLado = -si * LX + co * LY
  const dobra = p.dobra * (-si * LUZ_X + co * LUZ_Y)
  for (let j = faixa.j0; j <= faixa.j1; j += 1) {
    const dy = canto + (j + 0.5) * passo - faixa.y
    colunasDaLinha(tela, faixa, dy, passo)
    for (let i = COLUNAS[0]; i <= COLUNAS[1]; i += 1) {
      if (tinta[(j * lado + i) * 4 + 3] > COBERTO) continue
      const dx = canto + (i + 0.5) * passo - faixa.x
      const t = (dx * co + dy * si) / L
      if (t <= 0 || t >= 1) continue
      const e = dy * co - dx * si - flecha * t * t
      const longe = e < 0 ? -e : e
      const s = t + f.bojo * t * (1 - t)
      const q = 4 * s * (1 - s)
      const fora = longe - M * q * (1 + f.cheia * (1 - q))
      if (fora > passo) continue
      let fl = 1
      let cobre = 1
      if (fora > -2 * p.bisel) {
        // Perto da borda: a distância de verdade, o serrilhado, o chanfro e o contorno.
        const abre = (M * (1 + f.cheia * (1 - 2 * q)) * 4 * (1 - 2 * s) * (1 + f.bojo * (1 - 2 * t))) / L
        const m = (2 * flecha * t) / L + (e < 0 ? -abre : abre)
        const inv = 1 / Math.sqrt(1 + m * m)
        const d = fora * inv
        cobre = 0.5 - d * porPx
        if (cobre <= 0) continue
        if (cobre > 1) cobre = 1
        const dentro = d < 0 ? -d : 0
        if (dentro < p.bisel) fl = luzDoChanfro(Math.min(0.95, 1 - dentro / p.bisel), (e < 0 ? -inv : inv) * (doLado - m * daPonta))
        if (dentro < BORDA) fl *= 1 - p.contorno * (1 - dentro / BORDA)
      }
      const metade = e / MEIA_DA_DOBRA
      let l = dobra * (metade > 1 ? 1 : metade < -1 ? -1 : metade) - p.pe * (1 - suave01((t - 0.12) / 0.6))
      if (longe < MEIA_DA_NERVURA && t < 0.88) l -= p.nervura * (1 - longe / MEIA_DA_NERVURA)
      const somada = LUZ_SOMADA * l
      porBaixo(tela, i, j, (r * (1 + l) + somada) * fl, (g * (1 + l) + somada) * fl, (b * (1 + l) + somada) * fl, cobre)
    }
  }
}

// ---------- a mancha ----------

/** Uma mancha redonda de beira macia: o escuro atrás das folhas e a sombra do vão. */
export function pintarMancha(tela: Tela, cx: number, cy: number, raio: number, cor: Rgb, alfa: number, suave: number): void {
  const { canto, lado, porPx, tinta } = tela
  const alcance = raio + suave * 0.5
  const j1 = Math.min(lado - 1, Math.floor((cy + alcance - canto) * porPx))
  for (let j = Math.max(0, Math.ceil((cy - alcance - canto) * porPx - 0.5)); j <= j1; j += 1) {
    const dy = canto + (j + 0.5) / porPx - cy
    const meia = Math.sqrt(Math.max(0, alcance * alcance - dy * dy))
    const i1 = Math.min(lado - 1, Math.floor((cx + meia - canto) * porPx))
    for (let i = Math.max(0, Math.floor((cx - meia - canto) * porPx)); i <= i1; i += 1) {
      if (tinta[(j * lado + i) * 4 + 3] > COBERTO) continue
      const dx = canto + (i + 0.5) / porPx - cx
      const k = 0.5 - (Math.sqrt(dx * dx + dy * dy) - raio) / suave
      if (k > 0) porBaixo(tela, i, j, cor[0], cor[1], cor[2], alfa * suave01(k))
    }
  }
}

// ---------- a peça do motor ----------

/** Meio passo da conta do chanfro (px), e os canais que a textura do motor escreve. */
const MEIO_PASSO = 0.35
const SAIDA = new Float32Array(7)

/** Uma peça do motor pintada na tela, na vez dela: a galhada, que fica entre dois andares de folhas. */
export function pintarPeca(tela: Tela, p: Peca): void {
  const { canto, lado, porPx, tinta } = tela
  const { forma, bisel, contorno, tex } = p
  const ponto = (v: number): number => Math.min(lado - 1, Math.max(0, Math.round((v - canto) * porPx)))
  const [i0, j0, i1, j1] = [ponto(forma.b[0]), ponto(forma.b[1]), ponto(forma.b[2]), ponto(forma.b[3])]
  for (let j = j0; j <= j1; j += 1) {
    const y = canto + (j + 0.5) / porPx
    for (let i = i0; i <= i1; i += 1) {
      if (tinta[(j * lado + i) * 4 + 3] > COBERTO) continue
      const x = canto + (i + 0.5) / porPx
      const d = forma.d(x, y)
      const cobre = Math.min(1, 0.5 - d * porPx)
      if (cobre <= 0) continue
      SAIDA[0] = p.base[0]
      SAIDA[1] = p.base[1]
      SAIDA[2] = p.base[2]
      SAIDA[3] = p.luz
      if (tex !== null) tex(0, 0, x, y, p, SAIDA, porPx)
      const dentro = d < 0 ? -d : 0
      let fl = 1
      if (dentro < bisel) {
        const gx = forma.d(x + MEIO_PASSO, y) - forma.d(x - MEIO_PASSO, y)
        const gy = forma.d(x, y + MEIO_PASSO) - forma.d(x, y - MEIO_PASSO)
        fl = luzDoChanfro(Math.min(0.95, 1 - dentro / bisel), (gx * LX + gy * LY) / (Math.hypot(gx, gy) || 1))
      }
      if (dentro < BORDA) fl *= 1 - contorno * (1 - dentro / BORDA)
      const l = SAIDA[3]
      porBaixo(tela, i, j, (SAIDA[0] * (1 + l) + LUZ_SOMADA * l) * fl, (SAIDA[1] * (1 + l) + LUZ_SOMADA * l) * fl, (SAIDA[2] * (1 + l) + LUZ_SOMADA * l) * fl, cobre)
    }
  }
}
