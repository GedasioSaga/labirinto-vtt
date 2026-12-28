import { ALETA, ALETAS, noGlobo, RAIO, type Globo } from './fisica'

/**
 * AS BOLAS NO CANVAS, no keno e no bingo: cada número se desenha uma vez só, numa folha, e o quadro só copia. Quem chama diz
 * quantas são e de que cor é cada uma.
 */

interface CorDaBola {
  claro: string
  meio: string
  beira: string
}
/** A bola de um número: a cor dela e a do aro em volta do número. */
export interface JeitoDaBola {
  cor: CorDaBola
  anel: string
}

export const CREME: CorDaBola = { claro: '#fffdf3', meio: '#f2ead4', beira: '#c9bd9c' }
export const OURO: CorDaBola = { claro: '#fff3bd', meio: '#f3c044', beira: '#a56d10' }
const TINTA = '#23262d'
const FONTE = "'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif"

/** O lugar 0 da folha: a bola de costas, sem número. */
export const COSTAS = 0
export interface FolhaDeBolas {
  /** O tamanho do quadro de cada bola, em pontos do canvas. */
  lado: number
  bolas: HTMLCanvasElement
}

const COLUNAS = 9

/** `letra` = a do bingo, em cima do número: só na bola grande dá para ler. */
export function pintarBola(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, numero: number, { cor, anel }: JeitoDaBola, letra?: string): void {
  const luz = c.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r)
  luz.addColorStop(0, cor.claro)
  luz.addColorStop(0.55, cor.meio)
  luz.addColorStop(1, cor.beira)
  c.fillStyle = luz
  c.beginPath()
  c.arc(cx, cy, r, 0, 2 * Math.PI)
  c.fill()
  if (numero === COSTAS) return
  c.fillStyle = cor === OURO ? OURO.claro : CREME.claro
  c.strokeStyle = anel
  c.lineWidth = r * 0.15
  c.beginPath()
  c.arc(cx, cy, r * 0.68, 0, 2 * Math.PI)
  c.fill()
  c.stroke()
  c.fillStyle = TINTA
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `700 ${r * (letra === undefined ? 0.86 : 0.7)}px ${FONTE}`
  c.fillText(String(numero), cx, cy + r * (letra === undefined ? 0.05 : 0.16))
  if (letra === undefined) return
  c.font = `700 ${r * 0.32}px ${FONTE}`
  c.fillText(letra, cx, cy - r * 0.38)
}

/** A folha com as `quantas` e as costas, para bolas de raio `raio` pontos. */
export function criarFolha(raio: number, quantas: number, jeito: (numero: number) => JeitoDaBola): FolhaDeBolas {
  const lado = Math.ceil(raio * 2) + 2
  const bolas = document.createElement('canvas')
  bolas.width = lado * COLUNAS
  bolas.height = lado * Math.ceil((quantas + 1) / COLUNAS)
  const c = bolas.getContext('2d')
  if (c === null) return { lado, bolas }
  for (let n = 0; n <= quantas; n++) pintarBola(c, ((n % COLUNAS) + 0.5) * lado, (Math.floor(n / COLUNAS) + 0.5) * lado, raio, n, jeito(n))
  return { lado, bolas }
}

/** Uma bola no canvas. `k` = pontos do canvas por unidade do desenho da peça. */
export function porBola(c: CanvasRenderingContext2D, { lado, bolas }: FolhaDeBolas, k: number, { x, y, raio, vira, numero }: { x: number; y: number; raio: number; vira: number; numero: number }): void {
  const [cos, sin] = [Math.cos(vira), Math.sin(vira)]
  c.setTransform(cos, sin, -sin, cos, x * k, y * k)
  const r = raio * k
  c.drawImage(bolas, (numero % COLUNAS) * lado, Math.floor(numero / COLUNAS) * lado, lado, lado, -r, -r, 2 * r, 2 * r)
}

/** Onde o globo fica no desenho da peça. */
export interface LugarDoGlobo {
  x: number
  y: number
  r: number
}

/** O canvas limpo, com as aletas e as bolas soltas do globo. A que está presa na boca é de quem chama. */
export function pintarOGlobo(c: CanvasRenderingContext2D, folha: FolhaDeBolas, k: number, globo: Globo, lugar: LugarDoGlobo): void {
  const naPeca = (x: number, y: number) => ({ x: lugar.x + x * lugar.r, y: lugar.y + y * lugar.r })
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
      const [de, ate] = [naPeca(Math.cos(a) * (1 - ALETA), Math.sin(a) * (1 - ALETA)), naPeca(Math.cos(a), Math.sin(a))]
      c.moveTo(de.x, de.y)
      c.lineTo(ate.x, ate.y)
    }
    c.stroke()
  }
  for (let i = 0; i < globo.onde.length; i++) {
    if (!noGlobo(globo, i) || i === globo.presa) continue
    porBola(c, folha, k, { ...naPeca(globo.x[i], globo.y[i]), raio: RAIO * lugar.r, vira: globo.gira[i], numero: globo.numero[i] })
  }
}
