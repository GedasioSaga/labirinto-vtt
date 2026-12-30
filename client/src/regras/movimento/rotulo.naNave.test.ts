/** O NÚMERO DA ALTURA NA NAVE (30/12/2026): um só por nave, encostado no casco em qualquer giro. */
import { expect, it } from 'vitest'
import type { MapData, Token } from '../../types/map'
import { altoDoCorpoNoMeio, medidasDoCorpo, temCorpo, type FichaComCorpo } from '../veiculo/corpo'
import { textoComAltura } from './rotulo'

const G = 50
const nave = (rotation: number): Token & FichaComCorpo => {
  const token: Token = {
    id: 'v', characterId: null, name: 'v', x: 1000, y: 1000, size: 14, rotation, image: null, movimento: { jeito: 'voar', altura: 8 },
    corpo: { objeto: { id: 'o', src: '', x: 0, y: 0, width: 14 * G, height: 7 * G, linkedMapPath: null, mobilia: 'dirigivelDeGuerra' } },
  }
  if (!temCorpo(token)) throw new Error('sem corpo')
  return token
}

it('na tela dela, a ficha a bordo não repete a altura da nave; quem voa sozinha mostra a sua', () => {
  // O mapa dela não traz a lista de quem embarcou: a ficha em cima do casco, na altura dele, é quem vai nele.
  const pessoa = (id: string, x: number): Token => ({ id, characterId: null, name: id, x, y: 1000, size: 1, image: null, movimento: { altura: 8 } })
  const map: Pick<MapData, 'tokens' | 'grid'> = { grid: G, tokens: [nave(0), pessoa('ana', 1000), pessoa('fada', 1900)] }
  expect(map.tokens.map((t) => textoComAltura('', t, map))).toEqual(['▲ 8', '', '▲ 8'])
  expect(textoComAltura('ATORDOADO 2', map.tokens[1], map), 'os selos dela ficam').toBe('ATORDOADO 2')
})

it('girada, o alto do casco é o do fuso, e não o do canto da pegada', () => {
  const { comprimento, largura } = medidasDoCorpo(nave(0), G)
  for (let giro = 0; giro < 360; giro += 10) {
    // Quanto o fuso sobe bem em cima do meio.
    const a = (giro * Math.PI) / 180
    const noMeio = 1 / Math.hypot(Math.cos(a) / (comprimento / 2), Math.sin(a) / (largura / 2))
    const alto = altoDoCorpoNoMeio(nave(giro), G)
    expect(alto, `a ${giro} graus`).toBeGreaterThanOrEqual(noMeio - 1e-6)
    expect(alto - noMeio, `longe do casco a ${giro} graus`).toBeLessThan(0.8 * G)
  }
})
