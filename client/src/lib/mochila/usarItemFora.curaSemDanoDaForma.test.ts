// @vitest-environment node
/**
 * Pendência 36 das transformações (07/12/2026): o item de cura usado fora da
 * batalha lia a fórmula com o Dano da forma ligada (a Poção "Espírito" curava
 * 70 com a forma "Dano +20"). Bônus de dano não é cura. Fichas e nomes inventados.
 */
import { describe, expect, it } from 'vitest'
import type { CarriedItem } from '../../types/map'
import { ficha, sistema } from '../batalha/fichasDaFatiaB.testkit'
import { novoCartao, numeroDaFicha, type CartaoDaFicha } from '../personagem'
import { resolverUsoFora } from './usarItemFora'

const FURIA: CartaoDaFicha = { ...novoCartao('Fúria'), id: 'furia', modificadores: [{ atributo: 'dano', delta: 20 }] }
const POCAO: CarriedItem = {
  id: 'vaga_pocao_inventada',
  nome: 'Poção Inventada',
  quantidade: 2,
  tipo: 'consumivel',
  efeito: {
    mecanica: { versao: 1, acao: 'simples', custos: [], teste: { tipo: 'naoErra' }, alvo: { quem: 'aliados', forma: { tipo: 'um' } }, efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { formula: 'Espírito' }, emQuem: 'alvo' }] },
    gasta: 'um',
    onde: 'sempre',
  },
}

describe('o item de cura fora da batalha sem o Dano da forma (pendência 36)', () => {
  it('a Poção "Espírito" (50) em si cura 50 com a forma "Dano +20" ligada, não 70', () => {
    const base = ficha('Ruan de Teste', { espirito: 50 }, { hp: 500, sp: 50, escudo: 0 }, { transformacoes: [FURIA] }, ['furia'])
    const ruan = { ...base, recursos: { ...base.recursos, hp: 200 }, mochila: [POCAO] }
    const uso = resolverUsoFora(ruan, POCAO.id, { personagem: ruan, token: null }, sistema, 'mestre', 0)
    expect(typeof uso === 'string' ? uso : numeroDaFicha(uso.quemUsa.recursos, 'hp')).toBe(250)
  })
})
