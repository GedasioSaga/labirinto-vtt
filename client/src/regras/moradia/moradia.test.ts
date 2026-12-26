/**
 * QUEM MORA ONDE (População usa os cômodos): "esta casa dorme N" sai das camas que existem, pelo cômodo gravado ou só
 * pelas paredes, somando os andares; cada um na sua cama; o lojista atrás do balcão; e o motivo de quem ficou de fora.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { parede, porta, sala } from '../../lib/perigoPlanta.fixture'
import type { MapData, Prop, Stair, TipoMobilia, Wall } from '../../types/map'
import type { Moradia } from '../../types/mapa/moradia'
import { gradeDaSala } from '../interior/gradeDaSala'
import { lugaresDaCena } from './lugares'
import { moradiaDaCena, repartirAsCamas } from './quemMoraOnde'
import { porQueDorme } from './porQueDorme'

const G = 50
const movel = (id: string, mobilia: TipoMobilia, x: number, y: number, extra: Partial<Prop> = {}): Prop => ({ id, x, y, width: G, height: 2 * G, src: '', linkedMapPath: null, mobilia, ...extra })
/** As 4 paredes de uma caixa; `noSul`, a parede de baixo com uma porta de 1 casa no meio. */
const caixa = (id: string, x1: number, y1: number, x2: number, y2: number, aberta = false, piso?: number): Wall[] => {
  const m = (x1 + x2) / 2
  const doPiso = piso === undefined ? {} : { piso }
  return [
    parede(`${id}-n`, x1, y1, x2, y1),
    parede(`${id}-o`, x1, y1, x1, y2),
    parede(`${id}-l`, x2, y1, x2, y2),
    parede(`${id}-s1`, x1, y2, m - 25, y2),
    parede(`${id}-porta`, m - 25, y2, m + 25, y2, porta(aberta)),
    parede(`${id}-s2`, m + 25, y2, x2, y2),
  ].map((w) => ({ ...w, ...doPiso }))
}
const mapa = (extra: Partial<MapData>): MapData => ({ ...createEmptyMap('m', 'Vila', 60, 40, G), ...extra })
const escada = (id: string, x: number, y: number, piso: number, levaAoPiso: number): Stair => ({ id, shape: 'straight', direction: 'up', segments: [{ x1: x, y1: y, x2: x, y2: y + G }], stepWidth: G, levaAoPiso, ...(piso === 0 ? {} : { piso }) })

/** A casa planejada: 12 x 8 casas, com o quarto (x 100-400) e a sala (x 400-700) divididos por parede com porta. */
function casaPlanejada(props: Prop[]): MapData {
  const base = mapa({
    walls: [...caixa('casa', 100, 100, 700, 500), parede('meio1', 400, 100, 400, 250), parede('meioPorta', 400, 250, 400, 300, porta(false)), parede('meio2', 400, 300, 400, 500)],
    regions: [sala('casa', 'Casa da ponte', 100, 100, 700, 500)],
    props,
  })
  const grade = gradeDaSala(base, 'casa', { obstaculos: [] })
  if (grade === null) throw new Error('a casa não deu grade')
  // A âncora é a menor casa do cômodo: o quarto começa na coluna 0, a sala na coluna 6.
  const planta = { tipo: 'casaDeFamilia', estrategia: 'faixas', vez: 0, comodos: [{ ancora: 0, uso: 'quarto' }, { ancora: 6, uso: 'salaDeEstar' }] }
  return { ...base, regions: base.regions.map((r) => ({ ...r, planta })) }
}

describe('esta casa dorme N', () => {
  it('soma as camas de verdade pelo cômodo gravado e diz por quê; sem a cama o número muda', () => {
    const camas = [movel('casal', 'camaDeCasal', 200, 200, { width: 100, height: 100 }), movel('beliche', 'beliche', 350, 200), movel('mesa', 'mesa', 550, 300), movel('catre', 'catre', 600, 200)]
    const map = casaPlanejada(camas)
    const [casa] = lugaresDaCena(map).lugares
    expect(casa?.leitos.length).toBe(5)
    if (casa === undefined) return
    expect(porQueDorme(map, casa)).toEqual([
      { comodo: { uso: 'quarto' }, piso: 0, camas: [{ tipo: 'camaDeCasal', quantas: 1, vagas: 2 }, { tipo: 'beliche', quantas: 1, vagas: 2 }] },
      { comodo: { uso: 'salaDeEstar' }, piso: 0, camas: [{ tipo: 'catre', quantas: 1, vagas: 1 }] },
    ])
    expect(lugaresDaCena({ ...map, props: map.props.filter((p) => p.id !== 'beliche') }).lugares[0]?.leitos.length).toBe(3)
    // Mudou a planta: a Sala menor deixa o catre de fora dela; ele passa a contar no espaço de paredes em que está.
    const menor = { ...map, regions: [sala('casa', 'Casa da ponte', 100, 100, 400, 500)] }
    expect(lugaresDaCena(menor).lugares.map((l) => l.leitos.length).sort()).toEqual([1, 4])
  })

  it('a sala feita só de paredes também dorme, com os cômodos ligados por porta; a cama na rua não é de casa', () => {
    const walls = [...caixa('quarto', 1000, 100, 1200, 400), ...caixa('cozinha', 1000, 400, 1200, 700), ...caixa('outra', 1500, 100, 1700, 400, true)]
    // O quarto e a cozinha dividem a linha y=400: a porta do quarto dá na cozinha.
    const semDupla = walls.filter((w) => w.id !== 'cozinha-n')
    const map = mapa({ walls: semDupla, props: [movel('a', 'catre', 1050, 200), movel('b', 'camaDeCasal', 1100, 600), movel('c', 'beliche', 1600, 250), movel('rua', 'catre', 2000, 1000)] })
    const { lugares } = lugaresDaCena(map)
    expect(lugares.map((l) => [l.nome, l.leitos.length]).sort()).toEqual([['', 2], ['', 3]])
    // Abriu um buraco na parede: não fecha mais, e a casa guardada diz isso.
    const casa = lugares.find((l) => l.leitos.length === 3)
    if (casa === undefined) throw new Error('sem a casa')
    const moradia: Moradia = { casas: [{ id: 'c1', lugar: casa.ref, moradores: 2 }] }
    expect(moradiaDaCena({ ...map, moradia }).casas[0]).toMatchObject({ dorme: 3, semCama: 0 })
    expect(moradiaDaCena({ ...map, walls: semDupla.filter((w) => w.id !== 'quarto-n'), moradia }).casas[0]).toMatchObject({ lugar: null, dorme: 0, semCama: 2 })
  })

  it('casa de dois andares conta os dois: Sala em cima de Sala, e só de paredes pela escada', () => {
    const map = mapa({
      walls: [...caixa('p', 1000, 100, 1200, 400), ...caixa('p1', 1000, 100, 1200, 400, false, 1)],
      regions: [sala('baixo', 'Sobrado', 100, 100, 500, 500), sala('cima', 'Sótão', 100, 100, 500, 500, { piso: 1 })],
      props: [movel('a', 'catre', 200, 200), movel('b', 'beliche', 200, 200, { piso: 1 }), movel('c', 'catre', 1050, 200), movel('d', 'camaDeCasal', 1100, 250, { piso: 1 })],
      stairs: [escada('e', 1150, 300, 0, 1)],
    })
    expect(lugaresDaCena(map).lugares.map((l) => [l.nome, l.pisos, l.leitos.length])).toEqual([['Sobrado', [0, 1], 3], ['', [0, 1], 3]])
    expect(lugaresDaCena({ ...map, stairs: [] }).lugares.map((l) => l.leitos.length)).toEqual([3, 1, 2])
  })
})

describe('cada um na sua cama', () => {
  it('ninguém divide sem querer, ninguém fica sem cama com cama livre, e quem tinha cama a mantém', () => {
    const map = casaPlanejada([movel('casal', 'camaDeCasal', 200, 200, { width: 100, height: 100 }), movel('beliche', 'beliche', 350, 200), movel('catre', 'catre', 600, 200)])
    const leitos = lugaresDaCena(map).lugares[0]?.leitos ?? []
    const quatro = repartirAsCamas(leitos, [0, 1, 2, 3])
    // Quatro pessoas: a cama de casal com um só, as duas do beliche e o catre. A 5ª pessoa é que divide.
    expect([...quatro.values()].map((l) => l.chave).sort()).toEqual(['beliche#0', 'beliche#1', 'casal#0', 'catre#0'])
    expect(new Set([...repartirAsCamas(leitos, [0, 1, 2, 3, 4]).values()].map((l) => l.chave)).size).toBe(5)
    // Tirou o beliche: os outros dois não trocam de cama, e um dos que perderam pega a que sobrou.
    const semBeliche = lugaresDaCena({ ...map, props: map.props.filter((p) => p.id !== 'beliche') }).lugares[0]?.leitos ?? []
    const antes = new Map([...quatro].map(([n, l]) => [n, l.chave] as const))
    const depois = repartirAsCamas(semBeliche, [0, 1, 2, 3], antes)
    for (const [n, chave] of antes) if (!chave.startsWith('beliche')) expect(depois.get(n)?.chave).toBe(chave)
    expect(depois.size).toBe(3)
  })

  it('a cama da ficha com rotina não vai para o morador', () => {
    const base = casaPlanejada([movel('a', 'catre', 200, 200), movel('b', 'catre', 300, 200)])
    const casa = { faz: 'passeia' as const, onde: { t: 'sala' as const, id: 'casa' } }
    const dia = { dia: casa, tarde: casa, noite: { faz: 'dorme' as const, onde: { t: 'movel' as const, id: 'a', x: 230, y: 200 } } }
    const map: MapData = { ...base, tokens: [{ id: 't', characterId: null, name: 'Vizinha', x: 250, y: 250, size: 1, image: null, vida: { dia } }], moradia: { casas: [{ id: 'c1', lugar: { sala: 'casa' }, moradores: 2 }] } }
    const [feita] = moradiaDaCena(map).casas
    expect(feita).toMatchObject({ dorme: 2, semCama: 1 })
    expect(feita?.livres.map((l) => l.propId)).toEqual(['b'])
  })
})

describe('o lojista', () => {
  const loja = (moradia: Moradia, props: Prop[]): MapData => mapa({ walls: [...caixa('l', 1000, 100, 1400, 500), ...caixa('c', 100, 100, 400, 400)], regions: [sala('l', 'Armazém', 1000, 100, 1400, 500), sala('c', 'Casa', 100, 100, 400, 400)], props, moradia })
  const CASA = { id: 'c1', lugar: { sala: 'c' }, moradores: 1 }
  const L1 = { id: 'l1', lugar: { sala: 'l' } }
  const BALCAO = movel('b', 'balcao', 1200, 250, { width: 100, height: 50 })
  const CAMA = movel('cama', 'catre', 200, 200)

  it('fica atrás do balcão olhando para o freguês, em qualquer giro; de dia e de tarde se ninguém disser outra coisa', () => {
    const [pronta] = moradiaDaCena(loja({ casas: [CASA], lojas: [L1] }, [BALCAO, CAMA])).lojas
    expect(pronta).toMatchObject({ dono: { casa: 'c1', n: 0 }, falta: null, abre: ['dia', 'tarde'] })
    expect(pronta?.posto?.x).toBeCloseTo(1200)
    expect(pronta?.posto?.y).toBeCloseTo(250 - 25 - 22.5)
    expect(pronta?.posto?.olha).toBeCloseTo(Math.PI / 2)
    // Girado 90 graus, a frente vai para oeste e quem atende fica a leste.
    const [girada] = moradiaDaCena(loja({ casas: [CASA], lojas: [L1] }, [{ ...BALCAO, rotation: 90 }, CAMA])).lojas
    expect(girada?.posto?.x).toBeCloseTo(1200 + 47.5)
    expect(girada?.posto?.y).toBeCloseTo(250)
  })

  it('sem balcão, sem gente ou sem o lugar: diz o que falta; uma pessoa não cuida de duas lojas', () => {
    const tres = [L1, { id: 'l2', lugar: { sala: 'sumiu' } }, { id: 'l3', lugar: { sala: 'l' } }]
    expect(moradiaDaCena(loja({ casas: [CASA], lojas: tres }, [BALCAO, CAMA])).lojas.map((l) => l.falta)).toEqual([null, 'lugar', 'gente'])
    expect(moradiaDaCena(loja({ casas: [CASA], lojas: [L1] }, [CAMA])).lojas[0]?.falta).toBe('balcao')
    expect(moradiaDaCena(loja({ lojas: [L1] }, [BALCAO, CAMA])).lojas[0]?.falta).toBe('gente')
    // Nada ligado: a lista mostra os lugares, e ninguém mora em lugar nenhum.
    expect(moradiaDaCena(mapa({}))).toEqual({ casas: [], lojas: [], lugares: [] })
  })
})
