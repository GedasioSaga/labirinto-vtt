/**
 * A CASA ABERTA DA CIDADE (P31) NAS TELAS, do host de verdade até o que cada uma pinta: o assoalho por cima do capim, a volta à
 * casa que não mudou, e o telhado que ela só lembra.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Color, Graphics, Texture } from 'pixi.js'
import { pointInRing } from '../lib/floorContour'
import { decodeExploration, type Exploration } from '../lib/exploration'
import { portasDeFora, salasComTetoDe } from '../lib/telhado/portasDeFora'
import type { PlanoDasTexturas } from '../lib/planoDasTexturas'
import { createHostSession, type HostWorld } from '../net/hostSession'
import { drawDoors } from '../pixi/drawDoors'
import { createTexturasRenderer } from '../pixi/drawTexturas'
import { criarTerrenoDoChao } from '../pixi/terrenoDoChao'
import { cantosNoMundo, casaPorDentro, comACasaAberta } from '../regras/cidade/abrirCasa'
import { mapaDeCapim, mapaDeUmBairro } from '../regras/cidade/cidadeGrande.testkit'
import { N, X, Y } from '../regras/cidade/modelos'
import type { MapData, Prop, RegionPoint } from '../types/map'
import { createRevisitMemory, observeRevisit } from './revisitChanges'
import { salasSoLembradas, tintasDasPortas } from './vista/veuDosTelhados'

const G = 50
const CAPIM = 'grama-calma'

interface Tela {
  readonly map: MapData
  readonly vision: RegionPoint[][]
  readonly explored: Exploration
}

/** As telas inteiras da Ana, uma por passo; sem mensagem, nada mudou e vale a de antes. */
function telasDaAna(passos: readonly MapData[]): Tela[] {
  const mundos = passos.map((map): HostWorld => ({ open: { sceneId: null, name: map.name, map }, background: [] }))
  let n = 0
  const s = createHostSession({ code: 'CD12AB', visionRadius: 400, now: () => n * 10_000, randomId: () => `id-${(n += 1)}` })
  const [welcome] = s.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, mundos[0]).outbound.map((o) => o.msg)
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  const telas: Tela[] = []
  for (const mundo of mundos) {
    const chegou = s.broadcast(mundo).outbound.map((o) => o.msg).find((m) => m.type === 'snapshot')
    const explored = chegou?.type === 'snapshot' ? decodeExploration(chegou.explored) : null
    const tela = chegou?.type === 'snapshot' && explored !== null ? { map: chegou.map, vision: chegou.vision, explored } : telas.at(-1)
    if (tela === undefined) throw new Error('esperava a tela inteira')
    telas.push(tela)
  }
  return telas
}

describe('a casa aberta nas telas', () => {
  let contador = 0
  const id = (): string => `n-${(contador += 1)}`
  const base = mapaDeUmBairro(5, { aperto: 1, tamanho: 0 }, G)
  const bairro: MapData = { ...base, floor: [...mapaDeCapim(64, G).floor, ...base.floor], offFloor: 'free' }
  const [casa] = [...(bairro.cidade?.casas ?? [])].sort((a, b) => Math.hypot(a[X] - 30, a[Y] - 25) - Math.hypot(b[X] - 30, b[Y] - 25))
  const pronta = casaPorDentro({ c: casa, grade: G, grid: G, epoca: 'medieval' }, id)
  const comCasa = comACasaAberta(bairro, casa, pronta, id)
  const sala = pronta.regiao.id
  const meio: RegionPoint = { x: casa[X] * G, y: casa[Y] * G }
  const [p0, , p2, p3] = cantosNoMundo(casa, G)
  /** De dentro para fora: `f` pela frente, `l` pelo lado; 1 é a parede. */
  const lugar = (f: number, l = 0): RegionPoint => ({
    x: meio.x + ((p2.x + p3.x) / 2 - meio.x) * f + ((p0.x + p3.x) / 2 - meio.x) * l,
    y: meio.y + ((p2.y + p3.y) / 2 - meio.y) * f + ((p0.y + p3.y) / 2 - meio.y) * l,
  })
  const comPorta = (map: MapData, open: boolean): MapData => ({ ...map, walls: map.walls.map((w) => (w.regionId === sala && w.door !== null ? { ...w, door: { ...w.door, open, locked: false } } : w)) })
  /** O que a mesa já conhece por dentro: ela entrou. */
  const conhecida = (map: MapData): MapData => ({ ...map, cidade: map.cidade === undefined ? undefined : { ...map.cidade, abertas: map.cidade.abertas?.map((a) => (a.c[N] === casa[N] ? { ...a, mostrada: true } : a)) } })
  const comAna = (map: MapData, { x, y }: RegionPoint): MapData => ({ ...map, tokens: [{ id: 'ana', characterId: null, name: 'ana', x, y, size: 1, image: null }] })
  const LONGE: RegionPoint = { x: 4 * G, y: 4 * G }
  const EM_VOLTA = [lugar(2), lugar(1.5, 1.8), lugar(0, 2), lugar(-1.6, 1.8), lugar(-2), lugar(-1.6, -1.8), lugar(0, -2), lugar(1.5, -1.8), lugar(2)]

  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  /** O material que fica à vista em `p`, o último a passar ali; `null` = nada, e se vê a faixa de baixo. */
  function materialEm(plano: PlanoDasTexturas, p: RegionPoint): string | null {
    return plano.passos.reduce<string | null>((antes, { forma, camada, forca }) => {
      if (forma.tipo !== 'balde' || forca < 1 || !pointInRing(p, forma.forma.contorno)) return antes
      return camada === null ? null : plano.camadas[camada].textura
    }, null)
  }

  /** As duas faixas do chão desta tela, pintadas por quem as pinta, sem canvas: só o plano de cada uma. */
  async function faixasDoChao(map: MapData): Promise<{ terreno: PlanoDasTexturas; texturas: PlanoDasTexturas }> {
    const planos: PlanoDasTexturas[] = []
    const falsos = {
      rasterizar: async (plano: PlanoDasTexturas) => {
        planos.push(plano)
        return plano.camadas.map(() => document.createElement('canvas'))
      },
      ladrilho: async () => new Texture(),
      mascara: () => new Texture(),
    }
    const [terreno, texturas] = [criarTerrenoDoChao(falsos), createTexturasRenderer(falsos)]
    terreno.atualizar({ cena: map.id, mapa: map, floor: map.floor, importadas: undefined })
    await vi.advanceTimersByTimeAsync(1000)
    texturas.atualizar({ cena: map.id, mapa: map, passos: map.texturas, importadas: undefined, regioes: map.regions, desenhos: map.drawings })
    await vi.advanceTimersByTimeAsync(1000)
    terreno.destruir()
    texturas.destruir()
    expect(planos).toHaveLength(2)
    return { terreno: planos[0], texturas: planos[1] }
  }

  it('o assoalho aparece no lugar do capim, para o mestre e para ela, e em volta o capim fica', async () => {
    const [dela] = telasDaAna([comAna(conhecida(comCasa), meio)])
    const chao = pronta.texturas.find((t) => t.tipo === 'balde')
    if (chao?.tipo !== 'balde') throw new Error('a planta veio sem piso')
    for (const [quem, map] of Object.entries({ mestre: comCasa, jogadora: dela.map })) {
      const { terreno, texturas } = await faixasDoChao(map)
      expect(materialEm(terreno, meio), quem).toBeNull()
      expect(materialEm(texturas, meio), quem).toBe(chao.textura)
      expect(materialEm(terreno, { x: 2 * G, y: 2 * G }) ?? CAPIM, quem).toBe(CAPIM)
    }
    // O telhado dos outros: quem ainda não a conhece por dentro não recebe nem o passo que abre o capim.
    const [daRua] = telasDaAna([comAna(comCasa, lugar(2))])
    expect(daRua.map.texturas).toBeUndefined()
  })

  it('conhecer a casa não é mudança; na segunda visita pisca só o que mudou', () => {
    const [fechada, aberta] = [comPorta(comCasa, false), conhecida(comPorta(comCasa, true))]
    const porta = pronta.walls.find((w) => w.door !== null)
    if (porta === undefined) throw new Error('a casa veio sem porta')
    const naPorta = (f: number): RegionPoint => ({ x: (porta.x1 + porta.x2) / 2 + (lugar(1 + f).x - lugar(1).x), y: (porta.y1 + porta.y2) / 2 + (lugar(1 + f).y - lugar(1).y) })
    // Passo a passo pela porta: o teto ainda está por cima do que ela alcança com os olhos da soleira.
    const entrar = [lugar(2), naPorta(0.3), naPorta(-0.3), meio, lugar(-0.6), lugar(0, 0.6), lugar(0, -0.6)]
    const bau: Prop = { id: 'bau', src: '', x: meio.x, y: meio.y, width: 30, height: 30, linkedMapPath: null }
    const comBau: MapData = { ...aberta, props: [...aberta.props, bau] }
    const semMudar = [...entrar, ...[...entrar].reverse(), ...EM_VOLTA, LONGE, ...entrar, LONGE]
    const telas = telasDaAna([...EM_VOLTA.map((p) => comAna(fechada, p)), ...semMudar.map((p) => comAna(aberta, p)), ...entrar.map((p) => comAna(comBau, p))])
    const memoria = createRevisitMemory()
    const piscou = telas.map((tela) => observeRevisit(memoria, tela))
    // Ela viu a casa por dentro: sem isso, não piscar não provaria nada.
    expect(telas[EM_VOLTA.length + 3].map.walls.filter((w) => w.regionId === sala).length).toBeGreaterThan(3)
    expect(piscou.slice(0, -entrar.length).flat()).toEqual([])
    const naVolta = piscou.slice(-entrar.length).flat()
    expect(naVolta).toHaveLength(1)
    expect((naVolta[0].minX + naVolta[0].maxX) / 2).toBeCloseTo(bau.x)
    expect((naVolta[0].minY + naVolta[0].maxY) / 2).toBeCloseTo(bau.y)
  })

  it('o telhado dela, visto da rua, está à vista; de longe, é só lembrança, e a porta por cima escurece com ele', () => {
    const fechada = conhecida(comPorta(comCasa, false))
    const [, daRua, deLonge] = telasDaAna([meio, lugar(2), LONGE].map((p) => comAna(fechada, p)))
    for (const tela of [daRua, deLonge]) expect(tela.map.regions.find((r) => r.id === sala)?.room?.roof).toBe(true)
    expect([...salasSoLembradas(daRua.map, daRua.vision)]).toEqual([])
    expect([...salasSoLembradas(deLonge.map, deLonge.vision)]).toEqual([sala])
    // Fora da cidade nada muda: o telhado de uma Sala comum continua no tom cheio.
    expect([...salasSoLembradas({ ...deLonge.map, casasVistas: undefined, quintalVisto: undefined }, deLonge.vision)]).toEqual([])
    const { walls, regions } = deLonge.map
    const TINTA = 0x73788c
    const tintas = (daSala: number): ReadonlyMap<string, number> => tintasDasPortas(portasDeFora(walls, salasComTetoDe(regions), G), new Set([sala]), () => daSala)
    const cores = (comTintas?: ReadonlyMap<string, number>): number[] => {
      const g = new Graphics()
      drawDoors(g, walls, null, 1, 1, undefined, undefined, undefined, comTintas)
      return g.context.instructions.flatMap((i) => (i.action === 'texture' ? [] : [i.data.style.color]))
    }
    expect(cores().length).toBeGreaterThan(0)
    expect(cores(tintas(TINTA))).toEqual(cores().map((cor) => new Color(cor).multiply(TINTA).toNumber()))
    expect(tintas(0xffffff).size).toBe(0)
  })
})
