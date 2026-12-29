/**
 * AJUDANTE DO SUBSOLO (29/12/2026): o que as peças da mina e da caverna dividem por cima da OBRA de `apoioDaLoja.ts`. A ROCHA
 * enrugada (`../rochaEnrugada.ts`) em fatias, que por isso sobe na 3/4 nos quatro giros com a luz sempre no mesmo canto da tela; a
 * tora, o poste e a tábua de escora; a corda, o cristal, o cogumelo, a pedra solta e a chama do lampião.
 *
 * Medidas e referências em `docs/planos/subsolo/LISTA.md`.
 */
import { LUZ_X, LUZ_Y } from '../../../carimbos/pintados/_folha'
import type { EscadaDaPedra } from '../../../carimbos/pintados/_pedrasSoltas'
import { corDaLuz, luzDoPlano } from '../../../carimbos/pintados/_rochaGrande'
import { misturar, type Rgb } from '../../ruido'
import { dobraDaRocha, type Dobra } from '../rochaEnrugada'
import { naRepeticao, sorteado, type Obra, type Pincel } from './apoioDaLoja'
import { escadaDaRocha } from './apoioDasPontesDeFerroEDeRocha'
import { dentro, puxar } from './apoioDaTransmissao'
import { G } from './contexto'
import { barra, cadeia, capsula, elipse, poligono, type Forma, type Ponto } from './formas'
import { ruido, type MaterialDaPeca } from './motor'
import { alturas, naTela } from './pilhaDeFatias'

export const CORDA: Rgb = [0xb4, 0x9c, 0x6d]
export const FERRO: Rgb = [0x6a, 0x6c, 0x6e]
export const FERRO_ESCURO: Rgb = [0x4e, 0x4f, 0x52]
export const TERRA: Rgb = [0x8d, 0x74, 0x55]
export const BREU: Rgb = [0x34, 0x30, 0x34]
export const CORTE_DA_MADEIRA: Rgb = [0xc6, 0xa4, 0x78]
export const OSSO: Rgb = [0xdc, 0xd2, 0xb8]
export const MUSGO: Rgb = [0x72, 0x88, 0x58]
export const VERMELHO_GASTO: Rgb = [0xa8, 0x58, 0x4a]
export const CHAMA: Rgb = [0xf0, 0xcc, 0x86]

const GRAU = Math.PI / 180

// ---------- a forma ----------

/** Um contorno de pedra: `n` cantos sorteados em volta da elipse (`rx`, `ry`), com a beira roída. */
export function contornoDaPedra(x: number, y: number, rx: number, ry: number, semente: number, n = 9, roido = 2.2): Forma {
  const cantos = Array.from({ length: n }, (_, i): Ponto => {
    const ang = ((i + (sorteado(semente * 17 + i) - 0.5) * 0.66) / n) * Math.PI * 2
    const r = 0.86 + sorteado(semente * 29 + i) * 0.17
    return [x + Math.cos(ang) * rx * r, y + Math.sin(ang) * ry * r]
  })
  return roida(poligono(cantos), roido, semente)
}

/** A mesma forma com a beira torta: o que ela perde e ganha não passa de `quanto` px. */
export function roida(f: Forma, quanto: number, semente: number): Forma {
  const [a, b] = [semente * 3.7, semente * 1.9]
  return {
    b: [f.b[0] - quanto, f.b[1] - quanto, f.b[2] + quanto, f.b[3] + quanto],
    d: (x, y) => {
      const d = f.d(x, y)
      return d > quanto * 3 || d < -40 ? d : d - (ruido(x * 0.09 + a, y * 0.09 + b) * 1.3 + ruido(x * 0.24 + b, y * 0.24 + a) * 0.7) * quanto
    },
  }
}

// ---------- a rocha ----------

/** Pinta por cima da rocha: o ponto, a cor, a altura da forma grande (0 no pé, 1 no alto) e a luz que já saiu. */
export type PorCimaDaRocha = (x: number, y: number, s: Float32Array, sobe: number, luz: number) => void

export interface RochaDaObra {
  readonly forma: Forma
  /** A altura, em px. */
  readonly alto: number
  /** Em quantos px da beira ela chega ao alto: pouco = parede a prumo com tampo; muito = morro. */
  readonly saia: number
  readonly escada: EscadaDaPedra
  readonly semente: number
  /** Quantas vezes mais miúdas são as dobras. */
  readonly miudo?: number
  readonly forca?: number
  readonly camada?: number
  /** De que altura ela começa: a pedra em cima de outra. */
  readonly z0?: number
  readonly sombra?: number
  readonly porCima?: PorCimaDaRocha
}

/** Quão bojuda é a subida da beira ao alto. */
const BOJO = 2.1
const PASSO_DA_ROCHA = 2
/** A casca de cada fatia, em px: o que a de cima deixa à mostra na 3/4. */
const CASCA_DA_ROCHA = 9
/**
 * Quanto a luz da rocha da gruta baixa, na escada de `corDaLuz`. Sem isto o alto de toda pedra saía quase branco e o monte lia papel
 * amassado em cima dos chãos escuros da caverna; assim o claro fica só na quina virada para a luz.
 */
const NA_PENUMBRA = 0.17
/** O passo com que a inclinação é medida, em px. */
const ENTRE_AMOSTRAS = 0.8

export const tonsDaPedra = (m: MaterialDaPeca): EscadaDaPedra => escadaDaRocha(m)

/** O pincel que pinta o relevo `altoEm` (px) com as dobras. `q` = o quarto de volta: a luz fica no canto certo da TELA. */
export function pincelDaRocha(q: number, altoEm: (x: number, y: number) => number, r: Pick<RochaDaObra, 'alto' | 'escada' | 'semente' | 'miudo' | 'forca' | 'porCima'>): Pincel {
  const jeito = { semente: 11 + r.semente * 7, miudo: r.miudo ?? 1.7, forca: r.forca ?? 1 }
  const dobra: Dobra = { altura: 0, fenda: 1, tom: 0 }
  const alturaEm = (x: number, y: number): number => {
    const h = altoEm(x, y)
    dobraDaRocha(dobra, x / G, y / G, h / G, jeito)
    return h + dobra.altura * G
  }
  return (x, y, s) => {
    const aoLado = alturaEm(x + ENTRE_AMOSTRAS, y)
    const abaixo = alturaEm(x, y + ENTRE_AMOSTRAS)
    const aqui = alturaEm(x, y)
    const [gx, gy] = naTela((aoLado - aqui) / ENTRE_AMOSTRAS, (abaixo - aqui) / ENTRE_AMOSTRAS, q)
    const sobe = Math.min(1, Math.max(0, altoEm(x, y) / r.alto))
    const luz = luzDoPlano(gx * 0.86, gy * 0.86) + dobra.tom * 0.2 - (1 - dobra.fenda) * 0.62 + (sobe - 0.75) * 0.22 + ruido(x * 0.7, y * 0.7) * 0.07 - NA_PENUMBRA
    corDaLuz(r.escada, luz, s)
    s[3] = 0
    s[6] = 0
    r.porCima?.(x, y, s, sobe, luz)
  }
}

/** A altura de um morro de pedra com o pé em `forma`: sobe depressa na beira e chega ao alto em `saia` px. */
export const morroDaRocha = (forma: Forma, alto: number, saia: number) => (x: number, y: number): number =>
  alto * (1 - (1 - Math.min(1, Math.max(0, -forma.d(x, y) / saia))) ** BOJO)

/** A rocha em pé: o pé roído, as fatias que encolhem até o alto e o relevo pintado por cima de todas. */
export function porRocha(o: Obra, q: number, r: RochaDaObra): void {
  const { forma, alto, saia, camada = 1, z0 = 0 } = r
  const pincel = pincelDaRocha(q, morroDaRocha(forma, alto, saia), r)
  if (r.sombra !== 0) o.sombra(forma, alto * 0.62, r.sombra ?? 0.28)
  const todas = alturas(0, alto, PASSO_DA_ROCHA)
  todas.forEach((z, i) => {
    const recuo = saia * (1 - (1 - Math.min(1, z / alto)) ** (1 / BOJO))
    const doAlto = i === todas.length - 1
    // A última fatia é cheia e pousa onde o morro quase acaba: o tampo.
    const daqui = doAlto ? saia * 0.62 : recuo
    o.chapa(
      { b: forma.b, d: (x, y) => { const d = forma.d(x, y) + daqui; return doAlto ? d : Math.max(d, -(d + CASCA_DA_ROCHA + saia * 0.5)) } },
      z0 + (doAlto ? alto * 0.87 : z * 0.87), r.escada[2], 1, { camada, bisel: 0, contorno: i === 0 ? 0.3 : 0, pincel },
    )
  })
}

/** Uma pedra solta: a rocha pequena, com as dobras do tamanho dela. */
export function porPedra(o: Obra, q: number, x: number, y: number, raio: number, escada: EscadaDaPedra, semente: number, mais: Partial<RochaDaObra> = {}): void {
  const forma = contornoDaPedra(x, y, raio, raio * (0.76 + sorteado(semente) * 0.2), semente, 7, raio * 0.08)
  porRocha(o, q, { forma, alto: raio * 0.95, saia: raio * 0.78, escada, semente, miudo: Math.min(4, 26 / raio), forca: 0.8, ...mais })
}

/** Pedrinhas soltas em volta: [x, y, raio]. */
export function porPedrinhas(o: Obra, q: number, onde: readonly (readonly [number, number, number])[], escada: EscadaDaPedra, semente: number, camada = 1): void {
  onde.forEach(([x, y, r], i) => porPedra(o, q, x, y, r, escada, semente + i, { camada, alto: r * 0.8 }))
}

/** O veio que atravessa a rocha: a cor aparece em faixas tortas e em pepitas, mais viva onde bate luz. */
export function veioNaRocha(cor: Rgb, claro: Rgb, semente: number, quanto = 1): PorCimaDaRocha {
  return (x, y, s, sobe, luz) => {
    const torto = ruido(x * 0.035 + semente, y * 0.035) * 26 + ruido(x * 0.11, y * 0.11 + semente) * 9
    const faixa = Math.abs(naRepeticao(x * 0.55 + y * 0.84 + torto, 40) - 20) - 4.2 - ruido(x * 0.08 + 9, y * 0.08) * 7
    const pepita = 0.34 - Math.abs(ruido(x * 0.3 + semente, y * 0.3)) * 2 - ruido(x * 0.05, y * 0.05 + semente) * 0.9
    const nele = Math.max(dentro(faixa, 2.4), dentro(pepita * -6 + 1.6, 1.4) * 0.8) * quanto * Math.min(1, sobe * 2.4)
    if (nele <= 0) return
    const brilho = Math.max(0, Math.min(1, (luz + 0.1) * 0.9 + ruido(x * 0.55, y * 0.55) * 0.7))
    puxar(s, misturar(cor, claro, brilho), nele * 0.92)
  }
}

/** Musgo nas partes altas e nas fendas do lado de baixo, na força `quanto`. */
export const comMusgo = (quanto: number, semente: number): PorCimaDaRocha => (x, y, s, sobe, luz) => {
  const mancha = ruido(x * 0.055 + semente, y * 0.055) + 0.45 * ruido(x * 0.19, y * 0.19 + semente) + (sobe - 0.7) * 0.3
  const nele = dentro(0.1 - mancha, 0.24) * quanto
  if (nele > 0) puxar(s, misturar([0x4c, 0x5e, 0x42], [0x92, 0xa6, 0x70], Math.max(0, Math.min(1, luz + 0.12 + ruido(x * 0.8, y * 0.8) * 0.4))), nele)
}

// ---------- a madeira ----------

/** O topo cortado de uma tora: o miolo claro e os anéis. */
const comAneis = (cx: number, cy: number, r: number): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const d = Math.hypot(x - cx, y - cy) + ruido(x * 0.24, y * 0.24) * 1.2
  puxar(s, CORTE_DA_MADEIRA, dentro(d - r * 0.82) * 0.85)
  s[3] += Math.sin(d * 2.9) * 0.06
}

/** Um poste em pé: de cima se vê o topo cortado, com os anéis. */
export function porPoste(o: Obra, x: number, y: number, r: number, [z0, z1]: Ponto, madeira: MaterialDaPeca, n: number, camada = 2): void {
  o.bloco(elipse(x, y, r, r), z0, z1, madeira, n, { camada, bisel: 1, contorno: 0.42, frente: 0.8, pincel: comAneis(x, y, r) })
}

interface DaTora {
  readonly camada?: number
  /** Como acaba cada ponta: a partida vem em lascas. */
  readonly partida?: 'fim' | 'comeco'
  readonly tom?: number
}

/** Uma tora ou viga deitada, de um ponto a outro, com `largura` px, da altura `z0` à `z1`. */
export function porViga(o: Obra, [ax, ay]: Ponto, [bx, by]: Ponto, largura: number, [z0, z1]: Ponto, madeira: MaterialDaPeca, n: number, { camada = 3, partida, tom = 0 }: DaTora = {}): void {
  const ang = Math.atan2(by - ay, bx - ax)
  const longo = Math.hypot(bx - ax, by - ay)
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const reta = barra(ax, ay, bx, by, largura)
  const aoLongo = (x: number, y: number): number => (x - ax) * co + (y - ay) * si
  const forma: Forma = partida === undefined ? reta : {
    b: reta.b,
    d: (x, y) => {
      const v = (y - ay) * co - (x - ax) * si
      const lasca = (ruido(v * 0.42 + n, 3) + 0.5) * largura * 1.1 + Math.abs(ruido(v * 1.1, n)) * 5
      const u = aoLongo(x, y)
      return Math.max(reta.d(x, y), partida === 'fim' ? u - longo + lasca : lasca - u)
    },
  }
  o.bloco(forma, z0, z1, madeira, n, {
    camada, eixo: ang, bisel: Math.min(2.4, largura * 0.26), contorno: 0.42, frente: 0.82,
    pincel: (x, y, s, _z, topo) => {
      if (!topo) return
      const u = aoLongo(x, y)
      const v = Math.abs((y - ay) * co - (x - ax) * si) / (largura / 2)
      const doFim = partida === 'fim' ? longo - u : partida === 'comeco' ? u : 99
      if (doFim < 15) puxar(s, CORTE_DA_MADEIRA, dentro(doFim - 9 - ruido(x * 0.5, y * 0.5) * 9, 5) * 0.8)
      s[3] += tom + (sorteado(n) - 0.5) * 0.14 - v * v * 0.1
      if (Math.abs(ruido(u * 0.03 + n * 5, v * 2.2)) < 0.02) s[3] -= 0.18
    },
  })
}

/** Uma tábua pregada: a viga fina e chata, com dois cravos em cada ponta. */
export function porTabua(o: Obra, a: Ponto, b: Ponto, largura: number, z: number, madeira: MaterialDaPeca, n: number, mais: DaTora = {}): void {
  porViga(o, a, b, largura, [z, z + 3], madeira, n, mais)
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0])
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  for (const [i, [[x, y], lado]] of ([[a, 1], [b, -1]] as const).entries()) {
    if (mais.partida === (i === 0 ? 'comeco' : 'fim')) continue
    for (const v of [-0.24, 0.24]) porCravo(o, x + co * lado * 5 - si * v * largura, y + si * lado * 5 + co * v * largura, z + 3, n + 1, (mais.camada ?? 3) + 1)
  }
}

export function porCravo(o: Obra, x: number, y: number, z: number, n: number, camada = 4, r = 1.2): void {
  o.chapa(elipse(x, y, r, r), z + 0.3, FERRO_ESCURO, n, { camada, bisel: 0.5, contorno: 0.3 })
}

/** A corda por uma fila de pontos, com a torcida. */
export function porCorda(o: Obra, pontos: readonly Ponto[], r: number, z: number, n: number, camada = 4, cor: Rgb = CORDA): void {
  o.bloco(cadeia(pontos, r), z, z + r * 1.6, cor, n, {
    camada, bisel: r * 0.7, contorno: 0.42,
    pincel: (x, y, s, _z, topo) => { if (topo && naRepeticao(x * 0.8 + y * 1.1, 3.6) < 1.3) s[3] -= 0.2 },
  })
}

/** A curva macia por quatro pontos de controle, em `n` pedaços. */
export function curvaDe([a, b, c, d]: readonly [Ponto, Ponto, Ponto, Ponto], n = 14): readonly Ponto[] {
  return Array.from({ length: n + 1 }, (_, i): Ponto => {
    const t = i / n
    const [p, r] = [1 - t, t]
    const em = (k: 0 | 1): number => p ** 3 * a[k] + 3 * p * p * r * b[k] + 3 * p * r * r * c[k] + r ** 3 * d[k]
    return [em(0), em(1)]
  })
}

// ---------- o que nasce na caverna ----------

export interface CorQueBrilha {
  readonly funda: Rgb
  readonly cor: Rgb
  readonly clara: Rgb
}

export interface Cristal {
  readonly x: number
  readonly y: number
  /** Para onde ele tomba, em graus, e quanto a ponta anda para lá, em px. */
  readonly rumo: number
  readonly anda: number
  readonly raio: number
  readonly alto: number
}

/** De onde em diante o cristal afina para a ponta, em fração do comprido. */
const COMECA_A_PONTA = 0.66

/** Um cristal de seis faces, tombado para fora: cada face pega a luz da tela do jeito dela. */
export function porCristal(o: Obra, q: number, { x, y, rumo, anda, raio, alto }: Cristal, { funda, cor, clara }: CorQueBrilha, n: number, camada = 3): void {
  const [co, si] = [Math.cos(rumo * GRAU), Math.sin(rumo * GRAU)]
  const giro = sorteado(n) * 1.04
  const meio = (z: number): Ponto => [x + (co * anda * z) / alto, y + (si * anda * z) / alto]
  const pincel: Pincel = (px, py, s, z) => {
    const [cx, cy] = meio(z)
    const [dx, dy] = [px - cx, py - cy]
    const face = Math.floor((Math.atan2(dy, dx) - giro) / (Math.PI / 3))
    const normal = (face + 0.5) * (Math.PI / 3) + giro
    const [nx, ny] = naTela(Math.cos(normal), Math.sin(normal), q)
    const daFace = naRepeticao(Math.atan2(dy, dx) - giro, Math.PI / 3) / (Math.PI / 3)
    const t = z / alto
    const luz = 0.46 + (nx * LUZ_X + ny * LUZ_Y) * 0.4 + (t - 0.5) * 0.24 + (t > COMECA_A_PONTA ? 0.1 : 0) + ruido(daFace * 5 + face * 7, z * 0.07) * 0.2
    const tom = luz < 0.5 ? misturar(funda, cor, Math.max(0, luz * 2)) : misturar(cor, clara, Math.min(1, luz * 2 - 1))
    s[0] = tom[0]
    s[1] = tom[1]
    s[2] = tom[2]
    // O fio claro da quina entre duas faces.
    const daQuina = Math.min(daFace, 1 - daFace) * Math.hypot(dx, dy) * 1.05
    s[3] = dentro(daQuina - 0.55) * 0.16 * (0.4 + t)
  }
  const pe = seisLados(x, y, raio * 0.92, giro)
  o.sombra(capsula(x, y, x + co * anda * 0.7, y + si * anda * 0.7, raio * 0.8), alto * 0.42, 0.22)
  for (const z of alturas(0, alto, 1.3)) {
    const t = z / alto
    const r = t < COMECA_A_PONTA ? raio * (0.92 + 0.08 * (t / COMECA_A_PONTA)) : Math.max(0.5, raio * (1 - (t - COMECA_A_PONTA) / (1 - COMECA_A_PONTA)))
    const [cx, cy] = meio(z)
    o.chapa(z === 0 ? pe : seisLados(cx, cy, r, giro), z, cor, n, { camada, bisel: 0, contorno: z === 0 ? 0.4 : 0.06, pincel })
  }
}

const seisLados = (x: number, y: number, r: number, giro: number): Forma =>
  poligono(Array.from({ length: 6 }, (_, i): Ponto => [x + Math.cos(giro + (i * Math.PI) / 3) * r, y + Math.sin(giro + (i * Math.PI) / 3) * r]))

export interface Cogumelo {
  readonly x: number
  readonly y: number
  readonly raio: number
  readonly alto: number
  /** Onde fica o pé, contado do meio do chapéu. */
  readonly pe?: Ponto
  readonly pintas?: number
}

/** Um cogumelo visto do alto: o chapéu em cúpula, com as pintas claras e a aba que brilha, e o pé, que a 3/4 mostra. */
export function porCogumelo(o: Obra, q: number, { x, y, raio, alto, pe = [0, 0], pintas = 7 }: Cogumelo, { funda, cor, clara }: CorQueBrilha, n: number, camada = 3): void {
  const [px, py] = [x + pe[0], y + pe[1]]
  const aba = alto * 0.6
  o.sombra(elipse(x, y, raio * 0.94, raio * 0.94), alto * 0.7, 0.26, true)
  o.sombra(elipse(px, py, raio * 0.3, raio * 0.3), aba * 0.5, 0.24)
  for (const z of alturas(0, aba, 1.4)) {
    const t = z / aba
    const r = raio * (0.3 - 0.1 * Math.sin(t * Math.PI * 0.8))
    o.chapa(elipse(px + (x - px) * t, py + (y - py) * t, r, r), z, OSSO, n, { camada, bisel: 0, contorno: z === 0 ? 0.36 : 0.1, pincel: (_ax, _ay, s) => { puxar(s, misturar(funda, OSSO, 0.45), 0.55 * t); s[3] -= 0.16 - t * 0.06 } })
  }
  const daPinta = Array.from({ length: pintas }, (_, i): readonly [number, number, number] => {
    const [ang, longe] = [(i * 2.4 + sorteado(n + i)) % (Math.PI * 2), i === 0 ? 0.12 : 0.34 + sorteado(n * 3 + i) * 0.42]
    return [x + Math.cos(ang) * raio * longe, y + Math.sin(ang) * raio * longe, raio * (0.075 + sorteado(n * 5 + i) * 0.075)]
  })
  const pincel: Pincel = (ax, ay, s) => {
    const [dx, dy] = [(ax - x) / raio, (ay - y) / raio]
    const d = Math.min(1, Math.hypot(dx, dy))
    const [nx, ny] = naTela(dx, dy, q)
    const ang = Math.atan2(dy, dx)
    const luz = 0.56 + (nx * LUZ_X + ny * LUZ_Y) * 0.42 - d * d * 0.16 + ruido(ang * 9 + n, d * 3) * 0.12
    const tom = luz < 0.5 ? misturar(funda, cor, Math.max(0, luz * 2)) : misturar(cor, clara, Math.min(1, luz * 2 - 1))
    s[0] = tom[0]
    s[1] = tom[1]
    s[2] = tom[2]
    s[3] = 0
    for (const [mx, my, r] of daPinta) {
      const longe = Math.hypot(ax - mx, ay - my) - r - ruido(ax * 0.4, ay * 0.4) * 0.9
      if (longe < 1) puxar(s, clara, dentro(longe, 1.2) * 0.85)
    }
    puxar(s, clara, dentro(0.93 - d, 0.09) * 0.5)
  }
  for (const z of alturas(aba, alto, 1)) {
    const t = (z - aba) / (alto - aba)
    const r = raio * Math.sqrt(Math.max(0, 1 - (t * 0.96) ** 2.2))
    o.chapa(roida(elipse(x, y, r, r), raio * 0.03, n), z, cor, n, { camada: camada + 1, bisel: 0, contorno: z === aba ? 0.42 : 0, pincel })
  }
}

// ---------- o lampião ----------

/** O lampião de mineiro: o tanque de ferro, a gaiola de latão com o vidro e a argola. `aceso` = a chama no vidro. */
export function porLampiao(o: Obra, x: number, y: number, z: number, t: number, latao: Rgb, n: number, aceso: boolean, camada = 4): void {
  const p = o.em(x, y)
  const vidro: Rgb = aceso ? CHAMA : [0x9c, 0xa6, 0xa4]
  p.bloco(elipse(0, 0, 9 * t, 9 * t), z, z + 7 * t, latao, n, { camada, bisel: 1.4 * t, contorno: 0.46 })
  p.bloco(elipse(0, 0, 7.2 * t, 7.2 * t), z + 7 * t, z + 16 * t, vidro, n + 1, { camada, contorno: 0.3, frente: 1.04 })
  for (let i = 0; i < 4; i += 1) {
    const ang = (i * Math.PI) / 2 + 0.7
    p.bloco(elipse(Math.cos(ang) * 7.4 * t, Math.sin(ang) * 7.4 * t, 1.3 * t, 1.3 * t), z + 7 * t, z + 17 * t, latao, n + 2, { camada, contorno: 0.36 })
  }
  p.bloco(elipse(0, 0, 8.2 * t, 8.2 * t), z + 16 * t, z + 19 * t, latao, n + 3, {
    camada, bisel: 1.6 * t, contorno: 0.46,
    pincel: (px, py, s, _z, topo) => { if (topo && Math.abs(Math.hypot(px, py) - 5.4 * t) < 0.7 * t) s[3] -= 0.2 },
  })
  p.bloco(elipse(0, 0, 3.6 * t, 3.6 * t), z + 19 * t, z + 22 * t, aceso ? CHAMA : FERRO_ESCURO, n + 4, { camada, bisel: 1, contorno: 0.4 })
}
