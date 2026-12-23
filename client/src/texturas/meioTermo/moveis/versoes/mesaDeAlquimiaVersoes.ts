/**
 * AS OUTRAS VERSÕES DA MESA DE ALQUIMIA (22/12/2026). A primeira, a arrumada, é a de `moveis/mesaDeAlquimia.ts`. Aqui:
 * - EM USO: a brasa acesa no fogareiro, a língua de fogo nas quinas, o clarão no tampo, o elixir borbulhando no frasco e
 *   o fio de vapor. É a única que ilumina (`lib/luzDoFogo.ts`, só nesta versão);
 * - a ABANDONADA: o alambique tombado e tomado de azinhavre, o fogareiro em cinza, o frasco quebrado com a mancha seca,
 *   as páginas soltas, o ramo morto, o pó e a teia no canto;
 * - a de VIAGEM, de 1 x 1 casa: a mesinha dobrável, com as dobradiças no meio, o alambique pequeno em cima da lamparina,
 *   o rolo de couro com os frascos, o almofariz e um ramo. Ela fica do tamanho dela no meio da pegada de 2 x 1.
 */
import type { VersoesDesenhadas } from '.'
import type { Rgb } from '../../../ruido'
import { caixa, capsula, elipse, poligono, uniao, type Forma, type Ponto } from '../formas'
import { ruido, type Cena, type Projecao } from '../motor'
import { materialDaPeca, QUARTO, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { levada, mancha, porNoLugar, type Lugar } from '../apoioDosCaixotes'
import { escrita, folhaSolta, liso, noTamanho, tingir, traco } from '../apoioDosLivrosEPapeis'
import { AMBAR, deitado, ladoDaLuz, texDoVidro, TURQUESA, VERMELHO, type Liquido, type Perfil } from '../apoioDosComesEBebes'
import { clarao } from '../apoioDoFogoEVela'
import { poeira, porTeias, teiaDeCanto } from '../apoioDasEstantes'
import { derramado } from '../apoioDosMoveisGastos'
import {
  alambique, almofariz, cano, corola, curvaDe, ELIXIR, FLOR_LILAS, FLOR_MURCHA, FLOR_RUBRA, fogareiro, fioDeVapor, ramo, texDoCobreDeitado, VIOLETA, type FlorDoRamo,
} from '../apoioDaAlquimia'
import {
  LUGAR_DO_FOGAREIRO, livroDeReceitas, marcasDaAlquimia, O_ALMOFARIZ, oAlambique, PEGADA_DA_MESA, RAMO_RUBRO, tampoDaAlquimia, vidrosDaMesa,
} from '../mesaDeAlquimia'

const RASA: Projecao = { dist: 0.9, forca: 0.36, suave: 0.6 }

/** O contexto da mesa na medida de partida: `noTamanho` leva o desenho pronto ao tamanho da pegada. */
function naPartida(c: ContextoDoMovel, [w, h]: Ponto): ContextoDoMovel {
  return { ...c, w, h, hw: w / 2, hh: h / 2 }
}

// ---------- em uso ----------

/** As bolhas do elixir: o meio (em raios do frasco) e o tamanho (px). */
const BOLHAS: readonly (readonly [number, number, number])[] = [[-0.62, 0.3, 0.8], [0.5, 0.58, 0.95], [0.72, -0.18, 0.7], [-0.2, 0.74, 0.6], [0.1, -0.74, 0.65]]

/** O tampo aceso pela brasa: mais laranja que o clarão da vela, porque a madeira daqui é escura. */
const COR_DA_BRASA_NO_TAMPO: Rgb = [0xd8, 0x92, 0x50]

const emUso: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DA_MESA, (cena) => {
    const m = naPartida(c, PEGADA_DA_MESA)
    const { x, y } = LUGAR_DO_FOGAREIRO
    tampoDaAlquimia(m, cena, { marcas: marcasDaAlquimia(), sem: 31 })
    clarao(c, cena, [x + 2, y + 1], 34, 28, 0.72, 9990, COR_DA_BRASA_NO_TAMPO)
    fogareiro(c, cena, LUGAR_DO_FOGAREIRO, 'aceso', 9940)
    vidrosDaMesa(c, cena)
    livroDeReceitas(c, cena, { x: 20.4, y: 8.6, ang: 0.07 }, 9955)
    almofariz(c, cena, { ...O_ALMOFARIZ, x: -18.6, y: 16, cabo: 0.3, moido: [0xb0, 0x60, 0x54] })
    ramo(c, cena, { x: 42.6, y: 9.6, ang: -1.5, flores: RAMO_RUBRO, talo: 11, sem: 9970 })
    const o = oAlambique(ELIXIR, (px, py, s, escala) => {
      for (const [bx, by, r] of BOLHAS) tingir(s, ELIXIR.aceso, 0.9 * traco(Math.hypot(px + 4.6 - bx * 5.4, py - 7.4 - by * 5.4) - r, 0.34, escala))
    })
    alambique(c, cena, o)
    // Uma flor já arrancada do ramo, a caminho do almofariz.
    cena.partes.push(c.peca(corola(3.4, 17.6, 2.4, 6, 0.4), liso(FLOR_RUBRA), { tabua: 0, bisel: 0.7, contorno: 0.16, semente: 9992, projeta: RASA }))
    fioDeVapor(c, cena, { x: -4.6, y: 5.4, sobe: 31, largo: 3.4, onda: 3.2, alfa: 0.62, sem: 2 })
  })
}

// ---------- abandonada ----------

const AZINHAVRE_VELHO = 0.85
/** O alambique visto de lado, com o fundo em x = -13: a barriga, o pescoço e o capelo. */
const ALAMBIQUE_DE_LADO: readonly Ponto[] = [
  [-13, -6], [-12.6, 0], [-13, 6], [-9.6, 9.4], [-4.6, 10.4], [0.4, 8.8], [3.6, 5.2], [5, 3.5], [7.6, 3.4], [9.4, 5.6], [12.8, 6.2], [16, 4], [17.2, 0],
  [16, -4], [12.8, -6.2], [9.4, -5.6], [7.6, -3.4], [5, -3.5], [3.6, -5.2], [0.4, -8.8], [-4.6, -10.4], [-9.6, -9.4],
]

/** A meia largura dele em cada ponto do eixo, tirada do mesmo contorno (as três quinas do fundo ficam de fora). */
const MEIAS = ALAMBIQUE_DE_LADO.slice(2, 13)
function meiaDoTombado(x: number): number {
  const i = Math.max(1, MEIAS.findIndex(([px]) => px >= x))
  const [[ax, ay], [bx, by]] = [MEIAS[i - 1], MEIAS[i]]
  const t = Math.max(0, Math.min(1, (x - ax) / (bx - ax)))
  return Math.max(1, ay + (by - ay) * t)
}

/** O alambique caído de lado: é o cobre inteiro que se vê, e por isso a barriga ganha a luz de um rolo, e não a de um disco. */
function alambiqueTombado(c: ContextoDoMovel, cena: Cena, lugar: Lugar, sem: number): void {
  const por = porNoLugar(c, cena, lugar)
  const cobre = c.m.metal
  const latao = materialDaPeca('latao')
  por(mancha(ALAMBIQUE_DE_LADO), cobre, {
    bisel: 1.5,
    contorno: 0.16,
    metal: 0.2,
    tom: 0.94,
    semente: sem,
    projeta: { dist: 2.8, forca: 0.42, suave: 1.3 },
    textura: texDoCobreDeitado(c, lugar, meiaDoTombado, AZINHAVRE_VELHO),
  })
  // O fundo escuro de tanto fogo, a cinta e a gola.
  por(poligono([[-13, -6.2], [-11, -7.4], [-11.4, 0], [-11, 7.4], [-13, 6.2], [-12.6, 0]]), liso([0x4a, 0x3e, 0x38]), { tabua: 0, bisel: 0.7, contorno: 0.16, semente: sem + 1 })
  por(cano([[6.1, -4], [6.4, 0], [6.1, 4]], 1.05, 1.05), latao, { bisel: 0.9, contorno: 0.18, metal: 0.1, tom: 0.9, semente: sem + 2, projeta: RASA })
  por(elipse(17.6, 0, 1.6, 1.6), latao, { bisel: 0.9, contorno: 0.18, metal: 0.1, tom: 0.9, semente: sem + 3, projeta: RASA })
}

const VIDRO_QUEBRADO: Liquido = { cor: [0x8e, 0x9e, 0x92], aceso: [0xce, 0xdc, 0xcc] }
/** O fundo do frasco que recebia, com a quebra em dente, e os cacos: o meio, o giro e o tamanho (px). */
const FUNDO_QUEBRADO: readonly Ponto[] = [[-4.6, 1.2], [-3.6, 3.6], [-1, 4.8], [2, 4.4], [2.6, 2.4], [1, 1.6], [2.4, 0], [0.2, -0.8], [0.6, -3], [-1.6, -2.2], [-3, -3.6], [-4.4, -1.6]]
const CACO: readonly Ponto[] = [[-1.2, 0.8], [0.1, -1.1], [1.3, 0.5], [0.2, 1]]
const CACOS: readonly (readonly [number, number, number, number])[] = [[5.4, -3.2, 0.6, 1.5], [7.2, 1.6, 2.2, 1.2], [3.2, 5.6, 3.7, 1.35], [-1.4, -6.4, 5.1, 1.05], [10.4, 4.6, 1.2, 0.9], [-7.2, 5.6, 4.4, 1]]

/** Um pedaço de vidro no tampo: o mesmo vidro dos frascos inteiros, sem líquido. */
function vidroPartido(c: ContextoDoMovel, cena: Cena, forma: Forma, fundo: number, sem: number): void {
  cena.partes.push(c.peca(forma, liso(VIDRO_QUEBRADO.cor), {
    tabua: 0,
    bisel: 0.5,
    contorno: 0.16,
    alfa: 0.9,
    semente: sem,
    projeta: RASA,
    textura: texDoVidro({ forma, fundo, liquido: VIDRO_QUEBRADO, forcaDoAro: 0.7, acende: 0.6, meiaLua: { t: fundo * 0.4, m: fundo * 0.16, ate: 0.4 } }, ladoDaLuz(c)),
  }))
}

const LUGAR_DO_CAIDO: Lugar = { x: -9, y: -6, ang: 0.5 }
const LUGAR_DA_QUEBRA: Lugar = { x: 21.5, y: 12, ang: 0.2 }
const MANCHA_SECA: Rgb = [0x3c, 0x40, 0x2e]
const PAPEL_VELHO: Rgb = [0xcc, 0xbf, 0x9e]
const RAMO_MORTO: readonly FlorDoRamo[] = [
  { x: 6.6, y: -4.4, r: 1.9, cor: FLOR_MURCHA }, { x: 10, y: -1, r: 2.1, cor: FLOR_MURCHA }, { x: 7.4, y: 3.8, r: 1.8, cor: FLOR_MURCHA },
]
/** As pétalas que caíram do ramo. */
const CAIDAS: readonly Ponto[] = [[34.4, -4.6], [37.8, -0.8], [35.4, 3.2]]
const VAZIO: Perfil = { corpo: 3, comprido: 6, ombro: 2.2, gargalo: 1.2, pescoco: 2.4 }

const abandonada: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DA_MESA, (cena) => {
    const m = naPartida(c, PEGADA_DA_MESA)
    const po = poeira({ hw: m.hw, hh: m.hh }, 0.5, 41)
    const seca = derramado(LUGAR_DA_QUEBRA.x + 1, LUGAR_DA_QUEBRA.y + 1, 14, 9, 0.62, 44, MANCHA_SECA)
    const tampo = tampoDaAlquimia(m, cena, { gasta: 0.55, marcas: [...marcasDaAlquimia(), seca, po], sem: 31 })
    fogareiro(c, cena, { x: -37, y: -7.4, ang: -0.1 }, 'cinza', 9940)
    folhaSolta(c, { ...cena, sombras: [] }, { x: 22, y: -14.4, ang: 0.34, a: 5.6, b: 7.2, cor: PAPEL_VELHO, sem: 10110, cantos: [[1, 1, 2.4]], riscos: [escrita({ x0: -4, y0: -5, x1: 4, linhas: 5, passo: 2, sem: 10110, aMao: true, ultima: 0.5 })] })
    folhaSolta(c, { ...cena, sombras: [] }, { x: -30, y: 17, ang: -0.3, a: 6.6, b: 5, cor: PAPEL_VELHO, sem: 10120, cantos: [[-1, 1, 2]], riscos: [escrita({ x0: -5, y0: -3, x1: 5, linhas: 4, passo: 2, sem: 10120, aMao: true, ultima: 0.4 })] })
    alambiqueTombado(c, cena, LUGAR_DO_CAIDO, 10130)
    // O bico, que se soltou, com o anel na ponta larga.
    cena.partes.push(c.peca(cano(curvaDe([-12, 17.4], [-3, 20.4], [5.4, 15]), 1.9, 0.9), c.m.metal, { bisel: 1.2, contorno: 0.16, metal: 0.12, tom: 0.84, semente: 10140, projeta: { dist: 1.3, forca: 0.38, suave: 0.8 } }))
    cena.partes.push(c.peca(capsula(-12.6, 15.8, -11.6, 19.2, 0.9), materialDaPeca('latao'), { bisel: 0.7, contorno: 0.18, tom: 0.9, semente: 10141, projeta: RASA }))
    vidroPartido(c, cena, levada(poligono(FUNDO_QUEBRADO), LUGAR_DA_QUEBRA), 4.4, 10150)
    CACOS.forEach(([x, y, ang, k], i) => vidroPartido(c, cena, levada(poligono(CACO.map(([px, py]): Ponto => [px * k, py * k])), { x: LUGAR_DA_QUEBRA.x + x, y: LUGAR_DA_QUEBRA.y + y, ang }), k, 10151 + i))
    vidroPartido(c, cena, levada(deitado(VAZIO), { x: 36.6, y: -16.6, ang: 0.35 }), 3, 10160)
    ramo(c, cena, { x: 42.6, y: 9, ang: -1.76, flores: RAMO_MORTO, talo: 10, morto: true, sem: 10170 })
    CAIDAS.forEach(([x, y], i) => cena.partes.push(c.peca(elipse(x, y, 1.3, 0.8), liso(FLOR_MURCHA), { tabua: 0, bisel: 0.4, contorno: 0.16, semente: 10180 + i, projeta: RASA })))
    const [cx, cy] = [tampo.a - 0.6, -tampo.b + 0.6]
    porTeias(c, cena, teiaDeCanto([cx, cy], [cx - 25, cy + 0.6], [cx - 0.6, cy + 19], 10190), [-tampo.a, -tampo.b, tampo.a, tampo.b], 10190)
  })
}

// ---------- de viagem ----------

/** A mesinha dobrável: 1 x 1 casa. */
const PEGADA_DE_VIAGEM: Ponto = [56, 56]
/** Os meios lados do tampo (px): a mesinha é mais larga que funda, e sobra o pé cruzado atrás e na frente. */
const MESINHA = { a: 25.4, b: 21.4 } as const
const COURO: Rgb = [0x8a, 0x5e, 0x42]
const COURO_FUNDO: Rgb = [0x5c, 0x3e, 0x30]
const LINHA_DO_COURO: Rgb = [0xce, 0xae, 0x80]

/** O tampo em duas folhas com as dobradiças de latão no meio, e os pés cruzados que aparecem nas duas beiras. */
function mesinhaDobravel(c: ContextoDoMovel, cena: Cena): void {
  const mad = c.m.madeira
  const latao = materialDaPeca('latao')
  const P = c.peca
  const { a, b } = MESINHA
  const inteiro = caixa(-a, -b, a, b, 1.6)
  const pe = (sx: number): Forma => uniao(capsula(sx * 19.6, -26, sx * 19.6, 26, 1.7), capsula(sx * 16.2, -24.4, sx * 16.2, 24.4, 1.4))
  for (const sx of [-1, 1]) {
    cena.sombras.push({ forma: pe(sx), z: 6, forca: 0.3 })
    cena.partes.push(P(pe(sx), mad, { tabua: 0, eixo: QUARTO, bisel: 1, contorno: 0.16, tom: 0.84, semente: 10200 }))
  }
  cena.sombras.push({ forma: inteiro, z: 0, suave: 1.6, forca: 0.3 }, { forma: inteiro, z: 0.42 * c.g, solta: true, suave: 1.8, forca: 0.26 })
  cena.partes.push(P(inteiro, mad, { tabua: 0, bisel: 0, contorno: 0.1, dx: 0.4, dy: 1.7, tom: 0.56, semente: 10201 }))
  for (const lado of [-1, 1]) {
    const [y0, y1] = lado < 0 ? [-b, -0.45] : [0.45, b]
    cena.partes.push(P(caixa(-a, y0, a, y1, 1.6), mad, {
      tabua: 7.4,
      bisel: 1.1,
      contorno: 0.12,
      tom: 0.98 + 0.05 * lado,
      semente: 10203 + lado,
    }))
  }
  for (const x of [-19.4, 19.4]) {
    cena.partes.push(
      P(caixa(x - 2.6, -2.5, x + 2.6, 2.5, 0.7), latao, { bisel: 0.7, contorno: 0.18, metal: 0.1, tom: 0.94, semente: 10207, projeta: RASA }),
      P(capsula(x - 2.6, 0, x + 2.6, 0, 0.72), latao, { bisel: 0.6, contorno: 0.16, metal: 0.1, tom: 1.06, semente: 10208 }),
    )
  }
}

/** Os frascos deitados no rolo: o líquido e quanto o vidro mede de meia largura (px). */
const NO_ROLO: readonly (readonly [Liquido, number])[] = [[TURQUESA, 2.3], [VERMELHO, 2.1], [AMBAR, 2.3], [VIOLETA, 2]]
const PASSO_NO_ROLO = 6

/** O rolo de couro aberto, com um frasco deitado em cada presilha: é ele que diz "de viagem". */
function roloDeFrascos(c: ContextoDoMovel, cena: Cena, lugar: Lugar): void {
  const por = porNoLugar(c, cena, lugar)
  const [a, b] = [(NO_ROLO.length * PASSO_NO_ROLO) / 2 + 1.2, 8.2]
  const couro = caixa(-a, -b, a, b, 1.8)
  por(couro, liso(COURO), {
    tabua: 0,
    bisel: 0.9,
    contorno: 0.2,
    semente: 10220,
    projeta: { dist: 1, forca: 0.4, suave: 0.8 },
    textura: (_u, _v, x, y, _p, s) => { s[3] += ruido(x * 0.3, y * 0.3) * 0.2 + ruido(x * 1.1, y * 1.1) * 0.08 },
  })
  // A ponta que ficou enrolada, com a tira de amarrar.
  por(capsula(a + 0.6, -b + 1.4, a + 0.6, b - 1.4, 1.9), liso(COURO), { tabua: 0, bisel: 1.5, contorno: 0.2, tom: 1.08, semente: 10221, projeta: RASA })
  por(cano(curvaDe([a + 1.4, 1], [a + 6, 3.4], [a + 4.4, 7.6]), 0.55, 0.45), liso(COURO_FUNDO), { tabua: 0, bisel: 0.4, contorno: 0.16, semente: 10222, projeta: RASA })
  NO_ROLO.forEach(([liquido, corpo], i) => {
    const x = (i - (NO_ROLO.length - 1) / 2) * PASSO_NO_ROLO
    const perfil: Perfil = { corpo, comprido: 6.6, ombro: 1.8, gargalo: 1.05, pescoco: 1.9 }
    const [co, si] = [Math.cos(lugar.ang), Math.sin(lugar.ang)]
    const deitadoAqui = levada(deitado(perfil), { x: lugar.x + x * co + 0.6 * si, y: lugar.y + x * si - 0.6 * co, ang: lugar.ang - QUARTO })
    cena.partes.push(c.peca(deitadoAqui, liso(liquido.cor), { tabua: 0, bisel: 0.6, contorno: 0.16, semente: 10230 + i, projeta: RASA, textura: texDoVidro({ forma: deitadoAqui, fundo: corpo, liquido, forcaDoAro: 0.55, acende: 0.8, meiaLua: { t: corpo * 0.42, m: corpo * 0.18, ate: 0.4 } }, ladoDaLuz(c)) }))
    por(caixa(x - 1.05, -7.4, x + 1.05, -5.3, 0.5), liso([0xc9, 0xa4, 0x6a]), { tabua: 0, bisel: 0.5, contorno: 0.2, semente: 10240 + i })
    por(caixa(x - corpo - 0.5, 1, x + corpo + 0.5, 3.6, 0.6), liso(COURO_FUNDO), { tabua: 0, bisel: 0.6, contorno: 0.16, tom: 1.1, semente: 10245 + i, projeta: { dist: 0.6, forca: 0.32, suave: 0.4 } })
  })
  por(caixa(-a + 1.2, b - 1.7, a - 1, b - 1.2, 0.2), liso(LINHA_DO_COURO), { tabua: 0, bisel: 0, contorno: 0, alfa: 0.7, semente: 10250 })
}

/** A lamparina de álcool, que só aparece em volta do alambique pequeno: o prato e os três pés do tripé. */
function tripe(c: ContextoDoMovel, cena: Cena, x: number, y: number): void {
  const ferro = materialDaPeca('ferro')
  for (const a of [0.5, 2.6, 4.7]) {
    cena.partes.push(c.peca(cano([[x + Math.cos(a) * 5, y + Math.sin(a) * 5], [x + Math.cos(a) * 11.4, y + Math.sin(a) * 11.4]], 1.1, 0.8), ferro, { bisel: 0.7, contorno: 0.18, tom: 1.02, semente: 10260, projeta: { dist: 1.2, forca: 0.38, suave: 0.6 } }))
  }
}

const RAMO_DE_VIAGEM: readonly FlorDoRamo[] = [{ x: 5.4, y: -3.2, r: 2.1, cor: FLOR_LILAS, petalas: 5 }, { x: 8.4, y: 0, r: 2.3, cor: FLOR_LILAS, petalas: 5 }, { x: 5.8, y: 3.2, r: 2, cor: FLOR_LILAS, petalas: 5 }]

const viagem: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DE_VIAGEM, (cena) => {
    cena.corDoPiso = [0x48, 0x3b, 0x31]
    mesinhaDobravel(naPartida(c, PEGADA_DE_VIAGEM), cena)
    roloDeFrascos(c, cena, { x: 9.4, y: -11, ang: 0.05 })
    tripe(c, cena, -14.4, -8.2)
    almofariz(c, cena, { x: -15.4, y: 13.4, r: 5, cabo: -2.2, moido: [0x7c, 0x92, 0x58], sem: 10270 })
    ramo(c, cena, { x: 14, y: 13.4, ang: 0.16, flores: RAMO_DE_VIAGEM, talo: 9, sem: 10280 })
    alambique(c, cena, { x: -14.4, y: -8.2, r: 8, bico: [0.4, 9.4], curva: [-1.6, -6.4], recebe: { r: 3.8, liquido: ELIXIR }, sem: 10290 })
  })
}

export const versoesDaMesaDeAlquimia: VersoesDesenhadas = { emUso, abandonada, viagem }
