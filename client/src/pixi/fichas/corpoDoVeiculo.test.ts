/**
 * O CARRO QUE VIRA NÃO PISCA (V3, 26/12/2026): a arte de cada quarto de volta é uma imagem, que leva de décimos a segundos para
 * ser pintada. As quatro são pedidas quando o veículo aparece, e até lá fica a que já está na tela, girada no lugar certo.
 */
import { afterEach, beforeEach, expect, it } from 'vitest'
import { Container, Graphics } from 'pixi.js'
import { trocarObraNoTeste } from '../../lib/estiloDoMapa'
import { createTokenTurns } from '../../player/tokenTurn'
import type { Token } from '../../types/map'
import { carregarMoveisDoMeioTermo } from '../drawPropSilhouettes'
import { RasterDosMoveis, trocarRasterNoTeste } from '../rasterDosMoveis'
import { sincronizarCorpo, type CorpoNaTela } from './corpoDoVeiculo'

const G = 64
const CARRO: Token = { id: 'carro', characterId: null, name: 'Carro', x: 300, y: 300, size: 3, image: null, rotation: 90, corpo: { objeto: { id: 'o', src: '', x: 0, y: 0, width: 3 * G, height: 1.5 * G, linkedMapPath: null, mobilia: 'carroModerno' } } }
let fatias: (() => void)[] = []
const pintarTudo = () => { while (fatias.length > 0) fatias.shift()?.() }
let vista: CorpoNaTela | null = null

/** O corpo olhando para `rotation`: a imagem colada e o giro dela na tela; `null` = a mancha. */
function virar(rotation: number, anel: Graphics) {
  vista = sincronizarCorpo(vista, { ...CARRO, rotation }, G, anel, { escala: 1, resolucao: 1 }, { giros: createTokenTurns(), now: 0, animar: false })
  const colada = vista?.desenho.context.instructions.find((i) => i.action === 'texture')
  return colada === undefined ? null : { imagem: colada.data.image.uid, giro: Math.round((Math.atan2(colada.data.transform.b, colada.data.transform.a) * 180) / Math.PI) }
}

beforeEach(async () => {
  await carregarMoveisDoMeioTermo()
  trocarObraNoTeste(true)
  fatias = []
  vista = null
  trocarRasterNoTeste(new RasterDosMoveis({ agendar: (fatia) => fatias.push(fatia) }))
})
afterEach(() => {
  trocarRasterNoTeste(null)
  trocarObraNoTeste()
})

it('vira com a arte de antes até a nova chegar, e depois de um instante parado já tem as quatro', () => {
  const anel = new Graphics()
  new Container().addChild(anel)
  virar(90, anel)
  // Só a primeira imagem ficou pronta: ela serve para qualquer lado.
  for (let i = 0; i < 400 && virar(90, anel) === null; i += 1) fatias.shift()?.()
  const primeira = virar(90, anel)
  expect(primeira).toMatchObject({ giro: 0 })
  expect(virar(180, anel), 'virou antes de a arte nova chegar').not.toBeNull()
  virar(90, anel)
  pintarTudo()
  for (const lado of [180, 270, 0]) expect(virar(lado, anel), `a arte virada para ${lado} já estava pintada`).toMatchObject({ giro: 0 })
})
