// @vitest-environment node
/**
 * L4 do laboratório de mecânicas, nº 9b (EMQ 1 e 2, docs/design/laboratorio-de-mecanicas/PLANO.md §6, "Ficou da
 * L4-EMQ"): o selo do alvo com lado ("Pega em", como a cura e o tirar condições) e a frase do resumo com o lado. (1) A
 * Luz Ofuscante da Clériga (pega todos) põe o Ofuscado só no inimigo; o aliado acertado fica sem. (2) O resumo diz o
 * lado no dano, no selo, na cura e no tirar condições. (3) O caso do robô: em 20 lutas a técnica com o selo de lado sai
 * (a leitura de antes recusava a chave). 3 testes.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from './combate'
import type { MecanicaV1 } from './mecanica/modelo'
import { frasesDoDano, fraseDoEfeito } from './mecanica/resumo'
import { combatentesIniciais, type AutorDaAcao } from './turnos'
import { ABA_DAS_TECNICAS } from './leituraDaFicha'
import { lutadoresDe } from '../treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../treino/mesaEmMemoria'
import { rodarBalanco } from '../treino/balanceador'
import { OPCOES_DO_BALANCEADOR } from '../treino/opcoesDoRobo'
import { bastiao, brakka, cleriga, comAs, comDano, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from '../../stores/batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
/** 20 lutas: acima dos 5 s de sempre do vitest numa máquina carregada. */
const TEMPO_DAS_LUTAS_MS = 60_000
/** Mais que o Atacar da Clériga (Força 40): o robô bate com o golpe mais forte. */
const DANO_DA_LUZ = 60

/** A mecânica montada da Luz Ofuscante, guardada para a frase do teste (2). */
const montada: { luz?: MecanicaV1 } = {}
/** A Luz Ofuscante: pega todos (vários), não erra, dano só nos inimigos e o Ofuscado (2 turnos) só nos inimigos. */
const luzOfuscante = tecnica('Luz Ofuscante', cleriga.ficha, (golpe): MecanicaV1 => {
  const dano = comDano(golpe, DANO_DA_LUZ)
  if (dano === undefined) throw new Error('o modelo golpe veio sem dano')
  montada.luz = {
    ...golpe,
    custos: [],
    alvo: { quem: 'todos', forma: { tipo: 'varios', max: 3 } },
    teste: { tipo: 'naoErra' },
    dano: { ...dano, lado: 'inimigos' },
    efeitos: [{ tipo: 'selo', nome: 'Ofuscado', duracao: 2, natureza: 'debuff', lado: 'inimigos' }],
  }
  return montada.luz
})

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

describe('o selo com lado e a frase do lado (L4, EMQ, nº 9b)', () => {
  it('(1) a Luz Ofuscante põe o Ofuscado só no inimigo; o aliado acertado fica sem', () => {
    const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([
      { ficha: comAs(cleriga.ficha, [luzOfuscante]), lado: 'a' },
      { ficha: bastiao.ficha, lado: 'a' },
      { ficha: brakka.ficha, lado: 'b' },
    ]))
    const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
    const tokens = mesa.tokens()
    loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
    const tokenDe = (nome: string): string => cena(loja).turnos.cartas.find((carta) => carta.nome === nome)?.tokenId ?? ''
    for (let i = 0; i < 4 && cena(loja).turnos.cartas.find((carta) => carta.id === cena(loja).turnos.vez)?.nome !== 'Clériga'; i += 1) {
      const { turnos } = cena(loja)
      expect(loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez ?? '', rodada: turnos.rodada })).toBe(true)
    }
    const cartaoId = [...Object.values(mesa.personagens().find((personagem) => personagem.nome === 'Clériga')?.abas ?? {}).flat()].reverse().find((cartao) => cartao.nome === 'Luz Ofuscante')?.id ?? ''
    const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId, armaId: null, alvos: [tokenDe('Bastião'), tokenDe('Brakka')].map((tokenId) => ({ tokenId, dano: DANO_DA_LUZ })), surpresa: false, perfurante: false, custo: null, acao: null }
    const vez = { cartaId: cena(loja).turnos.vez ?? '', rodada: cena(loja).turnos.rodada }
    expect(loja.getState().motivoDoAgir(CENA, MESTRE, vez, pedido)).toBeNull()
    expect(loja.getState().agir(CENA, MESTRE, vez, pedido)).toBe(true)
    const ofuscado = (nome: string): boolean => (cena(loja).turnos.selos ?? []).some((selo) => selo.tokenId === tokenDe(nome) && selo.nome === 'Ofuscado')
    expect({ bastiao: ofuscado('Bastião'), brakka: ofuscado('Brakka') }).toEqual({ bastiao: false, brakka: true })
  })

  it('(2) o resumo diz o lado no dano, no selo, na cura e no tirar condições', () => {
    const mecanica = montada.luz
    if (mecanica === undefined) throw new Error('a Luz Ofuscante não montou')
    const frases = [
      ...frasesDoDano(mecanica),
      fraseDoEfeito({ tipo: 'selo', nome: 'Ofuscado', duracao: 2, natureza: 'debuff', lado: 'inimigos' }, mecanica),
      fraseDoEfeito({ tipo: 'cura', recurso: 'hp', quanto: { fixo: 40 }, emQuem: 'alvo', lado: 'aliados' }, mecanica),
      fraseDoEfeito({ tipo: 'tirarSelos', quais: 'negativos', lado: 'aliados' }, mecanica),
    ]
    expect(frases.map((frase) => frase.includes(', só nos inimigos') || frase.includes(', só nos aliados'))).toEqual([true, true, true, true])
  })

  it(
    '(3) o caso do robô: em 20 lutas a Luz Ofuscante sai (a leitura aceita o selo com lado)',
    () => {
      const lutadores = lutadoresDe([
        { ficha: { ...cleriga.ficha, abas: { ...cleriga.ficha.abas, [ABA_DAS_TECNICAS]: [luzOfuscante] } }, lado: 'a' },
        { ficha: bastiao.ficha, lado: 'a' },
        { ficha: brakka.ficha, lado: 'b' },
      ])
      const balanco = rodarBalanco({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: 3012, n: 20, opcoes: OPCOES_DO_BALANCEADOR })
      expect(balanco.tecnicas.map((uma) => `${uma.quem}: ${uma.nome}`)).toContain('Clériga: Luz Ofuscante')
    },
    TEMPO_DAS_LUTAS_MS,
  )
})
