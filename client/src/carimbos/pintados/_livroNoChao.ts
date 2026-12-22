/**
 * O LIVRO LARGADO NO CHÃO, visto de cima (não é carimbo): fechado, aberto para cima e de bruços.
 *
 * Fechado, o livro tem uns 13 por 19 px na tela a 64 px por casa. O que o separa de uma caixa ou de uma tábua são três
 * coisas, nesta ordem: a faixa CREME das folhas do lado da boca, a LOMBADA mais escura com os dois filetes dourados, e só
 * depois o que a capa traz gravado. Aberto, quem lê é a asa clara das duas páginas com o vale no meio; de bruços, as duas
 * abas da capa, uma na luz e a outra na sombra, com as páginas tortas escapando por baixo (sem elas, lia como baú).
 *
 * O livro caiu: a capa entreabre, as metades do aberto torcem na lombada, uma folha fica no ar.
 */
import { hash, type Rgb } from '../../texturas/ruido'
import { levada, type Lugar } from '../../texturas/meioTermo/moveis/apoioDosCaixotes'
import {
  claridade, escrita, ESCURO_DO_PAPEL, inclinacaoDoRolo, liso, luzNaCoisa, noLugar, risco, tingir, tira, traco, VERMELHO_DA_FITA, type Risco,
} from '../../texturas/meioTermo/moveis/apoioDosLivrosEPapeis'
import { caixa, poligono, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, ruido, type Cena, type OpcoesDaPeca, type Projecao } from '../../texturas/meioTermo/moveis/motor'
import { GRAU } from './_entulho'
import type { ContextoDoCarimbo } from './pintura'

// ---------- as cores ----------

/** O azul, o musgo e o vinho da paleta (e o couro), um sexto mais apagados: na cor cheia, o livro gritava no piso. */
export const CAPAS = {
  azul: [0x48, 0x62, 0x90],
  musgo: [0x70, 0x7b, 0x51],
  vinho: [0x87, 0x4d, 0x4c],
  couro: [0x82, 0x67, 0x4d],
} as const satisfies Readonly<Record<string, Rgb>>
export type CorDaCapa = keyof typeof CAPAS

const FILETE: Rgb = [0xb8, 0x95, 0x52]
const FOLHAS: Rgb = [0xd4, 0xc7, 0xa5]
const PAGINA: Rgb = [0xe4, 0xda, 0xbf]
const LETRA: Rgb = [0x64, 0x57, 0x47]
const CAPITULAR: Rgb = [0xa0, 0x56, 0x48]
export const CORES_DO_LIVRO: readonly Rgb[] = [...Object.values(CAPAS), FILETE, FOLHAS, PAGINA, LETRA, CAPITULAR, VERMELHO_DA_FITA, ESCURO_DO_PAPEL]

// ---------- a luz ----------

/** Até onde a luz sobe na página e na capa: acima disto o creme vira branco e o pano vira plástico. */
const LUZ_DA_PAGINA = 0.05
const LUZ_DA_CAPA = 0.13
const SOMBRA_DA_CAPA = -0.3
const naCapa = (l: number): number => (l > LUZ_DA_CAPA ? LUZ_DA_CAPA : l < SOMBRA_DA_CAPA ? SOMBRA_DA_CAPA : l)

/** A sombra de um livro no que está embaixo dele: ele tem 0,05 casa de altura. */
const NO_DE_BAIXO: Projecao = { dist: 2.3, forca: 0.42, suave: 1.1 }

// ---------- pôr no lugar ----------

/** Uma coisa no lugar dela: as peças saem do referencial dela, e a luz já vem desfeita do giro. */
interface NoLugar {
  readonly luz: Ponto
  por(forma: Forma, cor: Rgb, cara: Risco, o: OpcoesDaPeca): void
}

function em(c: ContextoDoCarimbo, cena: Cena, lugar: Lugar): NoLugar {
  return {
    luz: luzNaCoisa(0, lugar.ang),
    por(forma, cor, cara, o) {
      cena.partes.push(c.peca(levada(forma, lugar), liso(cor), { tabua: 0, bisel: 0, contorno: 0.14, ...o, textura: noLugar(lugar, cara) }))
    },
  }
}

// ---------- a capa ----------

/** O pano ou o couro da capa: manchado de uso. */
const pano = (px: number, py: number, sem: number): number => ruido(px * 0.2 + sem * 5, py * 0.2) * 0.16 + ruido(px * 0.9, py * 0.9 + sem) * 0.07

/** O gasto da beira, a `d` px dela: a cor de baixo aparecendo, falhada. */
const gasto = (d: number, px: number, py: number, sem: number): number => (d < 1 ? 0.14 * (1 - (d < 0 ? 0 : d)) * (0.6 + ruido(px * 0.7 + sem, py * 0.7) * 1.6) : 0)

export type Gravura = 'medalhao' | 'losango' | 'etiqueta' | 'cantoneiras' | 'lisa'

/** O que a capa traz gravado, em ouro gasto, num retângulo de meio (mx, my) e meios lados (fx, fy). */
function gravado(o: Gravura, mx: number, my: number, fx: number, fy: number): Risco {
  const moldura = (px: number, py: number): number => {
    const dx = Math.abs(px - mx) - fx
    const dy = Math.abs(py - my) - fy
    return dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy)
  }
  // O ouro some onde a mão gastou.
  const ouro = (s: Float32Array, k: number, px: number, py: number): void => tingir(s, FILETE, k * (0.66 + 0.5 * ruido(px * 0.5 + fx, py * 0.5)))
  switch (o) {
    case 'medalhao': return (px, py, s, escala) => {
      const longe = Math.hypot(px - mx, (py - my) * 0.8)
      ouro(s, Math.max(0.8 * traco(moldura(px, py), 0.28, escala), traco(longe - 1.8, 0.36, escala), traco(Math.abs(px - mx) + Math.abs(py - my) * 0.7, 0.7, escala)), px, py)
    }
    case 'losango': return (px, py, s, escala) => {
      const d = (Math.abs(px - mx) * 1.35 + Math.abs(py - my) * 0.8 - 2.6) * 0.7
      ouro(s, Math.max(0.8 * traco(moldura(px, py), 0.28, escala), d < 0 ? 0.55 : 0, traco(d, 0.34, escala)), px, py)
      s[3] -= 0.12 * traco(d + 0.9, 0.3, escala)
    }
    case 'etiqueta': {
      // Papel colado, com o título em duas linhas de palavras: com um risco só, lia como tomada.
      const [lx, ly, y] = [fx * 0.88, fy * 0.27, my - fy * 0.4]
      const titulo = escrita({ x0: mx - lx + 0.6, y0: y - 0.7, x1: mx + lx - 0.6, linhas: 2, passo: 1.4, sem: Math.round(fx * 90 + fy * 7), m: 0.26, forca: 0.8, ultima: 0.66, cor: LETRA })
      return (px, py, s, escala) => {
        const d = Math.max(Math.abs(px - mx) - lx, Math.abs(py - y) - ly)
        tingir(s, FOLHAS, 0.94 * Math.max(0, Math.min(1, 0.5 - d * escala)))
        if (d < 0) titulo(px, py, s, escala)
      }
    }
    case 'cantoneiras': return (px, py, s, escala) => {
      const canto = fx + fy - Math.abs(px - mx) - Math.abs(py - my)
      ouro(s, Math.max(0, Math.min(1, 0.5 + (0.5 - canto) * escala)), px, py)
      s[3] -= 0.2 * traco(canto - 0.8, 0.3, escala)
    }
    case 'lisa': return (px, py, s, escala) => {
      const d = moldura(px, py)
      s[3] += 0.05 * traco(d + 0.5, 0.26, escala) - 0.11 * traco(d, 0.28, escala)
    }
  }
}

/** A meia largura da lombada (px). */
const LOMBADA = 1.45
const TOM_DA_LOMBADA = 0.74

/** A lombada: redonda, mais escura que a capa, com os dois filetes dourados de través e a sombra curta de cada um. */
function porLombada({ por, luz }: NoLugar, x: number, m: number, b: number, capa: Rgb, sem: number, o: OpcoesDaPeca = {}): void {
  por(caixa(x - m, -b, x + m, b, 0.7), capa, (px, py, s, escala) => {
    s[3] += naCapa(claridade(luz, inclinacaoDoRolo((px - x) / m) * 0.55, 0)) + pano(px, py, sem)
    const d = Math.abs(py) - b * 0.52
    s[3] -= 0.16 * traco(d, 0.95, escala)
    tingir(s, FILETE, 0.9 * traco(d, 0.5, escala))
  }, { contorno: 0.2, tom: TOM_DA_LOMBADA, semente: sem, ...o })
}

// ---------- fechado ----------

export interface Fechado extends Lugar {
  /** Meia largura (da lombada à boca) e meia altura (px); sem giro, a lombada fica à esquerda. */
  readonly a: number
  readonly b: number
  readonly capa: Rgb
  readonly sem: number
  readonly gravura: Gravura
  /** Quanto a capa entreabriu na queda (px): as folhas aparecem mais do lado da boca. */
  readonly entreabre?: number
  readonly fita?: boolean
}

/** A capa de trás aparece em volta das folhas: mais escura que isto, o fio dela lia como contorno preto. */
const TOM_DA_CAPA_DE_TRAS = 0.82
/** Quanto do miolo sobra à vista na boca e no pé (px): a linha creme é o que diz "livro". */
const FOLHAS_NA_BOCA = 1.9
const FOLHAS_NO_PE = 1.3

export function porFechado(c: ContextoDoCarimbo, cena: Cena, q: Fechado): void {
  const { a, b, capa, sem } = q
  const aqui = em(c, cena, q)
  const corpo = caixa(-a, -b, a, b, 0.8)
  cena.sombras.push(contato(levada(corpo, q), 0.3))
  if (q.fita === true) {
    const x = a * 0.2
    aqui.por(tira([[x, b - 2], [x + 0.2, b + 0.4], [x - 0.1, b + 1.6], [x - 0.6, b + 2.6], [x - 0.5, b + 3.5], [x + 0.2, b + 4.3]], 0.6), VERMELHO_DA_FITA, () => undefined, { bisel: 0.4, semente: sem + 6, projeta: { dist: 0.6, forca: 0.3, suave: 0.5 } })
  }
  aqui.por(corpo, capa, (px, py, s) => {
    s[3] += pano(px, py, sem)
  }, { tom: TOM_DA_CAPA_DE_TRAS, contorno: 0.16, semente: sem, projeta: NO_DE_BAIXO })
  const [x1, y1] = [a - 0.8, b - 0.75]
  aqui.por(caixa(-a + 1.2, -b + 0.8, x1, y1, 0.3), FOLHAS, (px, py, s, escala) => {
    // As folhas empilhadas correm ao longo das duas beiras; para dentro delas, já é a folha de rosto.
    const [doLado, doPe] = [x1 - px, y1 - py]
    const fundo = Math.min(doLado, doPe)
    const linhas = fundo < 1.3 ? 0.09 * Math.sin(fundo * 8.4) * (escala < 1.5 ? 0.4 : 1) - 0.04 : 0.04
    s[3] = Math.min(LUZ_DA_PAGINA, s[3] + linhas + ruido((doLado < doPe ? py : px) * 0.5 + sem, 3) * 0.1)
  }, { contorno: 0.12, tom: 1.05, semente: sem + 1 })
  const abre = q.entreabre ?? 0
  const [bocaX, peY] = [a - FOLHAS_NA_BOCA - abre, b - FOLHAS_NO_PE]
  const sulco = -a + 2 * LOMBADA
  const [mx, my] = [(sulco + 0.9 + bocaX) / 2, (peY - b) / 2]
  const gravura = gravado(q.gravura, mx, my, (bocaX - sulco - 0.9) / 2 - 1, (peY + b) / 2 - 1.1)
  aqui.por(caixa(-a, -b, bocaX, peY, 0.8), capa, (px, py, s, escala) => {
    const beira = Math.min(bocaX - px, py + b, peY - py)
    s[3] += pano(px, py, sem) + gasto(beira, px, py, sem) + naCapa(claridade(aqui.luz, abre * 0.08, 0))
    // O vinco por onde a capa dobra, junto da lombada.
    s[3] += 0.08 * traco(px - sulco - 1.35, 0.4, escala) - 0.26 * traco(px - sulco - 0.5, 0.45, escala)
    gravura(px, py, s, escala)
  }, { bisel: 0.55, contorno: 0.16, semente: sem + 2, projeta: { dist: 0.8 + abre * 0.45, forca: 0.38, suave: 0.5 + abre * 0.14 } })
  porLombada(aqui, -a + LOMBADA, LOMBADA, b - 0.15, capa, sem + 3)
}

// ---------- a página ----------

export type Pagina = 'texto' | 'capitulo' | 'gravura' | 'verso'

/** O que a página traz, entre as margens x0 e x1; `h` é a meia altura dela. */
function naPagina(o: Pagina, x0: number, x1: number, h: number, sem: number): readonly Risco[] {
  const passo = 1.95
  const alto = -h + 2.1
  const linhas = Math.floor((2 * h - 3.6) / passo)
  const texto = (y0: number, quantas: number, ultima: number): Risco => escrita({ x0, y0, x1, linhas: quantas, passo, sem, ultima, m: 0.38, forca: 0.74, cor: LETRA })
  switch (o) {
    case 'texto': return [texto(alto, linhas, 0.62)]
    case 'capitulo': {
      const meio = (x0 + x1) / 2
      const [cx, cy] = [x0 + 1.1, alto + 2 * passo + 0.7]
      return [
        escrita({ x0: meio - 2.2, y0: alto, x1: meio + 2.2, linhas: 1, passo, sem: sem + 1, ultima: 1, m: 0.5, cor: LETRA }),
        texto(alto + 2 * passo, linhas - 2, 0.5),
        (px, py, s, escala) => {
          const d = Math.max(Math.abs(px - cx), Math.abs(py - cy))
          tingir(s, PAGINA, traco(d, 1.7, escala))
          tingir(s, CAPITULAR, 0.85 * traco(d, 1.2, escala))
        },
      ]
    }
    case 'gravura': {
      // A estampa: a moldura, o sol e os morros em mancha (só no traço, eles viravam um M).
      const [y0, y1] = [alto - 0.4, h * 0.24]
      const [cx, w] = [(x0 + x1) / 2, (x1 - x0) / 2]
      return [
        (px, py, s, escala) => {
          if (px < x0 || px > x1 || py < y0 || py > y1) return
          const t = (px - cx) / w
          tingir(s, CAPITULAR, 0.7 * traco(Math.hypot(px - cx - w * 0.36, py - y0 - 2), 1.15, escala))
          const longe = y1 - (y1 - y0) * (0.3 + 0.22 * Math.sin(t * 3.4 + 0.6))
          const perto = y1 - (y1 - y0) * (0.2 - 0.16 * t + 0.05 * Math.sin(t * 7))
          tingir(s, LETRA, py > perto ? 0.72 : py > longe ? 0.36 : 0)
        },
        risco([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 0.3, LETRA, 0.75, true),
        texto(y1 + 2, Math.max(1, Math.floor((h - y1 - 2.4) / passo)), 0.6),
      ]
    }
    case 'verso': return [escrita({ x0, y0: alto, x1, linhas, passo, sem, ultima: 0.5, m: 0.5, forca: 0.15, cor: LETRA })]
  }
}

// ---------- aberto ----------

export interface Aberto extends Lugar {
  /** A meia largura (da dobra à beira da página) e a meia altura (px). */
  readonly w: number
  readonly h: number
  readonly capa: Rgb
  readonly sem: number
  readonly paginas: readonly [esquerda: Pagina, direita: Pagina]
  /** Quanto cada metade torceu na lombada (graus). */
  readonly torce?: number
  /** A folha que ficou no ar: de que lado, e até onde ela vai, em fração da página. */
  readonly noAr?: readonly [lado: -1 | 1, alcance: number]
  readonly fita?: boolean
}

/** A subida da página junto da dobra: quanto ela inclina e em quantos px a curva morre; depois ela desce de leve. */
const SUBIDA = 1.15
const FIM_DA_SUBIDA = 1.9
const DESCIDA = 0.028
/** Quanto a capa passa das folhas (px): menos que isto, ela lia como contorno. */
const ABA_DA_CAPA = 1.45

/** Meia folha do livro: a beira de cima e a de baixo afundam junto da dobra (a asa), e as duas quinas são gastas. */
function meiaAsa(lado: number, w: number, h: number, afunda: number): Forma {
  const cima: readonly Ponto[] = [[0, -h + afunda], [0.9, -h + afunda * 0.42], [2.2, -h + afunda * 0.1], [w - 0.7, -h], [w - 0.15, -h + 0.25], [w, -h + 0.8]]
  return poligono([...cima, ...[...cima].reverse().map(([x, y]): Ponto => [x, -y])].map(([x, y]): Ponto => [lado * x, y]))
}

export function porAberto(c: ContextoDoCarimbo, cena: Cena, q: Aberto): void {
  const { w, h, capa, sem } = q
  const torce = (q.torce ?? 0) * GRAU
  const metades = ([-1, 1] as const).map((lado) => {
    const lugar: Lugar = { x: q.x, y: q.y, ang: q.ang + lado * torce }
    return { lado, lugar, aqui: em(c, cena, lugar) }
  })
  for (const { lado, lugar, aqui } of metades) {
    const daCapa = meiaAsa(lado, w + ABA_DA_CAPA, h + ABA_DA_CAPA, 0)
    cena.sombras.push(contato(levada(daCapa, lugar), 0.3))
    aqui.por(daCapa, capa, (px, py, s) => {
      s[3] += pano(px, py, sem) + gasto(Math.min(w - Math.abs(px), h - Math.abs(py)) + ABA_DA_CAPA, px, py, sem)
    }, { bisel: 0.45, contorno: 0.16, tom: 0.94, semente: sem, projeta: NO_DE_BAIXO })
  }
  // A lombada por baixo das páginas: aparece na fresta que a queda abriu.
  em(c, cena, q).por(caixa(-1.2, -h - ABA_DA_CAPA + 0.2, 1.2, h + ABA_DA_CAPA - 0.2, 0.5), capa, () => undefined, { tom: 0.6, contorno: 0.2, semente: sem + 1 })
  for (const { lado, aqui } of metades) {
    aqui.por(meiaAsa(lado, w + 0.5, h - 0.1, 0.5), FOLHAS, (px, _py, s, escala) => {
      s[3] += 0.09 * Math.sin(Math.abs(px) * 8.4) * (escala < 1.5 ? 0.4 : 1) - 0.04
    }, { contorno: 0.18, semente: sem + 2, projeta: { dist: 0.7, forca: 0.3, suave: 0.5 } })
    const [x0, x1] = lado < 0 ? [-w + 1.6, -2.2] : [2.4, w - 1.6]
    const riscos = naPagina(q.paginas[lado < 0 ? 0 : 1], x0, x1, h, sem + lado * 3)
    aqui.por(meiaAsa(lado, w, h, 0.9), PAGINA, (px, py, s, escala) => {
      const longe = Math.abs(px)
      const sobe = SUBIDA * Math.exp(-longe / FIM_DA_SUBIDA) - DESCIDA * longe
      s[3] = Math.min(LUZ_DA_PAGINA, s[3] + ruido(px * 0.16 + sem, py * 0.16) * 0.07 + ruido(px * 0.8, py * 0.8 + sem) * 0.03 + claridade(aqui.luz, lado * sobe, 0))
      const borda = Math.min(w - longe, h - Math.abs(py))
      if (borda < 1.8) tingir(s, FOLHAS, 0.55 * (1 - (borda < 0 ? 0 : borda) / 1.8))
      for (const r of riscos) r(px, py, s, escala)
      // O vale esquenta antes de escurecer: só escurecer o creme dava cinza.
      tingir(s, FOLHAS, 0.8 * Math.exp(-longe / 2.2))
      s[3] -= 0.46 * Math.exp(-longe * longe * 0.9) + 0.14 * Math.exp(-longe / 2.6)
    }, { contorno: 0.14, semente: sem + 3, projeta: { dist: 0.5, forca: 0.26, suave: 0.4 } })
  }
  if (q.fita === true) {
    em(c, cena, q).por(tira([[0.2, -h + 1.4], [0.7, -h * 0.3], [1.7, h * 0.3], [2.1, h * 0.8], [1.6, h + 1.6], [2.6, h + 3.2]], 0.6), VERMELHO_DA_FITA, () => undefined, { bisel: 0.45, contorno: 0.2, semente: sem + 4, projeta: { dist: 0.7, forca: 0.32, suave: 0.5 } })
  }
  if (q.noAr !== undefined) porFolhaNoAr(metades[q.noAr[0] < 0 ? 0 : 1].aqui, q.noAr[0], w * q.noAr[1], h, sem)
}

/** A folha que ficou no ar: sai da dobra, sobe, vira na ponta, e joga a sombra dela na página. */
function porFolhaNoAr({ por, luz }: NoLugar, lado: -1 | 1, ate: number, h: number, sem: number): void {
  const pontos: readonly Ponto[] = [[0.3, -h + 1], [ate * 0.4, -h - 0.2], [ate * 0.82, -h - 0.5], [ate, -h + 0.5], [ate * 0.95, -h * 0.2], [ate * 1.03, h - 0.5], [ate * 0.72, h + 0.6], [ate * 0.36, h + 0.1], [0.3, h - 1]]
  const texto = escrita({ x0: lado < 0 ? -ate + 1.3 : 2, y0: -h + 2.2, x1: lado < 0 ? -2 : ate - 1.3, linhas: Math.floor((2 * h - 3.6) / 1.95), passo: 1.95, sem: sem + 9, m: 0.34, forca: 0.5, cor: LETRA })
  por(poligono(pontos.map(([x, y]): Ponto => [lado * x, y])), PAGINA, (px, py, s, escala) => {
    const t = Math.abs(px) / ate
    s[3] = Math.min(LUZ_DA_PAGINA, s[3] - 0.03 + Math.max(-0.3, claridade(luz, lado * (1.15 - 2.1 * t), 0)) + ruido(px * 0.3 + sem, py * 0.3) * 0.05)
    if (s[3] < 0) tingir(s, FOLHAS, -2 * s[3])
    texto(px, py, s, escala)
  }, { contorno: 0.14, semente: sem + 5, projeta: { dist: 2.1, forca: 0.38, suave: 1.3 } })
}

// ---------- de bruços ----------

export interface DeBrucos extends Lugar {
  /** A meia largura (da lombada à boca, já inclinada) e a meia altura (px). */
  readonly w: number
  readonly h: number
  readonly capa: Rgb
  readonly sem: number
  readonly gravura: Gravura
  readonly torce?: number
}

/** O caimento das abas da capa: a barraca que o livro aberto faz quando cai de cara no chão. */
const CAIMENTO = 0.36
const MEIA_LOMBADA_DE_BRUCOS = 1.75

export function porDeBrucos(c: ContextoDoCarimbo, cena: Cena, q: DeBrucos): void {
  const { w, h, capa, sem } = q
  const torce = (q.torce ?? 0) * GRAU
  for (const lado of [-1, 1] as const) {
    const lugar: Lugar = { x: q.x, y: q.y, ang: q.ang + lado * torce }
    const aqui = em(c, cena, lugar)
    porPaginasTortas(c, cena, lugar, lado, w, h, sem)
    const aba = meiaAsa(lado, w, h, 0)
    cena.sombras.push(contato(levada(aba, lugar), 0.32))
    const sulco = MEIA_LOMBADA_DE_BRUCOS + 0.6
    const gravura = gravado(lado > 0 ? q.gravura : 'lisa', (lado * (sulco + 0.6 + w)) / 2, 0, (w - sulco - 0.6) / 2 - 1.1, h - 1.3)
    aqui.por(aba, capa, (px, py, s, escala) => {
      const longe = Math.abs(px)
      s[3] += naCapa(claridade(aqui.luz, -lado * CAIMENTO, 0)) + pano(px, py, sem + lado) + gasto(Math.min(w - longe, h - Math.abs(py)), px, py, sem)
      s[3] += 0.07 * traco(longe - sulco - 0.8, 0.4, escala) - 0.24 * traco(longe - sulco, 0.45, escala)
      gravura(px, py, s, escala)
    }, { bisel: 0.5, contorno: 0.18, semente: sem + 1 + lado, projeta: NO_DE_BAIXO })
  }
  porLombada(em(c, cena, q), 0, MEIA_LOMBADA_DE_BRUCOS, h + 0.2, capa, sem + 3, { tom: 0.82, projeta: { dist: 0.8, forca: 0.3, suave: 0.6 } })
}

/** As páginas de cada metade, da de baixo para a de cima: quanto giraram embaixo da capa (graus) e quanto saíram dela (px). */
const PAGINAS_TORTAS: readonly (readonly [giro: number, sai: number])[] = [[9, 0.6], [-5, 1], [2, 1.5]]

/**
 * As páginas presas embaixo do livro, cada uma torcida para um lado: o que escapa da capa são quinas retas e cunhas de
 * creme, em camadas. Pontas dobradas soltas, no lugar delas, liam como espinho.
 */
function porPaginasTortas(c: ContextoDoCarimbo, cena: Cena, q: Lugar, lado: -1 | 1, w: number, h: number, sem: number): void {
  const vira = hash(1, sem + lado, 581) < 0.5 ? -1 : 1
  PAGINAS_TORTAS.forEach(([giro, sai], k) => {
    const solto = 0.7 + 0.7 * hash(k, sem + lado, 582)
    const aqui = em(c, cena, { ...q, ang: q.ang + vira * giro * solto * GRAU })
    const [x0, x1] = [lado * 0.8, lado * (w + sai * solto)]
    const forma = caixa(Math.min(x0, x1), -h + 0.5 - sai * 0.4, Math.max(x0, x1), h - 0.4 + sai, 0.25)
    aqui.por(forma, k === 2 ? PAGINA : FOLHAS, (px, py, s) => {
      s[3] = Math.min(LUZ_DA_PAGINA, s[3] + (k - 2) * 0.035 + ruido(px * 0.6 + sem, py * 0.6 + k) * 0.12 + claridade(aqui.luz, -lado * 0.12, 0))
    }, { contorno: 0.2, semente: sem + 7 + k, projeta: { dist: 0.7, forca: 0.3, suave: 0.45 } })
  })
}
