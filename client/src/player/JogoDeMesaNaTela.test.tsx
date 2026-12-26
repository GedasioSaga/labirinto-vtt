import { act } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { damas } from '../lib/jogosDeMesa/index'
import { botaoComTexto, clicar, montar, trocar } from '../minigames/mesa/testeDaMesa'
import type { ChatEntry } from '../net/protocol'
import type { JogoDeMesaDoJogador } from './estadoDoJogoDeMesa'
import { irAsPistas } from './verbetesNaTela'
import { JogoDeMesaNaTela, type AcoesDoJogoDeMesa, type ConversaNaPartida } from './JogoDeMesaNaTela'

/**
 * O SELO DO CHAT NA PARTIDA (24/12/2026): a janela larga cobre a aba Chat, e a fala do mestre chegava sem sinal. O botão
 * da janela conta o que chegou desde que ela abriu, e o clique guarda a janela e abre a conversa.
 */

const ACOES: AcoesDoJogoDeMesa = {
  assistirMesaDeJogo: () => true,
  desafiarNaMesa: () => true,
  cancelarConviteDeMesa: () => true,
  responderConviteDeMesa: () => true,
  chamarParaConviteDeMesa: () => true,
  jogarNaMesa: () => true,
  desistirNaMesa: () => true,
  fecharPartidaDeMesa: () => {},
  fecharEscolhaDeMesa: () => {},
}

const inicio = damas.comecar(2, 1)
const JOGO: JogoDeMesaDoJogador = {
  convites: [],
  aberturas: 1,
  partida: { type: 'jogoDeMesa.estado', partida: 'p1', jogo: 'damas', versao: 0, lugar: 1, nomes: ['Bia', 'Ana'], vez: 0, visao: JSON.parse(JSON.stringify(damas.visaoDoLugar(inicio, 1))) },
}

const fala = (id: string, from: string, fromMaster?: true): ChatEntry => ({ id, at: 1, from, text: 'oi', mentions: [], ...(fromMaster === undefined ? {} : { fromMaster }) })

describe('o selo do chat na janela da partida', () => {
  it('conta a fala do mestre que chega com a janela aberta, não conta a dela, e o clique abre a conversa', () => {
    const aoAbrir = vi.fn()
    const tela = (cena: ChatEntry[], conversa: Partial<ConversaNaPartida> = {}) => (
      <JogoDeMesaNaTela jogo={JOGO} eu="Ana" acoes={ACOES} conversa={{ log: { cena, global: [] }, sussurros: [], naTela: null, aoAbrir, ...conversa }} />
    )
    const antiga = fala('m1', 'Mestre', true)
    const onde = montar(tela([antiga]))
    expect(botaoComTexto(onde, 'Abrir o chat')).toBeDefined()

    const depois = [antiga, fala('m2', 'Mestre', true), fala('m3', 'Ana'), fala('m4', 'Bia')]
    trocar(tela(depois))
    const botao = botaoComTexto(onde, 'Abrir o chat: 2 falas novas')
    expect(botao?.textContent).toBe('Chat2')
    clicar(botao)
    // No canal da fala que acendeu o selo, e não onde a conversa estava.
    expect(aoAbrir).toHaveBeenCalledWith('cena')
    // A janela virou pílula, a conversa está à vista: nada mais por ler.
    expect(onde.querySelector('.jm-pilula')).not.toBeNull()
    trocar(tela(depois, { naTela: 'cena' }))
    expect(onde.textContent).not.toContain('Chat')

    // Reaberta, a janela volta a cobrir a aba: a fala seguinte acende, mesmo com a aba Chat escolhida.
    clicar(onde.querySelector('.jm-pilula'))
    trocar(tela([...depois, fala('m5', 'Mestre', true)], { naTela: 'cena' }))
    expect(botaoComTexto(onde, 'Abrir o chat: 1 fala nova')).toBeDefined()
  })
})

describe('o "Ver" do aviso das pistas novas com a partida aberta', () => {
  it('guarda a janela na pílula, para a aba Lugares não abrir atrás dela', () => {
    act(() => irAsPistas())
    const onde = montar(<JogoDeMesaNaTela jogo={JOGO} eu="Ana" acoes={ACOES} />)
    // Um pedido de antes da partida não a esconde.
    expect(onde.querySelector('.jm-pilula')).toBeNull()
    act(() => irAsPistas())
    expect(onde.querySelector('.jm-pilula')).not.toBeNull()
  })
})
