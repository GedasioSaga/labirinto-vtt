/**
 * L4 do laboratório de mecânicas, nº 9b ("Ficou da 9b-FOR/EMQ/ACU" (e), docs/design/laboratorio-de-mecanicas/PLANO.md §6):
 * o Ofuscado da Luz Sagrada de raio 1 (o "Pega em: só inimigos" do selo) na Arena de testes, como no mapa da batalha.
 * A jornada `e2e/lab-l4-luz-sagrada-raio-1.spec.ts` procurava o selo na linha do registro, que não diz o selo sem teste
 * (nem no mapa); o selo mora na carta da ordem. Aqui, a mesma Luz na Arena e no mapa do mestre: o Brakka (inimigo) fica
 * Ofuscado, o Bastião (aliado) não. E a linha do golpe no Brakka (bloco 18): a cura "só nos aliados" escrevia "curou 0" no
 * inimigo (`stores/batalha/golpe.ts`, a limpeza alvo a alvo). Personas do laboratório, nada do dono.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { ABA_DAS_TECNICAS } from '../../lib/batalha/leituraDaFicha'
import { bastiao, brakka, clerigaDaLuz } from '../../lib/laboratorio/personas.testkit'
import { CENA_DA_ARENA } from '../../lib/arena/tipos'
import { batalhaDaArena, useArenaStore } from '../../stores/arenaStore'
import { useBatalhaStore } from '../../stores/batalhaStore'
import { CENA_DO_MAPA, entradaDaArena, entradaDoMapaDoMestre, usar, type Elenco, type EntradaDoContrato } from '../batalha/contratoDoCombate.testkit'

afterEach(() => {
  useArenaStore.getState().sair()
  useBatalhaStore.getState().reset()
})

const CLERIGA = clerigaDaLuz.ficha.nome

/** A Clériga na (4,3) com o Bastião atrás, na (3,3); o Brakka colado à direita dela, na (5,3): os dois no 3x3 da Luz. */
const ELENCO: Elenco = {
  a: [
    { ficha: clerigaDaLuz.ficha, casa: { col: 4, row: 3 } },
    { ficha: bastiao.ficha, casa: { col: 3, row: 3 } },
  ],
  b: [{ ficha: brakka.ficha, casa: { col: 5, row: 3 } }],
}

const MESAS: readonly { nome: string; montar: () => EntradaDoContrato }[] = [
  { nome: 'Arena', montar: () => entradaDaArena(ELENCO) },
  { nome: 'mapa (mestre)', montar: () => entradaDoMapaDoMestre(ELENCO, { comAsCasas: true }) },
]

function idDaLuz(): string {
  const cartao = (clerigaDaLuz.ficha.abas[ABA_DAS_TECNICAS] ?? []).find((candidato) => candidato.nome === 'Luz Sagrada')
  if (cartao === undefined) throw new Error('a Clériga da Luz está sem a Luz Sagrada')
  return cartao.id
}

/** O selo na carta da ordem diz os turnos ("Ofuscado 2"). */
const temOfuscado = (selos: readonly string[]): boolean => selos.some((selo) => selo.startsWith('Ofuscado'))

describe('o Ofuscado da Luz Sagrada só nos inimigos, na Arena como no mapa (L4, nº 9b, EMQ (e))', () => {
  it('o Brakka fica Ofuscado e o Bastião não, na Arena e no mapa do mestre', () => {
    const vistos = MESAS.map(({ nome, montar }) => {
      const mesa = montar()
      mesa.vezDe(CLERIGA)
      // A mira da Luz manda os dois do 3x3 (a Clériga não se marca); ninguém reage.
      const pedido = usar(mesa, CLERIGA, idDaLuz(), ['Bastião', 'Brakka'])
      mesa.ninguemReage()
      const visto = { nome, pedido, brakka: temOfuscado(mesa.selos('Brakka')), bastiao: temOfuscado(mesa.selos('Bastião')) }
      mesa.fechar()
      return visto
    })
    expect(vistos).toEqual(MESAS.map(({ nome }) => ({ nome, pedido: { ok: true, tela: null }, brakka: true, bastiao: false })))
  })

  it('a linha da Luz não diz "curou 0" no Brakka: a cura só nos aliados não passa pelo inimigo, na Arena e no mapa', () => {
    const vistos = MESAS.map(({ nome, montar }) => {
      const mesa = montar()
      mesa.vezDe(CLERIGA)
      usar(mesa, CLERIGA, idDaLuz(), ['Bastião', 'Brakka'])
      mesa.ninguemReage()
      const registro = nome === 'Arena' ? batalhaDaArena.getState().cenas[CENA_DA_ARENA]?.registro : useBatalhaStore.getState().cenas[CENA_DO_MAPA]?.registro
      const linha = (registro ?? []).find((candidata) => candidata.texto.includes('usa Luz Sagrada'))?.texto ?? ''
      mesa.fechar()
      return { nome, doBrakka: linha.slice(linha.indexOf('Brakka 30')) }
    })
    expect(vistos).toEqual(MESAS.map(({ nome }) => ({ nome, doBrakka: 'Brakka 30 sem reação' })))
  })
})
