import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { fontesDeCalor } from '../regras/calor/derrete'
import { comOLugar, foiMexido, plantaDoLugar, virarPonto } from '../regras/lugares/montar'
import { useMapStore } from '../stores/mapStore'
import type { MapData, Token } from '../types/map'
import type { EscolhasDoLugar } from '../types/mapa/lugares'
import { createHostSession, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'

/**
 * OS LUGARES DO FROSTPUNK pelo PACOTE REAL: de fora a jogadora recebe o telhado com neve e o que está ao ar livre, e nada do que está embaixo; o
 * calor que ela enxerga no chão sai só das peças que ela recebeu; o subsolo só chega a quem desceu; e a lista dos lugares, a semente, o estado, a
 * neve e o calor pedidos e a gente de fundo nunca saem.
 */

const CODE = 'AB12CD'
const G = 50
const SEMENTE = 918273

type Em = { readonly x: number; readonly y: number }

function montar(tipo: EscolhasDoLugar['tipo']) {
  const escolhas: EscolhasDoLugar = { tipo, tamanho: 'medio', cor: 'azul', entrada: 0, gente: 'cheia', semente: SEMENTE, estado: 'funcionando', hora: 'noite', neve: 'muita', calor: 9 }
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
function oQueSai(map: MapData, em: Em, piso: number): { readonly fio: string; readonly tipos: readonly (string | undefined)[]; readonly recebido: MapData | undefined } {
  const heroi: Token = { id: 'heroi', characterId: null, name: 'Heroi', ...em, size: 1, image: null, ...(piso === 0 ? {} : { piso }) }
  const cena: MapData = { ...map, tokens: [heroi], walls: map.walls.map((w) => (w.door === null ? w : { ...w, door: { ...w.door, open: false } })) }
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

const calorDe = (map: Pick<MapData, 'props'> | undefined): number => fontesDeCalor(map?.props ?? [], G).length

describe('os lugares do frostpunk na tela da jogadora', () => {
  it('de fora só o telhado e o pátio, o calor só do que ela vê, e o subsolo só para quem desceu', () => {
    // Pelo gesto do mestre, no app: a store põe no andar em edição o que nasce, e a galeria da mina não pode cair no térreo.
    useMapStore.setState({ map: createEmptyMap('cena', 'Cena', 60, 60, G), pisoAtivo: 0 })
    useMapStore.getState().porLugar({ tipo: 'minaDeCarvao', tamanho: 'medio', cor: 'azul', entrada: 0, gente: 'media', semente: SEMENTE }, { x: 1500, y: 1500 })
    const daStore = useMapStore.getState().map
    expect([...new Set(daStore.floor.map((p) => p.piso ?? 0))].sort((a, b) => a - b)).toEqual([-1, 0])
    expect(daStore.lugares?.map((lugar) => foiMexido(daStore, lugar))).toEqual([false])

    const estufa = montar('estufaERefeitorio')
    const daRua = oQueSai(estufa.map, estufa.no(estufa.planta.entrada), 0)
    expect(daRua.recebido?.regions.some((r) => (r.room?.telhado?.neve ?? 0) > 0)).toBe(true)
    for (const tipo of ['horta', 'plantacaoEmFileiras', 'panelaoDoRefeitorio', 'mesaDeBanquete']) expect(daRua.tipos, `${tipo} visto da rua`).not.toContain(tipo)
    const naEstufa = oQueSai(estufa.map, estufa.no(estufa.planta.visitas[2]), 0)
    expect(naEstufa.tipos).toContain('horta')

    // As fontes de calor do lado de fora não chegam a quem está fechado dentro de casa.
    const caldeiras = montar('casaDasCaldeiras')
    const noSalao = oQueSai(caldeiras.map, caldeiras.no(caldeiras.planta.visitas[0]), 0)
    expect(noSalao.tipos).toContain('caldeiraColossal')
    expect(noSalao.tipos, 'a mesa das válvulas, atrás da porta fechada').not.toContain('mesaDeComando')
    const praca = montar('pracaDoGerador')
    const naPraca = oQueSai(praca.map, praca.no(praca.planta.entrada), 0)
    expect(calorDe(naPraca.recebido), 'o gerador à vista derrete').toBeGreaterThan(0)
    const casinha = praca.map.regions[0].points
    const meio = { x: casinha.reduce((t, p) => t + p.x, 0) / casinha.length, y: casinha.reduce((t, p) => t + p.y, 0) / casinha.length }
    const trancada = oQueSai(praca.map, meio, 0)
    expect(calorDe(praca.map)).toBeGreaterThan(0)
    expect(calorDe(trancada.recebido), 'o calor do gerador visto de dentro da casa fechada').toBe(0)

    const mina = montar('minaDeCarvao')
    const emCima = oQueSai(mina.map, mina.no(mina.planta.entrada), 0)
    const [galeria] = mina.planta.andares ?? []
    const embaixo = oQueSai(mina.map, mina.no(galeria.visitas[0]), -1)
    for (const tipo of ['veioDeMinerio', 'trilhoDeMina']) expect(emCima.tipos, `${tipo} visto de cima`).not.toContain(tipo)
    expect(embaixo.tipos).toContain('trilhoDeMina')
    expect(embaixo.tipos, 'o silo visto da galeria').not.toContain('siloComFaixa')

    for (const { fio } of [daRua, naEstufa, noSalao, naPraca, trancada, emCima, embaixo]) {
      for (const isca of [String(SEMENTE), '"lugares"', '"gente"', '"estado"', '"hora":"noite"', '"neve":"muita"', '"calor":9', 'Foguistas', 'Mineiros', 'pracaDoGerador', 'minaDeCarvao']) expect(fio, isca).not.toContain(isca)
    }
  })
})
