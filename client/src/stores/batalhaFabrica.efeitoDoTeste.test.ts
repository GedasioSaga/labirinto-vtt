// @vitest-environment node
/**
 * Dados 3D, E2 (docs/design/dados-3d/PLANO.md; bug do dono de 07/12: o Vincent rola a CD da Marca, tira 15 e a tela diz
 * "Esquivou"). Os três testes contra CD que iam como efeito 'reacao' (a tela desenhava com as faixas da reação) agora
 * vão como 'teste', com a origem, quem rola, o d20 e a CD: a Marca, o "Tentar sair" do selo e o teste do fim da vez.
 * Na store do app sobre a mesa em memória, com o d20 fixo. Nenhum d20 a mais: o dado do efeito é o mesmo do registro.
 */
import { describe, expect, it } from 'vitest'
import type { EfeitoDaBatalha } from '../lib/batalha/combate'
import { chaveDaSaida } from '../lib/batalha/condicoesNaVez'
import { modificadorDoTeste } from '../lib/batalha/marca'
import { combatentesIniciais, type AutorDaAcao, type CartaDaOrdem } from '../lib/batalha/turnos'
import { lerCondicaoPropria } from '../lib/condicoesProprias'
import { personagemDoArquivo, type Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE, VINCENT } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import type { CondicaoPropria } from '../types/map'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_do_efeito_do_teste'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const PRESO = 'Preso no Teste'

function ficha(dados: Record<string, unknown>): Personagem {
  const lida = personagemDoArquivo(dados)
  if (lida === null) throw new Error('ficha de teste inválida')
  return lida
}

/** Age depois do Vincent (Agilidade 20 contra 35). */
const HECTOR = ficha({ id: 'pers_hector', tipo: 'jogador', nome: 'Hector', recursos: { hp: 300, sp: 60, escudo: 0 }, maximos: { hp: 300, sp: 60 }, atributos: { forca: 30, agilidade: 20, espirito: 30 } })

/** Uma condição do catálogo do mestre que só sai com "Teste no fim da vez" de Força CD 13. */
const COND_PRESO = ((): CondicaoPropria => {
  const lida = lerCondicaoPropria({ id: 'cond_preso_no_teste', nome: PRESO, cor: '#6a8f3c', simbolo: 'gota', tipo: 'negativa', pecas: [], prazo: { modo: 'turnos', n: 5, deNovo: 'renova' }, saidas: [{ tipo: 'teste', atr: 'forca', cd: 13 }] })
  if (lida === null) throw new Error('a condição do teste não leu')
  return lida
})()

function batalha(dados: number[]): { loja: LojaDaBatalha; cena: () => BatalhaDaCena; carta: (nome: string) => CartaDaOrdem; hector: () => Personagem } {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: VINCENT, lado: 'a' }, { ficha: HECTOR, lado: 'b' }]), undefined, false, [COND_PRESO])
  const loja = criarBatalhaStore(mesa, { rolarD20: () => dados.shift() ?? 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const cena = (): BatalhaDaCena => {
    const atual = loja.getState().cenas[CENA]
    if (atual === undefined) throw new Error('a batalha não ligou')
    return atual
  }
  const carta = (nome: string): CartaDaOrdem => {
    const achada = cena().turnos.cartas.find((candidata) => candidata.nome === nome && candidata.extra === undefined)
    if (achada === undefined) throw new Error(`sem a carta de ${nome}`)
    return achada
  }
  const hector = (): Personagem => {
    const achado = mesa.personagens().find((personagem) => personagem.nome === 'Hector')
    if (achado === undefined) throw new Error('sem o Hector na mesa')
    return achado
  }
  return { loja, cena, carta, hector }
}

function passarAte(loja: LojaDaBatalha, cena: () => BatalhaDaCena, nome: string): void {
  for (let i = 0; i < 4; i += 1) {
    const { turnos } = cena()
    if (turnos.vez === null) throw new Error('sem vez')
    if (turnos.cartas.find((candidata) => candidata.id === turnos.vez)?.nome === nome) return
    expect(loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez, rodada: turnos.rodada })).toBe(true)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

const nomeDoAtributo = (id: string): string => SISTEMA_DO_TESTE.atributos.find((atributo) => atributo.id === id)?.nome ?? id
const reacoesSemGolpe = (efeitos: readonly EfeitoDaBatalha[] | undefined): number => (efeitos ?? []).filter((efeito) => efeito.tipo === 'reacao' && efeito.golpeId === null).length
const testes = (efeitos: readonly EfeitoDaBatalha[] | undefined): EfeitoDaBatalha[] => (efeitos ?? []).filter((efeito) => efeito.tipo === 'teste')

describe('Dados 3D, E2: o teste contra CD vai como efeito teste, nunca como reação', () => {
  it('a Marca: Percepção 15 + 0 contra CD 15 = um teste "marca" que passou (antes, uma reação sem golpe: "Esquivou")', () => {
    const dados: number[] = []
    const { loja, cena, carta } = batalha(dados)
    const vincent = carta('Vincent G.')
    const lembrete = { id: 'marca_teste', linhaId: 'linha_teste', golpeId: 'golpe_teste', cartaoId: 'tec_olhar', tokenId: vincent.tokenId, personagemId: vincent.personagemId ?? '', alvoTokenId: carta('Hector').tokenId, rodada: 1 }
    loja.setState((estado) => ({ cenas: { ...estado.cenas, [CENA]: { ...cena(), turnos: { ...cena().turnos, lembretesDaMarca: [lembrete] } } } }))
    dados.push(15)
    expect(loja.getState().marcar(CENA, MESTRE, { tipo: 'marcar', lembreteId: 'marca_teste', como: 'teste', modificador: 0 })).toBe(true)
    expect(dados).toEqual([])
    expect(reacoesSemGolpe(cena().efeitos)).toBe(0)
    expect(testes(cena().efeitos)).toEqual([
      { seq: expect.any(Number), tipo: 'teste', origem: 'marca', testes: [{ tokenId: vincent.tokenId, lado: 'quemUsa', atributo: nomeDoAtributo('percepcao'), d20: 15, modificador: 0, total: 15, contra: { tipo: 'cd', cd: 15 }, passou: true }] },
    ])
  })

  it('o "Tentar sair" do Silenciado pelo teste: Espírito contra CD 13 = um teste "sairDoSelo" de quem está preso', () => {
    const dados: number[] = []
    const { loja, cena, carta, hector } = batalha(dados)
    const tokenId = carta('Hector').tokenId
    expect(loja.getState().porSelo(CENA, tokenId, { nome: 'Silenciado', turnos: 2 })).toBe(true)
    passarAte(loja, cena, 'Hector')
    const selo = (cena().turnos.selos ?? []).find((candidato) => candidato.tokenId === tokenId && candidato.nome === 'Silenciado')
    const lembrete = (cena().turnos.combate?.[hector().id]?.lembretes ?? []).find((candidato) => selo !== undefined && candidato.chave === chaveDaSaida(selo.id))
    if (lembrete === undefined) throw new Error('o Silenciado não pediu o Tentar sair')
    const modificador = modificadorDoTeste(hector(), SISTEMA_DO_TESTE, 'espirito')
    dados.push(13 - modificador)
    expect(loja.getState().passiva(CENA, MESTRE, { tipo: 'lembrete', tokenId, cartaoId: lembrete.cartaoId, aplicar: true, sair: 'teste' })).toBe(true)
    expect(dados).toEqual([])
    expect(reacoesSemGolpe(cena().efeitos)).toBe(0)
    expect(testes(cena().efeitos)).toEqual([
      { seq: expect.any(Number), tipo: 'teste', origem: 'sairDoSelo', testes: [{ tokenId, lado: 'alvo', atributo: nomeDoAtributo('espirito'), d20: 13 - modificador, modificador, total: 13, contra: { tipo: 'cd', cd: 13 }, passou: true }] },
    ])
  })

  it('o teste do fim da vez: Força contra CD 13 que não passa = um teste "fimDaVez", e o selo fica', () => {
    const dados: number[] = []
    const { loja, cena, carta, hector } = batalha(dados)
    const tokenId = carta('Hector').tokenId
    expect(loja.getState().porSelo(CENA, tokenId, { nome: PRESO, turnos: 5 })).toBe(true)
    passarAte(loja, cena, 'Hector')
    const modificador = modificadorDoTeste(hector(), SISTEMA_DO_TESTE, 'forca')
    dados.push(12 - modificador)
    const { turnos } = cena()
    expect(loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez ?? '', rodada: turnos.rodada })).toBe(true)
    expect(dados).toEqual([])
    expect(reacoesSemGolpe(cena().efeitos)).toBe(0)
    expect(testes(cena().efeitos)).toEqual([
      { seq: expect.any(Number), tipo: 'teste', origem: 'fimDaVez', testes: [{ tokenId, lado: 'alvo', atributo: nomeDoAtributo('forca'), d20: 12 - modificador, modificador, total: 12, contra: { tipo: 'cd', cd: 13 }, passou: false }] },
    ])
    expect((cena().turnos.selos ?? []).some((selo) => selo.tokenId === tokenId && selo.nome === PRESO)).toBe(true)
  })
})
