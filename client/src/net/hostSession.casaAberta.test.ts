/**
 * A CASA ABERTA NO FIO (P31): o mestre abriu e encheu 40 casas do bairro; a jogadora passa pela rua, e bate nas portas. Ela
 * recebe o que receberia da mesa em que ninguém abriu casa nenhuma, até a porta abrir.
 */
import { describe, expect, it } from 'vitest'
import { casaPorDentro, cantosNoMundo, comACasaAberta } from '../regras/cidade/abrirCasa'
import { mapaDeUmBairro } from '../regras/cidade/cidadeGrande.testkit'
import { N, X, Y } from '../regras/cidade/modelos'
import type { MapData } from '../types/map'
import type { CasaLeve } from '../types/mapa/cidade'
import { createHostSession, type HostSession } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const RAIO = 400
type Lugar = readonly [x: number, y: number]

const ficha = (id: string, x: number, y: number): MapData['tokens'][number] => ({ id, characterId: null, name: id, x, y, size: 1, image: null })
const comAna = (map: MapData, [x, y]: Lugar): MapData => ({ ...map, tokens: [...map.tokens, ficha('ana', x * G, y * G)] })

/** Tudo o que a Ana recebe por estes mapas, um por passo; em alguns ela tenta entrar na casa ao lado. */
function fioDaAna(mapas: readonly MapData[], bater: (passo: number) => { x: number; y: number } | null = () => null): HostMessage[] {
  let n = 0
  const s: HostSession = createHostSession({ code: 'CD12AB', visionRadius: RAIO, now: () => 0, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0 })
  const entrou = s.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, mapas[0]).outbound.map((o) => o.msg)
  const [welcome] = entrou
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  s.handleMessage('ana', { type: 'view.patches' }, mapas[0])
  return [...entrou, ...mapas.flatMap((m, passo) => {
    const alvo = bater(passo)
    const resposta = alvo === null ? [] : s.handleMessage('ana', { type: 'token.move', reqId: `passo-${passo}`, tokenId: 'ana', ...alvo }, m).outbound
    return [...resposta, ...s.broadcast(m).outbound].map((o) => o.msg)
  })]
}

let contador = 0
const id = (): string => `nova-${(contador += 1)}`

/** A casa aberta e cheia: móveis da planta e, à mão, luz, pino, papel, desenho, mancha no chão e um NPC. */
function abrirECheia(map: MapData, c: CasaLeve): MapData {
  const aberta = comACasaAberta(map, c, casaPorDentro({ c, grade: G, grid: map.grid, epoca: 'medieval' }, id), id)
  const x = c[X] * G
  const y = c[Y] * G
  return {
    ...aberta,
    lights: [...aberta.lights, { id: id(), x, y, radius: 300, color: '#ffcc66', intensity: 1 }],
    pins: [...aberta.pins, { id: id(), x: x + 10, y, kind: 'exclamacao', description: 'O cofre do dono' }],
    documentos: [...(aberta.documentos ?? []), { id: id(), docId: 'carta', lugar: { tipo: 'ponto', x, y }, depois: 'fica' }],
    drawings: [...aberta.drawings, { id: id(), kind: 'text', x, y, text: 'esconderijo', color: '#000000', fontSize: 12 }],
    pocas: [...(aberta.pocas ?? []), { id: id(), x, y: y + 10, raio: 10, liquido: 'agua' }],
    tokens: [...aberta.tokens, ficha(`npc-${id()}`, x, y)],
  }
}

describe('a casa que só o mestre abriu', () => {
  const bairro: MapData = { ...mapaDeUmBairro(5, { aperto: 1, tamanho: 0 }, G), offFloor: 'free' }
  const casas = bairro.cidade?.casas ?? []
  const rota = Array.from({ length: 60 }, (_, i): Lugar => [4 + i * 0.25, 30 + Math.sin(i / 5)])
  const perto = [...casas].sort((a, b) => Math.hypot(a[X] - 10, a[Y] - 30) - Math.hypot(b[X] - 10, b[Y] - 30)).slice(0, 40)
  const comCasas = perto.reduce(abrirECheia, bairro)

  it('40 casas abertas e cheias: as mensagens de quem anda pela rua e bate nas portas são as da mesa só de telhados', () => {
    expect(comCasas.cidade?.abertas?.length).toBe(40)
    expect(comCasas.props.length).toBeGreaterThan(bairro.props.length + 100)
    const bate = (passo: number): { x: number; y: number } | null => (passo % 5 === 0 ? { x: perto[passo % 40][X] * G, y: perto[passo % 40][Y] * G } : null)
    // O NPC fica: ficha nunca some. Na mesa só de telhados ele está no mesmo lugar, embaixo do telhado.
    const soTelhados: MapData = { ...bairro, tokens: comCasas.tokens }
    const fio = fioDaAna(rota.map((lugar) => comAna(comCasas, lugar)), bate)
    expect(fio.length).toBeGreaterThan(60)
    expect(fio).toEqual(fioDaAna(rota.map((lugar) => comAna(soTelhados, lugar)), bate))
    expect(JSON.stringify(fio)).not.toMatch(/"(cidade|abertas|sala|mostrada|telhado|room|regionId|planta)":|nova-/)
  })

  it('a porta aberta mostra a casa como sala, e fechá-la depois não a devolve a telhado', () => {
    const [c] = perto
    const aberta = comCasas.cidade?.abertas?.find((a) => a.c[N] === c[N])
    if (aberta === undefined) throw new Error('sem a casa')
    const porta = comCasas.walls.find((w) => w.regionId === aberta.sala && w.door !== null)
    if (porta?.door == null) throw new Error('sem a porta')
    const com = (open: boolean, mostrada: boolean): MapData => ({
      ...comCasas,
      cidade: comCasas.cidade === undefined ? undefined : { ...comCasas.cidade, abertas: comCasas.cidade.abertas?.map((a) => (a === aberta && mostrada ? { ...a, mostrada: true } : a)) },
      walls: comCasas.walls.map((w) => (w === porta && w.door !== null ? { ...w, door: { ...w.door, open, locked: false } } : w)),
    })
    const [, , frenteDireita, frenteEsquerda] = cantosNoMundo(c, G)
    const naRua = (vezes: number): Lugar => {
      const meio = { x: (frenteDireita.x + frenteEsquerda.x) / 2, y: (frenteDireita.y + frenteEsquerda.y) / 2 }
      return [(meio.x + (meio.x - c[X] * G) * vezes) / G, (meio.y + (meio.y - c[Y] * G) * vezes) / G]
    }
    const regioes = (map: MapData): string[] => {
      const telas = fioDaAna([comAna(map, naRua(0.4)), comAna(map, naRua(0.5))]).flatMap((m) => (m.type === 'snapshot' ? [m.map] : []))
      return telas[telas.length - 1].regions.map((r) => r.id)
    }
    expect(regioes(com(false, false))).toEqual([])
    expect(regioes(com(true, false))).toEqual([aberta.sala])
    expect(regioes(com(false, true))).toEqual([aberta.sala])
  })
})
