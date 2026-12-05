/**
 * Bloco 19 (linha 9 da fila do laboratório, docs/design/laboratorio-de-mecanicas/PLANO.md §5, "menus de contra", o outro
 * leitor no caminho do golpe): o dano do item que o NPC usa é o host que conta (o pedido do item não traz número), em
 * `danoDoItem` (`itemNaBatalha.ts`), e o mestre manda o número como veio (`comODanoDasPecas` não refaz a conta dele).
 * A conta somava só os selos: o Brakka no Limiar Sangrento (+20 de Força abaixo de 30% da vida) jogava a Pedra da Força
 * (Força + 25) sem o +20, enquanto o menu da vez mostrava o número com ele. Agora o host lê o bônus de quem age
 * (`bonusDeQuemAge`), o mesmo da técnica.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { ABA_DAS_TECNICAS } from '../../lib/batalha/leituraDaFicha'
import { turnosVazios } from '../../lib/batalha/turnos'
import { vistaParaJogador, type ContextoDoJogador } from '../../lib/batalha/vistaDoJogador'
import { brakkaComOLimiar, DANO_DO_GOLPE_DA_FORCA, LIMIAR_DO_LIMIAR } from '../../lib/laboratorio/limiarSangrento.testkit'
import { SISTEMA_DO_LABORATORIO, sombra } from '../../lib/laboratorio/personas.testkit'
import { paraJson } from '../../lib/nuvem/json'
import { useBatalhaStore } from '../../stores/batalhaStore'
import type { CarriedItem } from '../../types/map'
import { entradaDoMapaDoMestre } from './contratoDoCombate.testkit'

afterEach(() => {
  useBatalhaStore.getState().reset()
})

/** O Brakka NPC com 150 de 600 de vida (no Limiar) e a Pedra da Força na mochila: as peças do Golpe da Força. */
function brakkaComAPedra(): { brakka: ReturnType<typeof brakkaComOLimiar>; pedra: CarriedItem } {
  const ficha = brakkaComOLimiar(150)
  const golpe = (ficha.abas[ABA_DAS_TECNICAS] ?? []).find((cartao) => cartao.nome === 'Golpe da Força')
  const pecas = paraJson(golpe?.mecanica)
  if (pecas === null || typeof pecas !== 'object' || Array.isArray(pecas)) throw new Error('o Golpe da Força não virou peças')
  const pedra: CarriedItem = { id: 'vaga_pedra_da_forca', nome: 'Pedra da Força', quantidade: 2, tipo: 'consumivel', efeito: { mecanica: pecas, gasta: 'um', onde: 'sempre' } }
  return { brakka: { ...ficha, tipo: 'npc', mochila: [pedra] }, pedra }
}

describe('o item do NPC com as passivas (bloco 19, linha 9)', () => {
  it('o Brakka NPC no Limiar joga a Pedra da Força na Sombra: o dano leva o +20 de Força do Limiar', () => {
    const { brakka, pedra } = brakkaComAPedra()
    const mapa = entradaDoMapaDoMestre({ a: [{ ficha: brakka, casa: { col: 5, row: 2 } }], b: [{ ficha: sombra.ficha, casa: { col: 6, row: 2 } }] }, { comAsCasas: true })
    mapa.vezDe('Brakka')
    const antes = mapa.recurso('Sombra', 'hp')
    expect(mapa.agir('Brakka', { tipo: 'item', vagaId: pedra.id, alvos: [{ tokenId: mapa.token('Sombra'), dano: null }] })).toEqual({ ok: true, tela: null })
    mapa.ninguemReage()
    expect(antes - mapa.recurso('Sombra', 'hp'), 'o item do NPC deveria somar o Limiar').toBe(DANO_DO_GOLPE_DA_FORCA + LIMIAR_DO_LIMIAR)
    mapa.fechar()
  })

  it('o recorte do jogador leva o dano da Pedra da Força com o +20 do Limiar, a mesma conta do pedido do host', () => {
    const { brakka, pedra } = brakkaComAPedra()
    const ficha = { ...brakka, id: 'p_brakka', tipo: 'jogador' as const } // as const: o literal do tipo da ficha, não conversão
    const carta = { id: 'carta_brakka', tokenId: 'tok_brakka', personagemId: ficha.id }
    const daBia: ContextoDoJogador = {
      playerId: 'jog_bia',
      meusTokens: new Set([carta.tokenId]),
      tokensNoRecorte: new Map([[carta.tokenId, ficha.nome]]),
      meusPersonagens: new Set([ficha.id]),
      aliados: new Set(),
      equipes: undefined,
      personagens: [ficha],
      sistema: SISTEMA_DO_LABORATORIO,
    }
    const vista = vistaParaJogador({ turnos: { ...turnosVazios(), cartas: [carta], vez: carta.id }, registro: [], regras: null }, daBia)
    const item = vista.meus?.find((meu) => meu.personagemId === ficha.id)?.itens?.find((candidato) => candidato.vagaId === pedra.id)
    expect(item?.dano, 'o recorte deveria somar o Limiar').toBe(DANO_DO_GOLPE_DA_FORCA + LIMIAR_DO_LIMIAR)
  })
})
