// @vitest-environment node
/**
 * L4 DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L4, teste 1, a parte do golpe): o "Só se" do
 * multiplicador extra, pela store do app (`criarBatalhaStore`) sobre a mesa em memória do treino. A Execução do Brakka
 * (x2 só se o alvo estiver abaixo de 30%) em 2 alvos, um a 25% e outro a 80%: só o primeiro leva x2. O "soma +N" sem
 * "só se" vale nos dois.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from './combate'
import type { MultiplicadorExtra } from './mecanica/modelo'
import { combatentesIniciais, type AutorDaAcao } from './turnos'
import type { Personagem } from '../personagem'
import { lutadoresDe } from '../treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../treino/mesaEmMemoria'
import { bastiao, brakka, comAs, comDano, geomante, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from '../../stores/batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const BASE = 100

const comVida = (ficha: Personagem, hp: number): Personagem => ({ ...ficha, recursos: { ...ficha.recursos, hp } })

/** O Brakka com a Execução: 100 de dano em até 2 inimigos, com os extras pedidos. */
function brakkaCom(extras: MultiplicadorExtra[]): Personagem {
  const execucao = tecnica('Execução', brakka.ficha, (golpe) => {
    const dano = comDano(golpe, BASE)
    if (dano === undefined) throw new Error('o modelo golpe veio sem dano')
    return { ...golpe, custos: [], alvo: { ...golpe.alvo, forma: { tipo: 'varios', max: 2 } }, dano: { ...dano, multiplicadores: { ...dano.multiplicadores, extra: extras } } }
  })
  return comAs(brakka.ficha, [execucao])
}

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

/** O Bastião a 25% (175 de 700) e o Geomante a 80% (400 de 500) levam a Execução; devolve o dano que chega em cada um. */
function execucaoNosDois(extras: MultiplicadorExtra[]): { bastiao: number | null | undefined; geomante: number | null | undefined } {
  const doBrakka = brakkaCom(extras)
  const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: comVida(bastiao.ficha, 175), lado: 'a' }, { ficha: comVida(geomante.ficha, 400), lado: 'a' }, { ficha: doBrakka, lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const tokenDe = (nome: string): string => cena(loja).turnos.cartas.find((carta) => carta.nome === nome)?.tokenId ?? ''
  for (let i = 0; i < 4 && cena(loja).turnos.cartas.find((carta) => carta.id === cena(loja).turnos.vez)?.nome !== 'Brakka'; i += 1) {
    const { turnos } = cena(loja)
    expect(loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez ?? '', rodada: turnos.rodada })).toBe(true)
  }
  const { turnos } = cena(loja)
  const cartaoId = mesa.personagens().find((personagem) => personagem.nome === 'Brakka')?.abas
  const execucao = Object.values(cartaoId ?? {}).flat().find((cartao) => cartao.nome === 'Execução')?.id ?? ''
  const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: execucao, armaId: null, alvos: [{ tokenId: tokenDe('Bastião'), dano: BASE }, { tokenId: tokenDe('Geomante'), dano: BASE }], surpresa: false, perfurante: false, custo: null, acao: null }
  expect(loja.getState().agir(CENA, MESTRE, { cartaId: turnos.vez ?? '', rodada: turnos.rodada }, pedido)).toBe(true)
  const alvos = cena(loja).turnos.golpes?.[0]?.alvos ?? []
  return { bastiao: alvos.find((alvo) => alvo.tokenId === tokenDe('Bastião'))?.dano, geomante: alvos.find((alvo) => alvo.tokenId === tokenDe('Geomante'))?.dano }
}

describe('o "Só se" do multiplicador extra, em cada alvo (L4, SOS)', () => {
  it('(1) a Execução (x2 só se o alvo estiver abaixo de 30%): o Bastião a 25% leva x2, o Geomante a 80% não', () => {
    const soSe: MultiplicadorExtra['soSe'] = [{ id: 's1', tipo: 'alvoVida', porcento: 30, lado: 'abaixo' }]
    expect(execucaoNosDois([{ nome: 'Execução', vezes: 2, soSe }])).toEqual({ bastiao: BASE * 2, geomante: BASE })
    // O "+N" sem "só se" vale nos dois, somado antes de multiplicar; o x2 continua só no ferido.
    expect(execucaoNosDois([{ nome: 'Execução', vezes: 2, soSe }, { nome: 'Peso', vezes: 1, soma: 20 }])).toEqual({ bastiao: (BASE + 20) * 2, geomante: BASE + 20 })
  })
})
