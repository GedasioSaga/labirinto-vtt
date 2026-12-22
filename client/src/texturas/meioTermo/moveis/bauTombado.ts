/**
 * BAÚ TOMBADO visto de cima (22/12/2026, item 16, família Tesouro): o baú do catálogo caído de costas, com a tampa escancarada
 * no chão e o ouro correndo por cima dela. Conta saque, fuga ou desabamento; o baú de antes está sempre em pé e inteiro.
 *
 * De cima, o baú caído mostra três faixas: a FRENTE, que ficou para o alto, com as cintas, as cantoneiras e a fechadura; a
 * BOCA escura; e a TAMPA aberta no chão, de onde o ouro sai num leque, cheio perto e ralo longe. As três só combinam entre
 * si se saírem da mesma queda: por isso ele é montado em pé, tábua por tábua, e só depois derrubado pela conta
 * (`pousar`). A frente aponta para a luz e a boca para o lado contrário: é o que faz o claro, o preto e o ouro ficarem lado
 * a lado.
 *
 * A 25% de zoom sobra uma caixa parda com dois riscos claros, um fio escuro e a mancha de ouro que sai dele: "um baú virado".
 * Foi tentado o baú caído de frente, com a tampa pendurada por cima da boca: do alto ele lia como baú fechado, sem buraco.
 *
 * Materiais: `madeira` e `ferragens`, os do baú. O ouro é fixo. As outras versões estão em `versoes/bauTombadoVersoes.ts`.
 */
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { elipse, elipseGirada, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, type Cena, type MaterialDaPeca } from './motor'
import { misturar, type Rgb } from '../../ruido'
import { espalharPunhado } from '../../../carimbos/pintados/_punhado'
import { liso, noTamanho } from './apoioDosLivrosEPapeis'
import { casco, porBlocos, type Bloco, type Face, type Ponto3 } from './apoioDosMoveisGastos'
import { altoDaBeira, ferragem, naImagem, noPouso, PISO_DO_TESOURO, porChapa, porMoedaChata, porMonteDeMoedas, pousar, sortearMoeda, type Pouso } from './apoioDoTesouro'

/** A medida de partida (px do protótipo): 1,8 x 1,4 casa. */
export const PEGADA_DO_BAU_TOMBADO: Ponto = [100.8, 78.4]
/** De onde se olha: longe o bastante para o lado de cima não inchar. */
export const OLHO_DO_BAU = 340

// ---------- o baú em pé (px) ----------

/** Meia largura, meia fundura, a altura da caixa e a da tampa em arco: 0,8 casa de ponta a ponta. */
export const LARGA = 22.4
export const FUNDA = 12.4
export const CAIXA = 15.6
const ARCO = 8.2
/** Meia grossura das tábuas. */
const GROSSA = 1.15
const TABUAS_DA_PAREDE = 3
/** Onde ficam as duas cintas, e meia largura delas e das cantoneiras. */
const CINTAS = [-12.2, 12.2] as const
const MEIA_CINTA = 2.1
const MEIA_CANTONEIRA = 1.5
const CANTONEIRAS = [-LARGA + MEIA_CANTONEIRA, LARGA - MEIA_CANTONEIRA] as const

/** O arco da tampa: o raio, o meio dele, onde começa e quantas ripas o fazem. */
const RAIO = (FUNDA * FUNDA + ARCO * ARCO) / (2 * ARCO)
const MEIO_DO_ARCO = CAIXA + ARCO - RAIO
const COMECO = Math.atan2(RAIO - ARCO, FUNDA)
const RIPAS = 6
const PASSO_DA_RIPA = (Math.PI - 2 * COMECO) / RIPAS

/** A madeira por dentro do baú: anos sem luz. */
const POR_DENTRO: Rgb = [0x52, 0x40, 0x33]
const dentroDaCaixa = (m: MaterialDaPeca): MaterialDaPeca => ({ ...m, rgb: misturar(m.rgb, POR_DENTRO, 0.55) })

/** Os rebites de uma cinta: um em cada ponta da face dela que se vê. */
function rebites(c: ContextoDoMovel, cena: Cena, ferro: MaterialDaPeca, fracoes: readonly number[]): (face: Face) => void {
  return (face) => {
    if (face.qual !== 'w+') return
    for (const f of fracoes) {
      const [x, y] = face.ponto(face.a * f, 0)
      cena.partes.push(c.peca(elipse(x, y, 0.85, 0.85), ferro, { tabua: 0, bisel: 0.6, contorno: 0.34, tom: 0.94 * face.tom, semente: 5 }))
    }
  }
}

/** O buraco da fechadura: o furo redondo e a fenda embaixo dele. */
function buracoDaChave(c: ContextoDoMovel, cena: Cena): (face: Face) => void {
  return (face) => {
    if (face.qual !== 'w+') return
    const escuro = liso([0x3e, 0x31, 0x28])
    const [x, y] = face.ponto(0, 0.7)
    cena.partes.push(c.peca(elipse(x, y, 1.05, 0.9), escuro, { bisel: 0, contorno: 0, semente: 3 }))
    cena.partes.push(c.peca(poligono([face.ponto(-0.45, 0.6), face.ponto(0.45, 0.6), face.ponto(0.6, -1.7), face.ponto(-0.6, -1.7)]), escuro, { bisel: 0, contorno: 0, semente: 3 }))
  }
}

/** A caixa do baú em pé, da frente para +y: `dentro` é o que se vê pela boca, `frente` é a parede da fechadura, e o tom dela sobe quando ela cai de costas para a luz. */
export function caixaDoBau(c: ContextoDoMovel, cena: Cena, tomDeDentro = 0.74, tomDaFrente = 1): { readonly dentro: Bloco[]; readonly frente: Bloco[] } {
  const madeira = c.m.madeira
  const ferro = ferragem(c.m.ferragens)
  const deDentro = dentroDaCaixa(madeira)
  const meia = CAIXA / TABUAS_DA_PAREDE / 2
  const parede = (y: number, mat: MaterialDaPeca, tom: number, sem: number): Bloco[] =>
    Array.from({ length: TABUAS_DA_PAREDE }, (_, i): Bloco => ({ c: [0, y, meia * (2 * i + 1)], u: [LARGA, 0, 0], v: [0, 0, meia], w: [0, GROSSA, 0], mat, sem: sem + i, tom: tom * (1 + 0.05 * ((i % 2) - 0.5)), semSombra: true }))
  const lados = [-1, 1].map((lado): Bloco => ({ c: [lado * (LARGA - GROSSA), 0, CAIXA / 2], u: [0, FUNDA, 0], v: [0, 0, CAIXA / 2], w: [GROSSA, 0, 0], mat: madeira, sem: 41 + lado, tom: 0.92, semSombra: true }))
  const fundo = [-1, 0, 1].map((i): Bloco => ({ c: [0, (i * FUNDA * 2) / 3, GROSSA], u: [LARGA, 0, 0], v: [0, FUNDA / 3, 0], w: [0, 0, GROSSA], mat: deDentro, sem: 51 + i, tom: tomDeDentro * 0.82, semSombra: true }))
  const naFrente = (x: number, meiaLarga: number, fracoes: readonly number[]): Bloco => ({ c: [x, FUNDA + 0.4, CAIXA / 2], u: [0, 0, CAIXA / 2], v: [meiaLarga, 0, 0], w: [0, 0.5, 0], mat: ferro, sem: 61, sobe: 3, tom: Math.min(tomDaFrente, 1.03), semSombra: true, enfeite: rebites(c, cena, ferro, fracoes) })
  return {
    dentro: [...fundo, ...parede(-FUNDA + GROSSA, deDentro, tomDeDentro, 31), ...lados],
    frente: [
      ...parede(FUNDA - GROSSA, madeira, tomDaFrente, 21),
      ...CINTAS.map((x) => naFrente(x, MEIA_CINTA, [-0.72, 0.72])),
      ...CANTONEIRAS.map((x) => naFrente(x, MEIA_CANTONEIRA, [])),
      { c: [0, FUNDA + 0.7, CAIXA - 4.6], u: [3.4, 0, 0], v: [0, 0, 3.7], w: [0, 0.6, 0], mat: ferro, sem: 71, sobe: 6, semSombra: true, enfeite: buracoDaChave(c, cena) },
    ],
  }
}

export interface TampaDoBau {
  /** A moldura da boca dela, que se vê aberta. */
  readonly moldura: Bloco[]
  readonly ripas: Bloco[]
  /** As cintas por fora, que se veem fechada. */
  readonly cintas: Bloco[]
  /** As duas testeiras em arco: o contorno e para que lado cada uma olha. */
  readonly testeiras: readonly { readonly pontos: readonly Ponto3[]; readonly fora: Ponto3 }[]
}

/** Gira um ponto (ou um rumo, com `solto`) na dobradiça, de trás: 0 = fechada. */
function naDobradica(ang: number): { readonly ponto: (p: Ponto3) => Ponto3; readonly rumo: (p: Ponto3) => Ponto3 } {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const rumo = ([x, y, z]: Ponto3): Ponto3 => [x, y * co - z * si, y * si + z * co]
  return {
    rumo,
    ponto: ([x, y, z]) => {
      const [, dy, dz] = rumo([x, y + FUNDA, z - CAIXA])
      return [x, dy - FUNDA, dz + CAIXA]
    },
  }
}

/** A tampa em arco, de ripas, aberta em `abre` (rad). `tom` é o do lado que se vê. */
export function tampaDoBau(c: ContextoDoMovel, cena: Cena, abre: number, tom: number, porDentro: boolean): TampaDoBau {
  const { ponto, rumo } = naDobradica(abre)
  const mat = porDentro ? dentroDaCaixa(c.m.madeira) : c.m.madeira
  const ferro = ferragem(c.m.ferragens)
  const abrir = (b: Bloco): Bloco => ({ ...b, c: ponto(b.c), u: rumo(b.u), v: rumo(b.v), w: rumo(b.w) })
  const noArco = (i: number): { readonly n: Ponto3; readonly t: Ponto3 } => {
    const a = COMECO + (i + 0.5) * PASSO_DA_RIPA
    return { n: [0, Math.cos(a), Math.sin(a)], t: [0, -Math.sin(a), Math.cos(a)] }
  }
  const meiaRipa = RAIO * Math.sin(PASSO_DA_RIPA / 2)
  const em = (n: Ponto3, r: number, x = 0): Ponto3 => [x, n[1] * r, MEIO_DO_ARCO + n[2] * r]
  const vezes = (p: Ponto3, k: number): Ponto3 => [p[0] * k, p[1] * k, p[2] * k]
  const ripas = Array.from({ length: RIPAS }, (_, i): Bloco => {
    const { n, t } = noArco(i)
    return abrir({ c: em(n, RAIO - 0.9), u: [LARGA, 0, 0], v: vezes(t, meiaRipa + 0.15), w: vezes(n, 0.9), mat, sem: 81 + i, tom: tom * (1 + 0.05 * ((i % 2) - 0.5)), semSombra: true })
  })
  const cintas = [...CINTAS, ...CANTONEIRAS].flatMap((x, k) =>
    Array.from({ length: RIPAS }, (_, i): Bloco => {
      const { n, t } = noArco(i)
      return abrir({ c: em(n, RAIO + 0.4, x), u: vezes(t, meiaRipa + 0.35), v: [k < CINTAS.length ? MEIA_CINTA : MEIA_CANTONEIRA, 0, 0], w: vezes(n, 0.5), mat: ferro, sem: 91, sobe: 1.4, semSombra: true, enfeite: k < CINTAS.length && i % 2 === 0 ? rebites(c, cena, ferro, [0]) : undefined })
    }),
  )
  const barra = (c0: Ponto3, u: Ponto3, v: Ponto3): Bloco => abrir({ c: c0, u, v, w: [0, 0, 1], mat: c.m.madeira, sem: 101, tom: 1, sobe: 2, semSombra: true })
  const arco = Array.from({ length: 13 }, (_, i): Ponto => { const a = COMECO + ((Math.PI - 2 * COMECO) * i) / 12; return [Math.cos(a) * (RAIO - 0.3), MEIO_DO_ARCO + Math.sin(a) * (RAIO - 0.3)] })
  return {
    ripas,
    cintas,
    moldura: [
      ...[-1, 1].map((l) => barra([l * (LARGA - GROSSA), 0, CAIXA + 1], [0, FUNDA, 0], [GROSSA, 0, 0])),
      ...[-1, 1].map((l) => barra([0, l * (FUNDA - GROSSA), CAIXA + 1], [LARGA, 0, 0], [0, GROSSA, 0])),
    ],
    testeiras: [-1, 1].map((l) => ({ pontos: arco.map(([y, z]) => ponto([l * LARGA, y, z])), fora: [l, 0, 0] as const })),
  }
}

/** O contorno, na imagem, de uma caixa do baú em pé depois da queda. */
export function contornoCaido(p: Pouso, [x0, y0, z0]: Ponto3, [x1, y1, z1]: Ponto3): Forma {
  const leva = noPouso(p)
  const cantos = [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => naImagem(leva([x, y, z]), OLHO_DO_BAU))))
  return poligono(casco(cantos))
}

/** Põe os blocos do baú na cena, já derrubados. */
export function porCaidos(c: ContextoDoMovel, cena: Cena, blocos: readonly Bloco[], p: Pouso): void {
  porBlocos(c, cena, pousar(blocos, p), OLHO_DO_BAU)
}

/** As testeiras da tampa que aparecem. */
export function porTesteiras(c: ContextoDoMovel, cena: Cena, t: TampaDoBau, p: Pouso, tom = 0.94): void {
  const leva = noPouso(p)
  const origem = leva([0, 0, 0])
  for (const { pontos, fora } of t.testeiras) {
    const [x, y, z] = leva(fora)
    porChapa(c, cena, pontos.map(leva), [x - origem[0], y - origem[1], z - origem[2]], c.m.madeira, OLHO_DO_BAU, { semente: 111, tom, tabua: 5.2 })
  }
}

/** A sombra do baú no chão, na altura dele. */
export function sombraDoBau(cena: Cena, corpo: Forma, altura: number): void {
  cena.sombras.push(contato(corpo, 0.34), { forma: corpo, z: altura })
}

/** O escuro de dentro da caixa. */
const NO_FUNDO: MaterialDaPeca = liso([0x3a, 0x2c, 0x22])

/**
 * O escuro que nasce debaixo da frente e morre `ate` px para fora: a boca é funda. Sem ele a caixa caída lia como mala chata.
 */
export function porEscuroDaBoca(c: ContextoDoMovel, cena: Cena, p: Pouso, ate: number, forca: number): void {
  const leva = noPouso(p)
  const [a, b] = [naImagem(leva([-LARGA + 2, FUNDA - 2, CAIXA]), OLHO_DO_BAU), naImagem(leva([LARGA - 2, FUNDA - 2, CAIXA]), OLHO_DO_BAU)]
  const [dx, dy] = [Math.sin(p.vira), -Math.cos(p.vira)]
  const longe = (x: number, y: number): number => (x - a[0]) * dx + (y - a[1]) * dy
  const faixa = poligono([a, b, [b[0] + dx * ate, b[1] + dy * ate], [a[0] + dx * ate, a[1] + dy * ate]])
  cena.partes.push(c.peca(faixa, NO_FUNDO, { tabua: 0, bisel: 0, contorno: 0, suave: 1.4, textura: (_u, _v, x, y, _p, s) => {
    const k = Math.max(0, 1 - Math.max(0, longe(x, y)) / ate)
    s[5] = forca * k * (0.4 + 0.6 * k)
  } }))
}

/** A altura (px) que a sombra do baú caído tem: 0,35 casa. */
export const ALTURA_DO_CAIDO = 19.6

// ---------- a queda desta versão ----------

/** De costas, um pouco apoiado na tampa e num canto: a frente para o alto, a boca para baixo e para a direita. */
const DE_COSTAS: Pouso = { tomba: 1.13, rola: -0.1, vira: 2.05, x: -31.5, y: -7, z: 12.4 }
/** A tampa deitou no chão. */
const ESCANCARADA = 1.9

/** O lugar na imagem a `s` px da origem do baú, para o lado em que ele derrama, e `t` px de través. */
export function doDerrame(p: Pouso): (s: number, t: number) => Ponto {
  const [dx, dy] = [Math.sin(p.vira), -Math.cos(p.vira)]
  return (s, t) => [p.x + s * dx - t * dy, p.y + s * dy + t * dx]
}

export const montarBauTombado: MontarMovel = (c, cena) => {
  cena.corDoPiso = PISO_DO_TESOURO
  noTamanho(c, cena, PEGADA_DO_BAU_TOMBADO, (alvo) => {
    const em = doDerrame(DE_COSTAS)
    const rumo = Math.atan2(-Math.cos(DE_COSTAS.vira), Math.sin(DE_COSTAS.vira))
    const { dentro, frente } = caixaDoBau(c, alvo, 0.6)
    const tampa = tampaDoBau(c, alvo, ESCANCARADA, 0.8, true)
    sombraDoBau(alvo, contornoCaido(DE_COSTAS, [-LARGA, -FUNDA, 0], [LARGA, FUNDA, CAIXA]), ALTURA_DO_CAIDO)
    const [a, b, d, e] = [em(20, -LARGA), em(46, -LARGA), em(46, LARGA), em(20, LARGA)]
    sombraDoBau(alvo, poligono([a, b, d, e]), 8)

    // O que rolou para longe, por baixo de tudo: em grupinhos, cada vez mais ralo.
    const soltas = espalharPunhado({ quantos: 74, ninhos: 13, alcance: 7.5, raioMenor: 2.55, raioMaior: 3.1, vao: -1.7, limite: 200, semente: 1607, lugar: (q, r) => em(44 + 38 * q, (r - 0.5) * (30 + 22 * q)) })
    soltas.filter(({ x, y }) => Math.abs(x) < 46.5 && Math.abs(y) < 35.5).forEach((g, i) => porMoedaChata(c, alvo, sortearMoeda(g.x, g.y, i, 1607), 700 + i * 2))

    porCaidos(c, alvo, [...tampa.ripas, ...tampa.moldura], DE_COSTAS)
    porCaidos(c, alvo, dentro, DE_COSTAS)
    // O monte que saiu da boca, encheu a tampa e passou por cima da beira dela.
    const [m1, m2, m3] = [em(20, 0), em(36, 1), em(50, 3)]
    const beira = uniao(uniao(elipseGirada(m1[0], m1[1], 9.6, 16, rumo), elipseGirada(m2[0], m2[1], 13, 14.5, rumo)), elipseGirada(m3[0], m3[1], 11, 12.5, rumo))
    porMonteDeMoedas(c, alvo, { beira, alto: altoDaBeira(beira, 13), passo: 4.1, semente: 1621, escorre: 6, semSombra: true, cabe: (x, y) => (x - DE_COSTAS.x) * Math.cos(rumo) + (y - DE_COSTAS.y) * Math.sin(rumo) > 12 })
    porEscuroDaBoca(c, alvo, DE_COSTAS, 8, 0.5)
    porCaidos(c, alvo, frente, DE_COSTAS)
  })
}
