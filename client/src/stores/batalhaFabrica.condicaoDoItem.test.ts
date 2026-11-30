// @vitest-environment node
/**
 * LC-3 (PENDENCIAS das condições personalizáveis, nº 15): a condição criada pelo mestre no "Ao acertar" do item.
 * 1. O "O que acontece" do item (`frasesDoItem`) diz o que a criada faz, pelo catálogo do mestre (antes: "o mestre narra").
 * 2. A prévia da mira (`textoDoAoAcertar`) lê a regra da criada pelo mesmo catálogo.
 */
import { describe, expect, it } from 'vitest'
import { textoDoAoAcertar } from '../lib/batalha/aoAcertarDoItem'
import { lerCondicaoPropria } from '../lib/condicoesProprias'
import { frasesDoItem, pecasDoItemGuardadas } from '../lib/itens/editorDoItem'
import type { CondicaoPropria } from '../types/map'

const VENENO = 'Veneno da Bruxa'
/** A criada de antes que tira 5 por vez (a mesma de `batalhaFabrica.condicoesNadaSome.test.ts`). */
const DA_BRUXA: CondicaoPropria = (() => {
  const lida = lerCondicaoPropria({ id: 'cond_bruxa', nome: VENENO, cor: '#7ac74f', simbolo: 'gota', regra: 'vida', n: 5 })
  if (lida === null) throw new Error('a criada não leu')
  return lida
})()

describe('LC-3, nº 15: a condição criada no "Ao acertar" do item', () => {
  it('o "O que acontece" da bala diz o que o Veneno da Bruxa faz (perde 5 por vez), não "o mestre narra"', () => {
    const bala = { id: 'item_bruxa', nome: 'Bala da Bruxa', tipo: 'municao' as const, aoAcertar: pecasDoItemGuardadas([{ tipo: 'condicao', nome: VENENO, duracao: 2 }], 'acerto') }
    const contexto = { nomeDoItem: () => null, nomeDoAtributo: (id: string) => id, armasQueAceitam: () => [], criadas: [DA_BRUXA] }
    const frase = frasesDoItem(bala, contexto).find((linha) => linha.includes(VENENO))
    expect(frase).toContain('perde 5 de vida')
    expect(frase).not.toContain('o mestre narra')
  })

  it('a mira diz o número da peça como a criada o usa (vida por vez)', () => {
    expect(textoDoAoAcertar({ condicoes: [{ nome: VENENO, duracao: 2, n: 7 }], danoExtra: 0, empurrar: 0 }, [DA_BRUXA])).toBe(`Ao acertar: ${VENENO} (7 por vez) por 2 turnos`)
  })
})
