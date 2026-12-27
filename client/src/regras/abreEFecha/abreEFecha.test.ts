import { describe, expect, it, vi } from 'vitest'
import { moveCrossesWall } from '../../lib/collision'
import { criarMovel } from '../../lib/doMobilia/catalogo'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { createEmptyMap } from '../../lib/mapFactory'
import type { AbreEFecha, MapData, Prop, RegionPoint, TipoMobilia, Token } from '../../types/map'
import { paredesParaAndarDaFicha } from '../movimento/paredes'
import { pecasComFichaDentro } from './quemEstaDentro'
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

  it('a cela, o portão de jaula, a gaiola e a grade de corredor: fechadas barram, abertas deixam passar pelo vão e só por ele', () => {
    // De onde a ficha sai, para onde passa pelo vão e um passo que a parte fixa barra sempre.
    const casos: readonly { tipo: TipoMobilia; onde: RegionPoint; de: RegionPoint; peloVao: RegionPoint; barrado: readonly [RegionPoint, RegionPoint] }[] = [
      { tipo: 'celaComGrade', onde: casa(6, 6), de: casa(5.5, 6.5), peloVao: casa(5.5, 7.5), barrado: [casa(5.5, 6.5), casa(4.5, 6.5)] },
      { tipo: 'portaoDeJaula', onde: casa(5.5, 5.5), de: casa(5.5, 5.5), peloVao: casa(5.5, 4.5), barrado: [casa(5.95, 5.5), casa(5.95, 4.5)] },
      { tipo: 'gaiolaSuspensa', onde: casa(5.5, 5.5), de: casa(5.5, 5.5), peloVao: casa(5.5, 6.5), barrado: [casa(5.5, 5.5), casa(5.5, 4.5)] },
      { tipo: 'gradeDeCorredor', onde: casa(6, 6), de: casa(5.5, 5.5), peloVao: casa(5.5, 6.5), barrado: [casa(6.95, 5.5), casa(6.95, 6.5)] },
    ]
    for (const { tipo, onde, de, peloVao, barrado } of casos) {
      const comFicha = (map: MapData, lugar: RegionPoint): MapData => ({ ...map, tokens: [ficha(lugar)] })
      const fechada = mapa(peca(tipo, onde), ficha(de))
      const aberta = comPassagemNoMapa(fechada, tipo, true)
      const olhar = (map: MapData) => [passa(comFicha(map, de), peloVao), passa(comFicha(map, barrado[0]), barrado[1])]
      expect([olhar(fechada), olhar(aberta)], tipo).toEqual([[false, false], [true, false]])
    }
    // A versão nova da grade de corredor sobe o formato mesmo sem a seção ligada: o app de antes a trocaria pela inteira.
    const soVersao: Prop = { ...criarMovel('gradeDeCorredor', casa(6, 6), G, 'g'), abreEFecha: undefined, mobiliaVersao: 'aberta' }
    expect(JSON.parse(serializeMap(mapa(soVersao, ficha(casa(1, 1))))).versaoDoFormato).toBe(15)
    // Quem está preso: o meio da ficha na casa da jaula, no mesmo piso. É o que diz de que peça as barras vão por cima.
    const [jaula, gaiola] = [peca('jaulaDeChao', casa(5.5, 5.5)), peca('gaiolaSuspensa', casa(8.5, 5.5))]
    const dentro = (...tokens: readonly Token[]) => pecasComFichaDentro([jaula, gaiola, peca('celaComGrade', casa(3, 3))], tokens).map(({ mobilia }) => mobilia)
    expect(dentro(ficha(casa(5.6, 5.4)))).toEqual(['jaulaDeChao'])
    expect(dentro(ficha(casa(5.5, 6.5)))).toEqual([])
    expect(dentro({ ...ficha(casa(8.5, 5.5)), piso: 1 })).toEqual([])
    expect(dentro(ficha(casa(8.5, 5.5)), ficha(casa(2.5, 2.5)))).toEqual(['gaiolaSuspensa'])
  })
})
