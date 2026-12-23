/**
 * O QUE DA IMAGEM ESTA JOGADORA PODE RECEBER (22/12/2026, item 27b), quarto de casa por quarto de casa, pela memória da última
 * tela dela. Pura: quem corta a imagem é `cortadorDoFundo.ts`.
 *
 * - O que ela não viu, e o que está debaixo de um teto fechado: nada.
 * - O que toca, nem que seja numa ponta, sala secreta fechada ou zona oculta: remendo (`remendo.ts`). A beira do teto
 *   fechado também: metade do quarto é o interior. E a porta secreta que a imagem desenha (`paredesTapadas.ts`).
 * - O resto: o desenho de verdade. Basta tocar no que ela vê, senão a beira da visão sairia em degraus de cor lisa; a sobra,
 *   de menos de um quarto de casa, fica debaixo da névoa.
 */
import type { ConcealZone, RegionPoint, Wall } from '../../types/map'
import { cellKeyAt, REVEAL_BRUSH_CELL, unveiledCellsOf } from '../concealBrush'
import { type Exploration, forEachExploredRun } from '../exploration'
import { type GradeDeQuartos, marcarCobertos, marcarTocados, marcarTocadosSemEscapar } from './quartosDeCasa'

export const NADA = 0
export const DE_VERDADE = 1
export const REMENDO = 2

export interface VistaDaJogadora {
  readonly explorado: Pick<Exploration, 'cell' | 'cols' | 'rows' | 'bits' | 'rings' | 'ringVertices'>
  readonly visao: readonly (readonly RegionPoint[])[]
  readonly tetos: readonly (readonly RegionPoint[])[]
  readonly secretas: readonly (readonly RegionPoint[])[]
  readonly zonas: readonly ConcealZone[]
  /** 1 = quarto com porta secreta desenhada. */
  readonly portas: Uint8Array
}

export interface QuartosDaJogadora {
  /** `NADA`, `DE_VERDADE` ou `REMENDO`, por quarto. */
  readonly quartos: Uint8Array
  /** 1 = pode emprestar o desenho a um remendo: conhecido e longe de todo segredo e de todo teto. */
  readonly emprestam: Uint8Array
  /** 1 = segredo ou teto fechado, conhecido ou não: o desenho dali não sai nem num remendo. */
  readonly proibidos: Uint8Array
  /** 1 = dentro de uma zona oculta para ela, conhecido ou não. */
  readonly dasZonas: Uint8Array
}

function marcarExplorado(mascara: Uint8Array, grade: GradeDeQuartos, explorado: VistaDaJogadora['explorado']): void {
  const quartosPorCelula = explorado.cell / grade.lado
  forEachExploredRun(explorado, (linha, de, ate) => {
    const depoisDaUltima = Math.min(grade.linhas, Math.ceil((linha + 1) * quartosPorCelula))
    const primeiro = Math.min(grade.colunas, Math.floor(de * quartosPorCelula))
    const depois = Math.min(grade.colunas, Math.ceil(ate * quartosPorCelula))
    for (let l = Math.floor(linha * quartosPorCelula); l < depoisDaUltima; l += 1) mascara.fill(1, l * grade.colunas + primeiro, l * grade.colunas + depois)
  })
  for (const anel of explorado.rings) marcarTocados(mascara, grade, anel.points)
}

/** A zona menos o que o pincel de revelar já abriu: o quarto só escapa quando TODAS as células do pincel que ele toca estão abertas. */
function marcarZona(mascara: Uint8Array, grade: GradeDeQuartos, zona: ConcealZone): void {
  const daZona = new Uint8Array(mascara.length)
  marcarTocadosSemEscapar(daZona, grade, zona.points)
  const abertas = unveiledCellsOf(zona)
  const todaAberta = (quarto: number): boolean => {
    const x0 = (quarto % grade.colunas) * grade.lado
    const y0 = Math.floor(quarto / grade.colunas) * grade.lado
    for (let y = Math.floor(y0 / REVEAL_BRUSH_CELL) * REVEAL_BRUSH_CELL; y < y0 + grade.lado; y += REVEAL_BRUSH_CELL) {
      for (let x = Math.floor(x0 / REVEAL_BRUSH_CELL) * REVEAL_BRUSH_CELL; x < x0 + grade.lado; x += REVEAL_BRUSH_CELL) {
        if (!abertas.has(cellKeyAt({ x, y }))) return false
      }
    }
    return true
  }
  daZona.forEach((marcado, quarto) => {
    if (marcado === 1 && (abertas.size === 0 || !todaAberta(quarto))) mascara[quarto] = 1
  })
}

export function quartosDaJogadora(grade: GradeDeQuartos, vista: VistaDaJogadora): QuartosDaJogadora {
  const mascara = (): Uint8Array => new Uint8Array(grade.colunas * grade.linhas)
  const [conhecido, tapado, segredo, dasZonas] = [mascara(), mascara(), mascara(), mascara()]
  marcarExplorado(conhecido, grade, vista.explorado)
  for (const anel of vista.visao) marcarTocados(conhecido, grade, anel)
  for (const teto of vista.tetos) {
    marcarTocadosSemEscapar(segredo, grade, teto)
    marcarCobertos(tapado, grade, teto)
  }
  for (const sala of vista.secretas) marcarTocadosSemEscapar(segredo, grade, sala)
  for (const zona of vista.zonas) marcarZona(dasZonas, grade, zona)
  const [quartos, emprestam, proibidos] = [mascara(), mascara(), mascara()]
  for (let q = 0; q < quartos.length; q += 1) {
    if (vista.portas[q] === 1 || dasZonas[q] === 1) segredo[q] = 1
    proibidos[q] = segredo[q] | tapado[q]
    if (conhecido[q] === 0 || tapado[q] === 1) continue
    quartos[q] = segredo[q] === 1 ? REMENDO : DE_VERDADE
    emprestam[q] = segredo[q] === 1 ? 0 : 1
  }
  return { quartos, emprestam, proibidos, dasZonas }
}

/** Quanto do lado de um quarto a parede alcança para cada lado: o desenho dela na imagem tem grossura. */
const GROSSURA_DA_PAREDE = 1

/** 1 = o quarto tem parede desenhada em cima ou encostada: como remendo, ele poria uma parede onde não há. */
export function quartosComParede(grade: GradeDeQuartos, paredes: readonly Pick<Wall, 'x1' | 'y1' | 'x2' | 'y2'>[]): Uint8Array {
  const mascara = new Uint8Array(grade.colunas * grade.linhas)
  for (const { x1, y1, x2, y2 } of paredes) {
    const passos = Math.max(1, Math.ceil((Math.hypot(x2 - x1, y2 - y1) / grade.lado) * 2))
    for (let p = 0; p <= passos; p += 1) {
      const coluna = Math.floor((x1 + ((x2 - x1) * p) / passos) / grade.lado)
      const linha = Math.floor((y1 + ((y2 - y1) * p) / passos) / grade.lado)
      const deColuna = Math.min(grade.colunas, Math.max(0, coluna - GROSSURA_DA_PAREDE))
      const ateColuna = Math.min(grade.colunas, Math.max(0, coluna + GROSSURA_DA_PAREDE + 1))
      const ateLinha = Math.min(grade.linhas, linha + GROSSURA_DA_PAREDE + 1)
      for (let l = Math.max(0, linha - GROSSURA_DA_PAREDE); l < ateLinha; l += 1) mascara.fill(1, l * grade.colunas + deColuna, l * grade.colunas + ateColuna)
    }
  }
  return mascara
}
