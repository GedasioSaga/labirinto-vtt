/**
 * AS OUTRAS VERSÕES DA CESTA (22/12/2026, item 16 do goal). A primeira, a dos três pães, é a de `moveis/cestaDePao.ts`.
 * A cesta e o pano são os mesmos; muda o que está dentro, e cada uma tem a cor dela para se ler de longe:
 * - pão com QUEIJO: a cunha amarela furada e os dois pães;
 * - MAÇÃS: seis, vermelhas, com uma verde no meio delas e as folhinhas;
 * - UVAS e pera: o cacho roxo com a folha de parreira e as duas peras.
 */
import type { VersoesDesenhadas } from '.'
import { hash, passoSuave, type Rgb } from '../../../ruido'
import { capsula, elipse, elipseGirada, poligono, type Forma, type Ponto } from '../formas'
import { ruido, type Cena, type MaterialDaPeca, type Projecao } from '../motor'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { levada, mancha, porNoLugar, type Lugar } from '../apoioDosCaixotes'
import { distanciaAoTraco, liso, noLugar, noTamanho, tingir, traco } from '../apoioDosLivrosEPapeis'
import { brilhar, ladoDaLuz } from '../apoioDosComesEBebes'
import { cesta, pao, PEGADA_DA_CESTA } from '../cestaDePao'

const SOMBRA_DA_FRUTA: Projecao = { dist: 1.3, forca: 0.35, suave: 0.8 }
const CABO: Rgb = [0x6a, 0x4a, 0x30]
const FOLHA: MaterialDaPeca = { classe: 'folha', rgb: [0x6e, 0x8a, 0x4c] }

/** O reflexo macio da casca encerada: uma meia-lua curta do lado da luz, numa fruta redonda de raio `r`. */
function reflexo(s: Float32Array, dx: number, dy: number, r: number, [lx, ly]: Ponto, forca: number, escala: number): void {
  const longe = Math.hypot(dx, dy)
  const abre = ((dx * lx + dy * ly) / (longe || 1) - 0.62) / 0.38
  if (abre > 0) brilhar(s, forca * traco(longe - r * 0.6, r * 0.13 * Math.sqrt(abre), escala))
}

// ---------- pão com queijo ----------

const QUEIJO: Rgb = [0xcc, 0xaa, 0x60]
const CASCA_DO_QUEIJO: Rgb = [0xb0, 0x74, 0x34]
const FURO: Rgb = [0xa8, 0x7c, 0x3a]
const CUNHA: readonly Ponto[] = [[-5.4, 0], [3.2, -3.9], [4, -2.1], [4.3, 0], [4, 2.1], [3.2, 3.9]]
const FUROS: readonly (readonly [number, number, number])[] = [[-1.4, 0.3, 0.8], [1.2, -1.5, 0.95], [1.5, 1.5, 0.7], [-3.2, -0.2, 0.42]]

/** A cunha de queijo deitada: a massa amarela com os furos e a casca no lado de fora. */
function cunha(c: ContextoDoMovel, cena: Cena, lugar: Lugar, k: number, sem: number): void {
  const em = (pontos: readonly Ponto[]): Forma => poligono(pontos.map(([x, y]) => [x * k, y * k] as const))
  const por = porNoLugar(c, cena, lugar)
  por(em(CUNHA), liso(QUEIJO), {
    tabua: 0,
    bisel: 0.7,
    contorno: 0.16,
    semente: sem,
    projeta: { dist: 2, forca: 0.44, suave: 0.9 },
    textura: noLugar(lugar, (px, py, s) => {
      s[3] += 0.06 + ruido(px * 0.4 + sem, py * 0.4) * 0.08
      s[4] = 0.4
      tingir(s, CASCA_DO_QUEIJO, 0.9 * passoSuave(2.7 * k, 3.2 * k, px + Math.abs(py) * 0.17))
    }),
  })
  FUROS.forEach(([x, y, r], i) => por(elipse(x * k, y * k, r * k, r * k * 0.86), liso(FURO), { tabua: 0, bisel: 0, contorno: 0, recesso: { k: 0.55, forca: 0.3 }, semente: sem + 1 + i }))
}

const queijo: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DA_CESTA, (cena) => {
    cesta(c, cena)
    pao(c, cena, { x: -0.6, y: 4.3, ang: 0.1, a: 4.4, b: 2.6, tom: 0.98, sem: 9831 })
    cunha(c, cena, { x: 3.4, y: -1.6, ang: -0.5 }, 1, 9840)
    pao(c, cena, { x: -4, y: -1.7, ang: -0.82, a: 4.8, b: 2.9, tom: 1.03, sem: 9832 })
  })
}

// ---------- maçãs ----------

interface Maca {
  readonly x: number
  readonly y: number
  readonly verde?: boolean
  /** Para onde aponta o cabo (rad) e se tem folha. */
  readonly cabo: number
  readonly folha?: boolean
}

const RAIO_DA_MACA = 3.35
const VERMELHA = { cor: [0xac, 0x3e, 0x36], risca: [0xd2, 0x86, 0x50] } as const satisfies Record<string, Rgb>
const VERDE = { cor: [0x94, 0xa4, 0x4a], risca: [0xc4, 0xc4, 0x78] } as const satisfies Record<string, Rgb>

const AS_MACAS: readonly Maca[] = [
  { x: 3, y: 3.9, cabo: 1.2 },
  { x: -2.9, y: 3.8, cabo: 2.4, folha: true },
  { x: 5, y: -1.3, cabo: -0.4 },
  { x: 0.4, y: -4.3, cabo: -1.2, folha: true },
  { x: -4.9, y: -1.7, cabo: 3.4 },
  { x: 0.2, y: -0.2, cabo: -2.2, verde: true, folha: true },
]

function maca(c: ContextoDoMovel, cena: Cena, q: Maca, sem: number): void {
  const { x, y } = q
  const r = RAIO_DA_MACA
  const { cor, risca } = q.verde === true ? VERDE : VERMELHA
  const luz = ladoDaLuz(c)
  const [co, si] = [Math.cos(q.cabo), Math.sin(q.cabo)]
  // O oco do cabo fica um pouco para o lado para onde a maçã tombou.
  const [ox, oy] = [x + co * r * 0.22, y + si * r * 0.22]
  cena.partes.push(c.peca(elipse(x, y, r, r * 0.96), liso(cor), {
    tabua: 0,
    bisel: r * 0.6,
    contorno: 0.16,
    semente: sem,
    projeta: SOMBRA_DA_FRUTA,
    textura: (_u, _v, px, py, _p, s, escala) => {
      const [dx, dy] = [px - ox, py - oy]
      const doOco = Math.hypot(dx, dy) / r
      const raio = ruido(Math.atan2(dy, dx) * 2.6 + sem, doOco * 0.8)
      tingir(s, risca, passoSuave(0.95, 0.15, doOco) * (0.45 + 0.9 * raio))
      tingir(s, CABO, 0.62 * passoSuave(0.3, 0.08, doOco))
      reflexo(s, px - x, py - y, r, luz, 0.72, escala)
    },
  }))
  cena.partes.push(c.peca(capsula(ox, oy, ox + co * 1.7, oy + si * 1.7, 0.42), liso(CABO), { tabua: 0, bisel: 0.3, contorno: 0.1, semente: sem + 1, projeta: { dist: 0.6, forca: 0.32, suave: 0.4 } }))
  if (q.folha !== true) return
  const giro = q.cabo + 0.75
  cena.partes.push(c.peca(elipseGirada(ox + Math.cos(giro) * 2, oy + Math.sin(giro) * 2, 1.8, 0.85, giro), FOLHA, { eixo: giro, bisel: 0.5, contorno: 0.14, semente: sem + 2, projeta: { dist: 0.6, forca: 0.34, suave: 0.4 } }))
}

const macas: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DA_CESTA, (cena) => {
    cesta(c, cena)
    AS_MACAS.forEach((q, i) => maca(c, cena, q, 9850 + i * 3))
  })
}

// ---------- uvas e pera ----------

const UVA: Rgb = [0x78, 0x56, 0x90]
/** Quanto da cor da uva não escurece: do lado da sombra ela caía no escuro da cesta, que é marrom, e parecia passada. */
const UVA_NA_SOMBRA = 0.4
const VAO_DO_CACHO: Rgb = [0x4c, 0x3a, 0x58]
const PERA: Rgb = [0xae, 0xaa, 0x50]
const CORADO: Rgb = [0xc0, 0x80, 0x48]
const PINTA: Rgb = [0x86, 0x7a, 0x40]
const RAIO_DA_UVA = 1.6
/** O cacho, da ponta para o cabo: quantas uvas em cada fiada. */
const FIADAS = [1, 2, 3, 4, 4, 3] as const
const PASSO_DO_CACHO = 2.3

/** O cacho deitado, da folha para a ponta: as uvas da frente por cima, cada uma com o pontinho de luz. */
function cacho(c: ContextoDoMovel, cena: Cena, lugar: Lugar): void {
  const luz = ladoDaLuz(c)
  const [co, si] = [Math.cos(lugar.ang), Math.sin(lugar.ang)]
  // O vão entre as uvas é roxo escuro: sem isto ele mostrava o pano por baixo.
  const meiaFiada = (quantas: number): number => ((quantas - 1) / 2) * PASSO_DO_CACHO + 0.9
  const lado = FIADAS.map((quantas, i): Ponto => [-i * PASSO_DO_CACHO, meiaFiada(quantas)])
  const fundo = levada(poligono([...lado, ...[...lado].reverse().map(([x, y]): Ponto => [x, -y])]), lugar)
  cena.partes.push(c.peca(fundo, liso(VAO_DO_CACHO), { tabua: 0, bisel: 0, contorno: 0, semente: 9867, textura: (_u, _v, _x, _y, _p, s) => { s[4] = 1 } }))
  FIADAS.forEach((quantas, i) => {
    for (let j = 0; j < quantas; j += 1) {
      const ao = -i * PASSO_DO_CACHO + (hash(i, j, 981) - 0.5) * 0.7
      const de = (j - (quantas - 1) / 2) * PASSO_DO_CACHO * 1.08 + (hash(i, j, 982) - 0.5) * 0.7
      const [x, y] = [lugar.x + ao * co - de * si, lugar.y + ao * si + de * co]
      const r = RAIO_DA_UVA * (0.94 + 0.14 * hash(i, j, 983))
      cena.partes.push(c.peca(elipse(x, y, r, r), liso(UVA), {
        tabua: 0,
        bisel: r * 0.75,
        contorno: 0.2,
        tom: 0.9 + 0.24 * hash(i, j, 984),
        semente: 9870 + i * 5 + j,
        projeta: { dist: 0.65, forca: 0.32, suave: 0.45 },
        textura: (_u, _v, px, py, _p, s, escala) => {
          s[4] = UVA_NA_SOMBRA
          reflexo(s, px - x, py - y, r, luz, 0.6, escala)
        },
      }))
    }
  })
}

const CONTORNO_DA_PERA: readonly Ponto[] = [[-4, 0], [-3.4, -2.2], [-1.1, -3.1], [1.4, -2.2], [3.1, -1.45], [4.3, 0], [3.1, 1.45], [1.4, 2.2], [-1.1, 3.1], [-3.4, 2.2]]

/** A pera deitada, com o cabo para +x do lugar: amarela, corada de um lado, com as pintinhas. */
function pera(c: ContextoDoMovel, cena: Cena, lugar: Lugar, sem: number): void {
  const forma = levada(mancha(CONTORNO_DA_PERA), lugar)
  const luz = ladoDaLuz(c)
  const [co, si] = [Math.cos(lugar.ang), Math.sin(lugar.ang)]
  const por = porNoLugar(c, cena, lugar)
  por(capsula(3.7, 0, 6, -0.7, 0.44), liso(CABO), { tabua: 0, bisel: 0.3, contorno: 0.12, semente: sem + 1, projeta: { dist: 0.6, forca: 0.32, suave: 0.4 } })
  cena.partes.push(c.peca(forma, liso(PERA), {
    tabua: 0,
    bisel: 1.9,
    contorno: 0.16,
    semente: sem,
    projeta: SOMBRA_DA_FRUTA,
    textura: (_u, _v, x, y, _p, s, escala) => {
      const [dx, dy] = [x - lugar.x, y - lugar.y]
      const [px, py] = [dx * co + dy * si, dy * co - dx * si]
      tingir(s, CORADO, 0.8 * passoSuave(0.4, 2.8, py + ruido(px * 0.4 + sem, py * 0.4) * 1.6))
      tingir(s, PINTA, 0.6 * passoSuave(0.24, 0.34, ruido(px * 2.1 + sem, py * 2.1)))
      reflexo(s, dx + co * 1.1, dy + si * 1.1, 3, luz, 0.42, escala)
    },
  }))
}

/** Cinco lobos largos de vão raso: com o vão fundo a folha virava estrela. */
const FOLHA_DE_PARREIRA: readonly Ponto[] = [[0, -3.4], [0.9, -2.3], [2, -2.3], [3.2, -1.7], [2.6, -0.5], [3.3, 0.8], [2.4, 2.1], [1.2, 1.7], [0, 1.2], [-1.2, 1.7], [-2.5, 2], [-3.2, 0.7], [-2.6, -0.5], [-3.2, -1.8], [-1.9, -2.3], [-0.9, -2.3]]
/** As nervuras da folha: do pé para a ponta de cada lobo. */
const NERVURAS: readonly (readonly Ponto[])[] = [[[0, 1.1], [0, -2.8]], [[0, 0.9], [2.6, -1.4]], [[0, 0.9], [-2.6, -1.4]], [[0, 1.1], [2.3, 1.4]], [[0, 1.1], [-2.3, 1.4]]]

const uvas: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DA_CESTA, (cena) => {
    cesta(c, cena)
    pera(c, cena, { x: 3.6, y: 3.2, ang: 2.5 + Math.PI }, 9860)
    pera(c, cena, { x: 4.3, y: -2.6, ang: -1.9 }, 9863)
    cacho(c, cena, { x: 0.4, y: 5.4, ang: 1.05 })
    const lugar: Lugar = { x: -5, y: -4.5, ang: -0.7 }
    porNoLugar(c, cena, lugar)(mancha(FOLHA_DE_PARREIRA), FOLHA, {
      bisel: 0.6,
      contorno: 0.16,
      semente: 9866,
      projeta: { dist: 1, forca: 0.36, suave: 0.6 },
      textura: noLugar(lugar, (px, py, s, escala) => {
        for (const nervura of NERVURAS) s[3] += 0.2 * traco(distanciaAoTraco(px, py, nervura), 0.16, escala)
      }),
    })
  })
}

export const versoesDaCestaDePao: VersoesDesenhadas = { queijo, macas, uvas }
