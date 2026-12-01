import { describe, expect, it } from 'vitest'
import { agirNaFechadura, type PedidoNaFechadura } from '../../net/fechaduraNoHost'
import type { DoorState, Token } from '../../types/map'
import { fechaduraLida, fechaduraParaOJogador } from './fechadura'
import type { Fechadura, JogadaNaFechadura } from './tipos'

/**
 * G4 das fechaduras (docs/design/fechaduras/PLANO.md, seção "G4"): a trava da
 * Senha por rodadas da batalha (a por tempo é da G2, `juncaoG2.test.ts`).
 */
const WALL = 'w-porta'
const ficha: Token = { id: 'tok-ana', characterId: null, name: 'Ana', x: 0, y: 0, size: 1, image: null, color: '#3cff00', mochila: [] }

/** `rodada` ausente = fora de batalha. */
function pedido(fechadura: Fechadura, jogada: JogadaNaFechadura | null, rodada?: number): PedidoNaFechadura {
  const door: DoorState = { open: false, locked: true, kind: 'normal', fechadura }
  return { wallId: WALL, door, fichas: [ficha], paradas: false, personagens: [], atributosDoSistema: [], jogada, nomeDoJogador: 'Bia', agora: 1000, sorteio: 0.5, ...(rodada === undefined ? {} : { rodada }) }
}

function fechaduraDepois(r: ReturnType<typeof agirNaFechadura>): Fechadura {
  const nova = r.ok && r.tipo === 'falhou' ? r.aplicado?.fechadura?.fechadura : undefined
  if (nova === undefined) throw new Error(`esperava a fechadura gravada: ${JSON.stringify(r)}`)
  return nova
}

function textoDe(r: ReturnType<typeof agirNaFechadura>): string | null {
  return r.ok && r.tipo === 'falhou' ? r.texto : null
}

describe('a Senha trava por rodadas da batalha', () => {
  const comRodadas: Fechadura = { tipo: 'senha', dificuldade: 'normal', senha: '0451', travaApos: 1, travaRodadas: 2 }

  it('na batalha trava por N rodadas e volta cheia depois; a batalha que acaba leva a trava; fora dela, trava até o mestre', () => {
    const errou = agirNaFechadura(pedido(comRodadas, { resultado: 'senha', senha: '1111' }, 3))
    expect(textoDe(errou)).toBe('Senha errada. A fechadura travou por 2 rodadas.')
    const travada = fechaduraDepois(errou)
    expect(travada.travadaNaRodada).toBe(3)
    expect(agirNaFechadura(pedido(travada, null, 3))).toEqual({ ok: false, motivo: 'fechadura_travada_por_rodadas' })
    expect(agirNaFechadura(pedido(travada, null, 4))).toEqual({ ok: false, motivo: 'fechadura_travada_por_rodadas' })
    expect(agirNaFechadura(pedido(travada, null, 5))).toEqual({ ok: true, tipo: 'entrou' })
    // Passaram as rodadas: a senha certa abre, e a errada trava de novo a partir da rodada de agora.
    expect(agirNaFechadura(pedido(travada, { resultado: 'senha', senha: '0451' }, 5)).ok).toBe(true)
    expect(fechaduraDepois(agirNaFechadura(pedido(travada, { resultado: 'senha', senha: '2222' }, 6))).travadaNaRodada).toBe(6)
    // A batalha acabou (ou outra começou da rodada 1): as rodadas daquela não contam mais.
    expect(agirNaFechadura(pedido(travada, null))).toEqual({ ok: true, tipo: 'entrou' })
    expect(agirNaFechadura(pedido(travada, null, 1))).toEqual({ ok: true, tipo: 'entrou' })
    // Fora da batalha não passam rodadas: trava até o mestre destravar, e o texto diz isso.
    const foraDaBatalha = agirNaFechadura(pedido(comRodadas, { resultado: 'senha', senha: '1111' }))
    expect(textoDe(foraDaBatalha)).toBe('Senha errada. A fechadura travou.')
    const semRodada = fechaduraDepois(foraDaBatalha)
    expect(semRodada.travadaNaRodada).toBeUndefined()
    expect(agirNaFechadura(pedido(semRodada, null, 9))).toEqual({ ok: false, motivo: 'fechadura_travada' })
  })

  it('as rodadas e a rodada da trava são só do mestre, voltam do disco, e não andam junto com o tempo', () => {
    const travada: Fechadura = { ...comRodadas, erros: 1, travadaNaRodada: 3 }
    expect(fechaduraLida(JSON.parse(JSON.stringify(travada)))).toEqual(travada)
    expect(fechaduraLida({ ...travada, travaRodadas: 0, travadaNaRodada: 0 })).toEqual({ ...comRodadas, erros: 1, travaRodadas: undefined })
    // Um arquivo à mão com as duas: vale o tempo (o editor só deixa uma).
    expect(fechaduraLida({ ...travada, travaS: 30 })?.travaRodadas).toBeUndefined()
    const doJogador = fechaduraParaOJogador(travada)
    expect(doJogador).not.toHaveProperty('travaRodadas')
    expect(doJogador).not.toHaveProperty('travadaNaRodada')
  })
})
