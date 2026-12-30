/**
 * O QUE A GENTE CONTORNA, E ONDE ELA FICA (30/12/2026): as barracas e o chafariz que a cidade de telhados pinta no chão, o palco e o fogo da
 * festa; e a rua que perde um canto e segue uma só.
 */
import { describe, expect, it } from 'vitest'
import { gravarQuintal } from '../../../regras/cidade/blocoDoQuintal'
import type { Casa } from '../../../regras/gas'
import { comRuaPintada, semCasasDaRua } from '../../../regras/populacao/rua/mancha'
import type { MapData, Prop } from '../../../types/map'
import { motorImediato } from '../../caminhamento/tiqueDosNpcs'
import { mulberry32 } from '../../dados3d/acaso'
import { createEmptyMap } from '../../mapFactory'
import { criarMovel } from '../../mobilia'
import { sala } from '../../perigoPlanta.fixture'
import { type Figurante, PASSO_DA_GENTE_MS, type Ponto } from '../tipos'
import { passoDaGente } from './passo'

const G = 50
const movel = (id: string, tipo: Parameters<typeof criarMovel>[0], x: number, y: number, largura: number, altura: number): Prop => ({ ...criarMovel(tipo, { x: x * G, y: y * G }, G, id), width: largura * G, height: altura * G })

/** A gente de fundo por `segundos`; `olhar` vê todos a cada passo dela. */
function andarGente(map: MapData, segundos: number, semente: number, olhar: (gente: readonly Figurante[], agora: number) => void): void {
  let [figurantes, proximoId]: [readonly Figurante[], number] = [[], 1]
  const [motor, sorte] = [motorImediato(), mulberry32(semente)]
  for (let agora = 0; agora <= segundos * 1000; agora += PASSO_DA_GENTE_MS) {
    ;({ figurantes, proximoId } = passoDaGente({ sceneId: 'v', map, figurantes, proximoId, agora, dtMs: PASSO_DA_GENTE_MS, sorte, motor }))
    olhar(figurantes, agora)
  }
}

describe('o que a gente contorna', () => {
  it('ninguém pisa no chafariz, na barraca nem na carroça da cidade de telhados, nem no palco, no fogo e no mastro', () => {
    const doChao = { chafariz: { x: 8, y: 8 }, barraca: { x: 15, y: 6 }, carroca: { x: 15, y: 11 } }
    const quintal = gravarQuintal([
      { tipo: 'objeto', peca: 'chafariz', ...doChao.chafariz, giro: 0, tam: 1 },
      { tipo: 'objeto', peca: 'barraca0', ...doChao.barraca, giro: 0, tam: 1 },
      { tipo: 'objeto', peca: 'carroca', ...doChao.carroca, giro: 0, tam: 1 },
    ])
    const map: MapData = {
      ...createEmptyMap('m', 'Vila', 32, 20, G),
      regions: [sala('praca', 'Praça', G, G, 30 * G, 18 * G)],
      cidade: { grade: G, proximo: 1, bairros: [], casas: [], quintal },
      props: [movel('palco', 'palcoDeBardo', 23, 6, 3, 2), movel('fogo', 'fogueira', 23, 12, 1, 1), movel('mastro', 'mastroDeFitas', 27, 12, 2, 2)],
      gente: [{ id: 'g', sala: 'praca', quantidade: 40 }],
    }
    const naCaixa = (p: Ponto, x: number, y: number, meiaLargura: number, meiaAltura: number): boolean => Math.abs(p.x / G - x) < meiaLargura && Math.abs(p.y / G - y) < meiaAltura
    const conta = { chafariz: 0, barraca: 0, carroca: 0, palco: 0, fogo: 0, mastro: 0 }
    andarGente(map, 90, 5, (gente) => {
      for (const f of gente) {
        if (Math.hypot(f.x / G - doChao.chafariz.x, f.y / G - doChao.chafariz.y) < 1.6) conta.chafariz += 1
        if (naCaixa(f, doChao.barraca.x, doChao.barraca.y, 0.8, 0.8)) conta.barraca += 1
        if (naCaixa(f, doChao.carroca.x, doChao.carroca.y, 0.8, 1.3)) conta.carroca += 1
        if (naCaixa(f, 23, 6, 1.4, 0.9)) conta.palco += 1
        if (naCaixa(f, 23, 12, 0.4, 0.4)) conta.fogo += 1
        if (naCaixa(f, 27, 12, 0.6, 0.6)) conta.mastro += 1
      }
    })
    expect(conta).toEqual({ chafariz: 0, barraca: 0, carroca: 0, palco: 0, fogo: 0, mastro: 0 })
  })
})

describe('a rua que perde casas', () => {
  it('a que já nasceu em pedaços segue uma só sem um canto, e só vira duas quando a borracha a corta', () => {
    const faixa = (c0: number, c1: number): Casa[] => Array.from({ length: (c1 - c0) * 3 }, (_, i): Casa => [c0 + (i % (c1 - c0)), 5 + Math.floor(i / (c1 - c0))])
    // O traço passou por cima de um lago nas colunas 10 a 13: os dois lados são a mesma rua.
    const pintada = comRuaPintada(createEmptyMap('m', 'Vila', 40, 20, G), 'z', { casas: [...faixa(2, 10), ...faixa(14, 30)], piso: 0 }, false)
    const ruas = (map: MapData): (string | undefined)[] => (map.gente ?? []).map((a) => a.nome ?? a.id)
    const comNome: MapData = { ...pintada, gente: pintada.gente?.map((a) => ({ ...a, nome: 'Rua do Sal' })) }
    expect(ruas(semCasasDaRua(comNome, { casas: [[2, 5]], piso: 0 })), 'sem um canto').toEqual(['Rua do Sal'])
    expect(ruas(semCasasDaRua(comNome, { casas: faixa(20, 22), piso: 0 })), 'cortada ao meio').toEqual(['Rua do Sal', 'rua-2'])
  })
})
