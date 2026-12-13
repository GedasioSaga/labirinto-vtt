// @vitest-environment node
/**
 * 0.6.39, A BATALHA NÃO ENTREGA SEGREDO (docs/planos/consertos-0.6.39/VAZAMENTOS.md, 1), no Dragon Ball: o registro
 * que o jogador recebe leva o nome que a tela dele mostra, nunca o de trabalho do NPC nem o de quem ele não vê.
 * Na store do app, com fichas de teste.
 */
import { describe, expect, it } from 'vitest'
import type { MesaDaBatalha } from '../../batalha/mesa'
import { novoPersonagem, type Personagem } from '../../personagem'
import { criarBatalhaDBTStore } from '../../../stores/batalhaDBTStore'
import { fichaDBTVazia } from '../modelo'
import { SISTEMA_DRAGON_BALL } from '../sistemaDragonBall'
import type { AutorDBT } from './tipos'
import { vistaParaJogadorDBT, type ContextoDoJogadorDBT } from './vista'

const MESTRE: AutorDBT = { tipo: 'mestre' }
const CENA = 'cena-dbt'
const DE_TRABALHO = 'Raditz traidor'

function personagemDBT(id: string, tipo: 'jogador' | 'npc', nome: string): Personagem {
  const novo = novoPersonagem(SISTEMA_DRAGON_BALL, tipo, nome)
  return { ...novo, id, recursos: { ...novo.recursos, pv: 10, pk: 20 }, dbt: novo.dbt ?? fichaDBTVazia() }
}

/** Goku (de quem olha), Vegeta (colega) e o NPC; o mestre põe Atordoado no NPC, com o colega na mesma luta. */
function batalha() {
  const personagens = new Map([personagemDBT('goku', 'jogador', 'Goku'), personagemDBT('vegeta', 'jogador', 'Vegeta'), personagemDBT('raditz', 'npc', DE_TRABALHO)].map((personagem) => [personagem.id, personagem]))
  const mesa: MesaDaBatalha = {
    personagens: () => [...personagens.values()],
    sistema: () => SISTEMA_DRAGON_BALL,
    equipes: () => [],
    ajustarPersonagem: () => false,
    trocarEquipe: () => false,
  }
  const loja = criarBatalhaDBTStore(mesa, { rolar: () => 10, agora: () => 1000, posicoes: () => null })
  const { comando } = loja.getState()
  loja.getState().ligar(CENA, {}, {
    entrantes: [
      { tokenId: 't-goku', personagemId: 'goku', nome: 'Goku', lado: 'pj', npc: false },
      { tokenId: 't-vegeta', personagemId: 'vegeta', nome: 'Vegeta', lado: 'pj', npc: false },
      { tokenId: 't-raditz', personagemId: 'raditz', nome: DE_TRABALHO, lado: 'npc', npc: true },
    ],
  })
  expect(comando(CENA, MESTRE, { tipo: 'rolarIniciativa', digitados: { 't-goku': 19, 't-vegeta': 10, 't-raditz': 2 } }).ok).toBe(true)
  expect(comando(CENA, MESTRE, { tipo: 'comecar' }).ok).toBe(true)
  expect(comando(CENA, MESTRE, { tipo: 'mestre', acao: { tipo: 'porCondicao', combatenteId: 't-raditz', condicao: 'atordoado' } }).ok).toBe(true)
  const cena = loja.getState().cenas[CENA]
  if (cena === undefined) throw new Error('a batalha não ligou')
  return { cena, fichas: loja.getState().fichasLidas(CENA) }
}

const ctxDoGoku = (nomes: Record<string, string>): ContextoDoJogadorDBT => ({
  playerId: 'ana',
  meusTokens: new Set(['t-goku']),
  tokensNoRecorte: new Map(Object.entries(nomes)),
  meusPersonagens: new Set(['goku']),
  aliados: new Set(['vegeta']),
  metrosPorCasa: 1.5,
})

describe('vazamento 1 no Dragon Ball: o nome de trabalho no registro', () => {
  it('a linha chega com o nome da tela dele; a do mestre segue com o de trabalho', () => {
    const { cena, fichas } = batalha()
    expect(cena.registro.some((linha) => linha.textoPublico.includes(DE_TRABALHO))).toBe(true)
    const vista = vistaParaJogadorDBT(cena, fichas, ctxDoGoku({ 't-goku': 'Goku', 't-vegeta': 'Vegeta', 't-raditz': 'Saiyajin' }))
    const doJogador = vista.registro.flatMap((linha) => [linha.texto, ...linha.detalhes])
    expect(doJogador.some((texto) => texto.includes('Saiyajin'))).toBe(true)
    expect(JSON.stringify(vista)).not.toContain('traidor')
  })

  it('a linha que também fala de quem ele não vê diz "alguém fora da vista", mesmo depois de a ficha sair da luta', () => {
    const { cena, fichas } = batalha()
    const base = cena.registro[cena.registro.length - 1]
    if (base === undefined) throw new Error('sem linha')
    const golpe = { ...base, id: 'linha-golpe', textoPublico: `${DE_TRABALHO} acertou Goku`, detalhesPublicos: [`Goku caiu por ${DE_TRABALHO}`], envolve: { tokenIds: ['t-raditz', 't-goku'], personagemIds: [] } }
    const { 't-raditz': _saiu, ...combatentes } = cena.combatentes
    const vista = vistaParaJogadorDBT({ ...cena, combatentes, registro: [...cena.registro, golpe] }, fichas, ctxDoGoku({ 't-goku': 'Goku' }))
    expect(vista.registro.at(-1)).toMatchObject({ texto: 'Alguém fora da vista acertou Goku', detalhes: ['Goku caiu por alguém fora da vista'] })
    expect(JSON.stringify(vista)).not.toContain('traidor')
  })
})
