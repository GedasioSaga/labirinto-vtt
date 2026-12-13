// @vitest-environment node
/**
 * 0.6.39, A FICHA RENOMEADA NO MEIO DA LUTA: a carta guarda o nome do token na inclusão. O mestre que muda o nome da ficha
 * de um jogador com a luta aberta não a disfarçou: o colega segue com a equipe, a ficha e o lado dela na tela. O disfarce
 * é o nome da tela diferente do nome que a ficha tem AGORA no mapa. Pela ponte, nas duas batalhas, com o mundo do mestre.
 */
import { describe, expect, it } from 'vitest'
import { lutaDragonBall, lutaOnePiece } from './lutaPelaPonte.testkit'

const daBia = (carta: object) => expect.objectContaining({ tokenId: 't_bia', ...carta })
const comCarta = (carta: object) => ({ estado: { cartas: expect.arrayContaining([daBia(carta)]) } })
const comAliados = (ids: string[]) => ({ personagens: ids.map((id) => expect.objectContaining({ id })) })

describe.each([['One Piece', 'batalha', lutaOnePiece], ['Dragon Ball', 'batalhaDBT', lutaDragonBall]] as const)('a ficha renomeada com a luta aberta, %s', (_sistema, rota, abrir) => {
  it('o colega continua colega: o lado e a ficha dele ficam, com o nome novo', async () => {
    const { mudar, saidas } = await abrir()
    expect(saidas(`${rota}.estado`).at(-1)).toMatchObject(comCarta({ nome: 'Yume', lado: 'aliado' }))
    mudar('t_bia', { name: 'Yume, a Alada' })
    expect(saidas(`${rota}.estado`).at(-1)).toMatchObject(comCarta({ nome: 'Yume, a Alada', lado: 'aliado', personagemId: 'p_bia' }))
    expect(saidas(`${rota}.aliados`).at(-1)).toMatchObject(comAliados(['p_bia']))
  })

  it('o disfarce posto com a luta aberta vale, e o nome novo não o desfaz', async () => {
    const { mudar, saidas } = await abrir()
    mudar('t_bia', { name: 'Yume, a Alada', publicName: 'Mercador' })
    expect(saidas(`${rota}.estado`).at(-1)).toMatchObject(comCarta({ nome: 'Mercador', lado: 'outro' }))
    expect(saidas(`${rota}.aliados`).at(-1)).toMatchObject(comAliados([]))
    expect(JSON.stringify([saidas(`${rota}.estado`).at(-1), saidas(`${rota}.aliados`).at(-1)])).not.toMatch(/Yume|p_bia/)
  })
})
