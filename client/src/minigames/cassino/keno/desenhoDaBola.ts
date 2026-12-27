import { BOLAS, NUMEROS } from '../../../regras/cassino/keno/cartela'
import { ALETA, ALETAS, GLOBO, lugarDaQueda, noGlobo, RAIO, RAIO_NA_BANDEJA, lugarNaPeca, type Globo } from './encenacao'

/**
 * AS BOLAS NO CANVAS: cada número se desenha uma vez só, numa folha, e o quadro só copia. Creme com o anel da cor da vintena,
 * como as do globo de bingo do mapa; a dourada é a última do sorteio, e fica de costas até cair.
 */

/** A cor de cada vintena: a mesma da beira das fileiras na cartela (`keno.css`). */
const ANEL = ['#3a78bd', '#c8303a', '#3a8748', '#c98a1c'] as const
const CREME = { claro: '#fffdf3', meio: '#f2ead4', beira: '#c9bd9c' } as const
const OURO = { claro: '#fff3bd', meio: '#f3c044', beira: '#a56d10' } as const
const FONTE = "'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif"

const COSTAS = 0
/** Creme com número; as costas da creme; dourada com número; as costas da dourada. */
export interface FolhaDeBolas {
  /** O tamanho do quadro de cada bola, em pontos do canvas. */
  lado: number
  creme: HTMLCanvasElement
  dourada: HTMLCanvasElement
}

const COLUNAS = 9

function pintarBola(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, numero: number, cor: typeof CREME | typeof OURO): void {
  const luz = c.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r)
  luz.addColorStop(0, cor.claro)
  luz.addColorStop(0.55, cor.meio)
  luz.addColorStop(1, cor.beira)
  c.fillStyle = luz
  c.beginPath()
  c.arc(cx, cy, r, 0, 2 * Math.PI)
  c.fill()
  if (numero === COSTAS) return
  c.fillStyle = cor.claro
  c.strokeStyle = cor === OURO ? '#7a4d08' : ANEL[Math.floor((numero - 1) / 20)]
  c.lineWidth = r * 0.15
  c.beginPath()
  c.arc(cx, cy, r * 0.68, 0, 2 * Math.PI)
  c.fill()
  c.stroke()
  c.fillStyle = '#23262d'
  c.font = `700 ${r * 0.86}px ${FONTE}`
  c.fillText(String(numero), cx, cy + r * 0.05)
}

/** A folha com as 80 e as costas, para bolas de raio `raio` pontos. */
export function criarFolha(raio: number): FolhaDeBolas {
  const lado = Math.ceil(raio * 2) + 2
  const folha = (cor: typeof CREME | typeof OURO): HTMLCanvasElement => {
    const canvas = document.createElement('canvas')
    canvas.width = lado * COLUNAS
    canvas.height = lado * Math.ceil((NUMEROS + 1) / COLUNAS)
    const c = canvas.getContext('2d')
    if (c === null) return canvas
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (let n = 0; n <= NUMEROS; n++) pintarBola(c, ((n % COLUNAS) + 0.5) * lado, (Math.floor(n / COLUNAS) + 0.5) * lado, raio, n, cor)
    return canvas
  }
  return { lado, creme: folha(CREME), dourada: folha(OURO) }
}

/** `k` = pontos do canvas por unidade do desenho da peça. */
function porBola(c: CanvasRenderingContext2D, { lado, creme, dourada }: FolhaDeBolas, k: number, { x, y, raio, vira, numero, ouro }: { x: number; y: number; raio: number; vira: number; numero: number; ouro: boolean }): void {
  const [cos, sin] = [Math.cos(vira), Math.sin(vira)]
  c.setTransform(cos, sin, -sin, cos, x * k, y * k)
  const r = raio * k
  c.drawImage(ouro ? dourada : creme, (numero % COLUNAS) * lado, Math.floor(numero / COLUNAS) * lado, lado, lado, -r, -r, 2 * r, 2 * r)
}

interface Quadro {
  c: CanvasRenderingContext2D
  folha: FolhaDeBolas
  k: number
  globo: Globo
  /** Quanto passou do sorteio. */
  ms: number
  /** A última paga mais que as outras: é de ouro. */
  dourada: boolean
}

/** O que se mexe: as aletas, as bolas do globo e as que estão a caminho da bandeja. */
export function pintarQuadro({ c, folha, k, globo, ms, dourada }: Quadro, tremor: number): void {
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  c.setTransform(k, 0, 0, k, 0, 0)
  c.lineCap = 'round'
  for (const [cor, largura] of [['#5f430f', 9], ['#e0b04a', 5]] as const) {
    c.strokeStyle = cor
    c.lineWidth = largura
    c.beginPath()
    for (let i = 0; i < ALETAS; i++) {
      const a = globo.angulo + (i * 2 * Math.PI) / ALETAS
      const [de, ate] = [lugarNaPeca(Math.cos(a) * (1 - ALETA), Math.sin(a) * (1 - ALETA)), lugarNaPeca(Math.cos(a), Math.sin(a))]
      c.moveTo(de.x, de.y)
      c.lineTo(ate.x, ate.y)
    }
    c.stroke()
  }
  for (let i = 0; i < NUMEROS; i++) {
    if (!noGlobo(globo, i)) continue
    const presa = i === globo.presa
    const { x, y } = lugarNaPeca(globo.x[i], globo.y[i])
    porBola(c, folha, k, { x: presa ? x + tremor : x, y, raio: RAIO * GLOBO.r, vira: globo.gira[i], numero: presa ? COSTAS : globo.numero[i], ouro: presa && dourada })
  }
  globo.saidas.forEach((saida, i) => {
    const { x, y, raio, s, parada } = lugarDaQueda(saida, i, ms)
    if (parada) return
    const ultima = i === BOLAS - 1
    porBola(c, folha, k, { x, y, raio, vira: globo.gira[saida.bola] * (1 - s), numero: ultima && s < 1 ? COSTAS : globo.numero[saida.bola], ouro: ultima && dourada })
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
    porBola(c, folha, k, { x, y, raio, vira: 0, numero, ouro: i === BOLAS - 1 && dourada })
    if (!minhas.includes(numero)) return
    c.strokeStyle = '#ffd05a'
    c.lineWidth = 4 * k
    c.setTransform(1, 0, 0, 1, x * k, y * k)
    c.beginPath()
    c.arc(0, 0, (RAIO_NA_BANDEJA + 1) * k, 0, 2 * Math.PI)
    c.stroke()
  })
}
