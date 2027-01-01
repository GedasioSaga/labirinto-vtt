import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { comOLugar, foiMexido, plantaDoLugar, virarPonto } from '../regras/lugares/montar'
import { useMapStore } from '../stores/mapStore'
import type { MapData, Token } from '../types/map'
import type { EscolhasDoLugar } from '../types/mapa/lugares'
import { createHostSession, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'

/**
 * OS LUGARES DO DIESELPUNK pelo PACOTE REAL: de fora a jogadora recebe o telhado e a chaminé, e nada do que está embaixo; dentro, a esteira. Em
 * cada andar só chega o dele, e a lista dos lugares, a semente, o estado e a gente de fundo nunca saem.
 */

const CODE = 'AB12CD'
const G = 50
const SEMENTE = 918273

type Em = { readonly x: number; readonly y: number }

function montar(tipo: EscolhasDoLugar['tipo']) {
  const escolhas: EscolhasDoLugar = { tipo, tamanho: 'medio', cor: 'azul', entrada: 0, gente: 'cheia', semente: SEMENTE, estado: 'funcionando', hora: 'noite' }
  let n = 0
  const posto = comOLugar(createEmptyMap('cena', 'Cena', 60, 60, G), 0, escolhas, { em: [8, 8] }, () => `peca-${(n += 1)}`)
  if (posto === null) throw new Error(`${tipo} não coube`)
  const planta = plantaDoLugar(escolhas)
  const no = (p: readonly [number, number]): Em => {
    const [x, y] = virarPonto(planta, 0, p)
    return { x: posto.lugar.x + x * G, y: posto.lugar.y + y * G }
  }
  return { map: posto.map, planta, no }
}

/** Tudo o que sai pelo fio para uma jogadora com a ficha em `em`, e o último mapa que ela recebeu. */
function oQueSai(map: MapData, em: Em, piso: number, comPorta: boolean): { readonly fio: string; readonly tipos: readonly (string | undefined)[]; readonly recebido: MapData | undefined } {
  const heroi: Token = { id: 'heroi', characterId: null, name: 'Heroi', ...em, size: 1, image: null, ...(piso === 0 ? {} : { piso }) }
  const cena: MapData = { ...map, tokens: [heroi], walls: map.walls.map((w) => (w.door === null ? w : { ...w, door: { ...w.door, open: comPorta } })) }
  const mundo: HostWorld = { open: { sceneId: 'cena', name: 'Cidade', map: cena }, background: [] }
  let k = 0
  const s = createHostSession({ code: CODE, visionRadius: 2000, now: () => 1_000_000, randomId: () => `id-${(k += 1)}` })
  const entrada = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, mundo).outbound
  const bemVinda = entrada[0]?.msg
  if (bemVinda?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(bemVinda.playerId, 'heroi')
  const saida = s.broadcast(mundo).outbound
  const comMapa = saida.map((o) => o.msg).filter((m): m is Extract<HostMessage, { type: 'snapshot' | 'delta' }> => m.type === 'snapshot' || m.type === 'delta')
  const recebido: MapData | undefined = JSON.parse(JSON.stringify(comMapa[comMapa.length - 1] ?? {})).map
  return { fio: JSON.stringify([...entrada, ...saida]), recebido, tipos: (recebido?.props ?? []).map((p) => p.mobilia) }
}

/** O que mora em cada andar e em nenhum outro. */
const SO_LA = { terreo: 'relogioDePe', escritorios: 'mesaDeMapas', diretoria: 'cofre', subsolo: 'beliche' } as const // as const: são tipos de peça

/** O nome que o mestre deu à quadra: só ele o vê. */
const NOME_DA_QUADRA = 'Covil do contrabando'

describe('os lugares do dieselpunk na tela da jogadora', () => {
  it('de fora só o telhado e a chaminé, dentro a esteira, e em cada andar só o que é dele', () => {
    // Pelo gesto do mestre, no app: a store põe no andar em edição o que nasce, e os andares do lugar não podem cair todos nele.
    for (const [tipo, andares] of [['bunker', [-1, 0]], ['arranhaCeu', [0, 1, 2]]] as const) {
      useMapStore.setState({ map: createEmptyMap('cena', 'Cena', 60, 60, G), pisoAtivo: 0 })
      useMapStore.getState().porLugar({ tipo, tamanho: 'medio', cor: 'azul', entrada: 0, gente: 'media', semente: SEMENTE }, { x: 1500, y: 1500 })
      const { map } = useMapStore.getState()
      expect([...new Set(map.floor.map((p) => p.piso ?? 0))].sort((a, b) => a - b), tipo).toEqual(andares)
      expect(map.lugares?.map((lugar) => foiMexido(map, lugar)), tipo).toEqual([false])
    }
    useMapStore.setState({ map: createEmptyMap('cena', 'Cena', 60, 60, G), pisoAtivo: 0 })
    useMapStore.getState().porLugar({ tipo: 'quadraDieselpunk', tamanho: 'medio', cor: 'azul', entrada: 0, gente: 'media', semente: SEMENTE, hora: 'noite' }, { x: 0, y: 0 }, { nome: NOME_DA_QUADRA })
    const comQuadra = useMapStore.getState().map
    expect(new Set(comQuadra.floor.map((p) => p.piso ?? 0)), 'a quadra').toEqual(new Set([0, 1, 2]))
    expect(comQuadra.lugares?.[0]).toMatchObject({ nome: NOME_DA_QUADRA, pos: ['fundo', 'hora', 'ar'] })
    const naAvenida = oQueSai(comQuadra, { x: 39.8 * G, y: 33.2 * G }, 0, false)
    for (const isca of [NOME_DA_QUADRA, '"dentro"', '"pos"', 'quadraDieselpunk', '"lugares"', String(SEMENTE)]) expect(naAvenida.fio, `${isca} na avenida`).not.toContain(isca)

    const fabrica = montar('fabricaDeMotores')
    const deFora = oQueSai(fabrica.map, fabrica.no(fabrica.planta.entrada), 0, false)
    expect(deFora.recebido?.regions.some((r) => r.room?.telhado?.forma === 'dentesDeSerra')).toBe(true)
    expect(deFora.tipos).toContain('letreiroDeco')
    for (const tipo of ['esteiraDeCarga', 'prensaHidraulica', 'motorADiesel', 'cofre']) expect(deFora.tipos, `${tipo} visto de fora`).not.toContain(tipo)
    const noSalao = oQueSai(fabrica.map, fabrica.no(fabrica.planta.visitas[0]), 0, false)
    expect(noSalao.tipos).toContain('esteiraDeCarga')
    expect(noSalao.tipos, 'a casa de força, atrás da porta fechada').not.toContain('motorADiesel')

    const torre = montar('arranhaCeu')
    const [primeiro, segundo] = torre.planta.andares ?? []
    const daRua = oQueSai(torre.map, torre.no(torre.planta.entrada), 0, false)
    expect(daRua.recebido?.plataformas ?? [], 'o elevador visto da rua').toEqual([])
    expect(daRua.recebido?.stairs, 'a escada vista da rua').toEqual([])
    const noPrimeiro = oQueSai(torre.map, torre.no(primeiro.visitas[2]), 1, true)
    expect(noPrimeiro.tipos).toContain(SO_LA.escritorios)
    for (const tipo of [SO_LA.terreo, SO_LA.diretoria]) expect(noPrimeiro.tipos, `${tipo} visto do 1º andar`).not.toContain(tipo)
    const noSegundo = oQueSai(torre.map, torre.no(segundo.visitas[1]), 2, true)
    expect(noSegundo.tipos).toContain(SO_LA.diretoria)
    expect(noSegundo.tipos, 'os escritórios vistos da diretoria').not.toContain(SO_LA.escritorios)

    const bunker = montar('bunker')
    const emCima = oQueSai(bunker.map, bunker.no(bunker.planta.visitas[0]), 0, true)
    for (const tipo of [SO_LA.subsolo, 'motorADiesel', 'radarDeParede']) expect(emCima.tipos, `${tipo} visto da superfície`).not.toContain(tipo)

    for (const { fio } of [deFora, noSalao, daRua, noPrimeiro, noSegundo, emCima]) {
      for (const isca of [String(SEMENTE), '"lugares"', '"gente"', '"estado"', '"hora":"noite"', 'Operários', 'arranhaCeu', 'fabricaDeMotores']) expect(fio, isca).not.toContain(isca)
    }
  })
})
