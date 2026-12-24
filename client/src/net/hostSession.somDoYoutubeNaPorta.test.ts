/**
 * SOM DO YOUTUBE NA PORTA (23/12/2026): duas salas com vídeo, lado a lado, a porta aberta em x = 10 casas. Quem entra na
 * Taverna ouve a Taverna na hora, mesmo com a Forja mais alta; um passo para cá e outro para lá em cima da porta não
 * troca de novo; quem volta de verdade à Forja ouve a Forja. E o painel do mestre diz sempre o que o host mandou.
 */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { videoDaFonte } from '../lib/sons/youtube/refDoYoutube'
import { outroVideoTomaAVez } from '../regras/somPelaPorta'
import type { MapData, Region, Wall } from '../types/map'
import { createHostSession, type HostWorld } from './hostSession'

const CODE = 'YT34CD'
const G = 50
const FORJA = 'forjaaaaaaa'
const TAVERNA = 'tavernaaaaa'

const sala = (id: string, x1: number, x2: number, video: string, volume: number): Region => ({
  id,
  points: [{ x: x1, y: 0 }, { x: x2, y: 0 }, { x: x2, y: 500 }, { x: x1, y: 500 }],
  tag: 'sala',
  fillColor: '#333333',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: id },
  som: { fonte: `youtube:${video}`, volume, alcance: 40 },
})
const parede = (id: string, y1: number, y2: number, door: Wall['door'] = null): Wall => ({ id, x1: 500, y1, x2: 500, y2, blocksLight: true, blocksMove: true, door })
const anaEm = (casas: number): MapData => ({
  ...createEmptyMap('m-porta', 'Porta', 40, 10, G),
  floor: [{ id: 'chao', shape: { kind: 'rect', cx: 1000, cy: 250, w: 2000, h: 500 }, op: 'add', modifiers: {} }],
  regions: [sala('forja', 0, 500, FORJA, 0.8), sala('taverna', 500, 2000, TAVERNA, 0.5)],
  walls: [parede('w1', 0, 200), parede('porta', 200, 300, { open: true, locked: false, kind: 'normal' }), parede('w2', 300, 500)],
  tokens: [{ id: 'tok-ana', characterId: null, name: 'Ana', x: casas * G, y: 4.5 * G, size: 1, image: null }],
})

it('entrou na sala, ouve a dela; oito passos em cima da porta são uma troca só; o painel do mestre diz o mesmo que o host', () => {
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: 1400, now: () => 0, randomId: () => `id-${(n += 1)}` })
  const mundo = (casas: number): HostWorld => ({ open: { sceneId: 's-porta', name: 'Porta', map: anaEm(casas) }, background: [] })
  const welcome = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, mundo(5)).outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'tok-ana')

  let toca: string | null = null
  /** O que o painel diz em cada passo, conferido no fim. */
  const paineis: { casas: number; toca: string | null; daVez: Record<string, string> }[] = []
  const ouvindo = (casas: number): string | null => {
    const { outbound, videoPorFicha } = s.somPelaPorta(mundo(casas))
    for (const { msg } of outbound) {
      if (msg.type !== 'somPelaPorta') continue
      const videos = msg.lista.map((item) => videoDaFonte(item.som.fonte)).filter((video) => video !== null)
      expect(videos.length, 'um vídeo de cada vez').toBeLessThanOrEqual(1)
      toca = videos[0] ?? null
    }
    paineis.push({ casas, toca, daVez: videoPorFicha })
    return toca
  }

  expect([5, 9.5].map(ouvindo)).toEqual([FORJA, FORJA])
  expect([10.5, 9.5, 10.5, 9.5, 10.5, 9.5, 10.5, 9.5].map(ouvindo), 'os oito passos na porta').toEqual(Array(8).fill(TAVERNA))
  expect([8.5, 9.5].map(ouvindo), 'voltou de verdade à Forja').toEqual([FORJA, FORJA])
  expect([12, 25].map(ouvindo), 'fundo na Taverna, com a Forja ainda no alcance').toEqual([TAVERNA, TAVERNA])

  for (const passo of paineis) {
    const mapa = anaEm(passo.casas)
    const [ana] = mapa.tokens
    if (ana === undefined) throw new Error('sem a ficha da Ana')
    const ouve = mapa.regions.filter((r) => !outroVideoTomaAVez(mapa, r, ana, { conhece: false }, passo.daVez['tok-ana']))
    expect(ouve.map((r) => videoDaFonte(r.som?.fonte)), `o painel com a Ana em ${passo.casas}`).toEqual([passo.toca])
  }
})
