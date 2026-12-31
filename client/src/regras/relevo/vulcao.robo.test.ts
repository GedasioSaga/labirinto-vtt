import { describe, expect, it } from 'vitest'
import { pontoNaAgua } from '../../lib/agua/forma'
import { quedasDoAndar } from '../../lib/agua/cachoeiraNoRelevo'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import type { MapData, Prop, Token, Wall } from '../../types/map'
import type { MontanhaDoRelevo } from '../../types/mapa/relevo'
import { sorte } from '../cidade/contas'
import { cadaUma, malhaDoPiso } from './malha'
import { lerMancha } from './celulas'
import { relevoDoAndar } from './dePe'
import { apagarForma } from './gestos'
import { degrausDaMontanha } from './montanha'
import { cenaDoRelevo, comOGestoNoRelevo } from './noMapa'
import { lugarDoVulcao, moverNoMapa, mudarAtividade, mudarVulcao, porVulcao, VULCAO_NOVO } from './vulcao'

/** O robô do vulcão: cada semente põe um no mapa vazio e outro no mapa cheio, no lugar que o botão escolheria. */
const SEMENTES = 40
const GRID = 64
const [LARGURA, ALTURA] = [110, 90]
const RAIOS = [15, 24, 34]

function mapaCheio(semente: number): MapData {
  const s = (n: number): number => sorte(semente, n)
  const base = createEmptyMap('vulcao', 'Vulcão', LARGURA, ALTURA, GRID)
  const lugar = (k: number): { x: number; y: number } => ({ x: Math.floor(s(k) * LARGURA) * GRID, y: Math.floor(s(k + 50) * ALTURA) * GRID })
  const objetos = Array.from({ length: 14 }, (_, k): Prop => ({ id: `o${k}`, src: '', mobilia: 'bau', linkedMapPath: null, ...lugar(k), width: GRID, height: GRID }))
  const fichas = Array.from({ length: 6 }, (_, k): Token => ({ id: `t${k}`, characterId: null, name: `t${k}`, ...lugar(100 + k), size: 1, image: null }))
  const paredes = Array.from({ length: 5 }, (_, k): Wall => {
    const { x, y } = lugar(200 + k)
    return { id: `p${k}`, x1: x, y1: y, x2: x + 5 * GRID, y2: y, blocksLight: true, blocksMove: true, door: null }
  })
  return { ...base, props: objetos, tokens: fichas, walls: paredes, aguas: [{ id: 'riacho', tipo: 'rio', cor: '#4b87a8', largura: 2, pontos: [{ x: 0, y: 6 * GRID }, { x: 40 * GRID, y: 9 * GRID }, { x: LARGURA * GRID, y: 5 * GRID }] }] }
}

const montanha = (map: MapData, id: string | null): MontanhaDoRelevo => {
  const f = map.alturas?.[0]?.formas.find((v) => v.id === id)
  if (f?.tipo !== 'montanha' || f.vulcao === undefined) throw new Error('não nasceu vulcão')
  return f
}

describe('o vulcão pronto', () => {
  it('a lava enche a cratera, os rios só descem, um degrau por queda, e nada do mestre sai do lugar', () => {
    let rios = 0
    let pedidos = 0
    let maisLenta = 0
    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      const raio = RAIOS[semente % 3]
      for (const antes of [createEmptyMap('v', 'V', LARGURA, ALTURA, GRID), mapaCheio(semente)]) {
        const t0 = performance.now()
        const { map, id, avisos } = porVulcao(antes, 0, { ...VULCAO_NOVO, raio }, { lugar: lugarDoVulcao(antes, 0, raio, [LARGURA / 2, ALTURA / 2]), semente })
        maisLenta = Math.max(maisLenta, performance.now() - t0)
        const onde = `semente ${semente}, ${antes.props.length === 0 ? 'vazio' : 'cheio'}`
        const m = montanha(map, id)
        const { boca, meios } = degrausDaMontanha(m)
        const [piso] = map.alturas ?? []
        const M = malhaDoPiso(piso, cenaDoRelevo(map, 0).medida)
        const fundo = (meios.at(-1)?.altura ?? 0) - (m.vulcao?.fundo ?? 0)
        expect(boca, onde).toBeDefined()

        const lago = piso.formas.find((f) => f.tipo === 'lago')
        if (lago?.tipo !== 'lago') throw new Error(`sem lago de lava: ${onde}`)
        const alturasDoLago = new Set<number>()
        cadaUma(M, lerMancha(lago.celulas), (q) => alturasDoLago.add(M.H[q]))
        expect([...alturasDoLago], `o lago no chão da cratera: ${onde}`).toEqual([fundo])

        const lavas = (map.aguas ?? []).filter((a) => a.liquido === 'lava')
        const quedas = quedasDoAndar(relevoDoAndar(map, 0), GRID, map.aguas)
        const degraus = meios.filter(({ altura }) => altura < fundo).length + 1
        for (const rio of lavas.filter((a) => a.tipo === 'rio')) {
          rios += 1
          const niveis = rio.pontos.map(({ x, y }) => M.H[Math.floor((y / GRID) * 2) * M.L + Math.floor((x / GRID) * 2)])
          expect(niveis.every((h, k) => k === 0 || h <= niveis[k - 1]), `o rio nunca sobe: ${onde}: ${niveis.join(' ')}`).toBe(true)
          expect(niveis[0], `nasce na cratera: ${onde}`).toBe(fundo)
          expect(quedas.filter((q) => q.aguaId === rio.id).length, `uma queda por degrau: ${onde}`).toBe(degraus)
        }
        pedidos += VULCAO_NOVO.rios

        for (const nome of ['props', 'walls'] as const) expect(map[nome], onde).toBe(antes[nome])
        // A ficha que ficaria dentro da pedra vai para o lado, como em toda montanha: some, nenhuma.
        expect(map.tokens.map((t) => t.id), onde).toEqual(antes.tokens.map((t) => t.id))
        expect((map.aguas ?? []).filter((a) => a.liquido !== 'lava')).toEqual(antes.aguas ?? [])
        // Num mapa apertado não há cratera sem nada dentro: aí o recado conta. O rio, esse, dá a volta sempre.
        const naLava = (tipo: string): number => [...map.props, ...map.tokens].filter(({ x, y }) => lavas.some((a) => a.tipo === tipo && pontoNaAgua(a, GRID, x, y))).length
        expect(naLava('rio'), `rio em cima de coisa: ${onde}`).toBe(0)
        expect(naLava('lago') === 0 || avisos.some((a) => a.includes('dentro da cratera')), `cratera em cima de coisa, calada: ${onde}`).toBe(true)
        expect(deserializeMap(serializeMap(map)).alturas, onde).toEqual(map.alturas)
      }
    }
    // Três rios pedidos em 80 vulcões: no mapa cheio um ou outro não tem por onde passar.
    expect(rios / pedidos).toBeGreaterThan(0.85)
    // Folgado de propósito: é para pegar uma conta que explodiu, não a máquina ocupada (sozinha, fica perto de 400 ms).
    expect(maisLenta).toBeLessThan(3000)
  }, 120_000)

  it('mudar, acordar, mover e apagar levam só o que é dele, e a montanha comum não tem boca', () => {
    const antes = mapaCheio(3)
    const { map, id } = porVulcao(antes, 0, { ...VULCAO_NOVO, raio: 20 }, { lugar: [60, 50], semente: 9 })
    if (id === null) throw new Error('não nasceu')
    const lavasDe = (m: MapData): string[] => (m.aguas ?? []).filter((a) => a.liquido === 'lava').map((a) => a.id)

    const dorme = mudarAtividade(map, 0, id, 'dormindo').map
    expect((dorme.aguas ?? []).filter((a) => a.liquido === 'lava').every((a) => a.barra !== true && a.brilhoDaLava === undefined)).toBe(true)
    expect(dorme.aguas?.find((a) => a.id === 'riacho')).toBe(map.aguas?.find((a) => a.id === 'riacho'))

    const semRio = mudarVulcao(map, 0, id, { vulcao: { rios: 0 } }).map
    expect(lavasDe(semRio)).toHaveLength(1)
    expect(lavasDe(mudarVulcao(map, 0, id, { raio: 22 }).map).every((a) => lavasDe(map).includes(a))).toBe(true)

    const andar = (m: MapData, dx: number, dy: number): MapData => moverNoMapa(m, 0, id, dx, dy).map
    expect(andar(andar(map, 3.5, -2), -3.5, 2).alturas).toEqual(map.alturas)
    // Puxado para fora do mapa, ele para com a cratera na beira: nenhuma lava fica solta, e na volta o lago e a cinza vêm inteiros.
    const naBeira = andar(map, -200, 0)
    const x = (m: MapData): number => montanha(m, id).x
    expect(lavasDe(naBeira).sort()).toEqual(lavasDe(map).sort())
    expect(andar(naBeira, x(map) - x(naBeira), 0).alturas).toEqual(map.alturas)

    const saiu = comOGestoNoRelevo(map, 0, apagarForma(cenaDoRelevo(map, 0), id)).map
    expect(saiu.alturas?.[0]?.formas ?? []).toEqual([])
    expect(saiu.aguas).toEqual(antes.aguas)

    const m = montanha(map, id)
    const { vulcao: _vulcao, ...comum } = m
    expect(degrausDaMontanha(comum).boca).toBeUndefined()
  })
})
