/**
 * A VISTA DO JOGADOR, o vazamento: a Bia, no N08 da torre, nunca recebe o andar secreto (N07) que não achou, nem o
 * nome dele, nem o do prédio, nem quem está no andar de baixo pela abertura na "Imagem parada". Ver de cima não
 * conta como visitar: o retrato continua sem o N07 depois que ela olhou para baixo.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { AberturaParaBaixo, MapData, Region, SceneFloor, Token } from '../types/map'
import { createHostSession, type HostResult, type HostScene, type HostWorld } from './hostSession'
import type { PedidoDoRetrato } from './vistaDoPredioNoHost'

const CODE = 'VIS001'
const TORRE = 'Torre do Pico'
const ficha = (id: string, name: string, x: number, y: number): Token => ({ id, characterId: null, name, x, y, size: 1, image: null })
const ADEGA: Region = { id: 'r-adega', tag: 'sala', fillColor: '#553322', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Adega Secreta' }, points: [{ x: 250, y: 50 }, { x: 600, y: 50 }, { x: 600, y: 350 }, { x: 250, y: 350 }] }
const abertura = (mostrar: AberturaParaBaixo['mostrar']): AberturaParaBaixo => ({
  id: 'ab', tipo: 'sacada', fundo: 'andar', mostrar, deOnde: 'beira', altura: 'media', cenaDeBaixo: 's-n07',
  pontos: [{ x: 300, y: 100 }, { x: 500, y: 100 }, { x: 500, y: 300 }, { x: 300, y: 300 }],
})

function cena(sceneId: string, andar: SceneFloor, extra: Partial<MapData> = {}): HostScene {
  return { sceneId, name: `Cena ${sceneId}`, map: { ...createEmptyMap(`m-${sceneId}`, `Mapa ${sceneId}`, 30, 10, 50), andar, ...extra } }
}

function mundo(mostrar: AberturaParaBaixo['mostrar']): HostWorld {
  const n08 = cena('s-n08', { predio: TORRE, rotulo: 'N08' }, { tokens: [ficha('bia', 'Bia', 275, 200)], retrato: { imagem: 'farol', divisas: [], em: 1 }, aberturas: [abertura(mostrar)] })
  const n07 = cena('s-n07', { predio: TORRE, rotulo: 'N07', secreto: true }, { regions: [ADEGA], tokens: [ficha('guarda', 'Guarda Vermelho', 420, 200)] })
  const n06 = cena('s-n06', { predio: TORRE, rotulo: 'N06' })
  return { open: n08, background: [n07, n06] }
}

const paraBia = (r: HostResult) => r.outbound.filter((o) => o.clientId === 'c-bia').map((o) => o.msg)

describe('a vista do jogador não entrega o segredo', () => {
  it('sem o N07, sem nomes escondidos e sem o guarda na imagem parada; ao vivo, o guarda aparece', () => {
    const pedidos: PedidoDoRetrato[] = []
    const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => 'id', comporRetrato: (p) => (pedidos.push(p), 'data:image/png;base64,AAAA') })
    const parada = mundo('parada')
    const join = s.handleMessage('c-bia', { type: 'join', code: CODE, name: 'Bia' }, parada)
    const welcome = join.outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, 'bia')
    const r = s.broadcast(parada)
    const vista = paraBia(r).find((m) => m.type === 'vista.predio')
    if (vista?.type !== 'vista.predio') throw new Error('a Bia deveria receber a vista')

    // Retrato: o N08 aceso e a fumaça; o secreto não entra nem no que o mestre monta para ela.
    expect(vista.retrato?.andares.map((a) => a.nome)).toEqual(['N08'])
    expect(pedidos.flatMap((p) => p.pedacos.map((x) => x.rotulo))).not.toContain('N07')
    // Olhar para baixo: a planta da Adega aparece (o mestre foi avisado de que ela é secreta), ninguém lá dentro.
    expect(vista.baixo?.[0]?.alcanca).toBe(true)
    expect(vista.baixo?.[0]?.salas?.length).toBe(1)
    expect(vista.baixo?.[0]?.fichas).toBeUndefined()
    const texto = JSON.stringify(paraBia(r))
    for (const segredo of ['"N07"', 'N07', TORRE, 'Adega Secreta', 'Guarda', 'guarda', 's-n07', 'Cena s-n07', 'Mapa s-n07']) expect(texto, segredo).not.toContain(segredo)

    // "Ao vivo": quem anda lá embaixo aparece; o retrato continua sem o N07 (ver de cima não é visitar).
    const r2 = s.broadcast(mundo('aoVivo'))
    const aoVivo = paraBia(r2).find((m) => m.type === 'vista.predio')
    if (aoVivo?.type !== 'vista.predio') throw new Error('mudou a abertura: a vista deveria sair de novo')
    expect(aoVivo.baixo?.[0]?.fichas?.map((f) => f.letra)).toEqual(['G'])
    expect(aoVivo.retrato?.andares.map((a) => a.nome)).toEqual(['N08'])
    expect(pedidos.flatMap((p) => p.pedacos.map((x) => x.rotulo))).not.toContain('N07')
    // Nada mudou: a vista não sai de novo (a imagem não viaja a cada passo).
    expect(paraBia(s.broadcast(mundo('aoVivo'))).some((m) => m.type === 'vista.predio')).toBe(false)
  })
})
