import { describe, expect, it } from 'vitest'
import { damas } from '../../lib/jogosDeMesa/damas'
import { domino } from '../../lib/jogosDeMesa/domino'
import type { IdDoJogo, JogoDeMesa } from '../../lib/jogosDeMesa/contrato'
import { uno } from '../../lib/jogosDeMesa/uno'
import { xadrez } from '../../lib/jogosDeMesa/xadrez'
import type { JogoDeMesaEstadoMessage } from '../../net/protocoloDoJogoDeMesa'
import { JanelaDoJogoDeMesa } from './JanelaDoJogoDeMesa'
import { montar } from './testeDaMesa'

/** O mestre encerrou, ou a mesa saiu do mapa: o motor ainda tem um lugar na vez, e a janela não pode chamar ninguém. */
function encerrada<E, L, V>(motor: JogoDeMesa<E, L, V>): JogoDeMesaEstadoMessage {
  const e = motor.comecar(2, 7)
  const lugar = motor.vez(e)
  const jogo: IdDoJogo = motor.id
  return { type: 'jogoDeMesa.estado', partida: 'p1', jogo, versao: 3, lugar, nomes: ['Bia', 'Caio'], vez: null, visao: JSON.parse(JSON.stringify(motor.visaoDoLugar(e, lugar))) }
}

describe('partida encerrada pelo mestre', () => {
  it.each([
    ['xadrez', encerrada(xadrez)],
    ['damas', encerrada(damas)],
    ['domino', encerrada(domino)],
    ['uno', encerrada(uno)],
  ])('%s: a mesa diz que acabou, sem "Sua vez", sem ninguém na vez e sem inventar monte vazio', (_, estado) => {
    const tela = montar(<JanelaDoJogoDeMesa estado={estado} onLance={() => undefined} onDesistir={() => undefined} onFechar={() => undefined} />)
    expect(tela.textContent).toContain('Partida encerrada')
    expect(tela.textContent).not.toMatch(/sua vez|joga agora|vez de|acabou:/i)
    expect(tela.querySelectorAll('.un-placa--vez, .un-eu--vez, .jm-assento--vez, .jm-vez--minha, .jm-jogador--vez')).toHaveLength(0)
  })
})
