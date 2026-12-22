/**
 * PILHA DE LIVROS vista de cima (22/12/2026, item 16 do goal, família "Livros e papéis de mesa"): três livros velhos
 * fechados, um em cima do outro, cada um torto para um lado. O de cima mostra a capa inteira (a lombada redonda com os
 * nervos, o filete dourado e o medalhão); os de baixo aparecem só pelas quinas, com a linha creme das folhas.
 *
 * O LIVRO FECHADO é a capa de trás, o miolo de folhas e a capa da frente, que não cobre tudo: no lado da boca e no pé
 * sobra um dedo de folhas, com os risquinhos delas. É essa linha creme dobrada em L, do lado oposto à lombada, que diz
 * "livro" e não "caixa" ou "tábua".
 *
 * A 25% de zoom (uns 8 px) sobra a mancha de quinas tortas na cor da capa de cima; o fio creme e o filete somem.
 *
 * Material: `capa` (o tecido da encadernação do livro de cima; os outros têm cor fixa). Medidas na pegada de partida
 * (0,5 x 0,4 casa); maior ou menor, a pilha cresce por igual. O giro só serve para a luz da lombada.
 * As outras versões estão em `versoes/pilhaDeLivrosVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { anel, caixa, poligono, type Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { levada, porNoLugar, sombraNoChao, sombraNoDeBaixo, type Lugar, type Por } from './apoioDosCaixotes'
import { claridade, ESCURO_DO_PAPEL, inclinacaoDoRolo, liso, luzNaCoisa, noLugar, noTamanho, traco, tingir } from './apoioDosLivrosEPapeis'

/** A pegada de partida (px do protótipo): 0,5 x 0,4 casa. */
export const PEGADA_DA_PILHA: Ponto = [28, 22.4]
/** A grossura de um livro (px): três deles dão os 0,15 casa da pilha. */
export const GROSSURA = 2.8

export const FOLHAS: Rgb = [0xd4, 0xc7, 0xa5]
const FILETE: Rgb = [0xb8, 0x95, 0x52]
export const OLIVA: Rgb = [0x74, 0x78, 0x5a]
export const TIJOLO: Rgb = [0x8a, 0x56, 0x4e]
export const VIOLETA: Rgb = [0x66, 0x5a, 0x6e]
export const AZUL: Rgb = [0x4a, 0x62, 0x88]
export const COURO: Rgb = [0x84, 0x66, 0x4a]

/** O que a capa da frente traz gravado. */
export type Gravado = 'medalhao' | 'losango' | 'etiqueta' | 'fecho' | 'liso'

export interface LivroFechado extends Lugar {
  /** Meia largura (da lombada à boca) e meia altura (px); sem giro, a lombada fica à esquerda. */
  readonly a: number
  readonly b: number
  readonly capa: Rgb
  /** A altura do alto dele e o degrau até o que está embaixo (px); degrau 0 = está na mesa. */
  readonly topo: number
  readonly degrau: number
  readonly gravado: Gravado
  readonly sem: number
  /** Quantos nervos a lombada tem. */
  readonly nervos?: number
}

/** Quanto do miolo sobra à vista na boca e no pé, e a largura da lombada (px). */
const FOLHAS_NA_BOCA = 1.9
const FOLHAS_NO_PE = 1.6
const LOMBADA = 2.5

/** A encadernação no tecido do catálogo, desbotada de uso: na capa lisa a cor cheia da lã gritava ao lado dos papéis. */
export function capaDoMaterial(m: MaterialDaPeca): Rgb {
  const [r, g, b] = m.rgb
  const luz = 0.3 * r + 0.59 * g + 0.11 * b
  const gasta = (canal: number): number => (luz + (canal - luz) * 0.84) * 0.98
  return [gasta(r), gasta(g), gasta(b)]
}

/** Até onde a luz sobe nas folhas do miolo: acima disto a beira creme vira branco de papel sulfite. */
const LUZ_DO_MIOLO = 0.06

/** O canal mais claro a que uma capa chega: daqui para cima o realce vira branco. */
const CLARO_MAXIMO = 244

/** Um livro fechado: a sombra, a capa de trás, o miolo com as linhas das folhas e a capa da frente com a lombada. */
export function livroFechado(c: ContextoDoMovel, cena: Cena, q: LivroFechado): Por {
  const { a, b, capa, sem } = q
  const luz = luzNaCoisa(c.giro, q.ang)
  const por = porNoLugar(c, cena, q)
  const corpo = caixa(-a, -b, a, b, 0.7)
  sombraNoChao(cena, levada(corpo, q), q.topo, q.degrau === 0)
  por(corpo, liso(capa), { tabua: 0, bisel: 0.4, contorno: 0.2, tom: 0.8, semente: sem, projeta: q.degrau > 0 ? sombraNoDeBaixo(q.degrau) : { dist: 1, forca: 0.3, suave: 0.8 } })
  // O miolo: as folhas, com os risquinhos correndo ao longo de cada beira.
  por(caixa(-a + 1, -b + 0.6, a - 0.55, b - 0.5, 0.3), liso(FOLHAS), {
    tabua: 0,
    bisel: 0,
    contorno: 0.14,
    tom: 1.08,
    semente: sem + 1,
    textura: noLugar(q, (px, py, s, escala) => {
      const naBoca = a - px < b - py
      const fundo = naBoca ? a - px : b - py
      s[3] += 0.09 * Math.sin(fundo * 8.4) * (escala < 1.5 ? 0.4 : 1) + ruido((naBoca ? py : px) * 0.5 + sem, 3) * 0.12
      s[3] = Math.min(LUZ_DO_MIOLO, s[3])
    }),
  })
  const [bocaX, peY] = [a - FOLHAS_NA_BOCA, b - FOLHAS_NO_PE]
  // Quanto de luz a cor ainda aguenta antes de estourar: a capa de linho quase não tem folga.
  const folga = (CLARO_MAXIMO - Math.max(...capa)) / (Math.max(...capa) + 22)
  const nervos = q.nervos ?? 4
  const [mx, my] = [(-a + LOMBADA + 0.7 + bocaX) / 2, (-b + peY) / 2]
  const [fx, fy] = [(bocaX + a - LOMBADA - 0.7) / 2 - 1.05, (peY + b) / 2 - 1.15]
  por(caixa(-a, -b, bocaX, peY, 0.8), liso(capa), {
    tabua: 0,
    bisel: Math.min(0.6, folga),
    contorno: 0.14,
    semente: sem + 2,
    projeta: { dist: 0.7, forca: 0.3, suave: 0.5 },
    textura: noLugar(q, (px, py, s, escala) => {
      // O couro: manchado de uso, gasto nas beiras.
      s[3] += ruido(px * 0.2 + sem * 5, py * 0.2) * 0.16 + ruido(px * 0.9, py * 0.9 + sem) * 0.07
      const beira = Math.min(px + a, bocaX - px, py + b, peY - py)
      if (beira < 1) s[3] += 0.12 * (1 - (beira < 0 ? 0 : beira)) * (0.6 + ruido(px * 0.7 + sem, py * 0.7) * 1.6)
      const daLombada = px + a - LOMBADA
      if (daLombada < 0) {
        // A lombada: redonda, com os nervos saltando.
        let gy = 0
        let nervo = 0
        for (let i = 0; i < nervos; i += 1) {
          const d = py - (-b + ((i + 1) * (peY + b)) / (nervos + 1))
          if (Math.abs(d) < 0.8) {
            gy = -d * 0.55
            nervo = traco(d, 0.42, escala)
          }
        }
        s[3] += claridade(luz, inclinacaoDoRolo(daLombada / LOMBADA) * 0.5, gy) + 0.13 * nervo
      } else s[3] -= 0.3 * traco(daLombada - 0.45, 0.45, escala) - 0.08 * traco(daLombada - 1.3, 0.4, escala)
      // O filete dourado em volta da capa.
      const dx = Math.abs(px - mx) - fx
      const dy = Math.abs(py - my) - fy
      const noFilete = Math.abs(dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy))
      if (q.gravado !== 'liso') tingir(s, FILETE, 0.72 * traco(noFilete, 0.34, escala))
      s[3] = Math.min(folga * 0.6, s[3])
    }),
  })
  gravar(por, q.gravado, mx, my, fx, fy, sem)
  return por
}

/** O desenho gravado no meio da capa, em ouro gasto. */
function gravar(por: Por, gravado: Gravado, mx: number, my: number, fx: number, fy: number, sem: number): void {
  const ouro: MaterialDaPeca = { classe: 'metal', rgb: FILETE }
  // Ouro prensado no couro não tem relevo: sem chanfro nem brilho, só a cor (com eles lia como fivela).
  const chapa = { bisel: 0, contorno: 0.1, metal: 0, semente: sem + 7 }
  if (gravado === 'medalhao') {
    por(anel(mx, my, 1.85, 2.5, 1.2, 1.8), ouro, { ...chapa, alfa: 0.92 })
    por(poligono([[mx, my - 1.15], [mx + 0.75, my], [mx, my + 1.15], [mx - 0.75, my]]), ouro, chapa)
  } else if (gravado === 'losango') {
    por(poligono([[mx, my - 2.8], [mx + 1.9, my], [mx, my + 2.8], [mx - 1.9, my]]), ouro, { ...chapa, alfa: 0.9 })
    por(poligono([[mx, my - 1.5], [mx + 1, my], [mx, my + 1.5], [mx - 1, my]]), liso([0x7a, 0x5c, 0x34]), { tabua: 0, bisel: 0, contorno: 0, alfa: 0.7, semente: sem + 8 })
  } else if (gravado === 'etiqueta') {
    const [ex, ey] = [fx * 0.62, fy * 0.3]
    por(caixa(mx - ex, my - fy * 0.42 - ey, mx + ex, my - fy * 0.42 + ey, 0.3), liso([0xd8, 0xcc, 0xaa]), { tabua: 0, bisel: 0.3, contorno: 0.2, semente: sem + 7 })
    por(caixa(mx - ex * 0.6, my - fy * 0.42 - 0.35, mx + ex * 0.6, my - fy * 0.42 + 0.35), liso([0x70, 0x62, 0x4e]), { tabua: 0, bisel: 0, contorno: 0, alfa: 0.75, semente: sem + 8 })
  } else if (gravado === 'fecho') {
    for (const lado of [-1, 1]) por(caixa(mx + fx - 0.4, my + lado * fy * 0.5 - 0.7, mx + fx + 3, my + lado * fy * 0.5 + 0.7, 0.3), ouro, { ...chapa, bisel: 0.3, contorno: 0.24, projeta: { dist: 0.5, forca: 0.3, suave: 0.4 } })
  }
}

export const montarPilhaDeLivros: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DA_PILHA, (cena) => {
    cena.corDoPiso = ESCURO_DO_PAPEL
    livroFechado(c, cena, { x: 0.7, y: 0.4, ang: 1.17, a: 7, b: 10.1, capa: OLIVA, topo: GROSSURA, degrau: 0, gravado: 'liso', sem: 9201 })
    livroFechado(c, cena, { x: -0.5, y: 0.2, ang: 1.95, a: 6.5, b: 9.5, capa: TIJOLO, topo: GROSSURA * 2, degrau: GROSSURA, gravado: 'losango', sem: 9211 })
    livroFechado(c, cena, { x: 0.1, y: -0.5, ang: 1.5, a: 5.2, b: 7.4, capa: capaDoMaterial(c.m.capa), topo: GROSSURA * 3, degrau: GROSSURA, gravado: 'medalhao', sem: 9221 })
  })
}
