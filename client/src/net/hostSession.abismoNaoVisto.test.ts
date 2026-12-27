/**
 * ABISMO QUE O JOGADOR NÃO ESTÁ VENDO (0.6.39): o buraco segura o passo visto ou não, mas a recusa 'abismo' contaria que
 * ali, no escuro, há um buraco. Como no objeto e na água: só responde 'abismo' o que está na tela dele; o resto
 * responde 'wall', a mesma da parede que ele não vê. O vão da plataforma é um buraco, e segue a mesma regra.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { validateTokenMove, type TokenMoveOptions } from '../lib/moveValidation'
import type { Abismo, MapData, Prop, Token } from '../types/map'
import type { Plataforma } from '../types/mapa/plataformas'
import { createHostSession } from './hostSession'

const CODE = 'AB12CD'
const HEROI: Token = { id: 'heroi', characterId: null, name: 'heroi', x: 300, y: 460, size: 1, image: null }
const FENDA: Abismo = {
  id: 'fenda',
  pontos: [
    { x: 440, y: 360 },
    { x: 520, y: 360 },
    { x: 520, y: 600 },
    { x: 440, y: 600 },
  ],
}
/** Parada no andar de cima: aqui embaixo é o vão dela. */
const VAO: Plataforma = { id: 'elevador', x: 440, y: 360, largura: 80, altura: 240, paradas: [0, 1], atual: 1, segundos: 3, aparencia: 'madeira' }
const MOINHO: Prop = { id: 'moinho', src: '', x: 600, y: 460, width: 80, height: 80, linkedMapPath: null, mobilia: 'moinho' }
const DO_OUTRO_LADO = { x: 700, y: 460 }

const cena = (extra: Partial<MapData> = {}): MapData => ({ ...createEmptyMap('m', 'M', 25, 25, 40), tokens: [HEROI], abismos: [FENDA], ...extra })

const DENTRO_DA_FENDA = { x: 480, y: 460 }

/** A resposta do mestre ao arrasto até `destino`, com a visão de `raio` px. */
function respostaDoHost(raio: number, map: MapData, destino = DO_OUTRO_LADO, batalha = false): unknown {
  const s = createHostSession({ code: CODE, visionRadius: raio, now: () => 0, getBatalha: () => batalha })
  const welcome = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'heroi')
  s.broadcast(map)
  return s.handleMessage('c1', { type: 'token.move', tokenId: 'heroi', ...destino, reqId: 'r1' }, map).outbound[0]?.msg
}

describe('a recusa do passo não conta o buraco que o jogador não vê', () => {
  it('no mestre: a fenda e o vão da plataforma na névoa respondem como parede; à vista, "abismo"', () => {
    const comVao = cena({ abismos: undefined, plataformas: [VAO] })
    expect(respostaDoHost(90, cena())).toMatchObject({ type: 'token.move.rejected', reason: 'wall' })
    expect(respostaDoHost(90, comVao)).toMatchObject({ type: 'token.move.rejected', reason: 'wall' })
    expect(respostaDoHost(700, cena())).toMatchObject({ type: 'token.move.rejected', reason: 'abismo' })
    expect(respostaDoHost(700, comVao)).toMatchObject({ type: 'token.move.rejected', reason: 'abismo' })
  })

  it('na batalha: a fenda na névoa só para a ficha na beira, como a parede que ele não conhece; à vista, "abismo"', () => {
    expect(respostaDoHost(90, cena(), DENTRO_DA_FENDA, true)).toMatchObject({ type: 'token.move.accepted', x: 420, y: 460 })
    expect(respostaDoHost(700, cena(), DENTRO_DA_FENDA, true)).toMatchObject({ type: 'token.move.rejected', reason: 'abismo' })
  })

  it('com um objeto no mesmo traço, quem responde é o que ele vê; sem a opção, tudo está à vista', () => {
    const arrastar = (map: MapData, opcoes: TokenMoveOptions) => validateTokenMove(map, { playerId: 'p1', tokenId: 'heroi', ...DO_OUTRO_LADO }, { p1: ['heroi'] }, opcoes)
    const dois = cena({ props: [MOINHO] })
    const ve = (abismo: boolean, objeto: boolean): TokenMoveOptions => ({ abismoAVista: () => abismo, objetoAVista: () => objeto })
    expect(arrastar(dois, ve(false, false))).toEqual({ ok: false, reason: 'wall' })
    expect(arrastar(dois, ve(true, false))).toEqual({ ok: false, reason: 'abismo' })
    expect(arrastar(dois, ve(false, true))).toEqual({ ok: false, reason: 'objeto' })
    expect(arrastar(cena(), {})).toEqual({ ok: false, reason: 'abismo' })
  })
})
