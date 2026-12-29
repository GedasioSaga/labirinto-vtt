/**
 * A PLANTA DA CIDADE PEQUENA (P35), de 300 a 900 casas: a cena pronta do protótipo aprovado
 * (`docs/design/cidades/fonte/cenaPronta.js`), que com 300 casas sai igual a ela. Três desenhos de rua, porque a cidade de verdade
 * não é tabuleiro: em volta da praça, em cruz com travessas, e com as travessas inclinadas. Pura.
 */
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'
import { comprimento, entre, mistura, sorte, type Ponto } from '../contas'
import { MURALHA_PADRAO } from '../muralha'
import { VOLTA, corDoBairro, escalaQueCabe, escolhasDoBairro, quantosBairros, type BairroDaPlanta, type PlantaDaCidade, type RuaDaPlanta } from './plano'

const CASAS_DO_PROTOTIPO = 300
const LADOS_DO_PROTOTIPO: readonly [number, number] = [200, 185]
/** Bem espaçadas, a mesma cidade pede um terreno maior. */
const MAIS_TERRENO = 1.3
/** Da borda do mapa à beira do bairro. */
const MARGEM_X = 20
const MARGEM_Y = 17.5
/** Da beira do bairro à muralha, e quanto ela treme. */
const FOLGA_DO_MURO = 5.2
const TREME_DO_MURO = 1.4
const RUAS_GRANDES = 4
const MAIS_RUAS_GRANDES = 8
/** Onde passa a muralha de dentro, em parte do caminho do meio até a beira: antes do anel ou das travessas. */
const MURO_DE_DENTRO: readonly [redonda: number, emLinhas: number] = [0.34, 0.3]

export function plantaPequena(casas: number, escolhas: EscolhasDaCidade, semente: number, jeito: 0 | 1 | 2): PlantaDaCidade {
  const q = (k: number): number => sorte(semente, 2, k) - 0.5
  const escala = Math.sqrt(casas / CASAS_DO_PROTOTIPO) * mistura(MAIS_TERRENO, 1, Math.sqrt(escolhas.juntas))
  const [largura, altura] = LADOS_DO_PROTOTIPO.map((lado) => Math.round((lado * escala) / 5) * 5)
  const [mx, my] = [largura / 2, altura / 2]
  const [cx, cy] = [mx + q(0) * 10, my + q(1) * 10]
  const ondas = [q(2) * 0.17, q(3) * 0.13, q(4) * VOLTA, q(5) * VOLTA]
  const doMeio = (a: number, folga: number): Ponto => {
    const r = 1 + ondas[0] * Math.sin(2 * a + ondas[2]) + ondas[1] * Math.sin(3 * a + ondas[3])
    const s = (Math.abs(Math.cos(a)) ** 2.5 + Math.abs(Math.sin(a)) ** 2.5) ** (-1 / 2.5)
    return [Math.cos(a) * ((mx - MARGEM_X) * r * s * 1.03 + folga), Math.sin(a) * ((my - MARGEM_Y) * r * s * 1.03 + folga)]
  }
  const encolhe = escalaQueCabe((a) => doMeio(a, FOLGA_DO_MURO + TREME_DO_MURO / 2), [mx, my])
  /** Ponto na direção `a`, na beira do bairro, mais `folga` casas para fora. */
  const beira = (a: number, folga = 0): Ponto => {
    const [x, y] = doMeio(a, folga)
    return [mx + x * encolhe, my + y * encolhe]
  }
  /** Na direção `a`, na fração `f` do caminho do meio até a beira. */
  const rumo = (a: number, f: number): Ponto => {
    const [x, y] = beira(a)
    return [mistura(cx, x, f), mistura(cy, y, f)]
  }
  const ateOMapa = (a: number): Ponto => {
    const [x, y] = beira(a)
    const [dx, dy] = [x - cx, y - cy]
    const t = Math.min(dx > 0 ? (largura - cx) / dx : -cx / dx, dy > 0 ? (altura - cy) / dy : -cy / dy)
    return [entre(cx + dx * t, 0, largura), entre(cy + dy * t, 0, altura)]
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
    const deitada = (f: number, k: number): Ponto[] => partes.map((t, i): Ponto => [mistura(MARGEM_X, largura - MARGEM_X, t), mistura(17, altura - 17, f) + q(100 + k * 4 + i) * treme])
    const empe = (f: number, k: number): Ponto[] => partes.map((t, i): Ponto => [mistura(MARGEM_X, largura - MARGEM_X, f) + q(140 + k * 4 + i) * treme, mistura(17, altura - 17, t)])
    const dentro = ([x, y]: Ponto): boolean => {
      const [bx, by] = beira(Math.atan2((y - my) * (mx - MARGEM_X), (x - mx) * (my - MARGEM_Y)))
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
  return { largura, altura, ruas, bairros, muralhas: [muro, deDentro].slice(0, escolhas.muralhas).map((p) => ({ traco: [...p, p[0]], medidas: MURALHA_PADRAO })) }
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
