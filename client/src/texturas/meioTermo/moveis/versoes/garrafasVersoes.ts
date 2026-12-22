/**
 * AS OUTRAS VERSÕES DAS GARRAFAS (22/12/2026, item 16 do goal). A primeira, a das três em pé, é a de
 * `moveis/garrafas.ts`. Aqui:
 * - a DEITADA: uma só, na diagonal, com o rótulo e a rolha;
 * - a QUEBRADA: o fundo de um lado, o gargalo com a rolha do outro, os cacos e o vinho no chão;
 * - com a CANECA: a verde e a marrom ao lado da caneca de aduelas com espuma;
 * - o MONTINHO de quatro: três deitadas, ora para um lado, ora para o outro, e uma de vidro claro atravessada por cima.
 */
import type { VersoesDesenhadas } from '.'
import type { Rgb } from '../../../ruido'
import { cadeia, elipse, poligono, type Forma, type Ponto } from '../formas'
import { contato, ruido, type Cena, type Textura } from '../motor'
import { materialDaPeca, QUARTO, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { levada, type Lugar } from '../apoioDosCaixotes'
import { liso, noTamanho } from '../apoioDosLivrosEPapeis'
import { CORTICA, ESCURO_DO_VIDRO, ladoDaLuz, luzNoChao, poca, texDoVidro, type Liquido, type Vidro } from '../apoioDosComesEBebes'
import { garrafaDeitada, garrafaEmPe, PEGADA_DAS_GARRAFAS, VIDRO_CLARO, VIDRO_MARROM, VIDRO_VERDE, type GarrafaEmPe } from '../garrafas'

const PAPEL: Rgb = [0xe0, 0xd2, 0xb0]

const deitada: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DAS_GARRAFAS, (cena) => {
    cena.corDoPiso = ESCURO_DO_VIDRO
    garrafaDeitada(c, cena, { x: -0.5, y: 0.3, ang: -0.6, vidro: VIDRO_VERDE, rotulo: PAPEL, sem: 9750 })
  })
}

// ---------- a quebrada ----------

const VINHO: Liquido = { cor: [0x70, 0x2e, 0x42], aceso: [0xa8, 0x5e, 0x68] }
const POCA_DE_VINHO: readonly Ponto[] = [[-4.6, -1.2], [-1.4, -3.2], [2, -2.2], [5.6, -3], [7.4, -0.4], [6, 2], [8.2, 4.6], [5.6, 7.6], [1.8, 6.6], [-1, 8.4], [-3.8, 6.4], [-2.6, 3.4], [-5.6, 1.6]]

/** O fundo da garrafa, com a quebra em dente. */
const FUNDO_QUEBRADO: readonly Ponto[] = [
  [-6.4, 2.6], [-6, 3.5], [-5.1, 3.9], [2.2, 3.9], [1.2, 2.2], [3.5, 1.4], [1.7, -0.3], [4.4, -1.4], [2.4, -2.5], [3.6, -3.9], [-5.1, -3.9], [-6, -3.5], [-6.4, -2.6],
]
/** O ombro e o gargalo, com a quebra do outro lado. */
const GARGALO_QUEBRADO: readonly Ponto[] = [
  [-3.6, 3.3], [-2.6, 1.6], [-4.1, 0.5], [-2.5, -0.9], [-3.4, -2.9], [-1.8, -2.4], [-0.6, -1.6], [0.6, -1.35], [4.6, -1.35], [4.6, 1.35], [0.6, 1.35], [-0.6, 1.6], [-1.8, 2.5],
]
/** Os cacos: o meio, o giro e o tamanho (px). */
const CACOS: readonly (readonly [number, number, number, number])[] = [
  [-0.4, 1, 0.4, 1.5], [2.6, 4.2, 1.5, 1.3], [-2.2, 5.2, 2.6, 1.05], [5.4, 1.4, 4, 1.05], [-6.6, 4.8, 0.9, 0.95], [7.6, 6.8, 2.1, 0.9], [1, -4.6, 5, 0.9],
]
const CACO: readonly Ponto[] = [[-1.1, 0.7], [0.1, -1], [1.2, 0.5], [0.2, 0.9]]

/** Um pedaço de vidro no chão, com a mesma luz da garrafa inteira. */
function pedaco(c: ContextoDoMovel, cena: Cena, forma: Forma, fundo: number, sem: number, z: number, brilho: Vidro['meiaLua']): void {
  const miudo = z < 1
  cena.sombras.push(contato(forma, 0.3), { forma, z, forca: 0.26 })
  cena.partes.push(c.peca(forma, liso(VIDRO_VERDE.liquido.cor), {
    tabua: 0,
    bisel: 0.5,
    contorno: 0.14,
    tom: 1.06,
    semente: sem,
    projeta: { dist: miudo ? 0.7 : 1.5, forca: 0.34, suave: miudo ? 0.4 : 0.9 },
    textura: texDoVidro({
      forma,
      fundo,
      liquido: VIDRO_VERDE.liquido,
      aro: [0xb2, 0xca, 0xae],
      forcaDoAro: miudo ? 0.62 : 0.55,
      acende: 0.66,
      meiaLua: brilho,
    }, ladoDaLuz(c)),
  }))
}

const FUNDO: Lugar = { x: -3.6, y: -3.6, ang: 0.3 }
const GARGALO: Lugar = { x: 5.4, y: 4.6, ang: 0.95 }

const quebrada: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DAS_GARRAFAS, (cena) => {
    cena.corDoPiso = ESCURO_DO_VIDRO
    poca(c, cena, { pontos: POCA_DE_VINHO, liquido: VINHO, sem: 9760, alfa: 0.82 })
    CACOS.forEach(([x, y, ang, k], i) => pedaco(c, cena, levada(poligono(CACO.map(([px, py]) => [px * k, py * k] as const)), { x, y, ang }), k, 9770 + i, 0.8, { t: 0.55, m: 0.3, ate: 0.5 }))
    pedaco(c, cena, levada(poligono(FUNDO_QUEBRADO), FUNDO), 3.9, 9761, 3.9, { t: 1.3, m: 0.5, ate: 0.4 })
    const rolha = levada(poligono([[4.2, -1.05], [6, -1.05], [6, 1.05], [4.2, 1.05]]), GARGALO)
    cena.partes.push(c.peca(rolha, CORTICA, { tabua: 0, bisel: 0.7, contorno: 0.2, semente: 9763 }))
    pedaco(c, cena, levada(poligono(GARGALO_QUEBRADO), GARGALO), 2, 9762, 1.8, 'nenhuma')
  })
}

// ---------- com a caneca ----------

const ESPUMA: Rgb = [0xc7, 0xbd, 0xa3]
const CERVEJA: Rgb = [0xb4, 0x78, 0x30]
const ADUELAS_DA_CANECA = 12
/** Os montinhos da espuma, em raios da caneca: o meio e o raio. O vão que eles deixam mostra a cerveja. */
const ESPUMAS: readonly (readonly [number, number, number])[] = [[0.3, -0.3, 0.3], [-0.14, 0.4, 0.27], [0.02, -0.38, 0.33], [-0.4, 0.16, 0.31], [-0.34, -0.26, 0.36], [0, 0.04, 0.33]]

/** A caneca de aduelas vista de cima: a asa, a boca de madeira, a cerveja num canto e a espuma em montinhos. */
function caneca(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, asa: number): void {
  const madeira = materialDaPeca('carvalho')
  const corpo = elipse(x, y, r, r)
  const [co, si] = [Math.cos(asa), Math.sin(asa)]
  const em = (ao: number, de: number): Ponto => [x + co * ao - si * de, y + si * ao + co * de]
  const alca = cadeia([em(r - 0.5, -2.2), em(r + 1.7, -2.1), em(r + 2.6, -1.1), em(r + 2.6, 1.1), em(r + 1.7, 2.1), em(r - 0.5, 2.2)], 0.86)
  cena.sombras.push(contato(corpo, 0.36), { forma: corpo, z: 6.4 }, { forma: alca, z: 5, forca: 0.26 })
  const espuma: Textura = (_u, _v, px, py, _p, s) => {
    s[3] += 0.04 + ruido(px * 0.9, py * 0.9) * 0.1
    s[4] = 0.3
  }
  cena.partes.push(
    c.peca(alca, madeira, { tabua: 0, eixo: asa + QUARTO, bisel: 0.8, contorno: 0.22, tom: 1.02, semente: 9781, projeta: { dist: 1, forca: 0.3, suave: 0.6 } }),
    c.peca(corpo, madeira, { polar: { cx: x, cy: y, r }, tabua: (2 * Math.PI * r) / ADUELAS_DA_CANECA, bisel: 1, contorno: 0.22, tom: 1.16, semente: 9780, projeta: { dist: 1.8, forca: 0.32, suave: 1 } }),
    c.peca(elipse(x, y, r * 0.72, r * 0.72), liso(CERVEJA), { tabua: 0, bisel: 0, contorno: 0.2, recesso: { k: 0.9, forca: 0.36 }, semente: 9783 }),
    ...ESPUMAS.map(([px, py, k], i) => c.peca(elipse(x + px * r, y + py * r, k * r, k * r), liso(ESPUMA), { tabua: 0, bisel: 0.9, contorno: 0.06, tom: 0.96 + 0.01 * i, semente: 9784 + i, projeta: { dist: 0.5, forca: 0.2, suave: 0.5 }, textura: espuma })),
  )
}

const COM_A_CANECA: readonly GarrafaEmPe[] = [
  { x: 5.6, y: -4.8, r: 4, vidro: VIDRO_MARROM, tampa: 'rolha', sem: 9720 },
  { x: -5.4, y: -3.6, r: 4.6, vidro: VIDRO_VERDE, tampa: 'rolha', sem: 9710 },
]

const comCaneca: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DAS_GARRAFAS, (cena) => {
    cena.corDoPiso = ESCURO_DO_VIDRO
    for (const q of COM_A_CANECA) luzNoChao(c, cena, q.x, q.y, q.r, q.vidro.liquido, 0.36)
    caneca(c, cena, -0.2, 4.6, 4.7, 0.12)
    for (const q of COM_A_CANECA) garrafaEmPe(c, cena, q)
  })
}

// ---------- o montinho ----------

const PERFIL_FINO = { corpo: 2.95, comprido: 10.4, ombro: 2.8, gargalo: 1.1, pescoco: 4.8 } as const

const monte: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DAS_GARRAFAS, (cena) => {
    cena.corDoPiso = ESCURO_DO_VIDRO
    garrafaDeitada(c, cena, { x: -0.2, y: 6.1, ang: Math.PI - 0.05, perfil: PERFIL_FINO, vidro: VIDRO_VERDE, sem: 9790 })
    garrafaDeitada(c, cena, { x: -0.4, y: 0.1, ang: 0.04, perfil: PERFIL_FINO, vidro: VIDRO_MARROM, rotulo: PAPEL, sem: 9795 })
    garrafaDeitada(c, cena, { x: 0.3, y: -5.9, ang: Math.PI + 0.06, perfil: PERFIL_FINO, vidro: VIDRO_VERDE, sem: 9800 })
    garrafaDeitada(c, cena, { x: 3.2, y: -0.6, ang: Math.PI - 1.3, perfil: PERFIL_FINO, vidro: VIDRO_CLARO, degrau: 5, sem: 9805 })
  })
}

export const versoesDasGarrafas: VersoesDesenhadas = { deitada, quebrada, caneca: comCaneca, monte }
