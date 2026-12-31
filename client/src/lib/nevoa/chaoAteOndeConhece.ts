/**
 * O CHÃO ATÉ ONDE ELA CONHECE (31/12/2026). A peça de chão comprida (o piso do salão, a plataforma, a ponte, a estrada) vai para ela só
 * até perto do que ela conhece dela, e cresce conforme ela anda. O corte cai a `FOLGA` casas do conhecido, debaixo da névoa: a parte
 * que ela enxerga é a mesma da peça inteira, com a borda irregular e os cantos no lugar.
 *
 * O retângulo encolhe, o caminho perde os pontos de fora, os blocos perdem as casas e o polígono é aparado pela janela. A mesma peça na
 * mesma janela volta no mesmo objeto, e a rede só manda o que mudou. Pura.
 */
import type { FloorPiece, FloorShape, RegionPoint } from '../../types/map'
import { pieceBounds } from '../floorSdf'
import { cortarPelaJanela } from '../../regras/olharParaBaixo'
import type { Box } from './caixas'
import type { CaixaDoConhecido } from './ondeConhece'

/** De quantas casas em diante, num dos lados, a peça é comprida. */
const COMPRIDA = 24
/** Quantas casas além do conhecido a peça ainda vai. */
const FOLGA = 8
/** Pontos do caminho suave que ficam depois da janela: a curva de cada trecho depende dos dois vizinhos. */
const VIZINHOS_DA_CURVA = 2

const cortadas = new WeakMap<FloorPiece, { readonly chave: string; readonly peca: FloorPiece }>()

/** As peças como vão para ela. `caixaDoConhecido` só é montada se houver alguma comprida. */
export function chaoAteOndeConhece(chao: FloorPiece[], grid: number, caixaDoConhecido: () => CaixaDoConhecido): FloorPiece[] {
  let conhecido: CaixaDoConhecido | null = null
  let mudou = false
  const saida = chao.map((peca) => {
    if ((peca.rotation ?? 0) % 360 !== 0 || peca.shape.kind === 'ellipse' || peca.shape.kind === 'polygon') return peca
    const caixa = pieceBounds(peca)
    const [naLargura, naAltura] = [caixa.maxX - caixa.minX > COMPRIDA * grid, caixa.maxY - caixa.minY > COMPRIDA * grid]
    if (!naLargura && !naAltura) return peca
    const dela = (conhecido ??= caixaDoConhecido())(caixa)
    if (dela === null) return peca
    const folga = Math.max(FOLGA * grid, 2 * raioDoCanto(peca))
    // O lado curto fica como é: só o comprido conta até onde a peça vai.
    const janela: Box = {
      minX: naLargura ? Math.max(caixa.minX, dela.minX - folga) : caixa.minX,
      maxX: naLargura ? Math.min(caixa.maxX, dela.maxX + folga) : caixa.maxX,
      minY: naAltura ? Math.max(caixa.minY, dela.minY - folga) : caixa.minY,
      maxY: naAltura ? Math.min(caixa.maxY, dela.maxY + folga) : caixa.maxY,
    }
    if (janela.minX === caixa.minX && janela.maxX === caixa.maxX && janela.minY === caixa.minY && janela.maxY === caixa.maxY) return peca
    const cortada = cortadaNaJanela(peca, janela)
    mudou ||= cortada !== peca
    return cortada
  })
  return mudou ? saida : chao
}

/** O retângulo de canto bem redondo pede folga de sobra: a curva dele depende do tamanho, e a do lado de cá fica como é. */
function raioDoCanto({ shape, modifiers }: FloorPiece): number {
  return shape.kind === 'rect' ? Math.min(Math.max(0, modifiers.rounding ?? 0), shape.w / 2, shape.h / 2) : 0
}

function cortadaNaJanela(peca: FloorPiece, janela: Box): FloorPiece {
  const chave = `${janela.minX},${janela.minY},${janela.maxX},${janela.maxY}`
  const antes = cortadas.get(peca)
  if (antes?.chave === chave) return antes.peca
  const shape = formaNaJanela(peca.shape, janela)
  const cortada = shape === null ? peca : { ...peca, shape }
  cortadas.set(peca, { chave, peca: cortada })
  return cortada
}

/** `null` = nada a cortar, ou nada sobraria. */
function formaNaJanela(shape: FloorShape, janela: Box): FloorShape | null {
  if (shape.kind === 'rect') {
    const [x0, x1] = [Math.max(janela.minX, shape.cx - shape.w / 2), Math.min(janela.maxX, shape.cx + shape.w / 2)]
    const [y0, y1] = [Math.max(janela.minY, shape.cy - shape.h / 2), Math.min(janela.maxY, shape.cy + shape.h / 2)]
    return x0 < x1 && y0 < y1 ? { ...shape, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 } : null
  }
  if (shape.kind === 'blocos') {
    const { cell } = shape
    const cells = shape.cells.filter(({ col, row }) => (col + 1) * cell > janela.minX && col * cell < janela.maxX && (row + 1) * cell > janela.minY && row * cell < janela.maxY)
    return cells.length === 0 || cells.length === shape.cells.length ? null : { ...shape, cells }
  }
  if (shape.kind === 'corridor') return caminhoNaJanela(shape, janela)
  if (shape.kind !== 'poly') return null
  const [a, b, c, d] = [{ x: janela.minX, y: janela.minY }, { x: janela.maxX, y: janela.minY }, { x: janela.maxX, y: janela.maxY }, { x: janela.minX, y: janela.maxY }]
  const points = cortarPelaJanela(shape.points, [a, b, c, d])
  return points.length < 3 ? null : { ...shape, points }
}

type Caminho = Extract<FloorShape, { kind: 'corridor' }>
type PontoDoCaminho = Caminho['points'][number]

/** O caminho do primeiro ao último trecho que passa pela janela. O reto para na beira dela; o suave segue até os vizinhos da curva. */
function caminhoNaJanela(shape: Caminho, janela: Box): Caminho | null {
  const { points } = shape
  const naJanela = ({ x, y }: RegionPoint, meia: number): boolean => x + meia >= janela.minX && x - meia <= janela.maxX && y + meia >= janela.minY && y - meia <= janela.maxY
  /** A caixa do trecho encosta na janela: é certo que fica o que passa por ela, e no canto pode sobrar um trecho a mais. */
  const passa = (a: PontoDoCaminho, b: PontoDoCaminho): boolean => {
    const meia = Math.max(a.width, b.width) / 2
    return Math.max(a.x, b.x) + meia >= janela.minX && Math.min(a.x, b.x) - meia <= janela.maxX && Math.max(a.y, b.y) + meia >= janela.minY && Math.min(a.y, b.y) - meia <= janela.maxY
  }
  const trechos = points.slice(1).map((b, i) => passa(points[i], b))
  const [de, ate] = [trechos.indexOf(true), trechos.lastIndexOf(true) + 1]
  if (de < 0) return null
  if (shape.suave === true) {
    const ficam = points.slice(Math.max(0, de + 1 - VIZINHOS_DA_CURVA), ate + VIZINHOS_DA_CURVA)
    return ficam.length === points.length ? null : { ...shape, points: ficam }
  }
  const ficam = points.slice(de, ate + 1)
  const [inicio, fim] = [ficam[0], ficam[ficam.length - 1]]
  if (!naJanela(inicio, inicio.width / 2)) ficam[0] = naBeira(ficam[1], inicio, janela)
  if (!naJanela(fim, fim.width / 2)) ficam[ficam.length - 1] = naBeira(points[ate - 1], fim, janela)
  return ficam.length === points.length && ficam[0] === points[0] && ficam[ficam.length - 1] === points[points.length - 1] ? null : { ...shape, points: ficam }
}

/** O ponto em que o trecho de `dentro` a `fora` sai da janela, com a largura que ele tem ali. */
function naBeira(dentro: PontoDoCaminho, fora: PontoDoCaminho, janela: Box): PontoDoCaminho {
  const [dx, dy] = [fora.x - dentro.x, fora.y - dentro.y]
  const sai = (de: number, passo: number, min: number, max: number): number => (passo > 0 ? (max - de) / passo : passo < 0 ? (min - de) / passo : 1)
  const t = Math.min(1, sai(dentro.x, dx, janela.minX, janela.maxX), sai(dentro.y, dy, janela.minY, janela.maxY))
  // O começo do trecho também está fora: ele cruza a janela de lado a lado, e fica inteiro.
  if (t <= 0) return fora
  return { x: dentro.x + dx * t, y: dentro.y + dy * t, width: dentro.width + (fora.width - dentro.width) * t }
}
