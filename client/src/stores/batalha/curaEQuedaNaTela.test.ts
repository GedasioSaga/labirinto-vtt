/**
 * A CURA E A QUEDA NA TELA (B44, 29/12/2026). A cura mostrava "0" sobre a ficha curada (o efeito da cura era um dano de
 * zero), e a página recarregada com a luta em curso punha de pé quem estava no chão. Da ação na store ao que chega à
 * jogadora e ao desenho da ficha.
 */
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Container } from 'pixi.js'
import { expect, it, vi } from 'vitest'
import { quemEstaNoChao } from '../../components/batalha/dadosDaQueda'
import { cartaoComAMecanica } from '../../components/batalha/editor/gravarNoCartao'
import { EfeitosDaBatalha } from '../../components/batalha/EfeitosDaBatalha'
import { mecanicaDoModelo } from '../../lib/batalha/mecanica/modelos'
import { efeitosParaJogador } from '../../lib/batalha/vistaDoJogador'
import { novoCartao } from '../../lib/personagem'
import { SISTEMA_DO_TESTE } from '../../lib/treino/fichasDeTreino.testkit'
import { parseBatalhaEfeitos } from '../../net/protocoloDaBatalha'
import { registrarFichasDoImpacto } from '../../pixi/impactoNasFichas'
import { batalha, cena, CENA, comMais, HEROI, MESTRE, naVezDe, pirata, recurso, semTecnica, token, vidaNaFicha } from '../batalhaFabrica.queda.testkit'

it('a cura de 40 sai como +40 sobre a ficha, sem nenhum 0, e chega assim à jogadora', () => {
  const dona = semTecnica()
  const modelo = mecanicaDoModelo('cura', SISTEMA_DO_TESTE)
  const cartao = cartaoComAMecanica(novoCartao('Curar'), { ...modelo, efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { fixo: 40 }, emQuem: 'alvo' }] }, 'mestre', { personagem: dona, sistema: SISTEMA_DO_TESTE })
  if (cartao === null) throw new Error('o editor recusou a cura')
  const amiga = 'Amiga'
  const prova = batalha([{ ficha: comMais(dona, [cartao]), lado: 'a' }, { ficha: pirata(amiga), lado: 'a' }, { ficha: pirata(), lado: 'b' }])
  vidaNaFicha(prova, 100, amiga)
  const curar = () => prova.loja.getState().agir(CENA, MESTRE, naVezDe(prova, HEROI), { tipo: 'habilidade', cartaoId: cartao.id, armaId: null, alvos: [{ tokenId: token(prova, amiga), dano: 0 }], surpresa: false, perfurante: false, custo: null, acao: null })
  expect([curar(), recurso(prova, 'hp', amiga)]).toEqual([true, 140])
  const efeitos = parseBatalhaEfeitos({ type: 'batalha.efeitos', efeitos: efeitosParaJogador(cena(prova).efeitos ?? [], -1, new Set([token(prova), token(prova, amiga)])) })?.efeitos ?? []
  expect(efeitos.flatMap((efeito) => (efeito.tipo === 'cura' || efeito.tipo === 'dano' ? [[efeito.tipo, efeito.tokenId, efeito.valor]] : []))).toEqual([['cura', token(prova, amiga), 40]])
})

it('a tela que abre com a luta em curso deita quem está com 0 de vida, e deixa de pé quem tem a vez', () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  // Do desenho da ficha, a queda só mexe no giro e na tinta.
  const desenho = () => ({ rotation: 0, tint: 0xffffff, destroyed: false }) as Container // só o que `impactoNasFichas` lê e escreve
  const fichas = new Map([['tok_caida', desenho()], ['tok_da_vez', desenho()], ['tok_inteira', desenho()]])
  const vidas = new Map([['tok_caida', 0], ['tok_da_vez', 0], ['tok_inteira', 30]])
  const desligar = registrarFichasDoImpacto((tokenId) => fichas.get(tokenId) ?? null, { add: vi.fn(), remove: vi.fn() })
  const vidaDe = (tokenId: string) => ({ atual: vidas.get(tokenId) ?? 0, maximo: 100 })
  const noChao = quemEstaNoChao([...fichas.keys()].map((tokenId) => ({ tokenId })), 'tok_da_vez', vidaDe, () => false)
  const root = createRoot(document.createElement('div'))
  act(() => root.render(createElement(EfeitosDaBatalha, { efeitos: [], consulta: null, nomeDe: (tokenId: string) => tokenId, imagemDe: () => null, vidaDe, noChao })))
  expect([...fichas].filter(([, { rotation }]) => rotation !== 0).map(([tokenId]) => tokenId)).toEqual(['tok_caida'])
  act(() => root.unmount())
  desligar()
})
