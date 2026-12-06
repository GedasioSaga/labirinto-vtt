// @vitest-environment node
/**
 * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, rodada 2, M4; pendência P12 do §8): a técnica
 * MONTADA com a Evolução que pede o selo e que volta, numa ficha inventada, agora com um bloco de requisitos no cartão. A
 * tela, ao escolher a versão evoluída, cria o grupo "Para evoluir" (vazio); REQUISITOS D corta a tabela à mão de quem tem
 * bloco, mas as peças da própria carta continuam valendo (o motor de verdade: a store do app sobre a mesa em memória).
 */
import { describe, expect, it } from 'vitest'
import type { Casa } from '../lib/batalha/area'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { MOTIVO_DO_EVOLUIR_PEDE } from '../lib/batalha/mecanica/leitura'
import type { MecanicaV1 } from '../lib/batalha/mecanica/modelo'
import type { MesaDaBatalha } from '../lib/batalha/mesa'
import type { VezEsperada } from '../lib/batalha/ponte'
import { VERSAO_DOS_REQUISITOS } from '../lib/batalha/requisitos/modelo'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { comDano, tecnica } from '../lib/laboratorio/personas.testkit'
import type { CartaoDaFicha, Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { comEvoluir } from '../components/batalha/editor/requisitosDoCartao'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const BRUTO = 'Bruto Quatro Inventado'
const DONA = 'Dona Quatro Inventada'

/** Sem alcance: a mesa deste teste tem casas, e o golpe colado do modelo não alcançaria. */
const LONGE: MecanicaV1['alvo'] = { quem: 'inimigos', forma: { tipo: 'um' } }
const comAs = (base: Personagem, habilidades: CartaoDaFicha[]): Personagem => ({ ...base, abas: { ...base.abas, habilidades } })

const baseDoBruto = ficha(BRUTO, { forca: 10 }, { hp: 3000, sp: 300, escudo: 0 }, {})
const baseDaDona = ficha(DONA, { forca: 40 }, { hp: 800, sp: 250, escudo: 0 }, {})
/** A passiva cujo selo (opção principal) a evolução pede. */
const mira = tecnica('Mira Quatro Inventada', baseDaDona, (g): MecanicaV1 => ({ ...g, uso: 'passiva', custos: [], efeitos: [{ tipo: 'selo', nome: 'Mirado Inventado', duracao: 'ateTirar', natureza: 'debuff' }] }), 'debuff')
const montada = tecnica('Rajada Quatro Inventada', baseDaDona, (g): MecanicaV1 => ({ ...g, alvo: LONGE, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(g, 25), evolucao: { pedeOSeloDe: mira.id, voltaDepoisDoOverload: true } }))
const comOLink: CartaoDaFicha = { ...montada, extras: [...montada.extras, { nome: 'Evolution', valor: 'Vira a Rajada Maior Quatro Inventada, como Overload' }, { nome: 'Evolui para', valor: 'Rajada Maior Quatro Inventada' }] }
/** O que a tela grava ao escolher a versão evoluída: o grupo "Para evoluir" vazio (`comEvoluir(..., [])`). */
const comOGrupo = comEvoluir(comOLink, [])
/** Um bloco sem o grupo "Para evoluir" (só o "Para usar", vazio): a volta é a das peças, não a do grupo. */
const comBlocoDeUsar: CartaoDaFicha = { ...comOLink, requisitos: { v: VERSAO_DOS_REQUISITOS, usar: { todos: [] } } }
const maior = tecnica('Rajada Maior Quatro Inventada', baseDaDona, (g): MecanicaV1 => ({ ...g, alvo: LONGE, limite: { overload: true }, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(g, 70) }))

function batalha(rajada: CartaoDaFicha): LojaDaBatalha {
  const lutadores = lutadoresDe([{ ficha: baseDoBruto, lado: 'a' }, { ficha: comAs(baseDaDona, [mira, rajada, maior]), lado: 'b' }])
  const memoria = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadores)
  const casas = new Map<string, Casa>([[DONA, { col: 5, row: 5 }], [BRUTO, { col: 10, row: 1 }]])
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
  return loja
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

const golpe = (cartaoId: string, alvo: string, dano: number): PedidoDeAcao => ({ tipo: 'habilidade', cartaoId, armaId: null, alvos: [{ tokenId: alvo, dano }], surpresa: false, perfurante: false, custo: null, acao: null })

/** Põe o selo da Mira (opção principal) no Bruto, como o Ativar da tira Passivas o deixa. */
function comOSeloDaMira(loja: LojaDaBatalha): void {
  const atual = cena(loja)
  const selo = { id: 'selo_mira', tokenId: carta(loja, BRUTO).tokenId, nome: 'Mirado Inventado', turnos: null, total: null, cartaoId: mira.id, donoId: carta(loja, DONA).personagemId ?? '' }
  loja.setState((estado) => ({ cenas: { ...estado.cenas, [CENA]: { ...atual, turnos: { ...atual.turnos, selos: [...(atual.turnos.selos ?? []), selo] } } } }))
}

/** O Bruto não reage ao golpe que ficou esperando (o "não erra" pode resolver na hora). */
function semReacao(loja: LojaDaBatalha): void {
  const esperando = cena(loja).turnos.golpes?.[0]
  if (esperando !== undefined) loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: esperando.id, tokenId: carta(loja, BRUTO).tokenId })
}

describe('migração das habilidades M4 (P12): a evolução da técnica montada vale com o bloco de requisitos', () => {
  it('com o grupo "Para evoluir" que a tela cria, sem o selo da passiva o Evoluir é recusado; com ele, vale', () => {
    const loja = batalha(comOGrupo)
    const evoluir = { tipo: 'evoluir' as const, tokenId: carta(loja, DONA).tokenId, cartaoId: comOGrupo.id, custo: null }
    const semOSelo = loja.getState().motivoDoEvoluir(CENA, MESTRE, evoluir)
    comOSeloDaMira(loja)
    expect([comOGrupo.requisitos !== undefined, semOSelo, loja.getState().motivoDoEvoluir(CENA, MESTRE, evoluir)]).toEqual([true, MOTIVO_DO_EVOLUIR_PEDE, null])
  })

  it('com bloco sem o grupo "Para evoluir", depois da evoluída (Overload) usada, a técnica volta', () => {
    const loja = batalha(comBlocoDeUsar)
    const daDona = carta(loja, DONA).tokenId
    const doBruto = carta(loja, BRUTO).tokenId
    comOSeloDaMira(loja)
    const evoluiu = loja.getState().evoluir(CENA, MESTRE, { tipo: 'evoluir', tokenId: daDona, cartaoId: comBlocoDeUsar.id, custo: null })
    const usouAMaior = loja.getState().agir(CENA, MESTRE, naVezDe(loja, DONA), golpe(maior.id, doBruto, 70))
    semReacao(loja)
    expect(loja.getState().passarVez(CENA, MESTRE, naVezDe(loja, DONA))).toBe(true)
    const voltou = loja.getState().agir(CENA, MESTRE, naVezDe(loja, DONA), golpe(comBlocoDeUsar.id, doBruto, 25))
    expect([evoluiu, usouAMaior, voltou, cena(loja).registro.at(-1)?.texto ?? '']).toEqual([true, true, true, expect.stringContaining('Rajada Quatro Inventada')])
  })
})
