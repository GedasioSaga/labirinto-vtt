// @vitest-environment node
/**
 * Resistir não é esquivar (decisão do dono, 07/12/2026): quando o alvo passa no teste da técnica com disputa ao usar
 * ("não pegou: nada acontece"), o motor segue sem dano, sem selo e sem reação, mas isso não conta como esquiva. O
 * acumulador "Esquivar" e o gatilho "Ao esquivar de um golpe" só valem numa esquiva de verdade (a reação que deu Esquiva).
 * O "Sem dano" do mestre também não é esquivar (decisão do dono, 08/12/2026).
 * Fichas, técnicas e o acumulador inventados; o d20 fixo.
 */
import { describe, expect, it } from 'vitest'
import { nivelDoAcumulador } from '../lib/batalha/acumuladorNaBatalha'
import type { AlvoDoGolpe, GolpeDaBatalha, PedidoDeAcao } from '../lib/batalha/combate'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { passarSemDano, resolverAlvo } from '../lib/batalha/golpe'
import type { VezEsperada } from '../lib/batalha/ponte'
import { esquivouDeVerdade } from '../lib/batalha/rastro'
import { VERSAO_DO_ACUMULADOR, type AcumuladorDaFicha } from '../lib/batalha/requisitos/modelo'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { comAs, comDano, passivaComGatilho, SISTEMA_DO_LABORATORIO, tecnica } from '../lib/laboratorio/personas.testkit'
import { novoCartao, numeroDaFicha, type CartaoDaFicha, type Personagem } from '../lib/personagem'
import { lutadoresDe } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_esquiva_resistida'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const PUXADOR = 'Puxador Inventado'
const ALVO = 'Alvo Ligeiro'
const DANO = 10
const HP_DO_ALVO = 900
/** A CD do puxão: com o d20 fixo em 10 e Força 10, o alvo passa no teste. */
const CD_QUE_O_ALVO_PASSA = 5
/** O d20 da reação que libera a Esquiva (e o contra-ataque, que o teste não escolhe). */
const D20_QUE_ESQUIVA = 20
const CONDICAO_DO_INSTINTO = 'Fortalecido'
const LINHA_DO_GATILHO = 'Instinto Inventado (Ao esquivar)'

const REFLEXO = {
  v: VERSAO_DO_ACUMULADOR,
  id: 'acu_reflexo_inventado',
  nome: 'Reflexo Inventado',
  maximo: 3,
  sobe: [{ quando: 'esquiva', quanto: 1 }],
  desce: [{ quando: 'fimDaBatalha' }],
  ganho: { ganho: 'nada' },
} satisfies AcumuladorDaFicha

function puxador(): Personagem {
  const base = ficha(PUXADOR, { forca: 40, agilidade: 90, resistencia: 40 }, { hp: 900, sp: 200, escudo: 0 }, {})
  const soco = tecnica('Soco Inventado', base, (golpe) => ({ ...golpe, acao: 'livre', custos: [], limite: {}, dano: comDano(golpe, DANO) }))
  // A disputa ao usar: teste de Força do alvo, "se passar, nada acontece" (como a Atração Brutal, inventada). Com dano:
  // o alvo sem dano não é alvo de ataque, e nem a esquiva de verdade contaria nele.
  const puxao = tecnica('Puxão Inventado', base, (golpe) => ({
    ...golpe,
    acao: 'livre',
    custos: [],
    limite: {},
    dano: comDano(golpe, DANO),
    alvo: { quem: 'inimigos', forma: { tipo: 'um' } },
    teste: { tipo: 'resistencia', alvo: { atributo: 'forca' }, cd: { fixo: CD_QUE_O_ALVO_PASSA }, sePassar: 'nada' },
    efeitos: [{ tipo: 'mover', quem: 'alvo', rumo: 'longe', casas: 1 }],
  }))
  return comAs(base, [soco, puxao])
}

/** O alvo com o acumulador que sobe ao esquivar e a passiva que dispara "Ao esquivar de um golpe". */
function alvoLigeiro(): Personagem {
  const base = ficha(ALVO, { forca: 10, agilidade: 10, resistencia: 10 }, { hp: HP_DO_ALVO, sp: 100, escudo: 0 }, {})
  const reflexo: CartaoDaFicha = { ...novoCartao(REFLEXO.nome), acumulador: { ...REFLEXO } }
  const instinto = passivaComGatilho('Instinto Inventado', base, { quando: 'aoEsquivar', efeitos: [{ tipo: 'condSi', condicao: { nome: CONDICAO_DO_INSTINTO, turnos: 1 } }] })
  return comAs(base, [reflexo, instinto])
}

function batalha(d20: number) {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: puxador(), lado: 'a' }, { ficha: alvoLigeiro(), lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => d20, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const idDe = (nome: string): string => {
    const cartao = (mesa.personagens().find((personagem) => personagem.nome === PUXADOR)?.abas.habilidades ?? []).find((candidato) => candidato.nome === nome)
    if (cartao === undefined) throw new Error(`sem ${nome}`)
    return cartao.id
  }
  const hpDoAlvo = (): number => numeroDaFicha(mesa.personagens().find((personagem) => personagem.nome === ALVO)?.recursos ?? {}, 'hp')
  return { loja, idDe, hpDoAlvo }
}

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

function tokenDe(loja: LojaDaBatalha, nome: string): string {
  const achada = cena(loja).turnos.cartas.find((carta) => carta.nome === nome)
  if (achada === undefined) throw new Error(`sem a carta de ${nome}`)
  return achada.tokenId
}

function vezDoPuxador(loja: LojaDaBatalha): VezEsperada {
  for (let i = 0; i < 4; i += 1) {
    const { turnos } = cena(loja)
    if (turnos.vez === null) throw new Error('sem vez')
    const vez = { cartaId: turnos.vez, rodada: turnos.rodada }
    if (turnos.cartas.find((carta) => carta.id === turnos.vez)?.nome === PUXADOR) return vez
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error('a vez do Puxador não chegou')
}

const temLinhaCom = (loja: LojaDaBatalha, texto: string): boolean => cena(loja).registro.some((linha) => linha.texto.includes(texto) && linha.desfeita === undefined)

/** O nível do Reflexo, o gatilho no registro e o Fortalecido no alvo: as três marcas de que ele esquivou. */
function marcasDaEsquiva(loja: LojaDaBatalha): { reflexo: number; linhaDoGatilho: boolean; fortalecido: boolean } {
  const carta = cena(loja).turnos.cartas.find((candidata) => candidata.nome === ALVO)
  const combate = carta === undefined || carta.personagemId === null ? undefined : cena(loja).turnos.combate?.[carta.personagemId]
  return {
    reflexo: nivelDoAcumulador(combate, REFLEXO.id),
    linhaDoGatilho: temLinhaCom(loja, LINHA_DO_GATILHO),
    fortalecido: (cena(loja).turnos.selos ?? []).some((selo) => selo.tokenId === tokenDe(loja, ALVO) && selo.nome === CONDICAO_DO_INSTINTO),
  }
}

const pedidoEm = (loja: LojaDaBatalha, cartaoId: string, dano: number | null): PedidoDeAcao => ({ tipo: 'habilidade', cartaoId, armaId: null, alvos: [{ tokenId: tokenDe(loja, ALVO), dano }], surpresa: false, perfurante: false, custo: null, acao: null })

describe('resistir ao teste da técnica não é esquivar', () => {
  it('o alvo que passa no teste do puxão não sobe o "Esquivar" nem dispara o "Ao esquivar"; o resto segue (nada acontece, sem dano)', () => {
    const { loja, idDe, hpDoAlvo } = batalha(10)
    expect(loja.getState().agir(CENA, MESTRE, vezDoPuxador(loja), pedidoEm(loja, idDe('Puxão Inventado'), DANO))).toBe(true)
    expect([temLinhaCom(loja, 'nada acontece'), hpDoAlvo(), cena(loja).turnos.golpes ?? []]).toEqual([true, HP_DO_ALVO, []])
    expect(marcasDaEsquiva(loja)).toEqual({ reflexo: 0, linhaDoGatilho: false, fortalecido: false })
  })

  it('a esquiva de verdade (a reação que deu Esquiva) segue subindo o "Esquivar" e disparando o "Ao esquivar"', () => {
    const { loja, idDe, hpDoAlvo } = batalha(D20_QUE_ESQUIVA)
    expect(loja.getState().agir(CENA, MESTRE, vezDoPuxador(loja), pedidoEm(loja, idDe('Soco Inventado'), DANO))).toBe(true)
    const golpe = cena(loja).turnos.golpes?.[0]
    if (golpe === undefined) throw new Error('o golpe não esperou a reação do alvo')
    expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'rolar', golpeId: golpe.id, tokenId: tokenDe(loja, ALVO), modificador: 0 })).toBe(true)
    if ((cena(loja).turnos.golpes ?? []).some((esperando) => esperando.id === golpe.id)) expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'escolher', golpeId: golpe.id, tokenId: tokenDe(loja, ALVO), saida: 'esquiva' })).toBe(true)
    expect(hpDoAlvo()).toBe(HP_DO_ALVO)
    expect(marcasDaEsquiva(loja)).toEqual({ reflexo: 1, linhaDoGatilho: true, fortalecido: true })
  })
})

/**
 * O "Sem dano" do mestre não é esquivar (decisão do dono, 08/12/2026): o mestre decide que o golpe não pegou. O alvo
 * passa sem dano, como antes, mas não sobe o "Esquivar", não dispara o "Ao esquivar" e o registro não diz "esquivou".
 */
describe('o "Sem dano" do mestre não é esquivar', () => {
  it('o alvo que passou sem dano não esquivou de verdade; o que escolheu a Esquiva, sim', () => {
    const alvo = { tokenId: 'tk_alvo_inventado', personagemId: 'per_alvo_inventado', dano: DANO, podeReagir: true }
    const golpe: GolpeDaBatalha = {
      id: 'golpe_inventado',
      linhaId: 'linha_inventada',
      cartaId: 'carta_inventada',
      rodada: 1,
      atacanteTokenId: 'tk_puxador_inventado',
      atacantePersonagemId: 'per_puxador_inventado',
      autor: MESTRE,
      nome: 'Soco Inventado',
      surpresa: false,
      overload: false,
      perfurante: false,
      alvos: [alvo],
    }
    const resolvidoPor = (novo: GolpeDaBatalha): AlvoDoGolpe => {
      const achado = novo.alvos[0]
      if (achado === undefined) throw new Error('o golpe perdeu o alvo')
      return achado
    }
    const semDano = resolvidoPor(passarSemDano(golpe, alvo.tokenId))
    expect([semDano.saida, semDano.danoFinal, semDano.semDano, esquivouDeVerdade(semDano)]).toEqual(['esquiva', 0, true, false])
    expect(esquivouDeVerdade(resolvidoPor(resolverAlvo(golpe, alvo.tokenId, 'esquiva')))).toBe(true)
  })

  it('depois do d20 que liberava a Esquiva: o alvo passa sem dano, sem o "Esquivar", sem o "Ao esquivar" e sem "esquivou" no registro', () => {
    const { loja, idDe, hpDoAlvo } = batalha(D20_QUE_ESQUIVA)
    expect(loja.getState().agir(CENA, MESTRE, vezDoPuxador(loja), pedidoEm(loja, idDe('Soco Inventado'), DANO))).toBe(true)
    const golpe = cena(loja).turnos.golpes?.[0]
    if (golpe === undefined) throw new Error('o golpe não esperou a reação do alvo')
    expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'rolar', golpeId: golpe.id, tokenId: tokenDe(loja, ALVO), modificador: 0 })).toBe(true)
    expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'semDano', golpeId: golpe.id, tokenId: tokenDe(loja, ALVO) })).toBe(true)
    expect([temLinhaCom(loja, 'passou sem dano'), temLinhaCom(loja, 'esquivou'), hpDoAlvo()]).toEqual([true, false, HP_DO_ALVO])
    expect(marcasDaEsquiva(loja)).toEqual({ reflexo: 0, linhaDoGatilho: false, fortalecido: false })
  })
})
