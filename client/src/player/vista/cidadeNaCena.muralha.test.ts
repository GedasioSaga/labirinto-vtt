/**
 * A MURALHA NA TELA DA JOGADORA (P32): o recorte de verdade entra na cena. O pintor recebe cada peça inteira, o portão fica por
 * cima da passarela já na primeira tela, e a porta dele se mexe e soa como as outras, só com a jogadora olhando. No fim, o véu dos
 * monumentos que ela só lembra (P57).
 */
import { Container, Graphics, Ticker } from 'pixi.js'
import { expect, it, vi } from 'vitest'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { createEmptyMap } from '../../lib/mapFactory'
import { cidadeDoMapa } from '../../pixi/cidade/cenaDaCidade'
import type { EventoDeSomDaPorta } from '../../portas/somDePorta'
import { caminho } from '../../regras/cidade/cidadeGrande.testkit'
import { emNumeros } from '../../regras/cidade/imperio/corpos'
import { MURALHA_PADRAO } from '../../regras/cidade/muralha'
import { cenaDoMapa, comACidade, contaDoGesto } from '../../regras/cidade/noMapa'
import type { DoorState, MapData, RegionPoint } from '../../types/map'
import type { CasaVista } from '../../types/mapa/cidade'
import { montarCidadeNaCena } from './cidadeNaCena'

// Quem pinta fica de fora: aqui só se olha a cena.
vi.mock('../../texturas/cidade/azulejosNoWorker', () => ({ abrirMaosDaCidade: () => ({ trocarCena: () => undefined, repartir: () => [], destruir: () => undefined }) }))

const G = 50
const vazio: MapData = { ...createEmptyMap('m', 'Mapa', 40, 20, G), offFloor: 'free', floor: [caminho('rua', [[2, 9], [38, 9]], 2, G)] }
const murada = comACidade(vazio, contaDoGesto(cenaDoMapa(vazio), { tipo: 'puxarMuralha', traco: [[14, 1], [14, 17.5]], medidas: MURALHA_PADRAO }))

/** O que a jogadora recebe com a porta do portão assim. */
function recorte(door: Partial<DoorState>): MapData {
  const map: MapData = {
    ...murada,
    walls: murada.walls.map((w) => (w.door === null ? w : { ...w, door: { ...w.door, animacao: 'deslizar', ...door } })),
    tokens: [{ id: 'ana', characterId: null, name: 'ana', x: 10 * G, y: 9 * G, size: 1, image: null }],
  }
  return filterMapForPlayer(map, 'p1', { p1: ['ana'] }, 400).map
}

const tintas = (no: Graphics): number[] => no.context.instructions.flatMap((i) => (i.action === 'fill' || i.action === 'stroke' ? [i.data.style.color] : []))

it('a peça chega inteira ao pintor, o portão fica entre a passarela e o véu, e a porta anima, soa e muda de cara como as outras', () => {
  const fechado = recorte({ open: false })
  const muro = cidadeDoMapa(fechado)?.muro ?? []
  expect(muro.length).toBeGreaterThan(4)
  expect(muro.filter((p) => p.length !== 6)).toEqual([])

  const sons: EventoDeSomDaPorta['tipo'][] = []
  const ticker = new Ticker()
  let agora = 1000
  const { cidade, cidadeTelhados } = montarCidadeNaCena(document.createElement('div'), { conhecido: new Graphics(), terreno: new Container(), terrenoDeBaixo: new Container() }, () => undefined, {
    ticker,
    reducedMotion: () => false,
    now: () => agora,
    som: (evento) => sons.push(evento.tipo),
  })
  const tudoAVista: RegionPoint[][] = [[{ x: 0, y: 0 }, { x: 40 * G, y: 0 }, { x: 40 * G, y: 20 * G }, { x: 0, y: 20 * G }]]
  const mostrar = (door: Partial<DoorState>, visao = tudoAVista): void => cidade.atualizar(recorte(door), true, { visao, porAtravessar: [] })
  const nomes = (): string[] => cidadeTelhados.children.map((no) => no.label).filter((nome) => ['portoesDaMuralha', 'portasEmMovimento', 'veuDosTelhados'].includes(nome))
  const portoes = (): Graphics => {
    const no = cidadeTelhados.children.find((filho) => filho.label === 'portoesDaMuralha')
    if (!(no instanceof Graphics)) throw new Error('sem a camada dos portões')
    return no
  }

  // A primeira tela já vem com portão.
  mostrar({ open: false })
  expect(cidadeTelhados.children[0]?.label).not.toBe('portoesDaMuralha')
  expect(nomes()).toEqual(['portoesDaMuralha', 'veuDosTelhados'])
  const grade = tintas(portoes())
  expect(grade.length).toBeGreaterThan(3)

  mostrar({ open: true })
  expect([sons, nomes()]).toEqual([['abrir'], ['portoesDaMuralha', 'portasEmMovimento', 'veuDosTelhados']])
  agora += 5000
  ticker.update(agora)
  expect([nomes(), tintas(portoes())]).toEqual([['portoesDaMuralha', 'veuDosTelhados'], []])
  // Mexido fora da vista dela: a cara muda quando ela volta a olhar, sem barulho.
  mostrar({ open: true }, [])
  mostrar({ open: false })
  expect(sons).toEqual(['abrir'])
  agora += 5000
  ticker.update(agora)

  // As escolhas do cartão da porta: a folha de tábua, a cor e a fechadura.
  const cara = (door: Partial<DoorState>): number[] => {
    mostrar({ open: false, animacao: undefined, ...door })
    return tintas(portoes())
  }
  expect(cara({})).toEqual(grade)
  expect(cara({ kind: 'double' })).not.toEqual(grade)
  expect(cara({ cor: '#12ab34' })).toContain(0x12ab34)
  expect(cara({ kind: 'double', cor: '#12ab34' })).toContain(0x12ab34)
  expect(cara({ locked: true, fechadura: { tipo: 'senha', dificuldade: 'normal' } }).length).toBeGreaterThan(grade.length)

  // O palácio em cima da plataforma dele, uma coluna na beira do palácio e uma torre longe.
  const parte = (x: number, y: number, w: number, d: number): CasaVista => ({ id: `o${x}_${y}`, c: [x, y, 0, 0, 0, 0], o: [emNumeros({ f: 0, x, y, giro: 0, w, d, z0: 0, z1: 4, topo: 'telha', tom: [120, 80, 60] })] })
  const lembrados = [parte(20, 10, 16, 12), parte(20.5, 10, 8, 6), parte(24, 10.2, 2, 2), parte(36, 4, 6, 6)]
  /** Quantas vezes o véu cobre o meio da plataforma, do palácio, da coluna e da torre, e dois pontos sem nada. */
  const veus = (nome: string, visao: RegionPoint[][], ana: readonly [number, number]): number[] => {
    const map: MapData = { ...vazio, id: nome, casasVistas: lembrados, tokens: [{ id: 'ana', characterId: null, name: 'ana', x: ana[0] * G, y: ana[1] * G, size: 1, image: null }] }
    cidade.atualizar(map, true, { visao, porAtravessar: [] })
    cidade.escurecer(map, visao, 0.5)
    const pedacos = (cidadeTelhados.getChildByLabel('veuDasObras', true)?.children ?? []).flatMap((no) => (no instanceof Graphics && no.visible ? no.context.instructions : [])).flatMap((i) => (i.action === 'fill' ? i.data.path.shapePath.shapePrimitives : []))
    return [[13, 5], [18, 11], [24.3, 10.4], [38.5, 1.5], [30, 10], [36, 8]].map(([x, y]) => pedacos.filter(({ shape }) => shape.contains(x, y)).length)
  }
  expect(veus('longe', [], [2, 2])).toEqual([1, 1, 1, 1, 0, 0])
  expect(veus('à vista', tudoAVista, [2, 2])).toEqual([0, 0, 0, 0, 0, 0])
  // Lá dentro o telhado está aberto: o véu taparia o chão em que ela pisa.
  expect(veus('dentro', [], [19, 10])).toEqual([0, 0, 0, 1, 0, 0])
  cidadeTelhados.destroy({ children: true })
})
