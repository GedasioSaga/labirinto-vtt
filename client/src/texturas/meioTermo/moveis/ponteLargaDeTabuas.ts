/**
 * PONTE LARGA DE PRANCHAS (22/12/2026, item 16 do goal, família "Pontes de pedra e de tábua"): a ponte de madeira da
 * estrada, por onde passa carroça, vista de cima. Pranchas grossas atravessadas, cada uma de uma largura, de um tom e um
 * nada fora do esquadro, com o filete claro do corte nas pontas e a fresta em cunha entre elas; de cada lado, por cima,
 * uma viga grossa com um pilarete quadrado a cada três casas.
 *
 * A 25% de zoom sobram a escada larga de pranchas, de beira desigual, as duas faixas escuras das vigas e os quadrados
 * claros dos pilaretes: é o que a separa da ponte de hoje (`ponte.ts`), de tábua fina e corrimão reto, e do cais de tábuas
 * tortas, que é estreito e tem estaca redonda.
 *
 * As frestas são vazadas: por baixo só há um escuro transparente, e quem aparece é a água ou o chão do mapa.
 *
 * A ponte corre no lado maior da pegada. Esticada, ganha pranchas e pilaretes, nunca prancha esticada. Material: `madeira`.
 * Lê `c.giro` (a luz) e `c.variante` (o jeito que sai do id: duas pontes emendadas não repetem as pranchas). As outras
 * versões estão em `versoes/ponteLargaDeTabuasVersoes.ts`.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import { caixa, type Forma, type Ponto } from './formas'
import { contato, type Cena } from './motor'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { liso, type Risco } from './apoioDosLivrosEPapeis'
import { doJeito } from './apoioDoCais'
import { ESCURO_DA_PONTE, madeirasDaPonte, ponteDaPegada, porPilarete, porPrancha, rachaAoComprido, vezes, type MadeirasDaPonte, type Ponta, type Ponte } from './apoioDasPontes'

// ---------- as medidas (px do protótipo, na largura de fábrica) ----------

/** A meia largura de fábrica (3 casas): na ponte mais estreita a viga e o pilarete encolhem, para sobrar caminho. */
const MEIA_DE_FABRICA = 84
/** A viga de cada lado (0,4 casa) e quanto a ponta das pranchas passa dela. */
const MEIA_VIGA = 11.2
const PONTA_PARA_FORA = 11
/** O pilarete quadrado, de quanto em quanto ele vem (perto de 3 casas) e quanto passa da viga. */
const MEIO_PILARETE = 14
const VAO_DOS_PILARETES = 160
const PILARETE_ACIMA = 20
/** As pranchas vão de 0,3 a 0,6 casa. */
const PRANCHA: Ponto = [18, 33]
/** Quanto a prancha sai do esquadro (rad): é o que abre a fresta em cunha. */
const TORTA = 0.023
const FRESTA = 0.8
/** A altura do tampo até a água, em casas. */
const ALTURA = 0.4
/** Nas pontas a ponte encosta na margem: a sombra dela some este tanto antes (px). */
const ENCOSTA = 10

/**
 * O escuro debaixo do tabuado, por cima da sombra no chão: as frestas são vazadas e a água aparece por elas. Mais forte que
 * isto, a soma com a sombra passava do ponto em que o motor levanta o escuro, e a beira do vão saía pontilhada.
 */
export const ALFA_DO_VAO = 0.3
const VAO_ESCURO = liso([0x26, 0x23, 0x21])

export interface ObraDeTabuas {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly P: Ponte
  readonly mad: MadeirasDaPonte
  readonly k: number
  /** O eixo de cada viga e a beira de dentro dela, a partir do meio da ponte. */
  readonly viga: number
  readonly dentro: number
  readonly sem: number
}

export function abrirObra(c: ContextoDoMovel, cena: Cena, sem: number): ObraDeTabuas {
  cena.corDoPiso = ESCURO_DA_PONTE
  const P = ponteDaPegada(c, cena)
  const k = Math.min(1, P.meia / MEIA_DE_FABRICA)
  const viga = P.meia - (PONTA_PARA_FORA + MEIA_VIGA) * k
  return { c, cena, P, mad: madeirasDaPonte(c.m.madeira), k, viga, dentro: viga - MEIA_VIGA * k, sem: doJeito(c, sem) }
}

// ---------- as pranchas ----------

/** Uma prancha da fileira: o meio, quanto ela sai do esquadro, o meio comprimento e a meia largura. */
export interface PranchaDaFileira {
  readonly i: number
  readonly a: number
  readonly b: number
  readonly torta: number
  readonly meio: number
  readonly meia: number
}

/** Reparte o trecho em pranchas. A fresta do meio é o que falta para as duas pontas tortas não se encostarem. */
export function fileira(a0: number, a1: number, b: number, meio: number, sem: number, torta = TORTA): PranchaDaFileira[] {
  const n = Math.max(2, Math.round((a1 - a0) / ((PRANCHA[0] + PRANCHA[1]) / 2 + 1.6)))
  const larguras = Array.from({ length: n }, (_, i) => PRANCHA[0] + (PRANCHA[1] - PRANCHA[0]) * hash(i, sem, 5301))
  const tortas = Array.from({ length: n }, (_, i) => (i % 2 === 0 ? 1 : -1) * torta * (hash(i, sem, 5302) * 1.3 - 0.3))
  const frestas = tortas.slice(1).map((t, i) => FRESTA + Math.abs(t - tortas[i]) * meio)
  const soma = (v: readonly number[]): number => v.reduce((s, x) => s + x, 0)
  const cabe = (a1 - a0 - soma(frestas) - 1.6) / soma(larguras)
  let de = a0 + 0.8
  return larguras.map((l, i): PranchaDaFileira => {
    const larga = l * cabe
    const a = de + larga / 2
    de += larga + (frestas[i] ?? 0)
    return { i, a, b: b + (hash(i, sem, 5303) - 0.5) * 3.4, torta: tortas[i], meio: meio - 5 * hash(i, sem, 5304) ** 1.5, meia: larga / 2 }
  })
}

/** A cor de uma prancha: quase todas velhas, e uma gasta ou uma trocada há pouco espalhadas, nunca duas iguais juntas. */
export function corDaPrancha(mad: MadeirasDaPonte, i: number, sem: number): Rgb {
  const q = (i * 0.618 + hash(3, sem, 5311) + hash(i, sem, 5312) * 0.1) % 1
  const cor = q < 0.2 ? misturar(mad.velha, mad.gasta, 0.7) : q < 0.36 ? misturar(mad.velha, mad.nova, 0.5) : q < 0.58 ? misturar(mad.velha, mad.gasta, 0.3) : q < 0.76 ? vezes(mad.velha, 1.1) : mad.velha
  return vezes(cor, 0.96 + 0.09 * hash(i, sem, 5313))
}

const pontaSorteada = (i: number, sem: number): Ponta => (hash(i, sem, 5314) < 0.55 ? 'serrada' : 'gasta')

/** Até onde o pé da viga escurece as pranchas (px). */
const ESCURO_DA_VIGA = 9

/** As duas trilhas que as rodas alisaram e o escuro no pé da viga. `dentro` infinito: não há viga ali. */
function luzDoTabuado(k: number, dentro: number): (a: number, b: number) => number {
  return (_a, b) => {
    const longe = b < 0 ? -b : b
    const t = (longe - 27 * k) / (12 * k)
    const trilha = t > -1 && t < 1 ? 0.1 * (1 - t * t) ** 2 : 0
    const pe = 1 - (dentro - longe) / ESCURO_DA_VIGA
    // Passada a beira da viga é a ponta da prancha, do lado de fora: ali já bate luz.
    return pe > 0 && pe < 1.4 ? trilha - 0.22 * pe * pe : trilha
  }
}

/** As linhas de pregos: em cima das longarinas escondidas, um par por prancha. */
const PREGOS_EM = 24

export interface MudancaDaPrancha {
  readonly pontas?: readonly [Ponta, Ponta]
  readonly cor?: Rgb
  readonly degrau?: number
}

/** Prega uma prancha da fileira. `degrau`: quanto ela passa do que está embaixo (a que se soltou e cruzou as outras). */
export function pregar(o: ObraDeTabuas, p: PranchaDaFileira, dentro: number, muda: MudancaDaPrancha = {}): Forma {
  const { k, sem } = o
  const pregos = [-1, 1].flatMap((lado): Ponto[] => {
    const u = lado * PREGOS_EM * k - p.b
    return Math.abs(u) > p.meio - 6 ? [] : [[u + (hash(p.i, sem, 5321) - 0.5) * 3, p.meia * 0.52], [u + (hash(p.i, sem, 5322) - 0.5) * 3, -p.meia * 0.5]]
  })
  return porPrancha(o.P, {
    ...p,
    ang: QUARTO + p.torta,
    cor: muda.cor ?? corDaPrancha(o.mad, p.i, sem),
    sem: sem + 20 + p.i * 7,
    pontas: muda.pontas ?? [pontaSorteada(p.i * 2, sem), pontaSorteada(p.i * 2 + 1, sem)],
    pregos,
    noLugar: luzDoTabuado(k, dentro),
    projeta: muda.degrau === undefined ? undefined : { dist: 1 + muda.degrau * 0.36, forca: 0.42, suave: 1.3 },
  })
}

// ---------- as vigas, as longarinas e os pilaretes ----------

/** Uma viga ao comprido, de `a0` a `a1`, com o eixo em `b`. */
export interface Viga {
  readonly a0: number
  readonly a1: number
  readonly b: number
  readonly meia: number
  readonly cor: Rgb
  readonly sem: number
  readonly pontas?: readonly [Ponta, Ponta]
  readonly ang?: number
  /** Quanto ela passa do que está embaixo (px): a sombra que ela faz no tabuado. */
  readonly degrau?: number
}

export function porViga(o: ObraDeTabuas, v: Viga): Forma {
  const meio = (v.a1 - v.a0) / 2
  const rachas: Risco[] = Array.from({ length: Math.max(1, Math.round(meio / 60)) }, (_, i) => {
    const de = (hash(i, v.sem, 5331) * 1.4 - 0.9) * meio
    return rachaAoComprido(de, de + 26 + 40 * hash(i, v.sem, 5332), (hash(i, v.sem, 5333) - 0.5) * v.meia, 0.75, v.sem + i)
  })
  return porPrancha(o.P, {
    a: (v.a0 + v.a1) / 2,
    b: v.b,
    ang: v.ang ?? 0,
    meio,
    meia: v.meia,
    cor: v.cor,
    sem: v.sem,
    pontas: v.pontas ?? ['serrada', 'serrada'],
    bisel: v.meia * 0.24,
    roida: 1.4,
    veio: 1.15,
    projeta: v.degrau === undefined ? undefined : { dist: v.degrau * 0.36, forca: 0.44, suave: 1.6 },
    porCima: (u, w, s, escala) => { for (const racha of rachas) racha(u, w, s, escala) },
  })
}

/** Onde ficam os pilaretes ao comprido. */
export function lugaresDosPilaretes(o: ObraDeTabuas): number[] {
  const beira = o.P.ida - (MEIO_PILARETE + 1.5) * o.k
  const n = Math.max(1, Math.round((beira * 2) / VAO_DOS_PILARETES))
  return Array.from({ length: n + 1 }, (_, i) => -beira + (i * beira * 2) / n)
}

/** As duas vigas de cima, emendadas debaixo dos pilaretes, e os pilaretes. */
export function porVigasEPilaretes(o: ObraDeTabuas): void {
  const { k, sem, mad, P } = o
  const onde = lugaresDosPilaretes(o)
  const cor = misturar(mad.gasta, mad.funda, 0.18)
  for (const lado of [-1, 1] as const) {
    const cortes = [-P.ida + 1, ...onde.slice(1, -1), P.ida - 1]
    cortes.slice(1).forEach((ate, i) => porViga(o, { a0: cortes[i] + (i === 0 ? 0 : 0.6), a1: ate - 0.6, b: lado * o.viga + (hash(i, sem + lado, 5341) - 0.5) * 1.6, meia: MEIA_VIGA * k, cor: vezes(cor, 0.95 + 0.12 * hash(i, sem + lado, 5342)), sem: sem + 300 + lado * 20 + i, degrau: 13 }))
  }
  for (const lado of [-1, 1] as const) {
    onde.forEach((a, i) => porPilarete(P, { a, b: lado * o.viga, meio: MEIO_PILARETE * k, cor: vezes(mad.gasta, 0.92), sem: sem + 340 + lado * 20 + i, alto: PILARETE_ACIMA, ang: (hash(i, sem + lado, 5343) - 0.5) * 0.09 }))
  }
}

/** As longarinas debaixo das pranchas: só aparecem onde falta uma. */
export function porLongarinas(o: ObraDeTabuas, a0: number, a1: number): void {
  for (const [i, b] of [-46, 0, 46].entries()) porViga(o, { a0, a1, b: b * o.k, meia: 7 * o.k, cor: vezes(o.mad.funda, 1.05), sem: o.sem + 400 + i })
}

/** O escuro transparente debaixo do tabuado, a sombra na água e o encosto nas margens. */
export function porVao(o: ObraDeTabuas, a0: number, a1: number): void {
  const { P, k } = o
  const b = P.meia - 8 * k
  P.por(caixa(a0 + 3, -b, a1 - 3, b), VAO_ESCURO, { bisel: 0, contorno: 0, alfa: ALFA_DO_VAO, suave: 2 })
  P.sombra({ forma: caixa(a0 + ENCOSTA, -P.meia + 3, a1 - ENCOSTA, P.meia - 3), z: o.c.g * ALTURA, solta: true, forca: 0.4 })
  P.sombra(contato(caixa(a0 + 1, -P.meia + 3, a1 - 1, P.meia - 3)))
}

export const montarPonteLargaDeTabuas: MontarMovel = (c, cena) => {
  const o = abrirObra(c, cena, 23)
  porVao(o, -o.P.ida, o.P.ida)
  for (const p of fileira(-o.P.ida, o.P.ida, 0, o.P.meia - 2, o.sem)) pregar(o, p, o.dentro)
  porVigasEPilaretes(o)
}
