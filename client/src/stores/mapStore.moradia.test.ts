/**
 * A CASA SEGUE AS PAREDES (conferência da 0.6.63): enquanto o espaço fechado for reconhecível, os moradores ficam com ele.
 * Puxar, esticar, mover, girar e dividir não perdem ninguém; aberta, a casa avisa e guarda todos; fechada, eles voltam.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { mulberry32 } from '../lib/dados3d/acaso'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { parede, porta, sala } from '../lib/perigoPlanta.fixture'
import { moradiaDaCena } from '../regras/moradia/quemMoraOnde'
import type { MapData, Prop, TipoMobilia, Wall } from '../types/map'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

const G = 50
const movel = (id: string, mobilia: TipoMobilia, x: number, y: number, extra: Partial<Prop> = {}): Prop => ({ id, x, y, width: G, height: 2 * G, src: '', linkedMapPath: null, mobilia, ...extra })
/** Quatro paredes e uma porta na de cima: a casa só de paredes. */
const paredes = (id: string, x1: number, y1: number, x2: number, y2: number): Wall[] => [
  parede(`${id}-n1`, x1, y1, x1 + G, y1),
  parede(`${id}-porta`, x1 + G, y1, x1 + 2 * G, y1, porta(false)),
  parede(`${id}-n2`, x1 + 2 * G, y1, x2, y1),
  parede(`${id}-o`, x1, y1, x1, y2),
  parede(`${id}-l`, x2, y1, x2, y2),
  parede(`${id}-s`, x1, y2, x2, y2),
]
const CAMAS = [movel('catre', 'catre', 875, 625), movel('beliche', 'beliche', 1075, 625)]
const vila = (extra: Partial<MapData> = {}): MapData => ({ ...createEmptyMap('m', 'Vila', 60, 40, G), walls: paredes('c', 700, 500, 1200, 750), props: CAMAS, ...extra })

const store = () => useMapStore.getState()
const mapa = () => store().map
/** Um gesto do editor: os quadros do arrasto escrevem no mapa e o soltar fecha o passo do Ctrl+Z. */
const gesto = (...quadros: ((m: MapData) => MapData)[]): void => {
  const antes = mapa()
  for (const quadro of quadros) useMapStore.setState({ map: quadro(antes) })
  store().commitDragHistory(antes)
}
const comParedes = (walls: Wall[]) => (m: MapData): MapData => ({ ...m, walls })
const mover = (dx: number, dy: number, soParedes = false) => (m: MapData): MapData => ({
  ...m,
  walls: m.walls.map((w) => ({ ...w, x1: w.x1 + dx, x2: w.x2 + dx, y1: w.y1 + dy, y2: w.y2 + dy })),
  props: soParedes ? m.props : m.props.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
})
/** A cama em que cada um dorme, por casa que tem lugar: `[['beliche#0', 'beliche#1'], ['catre#0']]`; `'-'` = sem cama. */
const quemDorme = (): string[][] =>
  moradiaDaCena(mapa()).casas.filter((c) => c.lugar !== null).map((c) => c.quem.map((n) => c.camas.get(n)?.chave ?? '-').sort()).sort()
const TODOS = [['beliche#0', 'beliche#1', 'catre#0']]
const abrirCena = (map: MapData, moradores = 3): void => {
  store().loadMap(map)
  const [lugar] = moradiaDaCena(mapa()).lugares
  if (lugar === undefined) throw new Error('a cena não tem casa')
  store().porMoradores([{ lugar: lugar.ref, moradores }])
}

beforeEach(() => useToastStore.setState({ toasts: [] }))

describe('a casa só de paredes', () => {
  it('puxada pela esquerda ou pelo alto, esticada, movida ou girada, é a mesma casa, também no meio do gesto; o Ctrl+Z volta', () => {
    abrirCena(vila())
    expect(quemDorme()).toEqual(TODOS)
    const mudancas: [string, (m: MapData) => MapData][] = [
      ['a parede da esquerda uma casa para dentro', comParedes(paredes('c', 750, 500, 1200, 750))],
      ['a do alto uma casa para dentro', comParedes(paredes('c', 700, 550, 1200, 750))],
      ['cresce para todos os lados', comParedes(paredes('c', 600, 400, 1300, 850))],
      ['a casa inteira, com as camas, para longe', mover(900, 700)],
      ['girada um quarto de volta', (m) => ({ ...m, walls: m.walls.map((w) => ({ ...w, x1: 1500 - w.y1, y1: w.x1, x2: 1500 - w.y2, y2: w.x2 })), props: m.props.map((p) => ({ ...p, x: 1500 - p.y, y: p.x, rotation: 90 })) })],
    ]
    for (const [nome, muda] of mudancas) {
      const antes = mapa()
      useMapStore.setState({ map: muda(antes) })
      expect(quemDorme(), `${nome}, no meio do gesto`).toEqual(TODOS)
      store().commitDragHistory(antes)
      expect(quemDorme(), nome).toEqual(TODOS)
      expect(mapa().moradia?.casas, nome).toHaveLength(1)
      store().undo()
      expect(mapa(), nome).toBe(antes)
    }
  })

  it('dividida, cada um fica com a cama dele, na metade em que ela ficou; tirada a parede, voltam a ser uma casa; e uma cama que troca de casa não leva ninguém', () => {
    abrirCena(vila())
    store().addWall(parede('meio', 950, 500, 950, 750))
    expect(quemDorme()).toEqual([['beliche#0', 'beliche#1'], ['catre#0']])
    expect(mapa().moradia?.casas?.map((c) => c.moradores).sort()).toEqual([1, 2])
    // A cama muda de casa sozinha: o dono dela fica onde mora, e agora está sem cama.
    gesto((m) => ({ ...m, props: m.props.map((p) => (p.id === 'catre' ? { ...p, x: 1175 } : p)) }))
    expect(quemDorme()).toEqual([['-'], ['beliche#0', 'beliche#1']])
    store().undo()
    store().removeWall('meio')
    expect(quemDorme()).toEqual(TODOS)
    expect(mapa().moradia?.casas).toHaveLength(1)
  })

  it('aberta, avisa e guarda os três, mesmo salva e reaberta; fechada de outro tamanho, eles voltam às suas camas', () => {
    abrirCena(vila())
    store().removeWall('c-s')
    expect(quemDorme()).toEqual([])
    expect(moradiaDaCena(mapa()).casas).toMatchObject([{ lugar: null, moradores: 3, semLugar: 'aberta' }])
    expect(useToastStore.getState().toasts.map((t) => t.text).join()).toMatch(/3 moradores/)
    store().loadMap(deserializeMap(serializeMap(mapa())))
    store().addWall(parede('nova', 700, 750, 1200, 750))
    expect(quemDorme()).toEqual(TODOS)
    // Fechada, mas maior que uma casa: a tela diz isso, e não que ela está aberta.
    gesto(comParedes(paredes('c', 700, 500, 1900, 1500)))
    expect(moradiaDaCena(mapa()).casas).toMatchObject([{ lugar: null, moradores: 3, semLugar: 'grande' }])
    store().undo()
    // Um quarto que continua fechado não é a casa: as camas estão na sala, que abriu.
    store().addWall(parede('quarto', 800, 500, 800, 750, porta(false)))
    expect(quemDorme()).toEqual(TODOS)
    store().removeWall('c-l')
    expect(quemDorme()).toEqual([])
    store().undo()
    // Tirou a casa toda do mapa, camas inclusive: aí, sim, o lugar não existe mais.
    gesto((m) => ({ ...m, walls: [], props: [] }))
    expect(moradiaDaCena(mapa()).casas).toMatchObject([{ lugar: null, moradores: 3, semLugar: 'sumiu' }])
  })

  it('sem cama nenhuma, vale a maior parte da área, e a casa movida é a das mesmas paredes; o que foi gravado sem as camas abre e segue igual', () => {
    abrirCena(vila())
    gesto((m) => ({ ...m, props: [] }))
    for (const muda of [comParedes(paredes('c', 900, 600, 1200, 750)), mover(-600, 500, true), comParedes(paredes('c', 100, 900, 1000, 1500))]) {
      gesto(muda)
      expect(quemDorme()).toEqual([['-', '-', '-']])
    }
    const [lugar] = moradiaDaCena(vila()).lugares
    if (lugar === undefined) throw new Error('sem lugar')
    // O arquivo de antes: só o canto de cima à esquerda e quantos moram.
    store().loadMap(deserializeMap(serializeMap(vila({ moradia: { casas: [{ id: 'casa-1', lugar: { x: 712.5, y: 512.5 }, moradores: 3 }] } }))))
    expect(quemDorme()).toEqual(TODOS)
    gesto(comParedes(paredes('c', 750, 500, 1200, 750)))
    expect(quemDorme()).toEqual(TODOS)
  })
})

it('a sala desenhada: apagada, a casa é a das paredes; dividida em duas, cada um com a sua cama; a loja segue o balcão e o dono dela', () => {
  const balcao = movel('balcao', 'balcao', 1800, 600, { width: 100, height: 50 })
  abrirCena(vila({ walls: [...paredes('c', 700, 500, 1200, 750), ...paredes('j', 1600, 500, 2000, 800)], regions: [sala('casa', 'Casa da Rosa', 700, 500, 1200, 750)], props: [...CAMAS, balcao] }))
  const loja = moradiaDaCena(mapa()).lugares.find((l) => l.balcoes.length > 0)
  if (loja === undefined) throw new Error('sem loja')
  store().abrirLoja(loja.ref)
  store().mudarLoja('loja-1', { dono: { casa: 'casa-1', n: 2 } })
  const donoDorme = (): string | undefined => {
    const { casas, lojas } = moradiaDaCena(mapa())
    const dono = lojas[0]?.dono
    return dono == null ? undefined : casas.find((c) => c.casa.id === dono.casa && c.quem.includes(dono.n))?.camas.get(dono.n)?.chave
  }
  const camaDoDono = donoDorme()
  expect(camaDoDono).toBeDefined()
  store().removeRegion('casa')
  expect(quemDorme()).toEqual(TODOS)
  store().undo()
  gesto((m) => ({ ...m, regions: [sala('a', 'Rosa', 700, 500, 950, 750), sala('b', 'Bento', 950, 500, 1200, 750)], walls: [...m.walls, parede('meio', 950, 500, 950, 750)] }))
  expect(quemDorme()).toEqual([['beliche#0', 'beliche#1'], ['catre#0']])
  expect(donoDorme()).toBe(camaDoDono)
  gesto((m) => ({ ...m, walls: m.walls.map((w) => (w.id.startsWith('j-') ? { ...w, x1: w.x1 + 300, x2: w.x2 + 300 } : w)), props: m.props.map((p) => (p.id === 'balcao' ? { ...p, x: p.x + 300 } : p)) }))
  expect(moradiaDaCena(mapa()).lojas).toMatchObject([{ falta: null, posto: { propId: 'balcao' } }])
  expect(donoDorme()).toBe(camaDoDono)
})

it('sorteio: 200 mudanças de parede em três cenas, e ninguém se perde enquanto a casa está fechada', () => {
  for (const semente of [3, 11, 26]) {
    const sorte = mulberry32(semente)
    const um = (de: number, ate: number): number => de + Math.floor(sorte() * (ate - de + 1))
    // A vizinha não muda nunca: ninguém dela sai, ninguém entra.
    const daVizinha = paredes('v', 2500, 1500, 2800, 1800)
    let caixa = { x1: 700, y1: 500, x2: 1200, y2: 750 }
    let divisas: Wall[] = []
    let aberta = false
    abrirCena(vila({ walls: [...paredes('c', 700, 500, 1200, 750), ...daVizinha], props: [...CAMAS, movel('viz', 'beliche', 2650, 1650)] }))
    const vizinha = moradiaDaCena(mapa()).lugares.find((l) => l.camas.some((c) => c.id === 'viz'))
    if (vizinha === undefined) throw new Error('sem a vizinha')
    store().porMoradores([{ lugar: vizinha.ref, moradores: 2 }])
    const refazer = (props: (p: Prop) => Prop = (p) => p): void =>
      gesto((m) => ({ ...m, walls: [...paredes('c', caixa.x1, caixa.y1, caixa.x2, caixa.y2).filter((w) => !aberta || w.id !== 'c-s'), ...divisas, ...daVizinha], props: m.props.map((p) => (p.id === 'viz' ? p : props(p))) }))
    const feitas = new Map<string, number>()
    for (let i = 0; i < 200; i += 1) {
      const [largura, altura] = [caixa.x2 - caixa.x1, caixa.y2 - caixa.y1]
      const qual = um(0, 8)
      let nome = 'puxar'
      if (qual <= 3) {
        // Um lado para dentro ou para fora, até 3 casas. A divisa que ficaria solta sai antes, noutro gesto.
        // Acima de 400 casas da grade o espaço é praça, e não casa: perto disso, só encolhe.
        const cresce = ((largura + 3 * G) * (altura + 3 * G)) / (G * G) <= 400
        const paraDentro = um(cresce ? -3 : 1, 3) * G
        const passo = qual === 0 || qual === 1 ? paraDentro : -paraDentro
        const [esquerda, direita] = [qual === 0 ? caixa.x1 + passo : caixa.x1, qual === 2 ? caixa.x2 + passo : caixa.x2]
        const ficam = qual === 1 || qual === 3 ? [] : divisas.filter((w) => w.x1 > esquerda && w.x1 < direita)
        if (ficam.length < divisas.length) {
          divisas = ficam
          refazer()
        }
        if (qual === 0) caixa = { ...caixa, x1: Math.max(100, Math.min(caixa.x2 - 200, caixa.x1 + passo)) }
        if (qual === 1) caixa = { ...caixa, y1: Math.max(100, Math.min(caixa.y2 - 200, caixa.y1 + passo)) }
        if (qual === 2) caixa = { ...caixa, x2: Math.min(2300, Math.max(caixa.x1 + 200, caixa.x2 + passo)) }
        if (qual === 3) caixa = { ...caixa, y2: Math.min(1300, Math.max(caixa.y1 + 200, caixa.y2 + passo)) }
        refazer()
      } else if (qual === 4) {
        nome = 'mover'
        const dx = Math.max(100, Math.min(2300 - largura, caixa.x1 + um(-9, 9) * G)) - caixa.x1
        const dy = Math.max(100, Math.min(1300 - altura, caixa.y1 + um(-9, 9) * G)) - caixa.y1
        caixa = { x1: caixa.x1 + dx, y1: caixa.y1 + dy, x2: caixa.x2 + dx, y2: caixa.y2 + dy }
        divisas = divisas.map((w) => ({ ...w, x1: w.x1 + dx, x2: w.x2 + dx, y1: w.y1 + dy, y2: w.y2 + dy }))
        refazer((p) => ({ ...p, x: p.x + dx, y: p.y + dy }))
      } else if (qual === 5 && caixa.x1 + altura <= 2300 && caixa.y1 + largura <= 1300) {
        nome = 'girar'
        const { x1, y1 } = caixa
        divisas = []
        refazer()
        caixa = { x1, y1, x2: x1 + altura, y2: y1 + largura }
        refazer((p) => ({ ...p, x: x1 + altura - (p.y - y1), y: y1 + (p.x - x1), rotation: ((p.rotation ?? 0) + 90) % 360 }))
      } else if (qual === 6 && largura >= 200) {
        nome = 'dividir'
        const x = caixa.x1 + um(1, largura / G - 1) * G
        divisas = [...divisas.slice(-1), parede(`d${i}`, x, caixa.y1, x, caixa.y2)]
        refazer()
      } else if (qual === 7) {
        nome = 'juntar'
        divisas = []
        refazer()
      } else {
        // Abre, confere que ninguém sumiu da lista, e fecha de novo.
        nome = 'abrir e fechar'
        aberta = true
        refazer()
        expect(moradiaDaCena(mapa()).casas.reduce((soma, c) => soma + c.moradores, 0), `semente ${semente}, ${i} aberta`).toBe(5)
        aberta = false
        refazer()
      }
      feitas.set(nome, (feitas.get(nome) ?? 0) + 1)
      const casas = quemDorme()
      const onde = `semente ${semente}, mudança ${i} (${nome})`
      expect(casas.flat(), onde).toHaveLength(5)
      expect(casas.filter((c) => c.some((cama) => cama.startsWith('viz'))), onde).toEqual([['viz#0', 'viz#1']])
      // Quem tem a cama dentro da casa dorme nela.
      const dentro = CAMAS.filter(({ id }) => {
        const cama = mapa().props.find((p) => p.id === id)
        return cama !== undefined && cama.x > caixa.x1 && cama.x < caixa.x2 && cama.y > caixa.y1 && cama.y < caixa.y2
      }).reduce((soma, c) => soma + (c.id === 'beliche' ? 2 : 1), 0)
      expect(new Set(casas.flat().filter((cama) => cama !== '-')).size, onde).toBe(2 + dentro)
    }
    expect(feitas.size, 'todas as mudanças apareceram').toBe(6)
  }
})
