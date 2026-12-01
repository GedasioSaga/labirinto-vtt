import { describe, expect, it } from 'vitest'
import { SISTEMA_DRAGON_BALL } from '../dbt/sistemaDragonBall'
import { novoPersonagem } from '../personagem'
import { SISTEMA_ONE_PIECE } from '../sistemaOnePiece'
import { agirNaFechadura } from '../../net/fechaduraNoHost'
import type { Token } from '../../types/map'
import { ajudaDaFicha, alargarDoAtributo } from './atributo'
import { jogadaLida } from './fechadura'
import type { Fechadura } from './tipos'

/**
 * G3 das fechaduras (docs/design/fechaduras/PLANO.md, tabela da G2): a escala
 * pelo rank quando o sistema tem tabela, a ficha Dragon Ball que também ajuda
 * e o host que confere o alargar que a tela usou.
 */

const ARROMBAR: Fechadura = { tipo: 'arrombar', dificuldade: 'normal' }

function fichaOnePiece(forca: number) {
  const ficha = novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Lara')
  return { ...ficha, atributos: { ...ficha.atributos, forca } }
}

describe('a escala do atributo (G3)', () => {
  it('com tabela de rank: 2,5% por rank, até 25% (One Piece: Força 30 é R1, 160 é R4, 3000 é R10)', () => {
    const atributos = SISTEMA_ONE_PIECE.atributos
    expect(ajudaDaFicha(ARROMBAR, fichaOnePiece(30), atributos)).toEqual({ nome: 'Força', valor: 30, rank: 1, alargar: 0.025 })
    expect(ajudaDaFicha(ARROMBAR, fichaOnePiece(160), atributos)?.alargar).toBeCloseTo(0.1)
    expect(ajudaDaFicha(ARROMBAR, fichaOnePiece(3000), atributos)?.alargar).toBeCloseTo(0.25)
  })

  it('sem tabela: 1 ponto = 1%, cortado no teto; sem ficha, nada', () => {
    const semTabela = [{ id: 'for', nome: 'Força', abreviacao: 'FOR' }]
    const ficha = { atributos: { for: 40 }, modificadoresDosAtributos: {} }
    expect(ajudaDaFicha(ARROMBAR, ficha, semTabela)).toEqual({ nome: 'Força', valor: 40, rank: null, alargar: 0.25 })
    expect(ajudaDaFicha(ARROMBAR, { atributos: { for: 12 }, modificadoresDosAtributos: {} }, semTabela)?.alargar).toBeCloseTo(0.12)
    expect(alargarDoAtributo(null)).toBe(0)
  })

  it('a ficha Dragon Ball ajuda: a Agilidade e a Percepção de padrão valem a Destreza e a Sabedoria; o nome que o mestre escreveu vale só ele', () => {
    const base = novoPersonagem(SISTEMA_DRAGON_BALL, 'jogador', 'Goku')
    const ficha = { ...base, atributos: { ...base.atributos, des: 14, sab: 11, for: 18 } }
    const atributos = SISTEMA_DRAGON_BALL.atributos
    expect(ajudaDaFicha({ tipo: 'lockpick', dificuldade: 'normal' }, ficha, atributos)).toEqual({ nome: 'Destreza', valor: 14, rank: null, alargar: 0.14 })
    expect(ajudaDaFicha({ tipo: 'cofre', dificuldade: 'normal' }, ficha, atributos)?.nome).toBe('Sabedoria')
    expect(ajudaDaFicha(ARROMBAR, ficha, atributos)?.valor).toBe(18)
    expect(ajudaDaFicha({ tipo: 'lockpick', dificuldade: 'normal', atributo: 'Agilidade' }, ficha, atributos)).toBeNull()
  })
})

describe('o host confere o alargar que a tela usou (G3)', () => {
  const token: Token = { id: 'tok-lara', characterId: null, name: 'Lara', x: 0, y: 0, size: 1, image: null, color: '#3cff00' }
  const lara = fichaOnePiece(160)
  const comFicha: Token = { ...token, characterId: lara.id }
  const pedido = (alargar: number | undefined, fichas: Token[] = [comFicha]) =>
    agirNaFechadura({
      wallId: 'w1',
      door: { open: false, locked: true, kind: 'normal', fechadura: ARROMBAR },
      fichas,
      paradas: false,
      personagens: [lara],
      atributosDoSistema: SISTEMA_ONE_PIECE.atributos,
      jogada: { resultado: 'venceu', ...(alargar === undefined ? {} : { alargar }) },
      nomeDoJogador: 'Bia',
      agora: 1000,
      sorteio: 0.5,
    })

  it('o alargar igual ao da ficha (ou menor, ou nenhum) abre', () => {
    expect(pedido(0.1)).toMatchObject({ ok: true, tipo: 'abriu' })
    expect(pedido(0.05)).toMatchObject({ ok: true, tipo: 'abriu' })
    expect(pedido(undefined)).toMatchObject({ ok: true, tipo: 'abriu' })
  })

  it('a tela que usou mais do que a ficha dá é recusada; o boneco sem ficha não tem atributo', () => {
    expect(pedido(0.25)).toEqual({ ok: false, motivo: 'atributo_nao_confere' })
    expect(pedido(0.1, [token])).toEqual({ ok: false, motivo: 'atributo_nao_confere' })
  })

  it('o fio leva o alargar do venceu; o que não é número sai', () => {
    expect(jogadaLida({ resultado: 'venceu', alargar: 0.1 })).toEqual({ resultado: 'venceu', alargar: 0.1 })
    expect(jogadaLida({ resultado: 'venceu', alargar: 'muito' })).toEqual({ resultado: 'venceu' })
    expect(jogadaLida({ resultado: 'venceu', alargar: Number.NaN })).toEqual({ resultado: 'venceu' })
  })
})
