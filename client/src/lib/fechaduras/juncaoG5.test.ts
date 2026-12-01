import { describe, expect, it } from 'vitest'
import { agirNaFechadura, type PedidoNaFechadura } from '../../net/fechaduraNoHost'
import type { DoorState, Token } from '../../types/map'
import { destravada, fechaduraLida, fechaduraParaOJogador } from './fechadura'
import type { Fechadura, JogadaNaFechadura } from './tipos'

/**
 * G5 das fechaduras (docs/design/fechaduras/PLANO.md, seção "G5"): a trava da
 * Senha por rodadas é da batalha em que pegou. Se ela acaba e outra começa e
 * chega à rodada da trava antes de alguém tentar a porta, a outra não herda a
 * trava: o host dá um id a cada batalha que vê ligar (`hostSession.ts`) e a
 * trava grava o dela.
 */
const WALL = 'w-porta'
const ficha: Token = { id: 'tok-ana', characterId: null, name: 'Ana', x: 0, y: 0, size: 1, image: null, color: '#3cff00', mochila: [] }

/** `batalha` ausente = fora de batalha. */
function pedido(fechadura: Fechadura, jogada: JogadaNaFechadura | null, batalha?: { rodada: number; id: string }): PedidoNaFechadura {
  const door: DoorState = { open: false, locked: true, kind: 'normal', fechadura }
  const naBatalha = batalha === undefined ? {} : { rodada: batalha.rodada, batalha: batalha.id }
  return { wallId: WALL, door, fichas: [ficha], paradas: false, personagens: [], atributosDoSistema: [], jogada, nomeDoJogador: 'Bia', agora: 1000, sorteio: 0.5, ...naBatalha }
}

function fechaduraDepois(r: ReturnType<typeof agirNaFechadura>): Fechadura {
  const nova = r.ok && r.tipo === 'falhou' ? r.aplicado?.fechadura?.fechadura : undefined
  if (nova === undefined) throw new Error(`esperava a fechadura gravada: ${JSON.stringify(r)}`)
  return nova
}

describe('a trava por rodadas é da batalha em que pegou', () => {
  const comRodadas: Fechadura = { tipo: 'senha', dificuldade: 'normal', senha: '0451', travaApos: 1, travaRodadas: 2 }

  it('outra batalha na mesma rodada não herda a trava; a mesma batalha, sim; a trava de antes da G5 segue a rodada', () => {
    const travada = fechaduraDepois(agirNaFechadura(pedido(comRodadas, { resultado: 'senha', senha: '1111' }, { rodada: 3, id: 'batalha-1' })))
    expect(travada.travadaNaBatalha).toBe('batalha-1')
    expect(agirNaFechadura(pedido(travada, null, { rodada: 4, id: 'batalha-1' }))).toEqual({ ok: false, motivo: 'fechadura_travada_por_rodadas' })
    expect(agirNaFechadura(pedido(travada, null, { rodada: 3, id: 'batalha-2' }))).toEqual({ ok: true, tipo: 'entrou' })
    // A trava gravada antes da G5 (sem o id da batalha) segue só a conta da rodada.
    const daG4: Fechadura = { ...comRodadas, erros: 1, travadaNaRodada: 3 }
    expect(agirNaFechadura(pedido(daG4, null, { rodada: 4, id: 'batalha-2' }))).toEqual({ ok: false, motivo: 'fechadura_travada_por_rodadas' })
  })

  it('o id da batalha é só do mestre, volta do disco e sai no destravar', () => {
    const travada: Fechadura = { ...comRodadas, erros: 1, travadaNaRodada: 3, travadaNaBatalha: 'batalha-1' }
    expect(fechaduraLida(JSON.parse(JSON.stringify(travada)))).toEqual(travada)
    // Sem a rodada da trava, o id não tem o que dizer: sai na leitura.
    expect(fechaduraLida({ ...comRodadas, travadaNaBatalha: 'batalha-1' })).toEqual(comRodadas)
    expect(fechaduraParaOJogador(travada)).not.toHaveProperty('travadaNaBatalha')
    expect(destravada(travada)).toEqual(comRodadas)
  })
})
