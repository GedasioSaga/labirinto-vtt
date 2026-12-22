/**
 * As VERSÕES do caixote com neve (22/12/2026, item 16 do goal): a 1ª, o caixote fechado, é o desenho de
 * `../caixoteNevado.ts`.
 *
 * - QUEBRADO: duas tábuas da tampa partidas no meio, em farpas, com o escuro de dentro à mostra, a neve caída no fundo
 *   e o pedaço que se soltou atravessado em cima.
 * - BARRIL: o barril do catálogo com meia tampa debaixo da neve; do outro lado o aro aparece em meia-volta.
 * - TRIO: dois caixotes pequenos e um barril encostados, cada um com a placa dele.
 */
import { hash, misturar, type Rgb } from '../../../ruido'
import { caixa, dentroDe, elipse, poligono, type Forma, type Ponto } from '../formas'
import type { Cena, MaterialDaPeca, Projecao } from '../motor'
import { materialDaPeca, QUARTO, type ContextoDoMovel } from '../contexto'
import { barrilDeCima, caixoteFechado, corpoDoCaixote, dentroDoCaixote, ferroAzulado, larguraDaMoldura, levada, mancha, moldura, porNoLugar, prego, type Barril, type Caixote, type Por } from '../apoioDosCaixotes'
import { caixoteGasto, deitarNeve, DO_CANTO_A_METADE, ESCURO_DO_FRIO, NEVE_NA_SOMBRA, placaNoLugar, vaoDaTampa } from '../caixoteNevado'
import type { VersoesDesenhadas } from '.'

const ARO = ferroAzulado(materialDaPeca('ferro'))

// ---------- o caixote quebrado ----------

/** A madeira de dentro, na quebra: clara, ainda sem o gasto do tempo. */
const CERNE: Rgb = [0xc6, 0xa4, 0x74]
/** A sombra que a tampa faz no fundo do caixote. */
const SOMBRA_NO_FUNDO: Projecao = { dist: 3.4, forca: 0.5, suave: 1.5 }
/** As tábuas da tampa, da esquerda para a direita; a partida diz onde acaba o toco de cima e onde começa o de baixo (frações do meio vão). */
const TABUAS_DA_TAMPA: readonly (readonly [number, number] | null)[] = [null, null, [-0.42, 0.8], [-0.6, 0.52], null]
const FARPAS = 5

/** O toco de uma tábua partida, entre x0 e x1: sai de `base` e acaba em farpas perto de `ponta`, `sobra` px mais comprido. */
function toco(x0: number, x1: number, base: number, ponta: number, sobra: number, sem: number): Forma {
  const para = Math.sign(ponta - base)
  // A quebra corre de través, com lascas de comprimento sorteado: em dente de serra ela virava desenho de explosão.
  const farpa = (_: unknown, i: number): Ponto => [x1 + ((x0 - x1) * i) / FARPAS, ponta + para * (sobra + (i / FARPAS - 0.5) * 3.4 + (hash(i, sem, 961) - 0.5) * 5)]
  return poligono([[x0, base], [x1, base], ...Array.from({ length: FARPAS + 1 }, farpa)])
}

function tabuaPartida(por: Por, x0: number, x1: number, base: number, ponta: number, mad: MaterialDaPeca, tom: number, sem: number): void {
  const cerne: MaterialDaPeca = { ...mad, rgb: misturar(mad.rgb, CERNE, 0.5) }
  por(toco(x0, x1, base, ponta, 1.9, sem), cerne, { eixo: QUARTO, tabua: 0, bisel: 0, contorno: 0.08, semente: sem, projeta: SOMBRA_NO_FUNDO })
  por(toco(x0, x1, base, ponta, 0, sem), mad, { eixo: QUARTO, tabua: 0, bisel: 0.8, contorno: 0.16, tom, semente: sem })
}

/** A placa do quebrado: na beira de trás e no lado da luz, para o rombo ficar à vista. */
const NA_BEIRA: readonly Ponto[] = [
  [-1.03, -1.03], [-0.3, -1.05], [0.5, -1.04], [0.94, -1.05], [1.03, -0.92], [0.9, -0.78], [0.6, -0.84], [0.34, -0.7], [0.08, -0.78], [-0.16, -0.68], [-0.24, -0.42],
  [-0.46, -0.32], [-0.52, -0.06], [-0.44, 0.18], [-0.6, 0.38], [-0.84, 0.34], [-0.94, 0.52], [-1.04, 0.4], [-1.04, -0.4],
]

function caixoteQuebrado(c: ContextoDoMovel, cena: Cena): void {
  const q = caixoteGasto(c)
  const por = corpoDoCaixote(c, cena, q)
  const [ia, ib] = [q.a - larguraDaMoldura(q) + 0.6, q.b - larguraDaMoldura(q) + 0.6]
  const larg = (2 * ia) / TABUAS_DA_TAMPA.length
  dentroDoCaixote(por, ia, ib, Math.min(q.a, q.b) * 0.14, q.mad, 0.8, q.sem + 10, 0)
  // A neve que caiu lá dentro fica na sombra: sem alto claro.
  por(mancha([[-0.24, 0.42], [-0.02, 0.3], [0.2, 0.36], [0.4, 0.2], [0.66, 0.3], [0.66, 0.9], [-0.24, 0.9]].map(([x, y]): Ponto => [x * ia, y * ib])), NEVE_NA_SOMBRA, { bisel: 1.6, contorno: 0.06, tom: 0.96 })
  TABUAS_DA_TAMPA.forEach((quebra, i) => {
    const [x0, x1] = [-ia + i * larg + 0.35, -ia + (i + 1) * larg - 0.35]
    const tom = 0.84 + 0.12 * hash(i, 7, 962)
    if (quebra === null) {
      por(caixa(x0, -ib, x1, ib, 0.4), q.mad, { eixo: QUARTO, tabua: 0, bisel: 0.8, contorno: 0.18, tom, semente: q.sem + 40 + i, projeta: SOMBRA_NO_FUNDO })
      return
    }
    tabuaPartida(por, x0, x1, -ib, quebra[0] * ib, q.mad, tom, q.sem + 50 + i)
    tabuaPartida(por, x0, x1, ib, quebra[1] * ib, q.mad, tom, q.sem + 60 + i)
  })
  // O pedaço que se soltou, atravessado por cima do rombo, com um prego na ponta.
  const solto = porNoLugar(c, cena, { x: ia * 0.52, y: ib * 0.72, ang: 1.3 })
  const naTampa: Projecao = { dist: 1.7, forca: 0.42, suave: 0.9 }
  const comprida = Math.min(ia, ib) * 0.44
  solto(poligono([[-larg * 0.44, -comprida], [larg * 0.44, -comprida + 0.6], [larg * 0.44, comprida], [larg * 0.12, comprida + 2.6], [-larg * 0.1, comprida + 0.4], [-larg * 0.44, comprida + 1.8]]), q.mad, { eixo: QUARTO, tabua: 0, bisel: 0.9, contorno: 0.18, tom: 1.08, semente: q.sem + 70, projeta: naTampa })
  prego(solto, 0, -comprida + 2)
  moldura(por, q.a, q.b, larguraDaMoldura(q), q.mad, 1.05, q.sem + 30)
  deitarNeve(c, cena, placaNoLugar(NA_BEIRA, q), 340, undefined, vaoDaTampa(q))
}

// ---------- o barril ----------

/** O raio do barril do catálogo, em casas, e a pegada para a qual ele foi medido. */
const RAIO_NA_PEGADA = 0.7 / 0.9
/** A neve no barril: a metade da luz, com a beira em barras (frações do raio). */
const NO_BARRIL: readonly Ponto[] = [
  [-0.8, -0.7], [-0.2, -1.05], [0.4, -1.0], [0.84, -0.66], [0.74, -0.42], [0.54, -0.4], [0.44, -0.24], [0.46, -0.02], [0.3, 0.1], [0.1, 0.06], [-0.02, 0.2], [0.0, 0.42],
  [-0.16, 0.54], [-0.36, 0.48], [-0.46, 0.64], [-0.48, 0.86], [-0.8, 0.8], [-1.05, 0.2],
]

function neveNoBarril(c: ContextoDoMovel, cena: Cena, x: number, y: number, R: number, giro: number, sem: number, grossura?: number): void {
  const placa = dentroDe(mancha(NO_BARRIL.map(([px, py]): Ponto => [px * R, py * R])), elipse(0, 0, R * 0.98, R * 0.98))
  deitarNeve(c, cena, levada(placa, { x, y, ang: giro }), sem, grossura, elipse(x, y, R * 0.68, R * 0.68))
}

export const versoesDoCaixoteNevado: VersoesDesenhadas = {
  quebrado: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_FRIO
    caixoteQuebrado(c, cena)
  },
  barril: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_FRIO
    const R = Math.min(c.hw, c.hh) * RAIO_NA_PEGADA
    barrilDeCima(c, cena, { x: 0, y: 0, ang: 0.6, raio: R, topo: c.g * 0.62, degrau: 0, mad: c.m.madeira, aro: ARO, tom: 1, sem: 300 })
    neveNoBarril(c, cena, 0, 0, R, 0, 340)
  },
  trio: (c, cena) => {
    cena.corDoPiso = ESCURO_DO_FRIO
    const m = Math.min(c.hw, c.hh)
    const grande: Caixote = { x: -m * 0.44, y: -m * 0.42, ang: 0.04, a: m * 0.52, b: m * 0.52, topo: c.g * 0.42, degrau: 0, mad: c.m.madeira, tom: 0.9, sem: 300 }
    const pequeno: Caixote = { x: m * 0.02, y: m * 0.47, ang: 0.3, a: m * 0.42, b: m * 0.42, topo: c.g * 0.44, degrau: c.g * 0.06, mad: c.m.madeira, tom: 1.08, sem: 400 }
    const barril: Barril = { x: m * 0.52, y: -m * 0.4, ang: 0.6, raio: m * 0.45, topo: c.g * 0.5, degrau: 0, mad: c.m.madeira, aro: ARO, tom: 1, sem: 350 }
    caixoteFechado(c, cena, grande)
    barrilDeCima(c, cena, barril)
    caixoteFechado(c, cena, pequeno)
    deitarNeve(c, cena, placaNoLugar(DO_CANTO_A_METADE, grande), 340, 1.9, vaoDaTampa(grande))
    neveNoBarril(c, cena, barril.x, barril.y, barril.raio, 0.5, 343, 1.8)
    deitarNeve(c, cena, placaNoLugar(NA_BEIRA, pequeno), 346, 1.7, vaoDaTampa(pequeno))
  },
}
