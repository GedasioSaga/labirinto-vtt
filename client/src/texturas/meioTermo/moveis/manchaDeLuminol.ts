/**
 * MANCHA DE LUMINOL (lote M7 da Cidade viva, 28/12/2026): o que alguém limpou e o reagente acende. A peça é só a cara ACESA: quem
 * a esconde é o "Oculto" que todo objeto já tem, e ela nasce com ele ligado (`nasceOculta`, na ficha do catálogo).
 *
 * O brilho é azul e a BEIRA acende mais que o meio, porque o líquido seca primeiro na borda. É brilho pintado, que não
 * escurece de noite dentro do desenho (a emissão do motor), sem luz em volta: não ilumina a cena.
 *
 * RENTE AO CHÃO: sem altura e sem sombra. Sem material no painel. As outras versões moram em `versoes/manchaDeLuminolVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { comBeira } from './apoioDaPericia'
import { macio, preso } from './apoioDasCordas'
import { liso } from './apoioDosLivrosEPapeis'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { elipse, elipseGirada, uniao, type Forma, type Ponto } from './formas'
import { ruido, type Cena } from './motor'

/** A pegada de partida (px): 1,2 x 0,9 casa. */
export const PEGADA_DO_LUMINOL: Ponto = [1.2 * G, 0.9 * G]
const BEIRA_ACESA: Rgb = [0xb2, 0xea, 0xf4]
const MIOLO: Rgb = [0x5e, 0xa8, 0xd0]
/** O escuro levantado daqui: um azul fundo, para a sombra não sair marrom. */
const ESCURO_DO_LUMINOL: Rgb = [0x34, 0x48, 0x50]

/** Uma poça de brilho: o miolo fraco e a beira forte. `borda` = a largura da faixa acesa (px). */
export function acender(c: ContextoDoMovel, cena: Cena, forma: Forma, borda: number, forca: number, semente: number): void {
  cena.corDoPiso = ESCURO_DO_LUMINOL
  cena.partes.push(
    c.peca(forma, liso(MIOLO), {
      tabua: 0, bisel: 0, contorno: 0, suave: 1.5, semente,
      textura: (_u, _v, x, y, p, s) => {
        const fundo = -p.forma.d(x, y)
        const beira = 1 - macio(fundo / borda)
        const nuvem = ruido(x * 0.13 + p.su, y * 0.13 + p.sv)
        for (const canal of [0, 1, 2] as const) s[canal] = MIOLO[canal] + (BEIRA_ACESA[canal] - MIOLO[canal]) * preso(beira + nuvem * 0.3, 0, 1)
        s[4] = 1
        s[5] = forca * preso(0.66 + beira * 0.3 + nuvem * 0.4, 0.2, 0.96)
      },
    }),
  )
}

/** Os respingos: meio (frações da meia pegada), raio e cauda (px), e para onde a cauda aponta (radianos). */
export type Respingo = readonly [x: number, y: number, raio: number, cauda: number, rumo: number]
export function porRespingos(c: ContextoDoMovel, cena: Cena, k: number, respingos: readonly Respingo[]): void {
  respingos.forEach(([fx, fy, r, cauda, rumo], i) => {
    const [x, y] = [fx * c.hw, fy * c.hh]
    const gota = elipseGirada(x + (Math.cos(rumo) * cauda * k) / 2, y + (Math.sin(rumo) * cauda * k) / 2, (r + cauda / 2) * k, r * k * 0.92, rumo)
    acender(c, cena, gota, r * k * 1.4, 1, 60 + i)
  })
}

/** Os lóbulos da mancha, em frações da meia pegada. */
const LOBULOS: readonly (readonly [number, number, number, number])[] = [
  [-0.2, 0.08, 0.42, 0.44],
  [0.16, -0.12, 0.3, 0.36],
  [-0.5, -0.24, 0.2, 0.26],
  [0.02, 0.46, 0.22, 0.24],
  [0.44, 0.1, 0.17, 0.2],
]
const EM_VOLTA: readonly Respingo[] = [
  [0.72, -0.28, 1.5, 2.2, -0.35], [0.8, 0.22, 1.1, 1.4, 0.2], [0.58, 0.56, 1.3, 1.8, 0.8], [0.5, -0.62, 1.2, 1.6, -0.9],
  [-0.2, -0.72, 1.4, 0, 0], [-0.74, 0.3, 1.3, 1.2, 2.8], [-0.62, 0.68, 1, 0, 0], [0.24, 0.82, 0.9, 1, 1.3], [0.92, -0.06, 0.8, 0, 0], [-0.84, -0.5, 1, 1.2, 3.6],
]

export const montarManchaDeLuminol: MontarMovel = (c, cena) => {
  const k = Math.min(c.w / PEGADA_DO_LUMINOL[0], c.h / PEGADA_DO_LUMINOL[1])
  const poca = LOBULOS.map(([x, y, rx, ry]) => elipse(x * c.hw, y * c.hh, rx * c.hw, ry * c.hh)).reduce(uniao)
  acender(c, cena, comBeira(poca, 1.8 * k, 2.3, 0.17), 4.6 * k, 1, 1)
  porRespingos(c, cena, k, EM_VOLTA)
}
