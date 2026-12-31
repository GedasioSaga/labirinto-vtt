import { beforeEach, describe, expect, it } from 'vitest'
import { isTokenPathClear } from '../../lib/collision'
import { createEmptyMap } from '../../lib/mapFactory'
import { criarMovel } from '../../lib/mobilia'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, Prop, RegionPoint, Token, TipoMobilia } from '../../types/map'
import { canhaoPadraoDaPeca, resolverCanhao } from '../canhao'
import { paredesDoChaoParaAFicha } from '../movimento/paredes'
import { pegosPelasBalas, quedasNoMapa } from '../paradaDoTiro'
import { alturaDaFichaNoMapa, ponteDepoisDoPasso } from '../relevo/altura'

const G = 50
const casa = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })
const peca = (tipo: TipoMobilia, id: string, x: number, y: number, mais: Partial<Prop> = {}): Prop => ({ ...criarMovel(tipo, casa(x, y), G, id), ...mais })
const ficha = (x: number, y: number, mais: Partial<Token> = {}): Token => ({ id: 'f', name: 'F', ...casa(x, y), size: 1, imageDataUrl: null, color: '#ffffff', hidden: false, locked: false, ...mais }) as unknown as Token // as: só o que o passo e a bala leem
const mapa = (): MapData => useMapStore.getState().map
/** Dá para ir de um quadrado ao outro, em linha reta, partindo da altura em que se está? */
const anda = (de: Token, ate: RegionPoint): boolean => isTokenPathClear(de, ate, paredesDoChaoParaAFicha(mapa().walls, mapa(), de))

/** Reta de 5 a 15, torre com a escada para baixo em 17,5, e o portão de 20 a 30: tudo encostado, na mesma linha. */
const LINHA = [peca('muralhaReta', 'reta', 10, 12), peca('muralhaTorre', 'torre', 17.5, 12), peca('muralhaPortao', 'portao', 25, 12)]

describe('muralha com andar', () => {
  beforeEach(() => {
    useMapStore.getState().loadMap(createEmptyMap('m', 'Muralha', 40, 30, G))
    useMapStore.getState().addProps(LINHA)
  })

  it('a face barra, a escada da torre sobe, o alto é um chão só e o portão deixa passar por baixo com alguém em cima', () => {
    expect(anda(ficha(10, 16), casa(10, 12)), 'a face da pedra').toBe(false)
    expect(anda(ficha(17.5, 16.5), casa(17.5, 12)), 'a escada').toBe(true)
    const noAlto = ficha(17.5, 12)
    expect(alturaDaFichaNoMapa(mapa(), noAlto)).toBe(3)
    expect(anda(noAlto, casa(10, 12)), 'da torre para a reta').toBe(true)
    expect(anda(noAlto, casa(21.5, 12)), 'da torre para o portão').toBe(true)
    // Embaixo da passarela é chão, e em cima dela, a altura da muralha.
    expect(anda(ficha(25, 16), casa(25, 8))).toBe(true)
    const naPassarela = ficha(25, 12, { naPonte: ponteDepoisDoPasso(mapa(), ficha(21.5, 12), casa(25, 12)) })
    expect([alturaDaFichaNoMapa(mapa(), naPassarela), alturaDaFichaNoMapa(mapa(), ficha(25, 12))]).toEqual([3, 0])
  })

  it('o canhão do alto acerta quem está no chão do lado de fora, e o do chão para na muralha', () => {
    const canhao = canhaoPadraoDaPeca('canhaoDeMuralha')
    const alvo = ficha(10, 4)
    const cai = (y: number) => {
      const arma = peca('canhaoDeMuralha', 'arma', 10, y, { canhao })
      const cena: MapData = { ...mapa(), props: [...mapa().props, arma], tokens: [alvo] }
      const tiro = { peca: 'arma', origem: casa(10, y - 1.5), rumos: [casa(10, 4)], quedas: [casa(10, 4)] }
      const quedas = quedasNoMapa(resolverCanhao(canhao), tiro, cena, arma)
      return pegosPelasBalas(resolverCanhao(canhao), { ...tiro, quedas }, cena).map((a) => a.id)
    }
    expect(cai(12), 'de cima').toEqual(['f'])
    expect(cai(18), 'do chão, atrás dela').toEqual([])
  })

  it('a altura segue a peça: sobe com o ajuste, vai junto ao mover, some ao apagar e volta no Ctrl+Z', () => {
    const { setAlturaDaMuralha, moveProp, removeProp, undo } = useMapStore.getState()
    setAlturaDaMuralha('reta', 5)
    expect(alturaDaFichaNoMapa(mapa(), ficha(8, 12))).toBe(5)
    moveProp('reta', 10 * G, 22 * G)
    expect([12, 22].map((y) => alturaDaFichaNoMapa(mapa(), ficha(8, y)))).toEqual([0, 5])
    removeProp('reta')
    expect(alturaDaFichaNoMapa(mapa(), ficha(8, 22))).toBe(0)
    undo()
    expect(alturaDaFichaNoMapa(mapa(), ficha(8, 22))).toBe(5)
  })
})
