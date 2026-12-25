/**
 * "REVELAR PARA…": o mestre abre a zona oculta só à Ana. O que corre ao lado do recorte (a abertura para o andar de
 * baixo, o som da sala, a boca do canhão e o recado da porta) tem de chegar a ela como a tela do mapa dela já mostra, e
 * continuar calado para a Lia. Os módulos recebem a lista por um campo opcional: sem ela, a zona fecha para todos em
 * silêncio, e foi o que aconteceu em 22/12/2026.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { PERCEBEM_PADRAO } from '../regras/mundoQueMuda'
import type { MapData, Prop, Region, Token, Wall } from '../types/map'
import type { TiroDoMestre } from './canhaoNoHost'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'

const CODE = 'RV12AB'
const BOCA = { x: 750, y: 350 }
const quadro = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
const ficha = (id: string, name: string, x: number, y: number): Token => ({ id, characterId: null, name, x, y, size: 1, image: null })
const zona = (points: Region['points']): MapData['concealZones'] => [{ id: 'z', name: 'Emboscada', points, revealed: false }]
const culto: Region = { id: 'r-culto', tag: 'sala', fillColor: '#333333', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Culto' }, points: quadro(700, 100, 900, 400), som: { fonte: 'pronto:maquina', volume: 1, alcance: 40, texto: 'Vozes do culto' } }
const canhao = { id: 'p-canhao', src: '', ...BOCA, width: 100, height: 50, rotation: 180, linkedMapPath: null, mobilia: 'canhaoDeMuralha', canhao: { modelo: 'muralha', lado: 'inimigo', quem: 'mestre' } } as Prop // só o que a sessão lê
const tiro: TiroDoMestre = { id: 'tiro', peca: 'p-canhao', mapId: 'm-cima', modelo: 'muralha', forma: 'reta', voo: 0.8, area: 0.5, tremor: 2, inimigo: true, origem: BOCA, quedas: [{ x: 250, y: 250 }] }

/** A cena das duas, com a porta do Culto aberta ou fechada, e o andar de baixo com o Zeca noutra zona de mesmo id. */
function mundo(portaAberta: boolean): HostWorld {
  const porta: Wall = { id: 'w-porta', x1: 700, y1: 200, x2: 700, y2: 300, blocksLight: true, blocksMove: true, door: { open: portaAberta, locked: false, kind: 'normal' } }
  const cima: MapData = {
    ...createEmptyMap('m-cima', 'Cima', 30, 10, 50),
    regions: [culto],
    walls: [porta],
    props: [canhao],
    concealZones: zona(quadro(690, 90, 910, 410)),
    tokens: [ficha('ana', 'Ana', 275, 200), ficha('lia', 'Lia', 275, 250)],
    aberturas: [{ id: 'ab', tipo: 'sacada', fundo: 'andar', mostrar: 'aoVivo', deOnde: 'beira', altura: 'media', cenaDeBaixo: 's-baixo', pontos: quadro(300, 100, 500, 300) }],
  }
  const baixo: MapData = { ...createEmptyMap('m-baixo', 'Baixo', 30, 10, 50), concealZones: zona(quadro(380, 150, 460, 250)), tokens: [ficha('zeca', 'Zeca', 420, 200)] }
  return { open: { sceneId: 's-cima', name: 'Cima', map: cima }, background: [{ sceneId: 's-baixo', name: 'Baixo', map: baixo }] }
}

/** O que chega a cada uma, com a zona aberta só à Ana (`revela`) ou a ninguém. */
function oQueChega(revela: boolean) {
  let n = 0
  const fechada = mundo(false)
  const s = createHostSession({ code: CODE, visionRadius: 1400, now: () => 0, randomId: () => `id-${(n += 1)}` })
  for (const [clientId, name, tokenId] of [['c-ana', 'Ana', 'ana'], ['c-lia', 'Lia', 'lia']] as const) {
    const welcome = s.handleMessage(clientId, { type: 'join', code: CODE, name }, fechada).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, tokenId)
    if (revela && clientId === 'c-ana') s.setSecretReveal('z', [welcome.playerId])
  }
  const respostas: HostResult[] = [s.broadcast(fechada), s.somPelaPorta(fechada), s.tiroDeCanhao(tiro, fechada), s.recadosDoMundo(fechada, mundo(true), { ...PERCEBEM_PADRAO, ouvirCasas: 0 })]
  const de = (clientId: string) => {
    const msgs = respostas.flatMap((r) => r.outbound).filter((o) => o.clientId === clientId).map((o) => o.msg)
    return {
      abertura: msgs.flatMap((m) => (m.type === 'vista.predio' ? (m.baixo?.[0]?.fichas ?? []).map((f) => f.letra) : [])),
      som: msgs.flatMap((m) => (m.type === 'somPelaPorta' ? m.lista.map((i) => i.texto) : [])),
      boca: msgs.flatMap((m) => (m.type === 'canhao.tiro' && m.tiro.origem !== undefined ? [m.tiro.origem] : [])),
      recado: msgs.flatMap((m) => (m.type === 'scene.note' ? [m.text] : [])),
    }
  }
  return { ana: de('c-ana'), lia: de('c-lia') }
}

describe('"Revelar para…" vale também para o que corre ao lado do mapa', () => {
  it('a zona aberta só à Ana: ela recebe as quatro coisas e a Lia nenhuma; fechada, nenhuma das duas', () => {
    const nada = { abertura: [], som: [], boca: [], recado: [] }
    expect(oQueChega(false)).toEqual({ ana: nada, lia: nada })
    expect(oQueChega(true)).toEqual({ ana: { abertura: ['Z'], som: ['Vozes do culto'], boca: [BOCA], recado: ['Uma porta abriu.'] }, lia: nada })
  })
})
