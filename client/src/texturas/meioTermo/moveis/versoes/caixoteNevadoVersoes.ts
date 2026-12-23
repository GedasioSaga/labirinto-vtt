/**
 * As VERSÕES do caixote com neve (22/12/2026, item 16 do goal; refeitas em 23/12, depois do conselho): a 1ª, o caixote
 * fechado, é o desenho de `../caixoteNevado.ts`.
 *
 * - QUEBRADO: três tábuas da tampa partidas em farpas, com o fundo de tábuas à mostra, e o pedaço que se soltou
 *   atravessado por cima da moldura, com a ponta para fora do caixote. Sem neve lá dentro: no chão branco, a mancha
 *   clara no fundo lia como um furo que atravessava o caixote.
 * - BARRIL: o barril do catálogo com a neve em meia-lua dentro do tampo, de um lado só; o aro e a coroa fecham a volta
 *   inteira e as tábuas do tampo aparecem do outro.
 * - TRIO: dois caixotes e um barril encostados, cada um do tamanho de verdade dele, com a neve do mesmo lado do vento.
 *   A pegada é própria (`tamanho` da versão, 1,6 x 1,4 casas).
 */
import { hash, misturar, type Rgb } from '../../../ruido'
import { caixa, dentroDe, elipse, poligono, type Forma, type Ponto } from '../formas'
import type { Cena, MaterialDaPeca, Projecao } from '../motor'
import { materialDaPeca, QUARTO, type ContextoDoMovel } from '../contexto'
import { barrilDeCima, caixoteFechado, corpoDoCaixote, dentroDoCaixote, ferroAzulado, larguraDaMoldura, levada, madeiraCrua, mancha, moldura, porNoLugar, prego, raioDoFundo, type Barril, type Caixote, type Por } from '../apoioDosCaixotes'
import { caixoteInteiro, deitarNeve, ESCURO_DO_FRIO, neveNoCaixote, NO_CANTO } from '../caixoteNevado'
import type { VersoesDesenhadas } from '.'

const ARO = ferroAzulado(materialDaPeca('ferro'))

// ---------- o caixote quebrado ----------

/** A madeira de dentro, na quebra: clara, ainda sem o gasto do tempo. */
const CERNE: Rgb = [0xd2, 0xb0, 0x80]
/** A sombra que a tampa faz no fundo do caixote: curta, senão o rombo vira um buraco preto. */
const SOMBRA_NO_FUNDO: Projecao = { dist: 3.4, forca: 0.4, suave: 1.5 }
/** O tom do lado de dentro: o rombo é grande e a luz entra, então as tábuas do fundo se leem. */
const TOM_DE_DENTRO = 1.22
/** O caixote quebrado é um nada menor e fica para cima à esquerda, para a ponta do pedaço solto caber na pegada. */
const QUEBRADO = { lado: 0.945, x: -0.045, y: -0.045 }
/**
 * As tábuas da tampa, da esquerda para a direita: na partida, onde acaba o toco que ficou, em frações do meio vão. O
 * lado de baixo caiu inteiro: com farpa em cima e embaixo o rombo virava uma boca com dentes.
 */
const TABUAS_DA_TAMPA: readonly (number | null)[] = [null, null, -0.06, -0.52, -0.26]
const FARPAS = 5

/** O toco de uma tábua partida, entre x0 e x1: sai de `base`, em cima, e acaba em farpas perto de `ponta`, `sobra` px mais comprido. */
function toco(x0: number, x1: number, base: number, ponta: number, sobra: number, sem: number): Forma {
  // A quebra corre de través, com lascas de comprimento sorteado: em dente de serra ela virava desenho de explosão.
  const farpa = (_: unknown, i: number): Ponto => [x1 + ((x0 - x1) * i) / FARPAS, ponta + sobra + (i / FARPAS - 0.5) * 3.4 + (hash(i, sem, 961) - 0.5) * 5]
  return poligono([[x0, base], [x1, base], ...Array.from({ length: FARPAS + 1 }, farpa)])
}

/** A madeira da quebra, na cor da madeira que o mestre escolheu. */
const cerneDe = (mad: MaterialDaPeca): MaterialDaPeca => ({ ...mad, rgb: misturar(mad.rgb, CERNE, 0.7) })

function tabuaPartida(por: Por, x0: number, x1: number, base: number, ponta: number, mad: MaterialDaPeca, tom: number, sem: number): void {
  por(toco(x0, x1, base, ponta, 2.3, sem), cerneDe(mad), { eixo: QUARTO, tabua: 0, bisel: 0, contorno: 0.08, tom: 1.06, semente: sem, projeta: SOMBRA_NO_FUNDO })
  por(toco(x0, x1, base, ponta, 0, sem), mad, { eixo: QUARTO, tabua: 0, bisel: 0.8, contorno: 0.16, tom, semente: sem })
}

/** O pedaço que se soltou da tampa: uma ponta serrada, com o prego, e a outra em lasca clara. */
function pedacoSolto(por: Por, meia: number, comprida: number, mad: MaterialDaPeca, sem: number): void {
  const lasca = (sobra: number): Forma => poligono([[-meia, -comprida], [meia, -comprida + 0.6], [meia, comprida + sobra], [meia * 0.3, comprida + 2.6 + sobra], [-meia * 0.2, comprida + 0.4 + sobra], [-meia, comprida + 1.8 + sobra]])
  por(lasca(1.7), cerneDe(mad), { eixo: QUARTO, tabua: 0, bisel: 0, contorno: 0.1, tom: 1.06, semente: sem + 1, projeta: { dist: 2.4, forca: 0.42, suave: 1 } })
  por(lasca(0), mad, { eixo: QUARTO, tabua: 0, bisel: 0.9, contorno: 0.18, tom: 1.12, semente: sem })
  prego(por, 0, -comprida + 2)
}

function caixoteQuebrado(c: ContextoDoMovel, cena: Cena): void {
  const inteiro = caixoteInteiro(c)
  const q: Caixote = { ...inteiro, a: inteiro.a * QUEBRADO.lado, b: inteiro.b * QUEBRADO.lado, x: c.hw * QUEBRADO.x, y: c.hh * QUEBRADO.y }
  const por = corpoDoCaixote(c, cena, q)
  const [ia, ib] = [q.a - larguraDaMoldura(q) + 0.6, q.b - larguraDaMoldura(q) + 0.6]
  const larg = (2 * ia) / TABUAS_DA_TAMPA.length
  dentroDoCaixote(por, ia, ib, Math.min(q.a, q.b) * 0.1, q.mad, TOM_DE_DENTRO, q.sem + 10, 0)
  TABUAS_DA_TAMPA.forEach((quebra, i) => {
    const [x0, x1] = [-ia + i * larg + 0.35, -ia + (i + 1) * larg - 0.35]
    const tom = 0.84 + 0.12 * hash(i, 7, 962)
    if (quebra === null) {
      por(caixa(x0, -ib, x1, ib, 0.4), q.mad, { eixo: QUARTO, tabua: 0, bisel: 0.8, contorno: 0.18, tom, semente: q.sem + 40 + i, projeta: SOMBRA_NO_FUNDO })
      return
    }
    tabuaPartida(por, x0, x1, -ib, quebra * ib, q.mad, tom, q.sem + 50 + i)
  })
  moldura(por, q.a, q.b, larguraDaMoldura(q), q.mad, 1.05, q.sem + 30)
  neveNoCaixote(c, cena, q, NO_CANTO, 340)
  pedacoSolto(porNoLugar(c, cena, { x: q.x + ia * 0.86, y: q.y + ib * 0.78, ang: 1.02 }), larg * 0.43, Math.min(ia, ib) * 0.72, q.mad, q.sem + 70)
}

// ---------- o barril ----------

/** O raio do barril do catálogo, em casas, e a pegada para a qual ele foi medido. */
const RAIO_NA_PEGADA = 0.7 / 0.9
/** A meia-lua (frações do raio do fundo): encosta na coroa do lado do vento e acaba em barras antes do meio do tampo. */
const MEIA_LUA: readonly Ponto[] = [
  [-0.62, 0.92], [-1.1, 0.5], [-1.2, -0.2], [-0.9, -0.95], [-0.2, -1.2], [0.5, -1.1], [0.88, -0.66], [0.62, -0.6], [0.4, -0.66], [0.22, -0.46],
  [0.0, -0.46], [-0.12, -0.26], [-0.32, -0.22], [-0.38, 0.0], [-0.54, 0.1], [-0.5, 0.32], [-0.62, 0.44], [-0.54, 0.66],
]
/** A folga entre a neve e a coroa das aduelas (px do protótipo): por ela o tampo continua redondo. */
const FOLGA_DA_COROA = 0.5

function neveNoBarril(c: ContextoDoMovel, cena: Cena, { x, y, raio }: Barril, giro: number, sem: number, grossura?: number): void {
  const rf = raioDoFundo(raio)
  const placa = dentroDe(mancha(MEIA_LUA.map(([px, py]): Ponto => [px * rf, py * rf])), elipse(0, 0, rf - FOLGA_DA_COROA, rf - FOLGA_DA_COROA))
  deitarNeve(c, cena, levada(placa, { x, y, ang: giro }), sem, grossura)
}

// ---------- o trio ----------

/** A pegada de fábrica do trio, em casas: as medidas abaixo saem dela, e o trio esticado cresce com a pegada. */
const TRIO = { largura: 1.6, altura: 1.4 }
/** A altura das coisas do trio, em casas do mapa. */
const ALTURA_NO_TRIO = 0.39
/** A neve do caixote menor: o mesmo canto, com o outro lado comprido. */
const NO_CANTO_VIRADO: readonly Ponto[] = NO_CANTO.map(([x, y]): Ponto => [y, x]).reverse()

export const versoesDoCaixoteNevado: VersoesDesenhadas = {
  quebrado: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_FRIO
    caixoteQuebrado(c, cena)
  },
  barril: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_FRIO
    const barril: Barril = { x: 0, y: 0, ang: 0.6, raio: Math.min(c.hw, c.hh) * RAIO_NA_PEGADA, topo: c.g * 0.62, degrau: 0, mad: madeiraCrua(c.m.madeira), aro: ARO, tom: 1, sem: 300 }
    barrilDeCima(c, cena, barril)
    neveNoBarril(c, cena, barril, 0, 340)
  },
  trio: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_FRIO
    // Uma casa do mapa, em cada eixo: o caixote estica com a pegada, o barril continua redondo.
    const [ux, uy] = [c.w / TRIO.largura, c.h / TRIO.altura]
    const u = Math.min(ux, uy)
    const mad = madeiraCrua(c.m.madeira)
    const topo = u * ALTURA_NO_TRIO
    const grande: Caixote = { x: -0.4 * ux, y: -0.315 * uy, ang: -0.03, a: 0.37 * ux, b: 0.37 * uy, topo, degrau: 0, mad, tom: 0.96, sem: 300 }
    const pequeno: Caixote = { x: 0.06 * ux, y: 0.352 * uy, ang: -0.14, a: 0.308 * ux, b: 0.308 * uy, topo, degrau: 0, mad, tom: 1.05, sem: 400 }
    const barril: Barril = { x: 0.42 * ux, y: -0.33 * uy, ang: 0.6, raio: 0.345 * u, topo: topo * 1.24, degrau: 0, mad, aro: ARO, tom: 1, sem: 350 }
    caixoteFechado(c, cena, grande)
    barrilDeCima(c, cena, barril)
    caixoteFechado(c, cena, pequeno)
    neveNoCaixote(c, cena, grande, NO_CANTO, 340, 2.3)
    neveNoBarril(c, cena, barril, 0.3, 343, 2.2)
    neveNoCaixote(c, cena, pequeno, NO_CANTO_VIRADO, 346, 2.1)
  },
}
