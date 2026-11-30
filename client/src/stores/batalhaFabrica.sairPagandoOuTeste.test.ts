// @vitest-environment node
/**
 * Bug do dono (30/11/2026, jogando o Abraço Armado do Juggernaut): a condição que sai "pagando OU com teste"
 * mostrava na vez do preso só o teste; o botão de pagar os SP não aparecia. Agora a tela dá as duas escolhas
 * ("Pagar 20 SP" e "Rolar Espírito (CD 13)"), o pedido leva a escolha (`sair`) e o host a confere: pagar sem
 * o SP é recusado; rolar não paga mesmo com SP sobrando. O Silenciado de fábrica é "paga 20 SP ou rola
 * Espírito CD 13". Fichas inventadas; o d20 fixo.
 */
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { chaveDaSaida, tentarSair, type SaidaPagando } from '../lib/batalha/condicoesNaVez'
import { modificadorDoTeste } from '../lib/batalha/marca'
import type { VezEsperada } from '../lib/batalha/ponte'
import { combatentesIniciais, type AutorDaAcao, type CartaDaOrdem } from '../lib/batalha/turnos'
import { numeroDaFicha, personagemDoArquivo, type Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { LembretesDaPassiva, lembretesNaTela } from '../components/batalha/PassivasDaBatalha'
import { parseBatalhaPassiva } from '../net/protocoloDaBatalha'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_sair_pagando_ou_teste'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const SILENCIADO: SaidaPagando = { tipo: 'pagar', como: 'ou', paga: 'sp', v: 20, atr: 'espirito', cd: 13 }

function ficha(dados: Record<string, unknown>): Personagem {
  const lida = personagemDoArquivo(dados)
  if (lida === null) throw new Error('ficha de teste inválida')
  return lida
}

const BROOK = ficha({ id: 'pers_brook', tipo: 'jogador', nome: 'Brook', recursos: { hp: 300, sp: 60, escudo: 0 }, maximos: { hp: 300, sp: 60 }, atributos: { forca: 30, agilidade: 60 } })
const hectorCom = (sp: number): Personagem =>
  ficha({ id: 'pers_hector', tipo: 'jogador', nome: 'Hector', recursos: { hp: 300, sp, escudo: 0 }, maximos: { hp: 300, sp: 60 }, atributos: { forca: 30, agilidade: 40, espirito: 30 } })

function batalha(hector: Personagem, dados: number[] = []) {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: BROOK, lado: 'a' }, { ficha: hector, lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => dados.shift() ?? 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const daMesa = (): Personagem => {
    const achado = mesa.personagens().find((personagem) => personagem.nome === 'Hector')
    if (achado === undefined) throw new Error('sem o Hector na mesa')
    return achado
  }
  return { loja, hector: daMesa }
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

function naVezDoHector(loja: LojaDaBatalha): void {
  for (let i = 0; i < 4; i += 1) {
    const { turnos } = cena(loja)
    if (turnos.vez === null) throw new Error('sem vez')
    if (turnos.cartas.find((candidata) => candidata.id === turnos.vez)?.nome === 'Hector') return
    const vez: VezEsperada = { cartaId: turnos.vez, rodada: turnos.rodada }
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error('a vez do Hector não chegou')
}

/** Silenciado no Hector e a vez dele: o lembrete "Tentar sair" esperando. */
function silenciadoNaVez(loja: LojaDaBatalha): { tokenId: string; cartaoId: string } {
  const tokenId = carta(loja, 'Hector').tokenId
  expect(loja.getState().porSelo(CENA, tokenId, { nome: 'Silenciado', turnos: 2 })).toBe(true)
  naVezDoHector(loja)
  const selo = (cena(loja).turnos.selos ?? []).find((candidato) => candidato.tokenId === tokenId && candidato.nome === 'Silenciado')
  const personagemId = carta(loja, 'Hector').personagemId
  if (selo === undefined || personagemId === null) throw new Error('sem o Silenciado no Hector')
  const lembrete = (cena(loja).turnos.combate?.[personagemId]?.lembretes ?? []).find((candidato) => candidato.chave === chaveDaSaida(selo.id))
  if (lembrete === undefined) throw new Error('o Silenciado não pediu o Tentar sair')
  return { tokenId, cartaoId: lembrete.cartaoId }
}

const temSilenciado = (loja: LojaDaBatalha): boolean => (cena(loja).turnos.selos ?? []).some((selo) => selo.tokenId === carta(loja, 'Hector').tokenId && selo.nome === 'Silenciado')
const ultimaLinha = (loja: LojaDaBatalha): string => cena(loja).registro[cena(loja).registro.length - 1]?.texto ?? ''

describe('a saída "pagar OU teste": quem sai escolhe', () => {
  it('a regra: escolher o teste rola mesmo com SP; escolher pagar sem SP não sai nem rola', () => {
    const rolar = () => ({ d20: 15, modificador: 0 })
    const peloTeste = tentarSair(SILENCIADO, { sp: 60, vida: 300 }, rolar, 'teste')
    expect([peloTeste.paga, peloTeste.teste?.passou, peloTeste.sai]).toEqual([null, true, true])
    const pagandoSemSp = tentarSair(SILENCIADO, { sp: 5, vida: 300 }, rolar, 'pagar')
    expect([pagandoSemSp.paga, pagandoSemSp.teste, pagandoSemSp.sai]).toEqual([null, null, false])
    // Sem escolha (o NPC e o robô): paga se puder, como sempre.
    expect(tentarSair(SILENCIADO, { sp: 60, vida: 300 }, rolar).paga).toEqual({ recurso: 'sp', quanto: 20 })
  })

  it('o host: "teste" rola e não paga; "pagar" paga 20 SP e o Silenciado sai', () => {
    const dados: number[] = []
    const { loja, hector } = batalha(hectorCom(60), dados)
    const { tokenId, cartaoId } = silenciadoNaVez(loja)
    dados.push(13 - modificadorDoTeste(hector(), SISTEMA_DO_TESTE, 'espirito'))
    expect(loja.getState().passiva(CENA, MESTRE, { tipo: 'lembrete', tokenId, cartaoId, aplicar: true, sair: 'teste' })).toBe(true)
    expect(numeroDaFicha(hector().recursos, 'sp')).toBe(60)
    expect(ultimaLinha(loja)).toContain('contra CD 13, passou')
    expect(temSilenciado(loja)).toBe(false)

    const outra = batalha(hectorCom(60))
    const doOutro = silenciadoNaVez(outra.loja)
    expect(outra.loja.getState().passiva(CENA, MESTRE, { tipo: 'lembrete', ...doOutro, aplicar: true, sair: 'pagar' })).toBe(true)
    expect(numeroDaFicha(outra.hector().recursos, 'sp')).toBe(40)
    expect(temSilenciado(outra.loja)).toBe(false)
  })

  it('o host recusa "pagar" sem SP (o lembrete fica esperando)',() => {
    const { loja } = batalha(hectorCom(5))
    const { tokenId, cartaoId } = silenciadoNaVez(loja)
    const linhas = cena(loja).registro.length
    expect(loja.getState().passiva(CENA, MESTRE, { tipo: 'lembrete', tokenId, cartaoId, aplicar: true, sair: 'pagar' })).toBe(false)
    expect(cena(loja).registro.length).toBe(linhas)
    expect(temSilenciado(loja)).toBe(true)
  })

  it('o fio leva a escolha (e recusa outra palavra)', () => {
    const pedido = { tipo: 'lembrete', tokenId: 'tok_1', cartaoId: 'selo_1', aplicar: true, sair: 'pagar' }
    expect(parseBatalhaPassiva({ type: 'batalha.passiva', reqId: 'r1', pedido })?.pedido).toEqual(pedido)
    expect(parseBatalhaPassiva({ type: 'batalha.passiva', reqId: 'r1', pedido: { ...pedido, sair: 'fugir' } })).toBeNull()
  })

  it('a tela: "Pagar 20 SP" e "Rolar Espírito (CD 13)"; sem SP, o pagar apagado com o motivo', () => {
    const lembrete = { cartaoId: 'selo_1', tokenId: 'tok_1', tipo: 'ativar' as const, chave: chaveDaSaida('selo_1'), rodada: 1 }
    const saidas = [{ seloId: 'selo_1', nome: 'Silenciado', saida: SILENCIADO }]
    const tela = (sp: number) =>
      renderToStaticMarkup(createElement(LembretesDaPassiva, { itens: lembretesNaTela([lembrete], [], [], undefined, undefined, undefined, saidas, { sp, vida: 300 }), sistema: SISTEMA_DO_TESTE, aplicarLivre: true, onPedir: () => true }))
    const comSp = tela(60)
    expect(comSp).toContain('Pagar 20 SP')
    expect(comSp).toMatch(/Rolar [^<]*\(CD 13\)/)
    const semSp = tela(5)
    expect(semSp).toMatch(/<button[^>]*disabled=""[^>]*>Pagar 20 SP<\/button>/)
    expect(semSp).toContain('Sem 20 SP para pagar')
  })
})
