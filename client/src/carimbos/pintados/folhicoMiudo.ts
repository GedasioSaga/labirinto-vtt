/**
 * FOLHIÇO MIÚDO (22/12/2026): folha morta, graveto e bolota caídos num borrifo, denso de um lado e ralo do outro até
 * sumir. Como lê a 25% de zoom: uma mancha salpicada de outono que amarra a grama com a trilha e o calçamento.
 *
 * Vai em duas camadas: por baixo as folhas velhas, apagadas e miúdas, que fazem a mancha; por cima as novas, maiores,
 * dobradas pela nervura, claras do lado da luz e escuras do outro. As folhas caem umas em cima das outras, em ninhos.
 * É rente ao chão: a sombra é pintada aqui, o programa não faz outra.
 *
 * A versão APAGADA é a mesma mancha para debaixo da copa, o beco e o pé do muro: tons a meio caminho da terra, quase sem
 * luz na dobra e um pouco do chão aparecendo pela folha. A normal, na mesma sombra, fica com pontos laranja acesos.
 */
import { misturar, rgb, type Rgb } from '../../texturas/ruido'
import { capsula, elipseGirada, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import type { Cena } from '../../texturas/meioTermo/moveis/motor'
import { formaDaFolha, porFolha, sorteioDaPeca, VOLTA, type Folha } from './_folha'
import { espalharPunhado, type Grao, type Punhado } from './_punhado'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 2.4
const RAIO = (CASAS * 56) / 2

interface CoresDoFolhico {
  readonly novas: readonly Rgb[]
  /** O tom das folhas velhas: o marrom da terra que elas estão virando. */
  readonly velha: Rgb
  readonly bolota: Rgb
  readonly chapeu: Rgb
  readonly graveto: Rgb
  /** Quanto a luz marca a dobra, a beira e a sombra de cada folha: 1 = ao sol. */
  readonly sol: number
  /** Quanto as folhas novas cobrem o chão: abaixo de 1 elas já pegam um pouco da cor dele. */
  readonly cobre: number
}

const DE_OUTONO: CoresDoFolhico = {
  novas: ['#a5764d', '#b18a52', '#96694a', '#a3824e', '#8f5b43', '#a27a4e', '#7f7d4f'].map(rgb),
  velha: rgb('#7d6147'),
  bolota: rgb('#a67f52'),
  chapeu: rgb('#74573c'),
  graveto: rgb('#7c5e45'),
  sol: 1,
  cobre: 1,
}
const APAGADO: CoresDoFolhico = {
  novas: ['#8a7855', '#93815a', '#806b50', '#8a7551', '#78614a', '#857b57', '#737852'].map(rgb),
  velha: rgb('#74664c'),
  bolota: rgb('#8a7552'),
  chapeu: rgb('#6b5843'),
  graveto: rgb('#6f5d48'),
  sol: 0.5,
  cobre: 0.88,
}

type Mancha = 'nuvem' | 'meia-lua' | 'faixa' | 'punhado'

/** Os oito borrifos: a mancha que eles fazem, quantas coisas têm em cada camada e em quantos ninhos. */
const BORRIFOS: readonly { readonly mancha: Mancha; readonly quantos: number; readonly ninhos: number }[] = [
  { mancha: 'nuvem', quantos: 46, ninhos: 7 },
  { mancha: 'meia-lua', quantos: 42, ninhos: 8 },
  { mancha: 'faixa', quantos: 38, ninhos: 7 },
  { mancha: 'punhado', quantos: 14, ninhos: 3 },
  { mancha: 'nuvem', quantos: 34, ninhos: 6 },
  { mancha: 'meia-lua', quantos: 32, ninhos: 7 },
  { mancha: 'faixa', quantos: 28, ninhos: 6 },
  { mancha: 'punhado', quantos: 10, ninhos: 2 },
]

/** O centro de cada ninho na mancha, antes do giro (`a` = quão longe do lado cheio, `b` = o lado). */
function lugarNaMancha(mancha: Mancha, a: number, b: number): Ponto {
  const s = b * 2 - 1
  if (mancha === 'meia-lua') {
    // Um arco para o pé da copa: o lado cheio é o meio do arco.
    const angulo = (a * 1.15 + 0.05) * (b < 0.5 ? -1 : 1)
    const raio = 0.76 - 0.14 * ((b * 7) % 1)
    return [(-0.3 + raio * Math.cos(angulo)) * RAIO, raio * Math.sin(angulo) * RAIO]
  }
  if (mancha === 'faixa') return [(a * 1.5 - 0.72) * RAIO, s * 0.1 * RAIO]
  if (mancha === 'punhado') return [(-0.16 + 0.4 * a) * RAIO, s * 0.16 * RAIO]
  return [(-0.46 + 1.05 * a) * RAIO, s * 0.5 * Math.sqrt(Math.max(0, 1 - ((a - 0.42) / 0.72) ** 2)) * RAIO]
}

/** Até onde a folha rola do ninho dela (px). */
const ALCANCE: Readonly<Record<Mancha, number>> = { nuvem: 19, 'meia-lua': 15, faixa: 13, punhado: 16 }

function folhaNoChao(g: Grao, sorte: (i: number, k: number) => number, gorda: number): Folha {
  const rumo = sorte(g.numero, 2) * VOLTA
  const comprimento = g.raio * 2.2
  return {
    x: g.x - Math.cos(rumo) * comprimento * 0.5,
    y: g.y - Math.sin(rumo) * comprimento * 0.5,
    rumo,
    comprimento,
    largura: comprimento * (gorda + 0.16 * sorte(g.numero, 3)),
    curva: (sorte(g.numero, 4) - 0.5) * 0.5,
    bojo: 0.3,
    cheia: 0.2,
  }
}

function porGraveto(c: ContextoDoCarimbo, cena: Cena, cores: CoresDoFolhico, g: Grao, rumo: number): void {
  const meio = 2.6 + g.raio
  const graveto = capsula(g.x - Math.cos(rumo) * meio, g.y - Math.sin(rumo) * meio, g.x + Math.cos(rumo) * meio, g.y + Math.sin(rumo) * meio, 0.7)
  cena.sombras.push({ forma: graveto, z: 1.8, suave: 0.8, forca: 0.26 * cores.sol })
  cena.partes.push(c.peca(graveto, { classe: 'casca', rgb: cores.graveto }, { bisel: 0.6, contorno: 0.14, eixo: rumo, semente: g.numero + 1 }))
}

/** A bolota: o corpo e o chapéu, que cobre um terço dela. */
function porBolota(c: ContextoDoCarimbo, cena: Cena, cores: CoresDoFolhico, g: Grao, rumo: number): void {
  const r = 1.5 + g.raio * 0.24
  const co = Math.cos(rumo) * r
  const si = Math.sin(rumo) * r
  const corpo = elipseGirada(g.x, g.y, r * 1.3, r * 0.9, rumo)
  cena.sombras.push({ forma: corpo, z: 2.6, suave: 0.9, forca: 0.28 * cores.sol })
  cena.partes.push(c.peca(corpo, { classe: 'liso', rgb: cores.bolota }, { bisel: r * 0.6, contorno: 0.16, semente: g.numero + 1 }))
  cena.partes.push(c.peca(elipseGirada(g.x - co * 0.7, g.y - si * 0.7, r * 0.68, r, rumo), { classe: 'folha', rgb: cores.chapeu }, { bisel: r * 0.4, contorno: 0.16, semente: g.numero + 101 }))
}

function montar(c: ContextoDoCarimbo, cena: Cena, cores: CoresDoFolhico): void {
  const { mancha, quantos, ninhos } = BORRIFOS[c.semente % BORRIFOS.length]
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  cena.corDoPiso = [0x5a, 0x40, 0x34]
  const comum: Omit<Punhado, 'quantos' | 'raioMenor' | 'raioMaior' | 'vao'> = {
    semente: 7010 + c.semente,
    ninhos,
    alcance: ALCANCE[mancha],
    limite: RAIO * 0.98,
    lugar: (a, b) => {
      const [u, v] = lugarNaMancha(mancha, a, b)
      return [u * co - v * si, u * si + v * co]
    },
  }
  const velhas = sorteioDaPeca(c.semente, 7100)
  for (const g of espalharPunhado({ ...comum, quantos: Math.round(quantos * 0.9), raioMenor: 1.5, raioMaior: 3.6, vao: -1.2 })) {
    const f = folhaNoChao(g, velhas, 0.42)
    cena.sombras.push({ forma: formaDaFolha(f), z: 1, suave: 0.9, forca: 0.14 * cores.sol })
    porFolha(c, cena, f, misturar(cores.velha, cores.novas[Math.floor(velhas(g.numero, 5) * cores.novas.length)], 0.3), { bisel: 0.4, contorno: 0.1, dobra: 0.07 * cores.sol, nervura: 0.03, alfa: 0.82, semente: 300 + g.numero })
  }
  const novas = sorteioDaPeca(c.semente, 7000)
  for (const g of espalharPunhado({ ...comum, semente: comum.semente + 40, quantos, raioMenor: 2, raioMaior: 5, vao: -1.6 })) {
    const qual = novas(g.numero, 1)
    if (qual < 0.07) porGraveto(c, cena, cores, g, novas(g.numero, 2) * VOLTA)
    else if (qual < 0.12) porBolota(c, cena, cores, g, novas(g.numero, 2) * VOLTA)
    else {
      const f = folhaNoChao(g, novas, 0.46)
      const cor = cores.novas[Math.floor(novas(g.numero, 5) * cores.novas.length)]
      cena.sombras.push({ forma: formaDaFolha(f), z: 2.4, suave: 1, forca: 0.24 * cores.sol })
      porFolha(c, cena, f, cor, { bisel: 0.7 * cores.sol, contorno: 0.05 + 0.08 * cores.sol, dobra: 0.13 * cores.sol, nervura: 0.08, alfa: cores.cobre, tom: 0.94 + 0.14 * novas(g.numero, 6), semente: g.numero + 1, projeta: { dist: 1.4, forca: 0.26 * cores.sol, suave: 1 } })
    }
  }
}

function folhico(id: string, nome: string, cores: CoresDoFolhico): CarimboPintado {
  return carimboPintado({ id, nome, casas: CASAS, altura: 0, sombra: 'nenhuma', montar: (c, cena) => montar(c, cena, cores) })
}

export const carimbo = folhico('folhico-miudo', 'Folhas caídas miúdas', DE_OUTONO)
/** A mesma mancha para o lado da sombra: debaixo da copa, no pé do muro, no beco. */
export const apagado = folhico('folhico-miudo-apagado', 'Folhas caídas miúdas na sombra', APAGADO)

export const paleta: readonly Rgb[] = [DE_OUTONO, APAGADO].flatMap((q) => [...q.novas, q.velha, q.bolota, q.chapeu, q.graveto])
