/**
 * JOGOS DE MESA — a fronteira do protocolo (docs/design/jogos-de-mesa/PLANO.md
 * §4). Do jogador, tudo passa por `parsePlayerMessage` e o lance só tem
 * inteiros; do host, a visão e os lances do motor só passam pelo teto.
 */
import { describe, expect, it } from 'vitest'
import { parsePlayerMessage } from './protocol'
import {
  JOGO_DE_MESA_CONVIDADOS_MAX,
  JOGO_DE_MESA_ID_MAX,
  JOGO_DE_MESA_LANCES_MAX,
  JOGO_DE_MESA_REF_DO_MESTRE,
  JOGO_DE_MESA_VISAO_NOS_MAX,
  parseJogoDeMesaHostMessage,
} from './protocoloDoJogoDeMesa'

describe('jogoDeMesa: do jogador para o host', () => {
  it('as oito mensagens válidas passam por parsePlayerMessage, só com os campos conhecidos', () => {
    const validas = [
      { type: 'jogoDeMesa.abrir', propId: 'p1' },
      { type: 'jogoDeMesa.desafiar', propId: 'p1', jogo: 'damas', convidados: ['c1', JOGO_DE_MESA_REF_DO_MESTRE], reqId: 'r1' },
      { type: 'jogoDeMesa.cancelar', convite: 'cv1' },
      { type: 'jogoDeMesa.responder', convite: 'cv1', aceito: false },
      { type: 'jogoDeMesa.lance', partida: 'pt1', versao: 7, indice: 0 },
      { type: 'jogoDeMesa.desistir', partida: 'pt1' },
      { type: 'jogoDeMesa.assistir', propId: 'p1' },
      { type: 'jogoDeMesa.sair', partida: 'pt1' },
    ]
    for (const valida of validas) expect(parsePlayerMessage({ ...valida, extra: { lixo: 1 } })).toEqual(valida)
  })

  it('índice negativo, quebrado ou texto, versão torta e convidados demais ou repetidos e robôs fora da conta voltam null', () => {
    const lance = { type: 'jogoDeMesa.lance', partida: 'pt1', versao: 7, indice: 0 }
    const desafio = { type: 'jogoDeMesa.desafiar', propId: 'p1', jogo: 'xadrez', convidados: ['c1'], reqId: 'r1' }
    const tortas = [
      { ...lance, indice: -1 },
      { ...lance, indice: '3' },
      { ...lance, indice: 1.5 },
      { ...lance, indice: JOGO_DE_MESA_LANCES_MAX },
      { ...lance, versao: -1 },
      { ...lance, versao: '7' },
      { ...desafio, convidados: Array.from({ length: JOGO_DE_MESA_CONVIDADOS_MAX + 1 }, (_, i) => `c${i}`) },
      { ...desafio, robos: -1 },
      { ...desafio, robos: 9 },
      { ...desafio, convidados: ['c1', 'c1'] },
      { ...desafio, convidados: 'c1' },
      { ...desafio, jogo: 'poquer' },
      { ...desafio, propId: 'x'.repeat(JOGO_DE_MESA_ID_MAX + 1) },
      { type: 'jogoDeMesa.responder', convite: 'cv1', aceito: 'sim' },
      { type: 'jogoDeMesa.abrir', propId: '' },
    ]
    for (const torta of tortas) expect(parsePlayerMessage(torta)).toBeNull()
  })
})

describe('jogoDeMesa: do host para o jogador', () => {
  it('o estado do lugar da vez passa inteiro; visão acima do teto ou lugar fora dos nomes derrubam a mensagem; lances acima do teto saem sozinhos', () => {
    const estado = {
      type: 'jogoDeMesa.estado',
      partida: 'pt1',
      jogo: 'damas',
      versao: 3,
      lugar: 0,
      nomes: ['Bia', 'Mestre'],
      vez: 0,
      visao: { casas: [null, 'c', 'e'], vez: 0, ultimo: null },
      lances: [{ caminho: ['c3', 'd4'] }],
    }
    expect(parseJogoDeMesaHostMessage(estado)).toEqual(estado)
    const quemAssiste = { ...estado, lugar: null, lances: undefined, resultado: { vencedores: [1], empate: false, motivo: 'desistência' } }
    expect(parseJogoDeMesaHostMessage(quemAssiste)).toEqual({ ...estado, lugar: null, lances: undefined, resultado: quemAssiste.resultado })

    const visaoGrande = { casas: Array.from({ length: JOGO_DE_MESA_VISAO_NOS_MAX }, () => null) }
    expect(parseJogoDeMesaHostMessage({ ...estado, visao: visaoGrande })).toBeNull()
    // Fase 2 da arrumação (leitor tolerante): os lances são opcionais; acima do teto saem com aviso e o estado chega.
    expect(parseJogoDeMesaHostMessage({ ...estado, lances: Array.from({ length: JOGO_DE_MESA_LANCES_MAX + 1 }, () => ({ caminho: [] })) })).toEqual({ ...estado, lances: undefined })
    expect(parseJogoDeMesaHostMessage({ ...estado, lugar: 2 })).toBeNull()
  })
})
