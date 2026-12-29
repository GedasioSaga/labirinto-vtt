/**
 * O TREM VISTO DO ALTO (29/12/2026): quem está na passarela vê passar o trem dos trilhos de baixo. O que ela não veria de lá não deixa sinal
 * nenhum: a mesa com esse trem e a mesa sem ele mandam as mesmas mensagens.
 */
import { describe, expect, it } from 'vitest'
import { ficha, G } from '../lib/__fixtures__/tremNoTunel'
import { createEmptyMap } from '../lib/mapFactory'
import { posicionar } from '../regras/ferrovia/composicao'
import { comAParteAVista, quemEstaEmCima } from '../regras/ferrovia/naCena'
import { percursoDoTrem } from '../regras/ferrovia/percurso'
import type { FloorPiece, MapData, Region, Token, Trilho } from '../types/map'
import type { Trem } from '../types/mapa/trens'
import { createHostSession, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'

const CODIGO = 'ALTO12'
const linha = (extra: Partial<Trilho> = {}): Trilho => ({ id: 'linha', nome: 'Rota do cobre', tipo: 'carga', bitola: 1.4, pontos: Array.from({ length: 64 }, (_, i) => ({ x: (i + 1) * G, y: 6 * G })), ...extra })
const TREM: Trem = { id: 'trem', nome: 'Expresso', trilho: 'linha', pos: 0, sentido: 1, velocidade: 6, vagoes: [{ id: 'v_loco', tipo: 'diesel' }, { id: 'v_fechado', tipo: 'fechado' }] }
/** O chão do piso de cima, de `y` a `ate`, de ponta a ponta. */
const passarela = (y: number, ate: number): FloorPiece => ({ id: 'passarela', shape: { kind: 'rect', cx: 35 * G, cy: ((y + ate) / 2) * G, w: 70 * G, h: (ate - y) * G }, op: 'add', modifiers: {}, piso: 1 })
const naLinha = [[2, 3], [60, 3], [60, 7.9], [2, 7.9]].map(([x, y]) => ({ x: x * G, y: y * G }))
const casa: Region = { id: 'casa', points: naLinha, tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Galpão', roof: true } }

interface Caso {
  trilho?: Trilho
  extra?: Partial<MapData>
  trem?: Trem
  /** Onde ela está na passarela, em casas. */
  x?: number
  passos?: readonly number[]
}

/** O que a Ana recebe, lá em cima, com o trem (ou sem ele) a cada passo; no fim, `depois`. */
function fio({ trilho = linha(), extra = {}, trem = TREM, x = 14, passos = [12, 14, 16, 18] }: Caso, comTrem: boolean, depois?: (ana: Token) => Token): HostMessage[] {
  let n = 0
  let agora = 0
  const s = createHostSession({ code: CODIGO, visionRadius: 8 * G, now: () => agora, randomId: () => `id-${(n += 1)}`, sorteDaGente: () => 0.5, patchMinSnapshotLength: 0 })
  const mundo = (em: number, ana: Token): HostWorld => {
    const map: MapData = { ...createEmptyMap('m', 'Mapa', 70, 20, G), floor: [passarela(8, 10)], trilhos: [trilho], tokens: [ana, ficha('bia', 14 * G, 6 * G)], ...extra }
    const percurso = percursoDoTrem([trilho], trilho.id, G)
    if (percurso === null) throw new Error('sem percurso')
    if (!comTrem) return { open: { sceneId: 'c1', name: 'Mapa', map }, background: [] }
    const parado = { trem, piso: 0, andando: true, quando: em * 1000, carros: comAParteAVista(percurso, posicionar(percurso, trem.vagoes, em * G, 1, G)) }
    return { open: { sceneId: 'c1', name: 'Mapa', map: { ...map, trens: [{ ...trem, pos: em }] }, trens: [{ ...parado, bordo: quemEstaEmCima(map.tokens, parado, G), portas: 0 }] }, background: [] }
  }
  const emCima = ficha('ana', x * G, 9 * G, { piso: 1, playerCharacter: true })
  const entrada = s.handleMessage('c1', { type: 'join', code: CODIGO, name: 'Ana' }, mundo(passos[0], emCima))
  const welcome = entrada.outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  const saiu = [...entrada.outbound, ...s.broadcast(mundo(passos[0], emCima)).outbound]
  for (const em of passos) {
    agora += 200
    saiu.push(...s.tremAndou(mundo(em, emCima)).outbound, ...s.tremApitou(mundo(em, emCima), 'c1', trem.id, false).outbound)
  }
  const ultimo = passos[passos.length - 1]
  saiu.push(...s.broadcast(mundo(ultimo, depois === undefined ? emCima : depois(emCima))).outbound)
  return saiu.filter((o) => o.clientId === 'c1').map((o) => o.msg)
}

const deBaixo = (mensagens: readonly HostMessage[]) => mensagens.flatMap((m) => (m.type === 'trem.abaixo' ? [m] : []))

describe('o trem visto do alto', () => {
  it('de cima ela vê os vagões que passam embaixo, sem som e sem poder subir; o que não se vê de lá não deixa sinal', () => {
    const daqui = fio({}, true, (ana) => ({ ...ana, piso: 0 }))
    const vistos = deBaixo(daqui)
    expect(vistos.length).toBeGreaterThan(3)
    expect(Math.max(...vistos.map((m) => m.v.length))).toBe(2)
    expect(vistos.flatMap((m) => m.novos ?? []).every((cara) => cara[4][2] === 0 && cara[4][3] === 0)).toBe(true)
    expect(vistos.some((m) => m.gente?.some(([id]) => id === 'bia'))).toBe(true)
    expect(JSON.stringify(vistos)).not.toMatch(/tunel|Expresso|v_loco|Rota/)
    expect(daqui.some((m) => m.type === 'trem.apito')).toBe(false)
    // Descendo, o trem é o do chão dela, e o de baixo se apaga.
    expect(vistos.at(-1)?.v).toEqual([])
    expect(daqui.flatMap((m) => (m.type === 'trem.vista' ? [m.v.length] : []))).toEqual([2])

    const escondidos: Record<string, Caso> = {
      'o trem oculto': { trem: { ...TREM, secret: true } },
      'dentro do túnel': { trilho: linha({ trechos: [{ jeito: 'tunel', de: 21, ate: 45 }] }), x: 34, passos: [42, 43, 44] },
      'na linha oculta': { trilho: linha({ secret: true }) },
      'com o terreno escondido deles': { extra: { ocultasDoJogador: ['terreno'] } },
      'na zona oculta': { extra: { concealZones: [{ id: 'z', name: 'Depósito', points: naLinha, revealed: false }] } },
      'debaixo de telhado fechado': { extra: { regions: [casa] } },
      'debaixo do chão dela': { extra: { floor: [passarela(2, 10)] } },
    }
    for (const [caso, com] of Object.entries(escondidos)) expect(fio(com, true), caso).toEqual(fio(com, false))
  })
})
