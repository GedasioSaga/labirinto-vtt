/**
 * O SEGREDO DA FESTA (30/12/2026): a jogadora vê o palco, a roda e as luzes pela regra de qualquer objeto, e nada que diga que aquilo é uma festa, de
 * que zona é, quem vai nem o que está guardado para a próxima. Todas as situações da névoa juntas: longe, à vista de dia e à noite, atrás da parede,
 * debaixo de zona oculta, de telhado fechado e de sala secreta, na lembrança depois que a festa acaba, e quando ela entra de novo.
 */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { parede, sala } from '../lib/perigoPlanta.fixture'
import type { MapData, Periodo, Prop, Region, TipoMobilia, Token } from '../types/map'
import { ENFEITES_DE_FABRICA } from '../types/populacao'
import { createHostSession, type HostWorld } from './hostSession'

const G = 40
const movel = (id: string, mobilia: TipoMobilia, x: number, y: number, extra: Partial<Prop> = {}): Prop => ({ id, x, y, width: 2 * G, height: 2 * G, src: '', linkedMapPath: null, mobilia, ...extra })
const ana = (x: number, y: number): Token => ({ id: 'ana', characterId: null, name: 'Ana', x, y, size: 1, image: null })

const LONGE = { x: 100, y: 100 }
const PERTO = { x: 1000, y: 850 }
const PECAS = ['p-palco', 'p-tambores', 'p-roda', 'p-varal']
const { palco, roda, bandeirinhas, lanternas, musicos, cor, musica } = ENFEITES_DE_FABRICA
const pedidas = { palco, roda, bandeirinhas, lanternas, musicos }

/** O Largo com a festa: o palco, os tambores, a fogueira e um varal de luzes; e, guardada, a arrumação de uma feira. */
function largo(comFesta: boolean, onde: { x: number; y: number }, muda: Partial<MapData> = {}): MapData {
  const pecas = [movel('p-palco', 'palcoDeBardo', 1000, 700, { width: 3 * G, som: musica }), movel('p-tambores', 'tambores', 1030, 710, { width: G, height: G, emCima: true }), movel('p-roda', 'fogueira', 1000, 960, { width: G, height: G }), movel('p-varal', 'varalDeLanternas', 920, 780, { height: G, luz: { cor }, barraPassagem: false })]
  return {
    ...createEmptyMap('mapa', 'Vila', 40, 40, G),
    externa: true,
    regions: [sala('m', 'Largo', 400, 400, 1500, 1500)],
    tokens: [ana(onde.x, onde.y)],
    gente: [{ id: 'g', sala: 'm', quantidade: 0, zona: 'zona-do-largo' }],
    props: comFesta ? pecas : [],
    ...(comFesta ? { festaNoMapa: [{ sala: 'm', pecas: [{ papel: 'palco' as const, id: 'p-palco' }, { papel: 'tambores' as const, id: 'p-tambores' }, { papel: 'roda' as const, id: 'p-roda' }, { papel: 'lanternas' as const, id: 'p-varal' }], pedidas, cor, musica }] } : {}),
    arrumacoesGuardadas: [{ evento: 'feira', sala: 'm', feira: { sala: 'm', pedidas: 1, ids: ['p-guardada'] }, props: [movel('p-guardada', 'barraca', 1000, 900)] }],
    ...muda,
  }
}

function mesa(noComeco: MapData, periodo: Periodo) {
  let clock = 0
  let n = 0
  const s = createHostSession({ code: 'LARGO1', visionRadius: 300, now: () => clock, randomId: () => `id-${(n += 1)}`, getPeriodo: () => periodo })
  let world: HostWorld = { open: { sceneId: 'cena', name: 'Vila', map: noComeco }, background: [] }
  const entrou = s.handleMessage('c1', { type: 'join', code: 'LARGO1', name: 'Ana' }, world).outbound[0]?.msg
  if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(entrou.playerId, 'ana')
  const recebe = (cliente: string) => {
    clock += 300
    const msg = s.broadcast(world).outbound.find((o) => o.clientId === cliente)?.msg
    if (msg !== undefined && msg.type !== 'snapshot') throw new Error('esperava snapshot')
    return msg ?? null
  }
  return {
    recebe: () => recebe('c1'),
    passo: (map: MapData) => {
      world = { ...world, open: { ...world.open, map } }
      return recebe('c1')
    },
    voltar: () => {
      clock += 300
      const outra = s.handleMessage('c2', { type: 'join', code: 'LARGO1', name: 'Ana', resume: entrou.resumeToken }, world).outbound.map((o) => o.msg)
      return { outra, tela: recebe('c2') }
    },
  }
}

const daFesta = (tela: { map: { props: readonly { id: string }[] } } | null): string[] => (tela?.map.props ?? []).map((p) => p.id).filter((id) => PECAS.includes(id)).sort()
/** Nada disto pode estar em recado nenhum dela. */
const SEGREDOS = ['festa', 'feira', 'zona-do-largo', 'guardad', 'pedidas', 'enfeite', 'musicos', 'papel', 'populacao', 'moradia', '"gente"']
const vazou = (recados: readonly unknown[]): string[] => SEGREDOS.filter((s) => JSON.stringify(recados).toLowerCase().includes(s))

it('ela vê a festa como vê qualquer objeto, e nenhuma mensagem diz que é festa, de quem é nem o que está guardado', () => {
  const recados: unknown[] = []
  const vista = (map: MapData, periodo: Periodo = 'dia') => {
    const tela = mesa(map, periodo).recebe()
    recados.push(tela)
    return tela
  }
  // Longe, a tela é a mesma de uma praça vazia: nem contagem, nem som, nem luz, de dia e à noite.
  for (const periodo of ['dia', 'noite'] as const) expect(vista(largo(true, LONGE), periodo)).toEqual(vista(largo(false, LONGE), periodo))
  // À vista: as quatro peças, com a cor da luz e a música, sem o nome dela.
  for (const periodo of ['dia', 'noite'] as const) {
    const tela = vista(largo(true, PERTO), periodo)
    expect(daFesta(tela)).toEqual([...PECAS].sort())
    expect(tela?.map.props.find((p) => p.id === 'p-varal')?.luz?.cor).toBe(cor)
    expect(tela?.map.props.find((p) => p.id === 'p-palco')?.som).toEqual(musica)
  }
  // Escondida pelo mestre: a mesma tela da praça vazia com a mesma cobertura por cima.
  const caixa = [{ x: 840, y: 600 }, { x: 1160, y: 600 }, { x: 1160, y: 1040 }, { x: 840, y: 1040 }]
  const lugar = (extra: Partial<Region>): Region => ({ ...sala('galpao', 'Galpão', 840, 600, 1160, 1040), ...extra })
  const doLado = { x: 1260, y: 850 }
  const comTeto = sala('galpao', 'Galpão', 840, 600, 1160, 1040)
  const escondida: Readonly<Record<string, Partial<MapData>>> = {
    'atrás da parede': { walls: [parede('w', 1200, 400, 1200, 1500)] },
    'zona oculta': { concealZones: [{ id: 'z', name: 'Coberta', revealed: false, points: caixa }] },
    'telhado fechado': { regions: [sala('m', 'Largo', 400, 400, 1500, 1500), lugar(comTeto.room === undefined ? {} : { room: { ...comTeto.room, roof: true } })] },
    'sala secreta': { regions: [sala('m', 'Largo', 400, 400, 1500, 1500), lugar({ secret: true })] },
  }
  for (const [caso, muda] of Object.entries(escondida)) {
    for (const periodo of ['dia', 'noite'] as const) expect(vista(largo(true, doLado, muda), periodo), `${caso}, ${periodo}`).toEqual(vista(largo(false, doLado, muda), periodo))
  }

  // Viu, foi embora e a festa acabou: ela segue lembrando, e nada chega para contar que acabou. Entrar de novo não muda isso; voltar ao Largo, sim.
  const t = mesa(largo(true, PERTO), 'noite')
  recados.push(t.recebe())
  const deLonge = t.passo(largo(true, LONGE))
  recados.push(deLonge)
  const lembra = daFesta(deLonge)
  const acabou = t.passo(largo(false, LONGE))
  recados.push(acabou)
  expect(acabou === null ? lembra : daFesta(acabou)).toEqual(lembra)
  const { outra, tela } = t.voltar()
  recados.push(outra, tela)
  expect(tela === null ? lembra : daFesta(tela)).toEqual(lembra)
  expect(vazou(recados)).toEqual([])
})
