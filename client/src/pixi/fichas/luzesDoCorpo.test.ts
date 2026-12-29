/**
 * AS LUZES DO VEÍCULO QUE ANDA (28/12/2026): a viatura que virou ficha leva o giroflex junto. A luz mora no giro do corpo, sai com
 * ela e não deixa o relógio rodando sem ninguém.
 */
import { Container, Graphics, Ticker } from 'pixi.js'
import { expect, it } from 'vitest'
import { forcaQueSeVe } from '../../lib/mobilia/luminosos'
import { createTokenTurns } from '../../player/tokenTurn'
import type { LuminosoDoObjeto } from '../../types/mapa/objetos'
import type { Token } from '../../types/map'
import { createTokensRenderer } from '../tokensRenderer'
import { apontarCorpo, sincronizarCorpo, type CorpoNaTela } from './corpoDoVeiculo'

const G = 50
const viatura = (luminoso?: LuminosoDoObjeto): Token => ({
  id: 'viatura', characterId: null, name: 'Viatura', x: 300, y: 300, size: 3.2, image: null, rotation: 90,
  corpo: { objeto: { id: 'o', src: '', x: 0, y: 0, width: 3.2 * G, height: 1.6 * G, linkedMapPath: null, mobilia: 'viaturaDePolicia', ...(luminoso === undefined ? {} : { luminoso }) } },
})

function naMesa() {
  const passos = new Set<() => void>()
  let menosMovimento = false
  let agora = 0
  const movimento = { ticker: { add: (f: () => void) => passos.add(f), remove: (f: () => void) => passos.delete(f) }, reducedMotion: () => menosMovimento, now: () => agora }
  const wrapper = new Container()
  const anel = new Graphics()
  wrapper.addChild(anel)
  let vista: CorpoNaTela | null = null
  return {
    passos, wrapper,
    por(token: Token, vistaDosMoveis?: 'tres-quartos'): CorpoNaTela | null {
      vista = sincronizarCorpo(vista, token, G, anel, { escala: 1, resolucao: 1, vistaDosMoveis, movimento: movimento as never }, { giros: createTokenTurns(), now: 0, animar: false }) // as: só o add e o remove do relógio são usados
      return vista
    },
    quadro(ms: number): void { agora = ms; for (const passo of [...passos]) passo() },
    pedirMenosMovimento(): void { menosMovimento = true },
    luz: () => wrapper.children.find((no) => no.label === 'luzes-do-corpo'),
    lugares: () => wrapper.children.find((no) => no.label === 'luzes-do-corpo')?.children[0]?.children[0]?.children.slice(0, 2).map((l) => [Math.round(l.x), Math.round(l.y)]) ?? [],
    claros: () => wrapper.children.find((no) => no.label === 'luzes-do-corpo')?.children[0]?.children[0]?.children.map((l) => l.alpha) ?? [],
  }
}

it('o giroflex vira com o carro no meio da curva, fica entre a arte e o anel, e apaga quando o mestre desliga', () => {
  const mesa = naMesa()
  const corpo = mesa.por(viatura())
  if (corpo === null) throw new Error('esperava o corpo')
  expect(mesa.wrapper.children.map((no) => no.label)).toEqual(['corpo-do-veiculo', 'luzes-do-corpo', mesa.wrapper.children[2].label])
  apontarCorpo(corpo, Math.PI * 0.8)
  expect(corpo.desenho.rotation).toBeCloseTo(Math.PI * 0.3)
  expect(mesa.luz()?.rotation).toBe(corpo.desenho.rotation)
  expect(mesa.claros().length).toBeGreaterThan(3)
  mesa.por(viatura({ desligado: true }))
  expect([mesa.claros().length, mesa.passos.size]).toEqual([0, 0])
  mesa.por(viatura({ forca: 0.4 }))
  expect(mesa.passos.size).toBe(1)
  // A mesma regra da luz do objeto parado (`forcaQueSeVe`): a fraca acende um pouco mais, para não parecer apagada, e de 50% para cima é a que o mestre pôs.
  const acesa = (forca: number) => { mesa.por(viatura({ forca })); return mesa.luz()?.children[0]?.children[0]?.alpha }
  expect([0.1, 0.4, 0.5, 0.8].map(acesa)).toEqual([0.3, forcaQueSeVe(0.4), 0.5, 0.8])
})

it('em 3/4 a barra acompanha a arte em qualquer ângulo: ela é pintada no quarto de volta mais perto, e a lâmpada sobe nele', () => {
  const mesa = naMesa()
  const em = (rotation: number): number[][] => { mesa.por({ ...viatura(), rotation }, 'tres-quartos'); return mesa.lugares() }
  const [reto, torto, outroQuarto] = [em(180), em(139), em(90)]
  expect(torto).toEqual(reto)
  expect(outroQuarto).not.toEqual(reto)
})

it('anda no relógio, para acesa com menos movimento e larga o relógio quando a ficha sai da tela ou volta ao disco', () => {
  const mesa = naMesa()
  mesa.por(viatura())
  const antes = mesa.claros()
  mesa.quadro(600)
  expect(mesa.claros()).not.toEqual(antes)
  mesa.pedirMenosMovimento()
  mesa.quadro(3000)
  expect(mesa.passos.size).toBe(0)
  expect(mesa.claros().slice(0, 2)).toEqual([0.7, 0.7])

  const outra = naMesa()
  outra.por(viatura())
  outra.wrapper.destroy({ children: true })
  expect(outra.passos.size).toBe(0)
  const terceira = naMesa()
  terceira.por(viatura())
  terceira.por({ ...viatura(), corpo: undefined })
  expect([terceira.passos.size, terceira.luz()]).toEqual([0, undefined])

  // Fechar o mapa: o `app.destroy` do Pixi mata o relógio e só depois o palco. A limpeza do mestre tira a luz dele antes.
  const ticker = new Ticker()
  const palco = new Container()
  const fichas = createTokensRenderer({ ticker, reducedMotion: () => false })
  fichas.draw(palco, [viatura()], G)
  expect(ticker.count).toBe(1)
  fichas.cancelarAnimacoes()
  ticker.destroy()
  expect(() => palco.destroy({ children: true })).not.toThrow()
})
