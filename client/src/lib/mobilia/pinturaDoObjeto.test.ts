import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../mapFactory'
import { criarMovel } from '../mobilia'
import { mudarVarios, resumoDosVarios } from '../edicaoEmMassa/mudarVarios'
import { tingirImagem } from '../../texturas/moveisDeImagem/tingir'
import type { MapData, TipoMobilia } from '../../types/map'
import { corDoProximo, lembrarCorDoObjeto } from '../../stores/corLembrada'
import { aceitaPintura, camposDaPintura, corProntaDe, CORES_PRONTAS, paletaDoObjeto, pinturaEmVigor } from './pinturaDoObjeto'
import { TIPOS_MOBILIA } from './tipos'

const GRADE = 64
const movel = (tipo: TipoMobilia, id: string) => criarMovel(tipo, { x: 0, y: 0 }, GRADE, id)
const VERMELHO = { corpo: '#a0463b', faixa: '#3f3e42' }

describe('a cor à escolha do objeto (25/12/2026)', () => {
  it('a tinta entra só onde a máscara diz: metal e vazio ficam como vieram, e o cinza neutro sai na cor pedida', () => {
    const NEUTRO = 188 // 0,5 de luz linear
    const neutra = { w: 4, h: 1, px: new Uint8ClampedArray([NEUTRO, NEUTRO, NEUTRO, 255, NEUTRO, NEUTRO, NEUTRO, 255, 90, 100, 110, 255, 9, 9, 9, 0]) }
    const mascara = { w: 4, h: 1, px: new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 0, 255, 255, 0, 0, 255]) }
    const { px } = tingirImagem(neutra, mascara, VERMELHO)
    const perto = (i: number, cor: string) => [1, 3, 5].forEach((letra, k) => expect(Math.abs(px[i + k] - Number.parseInt(cor.slice(letra, letra + 2), 16)), `${i} ${k}`).toBeLessThanOrEqual(8))
    perto(0, VERMELHO.corpo)
    perto(4, VERMELHO.faixa)
    expect([...px.slice(8)]).toEqual([90, 100, 110, 255, 9, 9, 9, 0])
    expect(neutra.px[0]).toBe(NEUTRO)
    // Sem cor gravada, vale Branco e azul, e ela não entra no mapa.
    expect(corProntaDe(pinturaEmVigor({ mobilia: 'torreDeComunicacoes' }) ?? VERMELHO)?.nome).toBe('Branco e azul')
    expect(camposDaPintura(CORES_PRONTAS[0])).toEqual({ cor: null, corDaLinha: null })
    // 16 da Marinha, 22 do Cassino, 12 da base de transmissão por fora (30/12/2026) 26 das bases da Marinha e do dieselpunk e 9 das megaestruturas (31/12/2026).
    expect(TIPOS_MOBILIA.filter((tipo) => aceitaPintura(tipo, undefined))).toHaveLength(85)
  })

  it('vários selecionados: só os que pintam e estão soltos mudam, de uma vez, e o resto do mapa é o mesmo', () => {
    const presa = { ...movel('boiaDeSinal', 'presa'), locked: true }
    const map: MapData = { ...createEmptyMap('mapa', 'Porto', 10, 10, GRADE), props: [movel('torreDeComunicacoes', 'torre'), movel('posteDeFio', 'poste'), movel('mesa', 'mesa'), presa] }
    const todos = map.props.map(({ id }) => ({ kind: 'prop' as const, id }))
    const depois = mudarVarios(map, todos, { tipo: 'pintura', pintura: VERMELHO })
    expect(depois.props.map((prop) => [prop.mobiliaCor, prop.mobiliaCorDaLinha])).toEqual([[VERMELHO.corpo, VERMELHO.faixa], [VERMELHO.corpo, VERMELHO.faixa], [undefined, undefined], [undefined, undefined]])
    expect(depois.props[2]).toBe(map.props[2])
    expect(resumoDosVarios(depois, todos).pintura).toEqual({ agora: VERMELHO, quantos: 3, soltos: 2, primeiro: 'torreDeComunicacoes' })
    expect(mudarVarios(depois, todos, { tipo: 'pintura', pintura: CORES_PRONTAS[0] }).props[0]).toEqual(map.props[0])
  })

  it('cada família tem a cor de fábrica dela, que não entra no mapa, e a cor lembrada de uma não pinta a outra', () => {
    const nomeDaCor = (tipo: TipoMobilia) => {
      const pintura = pinturaEmVigor(movel(tipo, tipo))
      return pintura === null ? null : corProntaDe(pintura, paletaDoObjeto(tipo))?.nome
    }
    expect(['cacaNiquelModerno', 'mesaDePoquer', 'boiaDeSinal', 'torreDeFichas'].map((tipo) => nomeDaCor(tipo as TipoMobilia))).toEqual(['Vermelho e dourado', 'Verde e mogno', 'Branco e azul', null]) // as: a lista literal vira string[]
    expect(camposDaPintura(paletaDoObjeto('mesaDePoquer').prontas[0], 'mesaDePoquer')).toEqual({ cor: null, corDaLinha: null })
    // A de fábrica da Marinha, posta de propósito num caça-níquel, é uma cor do mestre e fica gravada.
    expect(camposDaPintura(CORES_PRONTAS[0], 'cacaNiquelModerno')).toEqual({ cor: CORES_PRONTAS[0].corpo, corDaLinha: CORES_PRONTAS[0].faixa })

    const [, pretoEDourado] = paletaDoObjeto('rodaDaFortuna').prontas
    lembrarCorDoObjeto(pretoEDourado, 'rodaDaFortuna')
    expect(corDoProximo('banquetaAlta')).toEqual({ mobiliaCor: pretoEDourado.corpo })
    expect([corDoProximo('boiaDeSinal'), corDoProximo('mesaDePoquer'), corDoProximo('torreDeFichas')]).toEqual([{}, {}, {}])
  })
})
