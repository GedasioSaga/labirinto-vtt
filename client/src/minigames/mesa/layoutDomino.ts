import type { LadoDaMesa, PecaDomino } from '../../lib/jogosDeMesa/index'

/**
 * Fila do dominó em serpentina (porte de `prototipo/js/layout-domino.js` do
 * estúdio), em unidades de meia peça (u): peça comum = 2u x 1u, carroça
 * atravessada = 1u x 2u. A fila nasce no centro do feltro; o braço da direita
 * segue para a direita e, perto da beira, dobra 90 graus para baixo e volta;
 * o da esquerda segue para a esquerda e dobra para cima. Puro: entra a mesa da
 * visão, sai a posição de cada peça e das duas pontas livres.
 */

export type Eixo = 'h' | 'v'

export interface PecaNaFila {
  /** Centro em u, com (0, 0) no centro do feltro. */
  cx: number
  cy: number
  eixo: Eixo
  /** Números na ordem de desenho (esquerda-direita ou cima-baixo). */
  a: number
  b: number
}

export interface FilaDoDomino {
  pecas: PecaNaFila[]
  /** Onde cairia a próxima peça comum em cada ponta; `null` com a mesa vazia. */
  pontas: Record<LadoDaMesa, PecaNaFila> | null
}

/** Peças na perna vertical de cada dobra: a do canto mais uma reta. */
const PECAS_NA_PERNA = 2
/** Folga entre a fila e a beira do feltro, em px. */
const MARGEM_PX = 12
/** O feltro cabe cerca de 24 meias peças na largura (12 peças deitadas); no estreito, 17. */
const UNIDADES_NA_LARGURA = 24
const UNIDADES_NO_ESTREITO = 17
const FELTRO_ESTREITO_PX = 520
const MAIOR_U_PX = 32
const MENOR_U_PX = 13
const TENTATIVAS_DE_ENCOLHER = 10
const ENCOLHER = 0.9

interface Braco {
  px: number
  py: number
  dx: number
  dy: number
  fase: 'reta' | 'perna'
  naPerna: number
  sentidoVertical: number
  ultimoHorizontal: number
}

function novoBraco(inicioX: number, sentidoX: number, sentidoVertical: number): Braco {
  return { px: inicioX, py: 0, dx: sentidoX, dy: 0, fase: 'reta', naPerna: 0, sentidoVertical, ultimoHorizontal: sentidoX }
}

/**
 * Põe a próxima peça no braço (e anda o braço). `perto` é o número que encosta
 * na fila, `longe` o que fica na ponta livre.
 */
function colocar(braco: Braco, perto: number, longe: number, carroca: boolean, limite: number): PecaNaFila {
  let cx = 0
  let cy = 0
  let eixo: Eixo = 'h'

  const reta = (): void => {
    if (carroca) {
      cx = braco.px + braco.dx * 0.5
      cy = braco.py + braco.dy * 0.5
      eixo = braco.dx !== 0 ? 'v' : 'h'
      braco.px += braco.dx
      braco.py += braco.dy
    } else {
      cx = braco.px + braco.dx
      cy = braco.py + braco.dy
      eixo = braco.dx !== 0 ? 'h' : 'v'
      braco.px += braco.dx * 2
      braco.py += braco.dy * 2
    }
  }

  // Peça do canto: encosta de lado na ponta e já aponta para a direção nova.
  const canto = (nx: number, ny: number): void => {
    cx = braco.px + braco.dx * 0.5 + nx * 0.5
    cy = braco.py + braco.dy * 0.5 + ny * 0.5
    eixo = nx !== 0 ? 'h' : 'v'
    braco.px = cx + nx
    braco.py = cy + ny
    braco.dx = nx
    braco.dy = ny
  }

  if (braco.fase === 'reta') {
    const comprimento = carroca ? 1 : 2
    if (Math.abs(braco.px + braco.dx * comprimento) > limite) {
      braco.ultimoHorizontal = braco.dx
      canto(0, braco.sentidoVertical)
      braco.fase = 'perna'
      braco.naPerna = 1
    } else {
      reta()
    }
  } else if (braco.naPerna < PECAS_NA_PERNA) {
    reta()
    braco.naPerna += 1
  } else {
    canto(-braco.ultimoHorizontal, 0)
    braco.fase = 'reta'
    braco.naPerna = 0
  }

  const sentidoPositivo = braco.dx + braco.dy > 0
  return { cx, cy, eixo, a: sentidoPositivo ? perto : longe, b: sentidoPositivo ? longe : perto }
}

interface Caixa {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

export function montarFila(mesa: readonly PecaDomino[], centro: number, meiaLargura: number): FilaDoDomino & { caixa: Caixa } {
  const limite = Math.max(2, meiaLargura - 1)
  const meio = mesa[centro]
  if (meio === undefined) return { pecas: [], pontas: null, caixa: { minX: -1, maxX: 1, minY: -1, maxY: 1 } }
  const pecas: PecaNaFila[] = new Array<PecaNaFila>(mesa.length)
  const carrocaNoMeio = meio[0] === meio[1]
  pecas[centro] = { cx: 0, cy: 0, eixo: carrocaNoMeio ? 'v' : 'h', a: meio[0], b: meio[1] }

  const alcance = carrocaNoMeio ? 0.5 : 1
  const direita = novoBraco(alcance, 1, 1)
  const esquerda = novoBraco(-alcance, -1, -1)
  for (let i = centro + 1; i < mesa.length; i++) {
    const [x, y] = mesa[i] ?? [0, 0]
    pecas[i] = colocar(direita, x, y, x === y, limite)
  }
  for (let i = centro - 1; i >= 0; i--) {
    const [x, y] = mesa[i] ?? [0, 0]
    pecas[i] = colocar(esquerda, y, x, x === y, limite)
  }
  const pontas = {
    esquerda: colocar({ ...esquerda }, 0, 0, false, limite),
    direita: colocar({ ...direita }, 0, 0, false, limite),
  }

  const caixa: Caixa = { minX: 0, maxX: 0, minY: 0, maxY: 0 }
  const medir = (p: PecaNaFila): void => {
    const mx = p.eixo === 'h' ? 1 : 0.5
    const my = p.eixo === 'h' ? 0.5 : 1
    caixa.minX = Math.min(caixa.minX, p.cx - mx)
    caixa.maxX = Math.max(caixa.maxX, p.cx + mx)
    caixa.minY = Math.min(caixa.minY, p.cy - my)
    caixa.maxY = Math.max(caixa.maxY, p.cy + my)
  }
  pecas.forEach(medir)
  medir(pontas.esquerda)
  medir(pontas.direita)
  return { pecas, pontas, caixa }
}

/**
 * Escolhe o tamanho da meia peça (u, em px) para a fila caber no feltro:
 * começa pelo tamanho confortável para a largura e encolhe se a serpentina
 * passar da altura.
 */
export function encaixar(mesa: readonly PecaDomino[], centro: number, larguraPx: number, alturaPx: number): { u: number; fila: FilaDoDomino } {
  const unidades = larguraPx < FELTRO_ESTREITO_PX ? UNIDADES_NO_ESTREITO : UNIDADES_NA_LARGURA
  let u = Math.min(MAIOR_U_PX, Math.max(MENOR_U_PX, larguraPx / unidades))
  let fila = montarFila(mesa, centro, (larguraPx / 2 - MARGEM_PX) / u)
  for (let tentativa = 1; tentativa < TENTATIVAS_DE_ENCOLHER; tentativa++) {
    const meiaAltura = Math.max(-fila.caixa.minY, fila.caixa.maxY)
    if (meiaAltura * u <= alturaPx / 2 - MARGEM_PX) break
    u *= ENCOLHER
    fila = montarFila(mesa, centro, (larguraPx / 2 - MARGEM_PX) / u)
  }
  return { u, fila }
}
