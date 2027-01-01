/**
 * O CONSTRUTOR NO FIO: a praça e a plantação que o mestre desenhou chegam à jogadora aos pedaços, só os que ela já viu, e nada do que só o
 * Construtor sabe sai da máquina do mestre.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { lerBlocoDoQuintal } from '../regras/cidade/blocoDoQuintal'
import type { Ponto } from '../regras/cidade/contas'
import type { RetalhoDoChao } from '../regras/cidade/retalho'
import { abrirDoMapa } from '../regras/construtor/combinar'
import { paraHoje } from '../regras/construtor/paraHoje'
import { ateOFim } from '../regras/construtor/prontas'
import type { MapData } from '../types/map'
import { createHostSession } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const RAIO = 400
const AQUI: Ponto = [10, 9]
const retangulo = (x0: number, y0: number, x1: number, y1: number): readonly Ponto[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]

/** Uma plantação que atravessa o mapa, uma praça perto dela e uma longe, uma árvore e uma beira pintada com nome. */
function desenhado(): MapData {
  const map: MapData = { ...createEmptyMap('m', 'Mapa', 70, 20, G), offFloor: 'free' }
  const aqui = ateOFim(abrirDoMapa(map))
  const { mesa } = aqui.cidade
  mesa.gesto('Desenhar', () => {
    mesa.poe('areas', { id: mesa.novoId(), tipo: 'plantacao', p: retangulo(2, 12, 66, 18), semente: 3, lavoura: 'verdura' })
    mesa.poe('areas', { id: mesa.novoId(), tipo: 'praca', p: retangulo(12, 3, 17, 8), semente: 4, nome: 'Largo das Redes' })
    mesa.poe('areas', { id: mesa.novoId(), tipo: 'praca', p: retangulo(50, 3, 58, 9), semente: 5, nome: 'Largo do Segredo' })
    mesa.poe('plantas', { id: mesa.novoId(), grupo: 'arvore', peca: 'copa1', x: 7, y: 9, giro: 0, tam: 1, r: 0.8, mao: true })
    mesa.poe('zonas', { id: mesa.novoId(), tipo: 'comercio', nome: 'Beira dos ourives', estilo: 'medieval', cores: 'barro', andares: null, tamanho: 0.5, aperto: 0.5, quintal: 0.5, semente: 7, gente: null })
  })
  return paraHoje(map, aqui, aqui.cidade).map
}

/** A última tela dela e tudo o que foi pelo fio. */
function telaDaAna(map: MapData): { readonly tela: MapData; readonly fio: string } {
  const comAna: MapData = { ...map, tokens: [{ id: 'ana', characterId: null, name: 'ana', x: AQUI[0] * G, y: AQUI[1] * G, size: 1, image: null }] }
  let n = 0
  const s = createHostSession({ code: 'CD12AB', visionRadius: RAIO, now: () => 0, randomId: () => `id-${(n += 1)}` })
  const entrada = s.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, comAna).outbound.map((o) => o.msg)
  const [welcome] = entrada
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  const mensagens: HostMessage[] = [...entrada, ...s.broadcast(comAna).outbound.map((o) => o.msg)]
  const tela = mensagens.flatMap((m) => (m.type === 'snapshot' ? [m.map] : [])).at(-1)
  if (tela === undefined) throw new Error('esperava a tela')
  return { tela, fio: JSON.stringify(mensagens) }
}
const retalhos = (map: MapData, qual: RetalhoDoChao['qual']): RetalhoDoChao[] => (map.quintalVisto ?? []).flatMap(lerBlocoDoQuintal).flatMap((p) => (p.tipo === 'retalho' && p.qual === qual ? [p] : []))

/** O mesmo lugar com nomes: um bairro em volta dela e a rua dele, com a chave ligada; outro longe, também ligado; e o que ele não contou. */
function comNomes(): MapData {
  const map = desenhado()
  const aqui = ateOFim(abrirDoMapa(map))
  const { mesa } = aqui.cidade
  const bairro = { estilo: 'medieval', cores: 'barro', andares: null, tamanho: 0.5, aperto: 0.5, quintal: 0.5, semente: 8, gente: null } as const // as const: os nomes fechados do catálogo
  mesa.gesto('Dar nomes', () => {
    mesa.poe('zonas', { ...bairro, id: mesa.novoId(), tipo: 'vazio', nome: 'Vila do Farol', p: retangulo(4, 4, 30, 16), conhecida: true })
    mesa.poe('zonas', { ...bairro, id: mesa.novoId(), tipo: 'vazio', nome: 'Bairro Distante', p: retangulo(44, 2, 66, 18), conhecida: true })
    mesa.poe('zonas', { ...bairro, id: mesa.novoId(), tipo: 'vazio', nome: 'Ninho dos Falsários', p: retangulo(5, 5, 12, 12) })
  })
  return paraHoje(map, aqui, aqui.cidade).map
}

describe('o construtor no fio', () => {
  it('o nome só vai com a chave ligada, no pedaço que ela já viu, e a TV da mesa recebe o mesmo', () => {
    const { tela, fio } = telaDaAna(comNomes())
    expect(tela.nomesVistos?.map((n) => n.nome)).toEqual(['Vila do Farol'])
    // O meio do que ela conhece, e não o do bairro: a beira longe dele não sai do mestre.
    const [farol] = tela.nomesVistos ?? []
    expect(Math.hypot((farol?.x ?? 0) - AQUI[0] * G, (farol?.y ?? 0) - AQUI[1] * G)).toBeLessThan(RAIO)
    expect(farol?.lado).toBeLessThan(26 * G * 0.75)
    expect(fio).not.toContain('"conhecida"')

    const world = { ...comNomes(), tokens: [{ id: 'ana', characterId: null, name: 'ana', x: AQUI[0] * G, y: AQUI[1] * G, size: 1, image: null }] }
    let n = 0
    const CHAVE = 'chave-da-tv-0123456789abcdef'
    const s = createHostSession({ code: 'CD12AB', visionRadius: RAIO, now: () => 0, tableKey: CHAVE, randomId: () => `id-${(n += 1)}` })
    const [welcome] = s.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, world).outbound.map((o) => o.msg)
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, 'ana')
    s.setTableScene(world.id)
    const naTv = [...s.handleMessage('tv', { type: 'join', code: 'CD12AB', name: 'Mesa', role: 'table', tableKey: CHAVE }, world).outbound, ...s.broadcast(world).outbound].filter((o) => o.clientId === 'tv').map((o) => o.msg)
    const daTv = JSON.stringify(naTv)
    expect(daTv).toContain('Vila do Farol')
    for (const nome of ['Bairro Distante', 'Ninho dos Falsários', 'Largo das Redes', 'Largo do Segredo']) {
      expect(fio, nome).not.toContain(nome)
      expect(daTv, nome).not.toContain(nome)
    }
  })

  it('ela recebe só os pedaços que vê, e nada do que é do mestre', () => {
    const { tela, fio } = telaDaAna(desenhado())
    const [lavoura, praca] = [retalhos(tela, 'verdura'), retalhos(tela, 'praca')]
    expect(lavoura.length).toBeGreaterThan(2)
    expect(praca.length).toBeGreaterThan(1)
    // O alcance dela, mais o pedaço em que ele acaba.
    expect(Math.max(...[...lavoura, ...praca].map((r) => r.x))).toBeLessThan(AQUI[0] + RAIO / G + 4)
    expect((tela.quintalVisto ?? []).flatMap(lerBlocoDoQuintal)).toContainEqual(expect.objectContaining({ tipo: 'objeto', peca: 'copa1', x: 7, y: 9 }))
    for (const segredo of ['"construtor"', '"elo"', '"tabelas"', '"cidade"', '"areas"', 'Largo das Redes', 'Largo do Segredo', 'Beira dos ourives']) expect(fio, segredo).not.toContain(segredo)
  })

  it('a zona oculta por cima da plantação não abre um buraco nela, e a praça toda dentro da zona não chega', () => {
    const map = desenhado()
    const zona = (x0: number, y0: number, x1: number, y1: number): MapData => ({ ...map, concealZones: [{ id: 'z', name: 'Cofre', points: retangulo(x0, y0, x1, y1).map(([x, y]) => ({ x: x * G, y: y * G })), revealed: false }] })
    expect(retalhos(telaDaAna(zona(8, 11, 13, 17)).tela, 'verdura')).toEqual(retalhos(telaDaAna(map).tela, 'verdura'))
    expect(retalhos(telaDaAna(zona(11, 2, 18, 8.5)).tela, 'praca')).toEqual([])
  })
})
