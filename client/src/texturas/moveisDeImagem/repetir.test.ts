import { describe, expect, it } from 'vitest'
import { cordaoNoMapa } from '../../lib/mobilia/cordao'
import { temPeNoChao } from '../../regras/sombra/peDoMovel'
import type { ImagemDoPacote } from '../desenhado/movel'
import { repetirImagem } from './repetir'

const PX = 32
const JEITO = { beira: 0.5, modulo: 1 }

/** Um tapete de 4 x 3 casas com um px diferente em cada lugar: a beira tem a cor do lado, o módulo repete. */
function tapete(): ImagemDoPacote {
  const w = 4 * PX
  const h = 3 * PX
  const px = new Uint8ClampedArray(w * h * 4)
  const meiaCasa = PX / 2
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const beira = x < meiaCasa || y < meiaCasa || x >= w - meiaCasa || y >= h - meiaCasa
      px.set(beira ? [200, x < meiaCasa ? 1 : 2, y < meiaCasa ? 1 : 2, 255] : [(x - meiaCasa) % PX, (y - meiaCasa) % PX, 90, 255], (y * w + x) * 4)
    }
  }
  return { w, h, px }
}

describe('o que se estende sem deformar (Cassino, 26/12/2026)', () => {
  it('o tapete de 9 x 5 casas tem mais módulos do mesmo tamanho e a mesma beira', () => {
    const { img, largura, altura } = repetirImagem(tapete(), JEITO, { largura: 4, altura: 3 }, { casasW: 9, casasH: 5 }, PX, PX)
    expect([largura, altura, img.w, img.h]).toEqual([9, 5, 9 * PX, 5 * PX])
    const cor = (casaX: number, casaY: number): number[] => {
      const i = (Math.round(casaY * PX) * img.w + Math.round(casaX * PX)) * 4
      return [...img.px.slice(i, i + 3)]
    }
    for (const coluna of [0, 3, 7]) expect(cor(0.5 + coluna + 0.25, 0.5 + 2 + 0.5), `módulo ${coluna}`).toEqual([8, 16, 90])
    expect([cor(0.1, 0.1), cor(8.9, 4.9)]).toEqual([[200, 1, 1], [200, 2, 2]])
    // Encolhido até não caber módulo nenhum, sobra um: nunca uma imagem vazia.
    expect(repetirImagem(tapete(), JEITO, { largura: 4, altura: 3 }, { casasW: 0.4, casasH: 0.4 }, PX, PX).largura).toBe(2)
  })

  it('o cordão tem um poste em cada ponto clicado e mais nos vãos compridos, com a corda descendo entre eles', () => {
    const casa = 50
    const cordao = cordaoNoMapa(6 * casa, casa, [{ x: 0, y: 0 }, { x: 1, y: 0 }], casa)
    expect(cordao?.postes.map((p) => Math.round(p.x / casa))).toEqual([-3, -1, 1, 3])
    for (const corda of cordao?.cordas ?? []) expect(corda[7].y - corda[0].y).toBeGreaterThan(0.2 * casa)
    // Sem traço (o arquivo de antes, o conjunto salvo) é a reta da caixa; sem tamanho, nada.
    expect(cordaoNoMapa(3 * casa, casa, undefined, casa)?.cordas.length).toBe(1)
    expect(cordaoNoMapa(0, casa, undefined, casa)).toBeNull()
    // A sombra do pé sairia do retrato do estúdio esticado, longe dos postes que o mestre pôs.
    expect(temPeNoChao({ mobilia: 'cordaoDeVeludo' })).toBe(false)
  })
})
