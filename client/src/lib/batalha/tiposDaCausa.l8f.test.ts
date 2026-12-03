// @vitest-environment node
/**
 * L8f do laboratório ("Ficou da L8e" (g), o recorte B9b (h) do balanceador): o golpe montado que causa Queimadura tem o tipo
 * Fogo (e o Choque, Eletricidade). `pecasDoCartao` já troca o `golpe` pelos selos, então a causa sai da mecânica crua
 * (`tiposDaCausaDoCartao`, a mesma conta do motor em `tiposDoGolpe` e do robô em `tiposDoGolpeDoRobo`).
 */
import { describe, expect, it } from 'vitest'
import { ficha } from './fichasDaFatiaB.testkit'
import { tiposDaCausaDoCartao } from './golpe'
import { REGRA_DE_PARTIDA } from './mecanica/modelo'
import { comDano, tecnica } from '../laboratorio/personas.testkit'

const DONO = ficha('Piromante', { forca: 10, espirito: 40 }, { hp: 300, sp: 100, escudo: 0 }, {})

describe('L8f (g): o tipo do dano pelo que o golpe causa', () => {
  it('a Lâmina que causa Queimadura e Choque bate Fogo e Eletricidade; a que não causa nada fica sem tipo', () => {
    const lamina = tecnica('Lâmina Ardente', DONO, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 60), golpe: { causa: [{ tipo: 'queimadura', regra: { ...REGRA_DE_PARTIDA.queimadura, quando: 'sempre' } }, { tipo: 'choque', regra: { ...REGRA_DE_PARTIDA.choque, quando: 'sempre' } }] } }))
    const soco = tecnica('Soco', DONO, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 30) }))
    expect([tiposDaCausaDoCartao(lamina), tiposDaCausaDoCartao(soco), tiposDaCausaDoCartao(null)]).toEqual([['fogo', 'eletricidade'], [], []])
  })
})
