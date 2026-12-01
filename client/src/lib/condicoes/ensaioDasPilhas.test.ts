// @vitest-environment node
/**
 * L5d DO LABORATÓRIO ("Ficou da L5b" (c), docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5): o "Testar no boneco" do
 * editor (`ensaiarCondicao`, a store da batalha numa mesa em memória) com o gatilho "ao chegar a N pilhas". A Toxina
 * (o Envenenado que soma pilha e, em 2 pilhas, paralisa e some) entra e o boneco a ganha de novo na rodada 1: o estouro sai
 * na linha do boneco, a Toxina sai e o Paralisado entra. 1 teste.
 */
import { describe, expect, it } from 'vitest'
import type { AjustesDoBoneco } from '../../components/condicoes/editor/registro'
import { textoDaFrase } from './frasesDaCondicao'
import { ensaiarCondicao } from './ensaio'
import { condicaoDaFabrica } from './fabrica'
import type { CondicaoMontada } from './modelo'

const ENVENENADO = condicaoDaFabrica('envenenado')
if (ENVENENADO === null) throw new Error('sem o Envenenado de fábrica')

const TOXINA: CondicaoMontada = {
  id: 'lab_cond_toxina_boneco',
  nome: 'Toxina Cumulativa',
  tipo: ENVENENADO.tipo,
  pecas: [...ENVENENADO.pecas, { tipo: 'gatilho', gatilho: { turnos: 1, vezes: 'uma', aoDisparar: 'some', pilhas: 2, pecas: [{ tipo: 'condicao', nome: 'Paralisado', duracao: 1 }] } }],
  prazo: { ...ENVENENADO.prazo, n: 10 },
  saidas: [],
}

const SO_DE_NOVO_NA_RODADA_1: AjustesDoBoneco = { rodadas: 2, d20: 10, golpeR: 0, golpeV: 0, golpeTipo: 'qualquer', curaR: 0, curaV: 0, bateR: 0, deNovoR: 1, tentaR: 0, perto: false, ja: false }

describe('L5d: o boneco com o gatilho de pilhas', () => {
  it('a Toxina ganha a 2ª pilha na rodada 1 e estoura na hora: a linha diz, ela sai e o boneco fica Paralisado', () => {
    const resultado = ensaiarCondicao(TOXINA, SO_DE_NOVO_NA_RODADA_1, {})
    const primeira = resultado.rodadas[0]
    if (primeira === undefined) throw new Error('sem a rodada 1')
    expect(primeira.linhas.map((linha) => textoDaFrase(linha.frase)).join(' | ')).toContain('estourou (2 pilhas)')
    expect(primeira.ativa).toBe(false)
  })
})
