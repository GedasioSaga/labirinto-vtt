/**
 * O REPARO DOS ALVOS (B5b do balanceador, "Sobras do fechamento 2"): a arma convertida antes do 6e0129a7
 * nasceu com Alvos 1. Só a que ainda tem o "Confira" da conversão (o mestre não conferiu) passa ao teto da
 * batalha, com um "Confira" novo; a conferida fica com o 1 que o mestre deixou.
 */
import { describe, expect, it } from 'vitest'
import type { ItemDoCatalogo } from '../../acervoDeItens'
import { ALVOS_MAX } from '../../batalha/combate'
import { itensComOsAlvosReparados } from './reparoDosAlvos'

const ATAQUE = { dano: 30, soma: '', acao: 'Ação Simples', alvos: 1 }

function arma(id: string, extra: Partial<ItemDoCatalogo>): ItemDoCatalogo {
  return { id, nome: id, imagem: null, descricao: '', categoria: 'Arma', preco: null, empilhavel: false, tipo: 'corpo', ataque: ATAQUE, ...extra }
}

describe('o reparo dos alvos das armas convertidas antes do 6e0129a7', () => {
  it('a não conferida passa ao teto com um Confira novo; a conferida e a já reparada ficam iguais', () => {
    const naoConferida = arma('espada', { confira: [{ texto: 'Item novo, feito do cartão da aba Armas de Zé', origem: 'cartão Armas: Zé / Espada' }] })
    const conferida = arma('adaga', {})
    const jaReparada = arma('lanca', { ataque: { ...ATAQUE, alvos: ALVOS_MAX }, confira: [{ texto: `O cartão não dizia quantos alvos: ficou ${ALVOS_MAX}, o teto da batalha, como o Atacar de antes; confira os alvos`, origem: 'cartão Armas: Zé / Lança' }] })
    const reparados = itensComOsAlvosReparados([naoConferida, conferida, jaReparada])
    expect(reparados.map((item) => [item.id, item.ataque?.alvos])).toEqual([['espada', ALVOS_MAX]])
    expect(reparados[0]?.confira?.map((linha) => linha.depois)).toEqual([undefined, String(ALVOS_MAX)])
    expect(itensComOsAlvosReparados(reparados)).toEqual([])
  })
})
