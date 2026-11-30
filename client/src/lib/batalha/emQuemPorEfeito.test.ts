// @vitest-environment node
/**
 * L4 do laboratório de mecânicas (EMQ, docs/design/laboratorio-de-mecanicas/PLANO.md §6, teste 3): "em quem" por efeito,
 * pela store do app (`criarBatalhaStore`) sobre a mesa em memória do treino. (a) A Luz Sagrada da Clériga pega todos (a
 * mesa em memória não tem mapa, então "vários" no lugar do raio 1: o lado é o mesmo código): o dano só nos inimigos, a
 * cura só nos aliados; o Bastião, aliado, cura e não apanha; o Brakka, inimigo, apanha e não cura. (b) O Choque Térmico
 * da Lyra, num inimigo só, tira o Queimando dele. 2 testes.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from './combate'
import type { MecanicaV1 } from './mecanica/modelo'
import { combatentesIniciais, type AutorDaAcao } from './turnos'
import type { Personagem } from '../personagem'
import { lutadoresDe } from '../treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type MesaEmMemoria } from '../treino/mesaEmMemoria'
import { bastiao, brakka, cleriga, comAs, comDano, lyra, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from '../../stores/batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }

const comVida = (ficha: Personagem, hp: number): Personagem => ({ ...ficha, recursos: { ...ficha.recursos, hp } })

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

/** A batalha ligada com as fichas, passada até a vez de `quem`. */
function naVezDe(quem: string, fichas: { ficha: Personagem; lado: 'a' | 'b' }[]): { loja: LojaDaBatalha; mesa: MesaEmMemoria; tokenDe: (nome: string) => string } {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe(fichas))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const tokenDe = (nome: string): string => cena(loja).turnos.cartas.find((carta) => carta.nome === nome)?.tokenId ?? ''
  for (let i = 0; i < fichas.length && cena(loja).turnos.cartas.find((carta) => carta.id === cena(loja).turnos.vez)?.nome !== quem; i += 1) {
    const { turnos } = cena(loja)
    expect(loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez ?? '', rodada: turnos.rodada })).toBe(true)
  }
  return { loja, mesa, tokenDe }
}

/** Quem usa age com a técnica `nome` nos alvos (dano do pedido = `dano`). */
function agirCom(loja: LojaDaBatalha, mesa: MesaEmMemoria, quem: string, nome: string, alvos: readonly string[], dano: number): void {
  const { turnos } = cena(loja)
  const cartoes = Object.values(mesa.personagens().find((personagem) => personagem.nome === quem)?.abas ?? {}).flat()
  // A técnica do teste vai no fim da aba: a persona já pode ter uma de mesmo nome (a Luz Sagrada de cura da Clériga).
  const cartaoId = [...cartoes].reverse().find((cartao) => cartao.nome === nome)?.id ?? ''
  const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId, armaId: null, alvos: alvos.map((tokenId) => ({ tokenId, dano })), surpresa: false, perfurante: false, custo: null, acao: null }
  const vez = { cartaId: turnos.vez ?? '', rodada: turnos.rodada }
  expect(loja.getState().motivoDoAgir(CENA, MESTRE, vez, pedido)).toBeNull()
  expect(loja.getState().agir(CENA, MESTRE, vez, pedido)).toBe(true)
}

const hpDe = (mesa: MesaEmMemoria, nome: string): number | undefined => mesa.personagens().find((personagem) => personagem.nome === nome)?.recursos.hp

describe('"em quem" por efeito (L4, EMQ)', () => {
  it('(3a) a Luz Sagrada (todos): o inimigo leva o dano e não cura; o aliado cura e não leva o dano', () => {
    const luz = tecnica('Luz Sagrada', cleriga.ficha, (golpe): MecanicaV1 => {
      const dano = comDano(golpe, 30)
      if (dano === undefined) throw new Error('o modelo golpe veio sem dano')
      return {
        ...golpe,
        custos: [],
        alvo: { quem: 'todos', forma: { tipo: 'varios', max: 3 } },
        teste: { tipo: 'naoErra' },
        dano: { ...dano, lado: 'inimigos' },
        efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { formula: '40' }, emQuem: 'alvo', lado: 'aliados' }],
      }
    })
    const { loja, mesa, tokenDe } = naVezDe('Clériga', [
      { ficha: comAs(cleriga.ficha, [luz]), lado: 'a' },
      { ficha: comVida(bastiao.ficha, 300), lado: 'a' },
      { ficha: brakka.ficha, lado: 'b' },
    ])
    agirCom(loja, mesa, 'Clériga', 'Luz Sagrada', [tokenDe('Bastião'), tokenDe('Brakka')], 30)
    // Sem teste (não erra), o golpe sai na hora: o Bastião (300 de 700) só cura 40; o Brakka (600) só leva os 30.
    expect({ bastiao: hpDe(mesa, 'Bastião'), brakka: hpDe(mesa, 'Brakka') }).toEqual({ bastiao: 340, brakka: 570 })
  })

  it('(3b) o Choque Térmico da Lyra tira o Queimando do inimigo', () => {
    const choque = tecnica('Choque Térmico', lyra.ficha, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: comDano(golpe, 45), efeitos: [{ tipo: 'tirarSelos', quais: { nomes: ['Queimando'] } }] }))
    const { loja, mesa, tokenDe } = naVezDe('Lyra', [
      { ficha: comAs(lyra.ficha, [choque]), lado: 'a' },
      { ficha: brakka.ficha, lado: 'b' },
    ])
    expect(loja.getState().porSelo(CENA, tokenDe('Brakka'), { nome: 'Queimando', turnos: 3 })).toBe(true)
    const queimando = (): boolean => (cena(loja).turnos.selos ?? []).some((selo) => selo.tokenId === tokenDe('Brakka') && selo.nome === 'Queimando')
    expect(queimando()).toBe(true)
    agirCom(loja, mesa, 'Lyra', 'Choque Térmico', [tokenDe('Brakka')], 45)
    expect(queimando()).toBe(false)
  })
})
