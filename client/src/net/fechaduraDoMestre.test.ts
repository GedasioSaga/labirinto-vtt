import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { Fechadura } from '../lib/fechaduras/tipos'
import type { CarriedItem, MapData, Token, Wall } from '../types/map'
import { NOME_DO_MESTRE_NA_FECHADURA, quemTentaNaPorta, tentarComAFicha, TEXTO_SEM_FICHA_ENCOSTADA } from './fechaduraDoMestre'
import { mapaComPuzzle } from './puzzleNoHost'

/**
 * O MESTRE TENTA ABRIR PELA FICHA ENCOSTADA (decisão do dono, 01/12/2026: "Minigame com a ficha"). A porta trancada com
 * fechadura não abre direto pelo gesto do mapa: a ficha encostada joga, e a tentativa é de verdade, pela mesma regra do
 * host (`fechaduraNoHost.agirNaFechadura`): acertou, destranca e abre; o Lock pick quebra na mochila dela.
 */
const G = 50
const LOCK_PICK: CarriedItem = { id: 'vaga_lockpick', nome: 'Lock pick', quantidade: 1 }

function ficha(id: string, nome: string, x: number, mochila: CarriedItem[] = [LOCK_PICK]): Token {
  return { id, characterId: null, name: nome, x, y: 225, size: 1, image: null, color: '#3cff00', mochila }
}

function mapa(fechadura: Fechadura, tokens: Token[], locked = true): MapData {
  const porta: Wall = { id: 'w-porta', x1: 400, y1: 200, x2: 400, y2: 250, blocksLight: true, blocksMove: true, door: { open: false, locked, kind: 'normal', fechadura } }
  return { ...createEmptyMap('m', 'Sala', 16, 10, G), walls: [porta], tokens }
}

const FACIL_SEM_QUEBRA: Fechadura = { tipo: 'lockpick', dificuldade: 'facil', quebra: false }

describe('o mestre tenta abrir a fechadura pela ficha encostada', () => {
  it('sem ficha encostada, diz o que fazer e não abre', () => {
    const longe = mapa(FACIL_SEM_QUEBRA, [ficha('tok-v', 'Vincent G.', 700)])
    expect(quemTentaNaPorta(longe, 'w-porta', [])).toEqual({ ok: false, texto: TEXTO_SEM_FICHA_ENCOSTADA })
    expect(TEXTO_SEM_FICHA_ENCOSTADA).toBe('Encoste uma ficha na porta para tentar abrir.')
  })

  it('com duas encostadas, vale a selecionada; sem seleção, a mais perto', () => {
    const duas = mapa(FACIL_SEM_QUEBRA, [ficha('tok-a', 'Ana', 440), ficha('tok-v', 'Vincent G.', 425)])
    const selecionada = quemTentaNaPorta(duas, 'w-porta', ['tok-a'])
    expect(selecionada.ok ? selecionada.token.id : null).toBe('tok-a')
    const maisPerto = quemTentaNaPorta(duas, 'w-porta', [])
    expect(maisPerto.ok ? maisPerto.token.id : null).toBe('tok-v')
  })

  it('acertou: destranca e abre a porta pelo caminho do host e a linha entra nas tentativas', () => {
    const m = mapa(FACIL_SEM_QUEBRA, [ficha('tok-v', 'Vincent G.', 425)])
    const r = tentarComAFicha({ map: m, wallId: 'w-porta', tokenId: 'tok-v', personagens: [], atributosDoSistema: [], jogada: { resultado: 'venceu' }, agora: 5000, sorteio: 0.5 })
    if (!r.resposta.ok || r.resposta.tipo !== 'abriu') throw new Error(`esperava abriu: ${JSON.stringify(r.resposta)}`)
    const depois = mapaComPuzzle(m, r.resposta.aplicado).walls[0]?.door
    expect(depois).toMatchObject({ open: true, locked: false })
    expect(r.tentativa).toMatchObject({ quando: 5000, jogador: NOME_DO_MESTRE_NA_FECHADURA, ficha: 'Vincent G.', cena: 'Sala', wallId: 'w-porta', tipo: 'lockpick', dificuldade: 'facil', resultado: 'abriu' })
  })

  it('falhou com a quebra ligada: o Lock pick sai da mochila da ficha encostada', () => {
    const m = mapa({ tipo: 'lockpick', dificuldade: 'normal' }, [ficha('tok-v', 'Vincent G.', 425)])
    const r = tentarComAFicha({ map: m, wallId: 'w-porta', tokenId: 'tok-v', personagens: [], atributosDoSistema: [], jogada: { resultado: 'falhou' }, agora: 5000, sorteio: 0 })
    if (!r.resposta.ok || r.resposta.tipo !== 'falhou' || r.resposta.aplicado === null) throw new Error(`esperava falhou com mochila: ${JSON.stringify(r.resposta)}`)
    expect(r.resposta.aplicado.mochilasDosBonecos).toEqual([{ tokenId: 'tok-v', mochila: [] }])
    expect(r.tentativa?.resultado).toBe('quebrou')
  })

  it('a ficha que saiu de perto da porta não tenta: "longe"', () => {
    const m = mapa(FACIL_SEM_QUEBRA, [ficha('tok-v', 'Vincent G.', 700)])
    const r = tentarComAFicha({ map: m, wallId: 'w-porta', tokenId: 'tok-v', personagens: [], atributosDoSistema: [], jogada: { resultado: 'venceu' }, agora: 5000, sorteio: 0.5 })
    expect(r.resposta).toEqual({ ok: false, motivo: 'longe' })
    expect(r.tentativa).toBeNull()
  })
})
