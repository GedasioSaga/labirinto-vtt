import { expect, it } from 'vitest'
import { lenteDoFundo, quadroDaImagem, type QuadroDoFundo } from './desenhoNoPalco'

const CASA = 64
const MAPA = { largura: 200 * CASA, altura: 200 * CASA, casa: CASA }
/** O mapa inteiro, de canto a canto, num quadrado de `lado` px. */
const inteiroEm = (lado: number, dePassagem: boolean): QuadroDoFundo => ({
  tela: { width: lado, height: lado },
  camera: { x: 0, y: 0, escala: lado / MAPA.largura },
  mapa: MAPA,
  efeito: { tamanho: 62, mexe: 60 },
  dePassagem,
})

/** A lente lê o tamanho da casa em px: na imagem, com mais px, a nuvem saía noutra composição, e o céu chegava a repetir. */
it('a imagem exportada tem a mesma composição da tela, só mais nítida; na tela nada muda', () => {
  const { quadro, k } = quadroDaImagem(inteiroEm(2048, true))
  expect(k).toBeCloseTo(2.048)
  const [daImagem, daTela] = [lenteDoFundo(quadro), lenteDoFundo(inteiroEm(1000, false))]
  expect(daImagem.pxPorCasa).toBeCloseTo(daTela.pxPorCasa)
  expect(daImagem.meio[0]).toBeCloseTo(daTela.meio[0])
  expect(daImagem.meio[1]).toBeCloseTo(daTela.meio[1])
  expect(daImagem.escala).toBe(daTela.escala)

  const naTela = inteiroEm(2048, false)
  expect(quadroDaImagem(naTela)).toEqual({ quadro: naTela, k: 1 })
  // A miniatura de uma cena é menor que a tela: também fica como está.
  expect(quadroDaImagem(inteiroEm(512, true)).k).toBe(1)
})
