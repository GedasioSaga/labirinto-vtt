/**
 * A GENTE DA RUA NO RECORTE DA JOGADORA (Cidade viva, B5): chega só o ponto de quem ela vê, no piso dela. A pintura da rua, o
 * nome dela, a zona, as bancas anotadas e quantos andam nela ficam no mestre.
 */
import { describe, expect, it } from 'vitest'
import type { Casa } from '../../regras/gas'
import { comRuaPintada } from '../../regras/populacao/rua/mancha'
import type { MapData } from '../../types/map'
import { filterMapForPlayer } from '../fogFilter'
import { createEmptyMap } from '../mapFactory'
import { ficha } from '../perigoPlanta.fixture'
import type { Figurante } from '../vida/tipos'
import { genteParaJogador, POSICAO_POR_CASA, SEM_NUMEROS } from './genteParaJogador'

const G = 50
const casas: Casa[] = Array.from({ length: 160 }, (_, i) => [i % 40, 8 + Math.floor(i / 40)])
const terreo = comRuaPintada(createEmptyMap('m', 'Vila', 40, 20, G), 'z-segredo', { casas, piso: 0 }, false)
const semNome = comRuaPintada(terreo, 'z-segredo', { casas, piso: 1 }, false)
const mapa: MapData = { ...semNome, gente: (semNome.gente ?? []).map((a) => ({ ...a, nome: 'Beco do Traidor' })), bancasDaFeira: [{ sala: 'rua-1', pedidas: 3, ids: ['banca-x'], casas: 160 }] }
const [RUA, RUA_DE_CIMA] = (mapa.gente ?? []).map((a) => a.id)

const naRua = (id: number, coluna: number, area: string | undefined): Figurante => ({ id, area: area ?? '', x: (coluna + 0.5) * G, y: 9.5 * G, ang: 0, angAlvo: null, vel: 1, alvo: null, caminho: null, proximo: 0, aguardando: false, esperaAte: 0, desisteEm: 0 })
const caixa = (c0: number, c1: number) => [{ x: c0 * G, y: 0 }, { x: c1 * G, y: 0 }, { x: c1 * G, y: 20 * G }, { x: c0 * G, y: 20 * G }]
const GENTE = [
  naRua(1, 3, RUA),
  // Debaixo do teto, dentro da sala secreta, fora da visão, no 1º piso e de uma rua que já não existe.
  naRua(2, 6, RUA), naRua(3, 9, RUA), naRua(4, 30, RUA), naRua(5, 3, RUA_DE_CIMA), naRua(6, 4, 'rua-99'),
]
const recorte = (piso: number) =>
  genteParaJogador({ gente: GENTE, mapa, piso, vista: { vision: [caixa(0, 12)], roofs: [caixa(5, 8)], closedSecretRooms: [{ id: 's', points: caixa(8, 11) }] }, zonaReveladaAEla: () => false, numeros: SEM_NUMEROS, sortear: () => 0.3 })

describe('a gente da rua no recorte da jogadora', () => {
  it('ela vê quem está na rua à vista dela, e mais ninguém; nada da pintura sai do mestre', () => {
    const { lista } = recorte(0)
    expect(lista.map(([, x]) => x)).toEqual([3.5 * POSICAO_POR_CASA])
    // No 1º piso, só quem anda na rua de cima.
    expect(recorte(1).lista).toHaveLength(1)
    const dela = JSON.stringify([lista, filterMapForPlayer({ ...mapa, tokens: [ficha('ana', 3.5 * G, 9.5 * G)] }, 'p1', { ana: ['p1'] }, 500)])
    expect(dela).not.toMatch(/mancha|bits|rua-|z-segredo|"gente"|Traidor|banca/)
  })
})
