// @vitest-environment node
/**
 * L5c DO LABORATÓRIO ("Ficou da L5b" (a), docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5): a condição que o gatilho
 * da vez põe ("depois de 1 turno: põe a Toxina Cumulativa") e que junta N pilhas estoura NA HORA, na mesma linha da vez,
 * e não no fim da vez seguinte. O Toque Tóxico e a Toxina são condições criadas do catálogo do mestre. 1 teste.
 */
import { describe, expect, it } from 'vitest'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { condicaoDaFabrica } from '../lib/condicoes/fabrica'
import { lerCondicaoPropria } from '../lib/condicoesProprias'
import { bastiao, brakka, SISTEMA_DO_LABORATORIO } from '../lib/laboratorio/personas.testkit'
import { lutadoresDe } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import type { CondicaoPropria } from '../types/map'
import { criarBatalhaStore, type BatalhaDaCena } from './batalhaFabrica'

const CENA = 'cena_do_estouro_na_vez'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const TOXINA = 'Toxina Cumulativa'
const PILHAS_DO_ESTOURO = 2

const ENVENENADO = condicaoDaFabrica('envenenado')
if (ENVENENADO === null) throw new Error('sem o Envenenado de fábrica')

function lida(cru: Record<string, unknown>): CondicaoPropria {
  const propria = lerCondicaoPropria(cru)
  if (propria === null) throw new Error(`a condição ${String(cru.nome)} não leu`)
  return propria
}

/** A Toxina: o Envenenado (soma pilha) que, ao chegar a 2 pilhas, paralisa e some. */
const TOXINA_CUMULATIVA = lida({
  id: 'lab_cond_toxina',
  nome: TOXINA,
  cor: ENVENENADO.cor,
  simbolo: ENVENENADO.simbolo,
  tipo: ENVENENADO.tipo,
  pecas: [...ENVENENADO.pecas, { tipo: 'gatilho', gatilho: { turnos: 1, vezes: 'uma', aoDisparar: 'some', pilhas: PILHAS_DO_ESTOURO, pecas: [{ tipo: 'condicao', nome: 'Paralisado', duracao: 1 }] } }],
  prazo: { ...ENVENENADO.prazo, n: 10 },
  saidas: [],
})

/** O Toque Tóxico: a cada vez de quem tem, põe mais uma Toxina (o "Põe condição" do gatilho da vez). */
const TOQUE_TOXICO = lida({
  id: 'lab_cond_toque_toxico',
  nome: 'Toque Tóxico',
  cor: '#6a8f3c',
  simbolo: 'gota',
  tipo: 'negativa',
  pecas: [{ tipo: 'gatilho', gatilho: { turnos: 1, vezes: 'cada', aoDisparar: 'continua', pecas: [{ tipo: 'condicao', nome: TOXINA, duracao: 10 }] } }],
  prazo: { modo: 'turnos', n: 5, deNovo: 'renova' },
  saidas: [],
})

describe('L5c: o estouro das pilhas no gatilho da vez', () => {
  it('o Toque Tóxico põe a 2ª Toxina no fim da vez do Bastião: a Toxina estoura na hora (Paralisado) e não fica de pé com 2 pilhas', () => {
    const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: brakka.ficha, lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }]), undefined, false, [TOXINA_CUMULATIVA, TOQUE_TOXICO])
    const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
    const tokens = mesa.tokens()
    loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
    const cena = (): BatalhaDaCena => {
      const atual = loja.getState().cenas[CENA]
      if (atual === undefined) throw new Error('a batalha não ligou')
      return atual
    }
    const doBastiao = cena().turnos.cartas.find((carta) => carta.nome === 'Bastião')?.tokenId ?? ''
    expect(loja.getState().porSelo(CENA, doBastiao, { nome: TOXINA, turnos: 10 })).toBe(true)
    expect(loja.getState().porSelo(CENA, doBastiao, { nome: 'Toque Tóxico', turnos: 5 })).toBe(true)
    const toxinaNoBastiao = () => (cena().turnos.selos ?? []).find((selo) => selo.tokenId === doBastiao && selo.nome === TOXINA)
    // Duas voltas inteiras: o gatilho do Toque Tóxico dispara numa vez do Bastião.
    const pilhasVistas: number[] = []
    for (let passe = 0; passe < 4; passe += 1) {
      const { turnos } = cena()
      expect(loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez ?? '', rodada: turnos.rodada })).toBe(true)
      pilhasVistas.push(toxinaNoBastiao()?.pilhas ?? (toxinaNoBastiao() === undefined ? 0 : 1))
    }
    expect(pilhasVistas).not.toContain(PILHAS_DO_ESTOURO)
    expect(cena().registro.some((linha) => linha.texto.includes(`${TOXINA} estourou (${PILHAS_DO_ESTOURO} pilhas)`))).toBe(true)
  })
})
