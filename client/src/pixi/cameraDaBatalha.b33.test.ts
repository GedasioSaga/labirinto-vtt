// @vitest-environment jsdom
/**
 * B33 (28/12/2026): A TROCA DE VEZ NÃO TRAVA. Medido na versão de produção: a cada vez de NPC a mira abria, a câmera dela
 * perguntava à tela ponto a ponto onde o mapa aparece (milhares de `elementFromPoint` num quadro só) e o app parava de 120 a
 * 446 ms. O relógio daqui é de mentira: cada pergunta custa o que custou na medida, e nenhum quadro pode passar da fatia.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useMiraNoMapa, type MiraNoMapa } from '../stores/batalha/miraNoMapa'
import { registrarCameraDaBatalha } from './cameraDaBatalha'
import { caixaDasCasas, casasDaMiraInteira, enquadrarAMira } from './cameraDaMira'
import type { Camera } from './world'

const TELA = { width: 1280, height: 800 }
const GRADE = 50
/** O que cada pergunta custou na medida com 20 fichas. */
const MS_POR_PERGUNTA = 0.15
/** Uma tarefa longa, para o navegador: acima disto a tela trava. */
const TAREFA_LONGA_MS = 50
const PAINEL = { right: 420, bottom: 800 }
const CAMERA: Camera = { scale: 1.5, x: 0, y: 0 }
const MIRA: MiraNoMapa = {
  tokenId: 'tok-npc',
  forma: { tipo: 'alvo', ate: 3 },
  cor: 'azul',
  quemUsa: { col: 3, row: 5, tamanho: 1 },
  direcao: null,
  acendeQuemUsa: false,
  mapa: { segmentos: [], colunas: 16, linhas: 10, grade: GRADE },
  centro: null,
  alvos: [],
  fichas: [],
}

let agora = 0
let fila: FrameRequestCallback[] = []
let soltar: () => void = () => undefined
let irPara = vi.fn<(alvo: Camera) => void>()

/** Roda os quadros pedidos até acabar; devolve quanto o pior deles segurou a tela. */
function rodarQuadros(aCadaQuadro: () => void = () => undefined): number {
  let pior = 0
  while (fila.length > 0) {
    const deste = fila
    fila = []
    const inicio = agora
    for (const quadro of deste) quadro(agora)
    pior = Math.max(pior, agora - inicio)
    aCadaQuadro()
  }
  return pior
}

beforeEach(() => {
  agora = 0
  fila = []
  irPara = vi.fn<(alvo: Camera) => void>()
  document.body.innerHTML = '<canvas></canvas><div id="painel"><button>Lançar</button></div>'
  const canvas = document.querySelector('canvas')
  const painel = document.getElementById('painel')
  if (canvas === null || painel === null) throw new Error('a tela de mentira não montou')
  vi.spyOn(performance, 'now').mockImplementation(() => agora)
  vi.stubGlobal('requestAnimationFrame', (quadro: FrameRequestCallback) => fila.push(quadro))
  vi.stubGlobal('cancelAnimationFrame', () => { fila = [] })
  Reflect.set(document, 'elementFromPoint', (x: number, y: number) => {
    agora += MS_POR_PERGUNTA
    return x < PAINEL.right && y < PAINEL.bottom ? painel : canvas
  })
  useMiraNoMapa.setState({ local: null })
  soltar = registrarCameraDaBatalha({ pontoDaFicha: () => null, camera: () => CAMERA, tela: () => TELA, irPara, elemento: () => canvas })
})

afterEach(() => {
  soltar()
  useMiraNoMapa.setState({ local: null })
  Reflect.deleteProperty(document, 'elementFromPoint')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('a mira que abre na troca de vez olha a tela em fatias, chega à mesma câmera e larga a conta se fechar no meio', () => {
  const caixa = caixaDasCasas(casasDaMiraInteira(MIRA), GRADE)
  if (caixa === null) throw new Error('a mira sem casas')
  const deUmaVez = enquadrarAMira({ camera: CAMERA, tela: TELA, caixa, livre: (x, y) => !(x < PAINEL.right && y < PAINEL.bottom) })
  if (deUmaVez === null) throw new Error('o caso não mexe na câmera')

  useMiraNoMapa.setState({ local: MIRA })
  const pior = rodarQuadros()
  expect(pior).toBeGreaterThan(0)
  expect(pior).toBeLessThan(TAREFA_LONGA_MS)
  expect(irPara.mock.calls).toEqual([[deUmaVez]])

  // Fechar a mira no meio da conta: a câmera não anda depois.
  irPara.mockClear()
  useMiraNoMapa.setState({ local: null })
  rodarQuadros()
  irPara.mockClear()
  useMiraNoMapa.setState({ local: MIRA })
  let quadros = 0
  rodarQuadros(() => {
    quadros += 1
    if (quadros === 3) useMiraNoMapa.setState({ local: null })
  })
  expect(quadros).toBeGreaterThan(3)
  expect(irPara).not.toHaveBeenCalled()
})
