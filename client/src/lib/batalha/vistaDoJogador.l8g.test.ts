// @vitest-environment node
/**
 * L8g DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L8, "Ficou da L8f" (b)): no print L8-11 a mira da
 * Bia dizia "Sem dano: o alvo não reage." para a Pedra Guiada, que bate 40. O host lê o dano das peças do item
 * (`pedidoDaTecnicaDoItem`) e o alvo reage (`reacaoDasPecas` = 'comDano', `alvosDoGolpe` com 40 > 0); quem mentia era o
 * recorte do jogador, que não dizia que o item dá dano, e `golpesDosItensDoJogador` montava todo item como "Sem dano".
 */
import { describe, expect, it } from 'vitest'
import { turnosVazios } from './turnos'
import { ricocheteGuiado, rosaGuiada, SISTEMA_DO_LABORATORIO, yume } from '../laboratorio/personas.testkit'
import { vistaParaJogador, type ContextoDoJogador } from './vistaDoJogador'
import { lerEstadoParaJogador } from '../../net/protocoloDaBatalha'
import { golpesDeItem, golpesDosItensDoJogador } from '../../components/batalha/dadosDoMenu'
import { paraJson } from '../nuvem/json'
import type { CarriedItem } from '../../types/map'

const ROSA = 'p_rosa'
const YUME = 'p_yume'

function pedraGuiada(): CarriedItem {
  const pecas = paraJson(ricocheteGuiado(rosaGuiada.ficha).mecanica)
  if (pecas === null || typeof pecas !== 'object' || Array.isArray(pecas)) throw new Error('o Ricochete Guiado não virou peças')
  return { id: 'vaga_pedra_guiada', nome: 'Pedra Guiada', quantidade: 2, tipo: 'consumivel', efeito: { mecanica: pecas, gasta: 'um', onde: 'sempre' } }
}

const rosaComAPedra = { ...rosaGuiada.ficha, id: ROSA, tipo: 'jogador' as const, mochila: [pedraGuiada()] } // as const: o literal do tipo da ficha, não conversão
const personagens = [rosaComAPedra, { ...yume.ficha, id: YUME, tipo: 'npc' as const }] // as const: idem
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

describe('L8g: a mira do jogador diz que o item que dá dano dá dano (e que o alvo reage)', () => {
  it('a Pedra Guiada chega pelo fio com o dano das peças; a mira da Bia mostra 40, e não "Sem dano", como a do mestre', () => {
    const vista = vistaParaJogador({ turnos: { ...turnosVazios(), cartas, vez: `carta_${ROSA}` }, registro: [], regras: null }, daBia)
    const itens = lerEstadoParaJogador(JSON.parse(JSON.stringify(vista)))?.meus?.find((meu) => meu.personagemId === ROSA)?.itens ?? []
    const daBiaNaMira = golpesDosItensDoJogador(itens, null).map((golpe) => [golpe.nome, golpe.reacao, golpe.dano.semDano, golpe.dano.valor])
    const doMestreNaMira = golpesDeItem(rosaComAPedra, SISTEMA_DO_LABORATORIO, undefined, null).map((golpe) => [golpe.nome, golpe.reacao, golpe.dano.semDano, golpe.dano.valor])
    expect(daBiaNaMira, 'a mira da Bia deveria mostrar o dano da Pedra Guiada (o alvo reage)').toEqual([['Pedra Guiada', 'comDano', false, 40]])
    expect(daBiaNaMira).toEqual(doMestreNaMira)
  })
})
