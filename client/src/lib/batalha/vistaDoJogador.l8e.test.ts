// @vitest-environment node
/**
 * L8e DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L8, "Ficou da L8c" (a)): o item virado técnica com o
 * salto que "quem usa escolhe" pela LAN. O recorte do jogador leva o salto do item (`ItemParaJogador.salta`), o leitor do
 * fio (`lerEstadoParaJogador`) o deixa passar e a mira do jogador pergunta cada salto (`saltoNaMira`); o pedido do item
 * volta com os saltos (`lerPedidoDeAcao`), e quem confere é o host, como na técnica.
 */
import { describe, expect, it } from 'vitest'
import { turnosVazios } from './turnos'
import { ricocheteGuiado, rosaGuiada, SISTEMA_DO_LABORATORIO, yume } from '../laboratorio/personas.testkit'
import { vistaParaJogador, type ContextoDoJogador } from './vistaDoJogador'
import { lerEstadoParaJogador, lerPedidoDeAcao } from '../../net/protocoloDaBatalha'
import { golpesDosItensDoJogador } from '../../components/batalha/dadosDoMenu'
import { paraJson } from '../nuvem/json'
import type { CarriedItem } from '../../types/map'

const ROSA = 'p_rosa'
const YUME = 'p_yume'

function pedraGuiada(): CarriedItem {
  const pecas = paraJson(ricocheteGuiado(rosaGuiada.ficha).mecanica)
  if (pecas === null || typeof pecas !== 'object' || Array.isArray(pecas)) throw new Error('o Ricochete Guiado não virou peças')
  return { id: 'vaga_pedra_guiada', nome: 'Pedra Guiada', quantidade: 2, tipo: 'consumivel', efeito: { mecanica: pecas, gasta: 'um', onde: 'sempre' } }
}

const personagens = [
  { ...rosaGuiada.ficha, id: ROSA, tipo: 'jogador' as const, mochila: [pedraGuiada()] }, // as const: o literal do tipo da ficha, não conversão
  { ...yume.ficha, id: YUME, tipo: 'npc' as const }, // as const: idem
]
const cartas = [ROSA, YUME].map((id) => ({ id: `carta_${id}`, tokenId: `tok_${id}`, personagemId: id }))

const daBia: ContextoDoJogador = {
  playerId: 'jog_bia',
  meusTokens: new Set([`tok_${ROSA}`]),
  tokensNoRecorte: new Map([[`tok_${ROSA}`, 'Rosa Guiada'], [`tok_${YUME}`, 'Yume']]),
  meusPersonagens: new Set([ROSA]),
  aliados: new Set(),
  equipes: undefined,
  personagens,
  sistema: SISTEMA_DO_LABORATORIO,
}

describe('L8e: o item com o salto que quem usa escolhe, pela LAN', () => {
  it('o recorte da Bia leva o salto da Pedra Guiada, o fio o lê e a mira dela pergunta o salto', () => {
    const vista = vistaParaJogador({ turnos: { ...turnosVazios(), cartas, vez: `carta_${ROSA}` }, registro: [], regras: null }, daBia)
    const itens = lerEstadoParaJogador(JSON.parse(JSON.stringify(vista)))?.meus?.find((meu) => meu.personagemId === ROSA)?.itens ?? []
    expect(itens.map((item) => [item.nome, item.salta])).toEqual([['Pedra Guiada', { casas: 3, saltos: 1, paraSeErrar: true, escolhe: true }]])
    expect(golpesDosItensDoJogador(itens, null).map((golpe) => golpe.saltoNaMira?.escolhe)).toEqual([true])
  })

  it('o pedido do item leva os saltos pelo fio; o repetido é recusado', () => {
    const item = { tipo: 'item', vagaId: 'vaga_pedra_guiada', alvos: [{ tokenId: 'tok_bastiao', dano: null }] }
    const saltos = (valor: unknown) => {
      const lido = lerPedidoDeAcao(valor)
      return lido === null ? null : lido.tipo === 'item' ? lido.saltos : 'outro'
    }
    expect([saltos({ ...item, saltos: ['tok_sombra'] }), saltos({ ...item, saltos: [] }), saltos(item), saltos({ ...item, saltos: ['tok_sombra', 'tok_sombra'] })]).toEqual([['tok_sombra'], [], undefined, null])
  })
})
