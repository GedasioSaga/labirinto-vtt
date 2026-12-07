// @vitest-environment node
/**
 * A condição que dura até ser gasta (pedido de 07/12/2026): a técnica de controle que GASTA a condição do alvo
 * (o efeito "tirar condições" pelo nome) tira a que o gatilho de uma passiva pôs, e sempre que é usada no alvo,
 * mesmo quando ele passa no teste. Antes, a limpeza pulava todo selo com dono (`donoId`, o que a passiva pôs), e a
 * recusa "ninguém ferido" da cura barrava a técnica de controle num alvo de vida cheia. E a condição que o gatilho põe
 * "até tirarem" (mecânica 16) não desconta mais os turnos da peça na vez de quem a tem.
 * Auditoria: só o mover (ou o que tirar no alvo) pula a recusa; a cura pura com zona num alvo de vida cheia segue recusada.
 * Fichas, técnicas e a condição inventadas; o d20 fixo em 10.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { MOTIVO_SEM_FERIDO } from '../lib/batalha/golpe'
import type { PecaGatilho } from '../lib/batalha/mecanica/pecas'
import type { VezEsperada } from '../lib/batalha/ponte'
import { combatentesIniciais, type AutorDaAcao, type CartaDaOrdem } from '../lib/batalha/turnos'
import { condicaoDaFabrica } from '../lib/condicoes/fabrica'
import { comAs, comDano, SISTEMA_DO_LABORATORIO, tecnica } from '../lib/laboratorio/personas.testkit'
import type { Personagem } from '../lib/personagem'
import { lutadoresDe } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import type { CondicaoPropria } from '../types/map'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_tirar_do_gatilho'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const IMA = 'Ímã Andante'
const ALVO_UM = 'Alvo Um'
const ALVO_DOIS = 'Alvo Dois'
const CONDICAO = 'Imantado'
/** O dano que o mestre escreve no soco (sem dano o acerto não conta e o gatilho não pergunta). */
const DANO = 10
/** A CD do puxão: com o d20 fixo em 10, o alvo passa no teste. */
const CD_QUE_O_ALVO_PASSA = 5
const CURA_COM_ZONA = 'Cura com Zona Inventada'
/** O SP da cura com zona: a recusa vem antes de cobrar, e o SP fica. */
const CUSTO_DA_CURA = 30

const ENRAIZADO = condicaoDaFabrica('enraizado')
if (ENRAIZADO === null) throw new Error('sem o Enraizado de fábrica')

/** A condição do catálogo da mesa: até tirarem, um alvo por vez. */
const IMANTADO: CondicaoPropria = { id: 'cond_imantado_gasto', nome: CONDICAO, cor: ENRAIZADO.cor, simbolo: ENRAIZADO.simbolo, tipo: 'negativa', pecas: [], prazo: { modo: 'ateTirar', deNovo: 'renova', umAlvo: true }, saidas: [] }

/** O gatilho que pergunta ao acertar e põe a condição do catálogo (pelo nome) no alvo acertado, até tirarem (mecânica 16). */
const GATILHO: PecaGatilho = { tipo: 'gatilho', quando: 'aoAcertar', n: 1, vezes: 'sempre', pergunta: true, efeitos: [{ tipo: 'condAlvo', condicao: { nome: CONDICAO, turnos: 1 }, ateTirar: true }] }

function ima(): Personagem {
  const base = ficha(IMA, { forca: 40, agilidade: 90, resistencia: 40 }, { hp: 900, sp: 200, escudo: 0 }, {})
  const soco = tecnica('Soco Inventado', base, (golpe) => ({ ...golpe, acao: 'livre', custos: [], limite: {}, teste: { tipo: 'naoErra' }, dano: comDano(golpe, DANO) }))
  const gatilho = tecnica('Gatilho Inventado', base, (modelo) => ({ ...modelo, uso: 'passiva', acao: 'livre', custos: [], limite: {}, dano: undefined, alvo: { quem: 'si', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [], pecas: [GATILHO] }))
  // O controle que gasta: teste de Força, "se passar, nada acontece", empurra 1 casa e tira a condição pelo nome.
  const puxao = tecnica('Puxão Inventado', base, (golpe) => ({
    ...golpe,
    acao: 'livre',
    custos: [],
    limite: {},
    dano: undefined,
    alvo: { quem: 'inimigos', forma: { tipo: 'um' } },
    teste: { tipo: 'resistencia', alvo: { atributo: 'forca' }, cd: { fixo: CD_QUE_O_ALVO_PASSA }, sePassar: 'nada' },
    efeitos: [
      { tipo: 'mover', quem: 'alvo', rumo: 'longe', casas: 1 },
      { tipo: 'tirarSelos', quais: { nomes: [CONDICAO] } },
    ],
  }))
  // A cura pura que deixa zona (auditoria de 07/12): a zona não faz dela "algo além da cura" no alvo de vida cheia.
  const curaComZona = tecnica(CURA_COM_ZONA, base, (golpe) => ({
    ...golpe,
    acao: 'livre',
    custos: [{ recurso: 'sp', quanto: { fixo: CUSTO_DA_CURA }, quando: 'aoUsar' }],
    limite: {},
    dano: undefined,
    alvo: { quem: 'aliados', forma: { tipo: 'raio', casas: 1 } },
    teste: { tipo: 'naoErra' },
    efeitos: [
      { tipo: 'cura', recurso: 'hp', quanto: { fixo: 50 }, emQuem: 'alvo' },
      { tipo: 'zona', rodadas: 2, presa: 'chao', pegas: [{ quem: 'inimigos', condicao: { nome: CONDICAO, turnos: 1 } }] },
    ],
  }))
  return comAs(base, [soco, gatilho, puxao, curaComZona])
}

const alvo = (nome: string): Personagem => ficha(nome, { forca: 10, agilidade: 10, resistencia: 10 }, { hp: 900, sp: 100, escudo: 0 }, {})

function batalha() {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: ima(), lado: 'a' }, { ficha: alvo(ALVO_UM), lado: 'b' }, { ficha: alvo(ALVO_DOIS), lado: 'b' }]))
  const loja = criarBatalhaStore({ ...mesa, catalogoDeCondicoes: () => [IMANTADO] }, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const idDe = (nome: string): string => {
    const cartao = (mesa.personagens().find((personagem) => personagem.nome === IMA)?.abas.habilidades ?? []).find((candidato) => candidato.nome === nome)
    if (cartao === undefined) throw new Error(`sem ${nome}`)
    return cartao.id
  }
  const spDoIma = (): number | undefined => mesa.personagens().find((personagem) => personagem.nome === IMA)?.recursos.sp
  return { loja, idDe, spDoIma }
}

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

function carta(loja: LojaDaBatalha, nome: string): CartaDaOrdem {
  const achada = cena(loja).turnos.cartas.find((candidata) => candidata.nome === nome && candidata.extra === undefined)
  if (achada === undefined) throw new Error(`sem a carta de ${nome}`)
  return achada
}

function vezDoIma(loja: LojaDaBatalha): VezEsperada {
  for (let i = 0; i < 4; i += 1) {
    const { turnos } = cena(loja)
    if (turnos.vez === null) throw new Error('sem vez')
    const vez = { cartaId: turnos.vez, rodada: turnos.rodada }
    if (turnos.cartas.find((candidata) => candidata.id === turnos.vez)?.nome === IMA) return vez
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error('a vez do Ímã não chegou')
}

const temACondicao = (loja: LojaDaBatalha, nome: string): boolean => (cena(loja).turnos.selos ?? []).some((selo) => selo.tokenId === carta(loja, nome).tokenId && selo.nome === CONDICAO)
const pedidoEm = (loja: LojaDaBatalha, cartaoId: string, nome: string, dano: number | null): PedidoDeAcao => ({ tipo: 'habilidade', cartaoId, armaId: null, alvos: [{ tokenId: carta(loja, nome).tokenId, dano }], surpresa: false, perfurante: false, custo: null, acao: null })
const ultimaLinha = (loja: LojaDaBatalha): string => cena(loja).registro[cena(loja).registro.length - 1]?.texto ?? ''

describe('a técnica de controle gasta a condição que a passiva pôs', () => {
  it('tira pelo nome a condição posta pelo gatilho, mesmo com o alvo passando no teste', () => {
    const { loja, idDe } = batalha()
    const vez = vezDoIma(loja)
    expect(loja.getState().agir(CENA, MESTRE, vez, pedidoEm(loja, idDe('Soco Inventado'), ALVO_UM, DANO))).toBe(true)
    const golpe = cena(loja).turnos.golpes?.[0]
    if (golpe !== undefined) expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: golpe.id, tokenId: carta(loja, ALVO_UM).tokenId })).toBe(true)
    expect(loja.getState().passiva(CENA, MESTRE, { tipo: 'passiva', tokenId: carta(loja, IMA).tokenId, cartaoId: idDe('Gatilho Inventado'), ligar: true, custo: null })).toBe(true)
    expect(temACondicao(loja, ALVO_UM)).toBe(true)
    expect(loja.getState().agir(CENA, MESTRE, vez, pedidoEm(loja, idDe('Puxão Inventado'), ALVO_UM, null))).toBe(true)
    expect(ultimaLinha(loja)).toContain('nada acontece')
    expect(temACondicao(loja, ALVO_UM)).toBe(false)
    expect(ultimaLinha(loja)).toContain(`tirou ${CONDICAO}`)
  })

  it('a condição do gatilho "até tirarem" passa pelas vezes de quem a tem e pela volta de quem pôs', () => {
    const { loja, idDe } = batalha()
    const vez = vezDoIma(loja)
    expect(loja.getState().agir(CENA, MESTRE, vez, pedidoEm(loja, idDe('Soco Inventado'), ALVO_UM, DANO))).toBe(true)
    const golpe = cena(loja).turnos.golpes?.[0]
    if (golpe !== undefined) expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: golpe.id, tokenId: carta(loja, ALVO_UM).tokenId })).toBe(true)
    expect(loja.getState().passiva(CENA, MESTRE, { tipo: 'passiva', tokenId: carta(loja, IMA).tokenId, cartaoId: idDe('Gatilho Inventado'), ligar: true, custo: null })).toBe(true)
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
    // As vezes dos dois alvos passam (o Ímã é o primeiro da rodada) e a dele volta: a condição fica.
    const daVolta = vezDoIma(loja)
    expect(temACondicao(loja, ALVO_UM)).toBe(true)
    expect(loja.getState().passarVez(CENA, MESTRE, daVolta)).toBe(true)
    vezDoIma(loja)
    expect(temACondicao(loja, ALVO_UM)).toBe(true)
  })

  it('não recusa o controle que move e tira a condição num alvo de vida cheia e sem ela ("ninguém ferido" é da cura)', () => {
    const { loja, idDe } = batalha()
    const vez = vezDoIma(loja)
    const pedido = pedidoEm(loja, idDe('Puxão Inventado'), ALVO_DOIS, null)
    expect(loja.getState().motivoDoAgir(CENA, MESTRE, vez, pedido)).toBeNull()
    expect(loja.getState().agir(CENA, MESTRE, vez, pedido)).toBe(true)
  })

  it('a cura pura com zona num alvo de vida cheia segue recusada e não gasta o SP', () => {
    const { loja, idDe, spDoIma } = batalha()
    const vez = vezDoIma(loja)
    const antes = spDoIma()
    const pedido = pedidoEm(loja, idDe(CURA_COM_ZONA), IMA, null)
    expect(loja.getState().motivoDoAgir(CENA, MESTRE, vez, pedido)).toBe(MOTIVO_SEM_FERIDO)
    expect(loja.getState().agir(CENA, MESTRE, vez, pedido)).toBe(false)
    expect(spDoIma()).toBe(antes)
  })
})
