/**
 * LASCAS DE CRISTAL (22/12/2026): cacos facetados deitados no chão, um lado claro e o outro escuro, com o fio de luz na
 * quina. Como lê a 25% de zoom: riscos claros e pontudos, com uma sombrinha. Vão no pé do cristal grande: a maior fica
 * do lado do alto do quadro (sem giro) e as outras rareiam para o meio da sala.
 *
 * O sólido e a pintura saem de `_cristais.ts`. Rente ao chão, a peça pinta a própria sombra.
 */
import type { Rgb } from '../../texturas/ruido'
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'
import type { Cena } from '../../texturas/meioTermo/moveis/motor'
import { AMBAR, AZUL, escuroDoCristal, fazerCaco, LILAS, texturaDoCristal, VERDE, VERMELHO, type CacoEscrito, type EscadaDoCristal, type PinturaDoCristal } from './_cristais'
import { sorteioDaPeca } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const GRAU = Math.PI / 180

interface Molde {
  readonly contorno: readonly Ponto[]
  readonly alto: Ponto
}

/** Os feitios do caco: a gota, a lâmina e o pedaço quebrado, de ponta para a direita. */
const MOLDES: readonly Molde[] = [
  { contorno: [[1, 0.04], [0.56, 0.42], [0.2, 0.5], [0, 0.16], [0.1, -0.36], [0.42, -0.5], [0.76, -0.27]], alto: [0.34, 0.02] },
  { contorno: [[1, -0.06], [0.7, 0.3], [0.16, 0.5], [0, 0.02], [0.3, -0.5], [0.68, -0.4]], alto: [0.42, -0.06] },
  { contorno: [[1, 0.1], [0.62, 0.5], [0.08, 0.34], [0, -0.3], [0.34, -0.5], [0.72, -0.24]], alto: [0.5, 0.06] },
  { contorno: [[1, 0], [0.44, 0.5], [0.04, 0.28], [0, -0.12], [0.4, -0.5]], alto: [0.4, 0.05] },
  { contorno: [[0.96, 0.18], [0.5, 0.5], [0.06, 0.44], [0, -0.1], [0.24, -0.48], [0.7, -0.44], [1, -0.1]], alto: [0.52, -0.02] },
]

/** Um caco no lugar dele: [x, y, rumo em graus, comprimento, largura, molde], em px do meio do quadro. */
type Lasca = readonly [number, number, number, number, number, number]

/** O vão mínimo entre dois cacos, em px. */
const VAO = 1.6
const TENTATIVAS = 60
/** Do meio do quadro à beira do que se pinta, em px. */
const LIMITE = 34

/** Os pontos do eixo do caco, para medir o vão até o vizinho. */
function eixoDe([x, y, rumo, comprimento]: Lasca): Ponto[] {
  const co = Math.cos(rumo * GRAU)
  const si = Math.sin(rumo * GRAU)
  return [-0.42, -0.21, 0, 0.21, 0.42].map((k): Ponto => [x + co * comprimento * k, y + si * comprimento * k])
}

function cabe(nova: Lasca, postas: readonly Lasca[]): boolean {
  const eixo = eixoDe(nova)
  if (eixo.some(([x, y]) => Math.hypot(x, y) > LIMITE - nova[4] / 2)) return false
  return postas.every((p) => eixoDe(p).every(([x, y]) => eixo.every(([a, b]) => Math.hypot(a - x, b - y) > (nova[4] + p[4]) / 2 + VAO)))
}

/** O punhado: a maior perto do pé (o alto do quadro), e as outras cada vez menores e mais longe, viradas para fora dele. */
function punhado(semente: number, tamanhos: readonly number[]): Lasca[] {
  const sorte = sorteioDaPeca(semente, 17700 + tamanhos.length)
  const postas: Lasca[] = []
  const pe: Ponto = [(sorte(0, 1) - 0.5) * 16, -27]
  tamanhos.forEach((tamanho, i) => {
    const comprimento = tamanho * (0.92 + 0.16 * sorte(i, 2))
    const largura = Math.max(3.4, comprimento * (0.38 + 0.14 * sorte(i, 3)))
    const longe = i / (tamanhos.length - 1)
    for (let vez = 0; vez < TENTATIVAS; vez += 1) {
      const k = i * TENTATIVAS + vez
      const sai = 90 + (sorte(k, 4) - 0.5) * (130 - 30 * longe)
      const ate = 13 + 42 * longe * (0.4 + 0.6 * sorte(k, 5)) + vez * 0.4
      const nova: Lasca = [pe[0] + Math.cos(sai * GRAU) * ate, pe[1] + Math.sin(sai * GRAU) * ate, sai + (sorte(k, 6) - 0.5) * 110, comprimento, largura, Math.floor(sorte(i, 7) * MOLDES.length)]
      if (!cabe(nova, postas)) continue
      postas.push(nova)
      return
    }
  })
  return postas
}

/** Três lâminas que se abrem do mesmo pé, sem se tocar. */
function lequeDeTres(semente: number): Lasca[] {
  const sorte = sorteioDaPeca(semente, 17760)
  const meio = 90 + (sorte(0, 1) - 0.5) * 24
  const maior = Math.floor(sorte(0, 2) * 3)
  return [-1, 0, 1].map((k, i): Lasca => {
    const rumo = meio + k * (36 + 14 * sorte(i, 3))
    const comprimento = (i === maior ? 28 : 18) + 5 * sorte(i, 4)
    const deOnde = 10 + 3 * sorte(i, 5) + comprimento / 2
    return [Math.cos(rumo * GRAU) * deOnde, -22 + Math.sin(rumo * GRAU) * deOnde, rumo + (sorte(i, 6) - 0.5) * 10, comprimento, comprimento * (0.34 + 0.08 * sorte(i, 7)), (i + semente) % MOLDES.length]
  })
}

/** O rastro: do maior ao farelo, que se espalha para os lados no caminho. */
const RASTRO = [24, 17, 13, 11, 9, 7.5, 6.5, 5.5, 5] as const
function rastro(semente: number): Lasca[] {
  const sorte = sorteioDaPeca(semente, 17800)
  const curva = (sorte(0, 1) < 0.5 ? -1 : 1) * (4 + 6 * sorte(0, 2))
  const postas: Lasca[] = []
  RASTRO.forEach((tamanho, i) => {
    const comprimento = tamanho * (0.92 + 0.16 * sorte(i, 3))
    const anda = i / (RASTRO.length - 1)
    for (let vez = 0; vez < TENTATIVAS; vez += 1) {
      const k = i * TENTATIVAS + vez
      const x = -23 + 53 * anda ** 0.8 + (sorte(k, 4) - 0.5) * 9
      const y = curva * (Math.sin(anda * Math.PI) - 0.5) + (sorte(k, 5) - 0.5) * (4 + 15 * anda)
      const nova: Lasca = [x, y, (sorte(k, 6) - 0.5) * 130, comprimento, Math.max(3, comprimento * (0.38 + 0.12 * sorte(i, 7))), Math.floor(sorte(i, 8) * MOLDES.length)]
      if (!cabe(nova, postas)) continue
      postas.push(nova)
      return
    }
  })
  return postas
}

/** Uma lâmina só, de uma casa, com o farelo que ela soltou ao cair. */
function umaGrande(semente: number): Lasca[] {
  const sorte = sorteioDaPeca(semente, 17840)
  const largura = 18 + 5 * sorte(0, 1)
  const lado = sorte(0, 2) < 0.5 ? -1 : 1
  return [
    [0, 0, 0, 55, largura, semente % MOLDES.length],
    [-14 + 10 * sorte(1, 1), lado * (largura / 2 + 5.4), 20 + 60 * sorte(1, 2), 7 + 2 * sorte(1, 3), 3.6, 1],
    [8 + 8 * sorte(2, 1), -lado * (largura / 2 + 4.6), -50 + 40 * sorte(2, 2), 5.5, 3, 3],
  ]
}

const CINCO = [25, 17, 13, 9, 6.5] as const
const OITO = [23, 18, 15, 12, 10, 8.5, 7, 6] as const

function porLascas(c: ContextoDoCarimbo, cena: Cena, lascas: readonly Lasca[], pintura: PinturaDoCristal): void {
  const sorte = sorteioDaPeca(c.semente, 17880)
  lascas.forEach(([x, y, rumo, comprimento, largura, molde], i) => {
    const numero = c.semente * 20 + i + 1
    const escrito: CacoEscrito = { x, y, rumo, comprimento, largura, ...MOLDES[molde], altura: 0.3 + 0.12 * sorte(i, 1) }
    const caco = fazerCaco(escrito, c.giro, numero)
    cena.sombras.push({ forma: caco.forma, z: 1.4 + largura * 0.12, forca: 0.36, suave: 0.8 + largura * 0.05 })
    cena.partes.push(
      c.peca(caco.forma, { classe: 'liso', rgb: pintura.escada[2] }, {
        bisel: Math.min(0.9, 0.3 + largura * 0.03),
        contorno: 0.1,
        semente: numero,
        textura: texturaDoCristal(caco, { ...pintura, semFissura: comprimento < 14 }),
      }),
    )
  })
}

function lascas(id: string, nome: string, casas: number, escada: EscadaDoCristal, daVez: (semente: number) => readonly Lasca[], mais: Partial<PinturaDoCristal> = {}): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = escuroDoCristal(escada)
    porLascas(c, cena, daVez(c.semente), { escada, acende: 0.4, pe: -0.08, contraste: 1.5, ...mais })
  }
  return carimboPintado({ id, nome, casas, altura: 0, sombra: 'nenhuma', montar })
}

const CASAS = 1.3
const punhadoDeCinco = (semente: number): Lasca[] => punhado(semente, CINCO)

export const carimbo = lascas('lascas-de-cristal', 'Lascas de cristal', CASAS, AZUL, punhadoDeCinco)
export const muitas = lascas('lascas-de-cristal-muitas', 'Muitas lascas de cristal', CASAS, AZUL, (s) => punhado(s, OITO))
export const grande = lascas('lascas-de-cristal-grande', 'Lasca grande de cristal', 1.1, AZUL, umaGrande)
export const leque = lascas('lascas-de-cristal-leque', 'Leque de três lascas', CASAS, AZUL, lequeDeTres)
export const emRastro = lascas('lascas-de-cristal-rastro', 'Rastro de lascas de cristal', CASAS, AZUL, rastro)
export const lilas = lascas('lascas-de-cristal-lilas', 'Lascas de cristal lilás', CASAS, LILAS, punhadoDeCinco)
export const verde = lascas('lascas-de-cristal-verde', 'Lascas de cristal verde', CASAS, VERDE, punhadoDeCinco)
export const vermelho = lascas('lascas-de-cristal-vermelho', 'Lascas de cristal vermelho', CASAS, VERMELHO, punhadoDeCinco)
export const ambar = lascas('lascas-de-cristal-ambar', 'Lascas de âmbar', CASAS, AMBAR, punhadoDeCinco, { acende: 0.8, tom: -0.06 })

export const paleta: readonly Rgb[] = [...AZUL, ...LILAS, ...VERDE, ...VERMELHO, ...AMBAR]
