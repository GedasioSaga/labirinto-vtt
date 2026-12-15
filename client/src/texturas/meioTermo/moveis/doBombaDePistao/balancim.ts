/**
 * O BALANCIM DA BOMBA DE PISTÃO (14/12/2026), a parte que mexe: a viga de ferro com a barriga funda no meio, a cruzeta
 * e as duas hastes dos pistões na ponta esquerda, a biela que desce até o pino do volante na ponta direita, os dois
 * mancais do eixo e o copo de óleo em cima do mancal da frente. Os mancais e o copo vão junto porque ficam na frente
 * da viga na 3/4: na camada de baixo, a viga que balança os cobriria.
 */
import type { Rgb } from '../../../ruido'
import { naTela, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import { clarear, degrau, puxar } from '../doTubulao/chapa'
import type { Ponto3 } from '../doCorpoEmPe/corpo'
import { barraNoAr, bolaDeFerro } from '../doCorpoEmPe/barras'
import { torneado } from '../doTanqueDeVidro/ferragem'
import { pecaDoSolido, solidoNoObjeto } from './solido'
import { BALANCIM, BOCA_DO_CILINDRO, CILINDROS, comoTanque, EIXO, noLugar, noObjeto, paraATela, presoAoBalancim, VOLANTE, type Bomba, type Posta } from './obra'

const OLEO: Rgb = [0x5e, 0x44, 0x2e]

/** O fundo da viga embaixo de `d` (a barriga), no corte do balancim. */
function fundoDaViga(d: number): number {
  return -BALANCIM.ponta - BALANCIM.barriga * (1 - (d / BALANCIM.meio) ** 2)
}

/** A viga: o corte (tampo reto, pontas, barriga em parábola) puxado para os dois lados, com o rebaixo da alma nas faces. */
function viga(q: Bomba, olhar: Olhar): PecaNaVista {
  const { k } = q
  const { meio: L, largura: W, alto: A } = BALANCIM
  const corte: [number, number][] = [
    [-L, A],
    [L, A],
  ]
  const passos = 8
  for (let i = 0; i <= passos; i += 1) {
    const d = L - (2 * L * i) / passos
    corte.push([d, fundoDaViga(d)])
  }
  const [c, s] = [Math.cos(q.inclinacao), Math.sin(q.inclinacao)]
  const rumo = (nd: number, nh: number): Ponto3 => [nd * c - nh * s, 0, nd * s + nh * c]
  const faces: (readonly [Ponto3, Ponto3])[] = [
    [
      [0, 1, 0],
      [EIXO.x, W, EIXO.z],
    ],
    [
      [0, -1, 0],
      [EIXO.x, -W, EIXO.z],
    ],
  ]
  for (let i = 0; i < corte.length; i += 1) {
    const [a, b] = [corte[i], corte[(i + 1) % corte.length]]
    let [nd, nh] = [b[1] - a[1], a[0] - b[0]]
    if (Math.hypot(nd, nh) < 1e-6) continue
    // Para fora: longe do meio do corte.
    if (nd * ((a[0] + b[0]) / 2) + nh * ((a[1] + b[1]) / 2 + 5) < 0) [nd, nh] = [-nd, -nh]
    faces.push([rumo(nd, nh), presoAoBalancim(q, a[0], a[1], 0)])
  }
  const cantos = corte.flatMap(([d, h]) => [presoAoBalancim(q, d, h, -W), presoAoBalancim(q, d, h, W)])
  const t = paraATela(q)
  const lado = t.rumo(0, 1, 0)
  return pecaDoSolido(solidoNoObjeto(t, cantos, faces), olhar, {
    tons: q.escuro,
    mat: q.matFerro,
    semente: 74100,
    quina: 1.2 * k,
    ferrugem: 0.45,
    projeta: { dist: 1.8 * k, forca: 0.34, suave: 1.5 * k },
    porCima: (px, p, n) => {
      if (Math.abs(n[0] * lado[0] + n[1] * lado[1]) < 0.9) return
      // A alma rebaixada na face: escura no fundo, com a aba de baixo pegando a luz de cima.
      const [ox] = noObjeto(q, p[0] / k, p[1] / k)
      const oz = p[2] / k
      const d = (ox - EIXO.x) * c + (oz - EIXO.z) * s
      const h = -(ox - EIXO.x) * s + (oz - EIXO.z) * c
      const dentro = Math.min(L - 9 - Math.abs(d), A - 2.6 - h, h - fundoDaViga(d) - 2.6)
      if (dentro <= 0) return
      clarear(px, 1 - 0.22 * degrau(0, 1.4, dentro))
      puxar(px, q.escuro.faixa, 0.3 * degrau(1.2, 0, h - fundoDaViga(d) - 2.6))
    },
  })
}

/** O balancim e o que balança com ele, em grupos com o lugar de cada um. */
export function partesDoBalancim(q: Bomba, olhar: Olhar): Posta[] {
  const { k } = q
  // A cruzeta corre ao longo do balancim, pendurada no meio dos dois cilindros (que ficam lado a lado em x), e puxa
  // as duas hastes retas para cima.
  const cruzeta = presoAoBalancim(q, BALANCIM.haste, -12, 0)
  const naCruzeta = (x: number): Ponto3 => noLugar(q, x, 0, cruzeta[2])
  const haste = (i: number): PecaNaVista => {
    const [x, y] = CILINDROS[i]
    return barraNoAr(noLugar(q, x, y, BOCA_DO_CILINDRO), naCruzeta(x), 1.9 * k, olhar, q.ferro, q.matFerro, { semente: 74110 + i, claro: 0.85, ferrugem: 0.1 })
  }
  const [esquerda, direita] = [Math.min(...CILINDROS.map((c) => c[0])) - 4, Math.max(...CILINDROS.map((c) => c[0])) + 4]
  const barraDaCruzeta = barraNoAr(naCruzeta(esquerda), naCruzeta(direita), 2.8 * k, olhar, q.ferro, q.matFerro, { semente: 74112, claro: 0.6, ferrugem: 0.4 })
  const presoNaViga = presoAoBalancim(q, BALANCIM.haste, fundoDaViga(BALANCIM.haste) + 0.5, 0)
  const elo = barraNoAr(noLugar(q, presoNaViga[0], 0, presoNaViga[2]), naCruzeta(cruzeta[0]), 2.6 * k, olhar, q.escuro, q.matFerro, { semente: 74113, claro: 0.5, ferrugem: 0.5 })
  const pegaDaBiela = presoAoBalancim(q, BALANCIM.biela, fundoDaViga(BALANCIM.biela) - 0.5, 0)
  const [px, py] = VOLANTE.pino
  const biela = barraNoAr(noLugar(q, pegaDaBiela[0], 0, pegaDaBiela[2]), noLugar(q, px, py, VOLANTE.z + 6.5), 2.4 * k, olhar, q.escuro, q.matFerro, { semente: 74114, claro: 0.55, ferrugem: 0.4 })
  const mancal = (lado: number): PecaNaVista => bolaDeFerro(noLugar(q, EIXO.x, lado * (EIXO.meio + 0.5), EIXO.z), 3.8 * k, olhar, q.ferro, q.matFerro, 74115 + lado)
  const [cx, cy] = naTela(q.quartos, EIXO.x * k, (EIXO.meio + 0.5) * k)
  const topo = EIXO.z + 3
  const copo = torneado(comoTanque(q), olhar, 74120, {
    perfil: [
      [2.2, topo],
      [3.4, topo + 1.6],
      [3.4, topo + 6.4],
      [2.6, topo + 7.4],
      [1.2, topo + 7.6],
    ],
    cx,
    cy,
    ferrugem: 0.2,
    projeta: 0.6,
    porCima: (v, _luz, px2) => {
      // A janelinha de vidro com o óleo dentro, no meio do copo.
      const z = v.z / k
      const janela = degrau(topo + 2.2, topo + 2.8, z) * degrau(topo + 5.6, topo + 5, z)
      puxar(px2, OLEO, 0.7 * janela)
    },
  })
  return [
    ...CILINDROS.map(([, y], i): Posta => ({ pecas: [haste(i)], x: CILINDROS[i][0], y, z: cruzeta[2], vez: 0 })),
    { pecas: [barraDaCruzeta, elo], x: cruzeta[0], y: 0, z: cruzeta[2] + 4, vez: 0 },
    { pecas: [biela], x: px, y: 3, z: pegaDaBiela[2] - 2, vez: 0 },
    { pecas: [viga(q, olhar)], x: EIXO.x, y: 0, z: EIXO.z + BALANCIM.alto, vez: 1 },
    { pecas: [mancal(-1)], x: EIXO.x, y: -(EIXO.meio + 0.5), z: EIXO.z + 3.8, vez: 0 },
    { pecas: [mancal(1), copo], x: EIXO.x, y: EIXO.meio + 0.5, z: EIXO.z + 11, vez: 0 },
  ]
}
