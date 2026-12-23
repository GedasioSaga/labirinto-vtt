/**
 * MESA VELHA (22/12/2026): a mesa comum em mau estado, na mesma pegada dela, para o mestre trocar uma pela outra sem
 * mexer no resto da sala.
 *
 * DE CIMA são cinco tábuas de larguras e pontas desiguais, com a fresta aberta de verdade (o furo está na forma: por
 * ela se vê o chão, na sombra da mesa), as quatro pernas nas quinas e o que ficou de anos de uso: a roda do copo, a
 * mancha de vinho, o risco da faca, a trinca comprida, um canto lascado. A 25% de zoom sobra uma mesa parda, listrada de escuro e de
 * pontas tortas ao lado da mesa boa, que é lisa e de quina reta.
 *
 * O veio corre no lado comprido em qualquer pegada; a mesa mais longa ganha tábua mais longa, e a mais funda, mais
 * tábuas. As outras versões moram em `versoes/mesaVelhaVersoes.ts`. Material: `madeira`, sempre puxada para o pardo.
 */
import { hash, type Rgb } from '../../ruido'
import { caixa, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca } from './motor'
import { G, QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { levada, porNoLugar, prego, type Lugar, type Por } from './apoioDosCaixotes'
import { risco, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import { contornoDaPrancha, derramado, ESCURO_DO_GASTO, madeiraDeAnos, mioloDe, veioDeAnos, type Prancha } from './apoioDosMoveisGastos'

// ---------- as medidas (as da mesa comum, `mesaComPernas.ts`) ----------

export const ALTURA_DA_MESA = 0.5
const RECUO_DO_TAMPO = 0.075
export const LADO_DA_PERNA = 0.12
const LARGURA_DA_TABUA = 0.17
/** A fresta entre duas tábuas, em px do protótipo: larga o bastante para o chão aparecer nela a 1x. */
const FRESTA = 0.9
/** Quanto a cera se foi. */
const GASTA = 0.58

/** A mesa no referencial dela: o veio corre em x, seja qual for o lado comprido da pegada. */
export interface MesaVelha {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly lugar: Lugar
  readonly por: Por
  /** Meia pegada e meio tampo (px do protótipo). */
  readonly hw: number
  readonly hh: number
  readonly a: number
  readonly b: number
  /** Encolhe tudo junto na pegada menor que uma casa. */
  readonly k: number
  readonly mad: MaterialDaPeca
}

export function novaMesaVelha(c: ContextoDoMovel, cena: Cena): MesaVelha {
  const dePe = c.h > c.w
  const lugar: Lugar = { x: 0, y: 0, ang: dePe ? QUARTO : 0 }
  const [hw, hh] = dePe ? [c.hh, c.hw] : [c.hw, c.hh]
  const k = Math.min(1, (2 * Math.min(hw, hh)) / G)
  const recuo = RECUO_DO_TAMPO * G * k
  cena.corDoPiso = ESCURO_DO_GASTO
  return { c, cena, lugar, por: porNoLugar(c, cena, lugar), hw, hh, a: hw - recuo, b: hh - recuo, k, mad: madeiraDeAnos(c.m.madeira, GASTA) }
}

// ---------- o que o uso deixou ----------

export const VINHO_SECO: Rgb = [0x4c, 0x33, 0x27]
const FUNDO_DO_CORTE: Rgb = [0x56, 0x48, 0x3c]

/** A roda que o copo molhado deixou: aberta de um lado, mais forte do outro. */
export function rodaDeCopo(x: number, y: number, r: number, forca: number, sem: number): Risco {
  return (px, py, s, escala) => {
    const [dx, dy] = [px - x, py - y]
    const d = Math.hypot(dx, dy)
    if (d > r + 2) return
    const falha = Math.min(1, Math.max(0, 0.75 + ruido((dx / d) * 1.6 + sem * 3, (dy / d) * 1.6 + sem) * 2.6))
    tingir(s, VINHO_SECO, forca * falha * traco(d - r, 0.7, escala) + (d < r ? forca * 0.14 : 0))
  }
}

/** O risco da faca: um corte fino e escuro. */
export function corteDeFaca(ax: number, ay: number, bx: number, by: number): Risco {
  return risco([[ax, ay], [(ax + bx) / 2 + 0.4, (ay + by) / 2 - 0.5], [bx, by]], 0.42, FUNDO_DO_CORTE, 0.75)
}

// ---------- as tábuas ----------

/** O tampo em tábuas: cada uma com a largura, a ponta e o tom dela. */
export function pranchasDoTampo(m: MesaVelha, sem: number): Prancha[] {
  const n = Math.max(3, Math.round((2 * m.b) / (LARGURA_DA_TABUA * G * m.k)))
  const larg = (2 * m.b) / n
  const corte = (i: number): number => -m.b + i * larg + (i === 0 || i === n ? 0 : (hash(i, sem, 981) - 0.5) * larg * 0.34)
  return Array.from({ length: n }, (_, i): Prancha => ({
    // As de fora quase não encolhem: é debaixo da ponta delas que a perna aparece.
    x0: -m.a + (i === 0 || i === n - 1 ? 0.8 : 2.8) * m.k * hash(i, sem, 982),
    x1: m.a - (i === 0 || i === n - 1 ? 0.8 : 2.8) * m.k * hash(i, sem, 983),
    y0: corte(i) + (i === 0 ? 0 : FRESTA * m.k * (0.35 + 0.5 * hash(i, sem, 986))),
    y1: corte(i + 1) - (i === n - 1 ? 0 : FRESTA * m.k * (0.35 + 0.5 * hash(i, sem, 987))),
    tom: 0.9 + 0.2 * hash(i, sem, 984),
    sem: sem + 10 + i,
  }))
}

/** A grossura da tábua que aparece embaixo: um fio entre as tábuas (o resto da fresta é chão), inteira na de baixo. */
const GROSSURA_NA_FRESTA = 0.6
const GROSSURA_DE_BAIXO = 1.9

export interface FeitioDaPrancha {
  readonly marcas: readonly Risco[]
  /** É a tábua de baixo do tampo: a grossura dela aparece inteira. */
  readonly deBaixo: boolean
  /** O miolo claro da quebra, por baixo da pele. */
  readonly miolo?: Forma
}

/** Uma tábua do tampo: a grossura, mais escura, e a face de cima com o veio de anos e as marcas. */
export function porPrancha(m: MesaVelha, p: Prancha, forma: Forma, { marcas, deBaixo, miolo }: FeitioDaPrancha): void {
  const textura = veioDeAnos({ sem: p.sem, trincas: 2, de: p.x0, ate: p.x1, meio: (p.y0 + p.y1) / 2, m: (p.y1 - p.y0) / 2, marcas, dentro: m.lugar.ang === 0 ? undefined : (x, y) => [y, -x] })
  const grossura = (deBaixo ? GROSSURA_DE_BAIXO : GROSSURA_NA_FRESTA) * m.k
  m.por(miolo === undefined ? forma : uniao(forma, miolo), m.mad, { tabua: 0, bisel: 0, contorno: 0.1, dx: 0.4, dy: grossura, tom: p.tom * 0.6, semente: p.sem })
  if (miolo !== undefined) m.por(miolo, mioloDe(m.mad), { tabua: 0, bisel: 0.5, contorno: 0.18, semente: p.sem })
  m.por(forma, m.mad, { tabua: 0, bisel: 1.1, contorno: 0.1, tom: p.tom, semente: p.sem, textura })
}

/** Os pregos: dois em cada tábua, em cima de cada travessa. */
export function pregosDaPrancha(m: MesaVelha, p: Prancha, xs: readonly number[]): void {
  const [meio, abre] = [(p.y0 + p.y1) / 2, (p.y1 - p.y0) * 0.25]
  for (const x of xs) {
    if (x < p.x0 + 3 || x > p.x1 - 3) continue
    for (const lado of [-1, 1]) prego(m.por, x + 0.8 * (hash(x + lado, p.sem, 985) - 0.5), meio + lado * abre, 0.72 * m.k)
  }
}

// ---------- por baixo do tampo ----------

/** Onde ficam as duas travessas em que as tábuas são pregadas. */
export const travessasEm = (m: MesaVelha): readonly number[] => [-m.a * 0.7, m.a * 0.7]

/** Uma perna na quina da pegada, com a sombra dela: `torta` = quanto girou no lugar (rad). */
export function pernaDaMesa(m: MesaVelha, sx: number, sy: number, torta: number, tom = 0.66): void {
  const l = (LADO_DA_PERNA * G * m.k) / 2
  // Um nada para dentro: a perna torta, na quina certa, passava da pegada.
  const lugar: Lugar = { x: sx * (m.hw - l * 1.12), y: sy * (m.hh - l * 1.12), ang: torta }
  const forma = levada(caixa(-l, -l, l, l, 0.9), lugar)
  const noChao = levada(forma, m.lugar)
  m.cena.sombras.push(contato(noChao, 0.34), { forma: noChao, z: ALTURA_DA_MESA * m.c.g, suave: 0.9, forca: 0.3 })
  m.por(forma, m.mad, { eixo: torta + QUARTO, tabua: 0, bisel: 1, contorno: 0.14, tom, semente: 7 })
}

/** As travessas, no escuro de baixo do tampo: é nelas que o olho bate pela fresta. */
export function porTravessas(m: MesaVelha, onde: readonly number[] = travessasEm(m)): void {
  const l = 3.2 * m.k
  for (const x of onde) m.por(caixa(x - l, -m.b + 1.5, x + l, m.b - 1.5, 0.5), m.mad, { eixo: QUARTO, tabua: 0, bisel: 0.6, contorno: 0.1, tom: 0.46, semente: 8 })
}

/** O quanto o escuro de baixo fica para dentro da beira (px): rente a ela, saía em volta do tampo como um contorno. */
const RECUO_DO_ESCURO = 4.5
const FORCA_DO_ESCURO = 0.5

/**
 * A sombra do tampo de contorno `beira` (no referencial da mesa): a solta, que cai para baixo à direita, e o escuro de
 * debaixo dele, que é o que se vê pela fresta (só com a sombra do motor, a fresta mostrava o chão claro).
 */
export function sombraDoTampo(m: MesaVelha, beira: Forma): void {
  const forma = levada(beira, m.lugar)
  m.cena.sombras.push({ forma, z: 0, suave: 1.6, forca: 0.42 }, { forma, z: ALTURA_DA_MESA * m.c.g, solta: true, suave: 1.8, forca: 0.24 })
  const dentro: Forma = { b: beira.b, d: (x, y) => beira.d(x, y) + RECUO_DO_ESCURO * m.k }
  m.por(dentro, { classe: 'liso', rgb: ESCURO_DO_GASTO }, { tabua: 0, bisel: 0, contorno: 0, suave: 1.6, alfa: FORCA_DO_ESCURO })
}

/** As marcas do tampo inteiro. */
export function marcasDeUso({ a, b, k }: MesaVelha): Risco[] {
  return [
    derramado(-a * 0.46, b * 0.3, 11 * k, 7.5 * k, 0.3, 4, VINHO_SECO),
    rodaDeCopo(a * 0.3, -b * 0.36, 4.6 * k, 0.55, 1),
    rodaDeCopo(a * 0.42, -b * 0.1, 4.4 * k, 0.42, 2),
    rodaDeCopo(-a * 0.62, -b * 0.42, 4.6 * k, 0.4, 3),
    corteDeFaca(a * 0.56, b * 0.2, a * 0.76, b * 0.52),
    corteDeFaca(a * 0.6, b * 0.14, a * 0.74, b * 0.4),
  ]
}

/** Quanto do canto de cima, à esquerda, já lascou (px do protótipo): ali a perna aparece inteira. */
const CANTO_QUE_FALTA = 8.5

/** O contorno da tábua com a ponta da esquerda lascada de viés. */
const semOCanto = (p: Prancha, pontos: readonly Ponto[], k: number): Ponto[] =>
  pontos.map(([x, y], i): Ponto => [Math.max(x, p.x0 + k * (CANTO_QUE_FALTA * (1 - (y - p.y0) / (p.y1 - p.y0)) + 1.8 * (hash(i, p.sem, 988) - 0.5))), y])

export const montarMesaVelha: MontarMovel = (c, cena) => {
  const m = novaMesaVelha(c, cena)
  sombraDoTampo(m, caixa(-m.a, -m.b, m.a, m.b))
  for (const [sx, sy, torta] of [[-1, -1, 0.05], [1, -1, 0], [-1, 1, 0], [1, 1, -0.14]] as const) pernaDaMesa(m, sx, sy, torta)
  porTravessas(m)
  const marcas = marcasDeUso(m)
  const pranchas = pranchasDoTampo(m, 5)
  pranchas.forEach((p, i) => {
    const contorno = contornoDaPrancha(p, m.k)
    porPrancha(m, p, poligono(i === 0 ? semOCanto(p, contorno, m.k) : contorno), { marcas, deBaixo: i === pranchas.length - 1 })
    pregosDaPrancha(m, p, travessasEm(m))
  })
}

