/**
 * As VERSÕES do baú tombado (22/12/2026, item 16, família Tesouro): a 1ª, derramando moedas, é o desenho de
 * `../bauTombado.ts`. É sempre o mesmo baú, montado em pé e derrubado de outro jeito.
 *
 * - `vazio`: saqueado. A boca fica de frente para a luz, para se ver que não há nada dentro, e a tampa aberta no chão tem
 *   uma ripa quebrada: o piso aparece pelo rombo, e o pedaço está ao lado.
 * - `noOuro`: afundado de quina no monte de ouro. Só a tampa e a frente aparecem, e as moedas sobem por ele.
 * - `naAreia`: o mesmo, na areia que o vento trouxe; a duna passa por cima do canto dele e deixa um véu na tampa.
 * - `noCanto`: o monte encostado em duas paredes (os lados de cima e da esquerda são retos), com o baú aberto lá em cima,
 *   inclinado, e o ouro descendo dele.
 *
 * A 25% de zoom, as quatro se separam pela cor que cerca o baú: nada, o ouro inteiro, a areia, e o ouro num triângulo.
 */
import { hash, type Rgb } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import { elipse, elipseGirada, poligono, uniao, type Forma, type Ponto } from '../formas'
import { ruido, type Cena, type MaterialDaPeca } from '../motor'
import { mancha } from '../apoioDosCaixotes'
import { claridade, liso, luzNaCoisa, noTamanho } from '../apoioDosLivrosEPapeis'
import { ESCURO_DO_GASTO, porTabuaInclinada, pranchaPartida, type Bloco } from '../apoioDosMoveisGastos'
import { altoDaBeira, altoDaDuna, conter, naImagem, noPouso, PISO_DO_TESOURO, porMoedaChata, porMonteDeMoedas, pousar, sortearMoeda, type Pouso } from '../apoioDoTesouro'
import { ALTURA_DO_CAIDO, CAIXA, caixaDoBau, contornoCaido, doDerrame, FUNDA, LARGA, OLHO_DO_BAU, PEGADA_DO_BAU_TOMBADO, porCaidos, porEscuroDaBoca, porTesteiras, sombraDoBau, tampaDoBau } from '../bauTombado'
import type { VersoesDesenhadas } from '.'

// ---------- vazio ----------

/** De costas, com a boca para baixo e para a esquerda: a luz entra nela. */
const SAQUEADO: Pouso = { tomba: 1.02, rola: 0.1, vira: -2.12, x: 27.2, y: -10.8, z: 12.6 }
const ABERTA_NO_CHAO = 1.95
/** A ripa que quebrou e o que sobrou dela de cada lado, em fração do comprimento. */
const RIPA_QUEBRADA = 2
const TOCOS = [0.24, 0.16] as const

/** O que sobrou da ripa: um toco de cada lado, com a quebra em lascas claras. */
function porTocos(c: ContextoDoMovel, cena: Cena, ripa: Bloco): void {
  const [a, b] = [Math.hypot(...ripa.u), Math.hypot(...ripa.v)]
  TOCOS.forEach((quanto, i) => {
    const vira = i === 0 ? 1 : -1
    const contra = (p: Bloco['u']): Bloco['u'] => [p[0] * vira, p[1] * vira, p[2] * vira]
    const toco: Bloco = { ...ripa, u: contra(ripa.u), v: contra(ripa.v), sem: ripa.sem + i, semSombra: true }
    porTabuaInclinada(c, cena, toco, pranchaPartida({ x0: -a, x1: -a + 2 * a * quanto, y0: -b, y1: b, tom: 1, sem: 131 + i * 7 }, 3.4, 0.8), OLHO_DO_BAU)
  })
}

/** Um pedaço de tábua no chão, com a ponta quebrada. */
function porPedacoNoChao(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, ang: number, meio: number, mat: MaterialDaPeca, sem: number): void {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const b: Bloco = { c: [x, y, 1.1], u: [co * meio, si * meio, 0], v: [-si * 2.6, co * 2.6, 0], w: [0, 0, 1], mat, sem, tom: 1.02 }
  porTabuaInclinada(c, cena, b, pranchaPartida({ x0: -meio, x1: meio, y0: -2.6, y1: 2.6, tom: 1, sem }, 5, 1), OLHO_DO_BAU)
}

function montarVazio(c: ContextoDoMovel, cena: Cena): void {
  const em = doDerrame(SAQUEADO)
  const { dentro, frente } = caixaDoBau(c, cena, 1.02)
  const tampa = tampaDoBau(c, cena, ABERTA_NO_CHAO, 1.2, true)
  sombraDoBau(cena, contornoCaido(SAQUEADO, [-LARGA, -FUNDA, 0], [LARGA, FUNDA, CAIXA]), ALTURA_DO_CAIDO)
  sombraDoBau(cena, poligono([em(20, -LARGA), em(46, -LARGA), em(46, LARGA), em(20, LARGA)]), 7)
  porPedacoNoChao(c, cena, em(59, -13), 0.5, 9.5, c.m.madeira, 151)
  porMoedaChata(c, cena, sortearMoeda(...em(58, 11), 3, 1709), 760)
  porMoedaChata(c, cena, sortearMoeda(...em(66, 2), 5, 1709), 764)
  const inteiras = tampa.ripas.filter((_, i) => i !== RIPA_QUEBRADA)
  porCaidos(c, cena, inteiras, SAQUEADO)
  porTocos(c, cena, pousar([tampa.ripas[RIPA_QUEBRADA]], SAQUEADO)[0])
  porCaidos(c, cena, tampa.moldura, SAQUEADO)
  porCaidos(c, cena, dentro, SAQUEADO)
  porEscuroDaBoca(c, cena, SAQUEADO, 15, 0.86)
  porCaidos(c, cena, frente, SAQUEADO)
}

// ---------- meio enterrado ----------

/** Encostado para trás e afundado do lado direito: aparecem a tampa e a frente. */
const AFUNDADO: Pouso = { tomba: 0.5, rola: 0.24, vira: -0.36, x: -7, y: -7, z: 10 }

/** O baú fechado, da caixa para a tampa. */
function porFechado(c: ContextoDoMovel, cena: Cena, p: Pouso): void {
  const { dentro, frente } = caixaDoBau(c, cena, 0.74, 1.2)
  const tampa = tampaDoBau(c, cena, 0, 1.02, false)
  porCaidos(c, cena, [...dentro, ...frente], p)
  porTesteiras(c, cena, tampa, p)
  porCaidos(c, cena, tampa.ripas, p)
  porCaidos(c, cena, tampa.cintas, p)
}

/** O monte em volta, em fração dos meios lados da pegada. */
const MONTE: readonly Ponto[] = [[-0.86, -0.3], [-0.72, -0.72], [-0.36, -0.88], [0.06, -0.84], [0.42, -0.74], [0.74, -0.5], [0.9, -0.08], [0.86, 0.36], [0.6, 0.72], [0.2, 0.88], [-0.24, 0.84], [-0.62, 0.66], [-0.88, 0.22]]
/** O que passa por cima dele: come o canto de baixo e o lado direito, numa beira irregular. */
const POR_CIMA: readonly Ponto[] = [[-0.8, 0.16], [-0.6, 0.3], [-0.42, 0.2], [-0.24, 0.34], [-0.06, 0.2], [0.1, 0.24], [0.16, 0.04], [0.28, -0.04], [0.26, -0.26], [0.4, -0.4], [0.56, -0.62], [0.78, -0.42], [0.9, -0.06], [0.84, 0.36], [0.58, 0.72], [0.2, 0.86], [-0.24, 0.82], [-0.6, 0.62]]

const naPegada = (pontos: readonly Ponto[]): Forma => mancha(pontos.map(([x, y]): Ponto => [(x * 0.96 * PEGADA_DO_BAU_TOMBADO[0]) / 2, (y * 0.95 * PEGADA_DO_BAU_TOMBADO[1]) / 2]))

function montarNoOuro(c: ContextoDoMovel, cena: Cena): void {
  const [monte, porCima] = [naPegada(MONTE), naPegada(POR_CIMA)]
  const alto = altoDaBeira(monte, 26)
  const bau = contornoCaido(AFUNDADO, [-LARGA, -FUNDA, 0], [LARGA, FUNDA, CAIXA])
  porMonteDeMoedas(c, cena, { beira: monte, alto, passo: 4.7, semente: 1801, escorre: 3.4, cabe: (x, y) => bau.d(x, y) > -5 && porCima.d(x, y) > -4 })
  sombraDoBau(cena, bau, ALTURA_DO_CAIDO * 0.6)
  porFechado(c, cena, AFUNDADO)
  porMonteDeMoedas(c, cena, { beira: porCima, alto: (x, y) => Math.max(alto(x, y), 0.4), passo: 4.4, semente: 1823, semSombra: true })
  // Umas poucas subiram na tampa.
  const leva = noPouso(AFUNDADO)
  const [a, b] = [naImagem(leva([-5, 2, CAIXA + 8]), OLHO_DO_BAU), naImagem(leva([13, -4, CAIXA + 8]), OLHO_DO_BAU)]
  ;[a, b].forEach(([x, y], i) => porMoedaChata(c, cena, sortearMoeda(x, y, i, 1847), 780 + i * 2, false))
}

// ---------- na areia ----------

/** A areia do ladrilho Areia com ondinhas: solta em cima dele, a duna some na beira. */
const AREIA: MaterialDaPeca = liso([0xd2, 0xc0, 0x91])
/** Quanto a luz pesa na encosta da areia, e a altura (px) em que ela sobe. */
const RAMPA_DA_AREIA = 24
const ALTO_DA_AREIA = 9

/** Areia: a encosta que pega luz de um lado e perde do outro, as ondas do vento e o grão. */
function porAreia(c: ContextoDoMovel, cena: Cena, forma: Forma, o: { readonly suave: number; readonly alfa: number; readonly sem: number; readonly onda: number }): void {
  const luz = luzNaCoisa(c.giro, 0)
  const alto = altoDaDuna(forma, RAMPA_DA_AREIA)
  const altura = (x: number, y: number): number => ALTO_DA_AREIA * alto(x, y) + o.onda * Math.sin(x * 0.34 + y * 0.72 + 5 * ruido(x * 0.035 + o.sem, y * 0.05))
  cena.partes.push(
    c.peca(forma, AREIA, {
      bisel: 0,
      contorno: 0,
      suave: o.suave,
      alfa: o.alfa,
      semente: o.sem,
      textura: (_u, _v, x, y, _p, s) => {
        const aqui = altura(x, y)
        s[3] += Math.max(-0.12, Math.min(0.08, 0.42 * claridade(luz, altura(x + 1.4, y) - aqui, altura(x, y + 1.4) - aqui))) + 0.07 * ruido(x * 1.3, y * 1.3) + 0.12 * ruido(x * 0.06 + 9, y * 0.06)
        conter(s, 232)
      },
    }),
  )
}

/** O véu que o vento deixou na tampa: pontas de areia nas frestas, do lado de onde ela vem. */
const VEU: readonly (readonly [number, number, number, number])[] = [[-13, -8, 5.4, 1.6], [2, -10, 7, 1.8], [-3, -3, 4.2, 1.3], [12, -7.5, 4.6, 1.7]]

function montarNaAreia(c: ContextoDoMovel, cena: Cena): void {
  const [monte, porCima] = [naPegada(MONTE), naPegada(POR_CIMA)]
  const bau = contornoCaido(AFUNDADO, [-LARGA, -FUNDA, 0], [LARGA, FUNDA, CAIXA])
  porAreia(c, cena, monte, { suave: 3.4, alfa: 0.96, sem: 3, onda: 0.3 })
  sombraDoBau(cena, bau, ALTURA_DO_CAIDO * 0.6)
  // A sombra do chão fica por baixo da areia: a dele no monte é pintada aqui.
  cena.partes.push(c.peca(bau, AREIA, { bisel: 0, contorno: 0, alfa: 0, projeta: { dist: 4.4, forca: 0.36, suave: 1.8 } }))
  porFechado(c, cena, AFUNDADO)
  const leva = noPouso(AFUNDADO)
  for (const [x, y, a, b] of VEU) {
    const [px, py] = naImagem(leva([x, y, CAIXA + 7.4]), OLHO_DO_BAU)
    porAreia(c, cena, elipseGirada(px, py, a, b, AFUNDADO.vira), { suave: 1.5, alfa: 0.62, sem: 11, onda: 0 })
  }
  porAreia(c, cena, porCima, { suave: 1.1, alfa: 1, sem: 8, onda: 0.24 })
}

// ---------- no canto ----------

/** Lá em cima do monte, de costas para o canto, encostado para trás e um nada rolado; a tampa ficou de pé, aberta. */
const NO_ALTO: Pouso = { tomba: 0.34, rola: 0.16, vira: -0.5, x: -4, y: 5.4, z: 12 }
const ABERTA_PARA_TRAS = 1.72
/** O monte: dois lados retos, um em cada parede, e a frente que desce para a sala. */
const DO_CANTO: readonly Ponto[] = [[0.93, -0.98], [0.9, -0.7], [0.72, -0.44], [0.68, -0.14], [0.52, 0.12], [0.4, 0.42], [0.12, 0.6], [-0.2, 0.68], [-0.44, 0.86], [-0.76, 0.93], [-0.985, 0.95]]

function beiraDoCanto(): Forma {
  const [w, h] = PEGADA_DO_BAU_TOMBADO
  const frente = DO_CANTO.map(([x, y], i): Ponto => [(x * w) / 2 + (hash(i, 1, 1901) - 0.5) * 2, (y * h) / 2 + (hash(i, 2, 1901) - 0.5) * 2])
  return poligono([[-w / 2 + 0.8, -h / 2 + 0.8], [DO_CANTO[0][0] * (w / 2), -h / 2 + 0.8], ...frente.slice(1, -1), [-w / 2 + 0.8, DO_CANTO[DO_CANTO.length - 1][1] * (h / 2)]])
}

function montarNoCanto(c: ContextoDoMovel, cena: Cena): void {
  const [w, h] = PEGADA_DO_BAU_TOMBADO
  const beira = beiraDoCanto()
  // O alto fica no canto: a distância até a frente do monte, sem contar as paredes.
  const alto = (x: number, y: number): number => {
    const t = Math.max(0, Math.min(1, 1.02 - ((x + w / 2) / (w * 0.98) + (y + h / 2) / (h * 1.02)) * 0.86))
    return t * (2 - t)
  }
  const bau = contornoCaido(NO_ALTO, [-LARGA, -FUNDA, 0], [LARGA, FUNDA, CAIXA])
  porMonteDeMoedas(c, cena, { beira, alto, passo: 4.5, semente: 1907, escorre: 8, cabe: (x, y) => bau.d(x, y) > -4 && x > -w / 2 + 3 && y > -h / 2 + 3 && x < w / 2 - 3 && y < h / 2 - 3 })
  cena.partes.push(c.peca(bau, c.m.madeira, { bisel: 0, contorno: 0, tabua: 0, alfa: 0, projeta: { dist: 4, forca: 0.42, suave: 1.6 } }))
  const { dentro, frente } = caixaDoBau(c, cena, 0.7, 1.16)
  const tampa = tampaDoBau(c, cena, ABERTA_PARA_TRAS, 0.92, true)
  porCaidos(c, cena, [...tampa.ripas, ...tampa.moldura], NO_ALTO)
  porCaidos(c, cena, dentro, NO_ALTO)
  // O ouro até a boca, com a beira de tábua à vista em volta dele.
  const leva = noPouso(NO_ALTO)
  const na = (x: number, y: number, z: number): Ponto => naImagem(leva([x, y, z]), OLHO_DO_BAU)
  const boca = poligono([na(-LARGA + 2.6, -FUNDA + 2.6, CAIXA), na(LARGA - 2.6, -FUNDA + 2.6, CAIXA), na(LARGA - 2.6, FUNDA - 2.6, CAIXA), na(-LARGA + 2.6, FUNDA - 2.6, CAIXA)])
  porMonteDeMoedas(c, cena, { beira: boca, alto: altoDaBeira(boca, 10), passo: 4.1, semente: 1931, semSombra: true, tom: 0.07 })
  porCaidos(c, cena, frente, NO_ALTO)
  // O que passou por cima da frente, na ponta que afundou, e desceu.
  const [sai, desce] = [na(LARGA * 0.52, FUNDA - 1, CAIXA + 1), na(LARGA * 0.62, FUNDA + 7, CAIXA * 0.4)]
  const fio = uniao(elipse(sai[0], sai[1], 6.4, 5), elipse(desce[0], desce[1], 7.4, 6.6))
  porMonteDeMoedas(c, cena, { beira: fio, alto: altoDaBeira(fio, 7), passo: 4, semente: 1949, semSombra: true, tom: 0.04 })
}

// ---------- as versões ----------

const noMolde = (montar: (c: ContextoDoMovel, cena: Cena) => void, escuro: Rgb = PISO_DO_TESOURO) => (c: ContextoDoMovel, cena: Cena): void => {
  cena.corDoPiso = escuro
  noTamanho(c, cena, PEGADA_DO_BAU_TOMBADO, (alvo) => montar(c, alvo))
}

export const versoesDoBauTombado: VersoesDesenhadas = {
  vazio: noMolde(montarVazio, ESCURO_DO_GASTO),
  noOuro: noMolde(montarNoOuro),
  naAreia: noMolde(montarNaAreia, ESCURO_DO_GASTO),
  noCanto: noMolde(montarNoCanto),
}
