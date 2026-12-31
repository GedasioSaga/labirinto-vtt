/**
 * O QUE A LAVA QUE FERE, O VULCÃO E A ÁGUA VIVA CONTAM À JOGADORA (31/12/2026): do dano, da alavanca e da erupção solta à mão, nada; do jeito novo da
 * água, só onde ela passou de novo; do rio da caverna que cai, a queda que ela viu, no desenho e no som, e nenhuma outra.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { meioDaCortina } from '../lib/agua/cachoeiraNoRelevo'
import { quedasDaCena } from '../lib/agua/quedasDaCena'
import { VIVA_DE_FABRICA } from '../lib/agua/viva'
import { encherOResto } from '../regras/caverna/gestos'
import { CHAO } from '../regras/caverna/malha'
import { aparenciaNova, cenaDaCaverna, comOGesto } from '../regras/caverna/noMapa'
import type { Agua, MapData, Prop } from '../types/map'
import type { EfeitoDaAutomacao } from '../types/mapa/automacao'
import { createHostSession, type HostSession } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const LAGO: Agua = { id: 'lago', tipo: 'lago', liquido: 'lava', cor: '#d9541e', reto: true, pontos: [[8, 8], [14, 8], [14, 14], [8, 14]].map(([x, y]) => ({ x: x * G, y: y * G })) }
const SOM = { fonte: 'pronto:cachoeira', volume: 0.6, alcance: 12 }
const DANO = { ligado: true, quanto: 7, aCadaS: 10 }
const ALAVANCA: Prop = { id: 'alavanca', src: '', x: 5 * G, y: 5 * G, width: G, height: G, linkedMapPath: null, mobilia: 'alavancaDeParede' }

const cena = (aguas: Agua[], extra: Partial<MapData> = {}): MapData => ({ ...createEmptyMap('m', 'M', 60, 24, G), offFloor: 'free', tokens: [{ id: 'ana', characterId: null, name: 'ana', x: 5 * G, y: 10 * G, size: 1, image: null }], aguas, ...extra })
const longe = (map: MapData): MapData => ({ ...map, tokens: map.tokens.map((t) => ({ ...t, x: 55 * G })) })

function abrir(mapa: MapData): { s: HostSession; chegou: HostMessage[] } {
  let n = 0
  const s = createHostSession({ code: 'CD12AB', visionRadius: 400, now: () => 0, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0 })
  const chegou = s.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, mapa).outbound.map((o) => o.msg)
  const [welcome] = chegou
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  return { s, chegou }
}
const fio = (...mapas: MapData[]): HostMessage[] => {
  const { s, chegou } = abrir(mapas[0])
  return [...chegou, ...mapas.flatMap((m) => s.broadcast(m).outbound.map((o) => o.msg))]
}
const tela = (...mapas: MapData[]): MapData => {
  const vista = fio(...mapas).flatMap((m) => (m.type === 'snapshot' ? [m.map] : [])).at(-1)
  if (vista === undefined) throw new Error('esperava snapshot')
  return vista
}

describe('a lava que fere e a água viva no fio', () => {
  it('o dano, a alavanca do vulcão e a troca de um só dos dois não mudam nada do que ela recebe, à vista ou longe', () => {
    const [calma, fere] = [cena([LAGO]), cena([{ ...LAGO, dano: DANO }])]
    const comLista = (map: MapData, efeito: EfeitoDaAutomacao): MapData => ({ ...map, props: [{ ...ALAVANCA, automacao: { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos: [efeito] } }] })
    const comEfeito = (map: MapData): MapData => comLista(map, { ligado: true, tipo: 'vulcao', valor: 'soltar', alvo: '0:r1' })
    const semEfeito = (map: MapData): MapData => comLista(map, { ligado: true, tipo: 'estado', valor: 'x', alvo: 'y' })
    expect(tela(calma).aguas).toHaveLength(1)
    expect(fio(fere)).toEqual(fio(calma))
    expect(fio(calma, fere, longe(fere), longe(calma))).toEqual(fio(calma, calma, longe(calma), longe(calma)))
    expect(JSON.stringify(fio(fere, longe(fere)))).not.toContain('dano')
    expect(fio(comEfeito(calma))).toEqual(fio(semEfeito(calma)))
    expect(JSON.stringify(fio(comEfeito(calma)))).not.toContain('vulcao')
  })

  it('a água que o mestre deixou viva enquanto ela estava longe só muda na tela dela quando ela volta', () => {
    const rio: Agua = { id: 'rio', tipo: 'rio', cor: '#4b87a8', largura: 3, pontos: [{ x: 9 * G, y: 2 * G }, { x: 9 * G, y: 20 * G }] }
    const [antes, viva] = [cena([rio]), cena([{ ...rio, ...VIVA_DE_FABRICA }])]
    const veios = (map: MapData): number | undefined => map.aguas?.find((a) => a.veios !== undefined)?.veios
    expect(tela(antes, longe(antes), longe(viva)).aguas?.length).toBeGreaterThan(0)
    expect(veios(tela(antes, longe(antes), longe(viva)))).toBeUndefined()
    expect(veios(tela(antes, longe(antes), longe(viva), viva))).toBe(VIVA_DE_FABRICA.veios)
  })

  it('do rio da caverna que cai ela vê e ouve só o degrau que conhece', () => {
    // Três salas em fila, cada uma um nível abaixo da outra: os degraus ficam nas casas 21 e 29.
    const jeito = { casca: 3, irregular: 1 }
    const nascer = { grao: 1, aparencia: aparenciaNova() }
    const pedra = comOGesto(createEmptyMap('m', 'M', 60, 24, G), 0, encherOResto(cenaDaCaverna(createEmptyMap('m', 'M', 60, 24, G), 0, jeito)), nascer)
    const antes = cenaDaCaverna(pedra, 0, jeito)
    const celulas = antes.celulas.slice()
    for (let j = 10; j < 34; j += 1) for (let i = 10; i < 74; i += 1) celulas[j * antes.L + i] = i < 42 ? CHAO + 1 : i < 58 ? CHAO : CHAO - 1
    const { cavernas } = comOGesto(pedra, 0, { cena: { ...antes, celulas }, caixa: [4, 4, 40, 18] }, nascer)
    const rio: Agua = { id: 'rio', tipo: 'rio', cor: '#2f6670', largura: 3, cai: true, som: SOM, pontos: [{ x: 6 * G, y: 10 * G }, { x: 36 * G, y: 10 * G }] }
    const comAna = (x: number): MapData => ({ ...cena([rio], { cavernas }), tokens: [{ id: 'ana', characterId: null, name: 'ana', x: x * G, y: 10 * G, size: 1, image: null }] })
    const degraus = (dela: MapData): number[] => quedasDaCena(dela, dela.aguas).map((q) => Math.round(meioDaCortina(q)[0] / G))
    const [longeDoDegrau, noPrimeiro, voltou] = [tela(comAna(7)), tela(comAna(17)), tela(comAna(17), comAna(7))]
    expect(longeDoDegrau.aguas).toHaveLength(1)
    expect([degraus(longeDoDegrau), longeDoDegrau.aguas?.[0].som]).toEqual([[], undefined])
    for (const dela of [noPrimeiro, voltou]) {
      expect(degraus(dela)).toEqual([21])
      expect(dela.aguas?.[0].som).toBeDefined()
    }
  })
})
