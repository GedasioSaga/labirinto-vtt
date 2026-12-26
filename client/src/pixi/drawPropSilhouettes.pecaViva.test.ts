/**
 * O CANHÃO VIVO NUNCA VIRA MANCHA (26/12/2026): ao recuar ou passar de um quarto de volta, a peça pede outra arte, que leva
 * de décimos a segundos para ser pintada. Até lá fica a que já estava na tela, girada no lugar certo; a arte recuada é
 * pedida ao pegar, para estar pronta no primeiro tiro.
 */
import { afterEach, beforeEach, expect, it } from 'vitest'
import { Graphics } from 'pixi.js'
import { porPose, poseDaPeca, propDaPose } from '../lib/canhao/pecaViva'
import { trocarObraNoTeste } from '../lib/estiloDoMapa'
import type { Prop } from '../types/map'
import { carregarMoveisDoMeioTermo, drawPropSilhouettes } from './drawPropSilhouettes'
import { RasterDosMoveis, trocarRasterNoTeste } from './rasterDosMoveis'

const CANHAO: Prop = { id: 'p-canhao', src: '', x: 200, y: 200, width: 90, height: 45, rotation: 0, linkedMapPath: null, mobilia: 'canhaoDeMuralha', canhao: { modelo: 'muralha', lado: 'grupo', quem: 'todos' } }
const PARADO = { dx: 0, dy: 0, recuada: false }
let fatias: (() => void)[] = []
const pintarTudo = () => { while (fatias.length > 0) fatias.shift()?.() }
let g: Graphics

/** Desenha a peça na pose de agora e devolve a imagem colada; `null` = a mancha. */
function desenhar() {
  drawPropSilhouettes(g, [propDaPose(CANHAO, poseDaPeca(CANHAO.id))])
  const colada = g.context.instructions.find((i) => i.action === 'texture')
  return colada === undefined ? null : { imagem: colada.data.image.uid, giro: Math.round((Math.atan2(colada.data.transform.b, colada.data.transform.a) * 180) / Math.PI) }
}

beforeEach(async () => {
  await carregarMoveisDoMeioTermo()
  trocarObraNoTeste(true)
  fatias = []
  trocarRasterNoTeste(new RasterDosMoveis({ agendar: (fatia) => fatias.push(fatia) }))
  g = new Graphics()
})
afterEach(() => {
  porPose(CANHAO.id, null)
  g.destroy()
  trocarRasterNoTeste(null)
  trocarObraNoTeste()
})

it('atirou antes de a arte recuada ficar pronta, ou virou de quarto: a arte de antes segue na tela, no rumo certo', () => {
  desenhar()
  pintarTudo()
  const parada = desenhar()
  expect(parada).toMatchObject({ giro: 0 })

  porPose(CANHAO.id, { ...PARADO, giro: 0.1, recuada: true })
  expect(desenhar(), 'recuou').toEqual(parada)
  porPose(CANHAO.id, { ...PARADO, giro: Math.PI / 2 })
  expect(desenhar(), 'virou para o quarto seguinte').toEqual({ imagem: parada?.imagem, giro: 90 })
  pintarTudo()
  expect(desenhar(), 'a arte do quarto chegou').toMatchObject({ giro: 0 })
})

it('pegou o canhão: a arte recuada é pintada antes do tiro', () => {
  porPose(CANHAO.id, { ...PARADO, giro: 0.1 })
  desenhar()
  pintarTudo()
  const naMao = desenhar()
  porPose(CANHAO.id, { ...PARADO, giro: 0.1, recuada: true })
  const recuada = desenhar()
  expect(recuada).not.toBeNull()
  expect(recuada?.imagem).not.toBe(naMao?.imagem)
})
