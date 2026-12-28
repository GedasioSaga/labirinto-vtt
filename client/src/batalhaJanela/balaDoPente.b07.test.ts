/**
 * B07 (27/12/2026): o NPC com a Bala de Prata no pente. A Mesa da batalha mostrava e aplicava o dano da arma SEM a bala
 * (arma 20 + Percepção 41 = 61), e a jogadora, com a mesma arma, o dano com ela (+ Percepção / 2 = 81). O dano, o
 * Perfurante e a bala do tiro saem de uma conta só: a que a tela mostra é a que chega, no registro também, e o robô do
 * balanceador, o treino do site e o peso do encontro contam o mesmo tiro. A técnica que diz "Dano da Bala" (o Desenhar o
 * alvo) vem com a bala do pente no menu do mapa também, do mestre e da jogadora (a mesma lista), e a mira abre com ela.
 */
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CENA_DO_MAPA, entradaDoMapaDoMestre } from '../components/batalha/contratoDoCombate.testkit'
import { armaPadraoNaBatalha, golpesDeHabilidade, type AlvoNaMira } from '../components/batalha/dadosDoMenu'
import { MiraDoGolpe, type EscolhaDaMira } from '../components/batalha/MiraDoGolpe'
import { ARMA_DA_ROSA, BALA_DA_PRATA, DESENHAR, REGRA_DA_PRATA, VAGA_DA_PRATA, vincentArmado } from '../lib/batalha/fichasDaFatiaE.testkit'
import type { RegraDaVaga } from '../lib/itens/modelo'
import { sombra } from '../lib/laboratorio/personas.testkit'
import { golpesDaFicha } from '../lib/livros/encontro'
import type { Personagem } from '../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import { acaoRecalculada } from '../lib/treino/doDuelo/recalculo'
import { golpesDoRobo } from '../lib/treino/robo'
import { useBatalhaStore } from '../stores/batalhaStore'
import { aplicarPedidoOP, espelhoOP } from './espelhoOP'
import { lerPedido } from './protocolo'

const NOME = 'Atiradora de Teste'
/** 20 da arma + 41 de Percepção. */
const SEM_A_BALA = 61
/** Mais a metade da Percepção, para baixo (a Bala de Prata). */
const COM_A_BALA = 81
const ESCUDO = 30

/** A NPC com a arma de pente carregada; `regra` = a da bala que está nele. */
function atiradora(regra: RegraDaVaga): Personagem {
  const base = vincentArmado()
  return { ...base, id: 'pers_atiradora_de_teste', nome: NOME, tipo: 'npc', atributos: { ...base.atributos, percepcao: 41 }, mochila: (base.mochila ?? []).map((vaga) => (vaga.id === VAGA_DA_PRATA ? { ...vaga, regra } : vaga)) }
}

/** O alvo com Escudo: a bala comum gasta o Escudo antes do HP, a perfurante vai direto no HP. */
const ALVO: Personagem = { ...sombra.ficha, recursos: { ...sombra.ficha.recursos, escudo: ESCUDO } }

const CASOS: readonly { nome: string; regra: RegraDaVaga; perfura: boolean }[] = [
  { nome: 'a de Prata', regra: REGRA_DA_PRATA, perfura: false },
  { nome: 'a perfurante', regra: { ...REGRA_DA_PRATA, bala: { modo: 'atributo', valor: 0, atributo: 'Percepção', divisor: 2, perfurante: true } }, perfura: true },
]

/** O Desenhar o alvo no menu do mapa, e o que a mira dele manda: sem mexer em nada, e depois de escolher "Sem bala especial". */
function desenharNoMapa(quem: Personagem) {
  const golpe = golpesDeHabilidade(quem, SISTEMA_ONE_PIECE, undefined, null, armaPadraoNaBatalha(quem, undefined)).find((candidato) => candidato.cartaoId === DESENHAR.id)
  if (golpe === undefined) throw new Error('o menu não trouxe o Desenhar o alvo')
  const alvos: AlvoNaMira[] = [{ tokenId: 'tok_alvo', nome: ALVO.nome, lado: 'outro', caiu: false }]
  const pedidos: EscolhaDaMira[] = []
  const raiz = document.createElement('div')
  const root = createRoot(raiz)
  const lancar = () => act(() => raiz.querySelector<HTMLButtonElement>('button[type="submit"]')?.click())
  document.body.appendChild(raiz)
  act(() => root.render(createElement(MiraDoGolpe, { golpe, carga: 0, alvos, onLancar: (pedido) => pedidos.push(pedido) > 0, onVoltar: () => undefined })))
  lancar()
  act(() => [...raiz.querySelectorAll<HTMLElement>('label.bt-bala')].find((opcao) => opcao.textContent?.startsWith('Sem bala especial'))?.click())
  lancar()
  act(() => root.unmount())
  raiz.remove()
  return { noMenu: golpe.dano.valor, daMira: pedidos.map(({ alvos: marcados, balaId, perfurante }) => ({ dano: marcados[0]?.dano, balaId, perfurante })) }
}

beforeEach(() => Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true))
afterEach(() => useBatalhaStore.getState().reset())

describe('B07: o tiro do NPC sai com a bala do pente', () => {
  it.each(CASOS)('$nome: 61 vira 81 no que a Mesa mostra, no que chega e no registro; o robô, o treino do site e o peso do encontro contam o mesmo', ({ regra, perfura }) => {
    const npc = atiradora(regra)
    const mapa = entradaDoMapaDoMestre({ a: [{ ficha: ALVO, casa: { col: 5, row: 2 } }], b: [{ ficha: npc, casa: { col: 7, row: 2 } }] })
    mapa.vezDe(NOME)
    const vez = espelhoOP(CENA_DO_MAPA)?.vez ?? null
    const tiro = vez?.golpes.find((golpe) => golpe.chave === `arma:${ARMA_DA_ROSA}`)
    expect([tiro?.dano, tiro?.perfurante, tiro?.noMapa], `a Mesa deveria mostrar ${COM_A_BALA}, não ${SEM_A_BALA}`).toEqual([COM_A_BALA, perfura, null])
    expect(tiro?.detalhe).toContain(`dano ${COM_A_BALA} com Bala de Prata`)

    // A técnica: a Mesa, o menu do mapa e a mira com o mesmo número. "Sem bala especial" tira só a bala: o Perfurante é da técnica.
    const desenhar = vez?.golpes.find((golpe) => golpe.chave === `tecnica:${DESENHAR.id}`)
    expect([desenhar?.dano, desenhar?.noMapa]).toEqual([COM_A_BALA, null])
    expect(desenharNoMapa(npc)).toEqual({ noMenu: COM_A_BALA, daMira: [{ dano: COM_A_BALA, balaId: BALA_DA_PRATA, perfurante: true }, { dano: SEM_A_BALA, balaId: undefined, perfurante: true }] })

    // Fora da Mesa, com a luta antes do tiro: o robô, o treino do site (o servidor refaz a conta) e o peso do encontro.
    const cena = useBatalhaStore.getState().cenas[CENA_DO_MAPA]
    const carta = cena?.turnos.cartas.find((candidata) => candidata.personagemId === npc.id)
    if (cena === undefined || carta === undefined) throw new Error('a atiradora não está na ordem')
    const pedido = { tipo: 'atacar' as const, armaId: ARMA_DA_ROSA, alvos: [{ tokenId: mapa.token(ALVO.nome), dano: null }], surpresa: false, perfurante: true }
    const doRobo = golpesDoRobo({ turnos: cena.turnos, regras: null, vagas: [{ id: 'b1', lado: 'b', tokenId: carta.tokenId, personagemId: npc.id, origem: npc.id }, { id: 'a1', lado: 'a', tokenId: mapa.token(ALVO.nome), personagemId: ALVO.id, origem: ALVO.id }], personagens: [npc, ALVO], sistema: SISTEMA_ONE_PIECE, golpesNaVez: 0 }, carta)
      .find((golpe) => golpe.tipo === 'atacar' && golpe.armaId === ARMA_DA_ROSA)
    expect(doRobo).toMatchObject({ alvos: [{ dano: COM_A_BALA }], perfurante: perfura })
    expect(acaoRecalculada(pedido, { carta, personagem: npc }, cena, {}, SISTEMA_ONE_PIECE)).toMatchObject({ ok: true, pedido: { alvos: [{ dano: COM_A_BALA }], perfurante: perfura } })
    expect(golpesDaFicha(npc, SISTEMA_ONE_PIECE).find((golpe) => golpe.cartao === null)?.valor).toBe(COM_A_BALA)

    const agir = lerPedido({ acao: 'agir', sceneKey: CENA_DO_MAPA, vez: vez?.chave ?? '', golpe: tiro?.chave ?? '', alvos: [mapa.token(ALVO.nome)] })
    if (agir === null) throw new Error('o fio da Mesa recusou o tiro')
    const antes = mapa.recurso(ALVO.nome, 'hp')
    expect(aplicarPedidoOP(agir)).toEqual({ ok: true, motivo: null })
    mapa.ninguemReage()
    expect([antes - mapa.recurso(ALVO.nome, 'hp'), mapa.recurso(ALVO.nome, 'escudo')]).toEqual(perfura ? [COM_A_BALA, ESCUDO] : [COM_A_BALA - ESCUDO, 0])
    const linhas = (useBatalhaStore.getState().cenas[CENA_DO_MAPA]?.registro ?? []).map((linha) => linha.texto)
    expect(linhas.some((texto) => texto.includes('(Bala de Prata)') && texto.includes(`: ${COM_A_BALA}`))).toBe(true)
    mapa.fechar()
  })
})
