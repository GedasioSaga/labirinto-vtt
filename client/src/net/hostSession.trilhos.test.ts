/**
 * OS TRILHOS NO FIO (28/12/2026): a jogadora recebe só o pedaço que conhece, e nada do que recebe conta o resto: nem para onde a linha
 * vai, nem que dois pedaços são da mesma, nem que há uma linha secreta ali.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { larguraDoLeito } from '../regras/ferrovia/tabelas'
import { lerBlocoDeTrilhos } from '../regras/ferrovia/blocoDeTrilhos'
import { cortarTrecho } from '../regras/ferrovia/trechos'
import type { BlocoDeTrilhos, MapData, RegionPoint, Trilho } from '../types/map'
import { createHostSession } from './hostSession'
import type { HostMessage } from './protocol'
import { applyViewPatch } from './viewPatch'

const G = 50
const RAIO = 400
const ANA: RegionPoint = { x: 10 * G, y: 9 * G }
const casas = (...lugares: [number, number][]): RegionPoint[] => lugares.map(([x, y]) => ({ x: x * G, y: y * G }))
const reta = (de: number, ate: number, y: number): [number, number][] => Array.from({ length: Math.abs(ate - de) + 1 }, (_, i) => [de + Math.sign(ate - de) * i, y])

/** Vai para o leste por cima da Ana, dá a volta longe dela e torna por baixo, com um túnel e uma ponte à vista. */
const VOLTA: Trilho = {
  id: 'linha_do_norte',
  nome: 'Rota do porto velho',
  tipo: 'carga',
  bitola: 1.4,
  pontos: casas(...reta(1, 60, 4), [62, 6], [63, 9], [62, 12], ...reta(60, 1, 14)),
  trechos: [
    { jeito: 'tunel', de: 6, ate: 9 },
    { jeito: 'ponte', de: 110, ate: 113 },
  ],
}
const RAMAL_PARA_A_ZONA: Trilho = { id: 'ramal_da_zona', tipo: 'carga', bitola: 1.4, pontos: casas([12, 4], [13, 4.1], [14, 5], [14, 6], [14, 7], [14, 8], [14, 9]) }
const ZONA = { id: 'z', name: 'Depósito', points: casas([12, 7], [17, 7], [17, 11], [12, 11]), revealed: false }

function mesa(trilhos: Trilho[], extra: Partial<MapData> = {}, ana = ANA): MapData {
  return { ...createEmptyMap('m', 'Mapa', 70, 20, G), trilhos, tokens: [{ id: 'ana', characterId: null, name: 'Ana', ...ana, size: 1, image: null }], ...extra }
}

/** Tudo o que o cliente da Ana recebe: ao entrar neste mapa e, com `depois`, ao passar para ele. */
function fioDaAna(mapa: MapData, depois?: MapData): HostMessage[] {
  let n = 0
  const s = createHostSession({ code: 'TR12AB', visionRadius: RAIO, now: () => 0, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0 })
  const entrada = s.handleMessage('c1', { type: 'join', code: 'TR12AB', name: 'Ana' }, mapa).outbound
  const [welcome] = entrada.map((o) => o.msg)
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.handleMessage('c1', { type: 'view.patches' }, mapa)
  s.assignToken(welcome.playerId, 'ana')
  return [...entrada, ...s.broadcast(mapa).outbound, ...(depois === undefined ? [] : s.broadcast(depois).outbound)].map((o) => o.msg)
}

function telaDe(fio: readonly HostMessage[]): Extract<HostMessage, { type: 'snapshot' }> {
  const tela = [...fio].reverse().find((m) => m.type === 'snapshot')
  if (tela?.type !== 'snapshot') throw new Error('esperava snapshot')
  return tela
}
const vistos = (mapa: MapData): BlocoDeTrilhos[] => telaDe(fioDaAna(mapa)).map.trilhosVistos ?? []
const pecas = (blocos: readonly BlocoDeTrilhos[]) => blocos.map((b) => lerBlocoDeTrilhos(b, G))
const pontos = (blocos: readonly BlocoDeTrilhos[]): RegionPoint[] =>
  pecas(blocos).flatMap(({ tiras, dormentes, portais }) => [...tiras.flatMap((t) => t.xy.flatMap((x, i) => (i % 2 === 0 ? [{ x, y: t.xy[i + 1] }] : []))), ...dormentes, ...portais])

describe('os trilhos no fio da jogadora', () => {
  it('ela recebe só o que conhece, e nada conta o que há na névoa, no túnel, na zona oculta ou na linha secreta', () => {
    const fio = fioDaAna(mesa([VOLTA]))
    const blocos = telaDe(fio).map.trilhosVistos ?? []
    const dela = pontos(blocos)
    expect(dela.length).toBeGreaterThan(100)

    // Nada além do que ela enxerga mais meio leito (e o arredondamento do bloco); nem de quem é, nem o nome, nem os trechos.
    const alcance = RAIO + (larguraDoLeito(VOLTA.bitola) / 2) * G + 1
    expect(Math.max(...dela.map((p) => Math.hypot(p.x - ANA.x, p.y - ANA.y)))).toBeLessThan(alcance)
    const texto = JSON.stringify(fio)
    for (const segredo of [VOLTA.id, 'porto velho', '"trechos"', '"trilhos"', '"tunel"', '"bitola"']) expect(texto, segredo).not.toContain(segredo)
    for (const bloco of blocos) expect(Object.keys(bloco).sort()).toEqual(['id', 'p'])

    // Do túnel vão as duas bocas, e nada do meio dele; a ponte vai com as cabeceiras.
    const portais = pecas(blocos).flatMap((p) => p.portais)
    expect(portais.filter((p) => p.oQue === 'boca').map((p) => Math.round(p.x / G)).sort((a, b) => a - b)).toEqual([7, 10])
    expect(portais.filter((p) => p.oQue === 'cabeceira')).toHaveLength(2)
    expect(dela.filter((p) => p.y < ANA.y && p.x > 7.05 * G && p.x < 9.95 * G)).toEqual([])

    // Cortada lá longe, a linha vira duas: para ela é tudo igual. Os dois pedaços que ela vê não dizem que são da mesma.
    const emDuas = cortarTrecho(VOLTA, 50, 70, G, () => 'outra')
    expect(emDuas).toHaveLength(2)
    expect(fioDaAna(mesa(emDuas))).toEqual(fio)

    // A linha secreta que cruza e a que sai em desvio: o mesmo fio da mesa sem elas. À vista, mudariam os dormentes.
    const cruza: Trilho = { id: 'cruza', tipo: 'carga', bitola: 1.4, pontos: casas(...Array.from({ length: 20 }, (_, y): [number, number] => [13, y])) }
    const desvia: Trilho = { id: 'desvia', tipo: 'carga', bitola: 1.4, pontos: casas([11, 14], [10, 13.9], [9, 13.5], [8, 12.8], [7, 12], [6, 11]) }
    for (const extra of [cruza, desvia]) {
      expect(fioDaAna(mesa([{ ...extra, secret: true }, VOLTA])), extra.id).toEqual(fio)
      expect(vistos(mesa([extra, VOLTA])), extra.id).not.toEqual(blocos)
    }

    // A zona oculta: o ramal para na entrada dela, e a linha que mora lá não existe.
    const comZona = mesa([VOLTA, RAMAL_PARA_A_ZONA], { concealZones: [ZONA] })
    const noRamal = pontos(vistos(comZona)).filter((p) => p.x > 13.5 * G && p.x < 14.5 * G && p.y > 5 * G && p.y < 13 * G)
    expect(noRamal.length).toBeGreaterThan(3)
    expect(Math.max(...noRamal.map((p) => p.y))).toBeLessThanOrEqual(7 * G + 1)
    const moraLa: Trilho = { id: 'mora', tipo: 'mina', bitola: 0.6, pontos: casas([13, 10], [14, 10], [15, 10], [16, 10]) }
    expect(fioDaAna({ ...comZona, trilhos: [...(comZona.trilhos ?? []), moraLa] })).toEqual(fioDaAna(comZona))

    // Um passo manda só os blocos que mudaram, e a tela dela fica igual à de quem entrou ali.
    const passo = mesa([VOLTA], {}, { x: ANA.x + G, y: ANA.y })
    const andou = fioDaAna(mesa([VOLTA]), passo)
    const patch = andou[andou.length - 1]
    if (patch.type !== 'patch') throw new Error(`esperava patch, veio ${patch.type}`)
    const mandados = JSON.stringify(patch).match(/"p":"/g) ?? []
    expect(mandados.length).toBeGreaterThan(0)
    expect(mandados.length).toBeLessThan(blocos.length)
    const antes = telaDe(andou)
    const tela = applyViewPatch({ map: antes.map, vision: antes.vision, explored: antes.explored, ownTokens: antes.ownTokens, concealed: antes.concealed }, patch)
    const ids = (tela?.map.trilhosVistos ?? []).map((b) => b.id)
    for (const bloco of vistos(passo)) expect(ids).toContain(bloco.id)
  })
})
