// @vitest-environment node
/**
 * L8h DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L8, "Ficou da L8g" (a) e (b); decisão 34 (c)): o
 * item cujo dano depende da vida do alvo chega à Bia como 'pelaVida' (a mira diz que o app calcula ao lançar), e a mira
 * dela não mostra o "Ajustar" no item: o host não ouve o número nem a Surpresa do jogador no item (só os do mestre).
 */
import { describe, expect, it } from 'vitest'
import { turnosVazios } from './turnos'
import { rosa, SISTEMA_DO_LABORATORIO, tecnica, yume } from '../laboratorio/personas.testkit'
import { vistaParaJogador, type ContextoDoJogador } from './vistaDoJogador'
import { lerEstadoParaJogador } from '../../net/protocoloDaBatalha'
import { golpesDeItem, golpesDosItensDoJogador } from '../../components/batalha/dadosDoMenu'
import { paraJson } from '../nuvem/json'
import type { CarriedItem } from '../../types/map'

const ROSA = 'p_rosa'
const YUME = 'p_yume'

function pedraDaVida(): CarriedItem {
  const cartao = tecnica('Pedra da Vida', rosa.ficha, (golpe) => ({ ...golpe, custos: [], ...(golpe.dano === undefined ? {} : { dano: { ...golpe.dano, base: { formula: '20% da vida do alvo' } } }) }))
  const pecas = paraJson(cartao.mecanica)
  if (pecas === null || typeof pecas !== 'object' || Array.isArray(pecas)) throw new Error('a Pedra da Vida não virou peças')
  return { id: 'vaga_pedra_da_vida', nome: 'Pedra da Vida', quantidade: 2, tipo: 'consumivel', efeito: { mecanica: pecas, gasta: 'um', onde: 'sempre' } }
}

const rosaComAPedra = { ...rosa.ficha, id: ROSA, tipo: 'jogador' as const, mochila: [pedraDaVida()] } // as const: o literal do tipo da ficha, não conversão
const personagens = [rosaComAPedra, { ...yume.ficha, id: YUME, tipo: 'npc' as const }] // as const: idem
const cartas = [ROSA, YUME].map((id) => ({ id: `carta_${id}`, tokenId: `tok_${id}`, personagemId: id }))

const daBia: ContextoDoJogador = {
  playerId: 'jog_bia',
  meusTokens: new Set([`tok_${ROSA}`]),
  tokensNoRecorte: new Map([[`tok_${ROSA}`, 'Rosa'], [`tok_${YUME}`, 'Yume']]),
  meusPersonagens: new Set([ROSA]),
  aliados: new Set(),
  equipes: undefined,
  personagens,
  sistema: SISTEMA_DO_LABORATORIO,
}

describe('L8h: o item pela vida do alvo na mira da Bia, sem o "Ajustar"', () => {
  it('a Pedra da Vida chega pelo fio como "pelaVida"; a mira da Bia diz que depende da vida do alvo e não ajusta o item; a do mestre ajusta', () => {
    const vista = vistaParaJogador({ turnos: { ...turnosVazios(), cartas, vez: `carta_${ROSA}` }, registro: [], regras: null }, daBia)
    const itens = lerEstadoParaJogador(JSON.parse(JSON.stringify(vista)))?.meus?.find((meu) => meu.personagemId === ROSA)?.itens ?? []
    expect(itens.map((item) => [item.nome, item.dano])).toEqual([['Pedra da Vida', 'pelaVida']])
    const daBiaNaMira = golpesDosItensDoJogador(itens, null).map((golpe) => [golpe.dano.pelaVida, golpe.dano.semDano, golpe.semAjuste])
    const doMestreNaMira = golpesDeItem(rosaComAPedra, SISTEMA_DO_LABORATORIO, undefined, null).map((golpe) => [golpe.dano.pelaVida, golpe.dano.semDano, golpe.semAjuste])
    expect([daBiaNaMira, doMestreNaMira], 'a Bia não ajusta o item (o host não ouve); o mestre ajusta').toEqual([[[true, false, true]], [[true, false, undefined]]])
  })
})
