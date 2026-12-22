import { expect, it, vi } from 'vitest'
import { CanvasTextMetrics, Container, Graphics } from 'pixi.js'
import { molduraDaFicha } from '../lib/molduras'
import { criarCampoNoJogador } from '../player/campoNoJogador'
import { createTokenView } from '../player/PlayerView'
import type { MarcaDaFichaNoCampo } from '../lib/batalha/marcasNoCampo'
import type { Token } from '../types/map'
import type { FichasNaCena } from '../types/mapa/visualDasFichas'
import { MOLDURA_LABEL } from './fichas/moldura/vistaDaMoldura'
import { createTokensRenderer } from './tokensRenderer'

vi.mock('@tauri-apps/api/core', () => ({ convertFileSrc: (path: string) => `mocked://${path}` }))

const GRADE = 64
const FOTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
const ficha = (extra: Partial<Token> = {}): Token => ({ id: 'a', characterId: null, name: 'a', x: 100, y: 100, size: 1, image: null, imageData: FOTO, ...extra })
const LADO: MarcaDaFichaNoCampo = { lado: { cor: '#3b82f6', forma: 'ponto' }, anel: null, alvo: null }
const LATAO: FichasNaCena = { ligado: true, moldura: 'latao', grossura: 100, sai: 40 }

/** As peças do invólucro, de baixo para cima, e quantos traços há no anel. */
function desenhada(renderer: ReturnType<typeof createTokensRenderer>, container: Container, token: Token, cena?: FichasNaCena, marca?: MarcaDaFichaNoCampo) {
  const campo = marca === undefined ? undefined : new Map([[token.id, marca]])
  const aparencia = cena === undefined ? undefined : { moldura: (t: Token) => molduraDaFicha(cena, t), segundas: new Map() }
  renderer.draw(container, [token], GRADE, null, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, campo, aparencia)
  const wrapper = container.children[0]
  if (!(wrapper instanceof Container)) throw new Error('sem invólucro')
  const aro = wrapper.children.findIndex((peca) => peca.label === MOLDURA_LABEL)
  const pecas = wrapper.children.filter((peca) => peca instanceof Graphics && peca.context.instructions.some((i) => i.action === 'stroke'))
  return { pecas: wrapper.children.length, aro, tracos: pecas.length }
}

// O sinal do lado mede o nome, e aqui não há canvas 2d para medir.
vi.spyOn(CanvasTextMetrics, 'measureText').mockReturnValue({ width: 10, height: 12 } as CanvasTextMetrics)

it('nos dois lados, a moldura troca o aro liso; sem ela, desligada, no lado da batalha ou na ficha que não quer, o desenho é o de antes', () => {
  const renderer = createTokensRenderer()
  const container = new Container()
  const antes = desenhada(renderer, container, ficha())
  expect(antes).toMatchObject({ aro: -1, tracos: 1 })

  const com = desenhada(renderer, container, ficha(), LATAO)
  expect(com.aro, 'o aro desenhado entrou').toBeGreaterThan(0)
  expect(com.tracos, 'o traço liso saiu').toBe(0)

  // Cada um destes volta ao de antes, peça por peça, no MESMO invólucro.
  expect(desenhada(renderer, container, ficha(), { ...LATAO, ligado: false })).toEqual(antes)
  desenhada(renderer, container, ficha(), LATAO)
  expect(desenhada(renderer, container, ficha({ moldura: { id: 'nenhuma' } }), LATAO)).toEqual(antes)
  desenhada(renderer, container, ficha(), LATAO)
  expect(desenhada(renderer, container, ficha(), LATAO, LADO).aro, 'o lado toma o lugar').toBe(-1)
  // E a escolha da ficha vale sobre a da cena sem moldura.
  expect(desenhada(renderer, container, ficha({ moldura: { id: 'osso' } }), { ligado: true }).aro).toBeGreaterThan(0)

  // Na tela dela é igual, pela moldura pronta que veio no recorte: a batalha a tira, e o fim da batalha a devolve.
  const dela = createTokenView(ficha({ molduraNaTela: { id: 'latao', grossura: 100, sai: 40 } }), GRADE, true)
  const comAro = () => dela.wrapper.children.some((peca) => peca.label === MOLDURA_LABEL)
  const campo = criarCampoNoJogador()
  expect(comAro()).toBe(true)
  campo.sincronizar({ fichas: new Map([['a', LADO]]), quemAge: null, fios: [] }, new Map([['a', dela]]), GRADE, true)
  expect(comAro(), 'dela: o lado toma o lugar').toBe(false)
  campo.sincronizar(null, new Map([['a', dela]]), GRADE, true)
  expect(comAro(), 'dela: a moldura volta').toBe(true)
  expect(createTokenView(ficha(), GRADE, true).moldura, 'sem moldura no recorte').toBeNull()
})
