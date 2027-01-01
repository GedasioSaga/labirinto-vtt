/**
 * O CHÃO ATÉ ONDE ELA CONHECE (31/12/2026). A peça de chão comprida (o piso do salão, a plataforma, a ponte, a estrada) vai para ela só
 * até perto do que ela conhece dela, e cresce conforme ela anda. O corte cai a `FOLGA` casas do conhecido, debaixo da névoa: a parte
 * que ela enxerga é a mesma da peça inteira, com a borda irregular e os cantos no lugar.
 *
 * O retângulo encolhe (o girado, no eixo dele), o caminho perde os pontos de fora, os blocos perdem as casas e o polígono é aparado pela
 * janela. A forma redonda, a de lados iguais e a girada, também a de blocos, viram o polígono que elas desenham. A mesma peça na mesma janela volta no mesmo
 * objeto, e a rede só manda o que mudou. Pura.
 */
import type { FloorPiece, FloorShape, RegionPoint } from '../../types/map'
import { blocosCenter, centroDoBloco } from '../floorBlocks'
import { pieceBounds, regularPolygonVertices } from '../floorSdf'
import { CELULAS } from '../../regras/caverna/malha'
import { voltasExatas } from '../../regras/formaDoTraco/voltas'
import { cortarPelaJanela } from '../../regras/olharParaBaixo'
import { boxOf, type Box } from './caixas'
import { cantosDaJanela, chaveDaJanela, janelaDoConhecido, naFolga } from './janelaDoConhecido'
import type { CaixaDoConhecido } from './ondeConhece'
import { emRedor } from './pecasNaBorda'
import { ringWithHoles } from './recorteNaZona'

/** Pontos do caminho suave que ficam depois da janela: a curva de cada trecho depende dos dois vizinhos. */
const VIZINHOS_DA_CURVA = 2

const cortadas = new WeakMap<FloorPiece, { readonly chave: string; readonly peca: FloorPiece }>()

/** As peças como vão para ela. */
export function chaoAteOndeConhece(chao: FloorPiece[], grid: number, conhecido: CaixaDoConhecido): FloorPiece[] {
  let mudou = false
  const saida = chao.map((peca) => {
    const cortada = ateAJanela(peca, grid, conhecido)
    mudou ||= cortada !== peca
    return cortada
  })
  return mudou ? saida : chao
}

const giroDe = (peca: FloorPiece): number => (peca.rotation ?? 0) % 360

function ateAJanela(peca: FloorPiece, grid: number, conhecido: CaixaDoConhecido): FloorPiece {
  const caixa = pieceBounds(peca)
  const janela = janelaDoConhecido(caixa, grid, conhecido, 2 * raioDoCanto(peca))
  const { shape } = peca
  if (shape.kind !== 'rect' || giroDe(peca) === 0) return janela === null ? peca : cortadaNaJanela(peca, janela)
  const dela = conhecido(caixa)
  return dela === null ? peca : retanguloGirado(peca, shape, dela, grid)
}

/** O corte guardado por peça e por janela. */
function guardada(peca: FloorPiece, janela: Box, cortar: () => FloorPiece): FloorPiece {
  const chave = chaveDaJanela(janela)
  const antes = cortadas.get(peca)
  if (antes?.chave === chave) return antes.peca
  const cortada = cortar()
  cortadas.set(peca, { chave, peca: cortada })
  return cortada
}

/** O retângulo girado encolhe no eixo dele, com o mesmo giro: a borda e os cantos do lado de cá ficam como são. */
function retanguloGirado(peca: FloorPiece, shape: Extract<FloorShape, { kind: 'rect' }>, dela: Box, grid: number): FloorPiece {
  const giro = (giroDe(peca) * Math.PI) / 180
  const [cos, sin] = [Math.cos(giro), Math.sin(giro)]
  const noEixo = boxOf(cantosDaJanela(dela).map(({ x, y }) => ({ x: (x - shape.cx) * cos + (y - shape.cy) * sin, y: (y - shape.cy) * cos - (x - shape.cx) * sin })))
  const janela = noEixo === null ? null : naFolga({ minX: -shape.w / 2, maxX: shape.w / 2, minY: -shape.h / 2, maxY: shape.h / 2 }, noEixo, grid, 2 * raioDoCanto(peca))
  if (janela === null || janela.minX >= janela.maxX || janela.minY >= janela.maxY) return peca
  return guardada(peca, janela, () => {
    const [mx, my] = [(janela.minX + janela.maxX) / 2, (janela.minY + janela.maxY) / 2]
    return { ...peca, shape: { ...shape, cx: shape.cx + mx * cos - my * sin, cy: shape.cy + mx * sin + my * cos, w: janela.maxX - janela.minX, h: janela.maxY - janela.minY } }
  })
}

/** O retângulo de canto bem redondo pede folga de sobra: a curva dele depende do tamanho, e a do lado de cá fica como é. */
function raioDoCanto({ shape, modifiers }: FloorPiece): number {
  return shape.kind === 'rect' ? Math.min(Math.max(0, modifiers.rounding ?? 0), shape.w / 2, shape.h / 2) : 0
}

function cortadaNaJanela(peca: FloorPiece, janela: Box): FloorPiece {
  return guardada(peca, janela, () => {
    const solta = semGiro(peca, janela)
    const shape = solta === null ? null : formaNaJanela(solta, janela)
    if (shape === null) return peca
    const { rotation: _giro, ...resto } = peca
    return { ...resto, shape }
  })
}

/**
 * Os blocos giram em volta do meio de todos eles, e sem os de longe o meio seria outro: os de cá viram o contorno que desenham, já girado.
 * `null` = ficam todos.
 */
function blocosGirados(shape: Extract<FloorShape, { kind: 'blocos' }>, giro: number, { minX, minY, maxX, maxY }: Box): FloorShape | null {
  const { cell, cells } = shape
  const [meio, meia] = [blocosCenter(shape), cell * Math.SQRT1_2]
  const naJanela = girados(cells.map((bloco) => centroDoBloco(bloco, cell)), meio, giro).map(({ x, y }) => x + meia > minX && x - meia < maxX && y + meia > minY && y - meia < maxY)
  const ficam = cells.filter((_, i) => naJanela[i])
  if (ficam.length === 0 || ficam.length === cells.length) return null
  const [colunas, linhas] = [ficam.map(({ col }) => col), ficam.map(({ row }) => row)]
  const menor = (ns: readonly number[]): number => ns.reduce((a, b) => Math.min(a, b))
  const maior = (ns: readonly number[]): number => ns.reduce((a, b) => Math.max(a, b))
  const [i0, j0] = [menor(colunas), menor(linhas)]
  const [L, A] = [maior(colunas) - i0 + 1, maior(linhas) - j0 + 1]
  const dentro = new Uint8Array(L * A)
  for (const { col, row } of ficam) dentro[(row - j0) * L + col - i0] = 1
  const [outer, ...holes] = voltasExatas({ i0, j0, L, A, dentro }).map((volta) => girados(volta.map(([x, y]) => ({ x: x * CELULAS * cell, y: y * CELULAS * cell })), meio, giro))
  return { kind: 'poly', points: ringWithHoles({ outer, holes }) }
}

/** A forma no lugar em que ela aparece, já girada, para a janela cortar; `null` = vai inteira. */
function semGiro(peca: FloorPiece, janela: Box): FloorShape | null {
  const { shape } = peca
  const giro = (giroDe(peca) * Math.PI) / 180
  if (shape.kind === 'ellipse') return { kind: 'poly', points: girados(emRedor(shape.cx, shape.cy, shape.rx, shape.ry), { x: shape.cx, y: shape.cy }, giro) }
  if (shape.kind === 'polygon') return { kind: 'poly', points: girados(regularPolygonVertices(shape.radius, shape.sides).map((p) => ({ x: shape.cx + p.x, y: shape.cy + p.y })), { x: shape.cx, y: shape.cy }, giro) }
  if (giro === 0) return shape
  if (shape.kind === 'blocos') return blocosGirados(shape, giro, janela)
  if (shape.kind !== 'poly' && shape.kind !== 'corridor') return null
  const caixa = boxOf(shape.points)
  if (caixa === null) return null
  const meio = { x: (caixa.minX + caixa.maxX) / 2, y: (caixa.minY + caixa.maxY) / 2 }
  return shape.kind === 'poly' ? { ...shape, points: girados(shape.points, meio, giro) } : { ...shape, points: girados(shape.points, meio, giro) }
}

function girados<T extends RegionPoint>(pontos: readonly T[], { x: cx, y: cy }: RegionPoint, giro: number): T[] {
  if (giro === 0) return [...pontos]
  const [cos, sin] = [Math.cos(giro), Math.sin(giro)]
  return pontos.map((p) => ({ ...p, x: cx + (p.x - cx) * cos - (p.y - cy) * sin, y: cy + (p.x - cx) * sin + (p.y - cy) * cos }))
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
  const points = cortarPelaJanela(shape.points, cantosDaJanela(janela))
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
