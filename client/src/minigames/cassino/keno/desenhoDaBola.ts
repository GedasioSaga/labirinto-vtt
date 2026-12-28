import { BOLAS, NUMEROS } from '../../../regras/cassino/keno/cartela'
import { COSTAS, CREME, criarFolha as criarFolhaDe, OURO, pintarOGlobo, porBola, type FolhaDeBolas } from '../globo/folhaDeBolas'
import { GLOBO, lugarDaQueda, lugarNaPeca, RAIO, RAIO_NA_BANDEJA, type Globo } from './encenacao'

/**
 * O KENO NO CANVAS: as bolas creme com o anel da cor da vintena, como as do globo de bingo do mapa; a dourada é a última do
 * sorteio, e fica de costas até cair.
 */

/** A cor de cada vintena: a mesma da beira das fileiras na cartela (`keno.css`). */
const ANEL = ['#3a78bd', '#c8303a', '#3a8748', '#c98a1c'] as const
const ANEL_DA_DOURADA = '#7a4d08'

export interface FolhasDoKeno {
  creme: FolhaDeBolas
  dourada: FolhaDeBolas
}

/** As duas folhas, para bolas de raio `raio` pontos. */
export const criarFolha = (raio: number): FolhasDoKeno => ({
  creme: criarFolhaDe(raio, NUMEROS, (n) => ({ cor: CREME, anel: ANEL[Math.max(0, Math.floor((n - 1) / 20))] })),
  dourada: criarFolhaDe(raio, NUMEROS, () => ({ cor: OURO, anel: ANEL_DA_DOURADA })),
})

interface Quadro {
  c: CanvasRenderingContext2D
  folha: FolhasDoKeno
  k: number
  globo: Globo
  /** Quanto passou do sorteio. */
  ms: number
  /** A última paga mais que as outras: é de ouro. */
  dourada: boolean
}

/** O que se mexe: as aletas, as bolas do globo e as que estão a caminho da bandeja. */
export function pintarQuadro({ c, folha, k, globo, ms, dourada }: Quadro, tremor: number): void {
  pintarOGlobo(c, folha.creme, k, globo, GLOBO)
  const daUltima = dourada ? folha.dourada : folha.creme
  const { presa } = globo
  if (presa >= 0) {
    const { x, y } = lugarNaPeca(globo.x[presa], globo.y[presa])
    porBola(c, daUltima, k, { x: x + tremor, y, raio: RAIO * GLOBO.r, vira: globo.gira[presa], numero: COSTAS })
  }
  globo.saidas.forEach((saida, i) => {
    const { x, y, raio, s, parada } = lugarDaQueda(saida, i, ms)
    if (parada) return
    const ultima = i === BOLAS - 1
    porBola(c, ultima ? daUltima : folha.creme, k, { x, y, raio, vira: globo.gira[saida.bola] * (1 - s), numero: ultima && s < 1 ? COSTAS : globo.numero[saida.bola] })
  })
}

/** O que já pousou. As dela ganham um aro. Só se redesenha quando mais uma bola assenta. */
export function pintarBandeja({ c, folha, k, globo, ms, dourada }: Quadro, minhas: readonly number[]): void {
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  globo.saidas.forEach((saida, i) => {
    const { x, y, raio, parada } = lugarDaQueda(saida, i, ms)
    if (!parada) return
    const numero = globo.numero[saida.bola]
    porBola(c, i === BOLAS - 1 && dourada ? folha.dourada : folha.creme, k, { x, y, raio, vira: 0, numero })
    if (!minhas.includes(numero)) return
    c.strokeStyle = '#ffd05a'
    c.lineWidth = 4 * k
    c.setTransform(1, 0, 0, 1, x * k, y * k)
    c.beginPath()
    c.arc(0, 0, (RAIO_NA_BANDEJA + 1) * k, 0, 2 * Math.PI)
    c.stroke()
  })
}
