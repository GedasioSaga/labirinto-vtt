/**
 * Em batalha a água com "Barra a passagem" (a lava também) e o poço da plataforma que está noutro andar seguram a
 * ficha da jogadora como fora dela: o caminho dá a volta, a casa de dentro é recusada, e o que ela ainda não vê a
 * segura calado, como a parede que ela não conhece. A prévia dela, sobre o recorte de verdade, diz o mesmo que o host.
 */
import { describe, expect, it } from 'vitest'
import type { Agua, MapData, Token } from '../types/map'
import type { Plataforma } from '../types/mapa/plataformas'
import { previaDoPassoEmBatalha } from './batalha/previaDoPasso'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'
import { validateTokenMove, type TokenMoveOptions } from './moveValidation'

const G = 64
const DONO = { p1: ['bia'] }
const casa = (n: number): number => (n + 0.5) * G
const bia: Token = { id: 'bia', characterId: null, name: 'Bia', x: casa(2), y: casa(5), size: 1, image: null }

/** Lava de 3 casas de largura (colunas 5 a 7), da linha `de` à linha `ate`. */
function lava(de: number, ate: number): Agua {
  const [x0, x1, y0, y1] = [5 * G, 8 * G, de * G, ate * G]
  return { id: 'lava', tipo: 'lago', reto: true, cor: '#ff5500', liquido: 'lava', barra: true, pontos: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] }
}
/** A plataforma no 1º andar: no térreo, a área dela (as mesmas casas da lava, de cima a baixo) é um poço. */
const ELEVADOR: Plataforma = { id: 'pl', x: 5 * G, y: 0, largura: 3 * G, altura: 12 * G, paradas: [0, 1], atual: 1, segundos: 3, aparencia: 'madeira' }

function cena(extra: Partial<MapData>): MapData {
  return { ...createEmptyMap('m1', 'Cena', 20, 12, G), tokens: [bia], ...extra }
}
function host(mapa: MapData, coluna: number, linha: number, options: TokenMoveOptions = {}) {
  return validateTokenMove(mapa, { playerId: 'p1', tokenId: 'bia', x: casa(coluna), y: casa(linha) }, DONO, { batalha: { paredesDoJogador: [] }, ...options })
}
function previa(mapa: MapData, coluna: number, linha: number) {
  const { map: recorte } = filterMapForPlayer(mapa, 'p1', DONO, 30 * G)
  const visto = previaDoPassoEmBatalha(recorte, 'bia', { x: casa(coluna), y: casa(linha) })
  return visto.ok ? { ok: true, x: visto.x, y: visto.y, blocos: visto.blocos } : visto
}

describe('água que barra e poço da plataforma em batalha', () => {
  it('a lava de ponta a ponta recusa atravessar e parar dentro; com beira livre o caminho dá a volta', () => {
    const fechada = cena({ aguas: [lava(-1, 13)] })
    for (const coluna of [6, 10]) {
      expect(host(fechada, coluna, 5)).toEqual({ ok: false, reason: 'agua' })
      expect(previa(fechada, coluna, 5)).toEqual({ ok: false, reason: 'agua' })
    }
    // Livre da linha 10 para baixo: 5 blocos até lá, 2 por baixo da lava e 5 para subir, em vez dos 8 em linha reta.
    const aberta = cena({ aguas: [lava(-1, 10)] })
    const volta = { ok: true, x: casa(10), y: casa(5), blocos: 12 }
    expect(host(aberta, 10, 5)).toEqual(volta)
    expect(previa(aberta, 10, 5)).toEqual(volta)
    // Quem já está na lava sai dela, como fora da batalha.
    expect(host({ ...fechada, tokens: [{ ...bia, x: casa(6) }] }, 10, 5)).toMatchObject({ ok: true, x: casa(10) })
  })

  it('o poço da plataforma recusa como o buraco; a secreta não conta que existe', () => {
    const comPoco = cena({ plataformas: [ELEVADOR] })
    expect(host(comPoco, 10, 5)).toEqual({ ok: false, reason: 'abismo' })
    expect(previa(comPoco, 10, 5)).toEqual({ ok: false, reason: 'abismo' })
    expect(host(cena({ plataformas: [{ ...ELEVADOR, secret: true }] }), 10, 5)).toMatchObject({ ok: true, x: casa(10), blocos: 8 })
  })

  it('o que ela não está vendo a para na beira, sem dizer o que é', () => {
    const naBeira = { ok: true, x: casa(4), y: casa(5), blocos: 2 }
    expect(host(cena({ aguas: [lava(-1, 13)] }), 10, 5, { aguaAVista: () => false })).toEqual(naBeira)
    expect(host(cena({ plataformas: [ELEVADOR] }), 10, 5, { batalha: { paredesDoJogador: [], vaosDoJogador: [] } })).toEqual(naBeira)
  })
})
