/**
 * O volante na tela dela (V2 dos veículos, 26/12/2026): o que se lê quando não há botão, e o recado que não sobrevive à mudança
 * que o desmente. O estado passa pela conexão de verdade.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { VolanteDela } from '../../net/protocoloDoVolante'
import { criarVolanteNaConexao } from '../conexao/volanteNaConexao'
import type { PlayerState } from '../conexao/estado'
import { VolanteDaJogadora } from './VolanteDaJogadora'

let caixa: HTMLDivElement
let raiz: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
})
afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
})

function tela(paused = false) {
  const jogando: PlayerState = { status: 'playing', rev: 1, sceneEpoch: 0 }
  const ctx = {
    state: jogando,
    setState: (patch: Partial<PlayerState>): void => {
      ctx.state = { ...ctx.state, ...patch }
    },
    send: () => true,
  }
  const { despacharVolante, pedidosDoVolante } = criarVolanteNaConexao(ctx)
  const chega = (data: Record<string, unknown>): void => {
    despacharVolante(data)
    const volante = ctx.state.volante
    if (volante !== undefined) act(() => raiz.render(<VolanteDaJogadora volante={volante} paused={paused} connection={{ ...pedidosDoVolante, pegarCanhao: () => false }} />))
  }
  return {
    estado: (volante: VolanteDela) => chega({ type: 'volante.estado', volante }),
    nao: (motivo: string) => chega({ type: 'volante.nao', motivo }),
    linhas: () => [...caixa.querySelectorAll('.pp-veiculo__rotulo, .lb-volante-dela__espera')].map((e) => e.textContent),
    botoes: () => [...caixa.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? b.textContent),
    recado: () => caixa.querySelector('.lb-volante-dela__recado')?.textContent,
  }
}

it('lá dentro e longe, ela lê para onde ir em vez de só "Ninguém no leme"; quem oferece lê que ofereceu, e quem pede, que pediu', () => {
  const t = tela()
  const longe: [Partial<VolanteDela>, string[]][] = [
    [{ leme: 'vago', timao: true, pilotaDaqui: true }, ['Ninguém no leme', 'Chegue perto do timão para pegar o leme']],
    [{ leme: 'alguem', nome: 'Tomé', timao: true, pilotaDaqui: true }, ['Tomé no leme', 'Chegue perto do timão para pedir o leme']],
    [{ leme: 'vago', pilotaDaqui: true }, ['Ninguém dirige', 'Chegue perto de onde se pilota para pegar o volante']],
    [{ leme: 'vago' }, ['Ninguém dirige', 'Daqui de dentro não se pilota: para dirigir, saia']],
  ]
  for (const [volante, lido] of longe) {
    t.estado({ lugar: 'dentro', leme: 'vago', ...volante })
    expect(t.linhas()).toEqual(lido)
    expect(t.botoes()).toEqual([])
  }
  // Encostada, o botão toma o lugar da dica.
  t.estado({ lugar: 'dentro', leme: 'vago', timao: true, alcanca: true })
  expect([t.linhas(), t.botoes()]).toEqual([['Ninguém no leme'], ['Pegar o leme']])

  t.estado({ lugar: 'dentro', leme: 'alguem', timao: true, alcanca: true, pedi: { faltaS: 30 } })
  expect(t.linhas()).toEqual(['Alguém no leme', 'Pedido feito, esperando resposta · 30 s'])
  t.estado({ lugar: 'fora', leme: 'eu', timao: true, oferecer: true, pedi: { faltaS: 30 } })
  expect(t.linhas()).toEqual(['Você no leme', 'Leme oferecido, esperando alguém aceitar · 30 s'])
})

it('com a cena em pausa, quem pilota lê que o jogo está em pausa, e quem só vai junto também; botão nenhum', () => {
  const t = tela(true)
  const pausada: [VolanteDela, string[]][] = [
    [{ lugar: 'fora', leme: 'eu', timao: true, oferecer: true }, ['Você no leme', 'O jogo está em pausa: espere para pilotar']],
    [{ lugar: 'fora', leme: 'alguem', nome: 'Tomé' }, ['Tomé dirige', 'O jogo está em pausa: espere para pedir o volante']],
    [{ lugar: 'dentro', leme: 'vago', timao: true, pilotaDaqui: true }, ['Ninguém no leme', 'O jogo está em pausa: espere para pegar o leme']],
    // Dali não se pilota nem sem a pausa: só o motivo, sem prometer nada.
    [{ lugar: 'dentro', leme: 'vago' }, ['Ninguém dirige', 'O jogo está em pausa']],
  ]
  for (const [volante, lido] of pausada) {
    t.estado(volante)
    expect([t.linhas(), t.botoes()]).toEqual([lido, []])
  }
})

it('o recado some quando o leme troca de mão, e fica enquanto só o pedido dela caiu', () => {
  const t = tela()
  const pedindo: VolanteDela = { lugar: 'dentro', leme: 'alguem', timao: true, alcanca: true, pedi: { faltaS: 20 } }
  t.estado(pedindo)
  t.nao('agoraNao')
  t.estado({ lugar: 'dentro', leme: 'alguem', timao: true, alcanca: true })
  expect(t.recado()).toBe('Agora não: o lugar continua ocupado')
  // O mestre recusou e, logo depois, a pôs no leme.
  t.estado({ lugar: 'fora', leme: 'eu', timao: true })
  expect([t.linhas(), t.recado()]).toEqual([['Você no leme'], ''])
  // O próximo "não" aparece de novo.
  t.nao('indisponivel')
  expect(t.recado()).toBe('Isso já mudou. Olhe de novo quem dirige')
})
