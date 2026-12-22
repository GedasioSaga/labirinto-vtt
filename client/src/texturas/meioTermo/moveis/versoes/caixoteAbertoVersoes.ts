/**
 * As VERSÕES do caixote aberto (22/12/2026, item 16 do goal): a 1ª, vazio, é o desenho de `../caixoteAberto.ts`. As
 * outras põem a mercadoria entre o fundo e a beira de ripas, e uma ponta dela por cima da beira:
 *
 * - MAÇÃ e LARANJA: duas camadas de fruta, a de cima mais clara; a laranja tem folhas e uma cortada ao meio.
 * - VERDURA: dois repolhos de folha lisa e dois pés de alface crespa, com as folhas de fora por cima das ripas.
 * - GARRAFAS: quatro garrafas deitadas na palha, uma para cada lado, com rótulo e rolha.
 * - CORDA: o rolo de cânhamo em duas camadas de voltas, com a ponta escorrendo pela ripa da frente.
 * - PANO: duas peças dobradas e uma terceira puxada para fora, caindo em pregas pela ripa da frente.
 *
 * As cores são vivas, mas contidas (saturação HSV até 0,62; a laranja, 0,7): a feira tem de conversar com a madeira e com o chão.
 */
import { hash, misturar, type Rgb } from '../../../ruido'
import { anel, barra, cadeia, caixa, capsula, dentroDe, elipse, elipseGirada, menos, poligono, type Ponto } from '../formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Projecao, type Textura } from '../motor'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { misturarCor, suave } from '../muroEmRuina'
import { camaDePalha, fioDePalha, mancha, porNoLugar, type Por } from '../apoioDosCaixotes'
import { beiraDoCaixoteAberto, fundoDoCaixoteAberto, type Aberto } from '../caixoteAberto'
import type { VersoesDesenhadas } from '.'

const liso = (rgb: Rgb): MaterialDaPeca => ({ classe: 'liso', rgb })
const VOLTA = Math.PI * 2

// ---------- a fruta ----------

const CABO = liso([0x72, 0x58, 0x3a])
const FOLHA = liso([0x6c, 0x8c, 0x50])
const NERVURA = liso([0xcc, 0xd6, 0xa6])
const SOMBRA_DA_FRUTA: Projecao = { dist: 1.4, forca: 0.4, suave: 0.9 }

interface Fruta {
  /** As cores da casca, sorteadas por fruta (a repetida sai mais), a do lado da luz e a da bochecha. */
  readonly cores: readonly Rgb[]
  readonly clara: Rgb
  readonly bochecha: Rgb
  readonly raio: number
  /** De quanto em quanto elas se repetem no vão, de lado e de comprido (px do protótipo). */
  readonly passo: Ponto
  readonly tipo: 'maca' | 'laranja'
}

const MACA: Fruta = { cores: [[0xaa, 0x4c, 0x40], [0xaa, 0x4c, 0x40], [0xb2, 0x58, 0x46], [0x9a, 0x44, 0x3e]], clara: [0xd6, 0x90, 0x78], bochecha: [0xc6, 0xa0, 0x5c], raio: 4.2, passo: [8, 6.4], tipo: 'maca' }
const LARANJA: Fruta = { cores: [[0xd0, 0x80, 0x44], [0xd0, 0x80, 0x44], [0xc8, 0x76, 0x3e], [0xca, 0x84, 0x4c]], clara: [0xe0, 0xae, 0x78], bochecha: [0xd0, 0x98, 0x58], raio: 4.5, passo: [8, 8], tipo: 'laranja' }

/** A casca da laranja: poros finos, que só aparecem de perto. */
const texDosPoros: Textura = (_u, _v, x, y, p, s, escala) => {
  if (escala > 1.5) s[3] += ruido(x * 1.9 + p.su, y * 1.9) * 0.1
}

/** Uma fruta vista de cima: a casca, a bochecha de outra cor, a meia-lua de luz e o olho do cabo. */
function umaFruta(por: Por, x: number, y: number, f: Fruta, tom: number, sem: number): void {
  const r = f.raio * (0.92 + 0.16 * hash(sem, 1, 951))
  const cor = f.cores[Math.floor(hash(sem, 2, 951) * f.cores.length)]
  const casca = elipse(x, y, r, r * (0.94 + 0.06 * hash(sem, 3, 951)))
  por(casca, liso(cor), { bisel: r * 0.5, contorno: 0.14, tom: tom * (0.95 + 0.1 * hash(sem, 4, 951)), textura: f.tipo === 'laranja' ? texDosPoros : undefined, semente: sem, projeta: SOMBRA_DA_FRUTA })
  if (hash(sem, 8, 951) < 0.4) {
    const lado = hash(sem, 9, 951) * VOLTA
    por(dentroDe(elipse(x + Math.cos(lado) * r * 0.55, y + Math.sin(lado) * r * 0.55, r * 0.6, r * 0.6), casca), liso(f.bochecha), { bisel: 0, contorno: 0, tom, alfa: 0.5, suave: 1.6 })
  }
  por(menos(elipse(x, y, r * 0.8, r * 0.8), elipse(x + r * 0.36, y + r * 0.3, r * 0.86, r * 0.86)), liso(f.clara), { bisel: 0, contorno: 0, tom, alfa: 0.5, suave: 0.8 })
  const [cx, cy] = [x + (hash(sem, 5, 951) - 0.35) * r * 0.5, y + (hash(sem, 6, 951) - 0.35) * r * 0.5]
  if (f.tipo === 'maca') {
    const a = hash(sem, 7, 951) * VOLTA
    por(elipse(cx, cy, r * 0.32, r * 0.27), liso(misturar(cor, [0x3c, 0x26, 0x20], 0.45)), { bisel: 0, contorno: 0, tom, alfa: 0.6, suave: 1 })
    por(capsula(cx, cy, cx + Math.cos(a) * r * 0.34, cy + Math.sin(a) * r * 0.34, 0.36), CABO, { bisel: 0.3, contorno: 0.06 })
  } else {
    por(elipse(cx, cy, r * 0.13, r * 0.13), CABO, { bisel: 0, contorno: 0, alfa: 0.7, suave: 0.3 })
  }
}

/** As frutas do vão em fileiras desencontradas, cada uma um nada fora do lugar. */
function camadaDeFruta(por: Por, ia: number, ib: number, f: Fruta, tom: number, sem: number): void {
  const [colunas, linhas] = [Math.round((2 * ia) / f.passo[0]), Math.round((2 * ib) / f.passo[1])]
  const [dx, dy] = [(2 * ia) / colunas, (2 * ib) / linhas]
  for (let j = 0; j < linhas; j += 1) {
    for (let i = 0; i < colunas - (j % 2); i += 1) {
      const k = sem + j * 10 + i
      umaFruta(por, -ia + (i + 0.5 + (j % 2) * 0.5) * dx + (hash(k, 8, 951) - 0.5) * 1.6, -ib + (j + 0.5) * dy + (hash(k, 9, 951) - 0.5) * 1.6, f, tom, k)
    }
  }
}

function folhinha(por: Por, x: number, y: number, ang: number, l: number, sem: number): void {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  por(elipseGirada(x + co * l * 0.5, y + si * l * 0.5, l * 0.5, l * 0.24, ang), FOLHA, { bisel: 0.6, contorno: 0.14, tom: 0.94 + 0.14 * hash(sem, 1, 952), semente: sem, projeta: { dist: 0.8, forca: 0.32, suave: 0.6 } })
  por(capsula(x + co * l * 0.1, y + si * l * 0.1, x + co * l * 0.84, y + si * l * 0.84, 0.28), NERVURA, { bisel: 0, contorno: 0, alfa: 0.5, suave: 0.3 })
}

/** A laranja cortada ao meio: a casca, a pele branca e os gomos separados por riscos claros. */
function meiaLaranja(por: Por, x: number, y: number, r: number): void {
  const PELE = liso([0xe6, 0xd2, 0xa8])
  por(elipse(x, y, r, r), liso(LARANJA.cores[0]), { bisel: 0.9, contorno: 0.16, tom: 0.85, projeta: SOMBRA_DA_FRUTA })
  por(elipse(x, y, r * 0.86, r * 0.86), PELE, { bisel: 0, contorno: 0 })
  por(elipse(x, y, r * 0.75, r * 0.75), liso([0xc4, 0x99, 0x72]), { bisel: 0.4, contorno: 0, tom: 0.95, textura: texDosPoros })
  for (let i = 0; i < 4; i += 1) {
    const a = 0.3 + (i * Math.PI) / 4
    por(capsula(x - Math.cos(a) * r * 0.72, y - Math.sin(a) * r * 0.72, x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72, 0.26), PELE, { bisel: 0, contorno: 0, alfa: 0.85 })
  }
}

// ---------- a verdura ----------

const REPOLHO_DE_FORA: Rgb = [0x68, 0x88, 0x60]
const REPOLHO_DE_DENTRO: Rgb = [0xa6, 0xba, 0x88]
const ALFACE_DE_FORA: Rgb = [0x78, 0x98, 0x4a]
const ALFACE_DE_DENTRO: Rgb = [0xbe, 0xc6, 0x88]
const SOMBRA_DA_FOLHA: Projecao = { dist: 1.2, forca: 0.36, suave: 0.8 }

/** A folha tem a luz manchada em duas escalas, como a das moitas. */
const texDaFolha: Textura = (_u, _v, x, y, p, s) => {
  s[3] += ruido(x * 0.5 + p.su, y * 0.5 + p.sv) * 0.12 + ruido(x * 1.4, y * 1.4 + p.su) * 0.05
}

/** O contorno de meia folha, do pé à ponta: [ao longo, meia largura]. */
const PERFIL_DA_FOLHA: readonly Ponto[] = [[0, 0.2], [0.24, 0.62], [0.5, 0.94], [0.74, 1], [0.92, 0.66], [1, 0.16]]

/** Uma folha larga de repolho, que sai de (x, y) no rumo `ang`, com a nervura grossa e as que saem dela. */
function folhaLarga(por: Por, x: number, y: number, ang: number, l: number, larg: number, sem: number): void {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const em = (ao: number, tr: number): Ponto => [x + ao * co - tr * si, y + ao * si + tr * co]
  const lado = (s: number): Ponto[] => PERFIL_DA_FOLHA.map(([t, w], i) => em(t * l, s * w * larg * (0.9 + 0.2 * hash(i, sem + s, 953))))
  por(mancha([...lado(-1), ...lado(1).reverse()]), liso(REPOLHO_DE_FORA), { bisel: 1, contorno: 0.12, tom: 0.94 + 0.16 * hash(sem, 3, 953), textura: texDaFolha, semente: sem, projeta: SOMBRA_DA_FOLHA })
  por(capsula(...em(l * 0.3, 0), ...em(l * 0.9, 0), 0.5), NERVURA, { bisel: 0, contorno: 0, alfa: 0.6, suave: 0.4 })
  for (const [t, s] of [[0.5, 1], [0.56, -1], [0.7, 1], [0.76, -1]]) por(capsula(...em(l * t, 0), ...em(l * (t + 0.16), s * larg * 0.62), 0.26), NERVURA, { bisel: 0, contorno: 0, alfa: 0.4, suave: 0.4 })
}

/** O repolho: as folhas de fora abertas e a bola fechada, com as três últimas folhas uma por cima da outra. */
function repolho(por: Por, x: number, y: number, r: number, sem: number): void {
  const giro = hash(sem, 1, 954) * VOLTA
  const ABERTAS = 6
  for (let i = 0; i < ABERTAS; i += 1) {
    const a = giro + (i / ABERTAS) * VOLTA + (hash(sem + i, 2, 954) - 0.5) * 0.4
    folhaLarga(por, x + Math.cos(a) * r * 0.1, y + Math.sin(a) * r * 0.1, a, r * (0.84 + 0.12 * hash(sem + i, 3, 954)), r * 0.44, sem + i)
  }
  const bola = elipse(x, y, r * 0.6, r * 0.57)
  por(bola, liso(misturar(REPOLHO_DE_FORA, REPOLHO_DE_DENTRO, 0.72)), { bisel: r * 0.3, contorno: 0.12, textura: texDaFolha, semente: sem + 10, projeta: { dist: 1.8, forca: 0.42, suave: 1 } })
  for (let i = 0; i < 3; i += 1) {
    const a = giro + 1 + i * 2.2
    const [co, si] = [Math.cos(a), Math.sin(a)]
    por(dentroDe(elipse(x + co * r * 0.27, y + si * r * 0.27, r * 0.42, r * 0.42), bola), liso(REPOLHO_DE_DENTRO), { bisel: 0.9, contorno: 0.12, tom: 0.98 + 0.05 * i, textura: texDaFolha, semente: sem + 11 + i, projeta: { dist: 0.9, forca: 0.32, suave: 0.7 } })
    por(capsula(x + co * r * 0.54, y + si * r * 0.54, x + co * r * 0.02, y + si * r * 0.02, 0.36), NERVURA, { bisel: 0, contorno: 0, alfa: 0.6, suave: 0.4 })
  }
}

/** Os frisos da alface: correm do miolo para a beira, que pega a luz; o pé da folha fica no escuro. */
function texDosFrisos(cx: number, cy: number, r: number): Textura {
  return (_u, _v, x, y, p, s) => {
    const [dx, dy] = [x - cx, y - cy]
    const longe = Math.sqrt(dx * dx + dy * dy) / r
    const friso = Math.sin(Math.atan2(dy, dx) * 13 + ruido(x * 0.35 + p.su, y * 0.35) * 4)
    s[3] += friso * 0.08 * longe + (longe - 0.62) * 0.3 + ruido(x * 0.7, y * 0.7 + p.su) * 0.12
  }
}

/** As camadas do pé de alface, de fora para dentro: o raio, o quanto já é miolo e o tom. */
const CAMADAS_DA_ALFACE: readonly (readonly [number, number, number])[] = [[1, 0, 0.9], [0.8, 0.26, 0.98], [0.58, 0.56, 0.95], [0.34, 1, 0.91]]
const PONTOS_DO_BABADO = 30

/** O pé de alface crespa: camadas de beira franzida, cada uma menor e mais clara. */
function alface(por: Por, x: number, y: number, r: number, sem: number): void {
  CAMADAS_DA_ALFACE.forEach(([k, miolo, tom], j) => {
    const [cx, cy] = [x + (hash(j, sem, 956) - 0.5) * r * 0.14, y + (hash(j, sem, 958) - 0.5) * r * 0.14]
    const [f1, f2] = [hash(j, sem, 957) * VOLTA, hash(j, sem, 959) * VOLTA]
    // Babados redondos de dois tamanhos: com bicos, o pé lia cacto.
    const beira = Array.from({ length: PONTOS_DO_BABADO }, (_, i): Ponto => {
      const a = (i / PONTOS_DO_BABADO) * VOLTA
      const longe = r * k * (0.92 + 0.07 * Math.sin(5 * a + f1) + 0.06 * Math.sin(8 * a + f2))
      return [cx + Math.cos(a) * longe, cy + Math.sin(a) * longe]
    })
    por(mancha(beira), liso(misturar(ALFACE_DE_FORA, ALFACE_DE_DENTRO, miolo)), { bisel: 1, contorno: 0.12, tom, textura: texDosFrisos(cx, cy, r * k), semente: sem + j, projeta: SOMBRA_DA_FOLHA })
  })
}

/** De quanto em quanto px do protótipo sai um pé, e o raio dele em fração do meio vão. */
const PASSO_DOS_PES = 16
const RAIO_DO_PE = 0.67

/** Os pés em xadrez, repolho e alface, enchendo o vão; os repolhos, mais altos, por cima. */
function horta(por: Por, ia: number, ib: number): void {
  const r = Math.min(ia, ib) * RAIO_DO_PE
  const [colunas, linhas] = [ia, ib].map((meio) => Math.max(2, Math.round((2 * meio) / PASSO_DOS_PES)))
  const plantar = (pe: typeof alface, par: number, sem: number): void => {
    for (let j = 0; j < linhas; j += 1) {
      for (let i = (j + par) % 2; i < colunas; i += 2) pe(por, ((2 * i + 1) / colunas - 1) * ia, ((2 * j + 1) / linhas - 1) * ib, r, sem + j * 100 + i * 15)
    }
  }
  plantar(alface, 1, 800)
  plantar(repolho, 0, 1000)
}

// ---------- as garrafas ----------

const VERDE_GARRAFA: Rgb = [0x5c, 0x78, 0x56]
const AMBAR: Rgb = [0x8c, 0x60, 0x3c]
const ROTULO: MaterialDaPeca = { classe: 'tecido', fio: 'linho', rgb: [0xd6, 0xc8, 0xa4] }
const ROLHA = liso([0xb4, 0x8e, 0x60])
const REFLEXO = liso([0xe6, 0xea, 0xd8])

/** Meia garrafa deitada, do fundo ao gargalo: [ao longo, meia largura], em frações do comprimento e da meia largura. */
const PERFIL_DA_GARRAFA: readonly Ponto[] = [[0.02, 0.8], [0.06, 1], [0.56, 1], [0.66, 0.84], [0.74, 0.44], [0.8, 0.34], [0.92, 0.32], [0.93, 0.44], [0.97, 0.44]]

/** Uma garrafa deitada com o fundo em (x, y) e o gargalo no rumo `ang`: o vidro, o rótulo, a rolha e o risco de luz. */
function garrafa(c: ContextoDoMovel, cena: Cena, x: number, y: number, ang: number, l: number, vidro: Rgb, sem: number): void {
  const por = porNoLugar(c, cena, { x, y, ang })
  const w = 3.5
  const lado = (s: number): Ponto[] => PERFIL_DA_GARRAFA.map(([t, q]): Ponto => [t * l, s * q * w])
  por(caixa(l * 0.95, -w * 0.3, l * 1.04, w * 0.3, 0.5), ROLHA, { bisel: 0.6, contorno: 0.16 })
  por(poligono([...lado(-1), ...lado(1).reverse()]), liso(vidro), { bisel: w * 0.7, contorno: 0.2, semente: sem, projeta: { dist: 1.7, forca: 0.42, suave: 1 } })
  por(caixa(l * 0.16, -w * 0.94, l * 0.46, w * 0.94, 0.3), ROTULO, { eixo: QUARTO, bisel: w * 0.6, contorno: 0.1, semente: sem + 1 })
  por(capsula(l * 0.22, 0, l * 0.4, 0, 0.5), liso([0x8a, 0x5a, 0x48]), { bisel: 0, contorno: 0, alfa: 0.7 })
  // O risco de luz corre pelo lado que olha para a luz na imagem: o de cima ou o de baixo da garrafa, conforme o rumo.
  const paraALuz = Math.sin(ang) * -0.79 - Math.cos(ang) * -0.61 > 0 ? -1 : 1
  por(capsula(l * 0.09, paraALuz * w * 0.52, l * 0.6, paraALuz * w * 0.52, 0.42), REFLEXO, { bisel: 0, contorno: 0, alfa: 0.55, suave: 0.4 })
}

/** Quatro garrafas, uma para cada lado, num pedaço do vão de centro (x, y) e meios lados (ia, ib), com dois fios de palha por cima. */
function quatroGarrafas(c: ContextoDoMovel, cena: Cena, por: Por, x: number, y: number, ia: number, ib: number, sem: number): void {
  const l = ib * 1.72
  garrafa(c, cena, x - ia * 0.7, y + ib * 0.86, -QUARTO + 0.04, l, VERDE_GARRAFA, sem)
  garrafa(c, cena, x - ia * 0.22, y - ib * 0.88, QUARTO - 0.03, l, AMBAR, sem + 4)
  garrafa(c, cena, x + ia * 0.26, y + ib * 0.88, -QUARTO - 0.02, l, VERDE_GARRAFA, sem + 8)
  garrafa(c, cena, x + ia * 0.62, y - ib * 0.8, QUARTO - 0.16, l * 1.06, AMBAR, sem + 12)
  fioDePalha(por, x - ia * 0.46, y + ib * 0.62, 8, 0.3, 1.04)
  fioDePalha(por, x + ia * 0.42, y - ib * 0.4, 8.5, -0.5, 1.04)
}

// ---------- a corda ----------

const CANHAMO = liso([0xc2, 0xa8, 0x7a])
const SULCO: Rgb = [0x82, 0x68, 0x46]
const FALCACA = liso([0x6e, 0x52, 0x36])
const RAIO_DA_CORDA = 2.05
/** O comprimento de uma perna da torção ao longo da corda (px do protótipo). */
const PASSO_DA_TORCAO = 4.4

/** As pernas torcidas: um sulco enviesado a cada passo. `em` diz quantos passos de corda já se andou até o ponto. */
function texDaTorcao(em: (x: number, y: number) => number): Textura {
  return (_u, _v, x, y, p, s) => {
    const t = em(x, y) + p.semente * 0.37
    const doSulco = Math.abs(t - Math.floor(t) - 0.5) * 2
    misturarCor(s, SULCO, 0.66 * suave(0.45, 1, doSulco))
    s[3] += (0.45 - doSulco) * 0.14
  }
}

/** Uma volta fechada da corda: leva um número inteiro de pernas, para não ter emenda. */
function voltaDeCorda(por: Por, x: number, y: number, r: number, tom: number, sem: number): void {
  const pernas = Math.round((r * VOLTA) / PASSO_DA_TORCAO)
  const em = (px: number, py: number): number => {
    const [dx, dy] = [px - x, py - y]
    return (Math.atan2(dy, dx) / VOLTA) * pernas + (Math.sqrt(dx * dx + dy * dy) - r) / PASSO_DA_TORCAO
  }
  por(anel(x, y, r + RAIO_DA_CORDA, r + RAIO_DA_CORDA, r - RAIO_DA_CORDA, r - RAIO_DA_CORDA), CANHAMO, { bisel: RAIO_DA_CORDA * 0.85, contorno: 0.16, tom, textura: texDaTorcao(em), semente: sem, projeta: { dist: 1.3, forca: 0.4, suave: 0.8 } })
}

/** A ponta solta da corda, por uma linha de pontos. */
function pontaDeCorda(por: Por, pontos: readonly Ponto[], sem: number): void {
  const em = (px: number, py: number): number => {
    let [perto, ao, tr, andado] = [Infinity, 0, 0, 0]
    for (let i = 1; i < pontos.length; i += 1) {
      const [[ax, ay], [bx, by]] = [pontos[i - 1], pontos[i]]
      const l = Math.hypot(bx - ax, by - ay)
      const [ux, uy] = [(bx - ax) / l, (by - ay) / l]
      const t = Math.min(l, Math.max(0, (px - ax) * ux + (py - ay) * uy))
      const d = Math.hypot(px - ax - ux * t, py - ay - uy * t)
      if (d < perto) [perto, ao, tr] = [d, andado + t, (px - ax) * uy - (py - ay) * ux]
      andado += l
    }
    return (ao + tr) / PASSO_DA_TORCAO
  }
  por(cadeia(pontos, RAIO_DA_CORDA), CANHAMO, { bisel: RAIO_DA_CORDA * 0.85, contorno: 0.16, tom: 0.94, textura: texDaTorcao(em), semente: sem, projeta: { dist: 1.5, forca: 0.42, suave: 0.9 } })
  const [[ax, ay], [bx, by]] = pontos.slice(-2)
  const l = Math.hypot(bx - ax, by - ay)
  por(barra(ax + ((bx - ax) * (l - 1.2)) / l, ay + ((by - ay) * (l - 1.2)) / l, bx, by, 2 * RAIO_DA_CORDA + 0.3), FALCACA, { bisel: 1, contorno: 0.16 })
}

// ---------- o pano ----------

const VINHO: Rgb = [0x94, 0x50, 0x4c]
const AZUL: Rgb = [0x5a, 0x70, 0x90]
const OCRE: Rgb = [0xb6, 0x94, 0x58]
const CRU: Rgb = [0xd8, 0xc8, 0xa0]
const la = (rgb: Rgb): MaterialDaPeca => ({ classe: 'tecido', fio: 'la', rgb })

/** Uma peça de pano dobrada: as folhas de baixo aparecem uma a uma na beira da sombra, e a lista tecida corre na ponta. */
function panoDobrado(c: ContextoDoMovel, cena: Cena, x: number, y: number, a: number, b: number, ang: number, cor: Rgb, sem: number): void {
  const por = porNoLugar(c, cena, { x, y, ang })
  for (let i = 2; i >= 0; i -= 1) {
    por(caixa(-a + i * 0.3, -b + i * 0.3, a + i * 0.8, b + i * 0.9, 1.8), la(cor), { bisel: 1, ruga: i === 0 ? 0.7 : 0, contorno: 0.16, tom: i === 0 ? 1.02 : 0.84 - i * 0.05, semente: sem + i, projeta: i === 0 ? { dist: 0.7, forca: 0.24, suave: 0.6 } : { dist: 1.8, forca: 0.38, suave: 1.1 } })
  }
  for (const [dy, r] of [[0.5, 0.7], [0.74, 0.35]]) por(capsula(-a + 0.6, b * dy, a - 0.6, b * dy, r), la(CRU), { bisel: 0, contorno: 0, alfa: 0.75, suave: 0.4, semente: sem + 5 })
}

/** A largura de uma prega do pano que cai (px do protótipo). */
const PREGA = 5.6
/** As pregas: cada uma sobe de repente do lado da luz e desce macia para a sombra da vizinha. */
const texDasPregas: Textura = (_u, _v, x, y, p, s) => {
  const t = x / PREGA + ruido(y * 0.1 + 3.1, x * 0.04) * 0.5 + p.semente * 0.13
  const f = t - Math.floor(t)
  s[3] += 0.13 - 0.42 * suave(0.3, 0.92, f) + 0.3 * suave(0.92, 1, f) + ruido(x * 0.6, y * 0.6 + p.su) * 0.05
}

/** A barra do pano que cai, da esquerda para a direita, e o resto da beira dele, voltando por dentro (frações do meio vão; em y, 1 = a ripa da frente). */
const BARRA_DO_PANO: readonly Ponto[] = [[-0.58, 1.34], [-0.36, 1.39], [-0.12, 1.32], [0.12, 1.39], [0.38, 1.33], [0.66, 1.38]]
const DE_VOLTA: readonly Ponto[] = [[0.6, 1.06], [0.68, 0.56], [0.62, 0.14], [0.3, -0.06], [-0.04, 0.06], [-0.34, -0.1], [-0.6, 0.12], [-0.52, 0.6], [-0.54, 1.06]]

/** O pano puxado: amontoado por dentro, passa por cima da ripa da frente e cai do lado de fora, na sombra dela. */
function panoCaido(c: ContextoDoMovel, cena: Cena, { por, q, boca: [, , ia, ib] }: Aberto): void {
  const meio = Math.min(ia, ib)
  // Preso na ripa da frente: no caixote esticado, o pano continua caindo dela.
  const naEscala = ([x, y]: Ponto): Ponto => [x * meio, ib + (y - 1) * meio]
  const queda = mancha([...BARRA_DO_PANO, ...DE_VOLTA].map(naEscala))
  cena.sombras.push(contato(queda), { forma: queda, z: 6 })
  por(queda, la(VINHO), { bisel: 1.2, ruga: 0.8, contorno: 0.12, textura: texDasPregas, semente: 630, projeta: { dist: 1.8, forca: 0.42, suave: 1.1 } })
  const lista = (sobe: number, r: number): void => por(dentroDe(cadeia(BARRA_DO_PANO.map(naEscala).map(([x, y]): Ponto => [x, y - sobe]), r), queda), la(CRU), { bisel: 0, contorno: 0, alfa: 0.7, suave: 0.4, textura: texDasPregas, semente: 630 })
  lista(2.2, 0.6)
  lista(3.9, 0.3)
  // A luz na dobra em cima da ripa e a sombra dela no que cai para fora.
  por(dentroDe(queda, caixa(-c.hw, ib + 0.8, c.hw, q.b - 1.2)), liso([0xc0, 0x84, 0x7a]), { bisel: 0, contorno: 0, alfa: 0.22, suave: 1.8 })
  por(dentroDe(queda, caixa(-c.hw, q.b + 0.2, c.hw, c.hh * 1.2)), liso([0x3c, 0x24, 0x26]), { bisel: 0, contorno: 0, alfa: 0.36, suave: 0.9 })
}

// ---------- os seis cheios ----------

/** Quem põe mercadoria num vão de meios lados (ia, ib). */
type Encher = (por: Por, ia: number, ib: number) => void

/** O caixote com a mercadoria: o que vai por baixo da beira de ripas e o que passa por cima dela. */
function comMercadoria(porBaixo: Encher, porCima: Encher): MontarMovel {
  return (c, cena) => {
    const aberto = fundoDoCaixoteAberto(c, cena)
    const [, , ia, ib] = aberto.boca
    porBaixo(aberto.por, ia, ib)
    beiraDoCaixoteAberto(aberto)
    porCima(aberto.por, ia, ib)
  }
}

/** As frutas do alto do monte, em frações do meio vão: a última passa por cima da ripa. */
const ALTO_DA_MACA: readonly Ponto[] = [[-0.42, -0.4], [0.12, -0.52], [0.56, -0.16], [-0.62, 0.12], [-0.06, 0.02], [0.36, 0.4], [-0.3, 0.52], [1.06, 0.72]]
const ALTO_DA_LARANJA: readonly Ponto[] = [[-0.5, -0.3], [0.44, -0.46], [0.62, 0.16], [-0.14, 0.46], [-0.98, 0.78]]

export const versoesDoCaixoteAberto: VersoesDesenhadas = {
  maca: comMercadoria(
    (por, ia, ib) => camadaDeFruta(por, ia, ib, MACA, 0.8, 600),
    (por, ia, ib) => {
      ALTO_DA_MACA.forEach(([x, y], i) => umaFruta(por, x * ia, y * ib, MACA, 1, 660 + i))
      folhinha(por, ia * 0.16, -ib * 0.5, -0.7, 5.6, 670)
    },
  ),
  laranja: comMercadoria(
    (por, ia, ib) => camadaDeFruta(por, ia, ib, LARANJA, 0.78, 700),
    (por, ia, ib) => {
      ALTO_DA_LARANJA.forEach(([x, y], i) => umaFruta(por, x * ia, y * ib, LARANJA, 0.86, 760 + i))
      meiaLaranja(por, ia * 0.02, -ib * 0.06, LARANJA.raio * 1.1)
      folhinha(por, ia * 0.56, -ib * 0.62, -0.5, 7, 780)
      folhinha(por, ia * 0.5, -ib * 0.6, -1.7, 5.6, 781)
      folhinha(por, -ia * 0.22, ib * 0.56, 2.2, 6.2, 782)
    },
  ),
  verdura: comMercadoria(
    (por, ia, ib) => por(caixa(-ia, -ib, ia, ib), liso([0x4e, 0x62, 0x40]), { bisel: 0, contorno: 0, tom: 0.8 }),
    horta,
  ),
  garrafas: (c, cena) => {
    const aberto = fundoDoCaixoteAberto(c, cena)
    const { por, boca } = aberto
    const [, , ia, ib] = boca
    camaDePalha(por, boca, 620, 0.96)
    beiraDoCaixoteAberto(aberto)
    // No caixote esticado entram mais garrafas do mesmo tamanho, em vez de quatro compridas.
    const meio = Math.min(ia, ib)
    const [colunas, linhas] = [Math.round(ia / meio), Math.round(ib / meio)]
    const [pa, pb] = [ia / colunas, ib / linhas]
    for (let j = 0; j < linhas; j += 1) {
      for (let i = 0; i < colunas; i += 1) quatroGarrafas(c, cena, por, (2 * i + 1) * pa - ia, (2 * j + 1) * pb - ib, pa, pb, 640 + (j * colunas + i) * 16)
    }
  },
  corda: comMercadoria(
    (por, ia, ib) => {
      const meio = Math.min(ia, ib)
      voltaDeCorda(por, 0.6, 0.9, meio * 0.35, 0.72, 604)
      voltaDeCorda(por, 0.7, 1, meio * 0.85, 0.8, 600)
    },
    (por, ia, ib) => {
      const r = Math.min(ia, ib) * 0.75
      pontaDeCorda(por, [[r * 0.3, r * 0.86], [-r * 0.1, r * 0.99], [-r * 0.42, r * 1.13], [-r * 0.66, r * 1.32], [-r * 0.72, r * 1.52], [-r * 0.56, r * 1.65], [-r * 0.26, r * 1.67]], 611)
      voltaDeCorda(por, -0.7, -0.7, r, 0.94, 614)
      voltaDeCorda(por, -0.4, -0.5, r - 2 * RAIO_DA_CORDA + 0.2, 0.95, 618)
    },
  ),
  pano: (c, cena) => {
    const aberto = fundoDoCaixoteAberto(c, cena)
    const [, , ia, ib] = aberto.boca
    panoDobrado(c, cena, -ia * 0.46, -ib * 0.42, ia * 0.46, ib * 0.5, 0.03, OCRE, 600)
    panoDobrado(c, cena, ia * 0.48, -ib * 0.46, ia * 0.42, ib * 0.45, -0.08, AZUL, 610)
    beiraDoCaixoteAberto(aberto)
    panoCaido(c, cena, aberto)
  },
}
