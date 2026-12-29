/**
 * A CASA ABERTA NO FIO (P31): o mestre abriu e encheu 40 casas do bairro; a jogadora passa pela rua, e bate nas portas. Ela
 * recebe o que receberia da mesa em que ninguém abriu casa nenhuma, até a porta abrir.
 */
import { describe, expect, it } from 'vitest'
import { casaPorDentro, cantosNoMundo, comACasaAberta } from '../regras/cidade/abrirCasa'
import { comBairro, mapaDeUmBairro } from '../regras/cidade/cidadeGrande.testkit'
import { N, X, Y } from '../regras/cidade/modelos'
import { casasDoMapa } from '../regras/cidade/paredes'
import type { MapData } from '../types/map'
import type { CasaLeve } from '../types/mapa/cidade'
import { createHostSession, type HostSession } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const RAIO = 400
type Lugar = readonly [x: number, y: number]

const ficha = (id: string, x: number, y: number): MapData['tokens'][number] => ({ id, characterId: null, name: id, x, y, size: 1, image: null })
const comAna = (map: MapData, [x, y]: Lugar): MapData => ({ ...map, tokens: [...map.tokens, ficha('ana', x * G, y * G)] })

interface Batida {
  readonly alvo: { readonly x: number; readonly y: number }
  readonly casa: string
}

/** Tudo o que a Ana recebe por estes mapas, um por passo; em alguns ela tenta entrar na casa ao lado e bate na porta. */
function fioDaAna(mapas: readonly MapData[], bater: (passo: number) => Batida | null = () => null, avisos: number[] = []): HostMessage[] {
  let n = 0
  let agora = 0
  const s: HostSession = createHostSession({ code: 'CD12AB', visionRadius: RAIO, now: () => agora, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0 })
  const entrou = s.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, mapas[0]).outbound.map((o) => o.msg)
  const [welcome] = entrou
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  s.handleMessage('ana', { type: 'view.patches' }, mapas[0])
  return [...entrou, ...mapas.flatMap((m, passo) => {
    agora = passo * 10_000
    const batida = bater(passo)
    const resposta = batida === null ? [] : s.handleMessage('ana', { type: 'token.move', reqId: `passo-${passo}`, tokenId: 'ana', ...batida.alvo }, m).outbound
    const naPorta = batida === null ? undefined : s.handleMessage('ana', { type: 'casa.bater', casa: batida.casa }, m)
    if (naPorta?.batidaNaCasa !== undefined) avisos.push(naPorta.batidaNaCasa.casa)
    return [...resposta, ...(naPorta?.outbound ?? []), ...s.broadcast(m).outbound].map((o) => o.msg)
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
    tokens: [...aberta.tokens, ficha(`npc-${(contador += 1)}`, x, y)],
  }
}

describe('a casa que só o mestre abriu', () => {
  const pequenas = { aperto: 1, tamanho: 0 }
  const bairro: MapData = comBairro({ ...mapaDeUmBairro(5, pequenas, G), width: 130, offFloor: 'free' }, [[70, 9], [120, 10], [121, 50], [69, 51]], 6, pequenas)
  const casas = bairro.cidade?.casas ?? []
  const rota = Array.from({ length: 60 }, (_, i): Lugar => [4 + i * 0.25, 30 + Math.sin(i / 5)])
  const perto = [...casas].sort((a, b) => Math.hypot(a[X] - 10, a[Y] - 30) - Math.hypot(b[X] - 10, b[Y] - 30)).slice(0, 40)
  const comCasas = perto.reduce(abrirECheia, bairro)

  it('40 casas abertas e cheias: as mensagens de quem anda pela rua e bate nas portas são as da mesa só de telhados', () => {
    expect(comCasas.cidade?.abertas?.length).toBe(40)
    expect(comCasas.props.length).toBeGreaterThan(bairro.props.length + 100)
    // A casa mais perto de onde ela está; de cinco em cinco passos, uma do outro lado do bairro, que não se ouve.
    const lugares = casasDoMapa(bairro)?.casas ?? []
    const bate = (passo: number): Batida => {
      const [x, y] = rota[passo % 5 === 0 ? (passo + 30) % rota.length : passo]
      const c = [...perto].sort((a, b) => Math.hypot(a[X] - x, a[Y] - y) - Math.hypot(b[X] - x, b[Y] - y))[0]
      const casa = lugares.find(({ cantos }) => Math.hypot((cantos[0][0] + cantos[2][0]) / 2 - c[X] * G, (cantos[0][1] + cantos[2][1]) / 2 - c[Y] * G) < 1)
      return { alvo: { x: c[X] * G, y: c[Y] * G }, casa: casa?.lugar ?? '' }
    }
    // O NPC fica: ficha nunca some. Na mesa só de telhados ele está no mesmo lugar, embaixo do telhado.
    const soTelhados: MapData = { ...bairro, tokens: comCasas.tokens }
    const avisos: number[] = []
    const fio = fioDaAna(rota.map((lugar) => comAna(comCasas, lugar)), bate, avisos)
    expect(fio.length).toBeGreaterThan(60)
    expect(fio).toEqual(fioDaAna(rota.map((lugar) => comAna(soTelhados, lugar)), bate))
    // O mestre ouviu alguma: sem isso, calar não provaria nada.
    expect(avisos.length).toBeGreaterThan(0)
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
