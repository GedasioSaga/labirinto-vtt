/**
 * REFLEXO DE SOL NA ÁGUA (22/12/2026): as lascas de luz na crista das ondas, vistas de cima. Vai num trecho só: a curva do rio,
 * o estreito, o canto do porto. As irmãs: o trio, o arco que afina, o cardume e a lasca sozinha.
 *
 * Como lê a 25% de zoom: um punhado de riscos claros, todos deitados para o mesmo lado, cheio no meio e ralo nas pontas.
 *
 * Por que é assim: cada lasca é um caco chato de beira quase reta, com o bico de um lado só e as duas pontas finas, e perde
 * força para a ponta comprida, como luz que escorrega. As cristas andam desencontradas, como tijolo, e as grandes ficam no
 * meio, quase encostadas. Entre elas, uma ou outra lasca escura, da calha da onda. Tentado e largado: caco de dois planos com
 * a quina no meio (lia como folha de salgueiro) e a calha logo abaixo de cada lasca (lia como sombra de coisa no ar).
 *
 * TEM RUMO: sem giro, as cristas ficam deitadas; o giro leva o rumo delas.
 */
import { passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { poligono, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import type { Cena, Textura } from '../../texturas/meioTermo/moveis/motor'
import { sorteioDaPeca } from './_folha'
import { AGUA, girado, PX } from './_ondas'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

type Sorte = ReturnType<typeof sorteioDaPeca>

/** O fundo da calha entre duas ondas, e a força dele. */
const CALHA: Rgb = rgb('#2f5a66')
const FORCA_DA_CALHA = 0.3

/** Uma lasca, em casas e antes do giro: o meio dela, o comprimento e a largura. Largura negativa = é a calha escura. */
type Lasca = readonly [x: number, y: number, longa: number, larga: number, rumo?: number]

interface Caco {
  /** O meio, em px, já no giro. */
  readonly x: number
  readonly y: number
  readonly rumo: number
  /** Meio comprimento e largura, em px. */
  readonly meia: number
  readonly larga: number
  /** Onde fica o bico, de -1 a 1, e de que lado: -1 = no alto da lasca. */
  readonly bico: number
  readonly lado: number
}

/** O caco: o bico de um lado, a outra beira quase reta. */
function formaDoCaco(k: Caco, sorte: Sorte, n: number) {
  const solto = (i: number, quanto: number): number => (sorte(n, i) - 0.5) * quanto
  const cantos: Ponto[] = [
    [-1, solto(11, 0.16)],
    [(k.bico - 1) / 2 + solto(12, 0.2), -0.42 + solto(13, 0.14)],
    [k.bico, -0.72],
    [(k.bico + 1) / 2 + solto(14, 0.2), -0.3 + solto(15, 0.16)],
    [1, solto(16, 0.16)],
    [-k.bico * 0.7 + solto(17, 0.4), 0.26 + solto(18, 0.14)],
  ]
  const co = Math.cos(k.rumo)
  const si = Math.sin(k.rumo)
  return poligono(
    cantos.map(([u, v]): Ponto => {
      const a = u * k.meia
      const b = -v * k.lado * k.larga
      return [k.x + a * co - b * si, k.y + a * si + b * co]
    }),
  )
}

/** A luz escorrega: cheia no bico, some para a ponta mais longe dele. */
function texturaDoCaco(k: Caco, forca: number, cor: Rgb): Textura {
  const co = Math.cos(k.rumo)
  const si = Math.sin(k.rumo)
  return (_u, _v, x, y, _p, s) => {
    const u = ((x - k.x) * co + (y - k.y) * si) / k.meia
    for (let q = 0; q < 3; q += 1) s[q] = cor[q]
    s[5] = forca * (1 - 0.55 * passoSuave(0.25, 1.6, Math.abs(u - k.bico)))
  }
}

/** Põe as lascas na cena, da mais escura para a mais clara: a calha, o rastro largo e fraco das grandes e a luz. */
function porLascas(c: ContextoDoCarimbo, cena: Cena, lascas: readonly Lasca[], sorte: Sorte): void {
  const cacos = lascas.map(([x, y, longa, larga, rumo = 0], n): Caco => {
    const [px, py] = girado(c.giro, [x * PX, y * PX])
    const bico = (sorte(n, 2) < 0.5 ? -1 : 1) * (0.12 + 0.34 * sorte(n, 3))
    return { x: px, y: py, rumo: c.giro + rumo + (sorte(n, 1) - 0.5) * 0.05, meia: (longa * PX) / 2, larga: Math.abs(larga) * PX, bico, lado: sorte(n, 4) < 0.64 ? 1 : -1 }
  })
  const por = (k: Caco, n: number, semente: number, cor: Rgb, forca: number): void => {
    cena.partes.push(c.peca(formaDoCaco(k, sorte, n), { classe: 'liso', rgb: cor }, { bisel: 0, contorno: 0, semente, textura: texturaDoCaco(k, forca, cor) }))
  }
  cacos.forEach((k, n) => {
    if (lascas[n][3] < 0) por(k, n, 200 + n, CALHA, FORCA_DA_CALHA)
  })
  cacos.forEach((k, n) => {
    const [, , longa, larga] = lascas[n]
    if (larga < 0 || longa < 0.4) return
    const vai = k.bico > 0 ? -1 : 1
    por({ ...k, x: k.x + Math.cos(k.rumo) * k.meia * 0.3 * vai, y: k.y + Math.sin(k.rumo) * k.meia * 0.3 * vai, meia: k.meia * 1.18, larga: k.larga * 0.8, lado: -k.lado }, n + 40, 100 + n, AGUA.fraca, 0.34)
  })
  cacos.forEach((k, n) => {
    const [, , longa, larga] = lascas[n]
    if (larga < 0) return
    const grande = passoSuave(0.12, 0.85, longa)
    por(k, n, 1 + n, grande > 0.3 ? AGUA.crista : AGUA.fraca, Math.min(0.85, 0.42 + 0.43 * grande + 0.14 * (sorte(n, 5) - 0.5)))
  })
}

// ---------- os grupos escritos à mão ----------

const GRUPOS: readonly (readonly Lasca[])[] = [
  // Cheio no meio, ralo nas pontas.
  [[0.06, 0, 1, 0.125], [-0.34, -0.12, 0.62, 0.085], [0.46, -0.14, 0.4, 0.065], [0.4, 0.13, 0.6, 0.085], [-0.4, 0.14, 0.42, 0.065], [-0.88, 0.03, 0.26, 0.05], [0.98, 0.04, 0.2, 0.045], [0.02, 0.3, 0.28, 0.045], [-0.05, 0.23, 0.5, -0.05], [0.12, -0.25, 0.36, -0.045]],
  // Em degrau, descendo para a direita.
  [[-0.46, -0.24, 0.5, 0.07], [-0.22, -0.11, 0.84, 0.11], [0.2, 0.03, 0.92, 0.12], [0.54, 0.17, 0.56, 0.08], [0.94, 0.29, 0.24, 0.045], [-0.94, -0.3, 0.2, 0.045], [-0.52, 0.06, 0.26, 0.045], [-0.1, 0.18, 0.44, -0.05]],
  // Cabeça à direita e cauda à esquerda.
  [[0.36, 0, 0.96, 0.125], [0.06, -0.14, 0.6, 0.08], [0.1, 0.13, 0.66, 0.09], [-0.44, 0.02, 0.42, 0.065], [-0.42, 0.2, 0.3, 0.05], [-0.8, -0.09, 0.3, 0.05], [-1.06, 0.06, 0.16, 0.04], [0.74, -0.16, 0.3, 0.05], [0.66, 0.24, 0.26, 0.045], [-0.28, -0.1, 0.4, -0.045], [0.68, 0.11, 0.34, -0.05]],
  // Só seis.
  [[-0.1, 0.02, 0.96, 0.125], [0.34, -0.12, 0.58, 0.08], [-0.46, -0.13, 0.34, 0.055], [0.36, 0.15, 0.46, 0.07], [-0.5, 0.17, 0.28, 0.05], [0.88, 0.02, 0.28, 0.05], [-0.06, 0.25, 0.42, -0.05]],
  // Dois montes que se encostam.
  [[-0.46, -0.03, 0.78, 0.11], [0.5, 0.07, 0.74, 0.105], [-0.2, -0.17, 0.44, 0.065], [-0.66, 0.12, 0.42, 0.065], [0.3, -0.08, 0.42, 0.06], [0.66, 0.22, 0.36, 0.055], [0, 0.13, 0.3, 0.05], [-1, 0.05, 0.2, 0.04], [1.02, -0.06, 0.2, 0.04], [0.1, -0.27, 0.24, 0.04], [0.02, 0.02, 0.3, -0.045], [-0.2, 0.25, 0.36, -0.045]],
  // Em degrau, subindo para a direita.
  [[0.4, -0.2, 0.6, 0.08], [0.14, -0.07, 0.96, 0.125], [-0.24, 0.07, 0.78, 0.105], [-0.52, 0.21, 0.42, 0.06], [0.88, -0.3, 0.24, 0.045], [-0.96, 0.24, 0.2, 0.04], [0.62, 0.06, 0.34, 0.05], [0.26, 0.18, 0.46, -0.05]],
  // Losango.
  [[-0.04, -0.05, 0.9, 0.12], [0.16, 0.08, 0.74, 0.1], [-0.56, 0.05, 0.36, 0.055], [0.68, -0.02, 0.34, 0.055], [-0.1, -0.19, 0.52, 0.07], [0.04, 0.22, 0.38, 0.055], [-0.92, -0.05, 0.22, 0.045], [1, 0.08, 0.22, 0.045], [-0.42, 0.17, 0.36, -0.045], [0.46, -0.15, 0.34, -0.045]],
  // Uma grande com as outras em volta.
  [[-0.02, 0, 1.04, 0.13], [0.5, -0.13, 0.46, 0.065], [-0.32, -0.15, 0.5, 0.07], [-0.44, 0.13, 0.54, 0.075], [0.34, 0.15, 0.44, 0.065], [0, 0.27, 0.3, 0.05], [0.1, -0.27, 0.26, 0.045], [0.88, 0.05, 0.26, 0.05], [-0.96, 0.05, 0.24, 0.045], [0.72, 0.19, 0.3, -0.045]],
]

const TRIOS: readonly (readonly Lasca[])[] = [
  [[-0.04, 0, 0.74, 0.1], [0.26, -0.12, 0.4, 0.06], [-0.22, 0.13, 0.34, 0.055]],
  [[0.1, -0.05, 0.74, 0.1], [-0.22, 0.08, 0.5, 0.07], [0.36, 0.1, 0.24, 0.045]],
  [[-0.12, 0.05, 0.74, 0.1], [0.14, -0.08, 0.52, 0.07], [-0.36, -0.1, 0.24, 0.045]],
  [[0.04, 0.02, 0.78, 0.105], [-0.3, -0.11, 0.32, 0.055], [0.3, 0.15, 0.34, 0.055]],
  [[-0.18, -0.05, 0.62, 0.09], [0.22, 0.07, 0.6, 0.085], [-0.24, 0.17, 0.26, 0.045]],
  [[0.02, 0.06, 0.74, 0.1], [0.28, -0.07, 0.38, 0.06], [-0.26, -0.11, 0.36, 0.055]],
  [[-0.06, -0.03, 0.78, 0.1], [0.12, 0.11, 0.42, 0.06], [0.46, -0.13, 0.2, 0.04]],
  [[0.12, 0, 0.7, 0.095], [-0.34, 0.04, 0.28, 0.05], [-0.02, 0.14, 0.4, 0.06]],
]

/** A comprida: inteira, lascada numa ponta ou partida em duas, com a calha escura e um cisco de luz ao lado. */
const COMPRIDAS: readonly (readonly Lasca[])[] = [
  [[0, 0, 1, 0.095], [0.12, 0.085, 0.42, -0.04]],
  [[-0.06, 0, 0.82, 0.09], [0.47, 0.02, 0.14, 0.035], [-0.2, -0.08, 0.36, -0.035]],
  [[-0.2, -0.01, 0.58, 0.08], [0.29, 0.02, 0.42, 0.06], [0.02, 0.1, 0.34, -0.035]],
  [[0.02, 0, 0.96, 0.085], [-0.18, 0.085, 0.3, -0.035], [0.3, -0.075, 0.16, 0.035]],
  [[0.09, 0, 0.82, 0.095], [-0.44, -0.02, 0.16, 0.04], [0.16, 0.09, 0.4, -0.04]],
  [[0, 0.01, 1, 0.08], [0.26, -0.075, 0.2, 0.035], [-0.2, 0.09, 0.32, -0.035]],
  [[0.17, 0.01, 0.62, 0.085], [-0.32, -0.015, 0.36, 0.055], [-0.1, 0.095, 0.3, -0.035]],
  [[-0.02, 0, 0.94, 0.1], [0.2, 0.095, 0.4, -0.04], [-0.32, -0.08, 0.14, 0.03]],
]

// ---------- os grupos grandes, postos por conta ----------

/** O arco: o raio da curva em casas, a meia abertura (radianos) e as fileiras, com o afastamento e o quanto cada uma cobre e pesa. */
const CURVA = { raio: 3, aberta: 0.66 } as const
const FILEIRAS: readonly (readonly [fora: number, cobre: number, pesa: number])[] = [[0, 1, 1], [-0.15, 0.68, 0.66], [0.15, 0.6, 0.6], [0.29, 0.34, 0.42], [-0.29, 0.26, 0.36]]

/** As lascas acompanham a curva do rio: cheias no meio dela, cada vez menores e mais longe uma da outra para as pontas. */
function lascasDoArco(sorte: Sorte): Lasca[] {
  const { raio, aberta } = CURVA
  // A corda do arco fica no meio do quadro.
  const desce = raio * (1 + Math.cos(aberta)) / 2
  const lascas: Lasca[] = []
  FILEIRAS.forEach(([fora, cobre, pesa], f) => {
    const [de, ate] = [-aberta * cobre, aberta * cobre]
    let a = de + (0.02 + 0.09 * sorte(f, 21)) * (f === 0 ? 0.3 : 1)
    for (let k = 0; k < 14 && a < ate; k += 1) {
      const n = f * 20 + k
      const meio = 1 - (a / aberta) ** 2
      const longa = (0.12 + 0.74 * pesa * meio ** 1.4) * (0.78 + 0.44 * sorte(n, 22))
      const r = raio + fora + (sorte(n, 23) - 0.5) * 0.04
      const centro = a + longa / 2 / r
      if (centro > ate) break
      lascas.push([Math.sin(centro) * r, desce - Math.cos(centro) * r, longa, 0.03 + 0.095 * longa, centro])
      a += (longa + 0.05 + (0.1 + 0.26 * (1 - meio)) * sorte(n, 24)) / r
    }
  })
  const calha = (sorte(1, 25) - 0.5) * 0.3
  lascas.push([Math.sin(calha) * (raio - 0.22), desce - Math.cos(calha) * (raio - 0.22), 0.5, -0.05, calha], [Math.sin(-calha - 0.12) * (raio + 0.22), desce - Math.cos(calha + 0.12) * (raio + 0.22), 0.4, -0.045, -calha - 0.12])
  return lascas
}

/** O cardume: meia largura e meia altura em casas, o vão entre as cristas e quantas lascas de luz, no máximo. */
const CARDUME = { meia: 1.95, alta: 0.92, vao: 0.19, luzes: 25 } as const
/** Onde fica o miolo de cada desenho e quanto as fileiras escorregam, em casas por casa. */
const MIOLOS: readonly (readonly [x: number, y: number, cai: number])[] = [[0, 0, 0], [-0.5, -0.12, 0.35], [0.45, 0.1, -0.3], [0, 0.2, 0.2], [0.6, -0.05, 0.4], [-0.35, 0.15, -0.4], [0.15, -0.2, 0.15], [-0.6, 0.02, -0.2]]

/** Muitas cristas em fileiras desencontradas; a lasca cresce e a fileira fecha perto do miolo. */
function lascasDoCardume(semente: number, sorte: Sorte): Lasca[] {
  const { meia, alta, vao, luzes } = CARDUME
  const [mx, my, cai] = MIOLOS[semente % MIOLOS.length]
  const lascas: { lasca: Lasca; peso: number }[] = []
  for (let f = -5; f <= 5; f += 1) {
    const y = f * vao + (sorte(f + 9, 31) - 0.5) * 0.05
    const lado = 1 - (y / alta) ** 2
    if (lado <= 0) continue
    const ate = meia * Math.sqrt(lado)
    let x = -ate + sorte(f + 9, 32) * 0.4
    for (let k = 0; k < 12 && x < ate; k += 1) {
      const n = (f + 6) * 20 + k
      const perto = Math.exp(-(((x - mx - cai * y) / 0.95) ** 2) - ((y - my) / 0.42) ** 2)
      const longa = (0.15 + 0.75 * perto) * (0.72 + 0.56 * sorte(n, 33))
      if (x + longa > ate) break
      lascas.push({ lasca: [x + longa / 2, y + (sorte(n, 34) - 0.5) * 0.06, longa, 0.028 + 0.1 * longa], peso: perto + 0.35 * sorte(n, 35) })
      x += longa + 0.06 + (0.12 + 0.5 * (1 - perto)) * sorte(n, 36)
    }
  }
  lascas.sort((a, b) => b.peso - a.peso)
  return [...lascas.slice(0, luzes).map((l) => l.lasca), [mx - 0.1, my + vao * 0.5, 0.56, -0.05], [mx + 0.45, my - vao * 1.5, 0.42, -0.045], [mx - 0.55, my - vao * 0.5, 0.4, -0.045]]
}

type Compor = (semente: number, sorte: Sorte) => readonly Lasca[]
const escrito = (desenhos: readonly (readonly Lasca[])[]): Compor => (semente) => desenhos[semente % desenhos.length]

function reflexo(id: string, nome: string, casas: number, salto: number, compor: Compor): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    const sorte = sorteioDaPeca(c.semente, salto)
    porLascas(c, cena, compor(c.semente, sorte), sorte)
  }
  return carimboPintado({ id, nome, casas, altura: 0, sombra: 'nenhuma', montar })
}

export const carimbo = reflexo('reflexo-na-agua', 'Reflexo de sol na água', 2.4, 9800, escrito(GRUPOS))
export const trio = reflexo('reflexo-na-agua-trio', 'Três lascas de sol na água', 1.4, 9820, escrito(TRIOS))
export const lasca = reflexo('reflexo-na-agua-lasca', 'Lasca de sol na água', 1.6, 9840, escrito(COMPRIDAS))
export const arco = reflexo('reflexo-na-agua-arco', 'Arco de sol na água', 4, 9860, (_semente, sorte) => lascasDoArco(sorte))
export const cardume = reflexo('reflexo-na-agua-cardume', 'Cardume de sol na água', 4.2, 9880, lascasDoCardume)

export const paleta: readonly Rgb[] = [AGUA.fraca, AGUA.crista, CALHA]
