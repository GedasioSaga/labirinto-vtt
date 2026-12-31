import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { aguaNoPiso, aguaQueBarraNoPonto } from '../lib/agua/regra'
import { caixasSeTocam, dentroDoContorno, distanciaAoTrecho, type Caixa, type Ponto } from '../regras/cidade/contas'
import { casasDoMapa } from '../regras/cidade/paredes'
import { aindaEComoNasceu } from '../regras/cidade/pronta/lugar'
import type { MapData } from '../types/map'
import type { TipoDaCidade } from '../types/mapa/cidadeDoMar'
import { useFerramentaDoBairro } from './ferramentaDoBairro'
import { useMapStore } from './mapStore'

/**
 * OS PONTOS TURÍSTICOS DA CIDADE, pela store e pela obra de verdade, com a escuta das ruas ligada como no programa: desligados, a cidade é a de
 * sempre; ligados, a mesma cidade ganha os lugares, no mesmo passo do desfazer. Só dentro da muralha saem casas: o quarteirão que o jardim ou o
 * teatro abre, e que volta quando ele sai. No arquipélago as ilhas são pequenas e cheias de casa: entram o mirante e a praia, que abrem poucas casas.
 */

vi.stubGlobal('Worker', undefined)
const { erguerACidade } = await import('./cidade/fazerACidade')
const { comecarVazio, useObraDaCidade } = await import('./cidade/obra')
const { ligarRuasVivas } = await import('./cidade/ruasVivas')
const { pontosComAMaoDele, porOsPontos, usePontosDaCidade } = await import('./pontosDaCidade')

const G = 50
const agora = () => useMapStore.getState()

async function erguer(ligado: boolean, semente: number, trocar = false): Promise<MapData> {
  usePontosDaCidade.getState().mudar({ ligado, quantos: 4 })
  erguerACidade('pronta', trocar, semente)
  await vi.waitFor(() => {
    if (useObraDaCidade.getState().obra !== null || agora().map.cidade?.pronta === undefined || agora().map.cidade?.pronta?.marca === undefined) throw new Error('ainda erguendo')
  }, { timeout: 60_000, interval: 5 })
  await assentar()
  return agora().map
}

/** A escuta das ruas olha depois do gesto: a cidade só está pronta quando ela para de mudar. */
async function assentar(): Promise<void> {
  let quieto = 0
  let visto = agora().map
  await vi.waitFor(() => {
    quieto = agora().map === visto && useObraDaCidade.getState().obra === null ? quieto + 1 : 0
    visto = agora().map
    if (quieto < 8) throw new Error('ainda mudando')
  }, { timeout: 30_000, interval: 25 })
}

/** A cidade sem os ids sorteados: casas, bairros, ruas e muros. A ordem das ruas na lista não conta: a das pontes muda de uma obra para a outra. */
const daCidade = ({ cidade, floor }: MapData): unknown => ({
  casas: cidade?.casas, bairros: cidade?.bairros.map((b) => b.contorno), muros: cidade?.muralhas?.map((m) => m.p), ruas: floor.filter((p) => p.rua === true).map((p) => JSON.stringify(p.shape)).sort(),
})

describe('os pontos turísticos da cidade', () => {
  let parar = (): void => undefined
  beforeEach(() => {
    useMapStore.setState({ map: createEmptyMap('cidade', 'Cidade', 60, 60, G), past: [], future: [] })
    parar = ligarRuasVivas()
  })
  afterEach(() => parar())
  afterAll(() => vi.unstubAllGlobals())

  it.each<[TipoDaCidade | 'murada', number]>([['murada', 4242], ['costeira', 1], ['costeira', 7], ['arquipelago', 4242], ['arquipelago', 7]])('%s, semente %i: a cidade é a mesma, os lugares só caem no livre e saem num Ctrl+Z', async (tipo, semente) => {
    useObraDaCidade.getState().mudarTipo(tipo)
    const vazio = agora().map
    const sem = await erguer(false, semente)
    expect(sem.lugares).toBeUndefined()
    useMapStore.setState({ map: vazio, past: [], future: [] })

    const com = await erguer(true, semente)
    const lugares = com.lugares ?? []
    const abriram = lugares.flatMap((l) => l.abriu?.casas ?? [])
    expect(aindaEComoNasceu(com), 'a chave do cartão não conta como mudança do mestre').toBe(true)
    expect(useFerramentaDoBairro.getState().recado, 'o recado da obra some').toMatch(/^Nasceram \d+ casas/)
    expect(agora().past).toHaveLength(1)
    if (abriram.length === 0) expect(daCidade(com)).toEqual(daCidade(sem))
    else {
      const saiu = new Set(abriram.map((c) => c[0]))
      expect(com.cidade?.casas).toEqual(sem.cidade?.casas.filter((c) => !saiu.has(c[0])))
      expect(com.cidade?.muralhas).toEqual(sem.cidade?.muralhas)
      const noMuro = lugares.filter((l) => (com.cidade?.muralhas ?? []).some((m) => dentroDoContorno(m.p, (l.x + l.largura / 2) / G, (l.y + l.altura / 2) / G)))
      if (tipo === 'murada') expect(noMuro.length, 'nenhum ponto dentro da muralha').toBeGreaterThanOrEqual(1)
      for (const l of lugares) expect(l.abriu?.casas.length ?? 0).toBeLessThanOrEqual(40)
    }
    expect(lugares.length).toBeGreaterThanOrEqual(tipo === 'arquipelago' ? 1 : 3)
    // A orla da costeira tem casa até a areia: a praia pisa na areia e abre as da frente.
    if (tipo === 'costeira' && semente === 1) expect(lugares.map((l) => l.tipo)).toContain('praia')

    const casa = (v: number): number => v / G
    const naAgua = aguaQueBarraNoPonto({ ...com, aguas: com.aguas?.filter((a) => !lugares.some((l) => l.pecas.some((p) => p.id === a.id))) }, 0)
    const muros = (com.cidade?.muralhas ?? []).map((m) => m.p.map(([x, y]): Ponto => [x * (com.cidade?.grade ?? G), y * (com.cidade?.grade ?? G)]))
    const caixas = lugares.map((l): Caixa => [l.x, l.y, l.x + l.largura, l.y + l.altura])
    for (const [i, l] of lugares.entries()) {
      const caixa = caixas[i]
      expect(caixas.some((outra, j) => j !== i && caixasSeTocam(outra, caixa)), `${l.tipo} sobre outro lugar`).toBe(false)
      const sobreCasa = (casasDoMapa(com)?.casas ?? []).filter(({ cantos }) => cantos.some(([x, y]) => x > caixa[0] && x < caixa[2] && y > caixa[1] && y < caixa[3]))
      expect(sobreCasa.length, `${l.tipo} sobre casa`).toBe(0)
      for (const { shape } of com.floor.filter((p) => p.rua === true)) {
        if (shape.kind !== 'corridor') continue
        const pisa = shape.points.some((p) => p.x > caixa[0] && p.x < caixa[2] && p.y > caixa[1] && p.y < caixa[3])
        expect(pisa, `${l.tipo} sobre rua`).toBe(false)
      }
      // A praia é a única que entra no mar, e só na beira dele.
      expect(l.noMar === true, l.tipo).toBe(l.tipo === 'praia')
      // A areia da ilha não é mar: quem salta do trampolim cai na água.
      if (l.tipo === 'praia') {
        const salto = com.props.find((p) => p.mobilia === 'trampolim' && l.pecas.some((q) => q.id === p.id))
        expect(salto !== undefined && aguaNoPiso(com, 0)?.(salto), 'o trampolim na areia').toBe(true)
      }
      if (l.tipo !== 'praia') for (let x = caixa[0] + 25; x < caixa[2]; x += G) for (let y = caixa[1] + 25; y < caixa[3]; y += G) if (naAgua({ x, y }) !== null) throw new Error(`${l.tipo} na água, em ${casa(x)}, ${casa(y)}`)
      const [mx, my] = [l.x + l.largura / 2, l.y + l.altura / 2]
      for (const muro of muros) {
        if (l.tipo === 'circo' || l.tipo === 'arena') expect(dentroDoContorno(muro, mx, my), `${l.tipo} dentro do muro`).toBe(false)
        const perto = Math.min(...muro.map((a, k) => distanciaAoTrecho(mx, my, a[0], a[1], muro[(k + 1) % muro.length][0], muro[(k + 1) % muro.length][1])))
        expect(perto, `${l.tipo} em cima do muro`).toBeGreaterThan(Math.min(l.largura, l.altura) / 2)
      }
    }

    // Trocar os pontos devolve o quarteirão antes de abrir outro: a cidade não vai minguando.
    porOsPontos(semente + 1)
    await assentar()
    const trocada = agora().map
    const fora = new Set((trocada.lugares ?? []).flatMap((l) => (l.abriu?.casas ?? []).map((c) => c[0])))
    expect(new Set(trocada.cidade?.casas.map((c) => c[0]))).toEqual(new Set(sem.cidade?.casas.map((c) => c[0]).filter((n) => !fora.has(n))))
    expect(aindaEComoNasceu(trocada)).toBe(true)
    for (const l of trocada.lugares ?? []) agora().tirarLugar(l.id)
    await assentar()
    expect(new Set(agora().map.cidade?.casas.map((c) => c.join()))).toEqual(new Set(sem.cidade?.casas.map((c) => c.join())))
    expect(aindaEComoNasceu(agora().map), 'sem os lugares ela é a de antes').toBe(true)
    useMapStore.setState({ map: com, past: [vazio], future: [] })

    const de = await erguer(true, semente, true)
    expect(de.lugares?.length, 'refazer não empilha').toBe(lugares.length)
    const ids = new Set(lugares.flatMap((l) => l.pecas.map((p) => p.id)))
    expect(de.props.some((p) => ids.has(p.id)), 'sobrou peça do lugar de antes').toBe(false)
    agora().undo()
    agora().undo()
    expect(agora().map).toBe(vazio)
  }, 120_000)

  it('o ponto em que o mestre mexeu só sai com a palavra dele, e o recado conta os que saíram', async () => {
    useObraDaCidade.getState().mudarTipo('murada')
    const nasceu = await erguer(true, 4242)
    const [primeiro] = nasceu.lugares ?? []
    expect(pontosComAMaoDele(nasceu)).toEqual([])
    // Salva e aberta de novo, a cidade é a mesma: o que o jardim abriu volta com ela.
    expect(deserializeMap(serializeMap(nasceu)).lugares).toEqual(nasceu.lugares)

    agora().renomearLugar(primeiro.id, 'O lugar do mestre')
    const dele = agora().map
    expect(pontosComAMaoDele(dele)).toEqual([primeiro.id])
    usePontosDaCidade.getState().mudar({ ligado: false })
    erguerACidade('pronta', false, 4242)
    await assentar()
    expect(agora().map).toBe(dele)
    expect(useObraDaCidade.getState().pergunta).toMatchObject({ nosPontos: true, semente: 4242, sai: { pontos: 4 } })

    // Com os Objetos presos nada sai: nem para outra cidade, com a palavra dele ou sem, nem para o mapa vazio.
    const preso: MapData = { ...nasceu, lockedLayers: ['objetos'] }
    useMapStore.setState({ map: preso })
    for (const gesto of [() => erguerACidade('pronta', false, 4242), () => erguerACidade('pronta', true, 99), comecarVazio]) {
      useFerramentaDoBairro.getState().dizer('')
      gesto()
      await assentar()
      expect(agora().map).toBe(preso)
      expect(useFerramentaDoBairro.getState().recado).toContain('presa pelo cadeado')
    }
    useMapStore.setState({ map: dele })

    const semPontos = await erguer(false, 4242, true)
    expect(semPontos.lugares).toBeUndefined()
    expect(useFerramentaDoBairro.getState().recado).toContain('Saíram 4 pontos turísticos de antes')
  }, 120_000)
})
