import { describe, expect, it, vi } from 'vitest'
import { moveCrossesWall } from '../../lib/collision'
import { criarMovel } from '../../lib/doMobilia/catalogo'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { createEmptyMap } from '../../lib/mapFactory'
import type { AbreEFecha, MapData, Prop, RegionPoint, TipoMobilia, Token } from '../../types/map'
import { paredesParaAndarDaFicha } from '../movimento/paredes'
import { comPassagemNoMapa } from './trocar'

// Com a peça ligada, seja qual for a chave de hoje.
vi.mock('./chave', () => ({ GRADES_QUE_ABREM: true }))

/** A GRADE, A JAULA E O PORTÃO (ideia 8 do dono, 26/12/2026). Cada teste foi visto vermelho antes, com a regra dele tirada. */

const G = 64
const casa = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })
const peca = (tipo: TipoMobilia, onde: RegionPoint, regras: AbreEFecha = {}): Prop => ({ ...criarMovel(tipo, onde, G, tipo), abreEFecha: regras })
const ficha = (onde: RegionPoint): Token => ({ id: 'bia', characterId: null, name: 'Bia', image: null, size: 1, ...onde })
const mapa = (prop: Prop, token: Token): MapData => ({ ...createEmptyMap('m', 'Castelo', 12 * G, 12 * G, G), props: [prop], tokens: [token] })
const passa = (map: MapData, para: RegionPoint): boolean => !paredesParaAndarDaFicha(map.walls, map, map.tokens[0]).some((parede) => moveCrossesWall(map.tokens[0], para, parede))

describe('a grade, a jaula e o portão', () => {
  it('a jaula fechada prende quem está dentro, e aberta solta pela porta e só por ela', () => {
    const fechada = mapa(peca('jaulaDeChao', casa(5.5, 5.5)), ficha(casa(5.5, 5.5)))
    const [norte, sul] = [casa(5.5, 4.5), casa(5.5, 6.5)]
    expect([passa(fechada, norte), passa(fechada, sul)]).toEqual([false, false])
    const aberta = comPassagemNoMapa(fechada, 'jaulaDeChao', true)
    expect([passa(aberta, norte), passa(aberta, sul)]).toEqual([false, true])
  })

  it('a grade que desce tira a ficha do vão, e o mestre pode desligar o empurrão', () => {
    const noVao = casa(6, 5.8)
    const aberto = (regras?: AbreEFecha) => mapa(peca('portaoComGradeLevadica', casa(6, 6), regras), ficha(noVao))
    const depois = comPassagemNoMapa(aberto(), 'portaoComGradeLevadica', false).tokens[0]
    expect(Math.abs(depois.y - 6 * G)).toBeGreaterThan(0.6 * G)
    expect(Math.abs(depois.y - noVao.y)).toBeLessThan(2 * G)
    expect(comPassagemNoMapa(aberto({ naoEmpurra: true }), 'portaoComGradeLevadica', false).tokens[0]).toMatchObject(noVao)
  })

  it('a chave, a tranca e o dano ficam com o mestre, e voltam inteiros do arquivo', () => {
    const regras: AbreEFecha = { trancado: true, chave: 'Chave do carcereiro', jogador: true, dano: 7, segundos: 3 }
    const antes = mapa(peca('jaulaDeChao', casa(5.5, 5.5), regras), ficha(casa(5.5, 7.5)))
    const dela = filterMapForPlayer(antes, 'p1', { p1: ['bia'] }, 6 * G).map.props[0]
    expect(dela.passagemNaTela).toEqual({ toca: true, segundos: 3 })
    expect(JSON.stringify(dela)).not.toMatch(/carcereiro|trancado|dano|abreEFecha/)
    expect(deserializeMap(serializeMap(antes)).props[0].abreEFecha).toEqual(regras)
  })
})
