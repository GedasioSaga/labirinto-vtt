// @vitest-environment jsdom
/**
 * B37 (28/12/2026): A CÂMERA DA TROCA DE VEZ RESPEITA A MÃO DO MESTRE. Medido na tela: zoom de 135%, passar a vez a um NPC e
 * girar a rodinha na hora; 0,67 s depois do gesto a câmera andava 131 px sozinha. A mira abre depois da vez e olha a tela aos
 * poucos (B33): o gesto que cai em qualquer pedaço desse caminho vale mais que o enquadramento. O relógio e os quadros daqui
 * são de mentira, e a câmera muda de verdade.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useMiraNoMapa, type MiraNoMapa } from '../stores/batalha/miraNoMapa'
import { aVezTrocou, registrarCameraDaBatalha, trazerFichaDaVez } from './cameraDaBatalha'
import type { Camera } from './world'

const TELA = { width: 1280, height: 800 }
const MS_POR_PERGUNTA = 0.15
const PAINEL = { right: 420, bottom: 800 }
/** A Mesa da batalha abre a mira um tempo depois de a vez trocar. */
const A_MESA_ATRASA_MS = 450
const NPC = 'tok-npc'
const MIRA: MiraNoMapa = {
  tokenId: NPC,
  forma: { tipo: 'alvo', ate: 3 },
  cor: 'azul',
  quemUsa: { col: 3, row: 5, tamanho: 1 },
  direcao: null,
  acendeQuemUsa: false,
  mapa: { segmentos: [], colunas: 16, linhas: 10, grade: 50 },
  centro: null,
  alvos: [],
  fichas: [],
}

let agora = 0
let fila: FrameRequestCallback[] = []
let camera: Camera = { scale: 1.35, x: 0, y: 0 }
let ondeEstaAFicha = { x: 640, y: 400 }
let soltar: () => void = () => undefined
const irPara = vi.fn((alvo: Camera) => {
  camera = alvo
})
/** A rodinha do mestre: a câmera anda sem passar pelo módulo. */
const rodinha = () => {
  camera = { ...camera, x: camera.x + 90, y: camera.y - 30 }
}

function rodarQuadros(aCadaQuadro: (quadro: number) => void = () => undefined): void {
  for (let quadro = 1; fila.length > 0; quadro += 1) {
    const deste = fila
    fila = []
    for (const chamar of deste) chamar(agora)
    aCadaQuadro(quadro)
  }
}

/** A vez vai ao NPC e, um tempo depois, a Mesa abre a mira dele. */
function passarAVez(quando: { antesDaMira?: () => void; aCadaQuadro?: (quadro: number) => void } = {}): void {
  aVezTrocou(NPC)
  agora += A_MESA_ATRASA_MS
  quando.antesDaMira?.()
  useMiraNoMapa.setState({ local: MIRA })
  rodarQuadros(quando.aCadaQuadro)
}

beforeEach(() => {
  agora = 0
  fila = []
  camera = { scale: 1.35, x: 0, y: 0 }
  ondeEstaAFicha = { x: 640, y: 400 }
  irPara.mockClear()
  document.body.innerHTML = '<canvas></canvas><div id="painel"></div>'
  const canvas = document.querySelector('canvas')
  const painel = document.getElementById('painel')
  if (canvas === null || painel === null) throw new Error('a tela de mentira não montou')
  vi.spyOn(performance, 'now').mockImplementation(() => agora)
  vi.stubGlobal('requestAnimationFrame', (quadro: FrameRequestCallback) => fila.push(quadro))
  vi.stubGlobal('cancelAnimationFrame', () => {
    fila = []
  })
  Reflect.set(document, 'elementFromPoint', (x: number, y: number) => {
    agora += MS_POR_PERGUNTA
    return x < PAINEL.right && y < PAINEL.bottom ? painel : canvas
  })
  useMiraNoMapa.setState({ local: null })
  soltar = registrarCameraDaBatalha({ pontoDaFicha: () => ondeEstaAFicha, camera: () => camera, tela: () => TELA, irPara, elemento: () => canvas })
})

afterEach(() => {
  soltar()
  useMiraNoMapa.setState({ local: null })
  Reflect.deleteProperty(document, 'elementFromPoint')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('o gesto do mestre depois da troca de vez cancela o enquadramento, antes de a mira abrir ou no meio da conta; sem gesto ele enquadra', () => {
  passarAVez()
  expect(irPara, 'sem gesto').toHaveBeenCalledTimes(1)

  // O módulo trouxe a ficha para a vista logo na troca: quem andou foi ele, e o alcance ainda se enquadra.
  useMiraNoMapa.setState({ local: null })
  rodarQuadros()
  irPara.mockClear()
  ondeEstaAFicha = { x: 850, y: 5 }
  passarAVez({ antesDaMira: () => trazerFichaDaVez(NPC) })
  expect(irPara, 'a câmera do próprio app não conta como gesto').toHaveBeenCalledTimes(2)

  for (const [quando, gesto] of [
    ['antes de a mira abrir', { antesDaMira: rodinha }],
    ['no meio da conta', { aCadaQuadro: (quadro: number) => (quadro === 4 ? rodinha() : undefined) }],
  ] as const) {
    useMiraNoMapa.setState({ local: null })
    rodarQuadros()
    irPara.mockClear()
    camera = { scale: 1.35, x: 0, y: 0 }
    passarAVez(gesto)
    expect.soft(irPara, quando).not.toHaveBeenCalled()
  }

  // A faixa da vez esperou o golpe que ainda passava: ela também não puxa a câmera que o mestre levou.
  irPara.mockClear()
  aVezTrocou(NPC)
  rodinha()
  trazerFichaDaVez(NPC)
  expect.soft(irPara, 'a ficha da vez, depois do gesto').not.toHaveBeenCalled()

  // Duas vezes passaram enquanto a fila tocava um golpe: a faixa atrasada da primeira não leva a tela até quem já jogou, e
  // nem faz a câmera do app passar por cima do gesto quando a faixa da segunda chega.
  for (const [quando, gesto, idas] of [
    ['com gesto, nenhuma das duas faixas puxa', rodinha, 0],
    ['sem gesto, só a de quem tem a vez agora', () => undefined, 1],
  ] as const) {
    irPara.mockClear()
    aVezTrocou(NPC)
    aVezTrocou('tok-seguinte')
    gesto()
    trazerFichaDaVez(NPC)
    trazerFichaDaVez('tok-seguinte')
    expect.soft(irPara, quando).toHaveBeenCalledTimes(idas)
  }
})
