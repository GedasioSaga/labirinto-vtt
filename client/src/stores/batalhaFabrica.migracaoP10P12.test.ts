// @vitest-environment node
/**
 * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, peças P10 a P12): o motor de verdade (a store do
 * app sobre a mesa em memória do treino) com as técnicas MONTADAS pelas peças novas, em fichas inventadas. A regra é a
 * mesma da tabela à mão (o rebate, o dano contra o selo da passiva, o evoluir que pede o selo); aqui o motor tem de achá-la
 * pelo cartão da ficha de quem usa (R2), e não pelo id da tabela.
 */
import { describe, expect, it } from 'vitest'
import type { Casa } from '../lib/batalha/area'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { MOTIVO_DO_EVOLUIR_PEDE } from '../lib/batalha/mecanica/leitura'
import type { MecanicaV1 } from '../lib/batalha/mecanica/modelo'
import type { MesaDaBatalha } from '../lib/batalha/mesa'
import type { VezEsperada } from '../lib/batalha/ponte'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { comDano, tecnica } from '../lib/laboratorio/personas.testkit'
import { numeroDaFicha, type CartaoDaFicha, type Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type MesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const BRUTO = 'Bruto Inventado'
const DONA = 'Dona Inventada'
const ALIADO = 'Aliado Inventado'

/** Sem alcance: a mesa deste teste tem casas, e o golpe colado do modelo não alcançaria. */
const LONGE: MecanicaV1['alvo'] = { quem: 'inimigos', forma: { tipo: 'um' } }
const comAs = (base: Personagem, habilidades: CartaoDaFicha[]): Personagem => ({ ...base, abas: { ...base.abas, habilidades } })

const baseDoBruto = ficha(BRUTO, { forca: 10 }, { hp: 2000, sp: 300, escudo: 0 }, {})
const martelo = tecnica('Martelo Inventado', baseDoBruto, (g): MecanicaV1 => ({ ...g, alvo: LONGE, limite: { overload: true }, custos: [], dano: comDano(g, 100) }))
const baseDaDona = ficha(DONA, { forca: 50 }, { hp: 700, sp: 200, escudo: 0 }, {})
/** P10: Overload, ativa ou reação, que rebate o que chegou + Força, também pelo aliado no 6x6 à frente dela. */
const trovao = tecnica('Trovão Inventado', baseDaDona, (g): MecanicaV1 => ({ ...g, uso: 'ativaOuReacao', limite: { overload: true }, custos: [], dano: comDano(g, 40), pecas: [{ tipo: 'devolve', escolha: false, divide: 1, soma: 'forca', doQueChega: { perto: { tipo: 'frente', lado: 6 } } }] }))
/** P11: a passiva cujo selo soma +15 em todo golpe da dona em quem o tem. */
const olhar = tecnica('Olhar Inventado', baseDaDona, (g): MecanicaV1 => ({ ...g, uso: 'passiva', custos: [], efeitos: [{ tipo: 'selo', nome: 'Analisado Inventado', duracao: 'ateTirar', natureza: 'debuff', danoDoDonoContra: 15 }] }), 'debuff')
/** P12: evolui (para a Maior) só com o selo do Olhar posto pela dona. */
const cacadaMontada = tecnica('Caçada Inventada', baseDaDona, (g): MecanicaV1 => ({ ...g, alvo: LONGE, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(g, 30), evolucao: { pedeOSeloDe: olhar.id, voltaDepoisDoOverload: true } }))
const cacada: CartaoDaFicha = { ...cacadaMontada, extras: [...cacadaMontada.extras, { nome: 'Evolution', valor: 'Vira a Caçada Maior Inventada, como Overload' }, { nome: 'Evolui para', valor: 'Caçada Maior Inventada' }] }
const maior = tecnica('Caçada Maior Inventada', baseDaDona, (g): MecanicaV1 => ({ ...g, limite: { overload: true }, custos: [], dano: comDano(g, 90) }))

/** A dona em (5, 5) sem frente (vale qualquer lado), o aliado em (3, 5), o Bruto longe (10, 1). */
function batalha(): { loja: LojaDaBatalha; mesa: MesaEmMemoria } {
  const aliado = ficha(ALIADO, { forca: 10 }, { hp: 500, sp: 0, escudo: 0 }, {})
  const lutadores = lutadoresDe([{ ficha: comAs(baseDoBruto, [martelo]), lado: 'a' }, { ficha: comAs(baseDaDona, [trovao, olhar, cacada, maior]), lado: 'b' }, { ficha: aliado, lado: 'b' }])
  const memoria = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadores)
  const casas = new Map<string, Casa>([[DONA, { col: 5, row: 5 }], [ALIADO, { col: 3, row: 5 }], [BRUTO, { col: 10, row: 1 }]])
  const comPosicoes: MesaDaBatalha = {
    ...memoria,
    posicaoDoToken: (_cena, tokenId) => {
      const casa = casas.get(memoria.tokens().find((candidato) => candidato.id === tokenId)?.name ?? '')
      return casa === undefined ? null : { casa, direcao: null }
    },
  }
  const loja = criarBatalhaStore(comPosicoes, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = memoria.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, memoria.personagens(), memoria.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  return { loja, mesa: memoria }
}

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

const carta = (loja: LojaDaBatalha, nome: string) => {
  const achada = cena(loja).turnos.cartas.find((candidata) => candidata.nome === nome)
  if (achada === undefined) throw new Error(`sem a carta de ${nome}`)
  return achada
}

function naVezDe(loja: LojaDaBatalha, nome: string): VezEsperada {
  for (let i = 0; i < 4; i += 1) {
    const { turnos } = cena(loja)
    if (turnos.vez === null) throw new Error('sem vez')
    if (turnos.cartas.find((candidata) => candidata.id === turnos.vez)?.nome === nome) return { cartaId: turnos.vez, rodada: turnos.rodada }
    expect(loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez, rodada: turnos.rodada })).toBe(true)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

const hp = (mesa: MesaEmMemoria, nome: string): number => numeroDaFicha(mesa.personagens().find((candidato) => candidato.nome === nome)?.recursos ?? {}, 'hp')
const golpe = (cartaoId: string, alvo: string, dano: number): PedidoDeAcao => ({ tipo: 'habilidade', cartaoId, armaId: null, alvos: [{ tokenId: alvo, dano }], surpresa: false, perfurante: false, custo: null, acao: null })

/** Põe o selo da passiva da dona (opção principal) no Bruto, como o Ativar da tira Passivas o deixa. */
function comOSeloDoOlhar(loja: LojaDaBatalha): void {
  const atual = cena(loja)
  const selo = { id: 'selo_olhar', tokenId: carta(loja, BRUTO).tokenId, nome: 'Analisado Inventado', turnos: null, total: null, cartaoId: olhar.id, donoId: carta(loja, DONA).personagemId ?? '' }
  loja.setState((estado) => ({ cenas: { ...estado.cenas, [CENA]: { ...atual, turnos: { ...atual.turnos, selos: [...(atual.turnos.selos ?? []), selo] } } } }))
}

describe('migração das habilidades P10 a P12 no motor, pelo cartão montado', () => {
  it('P10: o Overload do Bruto no aliado perto da dona pergunta a ela; o rebate pelo cartão montado anula no aliado e volta 100 + 50', () => {
    const { loja, mesa } = batalha()
    const doAliado = carta(loja, ALIADO).tokenId
    const daDona = carta(loja, DONA).tokenId
    expect(loja.getState().agir(CENA, MESTRE, naVezDe(loja, BRUTO), golpe(martelo.id, doAliado, 100))).toBe(true)
    const esperando = cena(loja).turnos.golpes?.[0]
    const reagiu = loja.getState().reagir(CENA, MESTRE, { tipo: 'tecnica', golpeId: esperando?.id ?? '', tokenId: doAliado, cartaoId: trovao.id, saida: 'contra', custo: null, por: daDona })
    expect([esperando?.alvos[0]?.porPerto, reagiu, hp(mesa, ALIADO), hp(mesa, BRUTO), cena(loja).registro.at(-1)?.texto.includes('rebateu 150 em Bruto Inventado (100 + 50)')]).toEqual([[daDona], true, 500, 1850, true])
  })

  it('P11 e P12: sem o selo do Olhar, evoluir a Caçada é recusado; com ele, vale, e o golpe da dona no Bruto soma +15', () => {
    const { loja, mesa } = batalha()
    const daDona = carta(loja, DONA).tokenId
    const evoluir = { tipo: 'evoluir' as const, tokenId: daDona, cartaoId: cacada.id, custo: null }
    const semOSelo = loja.getState().motivoDoEvoluir(CENA, MESTRE, evoluir)
    comOSeloDoOlhar(loja)
    const comOSelo = loja.getState().motivoDoEvoluir(CENA, MESTRE, evoluir)
    expect(loja.getState().agir(CENA, MESTRE, naVezDe(loja, DONA), golpe(cacada.id, carta(loja, BRUTO).tokenId, 30))).toBe(true)
    // O "não erra" pode resolver na hora; se o golpe esperar a reação, o Bruto não reage.
    const esperando = cena(loja).turnos.golpes?.[0]
    if (esperando !== undefined) loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: esperando.id, tokenId: carta(loja, BRUTO).tokenId })
    expect([semOSelo, comOSelo, hp(mesa, BRUTO)]).toEqual([MOTIVO_DO_EVOLUIR_PEDE, null, 1955])
  })
})
