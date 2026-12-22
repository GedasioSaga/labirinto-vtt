/**
 * AS OUTRAS VERSÕES DOS FRASCOS DE POÇÃO (22/12/2026, item 16 do goal). A primeira, a dos quatro de cores, é a de
 * `moveis/frascosDeRemedio.ts`. Aqui, cada uma conta outra história:
 * - de ENFERMARIA: vidros claros em cima do pano dobrado, com a tampa de vidro ou a rolha, e o rolo de atadura. A cruz
 *   bordada é VERDE, a da farmácia: a vermelha é emblema protegido;
 * - da BRUXA: o verde que borbulha, o roxo lacrado de cera, a caveirinha e o galho seco;
 * - o TOMBADO: o frasco caído com a poça saindo da boca, a rolha longe e dois que ficaram em pé.
 */
import type { VersoesDesenhadas } from '.'
import { passoSuave, type Rgb } from '../../../ruido'
import { caixa, cadeia, elipse, elipseGirada, type Ponto } from '../formas'
import { contato, ruido, type Cena, type MaterialDaPeca } from '../motor'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { levada, mancha, porNoLugar } from '../apoioDosCaixotes'
import { liso, noLugar, noTamanho, tingir, traco } from '../apoioDosLivrosEPapeis'
import {
  AMBAR, comprimento, CORTICA, deitado, ESCURO_DO_VIDRO, ladoDaLuz, luzNoChao, poca, sombraDoVidro, texDoVidro, TURQUESA, VERDE, VERMELHO, VIDRO, type Liquido, type Perfil,
} from '../apoioDosComesEBebes'
import { caveiraDeFrente } from '../estacaComCranio'
import { PEGADA_DOS_FRASCOS, quadrado, redondo, turmaDeFrascos, type Frasco } from '../frascosDeRemedio'

// ---------- de enfermaria ----------

const AGUA: Liquido = { cor: [0x7a, 0xac, 0xba], aceso: [0xc8, 0xe0, 0xe2] }
const LEITE: Liquido = { cor: [0xd6, 0xd4, 0xca], aceso: [0xee, 0xec, 0xe2] }
const XAROPE: Liquido = { cor: [0xc4, 0x9a, 0x5e], aceso: [0xe6, 0xcc, 0x98] }
const PANO: MaterialDaPeca = { classe: 'tecido', rgb: [0xcc, 0xc4, 0xae], fio: 'linho' }
const BORDADO: Rgb = [0x54, 0x8a, 0x6e]
/** A cruz bordada: o meio, o braço e a meia largura dele (px). */
const CRUZ = { x: 6.3, y: 2.9, braco: 2.9, meia: 1 } as const
const GAZE: Rgb = [0xd0, 0xca, 0xba]
const GAZE_FUNDA: Rgb = [0xa0, 0x92, 0x7c]
/** De uma volta da atadura à outra (px). */
const PASSO_DA_ATADURA = 1.05

/** A beira do pano: reta de longe, em onda de perto (e a de baixo, dobrada, aparece um dedo). */
const PANO_DE_BAIXO: readonly Ponto[] = [[-11.6, -7], [-6, -7.4], [0, -7.1], [6, -7.6], [11.3, -7.3], [11.9, -2], [11.5, 3], [12, 8], [6, 8.7], [0, 8.3], [-6, 8.8], [-11.4, 8.4], [-11.9, 3], [-11.5, -2]]
const PANO_DE_CIMA: readonly Ponto[] = [[-10.9, -7.3], [-5, -7.7], [0.5, -7.4], [6, -7.9], [11, -7.6], [11.4, -3], [11.1, 2], [11.5, 7], [6, 7.4], [0.5, 7], [-5, 7.5], [-10.7, 7.2], [-11.1, 2], [-10.8, -3]]

/** O pano de linho dobrado, com a cruz verde bordada: é ele que diz "enfermaria". */
function panoDobrado(c: ContextoDoMovel, cena: Cena): void {
  const lugar = { x: 0, y: 0.4, ang: -0.04 }
  const solto = mancha(PANO_DE_CIMA)
  const deBaixo = levada(mancha(PANO_DE_BAIXO), lugar)
  // Sem altura: na vista 3/4, pano com altura passava na frente do que está em cima dele.
  cena.sombras.push(contato(deBaixo, 0.34), { forma: deBaixo, z: 0, forca: 0.24, suave: 1.3 })
  cena.partes.push(c.peca(deBaixo, PANO, { tabua: 0, bisel: 0.6, contorno: 0.14, tom: 0.9, semente: 9650 }))
  porNoLugar(c, cena, lugar)(solto, PANO, {
    tabua: 0,
    bisel: 0.6,
    contorno: 0.12,
    ruga: 0.5,
    semente: 9651,
    projeta: { dist: 0.6, forca: 0.26, suave: 0.6 },
    textura: noLugar(lugar, (px, py, s, escala) => {
      s[3] += ruido(px * 0.2, py * 0.2) * 0.12
      const [dx, dy] = [Math.abs(px - CRUZ.x), Math.abs(py - CRUZ.y)]
      const naCruz = Math.max(Math.min(dx, dy) - CRUZ.meia, Math.max(dx, dy) - CRUZ.braco)
      tingir(s, BORDADO, 0.92 * traco(Math.max(0, naCruz), 0.01, escala) + 0.6 * traco(-solto.d(px, py) - 1.2, 0.26, escala))
    }),
  })
}

/** O rolo de atadura em pé: a espiral das voltas. */
function atadura(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number): void {
  const forma = elipse(x, y, r, r * 0.97)
  cena.sombras.push(contato(forma, 0.3), { forma, z: 3.4, forca: 0.26 })
  cena.partes.push(c.peca(forma, liso(GAZE), {
    tabua: 0,
    bisel: 0.8,
    contorno: 0.18,
    semente: 9660,
    projeta: { dist: 1.7, forca: 0.32, suave: 0.8 },
    textura: (_u, _v, px, py, _p, s, escala) => {
      const [dx, dy] = [px - x, py - y]
      const longe = Math.hypot(dx, dy)
      const volta = longe / PASSO_DA_ATADURA - Math.atan2(dy, dx) / (2 * Math.PI)
      const ate = Math.abs(volta - Math.round(volta)) * PASSO_DA_ATADURA
      tingir(s, GAZE_FUNDA, 0.85 * Math.max(traco(ate, 0.22, escala), traco(longe, 0.7, escala)))
    },
  }))
}

const DA_ENFERMARIA: readonly Frasco[] = [
  { x: 8.6, y: -4.3, ang: 0, ...redondo(3), liquido: XAROPE, gargalo: 1.55, tampa: 'rolha', sem: 9630 },
  { x: 1.8, y: -4.2, ang: -0.05, ...quadrado(3.4), liquido: LEITE, gargalo: 1.65, tampa: 'rolha', sem: 9620 },
  { x: -6, y: -3.2, ang: 0, ...redondo(4.8), liquido: AGUA, gargalo: 1.9, tampa: 'vidro', sem: 9600 },
]

const enfermaria: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DOS_FRASCOS, (cena) => {
    cena.corDoPiso = ESCURO_DO_VIDRO
    panoDobrado(c, cena)
    atadura(c, cena, -5.2, 4.7, 2.7)
    turmaDeFrascos(c, cena, DA_ENFERMARIA)
  })
}

// ---------- da bruxa ----------

const ACIDO: Liquido = { cor: [0x72, 0x96, 0x3a], aceso: [0xc0, 0xcc, 0x78] }
const ROXO: Liquido = { cor: [0x6c, 0x4a, 0x7e], aceso: [0xb4, 0x90, 0xbe] }
const CERA_DA_BRUXA: Rgb = [0x94, 0x3c, 0x3c]
const GALHO: Rgb = [0x6a, 0x50, 0x3a]
const FOLHA_SECA: MaterialDaPeca = { classe: 'folha', rgb: [0x7e, 0x82, 0x54] }

/** As bolhas do que ferve sem fogo: umas grandes e a espuma miúda junto da beira. */
const BOLHAS: readonly (readonly [number, number, number])[] = [[1.9, 2.4, 0.85], [-0.6, 3.5, 0.6], [3.4, 0.5, 0.6], [2.9, -1.6, 0.42], [-2.6, 2.6, 0.45]]

function bolhas(cx: number, cy: number, cor: Rgb): NonNullable<Frasco['dentro']> {
  return (x, y, s, escala) => {
    for (const [bx, by, r] of BOLHAS) {
      const d = Math.hypot(x - cx - bx, y - cy - by)
      if (d > r + 0.6) continue
      tingir(s, cor, 0.9 * traco(d - r, 0.24, escala) + 0.3 * traco(d, r, escala))
    }
  }
}

/** O galho de erva seca: o talo e as folhas aos pares, da maior para a ponta. */
function galho(c: ContextoDoMovel, cena: Cena, x: number, y: number, ang: number): void {
  const lugar = { x, y, ang }
  const talo = cadeia([[-5.6, 0.8], [-2, 0.1], [1.6, 0], [5, -0.7]], 0.36)
  cena.sombras.push({ forma: levada(talo, lugar), z: 0, forca: 0.24 })
  const por = porNoLugar(c, cena, lugar)
  por(talo, liso(GALHO), { tabua: 0, bisel: 0.3, contorno: 0.12, semente: 9690, projeta: { dist: 0.6, forca: 0.3, suave: 0.5 } })
  const folhas: readonly (readonly [number, number, number, number])[] = [[-2.4, 1.5, 0.9, 1.75], [-1.9, -1.3, -0.95, 1.7], [0.4, 1.4, 0.8, 1.6], [0.9, -1.4, -0.85, 1.5], [2.9, 0.9, 0.7, 1.3], [3.3, -1.4, -0.75, 1.25], [5.4, -0.8, -0.1, 1.2]]
  folhas.forEach(([fx, fy, giro, meio], i) => por(elipseGirada(fx, fy, meio, meio * 0.5, giro), FOLHA_SECA, { eixo: giro, bisel: 0.5, contorno: 0.14, tom: 0.92 + 0.05 * (i % 4), semente: 9691 + i, projeta: { dist: 0.5, forca: 0.3, suave: 0.4 } }))
}

const DA_BRUXA: readonly Frasco[] = [
  { x: 9.6, y: -0.3, ang: 0, ...redondo(2.6), liquido: VERMELHO, gargalo: 1.6, tampa: 'rolha', sem: 9630 },
  { x: 4.4, y: -4.4, ang: 0.22, ...quadrado(4.1), liquido: ROXO, aro: [0xc0, 0xb4, 0xc4], gargalo: 1.8, tampa: 'cera', corDaTampa: CERA_DA_BRUXA, sem: 9610 },
  { x: -5.9, y: -4, ang: 0, ...redondo(5.4), liquido: ACIDO, gargalo: 2.1, tampa: 'rolha', dentro: bolhas(-5.9, -4, ACIDO.aceso), sem: 9600 },
]
/** O tamanho da caveirinha (px por unidade de `caveiraDeFrente`): menor que isto as órbitas somem a 64 px por casa. */
const ESCALA_DA_CAVEIRINHA = 0.47

const bruxa: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DOS_FRASCOS, (cena) => {
    cena.corDoPiso = ESCURO_DO_VIDRO
    galho(c, cena, 5.7, 5.8, -0.22)
    const cranio = elipse(-3.4, 4.6, 4.3, 5)
    cena.sombras.push(contato(cranio, 0.3), { forma: cranio, z: 5, forca: 0.28 })
    turmaDeFrascos(c, cena, DA_BRUXA)
    caveiraDeFrente(c.peca, cena.partes, -3.4, 5, ESCALA_DA_CAVEIRINHA, -0.16, 9695, 0.88)
  })
}

// ---------- o tombado ----------

const PERFIL_DO_FRASCO: Perfil = { corpo: 4.1, comprido: 7.2, ombro: 2.6, gargalo: 1.35, pescoco: 2.4 }
const TOMBADO = { x: -3.4, y: -3.4, ang: 0.62 } as const
const POCA: readonly Ponto[] = [[1.2, 0.2], [4, 0.6], [6.4, 0], [9.6, 1.4], [9.8, 3.6], [12, 5.2], [11, 7.8], [7.6, 7.2], [5.6, 9.2], [2.4, 8.6], [2.8, 6], [0.4, 4.6], [1.4, 2.6]]
/** Os pingos que saltaram: o meio e o raio (px). */
const PINGOS: readonly (readonly [number, number, number])[] = [[-0.9, 8.2, 0.7], [11.4, 0.2, 0.6]]
const VAZIO: Liquido = { cor: [0x9c, 0xb8, 0xb2], aceso: [0xd4, 0xe4, 0xdc] }

/** O frasco caído: o vidro quase vazio, com o resto do líquido no lado de baixo, escorrendo para a boca. */
function frascoTombado(c: ContextoDoMovel, cena: Cena): void {
  const forma = levada(deitado(PERFIL_DO_FRASCO), TOMBADO)
  const luz = ladoDaLuz(c)
  const [co, si] = [Math.cos(TOMBADO.ang), Math.sin(TOMBADO.ang)]
  const meio = comprimento(PERFIL_DO_FRASCO) / 2
  sombraDoVidro(cena, forma, PERFIL_DO_FRASCO.corpo)
  luzNoChao(c, cena, TOMBADO.x - 1.5, TOMBADO.y - 0.8, PERFIL_DO_FRASCO.corpo, TURQUESA, 0.4)
  cena.partes.push(c.peca(forma, liso(VAZIO.cor), {
    tabua: 0,
    bisel: 0.6,
    contorno: 0.16,
    semente: 9700,
    projeta: { dist: 1.6, forca: 0.3, suave: 0.9 },
    textura: texDoVidro({
      forma,
      fundo: PERFIL_DO_FRASCO.corpo,
      liquido: VAZIO,
      forcaDoAro: 0.75,
      acende: 0.5,
      meiaLua: { t: 1.25, m: 0.5, ate: 0.35 },
      // O resto que não saiu: encostado de um lado, com a beira em onda.
      dentro: (x, y, s) => {
        const [dx, dy] = [x - TOMBADO.x, y - TOMBADO.y]
        const ao = (dx * co + dy * si + meio) / (2 * meio)
        const de = (dy * co - dx * si) / PERFIL_DO_FRASCO.corpo
        const nivel = 0.24 - 0.5 * ao + 0.09 * Math.sin(ao * 11 + 1)
        tingir(s, TURQUESA.cor, 0.9 * passoSuave(nivel - 0.06, nivel + 0.06, de))
      },
    }, luz),
  }))
  porNoLugar(c, cena, TOMBADO)(caixa(meio - 1.2, -1.75, meio + 0.1, 1.75, 0.4), liso(VIDRO), { tabua: 0, bisel: 0.6, contorno: 0.2, tom: 0.9, semente: 9702 })
}

/** A rolha caída, de lado. */
function rolhaCaida(c: ContextoDoMovel, cena: Cena, x: number, y: number, ang: number): void {
  const lugar = { x, y, ang }
  cena.sombras.push({ forma: levada(caixa(-1.5, -1.05, 1.5, 1.05, 0.5), lugar), z: 2, forca: 0.28 })
  const por = porNoLugar(c, cena, lugar)
  por(caixa(-1.5, -1.05, 1.5, 1.05, 0.5), CORTICA, { tabua: 0, bisel: 0.8, contorno: 0.22, semente: 9705 })
}

const EM_PE: readonly Frasco[] = [
  { x: -8.4, y: 5.4, ang: 0, ...redondo(3.4), liquido: VERDE, gargalo: 1.85, tampa: 'rolha', sem: 9630 },
  { x: 7.6, y: -5, ang: 0.35, ...quadrado(3.7), liquido: AMBAR, gargalo: 1.85, tampa: 'rolha', sem: 9610 },
]

const tombado: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DOS_FRASCOS, (cena) => {
    cena.corDoPiso = ESCURO_DO_VIDRO
    poca(c, cena, { pontos: POCA, liquido: TURQUESA, sem: 9701, alfa: 0.78 })
    for (const [x, y, r] of PINGOS) cena.partes.push(c.peca(elipse(x, y, r, r * 0.86), liso(TURQUESA.cor), { tabua: 0, bisel: 0.5, contorno: 0.14, alfa: 0.85 }))
    turmaDeFrascos(c, cena, EM_PE)
    frascoTombado(c, cena)
    rolhaCaida(c, cena, -2.8, 5, 0.9)
  })
}

export const versoesDosFrascosDeRemedio: VersoesDesenhadas = { enfermaria, bruxa, tombado }
