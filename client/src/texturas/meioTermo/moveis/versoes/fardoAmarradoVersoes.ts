/**
 * As VERSÕES do fardo amarrado (22/12/2026, item 16 do goal): a 1ª, de cintas em cruz, é o desenho de
 * `../fardoAmarrado.ts`.
 *
 * - CORDA COM NÓ: um fardo mais comprido, um pouco torto, com uma corda ao longo e duas de través; o nó fica numa das
 *   cruzes e as duas pontas caem soltas.
 * - DOIS ENCOSTADOS: dois fardos menores lado a lado e desencontrados, um de lona e um de estopa, cada um com a cruz dele.
 * - TRÊS EM PILHA: dois embaixo e um atravessado por cima, com a sombra dele nos de baixo.
 * - RASGADO: um gomo abriu, as abas da lona viraram, uma cinta arrebentou e a palha que calça a carga escorreu para o canto.
 *
 * O lugar de material é o da 1ª (`pano`); a estopa sai dele puxada para o pardo, e a cinta, a corda e a carga são fixas.
 */
import { hash, type Rgb } from '../../../ruido'
import { cadeia, elipse, poligono, type Ponto } from '../formas'
import { contato, ruido, type Cena } from '../motor'
import type { ContextoDoMovel } from '../contexto'
import { levada, mancha } from '../apoioDosCaixotes'
import { liso, luzNaCoisa, noLugar, noTamanho, type Risco } from '../apoioDosLivrosEPapeis'
import { corda, deEstopa, desfiado, ESCURO_DO_PANO, fio, relevo } from '../apoioDosFardosSacosEVasos'
import { ALTURA_DO_FARDO, cinta, corpoDoFardo, COURO_DA_CINTA, fivela, MEIA_CINTA } from '../fardoAmarrado'
import type { VersoesDesenhadas } from '.'

// ---------- o rasgo ----------

/** A palha que calça a carga dentro do fardo e os fios dela, do mais claro ao mais escuro. */
const PALHA: Rgb = [0xb4, 0x92, 0x56]
const FIOS: readonly Rgb[] = [[0xde, 0xc2, 0x88], [0xcc, 0xaa, 0x6a], [0xda, 0xc0, 0x8a], [0xa2, 0x82, 0x4e]]
/** O rasgo, no gomo de baixo à direita (px do fardo). */
const RASGO: readonly Ponto[] = [[2.6, 3.4], [6.8, 2.2], [11.2, 3.6], [14.6, 6.2], [16.4, 11], [13.4, 15], [8.6, 15.4], [4.6, 13], [3.4, 9.6]]
/** As abas da lona que viraram para fora, uma para cada lado livre. */
const ABAS: readonly (readonly Ponto[])[] = [
  [[3.2, 7.6], [4.2, 11.4], [6.8, 14.8], [4.4, 16], [1.2, 17], [-2.2, 17.4], [-0.6, 14.4], [1.4, 10.8]],
  [[6.4, 2.6], [10.8, 3.6], [14.4, 6.4], [15.8, 4.2], [17, 1.2], [17.2, -2.2], [14, -0.2], [10, 1.4]],
]
const FIAPOS: readonly (readonly [Ponto, Ponto])[] = [[[2.8, 5.2], [5.2, 6.6]], [[4.6, 2.8], [6.2, 5]], [[3.4, 8], [6, 8.8]]]
/** O tufo que estufou pelo rasgo e escorreu pela beira do fardo até o chão. */
const TUFO: readonly Ponto[] = [[5.8, 7.6], [8, 5.6], [12.6, 6], [16.2, 8.6], [18.6, 11.4], [19.4, 14.8], [18, 17.8], [14.8, 19.2], [11.4, 18], [8, 15.2], [5.8, 11.8]]
/** Quantos fios soltos, e até onde um fio vai sem sair da pegada (px do fardo). */
const QUANTOS_FIOS = 46
const BEIRA_DA_PEGADA = 23.2

/** O rumo em que a palha escorre: para o canto. */
const PARA_O_CANTO = Math.SQRT1_2

/** Os fios por cima do tufo: saem do rasgo para o canto, os da ponta por baixo, cada um torto e curvo para um lado. */
function fiosDePalha(sem: number): Ponto[][] {
  return Array.from({ length: QUANTOS_FIOS }, (_, i) => {
    const sorte = (k: number): number => hash(i, sem + k, 977)
    const [ao, lado] = [16.5 * (1 - (i + sorte(1)) / QUANTOS_FIOS) + 1, 2 * sorte(2) - 1]
    const fora = lado * (3.2 + ao * 0.22)
    let x = 5.4 + (ao - fora) * PARA_O_CANTO
    let y = 5.4 + (ao + fora) * PARA_O_CANTO
    let rumo = 0.785 + lado * 0.55 + (sorte(3) - 0.5) * 1.1
    const passo = (3.6 + 3.6 * sorte(4)) / 3
    const pontos: Ponto[] = [[x, y]]
    // O fio que chega na beira da pegada para ali: encostado nela, ele dobrava num gancho.
    for (let k = 0; k < 3 && Math.max(x, y) + passo < BEIRA_DA_PEGADA; k += 1) {
      x += Math.cos(rumo) * passo
      y += Math.sin(rumo) * passo
      rumo += (sorte(5) - 0.5) * 0.6
      pontos.push([x, y])
    }
    return pontos
  })
}

/** O tufo por baixo dos fios: um morro de palha riscado no rumo em que ela escorreu. */
function tufoDePalha(luz: Ponto): Risco {
  const morro = relevo(luz, (px, py) => {
    const [ao, fora] = [((px + py) * PARA_O_CANTO - 17) / 13, ((py - px) * PARA_O_CANTO) / 7.6]
    return 5 * (1 - ao * ao - fora * fora)
  }, { topo: 5, piso: 0.4 })
  return (px, py, s, escala) => {
    const [ao, fora] = [(px + py) * PARA_O_CANTO, (py - px) * PARA_O_CANTO]
    s[3] += ruido(fora * 1.3 + ruido(ao * 0.2, fora * 0.3) * 1.6, ao * 0.2) * 0.55
    morro(px, py, s, escala)
  }
}

/** A pegada em que o rasgo foi desenhado (px do protótipo): 0,8 x 0,8 casa. */
const PEGADA_DO_RASGADO: Ponto = [44.8, 44.8]

/** O fardo com um gomo aberto. */
function fardoRasgado(c: ContextoDoMovel, cena: Cena): void {
  cena.corDoPiso = ESCURO_DO_PANO
  // Um pouco menor que os outros: a palha que escorreu também cabe na pegada.
  const [a, b] = [PEGADA_DO_RASGADO[0] / 2 - 2.6, PEGADA_DO_RASGADO[1] / 2 - 2.6]
  const lugar = { x: -1.4, y: -1.4, ang: 0 }
  // A cruz sobe para a esquerda: o gomo que abriu é o maior dos quatro.
  const [emX, emY] = [-a * 0.14, -b * 0.13]
  const corpo = corpoDoFardo(c, cena, { ...lugar, a, b, topo: c.g * ALTURA_DO_FARDO, degrau: 0, pano: c.m.pano, sem: 700, emX: [emX], emY: [emY] })
  const { por } = corpo
  const luz = luzNaCoisa(c.giro, 0)
  cinta(c, corpo, false, emY, MEIA_CINTA, 720, emX + 4)
  cinta(c, corpo, true, emX, MEIA_CINTA, 721)
  fivela(por, emX, -b * 0.62, MEIA_CINTA, 724)
  por(poligono(RASGO), liso(ESCURO_DO_PANO), { tabua: 0, bisel: 0, contorno: 0.1, recesso: { k: 1.8, forca: 0.3 }, semente: 730 })
  const tufo = mancha(TUFO)
  const noChao = levada(tufo, lugar)
  cena.sombras.push(contato(noChao, 0.34), { forma: noChao, z: 4, forca: 0.3 })
  por(tufo, liso(PALHA), { tabua: 0, bisel: 0, contorno: 0.2, semente: 733, projeta: { dist: 1.8, forca: 0.44, suave: 1 }, textura: noLugar(lugar, tufoDePalha(luz)) })
  for (const [i, pontos] of fiosDePalha(734).entries()) por(cadeia(pontos, 0.46), liso(FIOS[i % FIOS.length]), { tabua: 0, bisel: 0.3, contorno: 0.08, semente: 740 + i, projeta: { dist: 0.6, forca: 0.3, suave: 0.5 } })
  // As abas da lona, viradas para fora: o avesso, um tom abaixo, com a sombra curta delas.
  for (const [k, aba] of ABAS.entries()) por(poligono(aba), c.m.pano, { tabua: 0, bisel: 1.1, contorno: 0.24, tom: 0.84 + 0.04 * k, semente: 735 + k, projeta: { dist: 1.3, forca: 0.44, suave: 0.8 }, textura: noLugar(lugar, fio(736 + k)) })
  for (const [de, ate] of FIAPOS) por(cadeia([de, ate], 0.34), c.m.pano, { tabua: 0, bisel: 0, contorno: 0.1, tom: 0.98 })
  // A cinta que arrebentou, caída para o lado.
  por(cadeia([[emX + 3.6, emY], [emX + 7.4, emY - 1.8], [emX + 11.6, emY - 4.8], [emX + 16.4, emY - 5.6], [emX + 20.4, emY - 3.6]], MEIA_CINTA * 0.94), liso(COURO_DA_CINTA), { tabua: 0, bisel: 0.8, contorno: 0.26, tom: 1.06, semente: 740, projeta: { dist: 1.6, forca: 0.42, suave: 0.8 } })
  por(elipse(emX + 18.8, emY - 4.5, 0.55, 0.55), liso([0x4a, 0x3c, 0x32]), { bisel: 0, contorno: 0 })
}

export const versoesDoFardoAmarrado: VersoesDesenhadas = {
  corda: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_PANO
    const [a, b] = [c.hw - 1.6, (c.hh - 1.6) * 0.8]
    const [emX, emY] = [[-a * 0.4, a * 0.44], [b * 0.04]]
    const lugar = { x: 0, y: -1, ang: -0.09 }
    const corpo = corpoDoFardo(c, cena, { ...lugar, a, b, topo: c.g * ALTURA_DO_FARDO, degrau: 0, pano: c.m.pano, sem: 500, emX, emY })
    const { por, cume } = corpo
    corda(c, por, lugar, [[-a * 0.94, emY[0]], [a * 0.94, emY[0]]], 1.25, { sobre: cume })
    for (const x of emX) corda(c, por, lugar, [[x, -b * 0.93], [x, b * 0.93]], 1.25, { sobre: cume })
    const [nx, ny] = [emX[0], emY[0]]
    corda(c, por, lugar, [[nx + 1, ny + 1], [nx + 4.4, ny + 4.6], [nx + 5.4, ny + 8.6], [nx + 9, ny + 11.4]], 1.05)
    desfiado(por, nx + 9, ny + 11.4, 0.7, 3)
    corda(c, por, lugar, [[nx - 0.6, ny + 1.4], [nx - 1.6, ny + 5.6], [nx - 4.6, ny + 8.6]], 1.05)
    desfiado(por, nx - 4.6, ny + 8.6, 2.2, 3)
    corda(c, por, lugar, [[nx - 2.8, ny - 1.4], [nx, ny - 0.4], [nx + 2.6, ny + 1.6]], 1.5)
    corda(c, por, lugar, [[nx - 2, ny + 1.8], [nx + 0.4, ny], [nx + 2.4, ny - 1.8]], 1.45)
  },
  doisEncostados: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_PANO
    const [a, b] = [(c.hw - 0.8) / 2, c.hh * 0.8]
    ;[-1, 1].forEach((lado, i) => {
      // Lado a lado e sem desencontro, os dois liam como dois rolos de cama.
      const lugar = { x: lado * (a + 0.1), y: lado * (c.hh - b - 1.4), ang: lado * -0.02 }
      const [x, y] = [lado * a * 0.08, -lado * b * 0.1]
      const corpo = corpoDoFardo(c, cena, { ...lugar, a, b, topo: c.g * ALTURA_DO_FARDO, degrau: 0, pano: i === 0 ? c.m.pano : deEstopa(c.m.pano, 0.6), sem: 540 + i * 9, emX: [x], emY: [y] })
      cinta(c, corpo, true, x, MEIA_CINTA * 0.88, 560 + i * 10)
      cinta(c, corpo, false, y, MEIA_CINTA * 0.88, 561 + i * 10)
    })
  },
  tresEmPilha: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_PANO
    const [a, b] = [(c.hw - 1.2) / 2, c.hh - 2]
    const degrau = c.g * ALTURA_DO_FARDO * 0.62
    ;[-1, 1].forEach((lado, i) => {
      const lugar = { x: lado * (a + 0.2), y: lado * -0.8, ang: lado * -0.02 }
      const corpo = corpoDoFardo(c, cena, { ...lugar, a, b, topo: degrau, degrau: 0, pano: deEstopa(c.m.pano, i === 0 ? 0.75 : 0.3), tom: 0.88, sem: 600 + i * 9, emX: [lado * a * 0.06], emY: [] })
      cinta(c, corpo, true, lado * a * 0.06, MEIA_CINTA * 0.92, 620 + i)
    })
    const [ta, tb] = [c.hw * 0.74, c.hh * 0.58]
    const alto = corpoDoFardo(c, cena, { x: 0.6, y: -0.6, ang: -0.36, a: ta, b: tb, topo: degrau * 2, degrau, pano: c.m.pano, tom: 1.03, sem: 640, emX: [ta * 0.04], emY: [0] })
    cinta(c, alto, false, 0, MEIA_CINTA * 0.92, 650)
    cinta(c, alto, true, ta * 0.04, MEIA_CINTA * 0.92, 651)
  },
  // O rasgo tem lugar certo no fardo: a pegada esticada cresce por igual, em vez de levar a palha para o meio da lona.
  rasgado: (c, cena) => noTamanho(c, cena, PEGADA_DO_RASGADO, (partida) => fardoRasgado(c, partida)),
}
