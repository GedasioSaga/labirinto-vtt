// @vitest-environment node
/**
 * Pendência 36 das transformações (07/12/2026): o "dano" do selo de quem cura
 * subia a cura e o Reviver lidos na batalha (a Bolha "Espírito" curava 60 com um
 * selo +10 de dano). Bônus de dano não é cura. Fichas, selo e nomes inventados.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao, SeloDaBatalha } from '../lib/batalha/combate'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import type { VezEsperada } from '../lib/batalha/ponte'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { numeroDaFicha, type CartaoDaFicha, type Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_da_cura_sem_dano'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }

const BOLHA: CartaoDaFicha = {
  id: 'cart_bolha_inventada',
  nome: 'Bolha Inventada',
  campos: { dano: '', acao: 'Ação Simples', tipo: 'Buff' },
  extras: [],
  atributos: [],
  imagem: null,
  modificadores: [],
  subcartoes: [],
  mecanica: {
    versao: 1,
    teste: { tipo: 'reacao' },
    efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { formula: 'Espírito' }, emQuem: 'alvo' }],
    acao: 'simples',
    custos: [],
    alvo: { quem: 'aliados', forma: { tipo: 'um' } },
  },
}

/** O Reviver pela fórmula de quem usa ("Espírito"), lido na batalha como a cura. */
const REVIVER: CartaoDaFicha = {
  ...BOLHA,
  id: 'cart_reviver_inventado',
  nome: 'Reviver Inventado',
  mecanica: { versao: 2, teste: { tipo: 'naoErra' }, efeitos: [{ tipo: 'reviver', volta: { formula: 'Espírito' } }], acao: 'simples', custos: [], alvo: { quem: 'aliados', forma: { tipo: 'um' }, estado: 'caido' } },
}

/** NPC com Espírito 50 e a vida pedida (de 500). */
function npc(nome: string, hp: number, habilidades: CartaoDaFicha[] = []): Personagem {
  const base = ficha(nome, { forca: 50, espirito: 50 }, { hp: 500, sp: 120, escudo: 0 }, { habilidades })
  return { ...base, tipo: 'npc', recursos: { ...base.recursos, hp } }
}

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

function naVezDe(loja: LojaDaBatalha, nome: string): VezEsperada {
  for (let i = 0; i < 4; i += 1) {
    const { turnos } = cena(loja)
    if (turnos.vez !== null && turnos.cartas.find((carta) => carta.id === turnos.vez)?.nome === nome) return { cartaId: turnos.vez, rodada: turnos.rodada }
    const vez = turnos.vez === null ? undefined : { cartaId: turnos.vez, rodada: turnos.rodada }
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

function token(loja: LojaDaBatalha, nome: string): string {
  const achada = cena(loja).turnos.cartas.find((carta) => carta.nome === nome)
  if (achada === undefined) throw new Error(`sem a carta de ${nome}`)
  return achada.tokenId
}

/** Põe em quem cura um selo de +10 de dano, como o Buff aplicado o deixa. */
function comSeloDeDano(loja: LojaDaBatalha, nome: string): void {
  const atual = cena(loja)
  const selo: SeloDaBatalha = { id: 'selo_grito_inventado', tokenId: token(loja, nome), nome: 'Grito Inventado', turnos: null, total: null, mods: [{ alvo: 'dano', delta: 10 }] }
  loja.setState((estado) => ({ cenas: { ...estado.cenas, [CENA]: { ...atual, turnos: { ...atual.turnos, selos: [...(atual.turnos.selos ?? []), selo] } } } }))
}

/** A Garça (Espírito 50, com a Bolha e o Reviver) na vez dela, com o selo de +10 de dano; a Lontra, aliada, com o HP pedido. */
function garcaComSeloDeDano(hpDaLontra: number) {
  const lutadores = lutadoresDe([
    { ficha: npc('Garça de Teste', 500, [BOLHA, REVIVER]), lado: 'a' },
    { ficha: npc('Lontra de Teste', hpDaLontra), lado: 'a' },
    { ficha: { ...npc('Coruja de Teste', 500), tipo: 'jogador' }, lado: 'b' },
  ])
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadores)
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((item) => item.id))), regras: null, desempate: 'd20' })
  const vez = naVezDe(loja, 'Garça de Teste')
  comSeloDeDano(loja, 'Garça de Teste')
  return { loja, vez, hpDaLontra: () => numeroDaFicha(mesa.personagens().find((item) => item.nome === 'Lontra de Teste')?.recursos ?? {}, 'hp') }
}

function naLontra(loja: LojaDaBatalha, cartao: CartaoDaFicha): PedidoDeAcao {
  return { tipo: 'habilidade', cartaoId: cartao.id, armaId: null, alvos: [{ tokenId: token(loja, 'Lontra de Teste'), dano: null }], surpresa: false, perfurante: false, custo: null, acao: null }
}

describe('a cura lida na batalha sem o "dano" dos selos (pendência 36)', () => {
  it('quem cura com um selo de +10 de dano cura o Espírito (50), não 60', () => {
    const { loja, vez, hpDaLontra } = garcaComSeloDeDano(200)
    expect(loja.getState().agir(CENA, MESTRE, vez, naLontra(loja, BOLHA))).toBe(true)
    expect([hpDaLontra(), cena(loja).registro.at(-1)?.texto.includes('curou 50') ?? false]).toEqual([250, true])
  })

  it('o Reviver com o mesmo selo levanta com o Espírito (50), não 60', () => {
    const { loja, vez, hpDaLontra } = garcaComSeloDeDano(0)
    expect(loja.getState().agir(CENA, MESTRE, vez, naLontra(loja, REVIVER))).toBe(true)
    expect([hpDaLontra(), cena(loja).registro.at(-1)?.texto.includes('levantou com 50') ?? false]).toEqual([50, true])
  })
})
