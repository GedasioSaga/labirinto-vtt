/**
 * Sobra nº 9 da AGR do laboratório (docs/design/laboratorio-de-mecanicas/PLANO.md §6, AGR, "Ficou da AGR" nº 9, e L11,
 * "Sobras da AGR"): a saída do par ("Segurando saiu de ... (o par saiu)") numa linha PRÓPRIA volta pelo Desfazer dela.
 * A linha própria sai quando a gravação que solta o par não escreve a última linha do registro (`comAgarroesEmDia`,
 * stores/batalha/nucleo.ts): aqui, a reação ao 1º golpe do Golpe Duplo do Ogro resolve com o 2º golpe dele ainda na
 * última linha; o dano de 80 faz o Juggernaut soltar o Goblin (`soltaComDano` 50) e o "Segurando" sai numa linha só dele.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { CENA_DA_ARENA } from '../../lib/arena/tipos'
import { AUTOR_DA_ARENA } from '../../lib/arena/estadoDaArena'
import { ficha } from '../../lib/batalha/fichasDaFatiaB.testkit'
import { ABA_DAS_TECNICAS } from '../../lib/batalha/leituraDaFicha'
import type { Efeito } from '../../lib/batalha/mecanica/modelo'
import { condicaoDaFabrica } from '../../lib/condicoes/fabrica'
import type { CondicaoNaHabilidade } from '../../lib/condicoes/modelo'
import { comAs, comDano, tecnica } from '../../lib/laboratorio/personas.testkit'
import type { Personagem } from '../../lib/personagem'
import { batalhaDaArena, useArenaStore } from '../../stores/arenaStore'
import { entradaDaArena, usar } from '../batalha/contratoDoCombate.testkit'

afterEach(() => {
  useArenaStore.getState().sair()
})

const ENRAIZADO = condicaoDaFabrica('enraizado')
/** O Agarrado que só sai quando quem segura toma 50 ou mais num golpe (nenhuma saída a mais). */
const AGARRADO: CondicaoNaHabilidade = {
  nome: 'Agarrado',
  cor: ENRAIZADO?.cor ?? '#888888',
  simbolo: ENRAIZADO?.simbolo ?? 'x',
  tipo: 'negativa',
  pecas: [{ tipo: 'agarra', segura: 'Segurando', soltaComDano: 50 }],
  prazo: { modo: 'ateTirar', deNovo: 'renova' },
  saidas: [],
}

function juggernaut(): Personagem {
  const base = ficha('Juggernaut', { forca: 40, agilidade: 60, resistencia: 10 }, { hp: 2000, sp: 600, escudo: 0 }, {})
  const agarra: Efeito = { tipo: 'selo', nome: 'Agarrado', duracao: 'ateTirar', propria: AGARRADO }
  return comAs(base, [tecnica('Abraço Armado', base, (golpe) => ({ ...golpe, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(golpe, 10), efeitos: [agarra] }))])
}

/** O Golpe Duplo: 80 com a reação do alvo e o 2º golpe inteiro nos mesmos alvos, cada um com a própria reação. */
function ogro(): Personagem {
  const base = ficha('Ogro', { forca: 30, agilidade: 30, resistencia: 10 }, { hp: 2000, sp: 600, escudo: 0 }, {})
  return comAs(base, [
    tecnica('Golpe Duplo', base, (golpe) => {
      const dano = comDano(golpe, 80)
      return { ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 6 }, ...(dano === undefined ? {} : { dano: { ...dano, segundoGolpe: { fracao: 1, perfurante: false } } }) }
    }),
  ])
}

function idDaTecnica(dono: Personagem, nome: string): string {
  const cartao = (dono.abas[ABA_DAS_TECNICAS] ?? []).find((candidato) => candidato.nome === nome)
  if (cartao === undefined) throw new Error(`${dono.nome} sem a técnica ${nome}`)
  return cartao.id
}

function cena() {
  const atual = batalhaDaArena.getState().cenas[CENA_DA_ARENA]
  if (atual === undefined) throw new Error('a batalha da Arena não ligou')
  return atual
}

describe('AGR nº 9: o Desfazer da saída do par numa linha própria', () => {
  it('o "Segurando saiu de Juggernaut (o par saiu)" sai numa linha só dele, e o Desfazer dela devolve o Segurando', () => {
    const jug = juggernaut()
    const ogr = ogro()
    const goblin = ficha('Goblin', { forca: 10, agilidade: 10, resistencia: 10 }, { hp: 2000, sp: 200, escudo: 0 }, {})
    const arena = entradaDaArena({ a: [{ ficha: jug, casa: { col: 5, row: 3 } }], b: [{ ficha: goblin, casa: { col: 6, row: 3 } }, { ficha: ogr, casa: { col: 5, row: 5 } }] })
    const segurando = () => (cena().turnos.selos ?? []).filter((selo) => selo.nome === 'Segurando' && selo.tokenId === arena.token('Juggernaut')).length
    arena.vezDe('Juggernaut')
    expect(usar(arena, 'Juggernaut', idDaTecnica(jug, 'Abraço Armado'), ['Goblin'])).toEqual({ ok: true, tela: null })
    arena.ninguemReage()
    expect(segurando()).toBe(1)

    arena.vezDe('Ogro')
    expect(usar(arena, 'Ogro', idDaTecnica(ogr, 'Golpe Duplo'), ['Juggernaut'])).toEqual({ ok: true, tela: null })
    const primeiro = (cena().turnos.golpes ?? []).find((golpe) => golpe.nome === 'Golpe Duplo')
    expect(primeiro === undefined ? false : batalhaDaArena.getState().reagir(CENA_DA_ARENA, AUTOR_DA_ARENA, { tipo: 'naoReagir', golpeId: primeiro.id, tokenId: arena.token('Juggernaut') })).toBe(true)
    const saiu = cena().registro.find((linha) => linha.texto === 'Segurando saiu de Juggernaut (o par saiu)')
    expect([segurando(), saiu !== undefined], 'o 80 do 1º golpe deveria soltar o Goblin e tirar o Segurando numa linha própria').toEqual([0, true])

    expect(saiu === undefined ? false : batalhaDaArena.getState().desfazer(CENA_DA_ARENA, saiu.id, AUTOR_DA_ARENA)).toBe(true)
    expect(segurando(), 'o Desfazer da linha própria deveria devolver o Segurando').toBe(1)
  })
})
