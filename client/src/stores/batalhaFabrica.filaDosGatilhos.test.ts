// @vitest-environment node
/**
 * L5 do laboratório (sobra E4 do rework das habilidades, docs/design/habilidades-rework/PENDENCIAS.md linha 82): a fila
 * dos gatilhos (`filaDosGatilhos`, stores/batalha/nucleo.ts) guarda o que o `rastrear` viu até a linha gravar. A ação
 * recusada depois do `rastrear` não grava a linha; a recusa (`recusarAcao`) esvazia a fila, e o gatilho não dispara no
 * próximo aviso. O núcleo do teste é o mesmo da store (mesmo `setState` e `getState`), como as fatias o recebem.
 */
import { describe, expect, it } from 'vitest'
import { cartaoComAMecanica } from '../components/batalha/editor/gravarNoCartao'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../lib/batalha/mecanica/modelo'
import { mecanicaDoModeloNovo } from '../lib/batalha/mecanica/modelos'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarNucleo } from './batalha/nucleo'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_da_fila'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const AVISO = 'Sentiu o golpe'
const ATRIBUTOS = { forca: 10, agilidade: 10, percepcao: 10, resistencia: 10, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }

/** A passiva "Ao receber dano: avisa", como o Salvar do editor a grava (dispara sozinha, sempre). */
function passivaQueAvisa(dono: Personagem): CartaoDaFicha {
  const mecanica: MecanicaV1 = { ...mecanicaDoModeloNovo('folegoDeBatalha', SISTEMA_DO_TESTE), pecas: [{ tipo: 'gatilho', quando: 'aoReceber', n: 2, vezes: 'sempre', pergunta: false, efeitos: [{ tipo: 'aviso', texto: AVISO }] }] }
  const montado = cartaoComAMecanica(novoCartao('Pele Sensível'), mecanica, 'mestre', { personagem: dono, sistema: SISTEMA_DO_TESTE })
  if (montado === null) throw new Error('o editor recusou a passiva')
  return montado
}

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

describe('a fila dos gatilhos e a ação recusada (L5, sobra E4)', () => {
  it('o dano rastreado de uma ação recusada não dispara o "Ao receber dano" no aviso seguinte', () => {
    const semPassiva = ficha('Hector', ATRIBUTOS, { hp: 500, sp: 50, escudo: 0 }, {})
    const hector: Personagem = { ...semPassiva, abas: { ...semPassiva.abas, habilidades: [passivaQueAvisa(semPassiva)] } }
    const pirata = ficha('Pirata', { ...ATRIBUTOS, agilidade: 40 }, { hp: 500, sp: 50, escudo: 0 }, {})
    const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: pirata, lado: 'a' }, { ficha: hector, lado: 'b' }]))
    const deps = { rolarD20: () => 10, outraBatalhaLigada: () => false }
    const loja = criarBatalhaStore(mesa, deps)
    const tokens = mesa.tokens()
    loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
    const nucleo = criarNucleo(mesa, deps, loja.setState, loja.getState)
    const doHector = cena(loja).turnos.cartas.find((carta) => carta.nome === 'Hector')?.tokenId
    if (doHector === undefined) throw new Error('sem a carta do Hector')
    // A ação rastreia o dano no Hector e é recusada antes de gravar a linha.
    nucleo.rastrear(CENA, cena(loja).turnos, [{ tipo: 'dano', tokenId: doHector, valor: 30, saida: 'direto' }], [])
    nucleo.recusarAcao(CENA, cena(loja), [], MESTRE)
    // A próxima ação avisa quem caiu: o gatilho da ação recusada não pode disparar.
    nucleo.avisarQuemCaiu(CENA, MESTRE)
    expect(cena(loja).registro.map((linha) => linha.texto).filter((texto) => texto.includes(AVISO))).toEqual([])
  })
})
