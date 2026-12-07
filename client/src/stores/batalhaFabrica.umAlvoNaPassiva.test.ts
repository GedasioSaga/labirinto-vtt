// @vitest-environment node
/**
 * Fila 0.6.27, etapa C3 (D1 das técnicas de 07/12/2026): a condição de "um alvo por vez" (`prazo.umAlvo`) também vale
 * quando quem a põe é uma PASSIVA. Antes, o Ativar do lembrete do gatilho (o disparo da passiva montada) e o Ativar da
 * passiva de texto punham o selo direto na lista, e o primeiro alvo seguia com a condição depois de ela ir para o
 * segundo. Agora os dois passam pela mesma entrada do selo da técnica (`entradaDoSelo`): o segundo Ativar tira a
 * condição do primeiro alvo, com a linha "(um alvo por vez)".
 * Fichas, técnicas e a condição inventadas; o d20 fixo.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import type { PecaGatilho } from '../lib/batalha/mecanica/pecas'
import type { VezEsperada } from '../lib/batalha/ponte'
import { combatentesIniciais, type AutorDaAcao, type CartaDaOrdem } from '../lib/batalha/turnos'
import { condicaoDaFabrica } from '../lib/condicoes/fabrica'
import type { CondicaoNaHabilidade } from '../lib/condicoes/modelo'
import { comAs, comDano, SISTEMA_DO_LABORATORIO, tecnica } from '../lib/laboratorio/personas.testkit'
import { novoCartao, type Personagem } from '../lib/personagem'
import { lutadoresDe } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import type { CondicaoPropria } from '../types/map'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_um_alvo_na_passiva'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const IMA = 'Ímã Andante'
const ALVO_UM = 'Alvo Um'
const ALVO_DOIS = 'Alvo Dois'
const CONDICAO = 'Imantado'
/** O dano que o mestre escreve no golpe (sem dano o acerto não conta e o gatilho não pergunta). */
const DANO = 10

const ENRAIZADO = condicaoDaFabrica('enraizado')
if (ENRAIZADO === null) throw new Error('sem o Enraizado de fábrica')

/** A condição do catálogo da mesa: dura 1 turno e é de um alvo por vez. */
const NA_HABILIDADE: CondicaoNaHabilidade = { nome: CONDICAO, cor: ENRAIZADO.cor, simbolo: ENRAIZADO.simbolo, tipo: 'negativa', pecas: ENRAIZADO.pecas, prazo: { modo: 'turnos', n: 1, deNovo: 'renova', umAlvo: true }, saidas: [] }
/** A condição no catálogo da mesa: o gatilho e a passiva de texto a acham pelo nome. */
const IMANTADO: CondicaoPropria = { id: 'cond_imantado_teste', ...NA_HABILIDADE }

/** O gatilho que pergunta ao acertar e põe a condição do catálogo (pelo nome, como na ficha de verdade) no alvo acertado. */
const GATILHO: PecaGatilho = { tipo: 'gatilho', quando: 'aoAcertar', n: 1, vezes: 'sempre', pergunta: true, efeitos: [{ tipo: 'condAlvo', condicao: { nome: CONDICAO, turnos: 1 } }] }

function ima(): Personagem {
  const base = ficha(IMA, { forca: 40, agilidade: 90, resistencia: 40 }, { hp: 900, sp: 200, escudo: 0 }, {})
  const soco = tecnica('Soco Inventado', base, (golpe) => ({ ...golpe, acao: 'livre', custos: [], limite: {}, teste: { tipo: 'naoErra' }, dano: comDano(golpe, 10) }))
  const gatilho = tecnica('Gatilho Inventado', base, (modelo) => ({ ...modelo, uso: 'passiva', acao: 'livre', custos: [], limite: {}, dano: undefined, alvo: { quem: 'si', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [], pecas: [GATILHO] }))
  const deTexto = { ...novoCartao('Campo de Texto Inventado'), campos: { acao: 'Passiva', custo: '-', tempo: '-' } }
  return comAs(base, [soco, gatilho, deTexto])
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
  return { loja, idDe }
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
/** O alvo não reage ao golpe que espera (o acerto sai e o gatilho pergunta). */
function semReacao(loja: LojaDaBatalha, nome: string): void {
  const golpe = cena(loja).turnos.golpes?.[0]
  if (golpe !== undefined) expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: golpe.id, tokenId: carta(loja, nome).tokenId })).toBe(true)
}
const ultimaLinha = (loja: LojaDaBatalha): string => cena(loja).registro[cena(loja).registro.length - 1]?.texto ?? ''

describe('um alvo por vez também quando a condição vem de uma passiva (D1)', () => {
  it('o Ativar do gatilho em dois alvos seguidos: o primeiro perde a condição, e a linha diz', () => {
    const { loja, idDe } = batalha()
    const vez = vezDoIma(loja)
    const ima = carta(loja, IMA).tokenId
    const socoEm = (nome: string): void => {
      const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: idDe('Soco Inventado'), armaId: null, alvos: [{ tokenId: carta(loja, nome).tokenId, dano: DANO }], surpresa: false, perfurante: false, custo: null, acao: null }
      expect(loja.getState().motivoDoAgir(CENA, MESTRE, vez, pedido)).toBeNull()
      expect(loja.getState().agir(CENA, MESTRE, vez, pedido)).toBe(true)
      semReacao(loja, nome)
      expect(loja.getState().passiva(CENA, MESTRE, { tipo: 'passiva', tokenId: ima, cartaoId: idDe('Gatilho Inventado'), ligar: true, custo: null })).toBe(true)
    }
    socoEm(ALVO_UM)
    expect(temACondicao(loja, ALVO_UM)).toBe(true)
    socoEm(ALVO_DOIS)
    expect([temACondicao(loja, ALVO_UM), temACondicao(loja, ALVO_DOIS)]).toEqual([false, true])
    expect(ultimaLinha(loja)).toContain('(um alvo por vez)')
  })

  it('o Ativar da passiva de texto no segundo alvo tira a condição que o gatilho pôs no primeiro; o Desfazer a devolve', () => {
    const { loja, idDe } = batalha()
    const vez = vezDoIma(loja)
    const ima = carta(loja, IMA).tokenId
    const soco: PedidoDeAcao = { tipo: 'habilidade', cartaoId: idDe('Soco Inventado'), armaId: null, alvos: [{ tokenId: carta(loja, ALVO_UM).tokenId, dano: DANO }], surpresa: false, perfurante: false, custo: null, acao: null }
    expect(loja.getState().agir(CENA, MESTRE, vez, soco)).toBe(true)
    semReacao(loja, ALVO_UM)
    expect(loja.getState().passiva(CENA, MESTRE, { tipo: 'passiva', tokenId: ima, cartaoId: idDe('Gatilho Inventado'), ligar: true, custo: null })).toBe(true)
    expect(temACondicao(loja, ALVO_UM)).toBe(true)
    expect(loja.getState().passiva(CENA, MESTRE, { tipo: 'passiva', tokenId: ima, cartaoId: idDe('Campo de Texto Inventado'), ligar: true, custo: null, alvoTokenId: carta(loja, ALVO_DOIS).tokenId, selo: { nome: CONDICAO, turnos: 1 } })).toBe(true)
    expect([temACondicao(loja, ALVO_UM), temACondicao(loja, ALVO_DOIS)]).toEqual([false, true])
    expect(ultimaLinha(loja)).toContain('(um alvo por vez)')
    const linha = cena(loja).registro[cena(loja).registro.length - 1]
    if (linha === undefined) throw new Error('sem a linha do Ativar')
    expect(loja.getState().desfazer(CENA, linha.id, MESTRE)).toBe(true)
    expect([temACondicao(loja, ALVO_UM), temACondicao(loja, ALVO_DOIS)]).toEqual([true, false])
  })
})
