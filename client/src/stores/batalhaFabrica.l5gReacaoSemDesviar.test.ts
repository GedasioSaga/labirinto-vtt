// @vitest-environment node
/**
 * L5g do laboratório de mecânicas (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5, "Ficou da L5f" (d), achados 1 e
 * 2): a técnica de reação que resolve como esquiva passa pelas mesmas saídas tiradas da escolha depois do d20. Com o
 * Aéreo (tira a Esquiva e o Contra-ataque), o Passo de Valsa pedido como esquiva é recusado, e o menu traz a técnica
 * sem a saída tirada (ou cinza com o motivo, quando não sobra nenhuma).
 */
import { describe, expect, it } from 'vitest'
import { reacoesDisponiveis, reacoesSemAsSaidasTiradas, type ReacaoComTecnica } from '../lib/batalha/reacaoComTecnica'
import { combatentesIniciais, type AutorDaAcao, type CartaDaOrdem } from '../lib/batalha/turnos'
import { personagemDoArquivo, type Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type MesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }

function ficha(dados: Record<string, unknown>): Personagem {
  const lida = personagemDoArquivo(dados)
  if (lida === null) throw new Error('ficha de teste inválida')
  return lida
}

/** O Passo de Valsa (reação, 35 SP): o texto diz esquivar, e a técnica dá todas as saídas. */
const ATIRADOR = ficha({
  id: 'pers_atirador',
  tipo: 'jogador',
  nome: 'Atirador',
  recursos: { hp: 300, sp: 100 },
  maximos: { hp: 300, sp: 100 },
  atributos: { forca: 30, agilidade: 70 },
  abas: { habilidades: [{ id: 'tec_valsa', nome: 'Passo de Valsa', campos: { acao: 'Reação', custo: '35 SP', tempo: '3', efeito: 'Esquiva do golpe' } }] },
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

function batalha(): { loja: LojaDaBatalha; mesa: MesaEmMemoria } {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: ATIRADOR, lado: 'a' }, { ficha: COVEIRO, lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  const combatentes = combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id)))
  loja.getState().ligar(CENA, {}, { combatentes, regras: null, desempate: 'd20' })
  return { loja, mesa }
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

/** O Coveiro bate no Atirador, que está Aéreo: o golpe fica esperando a reação dele. Devolve o id do golpe. */
function coveiroBateNoAtiradorAereo(loja: LojaDaBatalha): string {
  const atirador = carta(loja, 'Atirador').tokenId
  // O Atirador age primeiro (Agilidade 70): passa, e o Aéreo entra antes do golpe.
  const { turnos } = cena(loja)
  if (turnos.vez === null) throw new Error('sem vez')
  expect(loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez, rodada: turnos.rodada })).toBe(true)
  expect(loja.getState().porSelo(CENA, atirador, { nome: 'Aéreo', turnos: 2 })).toBe(true)
  const agora = cena(loja).turnos
  if (agora.vez === null) throw new Error('sem a vez do Coveiro')
  expect(loja.getState().agir(CENA, MESTRE, { cartaId: agora.vez, rodada: agora.rodada }, { tipo: 'atacar', armaId: null, alvos: [{ tokenId: atirador, dano: 20 }], surpresa: false, perfurante: false })).toBe(true)
  const golpe = (cena(loja).turnos.golpes ?? [])[0]
  if (golpe === undefined) throw new Error('sem golpe esperando')
  return golpe.id
}

describe('L5g: a reação com técnica lê o "não pode desviar" das condições de quem reage', () => {
  it('Aéreo: o Passo de Valsa pedido como esquiva é recusado e o SP fica; como "metade", passa', () => {
    const { loja, mesa } = batalha()
    const golpeId = coveiroBateNoAtiradorAereo(loja)
    const atirador = carta(loja, 'Atirador').tokenId
    const spDoAtirador = () => mesa.personagens().find((candidato) => candidato.id === carta(loja, 'Atirador').personagemId)?.recursos.sp

    expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'tecnica', golpeId, tokenId: atirador, cartaoId: 'tec_valsa', saida: 'esquiva', custo: null })).toBe(false)
    expect(spDoAtirador()).toBe(100)
    expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'tecnica', golpeId, tokenId: atirador, cartaoId: 'tec_valsa', saida: 'metade', custo: null })).toBe(true)
    expect(spDoAtirador()).toBe(65)
  })

  it('o menu: sem a Esquiva e o Contra-ataque tirados, a técnica fica com as outras saídas; sem nenhuma, cinza com o motivo', () => {
    const [valsa] = reacoesDisponiveis(ATIRADOR, SISTEMA_DO_TESTE, undefined)
    if (valsa === undefined) throw new Error('sem o Passo de Valsa no menu')
    expect(valsa.sugerida).toBe('esquiva')

    const [semDesviar] = reacoesSemAsSaidasTiradas([valsa], ['esquiva', 'contra'])
    expect(semDesviar?.saidas).toEqual(['metade', 'cheio', 'rolar'])
    expect(semDesviar?.sugerida).toBe('metade')
    expect(semDesviar?.motivo).toBeNull()

    const soEsquiva: ReacaoComTecnica = { ...valsa, saidas: ['esquiva'], sugerida: 'esquiva' }
    const [cinza] = reacoesSemAsSaidasTiradas([soEsquiva], ['esquiva'])
    expect(cinza?.motivo).toBe('Não pode desviar agora')
    // Sem saída tirada, a mesma lista (o menu de antes fica igual).
    const lista = [valsa]
    expect(reacoesSemAsSaidasTiradas(lista, [])).toBe(lista)
  })
})
