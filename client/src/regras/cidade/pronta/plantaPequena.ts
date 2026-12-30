/**
 * A PLANTA DA CIDADE PEQUENA (P35), de 300 a 900 casas: a cena pronta do protótipo aprovado
 * (`docs/design/cidades/fonte/cenaPronta.js`), que com 300 casas sai igual a ela. Três desenhos de rua, porque a cidade de verdade
 * não é tabuleiro: em volta da praça, em cruz com travessas, e com as travessas inclinadas. Pura.
 */
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'
import { comprimento, entre, mistura, sorte, type Ponto } from '../contas'
import { MURALHA_PADRAO } from '../muralha'
import { VOLTA, ateABorda, corDoBairro, escolhasDoBairro, ladoDoTerreno, quantosBairros, type BairroDaPlanta, type PlantaDaCidade, type RuaDaPlanta, type Terreno } from './plano'

const CASAS_DO_PROTOTIPO = 300
const LADOS_DO_PROTOTIPO: readonly [number, number] = [200, 185]
/** Bem espaçadas, a mesma cidade pede um terreno maior. */
const MAIS_TERRENO = 1.3
/** Da borda do desenho à beira do bairro. */
const MARGEM_X = 20
const MARGEM_Y = 17.5
/** A beira do bairro, mais larga que o desenho sem margem, e quanto ela ondula: duas ondas, que em algumas sementes se somam. */
const LARGUEZA = 1.03
const ONDAS_DA_BEIRA: readonly [number, number] = [0.17, 0.13]
/** Da beira do bairro à muralha, e quanto ela treme. */
const FOLGA_DO_MURO = 5.2
const TREME_DO_MURO = 1.4
/** Quanto as travessas passam da beira do bairro, na altura. */
const MARGEM_DAS_TRAVESSAS = 0.5
const RUAS_GRANDES = 4
const MAIS_RUAS_GRANDES = 8
/** Onde passa a muralha de dentro, em parte do caminho do meio até a beira: antes do anel ou das travessas. */
const MURO_DE_DENTRO: readonly [redonda: number, emLinhas: number] = [0.34, 0.3]

type Tamanho = Pick<EscolhasDaCidade, 'juntas'>

/** Quanto o desenho cresce para as casas pedidas; com 300 juntas, nada. */
const escalaDoDesenho = (casas: number, { juntas }: Tamanho): number => Math.sqrt(casas / CASAS_DO_PROTOTIPO) * mistura(MAIS_TERRENO, 1, Math.sqrt(juntas))

/** Do meio da cidade à beira do bairro, sem as ondas, na largura e na altura. */
function meiosLados(casas: number, tamanho: Tamanho): readonly [number, number] {
  const escala = escalaDoDesenho(casas, tamanho)
  const [largura, altura] = LADOS_DO_PROTOTIPO.map((lado) => Math.round((lado * escala) / 5) * 5)
  return [largura / 2 - MARGEM_X, altura / 2 - MARGEM_Y]
}

/** O terreno com folga para as duas ondas somadas: o mesmo em toda semente, porque o cartão o diz antes de sortear uma. */
export function terrenoDaPequena(casas: number, tamanho: Tamanho): Terreno {
  const maisLonge = LARGUEZA * (1 + (ONDAS_DA_BEIRA[0] + ONDAS_DA_BEIRA[1]) / 2)
  const lado = (meio: number): number => ladoDoTerreno(meio * maisLonge + FOLGA_DO_MURO + TREME_DO_MURO / 2)
  const [rx, ry] = meiosLados(casas, tamanho)
  return [lado(rx), lado(ry)]
}

export function plantaPequena(casas: number, escolhas: EscolhasDaCidade, semente: number, jeito: 0 | 1 | 2, terreno: Terreno): PlantaDaCidade {
  const q = (k: number): number => sorte(semente, 2, k) - 0.5
  const escala = escalaDoDesenho(casas, escolhas)
  const [largura, altura] = terreno
  const [mx, my] = [largura / 2, altura / 2]
  const [rx, ry] = meiosLados(casas, escolhas)
  const [cx, cy] = [mx + q(0) * 10, my + q(1) * 10]
  const ondas = [q(2) * ONDAS_DA_BEIRA[0], q(3) * ONDAS_DA_BEIRA[1], q(4) * VOLTA, q(5) * VOLTA]
  /** Ponto na direção `a`, na beira do bairro, mais `folga` casas para fora. */
  const beira = (a: number, folga = 0): Ponto => {
    const r = 1 + ondas[0] * Math.sin(2 * a + ondas[2]) + ondas[1] * Math.sin(3 * a + ondas[3])
    const s = (Math.abs(Math.cos(a)) ** 2.5 + Math.abs(Math.sin(a)) ** 2.5) ** (-1 / 2.5)
    return [mx + Math.cos(a) * (rx * r * s * LARGUEZA + folga), my + Math.sin(a) * (ry * r * s * LARGUEZA + folga)]
  }
  /** Na direção `a`, na fração `f` do caminho do meio até a beira. */
  const rumo = (a: number, f: number): Ponto => {
    const [x, y] = beira(a)
    return [mistura(cx, x, f), mistura(cy, y, f)]
  }
  const ateOMapa = (a: number): Ponto => {
    const [x, y] = beira(a)
    return ateABorda([cx, cy], [x - cx, y - cy], terreno)
  }

  const giro = q(6) * 0.5
  const grandes = Math.min(MAIS_RUAS_GRANDES, escolhas.ruasGrandes ?? RUAS_GRANDES)
  // De um lado a outro do mapa, passando por baixo da praça.
  const ruas = Array.from({ length: grandes }, (_, k): RuaDaPlanta => {
    const a = giro + (k / grandes) * VOLTA + q(60 + k) * 0.3
    const fim = a + q(50 + k) * 0.12
    return { traco: [[cx, cy], rumo(a + q(40 + k) * 0.35, 0.55), rumo(fim, 1.04), ateOMapa(fim)], largura: k % 2 === 1 ? 3.5 : 4, chao: 'paralelepipedo' }
  })
  if (jeito === 0) {
    const anel = Array.from({ length: 14 }, (_, k) => rumo((k / 14) * VOLTA, 0.56 + q(70 + k) * 0.07))
    ruas.push({ traco: [...anel, anel[0]], largura: 3, chao: 'paralelepipedo' })
    for (let k = 0; k < grandes; k += 1) {
      const a = giro + ((k + 0.5) / grandes) * VOLTA + q(90 + k) * 0.3
      ruas.push({ traco: [rumo(a, 0.56), rumo(a + q(94 + k) * 0.2, 0.76), rumo(a, 0.94)], largura: 2.5, chao: 'cascalho' })
    }
  } else {
    const treme = 9 * escala
    const partes = [0.06, 0.35, 0.65, 0.94]
    const naLargura = (f: number): number => mistura(mx - rx, mx + rx, f)
    const naAltura = (f: number): number => mistura(my - ry - MARGEM_DAS_TRAVESSAS, my + ry + MARGEM_DAS_TRAVESSAS, f)
    const deitada = (f: number, k: number): Ponto[] => partes.map((t, i): Ponto => [naLargura(t), naAltura(f) + q(100 + k * 4 + i) * treme])
    const empe = (f: number, k: number): Ponto[] => partes.map((t, i): Ponto => [naLargura(f) + q(140 + k * 4 + i) * treme, naAltura(t)])
    const dentro = ([x, y]: Ponto): boolean => {
      const [bx, by] = beira(Math.atan2((y - my) * rx, (x - mx) * ry))
      return comprimento(x - mx, y - my) < comprimento(bx - mx, by - my) + 1
    }
    // Na torta as travessas correm inclinadas, e a cidade perde o ar de tabuleiro.
    const inclina = (linha: readonly Ponto[], f: number): Ponto[] => linha.map(([x, y]): Ponto => [x + (y - my) * f, y - (x - mx) * f])
    const travessas = jeito === 1 ? [deitada(0.27, 0), deitada(0.74, 1), empe(0.27, 2), empe(0.75, 3)] : [inclina(deitada(0.24, 0), 0.28), inclina(deitada(0.77, 1), 0.22), inclina(empe(0.23, 2), 0.2), inclina(empe(0.78, 3), 0.3)]
    for (const travessa of travessas) {
      const traco = travessa.filter(dentro)
      if (traco.length > 1) ruas.push({ traco, largura: 3, chao: 'cascalho' })
    }
  }

  const bairros = contornosDosBairros(quantosBairros(casas, escolhas.bairros), giro, beira, rumo).map((contorno, k): BairroDaPlanta => ({
    // A primeira cor da lista é o vinho, e a cidade do protótipo é de barro.
    contorno, semente: semente + k, paleta: corDoBairro(escolhas, k + 1), escolhas: escolhasDoBairro(escolhas, { aperto: escolhas.juntas * 0.9, tamanho: 0.4, praca: escolhas.praca && k === 0 }),
  }))

  const quinas = 13 + Math.floor(sorte(semente, 7) * 4)
  const muro = Array.from({ length: quinas }, (_, k) => beira((k / quinas) * VOLTA + q(200 + k) * 0.12, FOLGA_DO_MURO + q(220 + k) * TREME_DO_MURO))
  const deDentro = Array.from({ length: 10 }, (_, k) => rumo((k / 10) * VOLTA + q(240 + k) * 0.1, MURO_DE_DENTRO[jeito === 0 ? 0 : 1]))
  return { largura, altura, ruasGrandes: grandes, ruas, bairros, muralhas: [muro, deDentro].slice(0, escolhas.muralhas).map((p) => ({ traco: [...p, p[0]], medidas: MURALHA_PADRAO })) }
}

/** Um bairro só é a cidade inteira; dois ou mais, um no meio e os outros em volta dele. */
function contornosDosBairros(quantos: number, giro: number, beira: (a: number) => Ponto, rumo: (a: number, f: number) => Ponto): Ponto[][] {
  if (quantos === 1) return [Array.from({ length: 40 }, (_, k) => beira((k / 40) * VOLTA))]
  const doMeio = entre(Math.sqrt(1 / quantos), 0.35, 0.6)
  const setores = quantos - 1
  const pontos = Math.max(9, Math.round(48 / setores))
  const arco = (a0: number, a1: number, f: number): Ponto[] => Array.from({ length: pontos }, (_, k) => rumo(mistura(a0, a1, k / (pontos - 1)), f))
  return [
    Array.from({ length: 30 }, (_, k) => rumo((k / 30) * VOLTA, doMeio)),
    ...Array.from({ length: setores }, (_, k): Ponto[] => {
      const [a0, a1] = [giro + (k / setores) * VOLTA, giro + ((k + 1) / setores) * VOLTA]
      return [...arco(a0, a1, 1), ...arco(a1, a0, doMeio)]
    }),
  ]
}
