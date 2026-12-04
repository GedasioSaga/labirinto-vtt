// @vitest-environment node
/**
 * W1c (d) do laboratório de mecânicas (docs/design/laboratorio-de-mecanicas/PLANO.md §5, linha 20d; plano do balanceador,
 * "Ficou da W1b" (d)): o `motivoDoReagir` da store diz por que o `reagir` recusou a reação com técnica, pela mesma porta que
 * o host confere. O caso que faltava no duelo do site: a técnica de reação com requisito que falta (o portão "na reação").
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeReacao } from '../lib/batalha/combate'
import { combatentesIniciais, type AutorDaAcao, type CartaDaOrdem } from '../lib/batalha/turnos'
import { personagemDoArquivo, type Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }

function ficha(dados: Record<string, unknown>): Personagem {
  const lida = personagemDoArquivo(dados)
  if (lida === null) throw new Error('ficha de teste inválida')
  return lida
}

/** O Passo de Valsa (reação, 35 SP) que só vale com quem reage Mirando (o requisito de selo do editor). */
const ATIRADOR = ficha({
  id: 'pers_atirador',
  tipo: 'jogador',
  nome: 'Atirador',
  recursos: { hp: 300, sp: 100 },
  maximos: { hp: 300, sp: 100 },
  atributos: { forca: 30, agilidade: 70 },
  abas: {
    habilidades: [
      {
        id: 'tec_valsa',
        nome: 'Passo de Valsa',
        campos: { acao: 'Reação', custo: '35 SP', tempo: '3', efeito: 'Esquiva do golpe' },
        requisitos: { v: 1, usar: { todos: [{ id: 'req_w1c', tipo: 'selo', nome: 'Mirando' }] } },
      },
    ],
  },
})

const COVEIRO = ficha({
  id: 'pers_coveiro',
  tipo: 'jogador',
  nome: 'Coveiro',
  recursos: { hp: 300, sp: 60 },
  maximos: { hp: 300, sp: 60 },
  atributos: { forca: 50, agilidade: 40 },
  abas: { armas: [{ id: 'arma_pa', nome: 'Pá', campos: { dano: '10' } }] },
})

function batalha(): LojaDaBatalha {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: ATIRADOR, lado: 'a' }, { ficha: COVEIRO, lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  const combatentes = combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id)))
  loja.getState().ligar(CENA, {}, { combatentes, regras: null, desempate: 'd20' })
  return loja
}

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

function carta(loja: LojaDaBatalha, nome: string): CartaDaOrdem {
  const achada = cena(loja).turnos.cartas.find((candidata) => candidata.nome === nome)
  if (achada === undefined) throw new Error(`sem a carta de ${nome}`)
  return achada
}

/** O Atirador (Agilidade 70) passa, com `selo` posto antes; o Coveiro bate 20 nele, que fica esperando a reação. Devolve o id do golpe. */
function coveiroBateNoAtirador(loja: LojaDaBatalha, selo: string | null): string {
  const atirador = carta(loja, 'Atirador').tokenId
  const { turnos } = cena(loja)
  if (turnos.vez === null) throw new Error('sem vez')
  expect(loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez, rodada: turnos.rodada })).toBe(true)
  if (selo !== null) expect(loja.getState().porSelo(CENA, atirador, { nome: selo, turnos: 2 })).toBe(true)
  const agora = cena(loja).turnos
  if (agora.vez === null) throw new Error('sem a vez do Coveiro')
  expect(loja.getState().agir(CENA, MESTRE, { cartaId: agora.vez, rodada: agora.rodada }, { tipo: 'atacar', armaId: null, alvos: [{ tokenId: atirador, dano: 20 }], surpresa: false, perfurante: false })).toBe(true)
  const golpe = (cena(loja).turnos.golpes ?? [])[0]
  if (golpe === undefined) throw new Error('sem golpe esperando')
  return golpe.id
}

const valsa = (loja: LojaDaBatalha, golpeId: string, saida: 'esquiva' | 'metade'): PedidoDeReacao => ({ tipo: 'tecnica', golpeId, tokenId: carta(loja, 'Atirador').tokenId, cartaoId: 'tec_valsa', saida, custo: null })

describe('W1c (d): o motivoDoReagir diz por que a reação com técnica foi recusada', () => {
  it('o requisito que falta na reação: recusa com o motivo do portão; Mirando, o motivo some e a reação sai', () => {
    const loja = batalha()
    const semMira = coveiroBateNoAtirador(loja, null)
    expect(loja.getState().reagir(CENA, MESTRE, valsa(loja, semMira, 'metade'))).toBe(false)
    expect(loja.getState().motivoDoReagir(CENA, MESTRE, valsa(loja, semMira, 'metade'))).toMatch(/Mirando/)

    const comMira = batalha()
    const golpeId = coveiroBateNoAtirador(comMira, 'Mirando')
    expect(comMira.getState().motivoDoReagir(CENA, MESTRE, valsa(comMira, golpeId, 'metade'))).toBeNull()
    expect(comMira.getState().reagir(CENA, MESTRE, valsa(comMira, golpeId, 'metade'))).toBe(true)
  })

  it('a saída tirada (Aéreo) e o golpe que já fechou', () => {
    const loja = batalha()
    const atirador = carta(loja, 'Atirador').tokenId
    expect(loja.getState().porSelo(CENA, atirador, { nome: 'Mirando', turnos: 3 })).toBe(true)
    const golpeId = coveiroBateNoAtirador(loja, 'Aéreo')
    expect(loja.getState().reagir(CENA, MESTRE, valsa(loja, golpeId, 'esquiva'))).toBe(false)
    expect(loja.getState().motivoDoReagir(CENA, MESTRE, valsa(loja, golpeId, 'esquiva'))).toBe('Não pode desviar agora')
    expect(loja.getState().reagir(CENA, MESTRE, valsa(loja, golpeId, 'metade'))).toBe(true)
    expect(loja.getState().motivoDoReagir(CENA, MESTRE, valsa(loja, golpeId, 'metade'))).toBe('Esse golpe já foi resolvido')
  })
})
