import { describe, expect, it } from 'vitest'
import type { JogoDeMesaEstadoMessage, JogoDeMesaMesaMessage } from '../net/protocoloDoJogoDeMesa'
import { receberJogoDeMesa, voltarAPropriaPartida } from './estadoDoJogoDeMesa'

const MESA: JogoDeMesaMesaMessage = {
  type: 'jogoDeMesa.mesa',
  propId: 'mesa-1',
  jogos: [{ id: 'damas', nome: 'Damas', min: 2, max: 2 }],
  convidaveis: [{ ref: 'r1', nome: 'Caio' }],
  mestre: true,
}

const ESTADO: JogoDeMesaEstadoMessage = {
  type: 'jogoDeMesa.estado',
  partida: 'c1',
  jogo: 'damas',
  versao: 1,
  lugar: 0,
  nomes: ['Bia', 'Mestre'],
  vez: 0,
  visao: {},
}

describe('jogo de mesa no jogador', () => {
  it('a mesa abre a escolha; o convite próprio fecha a escolha; o estado da partida fecha o convite e abre a janela', () => {
    let j = receberJogoDeMesa(undefined, MESA)
    expect(j.mesa?.propId).toBe('mesa-1')
    j = receberJogoDeMesa(j, { type: 'jogoDeMesa.convite', convite: 'c1', jogo: 'damas', de: 'Bia', nomes: ['Bia', 'Mestre'], lugar: 0 })
    expect(j.mesa).toBeUndefined()
    expect(j.convites.map((c) => c.convite)).toEqual(['c1'])
    j = receberJogoDeMesa(j, ESTADO)
    expect(j.convites).toEqual([])
    expect(j.partida?.partida).toBe('c1')
    expect(j.aberturas).toBe(1)
  })

  it('convite fechado vira aviso, e o fim encerra a janela sem apagar a partida', () => {
    let j = receberJogoDeMesa(undefined, { type: 'jogoDeMesa.convite', convite: 'c2', jogo: 'domino', de: 'Caio', nomes: ['Caio', 'Bia'], lugar: 1 })
    j = receberJogoDeMesa(j, { type: 'jogoDeMesa.conviteFechado', convite: 'c2', motivo: 'Caio cancelou' })
    expect(j.convites).toEqual([])
    expect(j.aviso).toBe('Caio cancelou')
    j = receberJogoDeMesa(j, ESTADO)
    j = receberJogoDeMesa(j, { type: 'jogoDeMesa.fim', partida: 'c1', motivo: 'a partida foi encerrada pelo mestre' })
    expect(j.partida?.vez).toBeNull()
    expect(j.aviso).toBe('A partida foi encerrada pelo mestre.')
    // Acabada, a partida não prende mais a mesa: o toque volta a perguntar ao host.
    expect(voltarAPropriaPartida(j)).toBeNull()
  })

  it('quem tem lugar numa partida e toca em qualquer mesa volta à dele, com a janela aberta; quem só assiste não', () => {
    const minha = receberJogoDeMesa(receberJogoDeMesa(undefined, MESA), ESTADO)
    const volta = voltarAPropriaPartida(minha)
    expect(volta?.partida?.partida).toBe('c1')
    // A janela remonta: guardada numa pílula, ela abre.
    expect(volta?.aberturas).toBe(minha.aberturas + 1)
    expect(volta?.mesa).toBeUndefined()
    expect(voltarAPropriaPartida(receberJogoDeMesa(undefined, { ...ESTADO, lugar: null }))).toBeNull()
    expect(voltarAPropriaPartida(undefined)).toBeNull()
  })
})
